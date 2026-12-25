import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadServerConfig } from '../../server/config/env.js';
import { resetDevRateLimits } from '../../server/core/http.js';
import { handleApiRequest } from '../../server/router.js';
import { buildFrameRequestWhatsAppUrl } from '../../src/utils/whatsapp.js';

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

describe('SPEXSY Phase 3.8 Frame Requests, WhatsApp & Store Isolation', () => {
  it('submits idempotent frame request, enforces customer isolation, and updates status via staff', async () => {
    // Anonymous rejected
    const anon = await fetch(`${baseUrl}/api/v1/customers/me/frame-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: 'prism-01-geometric',
        variantId: 'prism-01-cobalt',
        storeId: 'spexsy-kengeri',
      }),
    });
    expect(anon.status).toBe(401);

    const custA = await registerCustomer('Frame User A', '9845095001', 'frma@example.com');
    const custB = await registerCustomer('Frame User B', '9845095002', 'frmb@example.com');

    const prodRes = await fetch(`${baseUrl}/api/v1/products/prism-01-geometric`);
    const prod = ((await prodRes.json()) as any).data.product;
    const validVariantId = prod.variants[0].id as string;

    // Submit request with idempotencyKey
    const req1 = await fetch(`${baseUrl}/api/v1/customers/me/frame-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custA },
      body: JSON.stringify({
        productId: prod.id,
        variantId: validVariantId,
        storeId: 'spexsy-kengeri',
        customerNotes: 'Would like to try this weekend',
        idempotencyKey: 'idem-frm-001',
      }),
    });
    expect(req1.status).toBe(201);
    const created = ((await req1.json()) as any).data.request;
    expect(created.referenceCode).toMatch(/^SPX-FRM-/);
    expect(created.status).toBe('RECEIVED');

    // Idempotent retry returns same request
    const reqRetry = await fetch(`${baseUrl}/api/v1/customers/me/frame-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custA },
      body: JSON.stringify({
        productId: prod.id,
        variantId: validVariantId,
        storeId: 'spexsy-kengeri',
        idempotencyKey: 'idem-frm-001',
      }),
    });
    expect(reqRetry.status).toBe(200);
    expect(((await reqRetry.json()) as any).data.alreadyExisted).toBe(true);

    // Customer B cannot read Customer A's request
    const crossRead = await fetch(
      `${baseUrl}/api/v1/customers/me/frame-requests/${encodeURIComponent(created.id)}`,
      { headers: { Cookie: custB } }
    );
    expect(crossRead.status).toBe(404);

    // Mallathalli employee cannot access Kengeri request
    const mallathalliEmp = await staffLogin('mallathalli.staff@spexsy.local');
    const crossStaff = await fetch(
      `${baseUrl}/api/v1/staff/frame-requests/${encodeURIComponent(created.id)}`,
      { headers: { Cookie: mallathalliEmp } }
    );
    expect(crossStaff.status).toBe(403);

    // Kengeri manager updates status & adds internal note (hidden from customer)
    const kengeriMgr = await staffLogin('kengeri.manager@spexsy.local');
    const noteRes = await fetch(
      `${baseUrl}/api/v1/staff/frame-requests/${encodeURIComponent(created.id)}/notes`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: kengeriMgr },
        body: JSON.stringify({ note: 'Internal: check shelf B2' }),
      }
    );
    expect(noteRes.status).toBe(201);

    const statusRes = await fetch(
      `${baseUrl}/api/v1/staff/frame-requests/${encodeURIComponent(created.id)}/status`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: kengeriMgr },
        body: JSON.stringify({
          status: 'AVAILABLE_AT_STORE',
          customerMessage: 'Ready for your in-store trial at Kengeri.',
        }),
      }
    );
    expect(statusRes.status).toBe(200);

    // Customer sees updated status & message, but NOT internalNotes
    const custRead = await fetch(
      `${baseUrl}/api/v1/customers/me/frame-requests/${encodeURIComponent(created.id)}`,
      { headers: { Cookie: custA } }
    );
    const custReq = ((await custRead.json()) as any).data.request;
    expect(custReq.status).toBe('AVAILABLE_AT_STORE');
    expect(custReq.internalNotes).toBeUndefined();
  });

  it('builds safe prefilled WhatsApp URLs and returns null when unconfigured', () => {
    expect(
      buildFrameRequestWhatsAppUrl({
        whatsappNumber: '',
        productName: 'Prism 01',
        variantName: 'Cobalt',
        storeName: 'SPEXSY Kengeri',
        requestReference: 'SPX-FRM-1234',
      })
    ).toBeNull();

    const url = buildFrameRequestWhatsAppUrl({
      whatsappNumber: '+91 85533 36722',
      productName: 'Prism 01',
      variantName: 'Cobalt',
      storeName: 'SPEXSY Kengeri',
      requestReference: 'SPX-FRM-1234',
    });
    expect(url).toContain('https://wa.me/918553336722?text=');
    expect(decodeURIComponent(url!)).toContain('SPX-FRM-1234');
  });
});
