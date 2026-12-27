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

async function registerCustomer(fullName: string, mobileNumber: string, email: string): Promise<string> {
  const start = await fetch(`${baseUrl}/api/v1/auth/register/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName, mobileNumber, email, consentGiven: true }),
  });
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
  return (verify.headers.get('set-cookie') || '').split(';')[0] ?? '';
}

describe('SPEXSY Phase 3.4 Customer Profile, Addresses, Wishlist, Preferences, Dashboard & Deletion', () => {
  it('updates permitted profile fields and rejects restricted fields or anonymous requests', async () => {
    const unauth = await fetch(`${baseUrl}/api/v1/customers/me`);
    expect(unauth.status).toBe(401);

    const cookieA = await registerCustomer('Asha Nair', '9845088001', 'asha.p34@example.com');

    const patchOk = await fetch(`${baseUrl}/api/v1/customers/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ fullName: 'Asha K. Nair', preferredStoreId: 'spexsy-mallathalli' }),
    });
    expect(patchOk.status).toBe(200);
    const patchBody = (await patchOk.json()) as any;
    expect(patchBody.data.customer.fullName).toBe('Asha K. Nair');
    expect(patchBody.data.customer.preferredStoreId).toBe('spexsy-mallathalli');

    // Restricted field modification must be rejected
    const patchRestricted = await fetch(`${baseUrl}/api/v1/customers/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ mobileVerified: true, coinBalance: 9999 }),
    });
    expect(patchRestricted.status).toBe(400);
  });

  it('manages addresses with PIN validation, single default enforcement, and customer isolation', async () => {
    const cookieA = await registerCustomer('Addr User A', '9845088002', 'addra@example.com');
    const cookieB = await registerCustomer('Addr User B', '9845088003', 'addrb@example.com');

    // Invalid PIN rejected
    const badPin = await fetch(`${baseUrl}/api/v1/customers/me/addresses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        label: 'Home',
        recipientName: 'Addr User A',
        contactNumber: '9845088002',
        addressLine: '12 MG Road',
        locality: 'Kengeri',
        city: 'Bengaluru',
        state: 'Karnataka',
        pinCode: '000123',
      }),
    });
    expect(badPin.status).toBe(400);

    // Create 2 addresses for Customer A
    const create1 = await fetch(`${baseUrl}/api/v1/customers/me/addresses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        label: 'Home',
        recipientName: 'Addr User A',
        contactNumber: '9845088002',
        addressLine: '12 MG Road',
        locality: 'Kengeri',
        city: 'Bengaluru',
        state: 'Karnataka',
        pinCode: '560060',
      }),
    });
    expect(create1.status).toBe(201);
    const addr1 = ((await create1.json()) as any).data.address;
    expect(addr1.isDefault).toBe(true);

    const create2 = await fetch(`${baseUrl}/api/v1/customers/me/addresses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        label: 'Office',
        recipientName: 'Addr User A',
        contactNumber: '9845088002',
        addressLine: '45 Outer Ring Road',
        locality: 'Mallathalli',
        city: 'Bengaluru',
        state: 'Karnataka',
        pinCode: '560056',
      }),
    });
    const addr2 = ((await create2.json()) as any).data.address;
    expect(addr2.isDefault).toBe(false);

    // Set addr2 as default
    const setDef = await fetch(
      `${baseUrl}/api/v1/customers/me/addresses/${encodeURIComponent(addr2.id)}/default`,
      { method: 'PATCH', headers: { Cookie: cookieA } }
    );
    expect(setDef.status).toBe(200);

    // Customer B cannot access or delete Customer A's address
    const crossDelete = await fetch(
      `${baseUrl}/api/v1/customers/me/addresses/${encodeURIComponent(addr2.id)}`,
      { method: 'DELETE', headers: { Cookie: cookieB } }
    );
    expect(crossDelete.status).toBe(404);

    // Delete addr2 -> addr1 becomes default again
    const del2 = await fetch(
      `${baseUrl}/api/v1/customers/me/addresses/${encodeURIComponent(addr2.id)}`,
      { method: 'DELETE', headers: { Cookie: cookieA } }
    );
    expect(del2.status).toBe(200);
    const listA = ((await (await fetch(`${baseUrl}/api/v1/customers/me/addresses`, {
      headers: { Cookie: cookieA },
    })).json()) as any).data.addresses;
    expect(listA.length).toBe(1);
    expect(listA[0].isDefault).toBe(true);
  });

  it('manages preferred store, wishlist, preferences, dashboard empty states, and deletion requests', async () => {
    const cookieA = await registerCustomer('Dash User A', '9845088004', 'dasha@example.com');

    // Preferred store
    const badStore = await fetch(`${baseUrl}/api/v1/customers/me/preferred-store`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ preferredStoreId: 'invalid-store' }),
    });
    expect(badStore.status).toBe(400);

    const goodStore = await fetch(`${baseUrl}/api/v1/customers/me/preferred-store`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ preferredStoreId: 'spexsy-mallathalli' }),
    });
    expect(goodStore.status).toBe(200);

    // Wishlist
    const badProduct = await fetch(`${baseUrl}/api/v1/customers/me/wishlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ productId: 'non-existent-frame' }),
    });
    expect(badProduct.status).toBe(404);

    const addWl = await fetch(`${baseUrl}/api/v1/customers/me/wishlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ productId: 'prism-01-geometric' }),
    });
    expect(addWl.status).toBe(200);
    expect(((await addWl.json()) as any).data.productIds).toEqual(['prism-01-geometric']);

    // Preferences default marketing = false
    const prefsGet = ((await (await fetch(`${baseUrl}/api/v1/customers/me/preferences`, {
      headers: { Cookie: cookieA },
    })).json()) as any).data.preferences;
    expect(prefsGet.promotionalSms).toBe(false);
    expect(prefsGet.promotionalEmail).toBe(false);

    // Dashboard summary
    const dash = ((await (await fetch(`${baseUrl}/api/v1/customers/me/dashboard`, {
      headers: { Cookie: cookieA },
    })).json()) as any).data;
    expect(dash.preferredStoreId).toBe('spexsy-mallathalli');
    expect(dash.wishlist.count).toBe(1);
    expect(dash.modules.appointments.status).toBe('no_records');
    expect(dash.modules.coinWallet.status).toBe('no_records');
    expect(dash.modules.contactLensRequests.count).toBe(0);

    // Deletion request + duplicate rejection
    const del1 = await fetch(`${baseUrl}/api/v1/customers/me/deletion-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ confirm: true, reason: 'Testing' }),
    });
    expect(del1.status).toBe(201);

    const delDup = await fetch(`${baseUrl}/api/v1/customers/me/deletion-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ confirm: true }),
    });
    expect(delDup.status).toBe(409);
  });

  it('rejects staff-only sessions from private customer routes', async () => {
    const startRes = await fetch(`${baseUrl}/api/v1/staff/auth/login/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin.dev@spexsy.local' }),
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
    const staffCookie = (verifyRes.headers.get('set-cookie') || '').split(';')[0] ?? '';

    const custMe = await fetch(`${baseUrl}/api/v1/customers/me`, {
      headers: { Cookie: staffCookie },
    });
    expect(custMe.status).toBe(401);
  });
});
