import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadServerConfig } from '../../server/config/env.js';
import { resetDevRateLimits } from '../../server/core/http.js';
import { SupabaseRestClient } from '../../server/repositories/supabase/supabaseClient.js';
import { SupabaseCustomerRepository } from '../../server/repositories/supabase/SupabaseCustomerRepository.js';
import { SupabaseCustomerAccountRepository } from '../../server/repositories/supabase/SupabaseCustomerAccountRepository.js';
import { SupabaseEngagementRepository } from '../../server/repositories/supabase/SupabaseEngagementRepository.js';
import { SupabaseStaffRepository } from '../../server/repositories/supabase/SupabaseStaffRepository.js';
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

async function registerCustomer(fullName: string, mobileNumber: string, email: string): Promise<{ cookie: string; customerId: string }> {
  const start = await fetch(`${baseUrl}/api/v1/auth/register/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName,
      mobileNumber,
      email,
      preferredStoreId: 'spexsy-kengeri',
      birthMonth: 'October',
      consentGiven: true,
    }),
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
  const body = (await verify.json()) as any;
  return {
    cookie: (verify.headers.get('set-cookie') || '').split(';')[0] ?? '',
    customerId: body.data.customer.customerId,
  };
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

describe('Phase 2 & 3/4 Auth, Profile, Permissions & Engagement Modules (10-14)', () => {
  it('enforces Google OAuth PKCE first-time creation, returning login, identity protection, and session refresh', async () => {
    const originalFetch = globalThis.fetch;
    const prevSupaUrl = process.env.SUPABASE_URL;
    const prevPubKey = process.env.SUPABASE_PUBLISHABLE_KEY;
    const prevSecret = process.env.SUPABASE_SECRET_KEY;

    process.env.SUPABASE_URL = 'https://mock-project.supabase.co';
    process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
    process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';

    const supabaseCfg = loadServerConfig({
      APP_ENV: 'test',
      DATA_PROVIDER: 'memory',
      AUTH_PROVIDER: 'supabase',
      SUPABASE_URL: 'https://mock-project.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      SUPABASE_SECRET_KEY: 'sb_secret_test',
      RATE_LIMIT_MAX_REQUESTS: '500',
    });

    const supaServer = http.createServer((req, res) => {
      void handleApiRequest(req, res, supabaseCfg);
    });
    await new Promise<void>((resolve) => supaServer.listen(0, '127.0.0.1', () => resolve()));
    const supaBaseUrl = `http://127.0.0.1:${(supaServer.address() as AddressInfo).port}`;

    let currentOAuthUserId = 'google-uid-1';
    let currentOAuthEmail = 'priya.google@example.com';

    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const targetUrl = typeof input === 'string' ? input : input.toString();
      if (targetUrl.startsWith('https://mock-project.supabase.co/auth/v1/token?grant_type=pkce')) {
        return new Response(
          JSON.stringify({
            access_token: 'access-tok-1',
            refresh_token: 'refresh-tok-1',
            expires_in: 3600,
            user: {
              id: currentOAuthUserId,
              email: currentOAuthEmail,
              email_confirmed_at: '2026-01-01T00:00:00Z',
              user_metadata: { full_name: 'Priya Google' },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return originalFetch(input, init);
    });

    try {
      // 1. Get Google OAuth URL & PKCE cookie
      const urlRes = await originalFetch(`${supaBaseUrl}/api/v1/auth/google/url`);
      expect(urlRes.status).toBe(200);
      const urlJson = (await urlRes.json()) as any;
      expect(urlJson.data.url).toContain('provider=google');
      expect(urlJson.data.url).toContain('code_challenge_method=s256');
      const pkceCookie = (urlRes.headers.get('set-cookie') || '').split(';')[0] ?? '';
      const oauthUrlObj = new URL(urlJson.data.url);
      const state = oauthUrlObj.searchParams.get('state');

      // 2. First-time Google OAuth callback creates customer profile cleanly
      const cb1 = await originalFetch(`${supaBaseUrl}/api/v1/auth/google/callback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: pkceCookie },
        body: JSON.stringify({ code: 'auth-code-1', state }),
      });
      expect(cb1.status).toBe(200);
      const cb1Json = (await cb1.json()) as any;
      expect(cb1Json.data.customer.fullName).toBe('Priya Google');
      expect(cb1Json.data.customer.emailVerified).toBe(true);
      const custCookie =
        (cb1.headers.getSetCookie?.() ?? [cb1.headers.get('set-cookie') || ''])
          .find((c) => c.startsWith('spexsy_session='))
          ?.split(';')[0] ?? '';
      const firstId = cb1Json.data.customer.customerId;

      // 3. Google user cannot access staff dashboard API
      const staffForbidden = await originalFetch(`${supaBaseUrl}/api/v1/staff/customers`, {
        headers: { Cookie: custCookie },
      });
      expect(staffForbidden.status).toBe(401);

      // 4. Customer can add optional mobile & birth month via profile PATCH
      const patchRes = await originalFetch(`${supaBaseUrl}/api/v1/customers/me`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: custCookie },
        body: JSON.stringify({ mobileNumber: '9845099881', birthMonth: 'August' }),
      });
      expect(patchRes.status).toBe(200);
      const patchJson = (await patchRes.json()) as any;
      expect(patchJson.data.customer.mobileMasked).toContain('9881');
      expect(patchJson.data.customer.birthMonth).toBe('August');

      // 5. Session refresh rotates session safely and returns no-store cache headers
      const sessionRes = await originalFetch(`${supaBaseUrl}/api/v1/auth/session`, {
        headers: { Cookie: custCookie },
      });
      expect(sessionRes.headers.get('cache-control')).toContain('no-store');
      expect(((await sessionRes.json()) as any).data.authenticated).toBe(true);

      const refreshRes = await originalFetch(`${supaBaseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: custCookie },
        body: '{}',
      });
      expect(refreshRes.status).toBe(200);
      expect(((await refreshRes.json()) as any).data.refreshed).toBe(true);

      // 6. Returning Google sign-in reuses existing customer record (no duplicate)
      const urlRes2 = await originalFetch(`${supaBaseUrl}/api/v1/auth/google/url`);
      const pkce2 = (urlRes2.headers.get('set-cookie') || '').split(';')[0] ?? '';
      const state2 = new URL(((await urlRes2.json()) as any).data.url).searchParams.get('state');
      const cb2 = await originalFetch(`${supaBaseUrl}/api/v1/auth/google/callback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: pkce2 },
        body: JSON.stringify({ code: 'auth-code-2', state: state2 }),
      });
      expect(cb2.status).toBe(200);
      expect(((await cb2.json()) as any).data.customer.customerId).toBe(firstId);

      // 7. Different authUserId with same email must be rejected safely (403)
      currentOAuthUserId = 'google-uid-hijack';
      const urlRes3 = await originalFetch(`${supaBaseUrl}/api/v1/auth/google/url`);
      const pkce3 = (urlRes3.headers.get('set-cookie') || '').split(';')[0] ?? '';
      const state3 = new URL(((await urlRes3.json()) as any).data.url).searchParams.get('state');
      const cb3 = await originalFetch(`${supaBaseUrl}/api/v1/auth/google/callback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: pkce3 },
        body: JSON.stringify({ code: 'auth-code-3', state: state3 }),
      });
      expect(cb3.status).toBe(403);
    } finally {
      vi.unstubAllGlobals();
      await new Promise<void>((r) => supaServer.close(() => r()));
      if (prevSupaUrl === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = prevSupaUrl;
      if (prevPubKey === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY;
      else process.env.SUPABASE_PUBLISHABLE_KEY = prevPubKey;
      if (prevSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
      else process.env.SUPABASE_SECRET_KEY = prevSecret;
    }
  });

  it('synchronizes customer purchases, birthdays, referrals, feedback, enquiries and analytics with strict role/branch isolation', async () => {
    const cust = await registerCustomer('Sync Tester', '9845099882', 'sync.tester@example.com');
    const adminCookie = await staffLogin('admin.dev@spexsy.local');
    const mallathalliCookie = await staffLogin('mallathalli.staff@spexsy.local');

    // Customer cannot access staff engagement routes
    const forbidden = await fetch(`${baseUrl}/api/v1/staff/referrals`, {
      headers: { Cookie: cust.cookie },
    });
    expect(forbidden.status).toBe(401);

    // Mallathalli Store Associate has customers:read + feedback:manage, NOT customers:update or referrals:manage
    const assocReadCust = await fetch(`${baseUrl}/api/v1/staff/customers`, {
      headers: { Cookie: mallathalliCookie },
    });
    expect(assocReadCust.status).toBe(200);
    // Kengeri customer must not appear in Mallathalli associate customer directory
    const assocJson = (await assocReadCust.json()) as any;
    expect(assocJson.data.items.some((c: any) => c.customerId === cust.customerId)).toBe(false);

    const assocDenyPurchase = await fetch(`${baseUrl}/api/v1/staff/purchases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: mallathalliCookie },
      body: JSON.stringify({
        customerId: cust.customerId,
        storeId: 'spexsy-mallathalli',
        summary: 'Unauthorized purchase log',
      }),
    });
    expect(assocDenyPurchase.status).toBe(403);

    // Admin finds Kengeri customer and verifies in-store purchase (Module 10)
    const adminCustRes = await fetch(`${baseUrl}/api/v1/staff/customers?search=Sync%20Tester`, {
      headers: { Cookie: adminCookie },
    });
    expect(adminCustRes.status).toBe(200);
    expect(((await adminCustRes.json()) as any).data.items.length).toBe(1);

    // Customer tries referral before verified purchase -> 403
    const refLocked = await fetch(`${baseUrl}/api/v1/customers/me/referrals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cust.cookie },
      body: JSON.stringify({ friendName: 'Asha', friendMobile: '9845099883' }),
    });
    expect(refLocked.status).toBe(403);

    // Admin logs verified purchase -> unlocks referral + increments customer stats
    const purRes = await fetch(`${baseUrl}/api/v1/staff/purchases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        customerId: cust.customerId,
        storeId: 'spexsy-kengeri',
        billReference: 'INV-9001',
        amountInr: 4200,
        summary: 'Acetate frame + Blue-cut lenses',
      }),
    });
    expect(purRes.status).toBe(201);

    // Customer claims Birthday Privilege -> Admin redeems at Kengeri (Module 11)
    const bdayClaim = await fetch(`${baseUrl}/api/v1/customers/me/birthday-benefit/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cust.cookie },
      body: '{}',
    });
    expect(bdayClaim.status).toBe(200);
    const bdayId = ((await bdayClaim.json()) as any).data.birthdayPrivilege.id;

    const bdayRedeem = await fetch(`${baseUrl}/api/v1/staff/birthday-privileges/${bdayId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'redeemed', storeId: 'spexsy-kengeri', billReference: 'INV-9002' }),
    });
    expect(bdayRedeem.status).toBe(200);
    expect(((await bdayRedeem.json()) as any).data.birthdayPrivilege.status).toBe('redeemed');

    // Customer submits referral invite -> Admin verifies it (Module 12)
    const refCreate = await fetch(`${baseUrl}/api/v1/customers/me/referrals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cust.cookie },
      body: JSON.stringify({ friendName: 'Asha', friendMobile: '9845099883', storeId: 'spexsy-kengeri' }),
    });
    expect(refCreate.status).toBe(201);
    const refId = ((await refCreate.json()) as any).data.referral.id;

    const refVerify = await fetch(`${baseUrl}/api/v1/staff/referrals/${refId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'verified', verifiedPurchaseRef: 'INV-FRIEND-1' }),
    });
    expect(refVerify.status).toBe(200);
    expect(((await refVerify.json()) as any).data.referral.status).toBe('verified');

    // Customer submits feedback with callback -> Admin resolves callback (Module 13)
    const fbCreate = await fetch(`${baseUrl}/api/v1/customers/me/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cust.cookie },
      body: JSON.stringify({
        storeId: 'spexsy-kengeri',
        rating: 5,
        comment: 'Great optical consultation',
        callbackRequested: true,
      }),
    });
    expect(fbCreate.status).toBe(201);
    const fbId = ((await fbCreate.json()) as any).data.feedback.id;

    const fbResolve = await fetch(`${baseUrl}/api/v1/staff/feedback/${fbId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'resolved', callbackResolved: true, staffNotes: 'Called customer' }),
    });
    expect(fbResolve.status).toBe(200);
    expect(((await fbResolve.json()) as any).data.feedback.callbackResolved).toBe(true);

    // Public enquiry appears in Admin Module 14 & Analytics Module 05 updates accurately
    const enqCreate = await fetch(`${baseUrl}/api/v1/enquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Sync Enquiry',
        mobileNumber: '9845099884',
        preferredStoreSlug: 'bengaluru-kengeri',
        category: 'General',
        message: 'Checking blue cut options',
        consentGiven: true,
      }),
    });
    expect(enqCreate.status).toBe(201);

    const enqList = await fetch(`${baseUrl}/api/v1/staff/enquiries`, {
      headers: { Cookie: adminCookie },
    });
    expect(enqList.status).toBe(200);
    const enqItems = ((await enqList.json()) as any).data.items;
    expect(enqItems.some((e: any) => e.customerName === 'Sync Enquiry')).toBe(true);

    const analyticsRes = await fetch(`${baseUrl}/api/v1/staff/engagement/analytics`, {
      headers: { Cookie: adminCookie },
    });
    expect(analyticsRes.status).toBe(200);
    const analytics = ((await analyticsRes.json()) as any).data.analytics;
    expect(analytics.totalVerifiedPurchases).toBeGreaterThanOrEqual(1);
    expect(analytics.referrals.verified).toBeGreaterThanOrEqual(1);
    expect(analytics.birthdayPrivileges.redeemed).toBeGreaterThanOrEqual(1);
    expect(analytics.openEnquiries).toBeGreaterThanOrEqual(1);
  });

  it('persists saved addresses, birth month integers, and engagement records in Supabase repositories', async () => {
    const dbCalls: Array<{ op: string; table: string; payload?: any }> = [];
    const mockDb = {
      async select(table: string) {
        dbCalls.push({ op: 'select', table });
        if (table === 'customers') {
          return [{
            id: 'cust-1',
            full_name: 'Supa User',
            mobile_number: '+919845011111',
            email: 'supa@example.com',
            preferred_store_id: 'spexsy-kengeri',
            birth_month: 10,
            mobile_verified: true,
            email_verified: true,
            created_at: '2026-01-01T00:00:00Z',
          }];
        }
        return [];
      },
      async insert(table: string, payload: unknown) {
        dbCalls.push({ op: 'insert', table, payload });
        return [{ id: 'row-1', ...(payload as object) }];
      },
      async update(table: string, _query: string, payload: unknown) {
        dbCalls.push({ op: 'update', table, payload });
        return [{ id: 'row-1', ...(payload as object) }];
      },
      async delete(table: string) {
        dbCalls.push({ op: 'delete', table });
      },
    } as unknown as SupabaseRestClient;

    const custRepo = new SupabaseCustomerRepository(mockDb);
    const updatedCust = await custRepo.updateProfile('cust-1', { birthMonth: 'October' });
    expect(updatedCust).toBeTruthy();
    const custUpdate = dbCalls.find((c) => c.op === 'update' && c.table === 'customers');
    expect(custUpdate?.payload.birth_month).toBe(10);

    const accRepo = new SupabaseCustomerAccountRepository(mockDb);
    const createdAddr = await accRepo.createAddress('cust-1', {
      label: 'Home',
      recipientName: 'Supa User',
      contactNumber: '9845011111',
      addressLine: '12 Kengeri Satellite Town',
      locality: 'Kengeri',
      city: 'Bengaluru',
      state: 'Karnataka',
      pinCode: '560060',
      isDefault: true,
    });
    expect(createdAddr.label).toBe('Home');
    expect(dbCalls.some((c) => c.op === 'insert' && c.table === 'customer_saved_addresses')).toBe(true);

    const staffRepo = new SupabaseStaffRepository(mockDb);
    const engRepo = new SupabaseEngagementRepository(mockDb, custRepo, staffRepo);
    await expect(
      engRepo.listStaffCustomers(['spexsy-kengeri'], { storeId: 'spexsy-mallathalli' })
    ).rejects.toThrow(/Access denied/i);
  });
});
