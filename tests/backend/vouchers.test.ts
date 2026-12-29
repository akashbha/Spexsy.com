import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { loadServerConfig } from '../../server/config/env.js';
import { resetDevRateLimits } from '../../server/core/http.js';
import { MemoryVoucherRepository } from '../../server/repositories/memory/MemoryVoucherRepository.js';
import { getRepositories } from '../../server/repositories/registry.js';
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

describe('SPEXSY Phase 3.5 ₹500 Welcome Voucher & Redemption', () => {
  it('keeps the claimed voucher attached to the customer after logout and login', async () => {
    const suffix = Date.now().toString().slice(-4);
    const mobileNumber = `98462${suffix}1`;
    const cookie = await registerCustomer(
      'Voucher Retention',
      mobileNumber,
      `voucher.retention.${suffix}@example.com`
    );

    const claimRes = await fetch(`${baseUrl}/api/v1/customers/me/vouchers/welcome/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: '{}',
    });
    expect(claimRes.status).toBe(201);
    const claimed = ((await claimRes.json()) as any).data.voucher;

    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    expect(logoutRes.status).toBe(200);

    const loginStart = await fetch(`${baseUrl}/api/v1/auth/login/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobileNumber }),
    });
    expect(loginStart.status).toBe(200);
    const challengeId = ((await loginStart.json()) as any).data.challengeId;
    const otpRes = await fetch(
      `${baseUrl}/api/v1/auth/dev/last-otp?challengeId=${encodeURIComponent(challengeId)}`
    );
    const otp = ((await otpRes.json()) as any).data.otp;
    const loginVerify = await fetch(`${baseUrl}/api/v1/auth/login/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeId, otp }),
    });
    expect(loginVerify.status).toBe(200);
    const loginCookie = (loginVerify.headers.get('set-cookie') || '').split(';')[0];

    const profileRes = await fetch(`${baseUrl}/api/v1/customers/me`, {
      headers: { Cookie: loginCookie },
    });
    expect(((await profileRes.json()) as any).data.customer.fullName).toBe('Voucher Retention');

    const voucherRes = await fetch(
      `${baseUrl}/api/v1/customers/me/vouchers/welcome`,
      { headers: { Cookie: loginCookie } }
    );
    expect(voucherRes.status).toBe(200);
    expect(((await voucherRes.json()) as any).data.voucher.id).toBe(claimed.id);

    const duplicateClaim = await fetch(
      `${baseUrl}/api/v1/customers/me/vouchers/welcome/claim`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: loginCookie },
        body: '{}',
      }
    );
    expect(duplicateClaim.status).toBe(200);
    const duplicateBody = (await duplicateClaim.json()) as any;
    expect(duplicateBody.data.alreadyExisted).toBe(true);
    expect(duplicateBody.data.voucher.id).toBe(claimed.id);
  });

  it('enforces eligibility, idempotent claim, customer isolation, and ₹2,000 boundary redemption', async () => {
    // Public config
    const cfgRes = await fetch(`${baseUrl}/api/v1/vouchers/welcome/config`);
    expect(cfgRes.status).toBe(200);
    const cfg = ((await cfgRes.json()) as any).data.config;
    expect(cfg.discountAmountPaise).toBe(50000);
    expect(cfg.minPurchasePaise).toBe(200000);

    // Anonymous claim rejected
    const anonClaim = await fetch(`${baseUrl}/api/v1/customers/me/vouchers/welcome/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(anonClaim.status).toBe(401);

    const custA = await registerCustomer('Priya Voucher', '9845090001', 'priya.v@example.com');
    const custB = await registerCustomer('Other Customer', '9845090002', 'other.v@example.com');

    // Claim voucher
    const claim1 = await fetch(`${baseUrl}/api/v1/customers/me/vouchers/welcome/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custA },
      body: '{}',
    });
    expect(claim1.status).toBe(201);
    const v1 = ((await claim1.json()) as any).data.voucher;
    expect(v1.displayCode).toMatch(/^SPX500-/);
    expect(v1.status).toBe('ACTIVE');

    // Idempotent duplicate claim returns same voucher
    const claim2 = await fetch(`${baseUrl}/api/v1/customers/me/vouchers/welcome/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custA },
      body: '{}',
    });
    expect(claim2.status).toBe(200);
    const claim2Body = (await claim2.json()) as any;
    expect(claim2Body.data.alreadyExisted).toBe(true);
    expect(claim2Body.data.voucher.id).toBe(v1.id);

    // Customer B cannot read Customer A's voucher
    const crossRead = await fetch(`${baseUrl}/api/v1/customers/me/vouchers/${encodeURIComponent(v1.id)}`, {
      headers: { Cookie: custB },
    });
    expect(crossRead.status).toBe(404);

    // Staff validate & redeem
    const kengeriMgr = await staffLogin('kengeri.manager@spexsy.local');
    const valRes = await fetch(`${baseUrl}/api/v1/staff/vouchers/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: kengeriMgr },
      body: JSON.stringify({ codeOrToken: v1.qrToken }),
    });
    expect(valRes.status).toBe(200);
    expect(((await valRes.json()) as any).data.valid).toBe(true);

    // Below ₹2,000 (₹1,999 = 199900 paise) rejected
    const belowMin = await fetch(`${baseUrl}/api/v1/staff/vouchers/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: kengeriMgr },
      body: JSON.stringify({
        codeOrToken: v1.displayCode,
        storeId: 'spexsy-kengeri',
        purchaseCategory: 'Spectacles',
        eligibleBillPaise: 199900,
        invoiceReference: 'INV-KNG-001',
      }),
    });
    expect(belowMin.status).toBe(400);

    // Contact lens category rejected
    const clReject = await fetch(`${baseUrl}/api/v1/staff/vouchers/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: kengeriMgr },
      body: JSON.stringify({
        codeOrToken: v1.displayCode,
        storeId: 'spexsy-kengeri',
        purchaseCategory: 'Contact Lenses',
        eligibleBillPaise: 250000,
        invoiceReference: 'INV-KNG-002',
      }),
    });
    expect(clReject.status).toBe(400);

    // Exact ₹2,000 boundary (200000 paise) succeeds
    const redeemOk = await fetch(`${baseUrl}/api/v1/staff/vouchers/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: kengeriMgr },
      body: JSON.stringify({
        codeOrToken: v1.displayCode,
        storeId: 'spexsy-kengeri',
        purchaseCategory: 'Spectacles',
        eligibleBillPaise: 200000,
        invoiceReference: 'INV-KNG-003',
      }),
    });
    expect(redeemOk.status).toBe(200);
    const redBody = (await redeemOk.json()) as any;
    expect(redBody.data.voucher.status).toBe('REDEEMED');
    expect(redBody.data.redemption.finalPayablePaise).toBe(150000);

    // Duplicate redemption rejected
    const dupRedeem = await fetch(`${baseUrl}/api/v1/staff/vouchers/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: kengeriMgr },
      body: JSON.stringify({
        codeOrToken: v1.displayCode,
        storeId: 'spexsy-kengeri',
        purchaseCategory: 'Spectacles',
        eligibleBillPaise: 200000,
        invoiceReference: 'INV-KNG-004',
      }),
    });
    expect(dupRedeem.status).toBe(409);
  });

  it('rejects expired vouchers, enforces admin-only config updates, and returns analytics', async () => {
    const custC = await registerCustomer('Expired User', '9845090003', 'exp.v@example.com');
    const claimRes = await fetch(`${baseUrl}/api/v1/customers/me/vouchers/welcome/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: custC },
      body: '{}',
    });
    const vExp = ((await claimRes.json()) as any).data.voucher;

    const repos = getRepositories(testConfig);
    if (repos.vouchers instanceof MemoryVoucherRepository) {
      repos.vouchers.expireVoucherForTest(vExp.id);
    }

    const adminCookie = await staffLogin('admin.dev@spexsy.local');
    const mgrCookie = await staffLogin('kengeri.manager@spexsy.local');

    const redeemExp = await fetch(`${baseUrl}/api/v1/staff/vouchers/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        codeOrToken: vExp.displayCode,
        storeId: 'spexsy-kengeri',
        purchaseCategory: 'Spectacles',
        eligibleBillPaise: 300000,
        invoiceReference: 'INV-EXP-001',
      }),
    });
    expect(redeemExp.status).toBe(400);

    // Manager cannot update rewards config
    const mgrCfg = await fetch(`${baseUrl}/api/v1/staff/rewards/config`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: mgrCookie },
      body: JSON.stringify({ validityDays: 45 }),
    });
    expect(mgrCfg.status).toBe(403);

    // Admin updates rewards config
    const adminCfg = await fetch(`${baseUrl}/api/v1/staff/rewards/config`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ validityDays: 45 }),
    });
    expect(adminCfg.status).toBe(200);
    expect(((await adminCfg.json()) as any).data.config.validityDays).toBe(45);

    // Summary analytics
    const summaryRes = await fetch(`${baseUrl}/api/v1/staff/vouchers/summary`, {
      headers: { Cookie: adminCookie },
    });
    expect(summaryRes.status).toBe(200);
    const summary = ((await summaryRes.json()) as any).data.summary;
    expect(summary.totalIssued).toBeGreaterThanOrEqual(2);
    expect(summary.redeemedCount).toBeGreaterThanOrEqual(1);
    expect(summary.expiredCount).toBeGreaterThanOrEqual(1);
  });

  it('generates a standards-compliant QR code that decodes to the exact opaque qrToken', () => {
    const opaqueToken = 'spxv1_testtoken1234567890abcdef';
    const qr = QRCode.create(opaqueToken, { errorCorrectionLevel: 'M' });
    const dim = qr.modules.size;
    const scale = 4;
    const quiet = 4;
    const side = (dim + quiet * 2) * scale;
    const rgba = new Uint8ClampedArray(side * side * 4);
    rgba.fill(255);

    for (let r = 0; r < dim; r += 1) {
      for (let c = 0; c < dim; c += 1) {
        if (qr.modules.get(r, c)) {
          for (let dy = 0; dy < scale; dy += 1) {
            for (let dx = 0; dx < scale; dx += 1) {
              const py = (r + quiet) * scale + dy;
              const px = (c + quiet) * scale + dx;
              const idx = (py * side + px) * 4;
              rgba[idx] = 21;
              rgba[idx + 1] = 21;
              rgba[idx + 2] = 21;
              rgba[idx + 3] = 255;
            }
          }
        }
      }
    }

    const decoded = jsQR(rgba, side, side);
    expect(decoded).not.toBeNull();
    expect(decoded?.data).toBe(opaqueToken);
  });
});
