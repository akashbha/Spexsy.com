import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ServerConfig } from '../../config/env.js';
import {
  assertSameOriginCsrf,
  clearSessionCookie,
  readJsonBody,
  sendSuccess,
  setSessionCookie,
} from '../../core/http.js';
import {
  ConfigurationError,
  ForbiddenError,
  MethodNotAllowedError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../errors/AppError.js';
import { requireAuth, resolveStaffAuthContext, type RequestAuthContext } from '../../middleware/auth.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';
import { parseWithZod } from '../../validation/schemas.js';
import {
  loginStartSchema,
  otpResendSchema,
  otpVerifySchema,
  registerStartSchema,
} from './auth.schemas.js';
import { authService, getAuthProvider } from './auth.service.js';
import { SupabaseAuthProvider } from '../../auth/SupabaseAuthProvider.js';

const PKCE_COOKIE_NAME = 'spexsy_oauth_pkce';
const PKCE_STATE_TTL_SECONDS = 600;

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    out[key] = val;
  }
  return out;
}

function getTrustedGoogleCallbackUrl(config: ServerConfig): string {
  const configured = process.env.GOOGLE_OAUTH_REDIRECT_URL?.trim();
  if (configured) return configured;
  return config.appEnv === 'production'
    ? 'https://www.spexsy.in/auth/callback'
    : 'http://localhost:3000/auth/callback';
}

function assertMethod(method: string, allowed: string[]): void {
  if (!allowed.includes(method)) {
    throw new MethodNotAllowedError(allowed);
  }
}

function isLoopbackAddress(addr: string | undefined): boolean {
  if (!addr) return true;
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

export async function handleAuthRoutes(params: {
  pathname: string;
  method: string;
  url: URL;
  req: IncomingMessage;
  res: ServerResponse;
  config: ServerConfig;
  repos: RepositoryRegistry;
  authCtx: RequestAuthContext;
  requestId: string;
}): Promise<boolean> {
  const { pathname, method, url, req, res, config, repos, authCtx, requestId } = params;

  if (pathname === '/api/v1/auth/register/start') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    const body = parseWithZod(registerStartSchema, await readJsonBody(req, config.bodyLimitBytes));
    const data = await authService.startRegistration(repos, config, body);
    sendSuccess(res, 200, data, requestId);
    return true;
  }

  if (pathname === '/api/v1/auth/register/verify') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    const body = parseWithZod(otpVerifySchema, await readJsonBody(req, config.bodyLimitBytes));
    const { data, sessionToken } = await authService.verifyRegistration(
      repos,
      config,
      body,
      authCtx.sessionToken
    );
    setSessionCookie(
      req,
      res,
      config.sessionCookieName,
      sessionToken,
      config.sessionTtlSeconds,
      config.appEnv === 'production'
    );
    sendSuccess(res, 201, data, requestId);
    return true;
  }

  if (pathname === '/api/v1/auth/login/start') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    const body = parseWithZod(loginStartSchema, await readJsonBody(req, config.bodyLimitBytes));
    const data = await authService.startLogin(repos, config, body, 'login');
    sendSuccess(res, 200, data, requestId);
    return true;
  }

  if (pathname === '/api/v1/auth/login/verify') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    const body = parseWithZod(otpVerifySchema, await readJsonBody(req, config.bodyLimitBytes));
    const { data, sessionToken } = await authService.verifyLoginOrRecover(
      repos,
      config,
      body,
      'login',
      authCtx.sessionToken
    );
    setSessionCookie(
      req,
      res,
      config.sessionCookieName,
      sessionToken,
      config.sessionTtlSeconds,
      config.appEnv === 'production'
    );
    sendSuccess(res, 200, data, requestId);
    return true;
  }

  if (pathname === '/api/v1/auth/recover/start') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    const body = parseWithZod(loginStartSchema, await readJsonBody(req, config.bodyLimitBytes));
    const data = await authService.startLogin(repos, config, body, 'recover');
    sendSuccess(res, 200, data, requestId);
    return true;
  }

  if (pathname === '/api/v1/auth/recover/verify') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    const body = parseWithZod(otpVerifySchema, await readJsonBody(req, config.bodyLimitBytes));
    const { data, sessionToken } = await authService.verifyLoginOrRecover(
      repos,
      config,
      body,
      'recover',
      authCtx.sessionToken
    );
    setSessionCookie(
      req,
      res,
      config.sessionCookieName,
      sessionToken,
      config.sessionTtlSeconds,
      config.appEnv === 'production'
    );
    sendSuccess(res, 200, data, requestId);
    return true;
  }

  if (pathname === '/api/v1/auth/otp/resend') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    const body = parseWithZod(otpResendSchema, await readJsonBody(req, config.bodyLimitBytes));
    const data = await authService.resendOtp(config, body.challengeId);
    sendSuccess(res, 200, data, requestId);
    return true;
  }

  if (pathname === '/api/v1/auth/session') {
    assertMethod(method, ['GET']);
    res.setHeader('Cache-Control', 'private, no-store');
    const customerId =
      authCtx.identity.kind === 'customer' ? authCtx.identity.customerId : null;
    const data = await authService.getSessionState(repos, config, customerId);
    sendSuccess(res, 200, data, requestId);
    return true;
  }

  if (pathname === '/api/v1/auth/refresh') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    res.setHeader('Cache-Control', 'private, no-store');
    if (authCtx.identity.kind !== 'customer' || !authCtx.sessionToken) {
      throw new UnauthorizedError('Active customer session is required to refresh.');
    }
    const record = await repos.customers.findById(authCtx.identity.customerId);
    if (!record) {
      clearSessionCookie(
        req,
        res,
        config.sessionCookieName,
        config.appEnv === 'production'
      );
      throw new UnauthorizedError('Customer account no longer active.');
    }
    const rotated = await repos.sessions.rotateSession(
      authCtx.sessionToken,
      record.customerId,
      config.sessionTtlSeconds
    );
    setSessionCookie(
      req,
      res,
      config.sessionCookieName,
      rotated.token,
      config.sessionTtlSeconds,
      config.appEnv === 'production'
    );
    sendSuccess(
      res,
      200,
      {
        authenticated: true,
        customer: repos.customers.toPublicProfile(record),
        authProvider: config.authProvider,
        refreshed: true,
      },
      requestId
    );
    return true;
  }

  if (pathname === '/api/v1/auth/logout') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    await authService.logout(repos, authCtx.sessionToken);
    clearSessionCookie(
      req,
      res,
      config.sessionCookieName,
      config.appEnv === 'production'
    );
    sendSuccess(res, 200, { loggedOut: true }, requestId);
    return true;
  }

  if (pathname === '/api/v1/auth/email/start') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    if (!config.supabaseConfigured) {
      throw new ConfigurationError('Email OTP is not configured on this server.');
    }
    const body = (await readJsonBody(req, config.bodyLimitBytes)) as { email?: string };
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new ValidationError('Please enter a valid email address.');
    }
    const provider = new SupabaseAuthProvider();
    await provider.sendEmailOtp(email, true);
    sendSuccess(res, 200, { sent: true, cooldownSeconds: 60 }, requestId);
    return true;
  }

  if (pathname === '/api/v1/auth/email/verify') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    if (!config.supabaseConfigured) {
      throw new ConfigurationError('Email OTP is not configured on this server.');
    }
    const body = (await readJsonBody(req, config.bodyLimitBytes)) as {
      email?: string;
      code?: string;
    };
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const code = typeof body?.code === 'string' ? body.code.trim() : '';
    if (!email || !/^\d{6}$/.test(code)) {
      throw new ValidationError('Valid email and 6-digit verification code are required.');
    }

    const provider = new SupabaseAuthProvider();
    const verified = await provider.verifyEmailOtp(email, code);
    if (!verified.user.email || !verified.user.emailConfirmed) {
      throw new ValidationError('Email verification failed.');
    }

    const normalizedEmail = verified.user.email.trim().toLowerCase();
    const customer = await repos.customers.resolveVerifiedCustomer(
      verified.user.authUserId, normalizedEmail,
      verified.user.fullName?.trim() || normalizedEmail.split('@')[0] || 'SPEXSY Member',
      verified.user.phoneConfirmed ? verified.user.phone ?? undefined : undefined
    );
    if (!customer || customer.authUserId !== verified.user.authUserId) {
      throw new ForbiddenError('Unable to verify a unique customer profile for this identity.');
    }

    const session = await repos.sessions.createSession(
      customer.customerId,
      config.sessionTtlSeconds
    );
    setSessionCookie(
      req,
      res,
      config.sessionCookieName,
      session.token,
      config.sessionTtlSeconds,
      config.appEnv === 'production'
    );
    sendSuccess(
      res,
      200,
      {
        customer: repos.customers.toPublicProfile(customer),
        mobileVerified: customer.mobileVerified,
      },
      requestId
    );
    return true;
  }

  if (pathname === '/api/v1/staff/mfa/enroll') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    const staffCtx = await resolveStaffAuthContext(req, config, repos);
    const identity = requireAuth(staffCtx);
    if (identity.kind !== 'staff' && identity.kind !== 'admin') {
      throw new ForbiddenError('Staff or administrator session required.');
    }
    const staffRecord = await repos.staff.findById(identity.staffId);
    if (!staffRecord || !staffRecord.isActive) {
      throw new ForbiddenError('Active staff account required.');
    }
    const body = (await readJsonBody(req, config.bodyLimitBytes)) as { accessToken?: string };
    const cookies = parseCookies(req.headers.cookie);
    const accessToken =
      (typeof body?.accessToken === 'string' && body.accessToken.trim()) ||
      cookies.spexsy_staff_sb_token ||
      '';
    if (!accessToken) {
      throw new ValidationError('Supabase staff session token is required for TOTP enrollment.');
    }
    const provider = new SupabaseAuthProvider();
    const tokenUser = await provider.verifyAccessToken(accessToken);
    if (
      !tokenUser ||
      (staffRecord.authUserId
        ? tokenUser.authUserId !== staffRecord.authUserId
        : tokenUser.email?.toLowerCase() !== staffRecord.email.toLowerCase())
    ) {
      throw new ForbiddenError('Access token does not match the authenticated staff identity.');
    }
    const factors = await provider.listFactors(accessToken);
    const verifiedTotp = factors.find(
      (f) => f.factorType === 'totp' && f.status === 'verified'
    );
    if (verifiedTotp) {
      sendSuccess(
        res,
        200,
        { factorId: verifiedTotp.id, qrCode: '', secret: '', uri: '' },
        requestId
      );
      return true;
    }
    const enrolled = await provider.enrollTotp(accessToken);
    sendSuccess(res, 200, enrolled, requestId);
    return true;
  }

  if (pathname === '/api/v1/staff/mfa/verify') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    const staffCtx = await resolveStaffAuthContext(req, config, repos);
    const identity = requireAuth(staffCtx);
    if ((identity.kind !== 'staff' && identity.kind !== 'admin') || !staffCtx.sessionToken) {
      throw new ForbiddenError('Staff or administrator session required.');
    }
    const staffRecord = await repos.staff.findById(identity.staffId);
    if (!staffRecord || !staffRecord.isActive) {
      throw new ForbiddenError('Active staff account required.');
    }
    const body = (await readJsonBody(req, config.bodyLimitBytes)) as {
      accessToken?: string;
      factorId?: string;
      code?: string;
    };
    const cookies = parseCookies(req.headers.cookie);
    const accessToken =
      (typeof body?.accessToken === 'string' && body.accessToken.trim()) ||
      cookies.spexsy_staff_sb_token ||
      '';
    const factorId = typeof body?.factorId === 'string' ? body.factorId.trim() : '';
    const code = typeof body?.code === 'string' ? body.code.trim() : '';
    if (!accessToken || !factorId || !/^\d{6}$/.test(code)) {
      throw new ValidationError('Valid session token, factorId, and 6-digit TOTP code are required.');
    }
    const provider = new SupabaseAuthProvider();
    const tokenUser = await provider.verifyAccessToken(accessToken);
    if (
      !tokenUser ||
      (staffRecord.authUserId
        ? tokenUser.authUserId !== staffRecord.authUserId
        : tokenUser.email?.toLowerCase() !== staffRecord.email.toLowerCase())
    ) {
      throw new ForbiddenError('Access token does not match the authenticated staff identity.');
    }
    const verified = await provider.verifyTotp(accessToken, factorId, code);
    const verifiedUpgraded = await provider.verifyAccessToken(verified.accessToken);
    if (!verifiedUpgraded || verifiedUpgraded.aal !== 'aal2') {
      throw new ForbiddenError('TOTP verification did not produce a verified AAL2 session.');
    }
    setSessionCookie(
      req,
      res,
      'spexsy_staff_sb_token',
      verified.accessToken,
      config.staffSessionTtlSeconds,
      config.appEnv === 'production'
    );
    await repos.staff.upgradeSessionAal(staffCtx.sessionToken, 'aal2');
    sendSuccess(res, 200, { aal: 'aal2', mfaVerified: true }, requestId);
    return true;
  }

  if (pathname === '/api/v1/auth/google/url') {
    assertMethod(method, ['GET']);
    if (!config.supabaseConfigured) {
      throw new ConfigurationError('Google OAuth is not configured on this server.');
    }
    const { codeVerifier, codeChallenge, state } = SupabaseAuthProvider.generatePkcePair();
    const cookiePayload = encodeURIComponent(JSON.stringify({ codeVerifier, state }));
    const secureFlag = config.appEnv === 'production' ? '; Secure' : '';
    res.setHeader(
      'Set-Cookie',
      `${PKCE_COOKIE_NAME}=${cookiePayload}; HttpOnly; SameSite=Lax; Path=/api/v1/auth/google/callback; Max-Age=${PKCE_STATE_TTL_SECONDS}${secureFlag}`
    );

    const provider = new SupabaseAuthProvider();
    const googleUrl = provider.getGoogleOAuthUrl(getTrustedGoogleCallbackUrl(config), {
      codeChallenge,
      state,
    });
    sendSuccess(res, 200, { url: googleUrl }, requestId);
    return true;
  }

  if (pathname === '/api/v1/auth/google/callback') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    if (!config.supabaseConfigured) {
      throw new ConfigurationError('Google OAuth is not configured on this server.');
    }
    const body = (await readJsonBody(req, config.bodyLimitBytes)) as {
      code?: string;
      state?: string;
    };
    const code = typeof body?.code === 'string' ? body.code.trim() : '';
    const state = typeof body?.state === 'string' ? body.state.trim() : '';
    if (!code) {
      throw new ValidationError('Google authorization code is required.');
    }

    const cookies = parseCookies(req.headers.cookie);
    const rawPkce = cookies[PKCE_COOKIE_NAME];
    const secureFlag = config.appEnv === 'production' ? '; Secure' : '';
    res.setHeader(
      'Set-Cookie',
      `${PKCE_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/api/v1/auth/google/callback; Max-Age=0${secureFlag}`
    );

    if (!rawPkce) {
      throw new ValidationError('Missing or expired OAuth PKCE session. Please try signing in again.');
    }

    let parsedPkce: { codeVerifier?: string; state?: string } = {};
    try {
      parsedPkce = JSON.parse(rawPkce) as { codeVerifier?: string; state?: string };
    } catch {
      throw new ValidationError('Invalid OAuth PKCE session.');
    }

    if (!parsedPkce.codeVerifier || (state && parsedPkce.state && state !== parsedPkce.state)) {
      throw new ValidationError('OAuth state mismatch. Please try signing in again.');
    }

    const provider = new SupabaseAuthProvider();
    const exchanged = await provider.exchangeCodeForSession(code, parsedPkce.codeVerifier);
    const verified = exchanged.user;

    if (!verified || !verified.email || !verified.emailConfirmed) {
      throw new ValidationError('Google account must have a verified email address.');
    }

    const normalizedEmail = verified.email.trim().toLowerCase();
    const customer = await repos.customers.resolveVerifiedCustomer(
      verified.authUserId, normalizedEmail,
      verified.fullName?.trim() || normalizedEmail.split('@')[0] || 'SPEXSY Member',
      verified.phoneConfirmed ? verified.phone ?? undefined : undefined
    );
    if (!customer || customer.authUserId !== verified.authUserId) {
      throw new ForbiddenError('Unable to verify a unique customer profile for this identity.');
    }

    const session = await repos.sessions.createSession(
      customer.customerId,
      config.sessionTtlSeconds
    );
    setSessionCookie(
      req,
      res,
      config.sessionCookieName,
      session.token,
      config.sessionTtlSeconds,
      config.appEnv === 'production'
    );
    sendSuccess(
      res,
      200,
      {
        customer: repos.customers.toPublicProfile(customer),
        mobileVerified: customer.mobileVerified,
      },
      requestId
    );
    return true;
  }

  if (pathname === '/api/v1/customers/me') {
    assertMethod(method, ['GET']);
    const identity = requireAuth(authCtx);
    if (identity.kind !== 'customer') {
      throw new ForbiddenError('Customer session required.');
    }
    const customer = await authService.getMyProfile(repos, identity.customerId);
    sendSuccess(res, 200, { customer }, requestId);
    return true;
  }

  // Isolated localhost-only test OTP delivery helper (disabled in production & Vercel previews)
  if (pathname === '/api/v1/auth/dev/last-otp') {
    if (
      config.appEnv === 'production' ||
      config.isVercelDeployment ||
      config.authProvider !== 'development' ||
      !isLoopbackAddress(req.socket?.remoteAddress)
    ) {
      throw new NotFoundError(`API route "${pathname}" was not found.`, 'ROUTE_NOT_FOUND');
    }
    assertMethod(method, ['GET']);
    const challengeId = url.searchParams.get('challengeId') || '';
    const provider = getAuthProvider(config);
    const otp = provider.getLastOtpForLocalTest(challengeId);
    if (!otp) {
      throw new NotFoundError('No active OTP found for this challenge.');
    }
    sendSuccess(res, 200, { challengeId, otp, devOnly: true }, requestId);
    return true;
  }

  return false;
}
