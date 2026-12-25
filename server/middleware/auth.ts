import type { IncomingMessage } from 'node:http';
import type { ServerConfig } from '../config/env.js';
import { parseCookies } from '../core/http.js';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError.js';
import type { RepositoryRegistry } from '../repositories/interfaces/index.js';

export type StaffRoleId =
  | 'admin'
  | 'store_manager'
  | 'optometrist'
  | 'workshop_specialist'
  | 'store_associate';

export interface VisitorIdentity {
  kind: 'anonymous';
}

export interface CustomerIdentity {
  kind: 'customer';
  customerId: string;
  authUserId: string;
}

export interface StaffIdentity {
  kind: 'staff';
  staffId: string;
  authUserId: string;
  roleId: StaffRoleId;
  assignedStoreIds: string[];
  isActive: boolean;
  aal?: 'aal1' | 'aal2';
  authProvider?: 'development' | 'supabase';
  staffMfaRequired?: boolean;
}

export interface AdminIdentity {
  kind: 'admin';
  staffId: string;
  authUserId: string;
  roleId: 'admin';
  isActive: boolean;
  aal?: 'aal1' | 'aal2';
  authProvider?: 'development' | 'supabase';
  staffMfaRequired?: boolean;
}

export type RequestIdentity =
  | VisitorIdentity
  | CustomerIdentity
  | StaffIdentity
  | AdminIdentity;

export interface RequestAuthContext {
  identity: RequestIdentity;
  sessionToken?: string;
}

/**
 * Resolves caller identity strictly from a verified server session cookie.
 * Untrusted client headers (e.g. x-user-id, x-staff-role) are NEVER accepted.
 */
export async function resolveAuthContext(
  req: IncomingMessage,
  config: ServerConfig,
  repos?: RepositoryRegistry
): Promise<RequestAuthContext> {
  if (!repos || config.appEnv === 'production' && config.authProvider === 'development') {
    return { identity: { kind: 'anonymous' } };
  }
  const cookies = parseCookies(req);
  const token = cookies[config.sessionCookieName];
  if (!token) {
    return { identity: { kind: 'anonymous' } };
  }

  const session = await repos.sessions.findValidSession(token);
  if (!session) {
    return { identity: { kind: 'anonymous' } };
  }

  const customer = await repos.customers.findById(session.customerId);
  if (!customer) {
    return { identity: { kind: 'anonymous' } };
  }

  return {
    identity: {
      kind: 'customer',
      customerId: customer.customerId,
      authUserId: customer.customerId,
    },
    sessionToken: token,
  };
}

/**
 * Resolves staff/admin identity strictly from the dedicated `spexsy_staff_session`
 * HttpOnly cookie. Customer cookies and untrusted headers are never accepted.
 */
export async function resolveStaffAuthContext(
  req: IncomingMessage,
  config: ServerConfig,
  repos?: RepositoryRegistry
): Promise<RequestAuthContext> {
  if (!repos || (config.appEnv === 'production' && config.authProvider === 'development')) {
    return { identity: { kind: 'anonymous' } };
  }
  const cookies = parseCookies(req);
  const token = cookies[config.staffSessionCookieName];
  if (!token) {
    return { identity: { kind: 'anonymous' } };
  }

  const session = await repos.staff.findActiveSession(token);
  if (!session) {
    return { identity: { kind: 'anonymous' } };
  }

  const staff = await repos.staff.findById(session.staffId);
  if (!staff || !staff.isActive) {
    return { identity: { kind: 'anonymous' } };
  }

  if (staff.roleId === 'admin') {
    return {
      identity: {
        kind: 'admin',
        staffId: staff.id,
        authUserId: staff.id,
        roleId: 'admin',
        isActive: staff.isActive,
        aal: (session as { aal?: 'aal1' | 'aal2' }).aal ?? 'aal1',
        authProvider: config.authProvider,
        staffMfaRequired: config.staffMfaRequired,
      },
      sessionToken: token,
    };
  }

  return {
    identity: {
      kind: 'staff',
      staffId: staff.id,
      authUserId: staff.id,
      roleId: staff.roleId,
      assignedStoreIds: staff.assignedStoreIds,
      isActive: staff.isActive,
      aal: (session as { aal?: 'aal1' | 'aal2' }).aal ?? 'aal1',
      authProvider: config.authProvider,
      staffMfaRequired: config.staffMfaRequired,
    },
    sessionToken: token,
  };
}

export function requireAuth(ctx: RequestAuthContext): Exclude<RequestIdentity, VisitorIdentity> {
  if (ctx.identity.kind === 'anonymous') {
    throw new UnauthorizedError(
      'Protected endpoint requires verified authentication (Phase 3.2).'
    );
  }
  return ctx.identity;
}

export function requireStaffRole(
  ctx: RequestAuthContext,
  allowedRoles: StaffRoleId[],
  targetStoreId?: string
): StaffIdentity | AdminIdentity {
  const identity = requireAuth(ctx);
  if (identity.kind !== 'staff' && identity.kind !== 'admin') {
    throw new ForbiddenError('Staff authorization required.');
  }
  if (!identity.isActive) {
    throw new ForbiddenError('Inactive staff account.');
  }
  if (
    identity.authProvider === 'supabase' &&
    identity.staffMfaRequired === true &&
    identity.aal !== 'aal2'
  ) {
    throw new ForbiddenError('Verified TOTP MFA (aal2) is required for staff access.');
  }
  if (identity.kind === 'staff') {
    if (!allowedRoles.includes(identity.roleId)) {
      throw new ForbiddenError('Insufficient staff role permissions.');
    }
    if (targetStoreId && !identity.assignedStoreIds.includes(targetStoreId)) {
      throw new ForbiddenError('Store-level permission denied.');
    }
  }
  return identity;
}
