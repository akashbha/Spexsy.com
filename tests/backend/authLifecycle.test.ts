import { describe, expect, it } from 'vitest';
import { loadServerConfig } from '../../server/config/env.js';
import { requireStaffRole, resolveStaffAuthContext } from '../../server/middleware/auth.js';
import { MemoryCustomerRepository } from '../../server/repositories/memory/MemoryCustomerRepository.js';
import { MemoryStaffRepository } from '../../server/repositories/memory/MemoryStaffRepository.js';
import { getRepositories } from '../../server/repositories/registry.js';

describe('Phase 4.4C.2 Auth Lifecycle & Identity Binding', () => {
  it('binds customer to authUserId and keeps mobileVerified=false when mobile is empty', async () => {
    const customers = new MemoryCustomerRepository();
    const first = await customers.createVerifiedCustomer({
      authUserId: 'supabase-uuid-1',
      fullName: 'First User',
      normalizedEmail: 'first@example.com',
      normalizedMobile: '',
      mobileVerified: false,
      emailVerified: true,
      preferredStoreId: 'kengeri',
    });
    const second = await customers.createVerifiedCustomer({
      authUserId: 'supabase-uuid-2',
      fullName: 'Second User',
      normalizedEmail: 'second@example.com',
      normalizedMobile: '',
      mobileVerified: false,
      emailVerified: true,
      preferredStoreId: 'kengeri',
    });

    expect(first.mobileVerified).toBe(false);
    expect(second.mobileVerified).toBe(false);
    expect(await customers.findByAuthUserId('supabase-uuid-1')).toEqual(first);
    expect(await customers.findByAuthUserId('supabase-uuid-2')).toEqual(second);
    expect(await customers.findByMobile('')).toBeNull();
  });

  it('permits aal1 staff session under email-OTP-only policy and rejects when optional MFA is enabled', async () => {
    const baseConfig = loadServerConfig();
    const config = {
      ...baseConfig,
      dataProvider: 'memory' as const,
      authProvider: 'supabase' as const,
      staffMfaRequired: false,
      appEnv: 'development' as const,
    };
    const repos = getRepositories(config);
    const staffRepo = repos.staff as MemoryStaffRepository;
    const staff = await staffRepo.findByEmail('kengeri.manager@spexsy.local');
    expect(staff).not.toBeNull();

    const session = await staffRepo.createSession(staff!.id, 3600, { aal: 'aal1' });

    const fakeReq = {
      headers: {
        cookie: `${config.staffSessionCookieName}=${session.token}`,
      },
    } as unknown as import('node:http').IncomingMessage;

    const assignedStore = staff!.assignedStoreIds[0];
    const ctxAal1 = await resolveStaffAuthContext(fakeReq, config, repos);
    expect(ctxAal1.identity.kind).toBe('staff');
    const allowedAal1 = requireStaffRole(ctxAal1, ['store_manager'], assignedStore);
    expect(allowedAal1.staffId).toBe(staff!.id);

    // When optional MFA is enabled, aal1 is rejected until upgraded to aal2
    const mfaConfig = { ...config, staffMfaRequired: true };
    const ctxMfaAal1 = await resolveStaffAuthContext(fakeReq, mfaConfig, repos);
    expect(() => requireStaffRole(ctxMfaAal1, ['store_manager'], assignedStore)).toThrow(/aal2/i);

    await staffRepo.upgradeSessionAal(session.token, 'aal2');
    const ctxAal2 = await resolveStaffAuthContext(fakeReq, mfaConfig, repos);
    const allowed = requireStaffRole(ctxAal2, ['store_manager'], assignedStore);
    expect(allowed.staffId).toBe(staff!.id);

    // Revoked session must be rejected
    await staffRepo.revokeSession(session.token);
    const ctxRevoked = await resolveStaffAuthContext(fakeReq, config, repos);
    expect(ctxRevoked.identity.kind).toBe('anonymous');
  });

  it('rejects suspended staff even with an active aal2 session', async () => {
    const baseConfig = loadServerConfig();
    const config = {
      ...baseConfig,
      dataProvider: 'memory' as const,
      authProvider: 'supabase' as const,
      appEnv: 'development' as const,
    };
    const repos = getRepositories(config);
    const staffRepo = repos.staff as MemoryStaffRepository;
    const staff = await staffRepo.findByEmail('kengeri.manager@spexsy.local');
    expect(staff).not.toBeNull();

    const session = await staffRepo.createSession(staff!.id, 3600, { aal: 'aal2' });
    await staffRepo.update(staff!.id, { isActive: false });
    const fakeReq = {
      headers: {
        cookie: `${config.staffSessionCookieName}=${session.token}`,
      },
    } as unknown as import('node:http').IncomingMessage;

    const ctx = await resolveStaffAuthContext(fakeReq, config, repos);
    expect(ctx.identity.kind).toBe('anonymous');
  });
});
