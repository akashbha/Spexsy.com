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

async function staffLogin(email: string) {
  const startRes = await fetch(`${baseUrl}/api/v1/staff/auth/login/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const startBody = (await startRes.json()) as any;
  const challengeId = startBody.data.challengeId as string;

  const otpRes = await fetch(
    `${baseUrl}/api/v1/staff/auth/dev/last-otp?challengeId=${encodeURIComponent(challengeId)}`
  );
  const otp = ((await otpRes.json()) as any).data.otp as string;

  const verifyRes = await fetch(`${baseUrl}/api/v1/staff/auth/login/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, otp }),
  });
  const setCookie = verifyRes.headers.get('set-cookie');
  const cookiePair = setCookie ? setCookie.split(';')[0] ?? '' : '';
  return { verifyRes, verifyBody: (await verifyRes.json()) as any, setCookie, cookiePair };
}

describe('SPEXSY Phase 3.3 Staff Authentication & Session Separation', () => {
  it('authenticates synthetic admin, restores session, and revokes on logout', async () => {
    // Unauthenticated /staff/me must fail with 401
    const unauth = await fetch(`${baseUrl}/api/v1/staff/me`);
    expect(unauth.status).toBe(401);

    const auth = await staffLogin('admin.dev@spexsy.local');
    expect(auth.verifyRes.status).toBe(200);
    expect(auth.setCookie).toContain('spexsy_staff_session=');
    expect(auth.setCookie).toContain('HttpOnly');
    expect(auth.verifyBody.data.staff.roleId).toBe('admin');

    // Session restoration
    const sessionRes = await fetch(`${baseUrl}/api/v1/staff/auth/session`, {
      headers: { Cookie: auth.cookiePair },
    });
    const sessionBody = (await sessionRes.json()) as any;
    expect(sessionRes.status).toBe(200);
    expect(sessionBody.data.authenticated).toBe(true);
    expect(sessionBody.data.staff.email).toBe('admin.dev@spexsy.local');

    // Logout revokes staff session
    const logoutRes = await fetch(`${baseUrl}/api/v1/staff/auth/logout`, {
      method: 'POST',
      headers: { Cookie: auth.cookiePair },
    });
    expect(logoutRes.status).toBe(200);

    const postLogout = await fetch(`${baseUrl}/api/v1/staff/me`, {
      headers: { Cookie: auth.cookiePair },
    });
    expect(postLogout.status).toBe(401);
  });

  it('rejects inactive staff login and incorrect OTP', async () => {
    const inactiveStart = await fetch(`${baseUrl}/api/v1/staff/auth/login/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'inactive.dev@spexsy.local' }),
    });
    expect(inactiveStart.status).toBe(403);

    const adminStart = await fetch(`${baseUrl}/api/v1/staff/auth/login/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin.dev@spexsy.local' }),
    });
    const challengeId = ((await adminStart.json()) as any).data.challengeId;
    const badVerify = await fetch(`${baseUrl}/api/v1/staff/auth/login/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeId, otp: '000000' }),
    });
    expect(badVerify.status).toBe(400);
  });

  it('keeps customer and staff sessions strictly separated', async () => {
    // Register a customer and get customer session cookie
    const regStart = await fetch(`${baseUrl}/api/v1/auth/register/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Customer Isolation',
        mobileNumber: '9845033221',
        email: 'cust.iso@example.com',
        consentGiven: true,
      }),
    });
    const regChallenge = ((await regStart.json()) as any).data.challengeId;
    const otpRes = await fetch(
      `${baseUrl}/api/v1/auth/dev/last-otp?challengeId=${encodeURIComponent(regChallenge)}`
    );
    const otp = ((await otpRes.json()) as any).data.otp;
    const regVerify = await fetch(`${baseUrl}/api/v1/auth/register/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeId: regChallenge, otp }),
    });
    const custCookie = (regVerify.headers.get('set-cookie') || '').split(';')[0] ?? '';

    // Customer cookie must be rejected by staff endpoints
    const staffMeWithCust = await fetch(`${baseUrl}/api/v1/staff/me`, {
      headers: { Cookie: custCookie },
    });
    expect(staffMeWithCust.status).toBe(401);
  });

  it('blocks development staff auth in production mode', async () => {
    const prodConfig = loadServerConfig({
      APP_ENV: 'production',
      DATA_PROVIDER: 'memory',
      AUTH_PROVIDER: 'development',
    });
    const prodServer = http.createServer((req, res) => {
      void handleApiRequest(req, res, prodConfig);
    });
    await new Promise<void>((resolve) => {
      prodServer.listen(0, '127.0.0.1', () => resolve());
    });
    const prodUrl = `http://127.0.0.1:${(prodServer.address() as AddressInfo).port}`;

    try {
      const res = await fetch(`${prodUrl}/api/v1/staff/auth/login/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin.dev@spexsy.local' }),
      });
      expect(res.status).toBe(503);
    } finally {
      await new Promise<void>((resolve, reject) => {
        prodServer.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });
});
