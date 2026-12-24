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
  OTP_RESEND_COOLDOWN_SECONDS: '30',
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

async function postJson(path: string, body: unknown, cookie?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  return { res, body: (await res.json()) as any };
}

describe('SPEXSY Phase 3.2 Registration & Verification', () => {
  it('registers a customer via OTP without exposing OTP in public response or creating pre-verification session', async () => {
    const start = await postJson('/api/v1/auth/register/start', {
      fullName: 'Asha Nair',
      mobileNumber: '+91 98450 22334',
      email: 'ASHA.NAIR@Example.com',
      preferredStoreId: 'spexsy-kengeri',
      birthMonth: 'October',
      consentGiven: true,
    });

    expect(start.res.status).toBe(200);
    expect(start.body.success).toBe(true);
    expect(start.body.data.challengeId).toBeTruthy();
    expect(start.body.data.purpose).toBe('register');
    expect(start.body.data.maskedDestination).toContain('334');
    // Public response must never contain an OTP field
    expect(JSON.stringify(start.body)).not.toMatch(/482910/);
    expect(start.body.data.otp).toBeUndefined();
    expect(start.res.headers.get('set-cookie')).toBeNull();

    // Unverified session must still be unauthenticated
    const preSessionRes = await fetch(`${baseUrl}/api/v1/auth/session`);
    const preSessionBody = (await preSessionRes.json()) as any;
    expect(preSessionBody.data.authenticated).toBe(false);

    // Fetch localhost-only test OTP
    const devOtpRes = await fetch(
      `${baseUrl}/api/v1/auth/dev/last-otp?challengeId=${encodeURIComponent(start.body.data.challengeId)}`
    );
    expect(devOtpRes.status).toBe(200);
    const devOtpBody = (await devOtpRes.json()) as any;
    expect(devOtpBody.data.otp).toMatch(/^\d{6}$/);

    // Verify OTP and establish session cookie
    const verify = await postJson('/api/v1/auth/register/verify', {
      challengeId: start.body.data.challengeId,
      otp: devOtpBody.data.otp,
    });

    expect(verify.res.status).toBe(201);
    expect(verify.body.success).toBe(true);
    expect(verify.body.data.customer.fullName).toBe('Asha Nair');
    expect(verify.body.data.customer.email).toBe('asha.nair@example.com');
    expect(verify.body.data.customer.mobileVerified).toBe(true);
    expect(verify.res.headers.get('set-cookie')).toContain('spexsy_session=');
  });

  it('rejects registration when consentGiven is false or mobile is invalid', async () => {
    const noConsent = await postJson('/api/v1/auth/register/start', {
      fullName: 'Vikram Rao',
      mobileNumber: '9845011122',
      email: 'vikram@example.com',
      consentGiven: false,
    });
    expect(noConsent.res.status).toBe(400);
    expect(noConsent.body.error.code).toBe('VALIDATION_ERROR');

    const badMobile = await postJson('/api/v1/auth/register/start', {
      fullName: 'Vikram Rao',
      mobileNumber: '12345',
      email: 'vikram@example.com',
      consentGiven: true,
    });
    expect(badMobile.res.status).toBe(400);
    expect(badMobile.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects duplicate registration for an already registered mobile number', async () => {
    const mobile = '9845099881';
    const start1 = await postJson('/api/v1/auth/register/start', {
      fullName: 'First User',
      mobileNumber: mobile,
      email: 'first.dup@example.com',
      consentGiven: true,
    });
    const otp1Res = await fetch(
      `${baseUrl}/api/v1/auth/dev/last-otp?challengeId=${encodeURIComponent(start1.body.data.challengeId)}`
    );
    const otp1 = ((await otp1Res.json()) as any).data.otp;
    const verify1 = await postJson('/api/v1/auth/register/verify', {
      challengeId: start1.body.data.challengeId,
      otp: otp1,
    });
    expect(verify1.res.status).toBe(201);

    const start2 = await postJson('/api/v1/auth/register/start', {
      fullName: 'Duplicate User',
      mobileNumber: mobile,
      email: 'second.dup@example.com',
      consentGiven: true,
    });
    expect(start2.res.status).toBe(400);
    expect(start2.body.error.code).toBe('VALIDATION_ERROR');
  });
});
