import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ServerConfig } from '../../config/env.js';
import {
  assertSameOriginCsrf,
  clearSessionCookie,
  readJsonBody,
  sendSuccess,
  setSessionCookie,
} from '../../core/http.js';
import { ForbiddenError, MethodNotAllowedError, NotFoundError } from '../../errors/AppError.js';
import { requireAuth, type RequestAuthContext } from '../../middleware/auth.js';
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
import { ValidationError } from '../../errors/AppError.js';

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
    const customerId =
      authCtx.identity.kind === 'customer' ? authCtx.identity.customerId : null;
    const data = await authService.getSessionState(repos, config, customerId);
    sendSuccess(res, 200, data, requestId);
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

  if (pathname === '/api/v1/auth/google/url') {
    assertMethod(method, ['GET']);
    const host = req.headers.host || 'localhost:3000';
    const proto = (req.headers['x-forwarded-proto'] as string) || 'http';
    const defaultRedirect = `${proto}://${host}/auth/callback`;
    const provider = new SupabaseAuthProvider();
    const googleUrl = provider.getGoogleOAuthUrl(defaultRedirect);
    sendSuccess(res, 200, { url: googleUrl }, requestId);
    return true;
  }

  if (pathname === '/api/v1/auth/google/callback') {
    assertMethod(method, ['POST']);
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, config.bodyLimitBytes)) as {
      accessToken?: string;
      code?: string;
    };
    const accessToken = typeof body?.accessToken === 'string' ? body.accessToken.trim() : '';
    if (!accessToken) {
      throw new ValidationError('Google authentication accessToken is required.');
    }
    const provider = new SupabaseAuthProvider();
    const verified = await provider.verifyAccessToken(accessToken);
    if (!verified || !verified.email) {
      throw new ValidationError('Invalid or expired Google authentication token.');
    }

    let customer = await repos.customers.findByEmail(verified.email.toLowerCase());
    if (!customer) {
      customer = await repos.customers.createVerifiedCustomer({
        fullName: verified.email.split('@')[0] || 'SPEXSY Member',
        normalizedEmail: verified.email.toLowerCase(),
        normalizedMobile: '',
        preferredStoreId: 'kengeri',
      });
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
    sendSuccess(res, 200, { customer: repos.customers.toPublicProfile(customer) }, requestId);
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
