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

describe('SPEXSY Phase 3.3 RBAC, Store Isolation & Staff Management', () => {
  it('enforces store isolation for Kengeri, Mallathalli, and multi-store optometrist', async () => {
    const kengeriCookie = await staffLogin('kengeri.manager@spexsy.local');
    const mallathalliCookie = await staffLogin('mallathalli.staff@spexsy.local');
    const optomCookie = await staffLogin('optom.dev@spexsy.local');

    const kengeriStores = ((await (await fetch(`${baseUrl}/api/v1/staff/me/stores`, {
      headers: { Cookie: kengeriCookie },
    })).json()) as any).data.permittedStores;
    expect(kengeriStores).toEqual(['spexsy-kengeri']);

    const mallathalliStores = ((await (await fetch(`${baseUrl}/api/v1/staff/me/stores`, {
      headers: { Cookie: mallathalliCookie },
    })).json()) as any).data.permittedStores;
    expect(mallathalliStores).toEqual(['spexsy-mallathalli']);

    const optomStores = ((await (await fetch(`${baseUrl}/api/v1/staff/me/stores`, {
      headers: { Cookie: optomCookie },
    })).json()) as any).data.permittedStores;
    expect(optomStores).toEqual(['spexsy-kengeri', 'spexsy-mallathalli']);
  });

  it('restricts staff management to admin and protects last active admin', async () => {
    const adminCookie = await staffLogin('admin.dev@spexsy.local');
    const managerCookie = await staffLogin('kengeri.manager@spexsy.local');

    // Store manager cannot list or create staff
    const mgrList = await fetch(`${baseUrl}/api/v1/staff/users`, {
      headers: { Cookie: managerCookie },
    });
    expect(mgrList.status).toBe(403);

    // Admin cannot deactivate the last active admin
    const deactivateLastAdmin = await fetch(`${baseUrl}/api/v1/staff/users/staff-admin-01/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ isActive: false }),
    });
    expect(deactivateLastAdmin.status).toBe(403);

    // Admin creates a new synthetic employee
    const createRes = await fetch(`${baseUrl}/api/v1/staff/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        fullName: 'New Kengeri Associate',
        email: 'new.assoc@spexsy.local',
        roleId: 'store_associate',
        assignedStoreIds: ['spexsy-kengeri'],
      }),
    });
    expect(createRes.status).toBe(201);
    const createdUser = ((await createRes.json()) as any).data.user;

    // New associate logs in, then admin deactivates them -> their session is immediately invalidated
    const assocCookie = await staffLogin('new.assoc@spexsy.local');
    const beforeDeactivate = await fetch(`${baseUrl}/api/v1/staff/me`, {
      headers: { Cookie: assocCookie },
    });
    expect(beforeDeactivate.status).toBe(200);

    const deactivateRes = await fetch(
      `${baseUrl}/api/v1/staff/users/${encodeURIComponent(createdUser.staffId)}/status`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({ isActive: false }),
      }
    );
    expect(deactivateRes.status).toBe(200);

    const afterDeactivate = await fetch(`${baseUrl}/api/v1/staff/me`, {
      headers: { Cookie: assocCookie },
    });
    expect(afterDeactivate.status).toBe(401);

    // Admin can view audit events
    const auditRes = await fetch(`${baseUrl}/api/v1/staff/audit`, {
      headers: { Cookie: adminCookie },
    });
    expect(auditRes.status).toBe(200);
    const auditBody = (await auditRes.json()) as any;
    expect(auditBody.data.events.length).toBeGreaterThan(0);
  });
});
