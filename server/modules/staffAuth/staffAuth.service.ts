import type {
  CreateStaffUserInput,
  PublicStaffProfile,
  StaffAuditEvent,
  StaffAuthSuccessData,
  StaffLoginChallengeData,
  StaffSessionData,
  UpdateStaffUserInput,
} from '../../../shared/contracts/staffAuth.js';
import { assertStaffPermission } from '../../authorization/authorize.js';
import { getPermissionsForRole } from '../../authorization/rolePermissions.js';
import { assertValidStoreIds, resolvePermittedStores } from '../../authorization/storeAccess.js';
import type { ServerConfig } from '../../config/env.js';
import {
  AppError,
  ConfigurationError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../errors/AppError.js';
import { SupabaseAuthProvider } from '../../auth/SupabaseAuthProvider.js';
import { DevelopmentAuthProvider } from '../../providers/auth/DevelopmentAuthProvider.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';

let cachedStaffAuthProvider: DevelopmentAuthProvider | null = null;

export function getStaffAuthProvider(config: ServerConfig): DevelopmentAuthProvider {
  if (config.appEnv === 'production' || config.authProvider !== 'development') {
    throw new ConfigurationError(
      'Development staff authentication is disabled in production. Configure Supabase Auth.'
    );
  }
  if (!cachedStaffAuthProvider) {
    cachedStaffAuthProvider = new DevelopmentAuthProvider(config);
  }
  return cachedStaffAuthProvider;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export async function startStaffLogin(
  email: string,
  config: ServerConfig,
  repos: RepositoryRegistry,
  requestId: string
): Promise<StaffLoginChallengeData> {
  const normEmail = email.trim().toLowerCase();
  const staff = await repos.staff.findByEmail(normEmail);

  if (config.authProvider === 'supabase') {
    if (staff && !staff.isActive) {
      await repos.staff.appendAuditEvent({
        actorStaffId: staff.id,
        actorEmail: staff.email,
        action: 'staff.login.start',
        targetEntity: 'staff_auth',
        targetId: staff.id,
        storeId: staff.assignedStoreIds[0] ?? null,
        requestId,
        outcome: 'denied',
      });
      throw new ForbiddenError('This staff account has been deactivated.');
    }
    if (staff) {
      await new SupabaseAuthProvider().sendEmailOtp(normEmail, false);
    }
    return {
      challengeId: normEmail,
      maskedEmail: maskEmail(normEmail),
      expiresInSeconds: 600,
      resendCooldownSeconds: 60,
    };
  }

  const provider = getStaffAuthProvider(config);

  if (!staff) {
    await repos.staff.appendAuditEvent({
      actorStaffId: null,
      actorEmail: normEmail,
      action: 'staff.login.start',
      targetEntity: 'staff_auth',
      targetId: null,
      storeId: null,
      requestId,
      outcome: 'failure',
    });
    // Non-enumerating challenge response
    const issued = await provider.startChallenge({
      normalizedMobile: `staff:${normEmail}`,
      purpose: 'login',
    });
    return {
      challengeId: issued.challengeId,
      maskedEmail: maskEmail(normEmail),
      expiresInSeconds: issued.expiresInSeconds,
      resendCooldownSeconds: issued.resendCooldownSeconds,
    };
  }

  if (!staff.isActive) {
    await repos.staff.appendAuditEvent({
      actorStaffId: staff.id,
      actorEmail: staff.email,
      action: 'staff.login.start',
      targetEntity: 'staff_auth',
      targetId: staff.id,
      storeId: staff.assignedStoreIds[0] ?? null,
      requestId,
      outcome: 'denied',
    });
    throw new ForbiddenError('This staff account has been deactivated.');
  }

  const issued = await provider.startChallenge({
    normalizedMobile: `staff:${normEmail}`,
    purpose: 'login',
    existingCustomerId: staff.id,
  });

  return {
    challengeId: issued.challengeId,
    maskedEmail: maskEmail(normEmail),
    expiresInSeconds: issued.expiresInSeconds,
    resendCooldownSeconds: issued.resendCooldownSeconds,
  };
}

export async function verifyStaffLogin(
  challengeId: string,
  otp: string,
  config: ServerConfig,
  repos: RepositoryRegistry,
  requestId: string
): Promise<{ data: StaffAuthSuccessData; sessionToken: string; supabaseAccessToken?: string }> {
  if (config.authProvider === 'supabase') {
    const verified = await new SupabaseAuthProvider().verifyEmailOtp(challengeId, otp);
    let staff = await repos.staff.findByAuthUserId(verified.user.authUserId);
    if (!staff && verified.user.email && verified.user.emailConfirmed) {
      const byEmail = await repos.staff.findByEmail(verified.user.email);
      if (byEmail && (!byEmail.authUserId || byEmail.authUserId === verified.user.authUserId)) {
        staff = byEmail;
      }
    }
    if (!staff) {
      await repos.staff.appendAuditEvent({
        actorStaffId: null,
        actorEmail: verified.user.email ?? null,
        action: 'staff.login.verify',
        targetEntity: 'staff_auth',
        targetId: null,
        storeId: null,
        requestId,
        outcome: 'failure',
      });
      throw new UnauthorizedError('Invalid or unrecognized staff verification.');
    }
    if (!staff.isActive) {
      throw new ForbiddenError('This staff account has been deactivated.');
    }
    const aal = verified.user.aal ?? 'aal1';
    const session = await repos.staff.createSession(staff.id, config.staffSessionTtlSeconds, {
      aal,
      authUserId: verified.user.authUserId,
    });
    const publicProfile = repos.staff.toPublicProfile(staff);
    const permissions = getPermissionsForRole(staff.roleId);
    const permittedStores = resolvePermittedStores(publicProfile);
    return {
      data: {
        staff: publicProfile,
        permissions,
        permittedStores,
        message: `Signed in as ${publicProfile.fullName} (${publicProfile.roleDisplayName}).`,
        aal,
        mfaRequired: config.staffMfaRequired && aal !== 'aal2',
      },
      sessionToken: session.token,
      supabaseAccessToken: verified.accessToken,
    };
  }

  const provider = getStaffAuthProvider(config);
  const verified = await provider.verifyChallenge({
    challengeId,
    otp,
    expectedPurpose: 'login',
  });

  const staffId = verified.existingCustomerId;
  const staff = staffId ? await repos.staff.findById(staffId) : null;

  if (!staff) {
    await repos.staff.appendAuditEvent({
      actorStaffId: null,
      actorEmail: null,
      action: 'staff.login.verify',
      targetEntity: 'staff_auth',
      targetId: null,
      storeId: null,
      requestId,
      outcome: 'failure',
    });
    throw new UnauthorizedError('Invalid or unrecognized staff verification.');
  }

  if (!staff.isActive) {
    await repos.staff.appendAuditEvent({
      actorStaffId: staff.id,
      actorEmail: staff.email,
      action: 'staff.login.verify',
      targetEntity: 'staff_auth',
      targetId: staff.id,
      storeId: staff.assignedStoreIds[0] ?? null,
      requestId,
      outcome: 'denied',
    });
    throw new ForbiddenError('This staff account has been deactivated.');
  }

  const session = await repos.staff.createSession(staff.id, config.staffSessionTtlSeconds);
  const publicProfile = repos.staff.toPublicProfile(staff);
  const permissions = getPermissionsForRole(staff.roleId);
  const permittedStores = resolvePermittedStores(publicProfile);

  await repos.staff.appendAuditEvent({
    actorStaffId: staff.id,
    actorEmail: staff.email,
    action: 'staff.login.verify',
    targetEntity: 'staff_session',
    targetId: staff.id,
    storeId: permittedStores[0] ?? null,
    requestId,
    outcome: 'success',
  });

  return {
    data: {
      staff: publicProfile,
      permissions,
      permittedStores,
      message: `Signed in as ${publicProfile.fullName} (${publicProfile.roleDisplayName}).`,
    },
    sessionToken: session.token,
  };
}

export async function getStaffSessionState(
  staffId: string | null,
  config: ServerConfig,
  repos: RepositoryRegistry
): Promise<StaffSessionData> {
  if (!staffId) {
    return {
      authenticated: false,
      staff: null,
      permissions: [],
      permittedStores: [],
      authProvider: config.authProvider,
      environment: config.appEnv,
    };
  }

  const staff = await repos.staff.findById(staffId);
  if (!staff || !staff.isActive) {
    return {
      authenticated: false,
      staff: null,
      permissions: [],
      permittedStores: [],
      authProvider: config.authProvider,
      environment: config.appEnv,
    };
  }

  const publicProfile = repos.staff.toPublicProfile(staff);
  return {
    authenticated: true,
    staff: publicProfile,
    permissions: getPermissionsForRole(staff.roleId),
    permittedStores: resolvePermittedStores(publicProfile),
    authProvider: config.authProvider,
    environment: config.appEnv,
  };
}

export async function logoutStaffSession(
  token: string | undefined,
  staffId: string | null,
  repos: RepositoryRegistry,
  requestId: string
): Promise<void> {
  if (token) {
    await repos.staff.revokeSession(token);
  }
  if (staffId) {
    const staff = await repos.staff.findById(staffId);
    await repos.staff.appendAuditEvent({
      actorStaffId: staffId,
      actorEmail: staff?.email ?? null,
      action: 'staff.logout',
      targetEntity: 'staff_session',
      targetId: staffId,
      storeId: staff?.assignedStoreIds[0] ?? null,
      requestId,
      outcome: 'success',
    });
  }
}

export async function listStaffUsers(
  actor: PublicStaffProfile | null,
  repos: RepositoryRegistry
): Promise<PublicStaffProfile[]> {
  assertStaffPermission(actor, 'staff:manage');
  const all = await repos.staff.listAll();
  return all.map((r) => repos.staff.toPublicProfile(r));
}

export async function getStaffUserById(
  actor: PublicStaffProfile | null,
  targetId: string,
  repos: RepositoryRegistry
): Promise<PublicStaffProfile> {
  assertStaffPermission(actor, 'staff:manage');
  const rec = await repos.staff.findById(targetId);
  if (!rec) throw new NotFoundError('Staff member not found.');
  return repos.staff.toPublicProfile(rec);
}

export async function createStaffUser(
  actor: PublicStaffProfile | null,
  input: CreateStaffUserInput,
  repos: RepositoryRegistry,
  requestId: string
): Promise<PublicStaffProfile> {
  const verifiedActor = assertStaffPermission(actor, 'staff:manage');
  const validStores = assertValidStoreIds(input.assignedStoreIds);
  const existing = await repos.staff.findByEmail(input.email);
  if (existing) {
    throw new AppError(409, 'VALIDATION_ERROR', 'A staff account with this email already exists.');
  }

  const created = await repos.staff.create({
    fullName: input.fullName,
    email: input.email,
    roleId: input.roleId,
    assignedStoreIds: validStores,
    allStoresAccess: input.roleId === 'admin' ? Boolean(input.allStoresAccess) : false,
  });

  await repos.staff.appendAuditEvent({
    actorStaffId: verifiedActor.staffId,
    actorEmail: verifiedActor.email,
    action: 'staff.user.create',
    targetEntity: 'staff_user',
    targetId: created.id,
    storeId: validStores[0] ?? null,
    requestId,
    outcome: 'success',
  });

  return repos.staff.toPublicProfile(created);
}

export async function updateStaffUser(
  actor: PublicStaffProfile | null,
  targetId: string,
  input: UpdateStaffUserInput,
  repos: RepositoryRegistry,
  requestId: string
): Promise<PublicStaffProfile> {
  const verifiedActor = assertStaffPermission(actor, 'staff:manage');
  const existing = await repos.staff.findById(targetId);
  if (!existing) throw new NotFoundError('Staff member not found.');

  if (existing.roleId === 'admin' && existing.isActive && input.roleId && input.roleId !== 'admin') {
    const adminCount = await repos.staff.countActiveAdmins();
    if (adminCount <= 1) {
      throw new ForbiddenError('Cannot demote the last active administrator.');
    }
  }

  const updated = await repos.staff.update(targetId, {
    ...(input.fullName ? { fullName: input.fullName } : {}),
    ...(input.roleId ? { roleId: input.roleId } : {}),
  });
  if (!updated) throw new NotFoundError('Staff member not found.');

  await repos.staff.appendAuditEvent({
    actorStaffId: verifiedActor.staffId,
    actorEmail: verifiedActor.email,
    action: 'staff.user.update',
    targetEntity: 'staff_user',
    targetId: updated.id,
    storeId: updated.assignedStoreIds[0] ?? null,
    requestId,
    outcome: 'success',
  });

  return repos.staff.toPublicProfile(updated);
}

export async function updateStaffStatus(
  actor: PublicStaffProfile | null,
  targetId: string,
  isActive: boolean,
  repos: RepositoryRegistry,
  requestId: string
): Promise<PublicStaffProfile> {
  const verifiedActor = assertStaffPermission(actor, 'staff:manage');
  const existing = await repos.staff.findById(targetId);
  if (!existing) throw new NotFoundError('Staff member not found.');

  if (!isActive && existing.roleId === 'admin' && existing.isActive) {
    const adminCount = await repos.staff.countActiveAdmins();
    if (adminCount <= 1) {
      throw new ForbiddenError('Cannot deactivate the last active administrator.');
    }
  }

  const updated = await repos.staff.update(targetId, {
    isActive,
    deactivatedAt: isActive ? undefined : new Date().toISOString(),
  });
  if (!updated) throw new NotFoundError('Staff member not found.');

  if (!isActive) {
    await repos.staff.revokeAllSessionsForStaff(targetId);
  }

  await repos.staff.appendAuditEvent({
    actorStaffId: verifiedActor.staffId,
    actorEmail: verifiedActor.email,
    action: isActive ? 'staff.user.activate' : 'staff.user.deactivate',
    targetEntity: 'staff_user',
    targetId: updated.id,
    storeId: updated.assignedStoreIds[0] ?? null,
    requestId,
    outcome: 'success',
  });

  return repos.staff.toPublicProfile(updated);
}

export async function updateStaffStores(
  actor: PublicStaffProfile | null,
  targetId: string,
  assignedStoreIds: string[],
  allStoresAccess: boolean | undefined,
  repos: RepositoryRegistry,
  requestId: string
): Promise<PublicStaffProfile> {
  const verifiedActor = assertStaffPermission(actor, 'staff:manage');
  const existing = await repos.staff.findById(targetId);
  if (!existing) throw new NotFoundError('Staff member not found.');

  const validStores = assertValidStoreIds(assignedStoreIds);
  const updated = await repos.staff.update(targetId, {
    assignedStoreIds: validStores,
    ...(allStoresAccess !== undefined
      ? { allStoresAccess: existing.roleId === 'admin' ? allStoresAccess : false }
      : {}),
  });
  if (!updated) throw new NotFoundError('Staff member not found.');

  await repos.staff.appendAuditEvent({
    actorStaffId: verifiedActor.staffId,
    actorEmail: verifiedActor.email,
    action: 'staff.user.stores',
    targetEntity: 'staff_user',
    targetId: updated.id,
    storeId: validStores[0] ?? null,
    requestId,
    outcome: 'success',
  });

  return repos.staff.toPublicProfile(updated);
}

export async function listStaffAuditEvents(
  actor: PublicStaffProfile | null,
  repos: RepositoryRegistry
): Promise<StaffAuditEvent[]> {
  assertStaffPermission(actor, 'audit:read');
  return repos.staff.listAuditEvents(50);
}
