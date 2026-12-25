import type { IncomingMessage, ServerResponse } from 'node:http';
import { getPermissionsForRole } from '../../authorization/rolePermissions.js';
import { resolvePermittedStores } from '../../authorization/storeAccess.js';
import type { ServerConfig } from '../../config/env.js';
import {
  assertSameOriginCsrf,
  clearSessionCookie,
  readJsonBody,
  sendSuccess,
  setSessionCookie,
} from '../../core/http.js';
import {
  MethodNotAllowedError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../errors/AppError.js';
import { resolveStaffAuthContext } from '../../middleware/auth.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';
import {
  createStaffUserSchema,
  staffLoginStartSchema,
  staffLoginVerifySchema,
  updateStaffStatusSchema,
  updateStaffStoresSchema,
  updateStaffUserSchema,
} from './staffAuth.schemas.js';
import {
  createStaffUser,
  getStaffAuthProvider,
  getStaffSessionState,
  getStaffUserById,
  listStaffAuditEvents,
  listStaffUsers,
  logoutStaffSession,
  startStaffLogin,
  updateStaffStatus,
  updateStaffStores,
  updateStaffUser,
  verifyStaffLogin,
} from './staffAuth.service.js';

function assertMethod(method: string, allowed: string[]) {
  if (!allowed.includes(method)) {
    throw new MethodNotAllowedError(allowed);
  }
}

function parseBody<T>(
  schema: { safeParse: (data: unknown) => { success: boolean; data?: T; error?: { flatten: () => { fieldErrors: Record<string, string[] | undefined> } } } },
  raw: unknown
): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success || !parsed.data) {
    const rawFields = parsed.error?.flatten().fieldErrors ?? {};
    const fields: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(rawFields)) {
      if (v && v.length > 0) fields[k] = v;
    }
    throw new ValidationError('Please check the submitted details.', fields);
  }
  return parsed.data;
}

function isLoopbackRequest(req: IncomingMessage): boolean {
  const remote = req.socket?.remoteAddress || '';
  return (
    remote === '127.0.0.1' ||
    remote === '::1' ||
    remote === '::ffff:127.0.0.1' ||
    remote === ''
  );
}

async function resolveCurrentStaffProfile(
  req: IncomingMessage,
  config: ServerConfig,
  repos: RepositoryRegistry
) {
  const ctx = await resolveStaffAuthContext(req, config, repos);
  if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
    return { profile: null, sessionToken: undefined };
  }
  const rec = await repos.staff.findById(ctx.identity.staffId);
  if (!rec || !rec.isActive) {
    return { profile: null, sessionToken: ctx.sessionToken };
  }
  return {
    profile: repos.staff.toPublicProfile(rec),
    sessionToken: ctx.sessionToken,
  };
}

export async function handleStaffAuthRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  pathname: string,
  url: URL,
  method: string,
  config: ServerConfig,
  repos: RepositoryRegistry,
  requestId: string
): Promise<boolean> {
  // Localhost-only dev/test OTP retrieval for synthetic staff accounts
  if (pathname === '/api/v1/staff/auth/dev/last-otp') {
    assertMethod(method, ['GET']);
    if (
      config.appEnv === 'production' ||
      config.isVercelDeployment ||
      config.authProvider !== 'development' ||
      !isLoopbackRequest(req)
    ) {
      throw new NotFoundError('Route not found.');
    }
    const challengeId = url.searchParams.get('challengeId')?.trim() || '';
    if (!challengeId) {
      throw new ValidationError('challengeId query parameter is required.');
    }
    const provider = getStaffAuthProvider(config);
    const otp = provider.getLastOtpForLocalTest(challengeId);
    if (!otp) {
      throw new NotFoundError('No active OTP found for this staff challenge.');
    }
    sendSuccess(res, 200, { challengeId, otp }, requestId);
    return true;
  }

  if (pathname === '/api/v1/staff/auth/login/start') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(staffLoginStartSchema, raw);
    const data = await startStaffLogin(input.email, config, repos, requestId);
    sendSuccess(res, 200, data, requestId);
    return true;
  }

  if (pathname === '/api/v1/staff/auth/login/verify') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(staffLoginVerifySchema, raw);
    const result = await verifyStaffLogin(input.challengeId, input.otp, config, repos, requestId);
    setSessionCookie(
      req,
      res,
      config.staffSessionCookieName,
      result.sessionToken,
      config.staffSessionTtlSeconds,
      config.appEnv === 'production'
    );
    if (result.supabaseAccessToken) {
      setSessionCookie(
        req,
        res,
        'spexsy_staff_sb_token',
        result.supabaseAccessToken,
        config.staffSessionTtlSeconds,
        config.appEnv === 'production'
      );
    }
    sendSuccess(res, 200, result.data, requestId);
    return true;
  }

  if (pathname === '/api/v1/staff/auth/session') {
    assertMethod(method, ['GET']);
    const { profile } = await resolveCurrentStaffProfile(req, config, repos);
    const data = await getStaffSessionState(profile?.staffId ?? null, config, repos);
    sendSuccess(res, 200, data, requestId);
    return true;
  }

  if (pathname === '/api/v1/staff/auth/logout') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    const { profile, sessionToken } = await resolveCurrentStaffProfile(req, config, repos);
    await logoutStaffSession(sessionToken, profile?.staffId ?? null, repos, requestId);
    clearSessionCookie(req, res, config.staffSessionCookieName, config.appEnv === 'production');
    clearSessionCookie(req, res, 'spexsy_staff_sb_token', config.appEnv === 'production');
    sendSuccess(res, 200, { signedOut: true }, requestId);
    return true;
  }

  if (pathname === '/api/v1/staff/me') {
    assertMethod(method, ['GET']);
    const { profile } = await resolveCurrentStaffProfile(req, config, repos);
    if (!profile) {
      throw new UnauthorizedError('Staff authentication is required.');
    }
    sendSuccess(res, 200, { staff: profile }, requestId);
    return true;
  }

  if (pathname === '/api/v1/staff/me/permissions') {
    assertMethod(method, ['GET']);
    const { profile } = await resolveCurrentStaffProfile(req, config, repos);
    if (!profile) {
      throw new UnauthorizedError('Staff authentication is required.');
    }
    sendSuccess(
      res,
      200,
      {
        roleId: profile.roleId,
        permissions: getPermissionsForRole(profile.roleId),
      },
      requestId
    );
    return true;
  }

  if (pathname === '/api/v1/staff/me/stores') {
    assertMethod(method, ['GET']);
    const { profile } = await resolveCurrentStaffProfile(req, config, repos);
    if (!profile) {
      throw new UnauthorizedError('Staff authentication is required.');
    }
    sendSuccess(
      res,
      200,
      {
        assignedStoreIds: profile.assignedStoreIds,
        allStoresAccess: profile.allStoresAccess,
        permittedStores: resolvePermittedStores(profile),
      },
      requestId
    );
    return true;
  }

  if (pathname === '/api/v1/staff/audit') {
    assertMethod(method, ['GET']);
    const { profile } = await resolveCurrentStaffProfile(req, config, repos);
    const events = await listStaffAuditEvents(profile, repos);
    sendSuccess(res, 200, { events }, requestId);
    return true;
  }

  if (pathname === '/api/v1/staff/users') {
    assertMethod(method, ['GET', 'POST']);
    const { profile } = await resolveCurrentStaffProfile(req, config, repos);
    if (method === 'GET') {
      const users = await listStaffUsers(profile, repos);
      sendSuccess(res, 200, { users }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(createStaffUserSchema, raw);
    const created = await createStaffUser(profile, input, repos, requestId);
    sendSuccess(res, 201, { user: created }, requestId);
    return true;
  }

  const userStatusMatch = pathname.match(/^\/api\/v1\/staff\/users\/([^/]+)\/status$/);
  if (userStatusMatch) {
    assertMethod(method, ['PATCH']);
    assertSameOriginCsrf(req, config);
    const { profile } = await resolveCurrentStaffProfile(req, config, repos);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(updateStaffStatusSchema, raw);
    const updated = await updateStaffStatus(
      profile,
      decodeURIComponent(userStatusMatch[1]),
      input.isActive,
      repos,
      requestId
    );
    sendSuccess(res, 200, { user: updated }, requestId);
    return true;
  }

  const userStoresMatch = pathname.match(/^\/api\/v1\/staff\/users\/([^/]+)\/stores$/);
  if (userStoresMatch) {
    assertMethod(method, ['PATCH']);
    assertSameOriginCsrf(req, config);
    const { profile } = await resolveCurrentStaffProfile(req, config, repos);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(updateStaffStoresSchema, raw);
    const updated = await updateStaffStores(
      profile,
      decodeURIComponent(userStoresMatch[1]),
      input.assignedStoreIds,
      input.allStoresAccess,
      repos,
      requestId
    );
    sendSuccess(res, 200, { user: updated }, requestId);
    return true;
  }

  const userByIdMatch = pathname.match(/^\/api\/v1\/staff\/users\/([^/]+)$/);
  if (userByIdMatch) {
    assertMethod(method, ['GET', 'PATCH']);
    const { profile } = await resolveCurrentStaffProfile(req, config, repos);
    const targetId = decodeURIComponent(userByIdMatch[1]);
    if (method === 'GET') {
      const user = await getStaffUserById(profile, targetId, repos);
      sendSuccess(res, 200, { user }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(updateStaffUserSchema, raw);
    const updated = await updateStaffUser(profile, targetId, input, repos, requestId);
    sendSuccess(res, 200, { user: updated }, requestId);
    return true;
  }

  return false;
}
