export type AppEnvironment = 'development' | 'test' | 'production';
export type DataProviderMode = 'memory' | 'supabase';
export type AuthProviderMode = 'development' | 'supabase';

export interface ServerConfig {
  appEnv: AppEnvironment;
  dataProvider: DataProviderMode;
  authProvider: AuthProviderMode;
  apiPort: number;
  bodyLimitBytes: number;
  rateLimitWindowMs: number;
  rateLimitMaxRequests: number;
  allowedOrigins: string[];
  supabaseUrl: string | null;
  supabaseConfigured: boolean;
  authConfigured: boolean;
  otpLength: number;
  otpExpirySeconds: number;
  otpResendCooldownSeconds: number;
  otpMaxAttempts: number;
  sessionTtlSeconds: number;
  sessionCookieName: string;
  staffSessionTtlSeconds: number;
  staffSessionCookieName: string;
  staffMfaRequired: boolean;
  isVercelDeployment: boolean;
}

function parseAppEnv(raw: string | undefined): AppEnvironment {
  if (raw === 'production' || raw === 'test' || raw === 'development') {
    return raw;
  }
  return process.env.NODE_ENV === 'production' ? 'production' : 'development';
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const appEnv = parseAppEnv(env.APP_ENV);
  const rawProvider = env.DATA_PROVIDER?.trim();

  // Production must NEVER silently fall back to temporary memory data.
  const dataProvider: DataProviderMode =
    rawProvider === 'supabase'
      ? 'supabase'
      : rawProvider === 'memory'
        ? 'memory'
        : appEnv === 'production'
          ? 'supabase'
          : 'memory';

  const rawAuthProvider = env.AUTH_PROVIDER?.trim();
  const authProvider: AuthProviderMode =
    rawAuthProvider === 'supabase'
      ? 'supabase'
      : rawAuthProvider === 'development'
        ? 'development'
        : appEnv === 'production'
          ? 'supabase'
          : 'development';

  const supabaseUrl = env.SUPABASE_URL?.trim() || null;
  const supabaseKey = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  const supabaseConfigured = Boolean(supabaseUrl && supabaseKey);
  const authConfigured = Boolean(supabaseConfigured && env.JWT_SECRET?.trim());

  const allowedOrigins = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    appEnv,
    dataProvider,
    authProvider,
    apiPort: parsePositiveInt(env.API_PORT, 3001),
    bodyLimitBytes: parsePositiveInt(env.API_BODY_LIMIT_BYTES, 102400),
    rateLimitWindowMs: parsePositiveInt(env.RATE_LIMIT_WINDOW_MS, 60000),
    rateLimitMaxRequests: parsePositiveInt(env.RATE_LIMIT_MAX_REQUESTS, 60),
    allowedOrigins,
    supabaseUrl,
    supabaseConfigured,
    authConfigured,
    otpLength: parsePositiveInt(env.OTP_LENGTH, 6),
    otpExpirySeconds: parsePositiveInt(env.OTP_EXPIRY_SECONDS, 300),
    otpResendCooldownSeconds: parsePositiveInt(env.OTP_RESEND_COOLDOWN_SECONDS, 30),
    otpMaxAttempts: parsePositiveInt(env.OTP_MAX_ATTEMPTS, 5),
    sessionTtlSeconds: parsePositiveInt(env.SESSION_TTL_SECONDS, 86400),
    sessionCookieName: env.SESSION_COOKIE_NAME?.trim() || 'spexsy_session',
    staffSessionTtlSeconds: parsePositiveInt(env.STAFF_SESSION_TTL_SECONDS, 28800),
    staffSessionCookieName: env.STAFF_SESSION_COOKIE_NAME?.trim() || 'spexsy_staff_session',
    staffMfaRequired: env.STAFF_MFA_REQUIRED?.trim().toLowerCase() === 'true',
    isVercelDeployment: Boolean(env.VERCEL || env.VERCEL_ENV),
  };
}
