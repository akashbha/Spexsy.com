import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadServerConfig } from '../../server/config/env.js';
import { resetDevRateLimits } from '../../server/core/http.js';
import { handleApiRequest } from '../../server/router.js';

let server: http.Server;
let baseUrl: string;

const testConfig = loadServerConfig({
  APP_ENV: 'test',
  DATA_PROVIDER: 'memory',
  AUTH_PROVIDER: 'development',
  RATE_LIMIT_MAX_REQUESTS: '300',
});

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

async function staffLogin(email: string): Promise<string> {
  const startRes = await fetch(`${baseUrl}/api/v1/staff/auth/login/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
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
  return (verifyRes.headers.get('set-cookie') || '').split(';')[0] ?? '';
}

describe('SPEXSY Phase 3.5 Product Catalog & Inventory Management', () => {
  it('creates, updates, sets store availability, excludes pricing, and archives spectacles', async () => {
    const adminCookie = await staffLogin('admin.dev@spexsy.local');
    const kengeriMgrCookie = await staffLogin('kengeri.manager@spexsy.local');

    // Create spectacle
    const createRes = await fetch(`${baseUrl}/api/v1/staff/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        name: 'SPEXSY Aero 99',
        sku: 'SPX-AERO-099',
        slug: 'spexsy-aero-99',
        category: 'Eyeglasses',
        collections: ['minimal-metal'],
        shape: 'Geometric',
        material: 'Titanium',
        description: 'Lightweight titanium frame for daily studio wear.',
        variants: [
          {
            id: 'aero-blk',
            name: 'Matte Black',
            hex: '#151515',
            colorFamily: 'Black',
            image: '/src/assets/images/prism-01.jpg',
          },
        ],
      }),
    });
    expect(createRes.status).toBe(201);
    const created = ((await createRes.json()) as any).data.product;
    expect(created.storeAvailability['spexsy-kengeri']['aero-blk']).toBe('unknown');

    // Duplicate SKU rejected
    const dupSku = await fetch(`${baseUrl}/api/v1/staff/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        name: 'Duplicate',
        sku: 'SPX-AERO-099',
        slug: 'spexsy-aero-dup',
        category: 'Eyeglasses',
        collections: ['minimal-metal'],
        shape: 'Round',
        material: 'Acetate',
        description: 'Duplicate SKU test.',
        variants: [
          { id: 'v1', name: 'Black', hex: '#000000', colorFamily: 'Black', image: '/img.jpg' },
        ],
      }),
    });
    expect(dupSku.status).toBe(409);

    // Kengeri manager can mark available at Kengeri, but is denied for Mallathalli
    const availKengeri = await fetch(
      `${baseUrl}/api/v1/staff/products/spexsy-aero-99/availability`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: kengeriMgrCookie },
        body: JSON.stringify({
          storeId: 'spexsy-kengeri',
          variantId: 'aero-blk',
          status: 'available',
        }),
      }
    );
    expect(availKengeri.status).toBe(200);

    const availMallathalli = await fetch(
      `${baseUrl}/api/v1/staff/products/spexsy-aero-99/availability`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: kengeriMgrCookie },
        body: JSON.stringify({
          storeId: 'spexsy-mallathalli',
          variantId: 'aero-blk',
          status: 'unavailable',
        }),
      }
    );
    expect(availMallathalli.status).toBe(403);

    // Public catalog includes new active spectacle and omits priceInr
    const pubRes = await fetch(`${baseUrl}/api/v1/products/spexsy-aero-99`);
    expect(pubRes.status).toBe(200);
    const pubBody = (await pubRes.json()) as any;
    expect(pubBody.data.product.priceInr).toBeUndefined();

    // Archive spectacle -> disappears from public catalog
    const archiveRes = await fetch(`${baseUrl}/api/v1/staff/products/spexsy-aero-99/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ isArchived: true }),
    });
    expect(archiveRes.status).toBe(200);

    const pubAfterArchive = await fetch(`${baseUrl}/api/v1/products/spexsy-aero-99`);
    expect(pubAfterArchive.status).toBe(404);
  });

  it('manages contact lens inventory with exact quantities, negative/duplicate prevention, and store isolation', async () => {
    const adminCookie = await staffLogin('admin.dev@spexsy.local');
    const kengeriMgrCookie = await staffLogin('kengeri.manager@spexsy.local');

    // Kengeri manager receives +5 stock at Kengeri
    const adjOk = await fetch(`${baseUrl}/api/v1/staff/inventory/adjustments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: kengeriMgrCookie },
      body: JSON.stringify({
        productId: 'cl-acuvue-oasys-1day',
        variantId: 'cl-v1-m200',
        storeId: 'spexsy-kengeri',
        movementType: 'received',
        quantityDelta: 5,
        reason: 'Supplier delivery',
        idempotencyKey: 'adj-kengeri-001',
      }),
    });
    expect(adjOk.status).toBe(200);
    const adjBody = (await adjOk.json()) as any;
    expect(adjBody.data.record.quantityOnHand).toBe(17);
    expect(adjBody.data.record.availableQuantity).toBe(15);

    // Duplicate idempotencyKey rejected
    const dupAdj = await fetch(`${baseUrl}/api/v1/staff/inventory/adjustments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: kengeriMgrCookie },
      body: JSON.stringify({
        productId: 'cl-acuvue-oasys-1day',
        variantId: 'cl-v1-m200',
        storeId: 'spexsy-kengeri',
        movementType: 'received',
        quantityDelta: 5,
        reason: 'Supplier delivery',
        idempotencyKey: 'adj-kengeri-001',
      }),
    });
    expect(dupAdj.status).toBe(409);

    // Kengeri manager cannot adjust Mallathalli inventory
    const crossStore = await fetch(`${baseUrl}/api/v1/staff/inventory/adjustments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: kengeriMgrCookie },
      body: JSON.stringify({
        productId: 'cl-acuvue-oasys-1day',
        variantId: 'cl-v1-m200',
        storeId: 'spexsy-mallathalli',
        movementType: 'received',
        quantityDelta: 2,
        reason: 'Cross store test',
        idempotencyKey: 'adj-cross-001',
      }),
    });
    expect(crossStore.status).toBe(403);

    // Negative inventory prevented
    const negInv = await fetch(`${baseUrl}/api/v1/staff/inventory/adjustments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        productId: 'cl-acuvue-oasys-1day',
        variantId: 'cl-v1-m200',
        storeId: 'spexsy-mallathalli',
        movementType: 'damaged',
        quantityDelta: -99,
        reason: 'Negative test',
        idempotencyKey: 'adj-neg-001',
      }),
    });
    expect(negInv.status).toBe(400);

    // Low-stock detection (Mallathalli has 3 <= threshold 4)
    const lowStockRes = await fetch(`${baseUrl}/api/v1/staff/inventory/low-stock`, {
      headers: { Cookie: adminCookie },
    });
    expect(lowStockRes.status).toBe(200);
    const lowStockBody = (await lowStockRes.json()) as any;
    expect(lowStockBody.data.inventory.some((r: any) => r.storeId === 'spexsy-mallathalli')).toBe(true);
  });
});
