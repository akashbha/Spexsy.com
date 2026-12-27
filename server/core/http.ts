import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ApiErrorResponse, ApiSuccessResponse, PaginationMeta } from '../../shared/contracts/api.js';
import type { ServerConfig } from '../config/env.js';
import {
  AppError,
  ForbiddenError,
  PayloadTooLargeError,
  RateLimitError,
  UnsupportedMediaTypeError,
  ValidationError,
} from '../errors/AppError.js';

export function getRequestId(req: IncomingMessage): string {
  const header = req.headers['x-request-id'];
  if (typeof header === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(header)) {
    return header;
  }
  return randomUUID();
}

export function applySecurityHeaders(
  req: IncomingMessage,
  res: ServerResponse,
  requestId: string,
  config: ServerConfig
): void {
  res.setHeader('X-Request-Id', requestId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  const origin = req.headers.origin;
  if (typeof origin === 'string' && config.allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Request-Id, X-Requested-With');
  }
}

export function parseCookies(req: IncomingMessage): Record<string, string> {
  const header = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function appendSetCookieHeader(res: ServerResponse, cookieValue: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', cookieValue);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing.map(String), cookieValue]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieValue]);
  }
}

export function setSessionCookie(
  req: IncomingMessage,
  res: ServerResponse,
  cookieName: string,
  token: string,
  maxAgeSeconds: number,
  isProduction: boolean
): void {
  const isHttps =
    isProduction ||
    String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https';
  const parts = [
    `${cookieName}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) parts.push('Secure');
  appendSetCookieHeader(res, parts.join('; '));
}

export function clearSessionCookie(
  req: IncomingMessage,
  res: ServerResponse,
  cookieName: string,
  isProduction: boolean
): void {
  const isHttps =
    isProduction ||
    String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https';
  const parts = [
    `${cookieName}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
  ];
  if (isHttps) parts.push('Secure');
  appendSetCookieHeader(res, parts.join('; '));
}

export function assertSameOriginCsrf(
  req: IncomingMessage,
  config: ServerConfig
): void {
  const origin = req.headers.origin;
  if (!origin) return;
  const host = req.headers.host;
  const forwardedHost = req.headers['x-forwarded-host'];
  const allowedByHost =
    (host && (origin === `http://${host}` || origin === `https://${host}`)) ||
    (typeof forwardedHost === 'string' &&
      (origin === `http://${forwardedHost}` || origin === `https://${forwardedHost}`));
  const allowedByConfig = config.allowedOrigins.includes(origin);
  const allowedInDev =
    config.appEnv !== 'production' &&
    (origin === 'http://localhost:3000' ||
      origin === 'http://127.0.0.1:3000' ||
      origin === 'http://localhost:4173' ||
      origin === 'http://127.0.0.1:4173' ||
      req.headers['sec-fetch-site'] === 'same-origin');
  if (!allowedByHost && !allowedByConfig && !allowedInDev) {
    throw new ForbiddenError('Cross-site state-changing request blocked.');
  }
}

export function sendSuccess<T>(
  res: ServerResponse,
  statusCode: number,
  data: T,
  requestId: string,
  pagination?: PaginationMeta
): void {
  const body: ApiSuccessResponse<T> = {
    success: true,
    data,
    meta: pagination ? { requestId, pagination } : { requestId },
  };
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

export function sendError(
  res: ServerResponse,
  err: unknown,
  requestId: string
): void {
  if (!(err instanceof AppError)) {
    const errName = err instanceof Error ? err.name : typeof err;
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error(`[INTERNAL_ERROR] requestId=${requestId} name=${errName} message=${errMsg}`);
  }
  const appErr =
    err instanceof AppError
      ? err
      : new AppError(500, 'INTERNAL_ERROR', 'An unexpected server error occurred.');

  const body: ApiErrorResponse = {
    success: false,
    error: {
      code: appErr.code,
      message: appErr.message,
      ...(appErr.fields ? { fields: appErr.fields } : {}),
    },
    meta: { requestId },
  };

  res.statusCode = appErr.statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

export async function readJsonBody(
  req: IncomingMessage,
  maxBytes: number
): Promise<unknown> {
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    throw new UnsupportedMediaTypeError();
  }

  // Handle pre-parsed body in Vercel/test environments if present
  const maybeParsed = (req as IncomingMessage & { body?: unknown }).body;
  if (maybeParsed !== undefined && typeof maybeParsed === 'object' && maybeParsed !== null) {
    return maybeParsed;
  }

  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new PayloadTooLargeError(maxBytes);
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    throw new ValidationError('Request body must be a non-empty JSON object.');
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new ValidationError('Malformed JSON payload.');
  }
}

/**
 * Development-only in-memory rate limiter abstraction.
 * Production deployments should pair this with a shared store (e.g., Upstash Redis / Vercel WAF).
 */
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

type RateLimitCategory =
  | 'auth_otp'
  | 'auth_verify'
  | 'auth_session_logout'
  | 'read_api'
  | 'write_api';

function classifyRateLimit(pathname: string, method: string): RateLimitCategory {
  if (
    pathname === '/api/v1/auth/email/start' ||
    pathname === '/api/v1/auth/register/start' ||
    pathname === '/api/v1/auth/login/start' ||
    pathname === '/api/v1/auth/otp/resend' ||
    pathname === '/api/v1/staff/auth/login/start' ||
    pathname === '/api/v1/staff/mfa/enroll' ||
    pathname === '/api/v1/staff/mfa/verify'
  ) {
    return 'auth_otp';
  }
  if (
    pathname === '/api/v1/auth/email/verify' ||
    pathname === '/api/v1/auth/google/callback' ||
    pathname === '/api/v1/auth/register/verify' ||
    pathname === '/api/v1/auth/login/verify' ||
    pathname === '/api/v1/staff/auth/login/verify'
  ) {
    return 'auth_verify';
  }
  if (
    pathname === '/api/v1/auth/session' ||
    pathname === '/api/v1/auth/logout' ||
    pathname === '/api/v1/staff/auth/session' ||
    pathname === '/api/v1/staff/auth/logout'
  ) {
    return 'auth_session_logout';
  }
  if (method === 'GET' || method === 'HEAD') {
    return 'read_api';
  }
  return 'write_api';
}

function getCategoryLimit(category: RateLimitCategory, config: ServerConfig): number {
  if (config.appEnv === 'test') {
    return config.rateLimitMaxRequests;
  }
  switch (category) {
    case 'auth_otp':
      return 15;
    case 'auth_verify':
      return 25;
    case 'auth_session_logout':
      return 180;
    case 'read_api':
      return Math.max(config.rateLimitMaxRequests, 240);
    case 'write_api':
      return config.rateLimitMaxRequests;
  }
}

export function enforceDevRateLimit(
  req: IncomingMessage,
  config: ServerConfig,
  pathname = '/',
  res?: ServerResponse
): void {
  const forwarded = req.headers['x-forwarded-for'];
  const baseKey =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : null) ||
    req.socket?.remoteAddress ||
    'local';
  const testId =
    config.appEnv === 'test' && typeof req.headers['x-spexsy-test-id'] === 'string'
      ? req.headers['x-spexsy-test-id'].trim()
      : '';
  const category = classifyRateLimit(pathname, (req.method || 'GET').toUpperCase());
  const clientKey = testId ? `${baseKey}:${testId}:${category}` : `${baseKey}:${category}`;
  const now = Date.now();
  const bucket = rateBuckets.get(clientKey);
  const limit = getCategoryLimit(category, config);

  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(clientKey, { count: 1, resetAt: now + config.rateLimitWindowMs });
    return;
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    if (res && !res.headersSent) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
    }
    throw new RateLimitError();
  }
}

export function resetDevRateLimits(): void {
  rateBuckets.clear();
}
