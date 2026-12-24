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
  RATE_LIMIT_MAX_REQUESTS: '200',
});

beforeAll(async () => {
  server = http.createServer((req, res) => {
    void handleApiRequest(req, res, testConfig);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

beforeEach(() => {
  resetDevRateLimits();
});

function extractCookiePair(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  return setCookieHeader.split(';')[0] ?? '';
}

async function registerAndLogin(fullName: string, mobileNumber: string, email: string) {
  const startRes = await fetch(`${baseUrl}/api/v1/auth/register/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName,
      mobileNumber,
      email,
      consentGiven: true,
    }),
  });
  const startBody = (await startRes.json()) as any;
  const challengeId = startBody.data.challengeId as string;

  const otpRes = await fetch(
    `${baseUrl}/api/v1/auth/dev/last-otp?challengeId=${encodeURIComponent(challengeId)}`
  );
  const otp = ((await otpRes.json()) as any).data.otp as string;

  const verifyRes = await fetch(`${baseUrl}/api/v1/auth/register/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, otp }),
  });
  const setCookie = verifyRes.headers.get('set-cookie');
  const verifyBody = (await verifyRes.json()) as any;
  return {
    setCookie,
    cookiePair: extractCookiePair(setCookie),
    customer: verifyBody.data.customer,
  };
}

describe('SPEXSY Phase 3.2 Session Management & Isolation', () => {
  it('sets HttpOnly SameSite=Lax cookie, resolves /auth/session and /customers/me, and revokes on logout', async () => {
    // Unauthenticated /customers/me must fail with 401
    const unauthMe = await fetch(`${baseUrl}/api/v1/customers/me`);
    expect(unauthMe.status).toBe(401);

    // Untrusted headers without valid session cookie must NOT authenticate
    const spoofedMe = await fetch(`${baseUrl}/api/v1/customers/me`, {
      headers: { 'x-customer-id': 'cust-fake-123' },
    });
    expect(spoofedMe.status).toBe(401);

    const auth = await registerAndLogin('Meera Rao', '9845044332', 'meera.session@example.com');
    expect(auth.setCookie).toContain('HttpOnly');
    expect(auth.setCookie).toContain('SameSite=Lax');
    expect(auth.cookiePair).toMatch(/^spexsy_session=.+/);

    // Authenticated session check
    const sessionRes = await fetch(`${baseUrl}/api/v1/auth/session`, {
      headers: { Cookie: auth.cookiePair },
    });
    const sessionBody = (await sessionRes.json()) as any;
    expect(sessionRes.status).toBe(200);
    expect(sessionBody.data.authenticated).toBe(true);
    expect(sessionBody.data.customer.customerId).toBe(auth.customer.customerId);

    // Authenticated /customers/me
    const meRes = await fetch(`${baseUrl}/api/v1/customers/me`, {
      headers: { Cookie: auth.cookiePair },
    });
    const meBody = (await meRes.json()) as any;
    expect(meRes.status).toBe(200);
    expect(meBody.data.customer.fullName).toBe('Meera Rao');

    // Logout revokes session
    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { Cookie: auth.cookiePair },
    });
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get('set-cookie')).toContain('Max-Age=0');

    // Reusing revoked cookie fails
    const postLogoutMe = await fetch(`${baseUrl}/api/v1/customers/me`, {
      headers: { Cookie: auth.cookiePair },
    });
    expect(postLogoutMe.status).toBe(401);
  });

  it('isolates customer sessions so Customer A only sees Customer A profile', async () => {
    const custA = await registerAndLogin('Customer A', '9845010101', 'a@example.com');
    const custB = await registerAndLogin('Customer B', '9845020202', 'b@example.com');

    const meA = await fetch(`${baseUrl}/api/v1/customers/me`, {
      headers: { Cookie: custA.cookiePair },
    });
    const meB = await fetch(`${baseUrl}/api/v1/customers/me`, {
      headers: { Cookie: custB.cookiePair },
    });

    const bodyA = (await meA.json()) as any;
    const bodyB = (await meB.json()) as any;

    expect(bodyA.data.customer.customerId).toBe(custA.customer.customerId);
    expect(bodyB.data.customer.customerId).toBe(custB.customer.customerId);
    expect(bodyA.data.customer.customerId).not.toBe(bodyB.data.customer.customerId);
  });
});
