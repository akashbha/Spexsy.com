import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { SupabaseAuthProvider } from '../../server/auth/SupabaseAuthProvider.js';
import { loadServerConfig } from '../../server/config/env.js';
import { enforceDevRateLimit, resetDevRateLimits } from '../../server/core/http.js';
import { requireStaffRole, type RequestAuthContext } from '../../server/middleware/auth.js';

describe('Authentication Security & AAL2 Enforcement', () => {
  it('generates valid S256 PKCE code_verifier, code_challenge, and state', () => {
    const pair = SupabaseAuthProvider.generatePkcePair();
    const expectedChallenge = createHash('sha256').update(pair.codeVerifier).digest('base64url');
    expect(pair.codeVerifier.length).toBeGreaterThanOrEqual(32);
    expect(pair.codeChallenge).toBe(expectedChallenge);
    expect(pair.state.length).toBe(32);
  });

  it('rejects aal1 staff identity when authProvider is supabase', () => {
    const ctx: RequestAuthContext = {
      identity: {
        kind: 'staff',
        staffId: 'staff-1',
        authUserId: 'auth-1',
        roleId: 'store_manager',
        assignedStoreIds: ['kengeri'],
        isActive: true,
        aal: 'aal1',
        authProvider: 'supabase',
      },
    };
    expect(() => requireStaffRole(ctx, ['store_manager'], 'kengeri')).toThrow(
      /aal2/i
    );
  });

  it('accepts aal2 staff identity when authProvider is supabase and store matches', () => {
    const ctx: RequestAuthContext = {
      identity: {
        kind: 'staff',
        staffId: 'staff-1',
        authUserId: 'auth-1',
        roleId: 'store_manager',
        assignedStoreIds: ['kengeri'],
        isActive: true,
        aal: 'aal2',
        authProvider: 'supabase',
      },
    };
    const resolved = requireStaffRole(ctx, ['store_manager'], 'kengeri');
    expect(resolved.staffId).toBe('staff-1');
  });

  it('rejects cross-store access even with aal2', () => {
    const ctx: RequestAuthContext = {
      identity: {
        kind: 'staff',
        staffId: 'staff-1',
        authUserId: 'auth-1',
        roleId: 'store_manager',
        assignedStoreIds: ['kengeri'],
        isActive: true,
        aal: 'aal2',
        authProvider: 'supabase',
      },
    };
    expect(() => requireStaffRole(ctx, ['store_manager'], 'mallathalli')).toThrow(
      /Store-level permission denied/i
    );
  });

  it('isolates read/session rate limits from auth_otp and sets Retry-After on 429', () => {
    resetDevRateLimits();
    const config = { ...loadServerConfig(), appEnv: 'development' as const };
    const headersSet: Record<string, string> = {};
    const fakeRes = {
      headersSent: false,
      setHeader(name: string, value: string) {
        headersSet[name] = value;
      },
    } as unknown as import('node:http').ServerResponse;

    const readReq = {
      method: 'GET',
      headers: {},
      socket: { remoteAddress: '10.0.0.99' },
    } as unknown as import('node:http').IncomingMessage;

    // 30 read requests should not affect auth_otp bucket
    for (let i = 0; i < 30; i += 1) {
      enforceDevRateLimit(readReq, config, '/api/v1/auth/session', fakeRes);
    }

    const otpReq = {
      method: 'POST',
      headers: {},
      socket: { remoteAddress: '10.0.0.99' },
    } as unknown as import('node:http').IncomingMessage;

    for (let i = 0; i < 15; i += 1) {
      enforceDevRateLimit(otpReq, config, '/api/v1/auth/email/start', fakeRes);
    }

    expect(() =>
      enforceDevRateLimit(otpReq, config, '/api/v1/auth/email/start', fakeRes)
    ).toThrow(/too many requests|rate limit/i);
    expect(Number(headersSet['Retry-After'])).toBeGreaterThanOrEqual(1);
    resetDevRateLimits();
  });
});
