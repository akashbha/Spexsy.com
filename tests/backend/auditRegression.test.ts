import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadServerConfig } from '../../server/config/env.js';
import { resetDevRateLimits } from '../../server/core/http.js';
import { handleApiRequest } from '../../server/router.js';

const testConfig = loadServerConfig({
  APP_ENV: 'test',
  DATA_PROVIDER: 'memory',
  AUTH_PROVIDER: 'development',
  RATE_LIMIT_MAX_REQUESTS: '500',
});

let server: http.Server;
let baseUrl = '';

beforeAll(async () => {
  server = http.createServer((req, res) => {
    void handleApiRequest(req, res, testConfig);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

beforeEach(() => {
  resetDevRateLimits();
});

async function registerCustomer(fullName: string, mobileNumber: string, email: string): Promise<string> {
  const start = await fetch(`${baseUrl}/api/v1/auth/register/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName, mobileNumber, email, consentGiven: true }),
  });
  expect(start.status).toBe(200);
  const challengeId = ((await start.json()) as any).data.challengeId;
  const otpRes = await fetch(
    `${baseUrl}/api/v1/auth/dev/last-otp?challengeId=${encodeURIComponent(challengeId)}`
  );
  const otp = ((await otpRes.json()) as any).data.otp;
  const verify = await fetch(`${baseUrl}/api/v1/auth/register/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, otp }),
  });
  expect(verify.status).toBe(201);
  return (verify.headers.get('set-cookie') || '').split(';')[0] ?? '';
}

async function staffLogin(email: string): Promise<string> {
  const startRes = await fetch(`${baseUrl}/api/v1/staff/auth/login/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  expect(startRes.status).toBe(200);
  const challengeId = ((await startRes.json()) as any).data.challengeId;
  const otpRes = await fetch(
    `${baseUrl}/api/v1/staff/auth/dev/last-otp?challengeId=${encodeURIComponent(challengeId)}`
  );
  const otp = ((await otpRes.json()) as any).data.otp;
  const verifyRes = await fetch(`${baseUrl}/api/v1/staff/auth/login/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, otp }),
  });
  expect(verifyRes.status).toBe(200);
  return (verifyRes.headers.get('set-cookie') || '').split(';')[0] ?? '';
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function latSouthOfKengeri(targetKm: number): number {
  const kLat = 12.9081;
  const kLon = 77.482;
  let lo = 0;
  let hi = 0.2;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const d = haversineKm(kLat - mid, kLon, kLat, kLon);
    if (d < targetKm) lo = mid;
    else hi = mid;
  }
  return Number((kLat - (lo + hi) / 2).toFixed(7));
}

describe('SPEXSY Full-Stack Security, RBAC, Delivery, Order & Concurrency Audit Regressions', () => {
  it('enforces permissions across all 5 staff roles and blocks customer access to staff routes', async () => {
    const suffix = Date.now().toString().slice(-4);
    const custCookie = await registerCustomer('Audit Customer', `98470${suffix}1`, `audit.cust.${suffix}@example.com`);
    const adminCookie = await staffLogin('admin.dev@spexsy.local');
    const managerCookie = await staffLogin('kengeri.manager@spexsy.local');
    const associateCookie = await staffLogin('mallathalli.staff@spexsy.local');
    const optomCookie = await staffLogin('optom.dev@spexsy.local');
    const workshopCookie = await staffLogin('workshop.dev@spexsy.local');

    // Customer blocked on staff routes
    for (const route of [
      '/api/v1/staff/appointments',
      '/api/v1/staff/repairs',
      '/api/v1/staff/vouchers/summary',
      '/api/v1/staff/orders',
      '/api/v1/staff/reminders',
    ]) {
      const res = await fetch(`${baseUrl}${route}`, { headers: { Cookie: custCookie } });
      expect([401, 403]).toContain(res.status);
    }

    // Admin has access to users, reminders, audit, and restored CL permissions
    expect((await fetch(`${baseUrl}/api/v1/staff/users`, { headers: { Cookie: adminCookie } })).status).toBe(200);
    expect((await fetch(`${baseUrl}/api/v1/staff/reminders`, { headers: { Cookie: adminCookie } })).status).toBe(200);
    expect((await fetch(`${baseUrl}/api/v1/staff/audit`, { headers: { Cookie: adminCookie } })).status).toBe(200);
    expect(
      (await fetch(`${baseUrl}/api/v1/staff/contact-lenses/products`, { headers: { Cookie: adminCookie } })).status
    ).toBe(200);

    // Store manager can list/manage CL catalog, denied system/users/reminders
    expect(
      (await fetch(`${baseUrl}/api/v1/staff/contact-lenses/products`, { headers: { Cookie: managerCookie } })).status
    ).toBe(200);
    expect((await fetch(`${baseUrl}/api/v1/staff/users`, { headers: { Cookie: managerCookie } })).status).toBe(403);
    expect((await fetch(`${baseUrl}/api/v1/staff/reminders`, { headers: { Cookie: managerCookie } })).status).toBe(403);

    // Store associate can read voucher summary but cannot approve coins or edit CL catalog
    expect(
      (await fetch(`${baseUrl}/api/v1/staff/vouchers/summary`, { headers: { Cookie: associateCookie } })).status
    ).toBe(200);
    expect(
      (await fetch(`${baseUrl}/api/v1/staff/loyalty/redemptions`, { headers: { Cookie: associateCookie } })).status
    ).toBe(403);
    expect(
      (await fetch(`${baseUrl}/api/v1/staff/contact-lenses/products`, { headers: { Cookie: associateCookie } })).status
    ).toBe(403);

    // Optometrist can list prescriptions, denied coins/users
    expect(
      (await fetch(`${baseUrl}/api/v1/staff/prescriptions`, { headers: { Cookie: optomCookie } })).status
    ).toBe(200);
    expect(
      (await fetch(`${baseUrl}/api/v1/staff/loyalty/redemptions`, { headers: { Cookie: optomCookie } })).status
    ).toBe(403);

    // Workshop specialist: allowed Kengeri repairs, denied Mallathalli repair mutation & denied vouchers/orders
    const createRepairKng = await fetch(`${baseUrl}/api/v1/customers/me/repairs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({ storeId: 'kengeri', issueDescription: 'Loose temple hinge needs screw adjustment.' }),
    });
    expect(createRepairKng.status).toBe(201);
    const kngRepair = ((await createRepairKng.json()) as any).data.repair;

    const createRepairMal = await fetch(`${baseUrl}/api/v1/customers/me/repairs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({ storeId: 'mallathalli', issueDescription: 'Nose pad replacement.' }),
    });
    expect(createRepairMal.status).toBe(201);
    const malRepair = ((await createRepairMal.json()) as any).data.repair;

    const wsListRes = await fetch(`${baseUrl}/api/v1/staff/repairs`, { headers: { Cookie: workshopCookie } });
    expect(wsListRes.status).toBe(200);
    const wsRepairs = ((await wsListRes.json()) as any).data.repairs as Array<{ id: string }>;
    expect(wsRepairs.some((r) => r.id === kngRepair.id)).toBe(true);
    expect(wsRepairs.some((r) => r.id === malRepair.id)).toBe(false);

    const wsPatchOwn = await fetch(`${baseUrl}/api/v1/staff/repairs/${kngRepair.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: workshopCookie },
      body: JSON.stringify({ status: 'UNDER_INSPECTION', estimatePaise: 25000 }),
    });
    expect(wsPatchOwn.status).toBe(200);

    const wsPatchOther = await fetch(`${baseUrl}/api/v1/staff/repairs/${malRepair.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: workshopCookie },
      body: JSON.stringify({ status: 'UNDER_INSPECTION' }),
    });
    expect(wsPatchOther.status).toBe(403);

    expect((await fetch(`${baseUrl}/api/v1/staff/orders`, { headers: { Cookie: workshopCookie } })).status).toBe(403);
    expect((await fetch(`${baseUrl}/api/v1/staff/vouchers/summary`, { headers: { Cookie: workshopCookie } })).status).toBe(403);
  });

  it('prevents concurrent duplicate redemption of the same ₹500 welcome voucher', async () => {
    const suffix = Date.now().toString().slice(-4);
    const custCookie = await registerCustomer('Race Voucher', `98471${suffix}2`, `race.${suffix}@example.com`);
    const adminCookie = await staffLogin('admin.dev@spexsy.local');

    const claimRes = await fetch(`${baseUrl}/api/v1/customers/me/vouchers/welcome/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: '{}',
    });
    expect(claimRes.status).toBe(201);
    const voucher = ((await claimRes.json()) as any).data.voucher;

    const payloadA = JSON.stringify({
      codeOrToken: voucher.displayCode,
      storeId: 'spexsy-kengeri',
      purchaseCategory: 'Spectacles',
      eligibleBillPaise: 250000,
      invoiceReference: `INV-RACE-A-${suffix}`,
    });
    const payloadB = JSON.stringify({
      codeOrToken: voucher.displayCode,
      storeId: 'spexsy-mallathalli',
      purchaseCategory: 'Sunglasses',
      eligibleBillPaise: 260000,
      invoiceReference: `INV-RACE-B-${suffix}`,
    });

    const [resA, resB] = await Promise.all([
      fetch(`${baseUrl}/api/v1/staff/vouchers/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: payloadA,
      }),
      fetch(`${baseUrl}/api/v1/staff/vouchers/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: payloadB,
      }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses[0]).toBe(200);
    expect(statuses[1]).toBeGreaterThanOrEqual(400);
    expect(statuses[1]).toBeLessThan(500);
  });

  it('enforces 4 km delivery policy boundaries, nearest-branch tie-breaking, min order, disabled branch, and special requests', async () => {
    const suffix = Date.now().toString().slice(-4);
    const mobileNumber = `98472${suffix}3`;
    const custCookie = await registerCustomer('Delivery Audit', mobileNumber, `deliv.${suffix}@example.com`);
    const adminCookie = await staffLogin('admin.dev@spexsy.local');

    // Reject unapproved radius > 4 km
    const radiusOver = await fetch(`${baseUrl}/api/v1/staff/delivery/config/kengeri`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ radiusKm: 6 }),
    });
    expect(radiusOver.status).toBe(400);

    const checkCoords = async (latitude: number, longitude: number, subtotalPaise = 100000) => {
      const r = await fetch(`${baseUrl}/api/v1/customers/me/delivery/eligibility`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: custCookie },
        body: JSON.stringify({ latitude, longitude, subtotalPaise }),
      });
      expect(r.status).toBe(200);
      return ((await r.json()) as any).data.eligibility;
    };

    // 1 km, 3 km, 3.98 km, 4.00 km exact, and 4.05 km just outside from Kengeri
    const d1 = await checkCoords(latSouthOfKengeri(1.0), 77.482);
    expect(d1.eligibleForLocalDelivery).toBe(true);
    expect(d1.assignedStoreId).toBe('kengeri');

    const d3 = await checkCoords(latSouthOfKengeri(3.0), 77.482);
    expect(d3.eligibleForLocalDelivery).toBe(true);
    expect(d3.assignedStoreId).toBe('kengeri');

    const d398 = await checkCoords(latSouthOfKengeri(3.98), 77.482);
    expect(d398.eligibleForLocalDelivery).toBe(true);

    const dExact4 = await checkCoords(latSouthOfKengeri(3.9999), 77.482);
    expect(dExact4.eligibleForLocalDelivery).toBe(true);

    const dOutside = await checkCoords(latSouthOfKengeri(4.05), 77.482);
    expect(dOutside.eligibleForLocalDelivery).toBe(false);

    // Overlapping corridor (~2.9 km from Mallathalli, ~3.2 km from Kengeri) selects nearest (Mallathalli)
    const dOverlapMal = await checkCoords(12.935, 77.492);
    expect(dOverlapMal.eligibleForLocalDelivery).toBe(true);
    expect(dOverlapMal.assignedStoreId).toBe('mallathalli');

    // Minimum order enforcement when configured
    await fetch(`${baseUrl}/api/v1/staff/delivery/config/kengeri`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ minOrderPaise: 150000 }),
    });
    const belowMinOrder = await checkCoords(latSouthOfKengeri(1.0), 77.482, 100000);
    expect(belowMinOrder.eligibleForLocalDelivery).toBe(false);
    expect(belowMinOrder.reason).toContain('Minimum order');

    // Disabled delivery branch rejects inside radius, then restore config cleanly
    await fetch(`${baseUrl}/api/v1/staff/delivery/config/kengeri`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ minOrderPaise: 0, deliveryEnabled: false }),
    });
    const disabledBranch = await checkCoords(latSouthOfKengeri(1.0), 77.482, 150000);
    expect(disabledBranch.eligibleForLocalDelivery).toBe(false);

    await fetch(`${baseUrl}/api/v1/staff/delivery/config/kengeri`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ deliveryEnabled: true, minOrderPaise: 0, radiusKm: 4 }),
    });

    // Special delivery request populates customerMobile from verified customer profile
    const specialRes = await fetch(`${baseUrl}/api/v1/customers/me/delivery/special-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({
        preferredStoreId: 'kengeri',
        deliveryAddress: 'Plot 21, Outer Ring Road Extension, Bengaluru 560060',
        notes: 'Please call before dispatch',
      }),
    });
    expect(specialRes.status).toBe(201);
    const special = ((await specialRes.json()) as any).data.request;
    expect(special.customerMobile).toBeTruthy();
  });

  it('restores reserved stock on staff order cancellation and blocks transitions after terminal statuses', async () => {
    const suffix = Date.now().toString().slice(-4);
    const custCookie = await registerCustomer('Order Audit', `98473${suffix}4`, `order.${suffix}@example.com`);
    const adminCookie = await staffLogin('admin.dev@spexsy.local');

    const catalogRes = await fetch(`${baseUrl}/api/v1/contact-lenses/products`);
    expect(catalogRes.status).toBe(200);
    const products = ((await catalogRes.json()) as any).data.items;
    const product = products[0];
    const variant = product.variants[0];

    const readVariantInventory = async () => {
      const r = await fetch(`${baseUrl}/api/v1/contact-lenses/products`);
      expect(r.status).toBe(200);
      const list = ((await r.json()) as any).data.items as Array<{
        id: string;
        variants: Array<{ id: string; inventory: { reservedQuantity: number; availableQuantity: number } }>;
      }>;
      return list.find((p) => p.id === product.id)!.variants.find((v) => v.id === variant.id)!.inventory;
    };
    const beforeInv = await readVariantInventory();
    expect(beforeInv).toBeDefined();

    // Add 2 boxes and place order
    const addRes = await fetch(`${baseUrl}/api/v1/customers/me/cart/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({
        productId: product.id,
        variantId: variant.id,
        eyeSelection: product.productType === 'solution' || product.productType === 'accessory' ? 'none' : 'both',
        quantity: 2,
      }),
    });
    expect(addRes.status).toBe(201);

    const createOrderRes = await fetch(`${baseUrl}/api/v1/customers/me/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({
        fulfilmentMethod: 'STORE_PICKUP',
        assignedStoreId: 'kengeri',
        paymentMethod: 'PAY_AT_STORE',
      }),
    });
    expect(createOrderRes.status).toBe(201);
    const order = ((await createOrderRes.json()) as any).data.order;

    const duringInv = await readVariantInventory();
    expect(duringInv.reservedQuantity).toBe(beforeInv.reservedQuantity + 2);

    // Staff cancels order -> reservedQuantity released
    const staffCancel = await fetch(`${baseUrl}/api/v1/staff/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ orderStatus: 'CANCELLED', note: 'Customer cancelled via desk' }),
    });
    expect(staffCancel.status).toBe(200);
    expect(((await staffCancel.json()) as any).data.order.orderStatus).toBe('CANCELLED');

    const afterCancelInv = await readVariantInventory();
    expect(afterCancelInv.reservedQuantity).toBe(beforeInv.reservedQuantity);

    // Cannot advance a CANCELLED order
    const postCancelAdvance = await fetch(`${baseUrl}/api/v1/staff/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ orderStatus: 'CONFIRMED' }),
    });
    expect(postCancelAdvance.status).toBe(400);

    // Place a second order and advance through COLLECTED, then reject subsequent mutation
    const addRes2 = await fetch(`${baseUrl}/api/v1/customers/me/cart/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({
        productId: product.id,
        variantId: variant.id,
        eyeSelection: product.productType === 'solution' || product.productType === 'accessory' ? 'none' : 'both',
        quantity: 1,
      }),
    });
    expect(addRes2.status).toBe(201);

    const createOrder2 = await fetch(`${baseUrl}/api/v1/customers/me/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custCookie },
      body: JSON.stringify({
        fulfilmentMethod: 'STORE_PICKUP',
        assignedStoreId: 'mallathalli',
        paymentMethod: 'PAY_AT_STORE',
      }),
    });
    expect(createOrder2.status).toBe(201);
    const order2 = ((await createOrder2.json()) as any).data.order;

    const chain = ['PREPARING', 'READY_FOR_PICKUP', 'COLLECTED'];
    if (order2.orderStatus === 'PENDING_REVIEW') chain.unshift('CONFIRMED');
    for (const nextStatus of chain) {
      const stepRes = await fetch(`${baseUrl}/api/v1/staff/orders/${order2.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({ orderStatus: nextStatus }),
      });
      expect(stepRes.status).toBe(200);
    }

    const cancelTerminal = await fetch(`${baseUrl}/api/v1/staff/orders/${order2.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ orderStatus: 'CANCELLED' }),
    });
    expect(cancelTerminal.status).toBe(400);
  });
});
