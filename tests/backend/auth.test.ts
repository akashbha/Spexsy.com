import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadServerConfig } from '../../server/config/env.js';
import { resetDevRateLimits } from '../../server/core/http.js';
import { getAuthProvider } from '../../server/modules/auth/auth.service.js';
import { DevelopmentAuthProvider } from '../../server/providers/auth/DevelopmentAuthProvider.js';
import { handleApiRequest } from '../../server/router.js';

let server: http.Server;
let baseUrl: string;

const testConfig = loadServerConfig({
  APP_ENV: 'test',
  DATA_PROVIDER: 'memory',
  AUTH_PROVIDER: 'development',
  RATE_LIMIT_MAX_REQUESTS: '200',
  OTP_RESEND_COOLDOWN_SECONDS: '30',
  OTP_MAX_ATTEMPTS: '3',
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

async function postJson(path: string, body: unknown) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { res, body: (await res.json()) as any };
}

async function getDevOtp(challengeId: string): Promise<string> {
  const res = await fetch(
    `${baseUrl}/api/v1/auth/dev/last-otp?challengeId=${encodeURIComponent(challengeId)}`
  );
  const body = (await res.json()) as any;
  return body.data.otp;
}

describe('SPEXSY Phase 3.2 OTP & Auth Security', () => {
  it('supports login and recovery OTP flows for registered customers and avoids enumeration on unknown numbers', async () => {
    const mobile = '9845077123';
    const regStart = await postJson('/api/v1/auth/register/start', {
      fullName: 'Kiran Hegde',
      mobileNumber: mobile,
      email: 'kiran.hegde@example.com',
      consentGiven: true,
    });
    const regOtp = await getDevOtp(regStart.body.data.challengeId);
    const regVerify = await postJson('/api/v1/auth/register/verify', {
      challengeId: regStart.body.data.challengeId,
      otp: regOtp,
    });
    expect(regVerify.res.status).toBe(201);

    // Unknown number login/start returns generic 200 without revealing existence
    const unknownLogin = await postJson('/api/v1/auth/login/start', {
      mobileNumber: '9000099999',
    });
    expect(unknownLogin.res.status).toBe(200);
    expect(unknownLogin.body.data.challengeId).toBeTruthy();

    // Known number login flow
    const loginStart = await postJson('/api/v1/auth/login/start', {
      mobileNumber: mobile,
    });
    expect(loginStart.res.status).toBe(200);
    const loginOtp = await getDevOtp(loginStart.body.data.challengeId);
    const loginVerify = await postJson('/api/v1/auth/login/verify', {
      challengeId: loginStart.body.data.challengeId,
      otp: loginOtp,
    });
    expect(loginVerify.res.status).toBe(200);
    expect(loginVerify.body.data.customer.fullName).toBe('Kiran Hegde');

    // OTP reuse must fail
    const reuseAttempt = await postJson('/api/v1/auth/login/verify', {
      challengeId: loginStart.body.data.challengeId,
      otp: loginOtp,
    });
    expect(reuseAttempt.res.status).toBe(400);

    // Account recovery flow
    const recoverStart = await postJson('/api/v1/auth/recover/start', {
      mobileNumber: mobile,
    });
    expect(recoverStart.res.status).toBe(200);
    const recoverOtp = await getDevOtp(recoverStart.body.data.challengeId);
    const recoverVerify = await postJson('/api/v1/auth/recover/verify', {
      challengeId: recoverStart.body.data.challengeId,
      otp: recoverOtp,
    });
    expect(recoverVerify.res.status).toBe(200);
    expect(recoverVerify.body.data.customer.customerId).toBe(
      regVerify.body.data.customer.customerId
    );
  });

  it('rejects hardcoded 482910, enforces max attempts, and rejects expired challenges', async () => {
    const start = await postJson('/api/v1/auth/register/start', {
      fullName: 'Test Attempts',
      mobileNumber: '9845066554',
      email: 'attempts@example.com',
      consentGiven: true,
    });
    const challengeId = start.body.data.challengeId as string;

    // 3 wrong attempts (configured max = 3)
    for (let i = 0; i < 3; i++) {
      const bad = await postJson('/api/v1/auth/register/verify', {
        challengeId,
        otp: '482910',
      });
      expect(bad.res.status).toBe(400);
    }

    // Even the real OTP is now locked out after exceeding max attempts
    const realOtp = await getDevOtp(challengeId);
    const afterLock = await postJson('/api/v1/auth/register/verify', {
      challengeId,
      otp: realOtp,
    });
    expect(afterLock.res.status).toBe(429);

    // Expired challenge test
    const start2 = await postJson('/api/v1/auth/register/start', {
      fullName: 'Test Expiry',
      mobileNumber: '9845066555',
      email: 'expiry@example.com',
      consentGiven: true,
    });
    const challengeId2 = start2.body.data.challengeId as string;
    const otp2 = await getDevOtp(challengeId2);
    const provider = getAuthProvider(testConfig);
    if (provider instanceof DevelopmentAuthProvider) {
      provider.expireChallengeForTest(challengeId2);
    }
    const expiredRes = await postJson('/api/v1/auth/register/verify', {
      challengeId: challengeId2,
      otp: otp2,
    });
    expect(expiredRes.res.status).toBe(400);
    expect(expiredRes.body.error.message).toMatch(/expired/i);
  });

  it('enforces resend cooldown and purpose binding', async () => {
    const start = await postJson('/api/v1/auth/register/start', {
      fullName: 'Cooldown User',
      mobileNumber: '9845055443',
      email: 'cooldown@example.com',
      consentGiven: true,
    });
    const challengeId = start.body.data.challengeId as string;
    const otp = await getDevOtp(challengeId);

    // Immediate resend must be blocked by 30s cooldown
    const resendTooFast = await postJson('/api/v1/auth/otp/resend', {
      challengeId,
    });
    expect(resendTooFast.res.status).toBe(429);

    // Purpose mismatch: register challenge cannot be verified via login/verify
    const wrongPurpose = await postJson('/api/v1/auth/login/verify', {
      challengeId,
      otp,
    });
    expect(wrongPurpose.res.status).toBe(400);
  });

  it('blocks development auth provider and dev OTP endpoint in production mode', async () => {
    const defaultProdConfig = loadServerConfig({
      APP_ENV: 'production',
      DATA_PROVIDER: 'memory',
    });
    expect(defaultProdConfig.authProvider).toBe('supabase');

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
    const prodPort = (prodServer.address() as AddressInfo).port;
    const prodUrl = `http://127.0.0.1:${prodPort}`;

    try {
      const devOtpRes = await fetch(`${prodUrl}/api/v1/auth/dev/last-otp?challengeId=abc`);
      expect([404, 503]).toContain(devOtpRes.status);

      const loginRes = await fetch(`${prodUrl}/api/v1/auth/login/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobileNumber: '9845012345' }),
      });
      expect(loginRes.status).toBe(503);
    } finally {
      await new Promise<void>((resolve, reject) => {
        prodServer.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });
});
