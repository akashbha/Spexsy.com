import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { loadServerConfig } from '../../server/config/env.js';
import { ForbiddenError, UnauthorizedError } from '../../server/errors/AppError.js';
import {
  requireAuth,
  requireStaffRole,
  resolveAuthContext,
} from '../../server/middleware/auth.js';
import { handleApiRequest } from '../../server/router.js';

describe('Production Guardrails & Auth Foundation', () => {
  it('blocks memory provider when APP_ENV=production', async () => {
    const prodMemConfig = loadServerConfig({
      APP_ENV: 'production',
      DATA_PROVIDER: 'memory',
    });

    const server = http.createServer((req, res) => {
      void handleApiRequest(req, res, prodMemConfig);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address() as AddressInfo;
    const url = `http://127.0.0.1:${addr.port}`;

    try {
      const readyRes = await fetch(`${url}/api/v1/health/ready`);
      expect(readyRes.status).toBe(503);
      const readyBody = (await readyRes.json()) as { data: { ready: boolean } };
      expect(readyBody.data.ready).toBe(false);

      const storesRes = await fetch(`${url}/api/v1/stores`);
      expect(storesRes.status).toBe(503);
      const storesBody = (await storesRes.json()) as { error: { code: string } };
      expect(storesBody.error.code).toBe('CONFIGURATION_ERROR');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('rejects untrusted client identity headers and enforces requireAuth/requireStaffRole', async () => {
    const fakeReq = {
      headers: {
        'x-user-id': 'spoofed-admin',
        'x-staff-role': 'admin',
      },
    } as unknown as http.IncomingMessage;

    const ctx = await resolveAuthContext(fakeReq, loadServerConfig({ APP_ENV: 'test' }));
    expect(ctx.identity.kind).toBe('anonymous');
    expect(() => requireAuth(ctx)).toThrow(UnauthorizedError);
    expect(() => requireStaffRole(ctx, ['admin'])).toThrow(UnauthorizedError);

    expect(() =>
      requireStaffRole(
        {
          identity: {
            kind: 'staff',
            staffId: 'stf-1',
            authUserId: 'auth-1',
            roleId: 'store_associate',
            assignedStoreIds: ['spexsy-kengeri'],
            isActive: true,
          },
        },
        ['store_associate'],
        'spexsy-mallathalli'
      )
    ).toThrow(ForbiddenError);
  });
});
