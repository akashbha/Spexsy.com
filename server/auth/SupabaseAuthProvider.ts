import { createHash, randomBytes } from 'node:crypto';
import {
  AppError,
  ConfigurationError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from '../errors/AppError.js';
import { getSupabaseServerConfig } from '../repositories/supabase/supabaseClient.js';

export interface VerifiedSupabaseUser {
  authUserId: string;
  email?: string;
  phone?: string;
  fullName?: string;
  phoneConfirmed: boolean;
  emailConfirmed: boolean;
  aal?: 'aal1' | 'aal2';
}

function extractUserFullName(metadata?: Record<string, unknown>): string | undefined {
  const candidate = metadata?.full_name ?? metadata?.name;
  return typeof candidate === 'string' && candidate.trim().length > 0
    ? candidate.trim()
    : undefined;
}

/**
 * Server-side Supabase Auth (GoTrue) provider.
 * Replaces development OTP when AUTH_PROVIDER="supabase".
 */
export class SupabaseAuthProvider {
  private readonly authUrl: string;
  private readonly apiKey: string;

  constructor() {
    const cfg = getSupabaseServerConfig();
    if (!cfg.publishableKey) {
      throw new ConfigurationError(
        'SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY) is required for Supabase Auth.'
      );
    }
    this.authUrl = `${cfg.url.replace(/\/$/, '')}/auth/v1`;
    this.apiKey = cfg.publishableKey;
  }

  async sendEmailOtp(email: string, shouldCreateUser = true): Promise<void> {
    const startedAt = Date.now();
    let res: Response;
    try {
      res = await fetch(`${this.authUrl}/otp`, {
        method: 'POST',
        headers: {
          apikey: this.apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          create_user: shouldCreateUser,
        }),
        signal: AbortSignal.timeout(10000),
      });
    } catch (err) {
      const durationMs = Date.now() - startedAt;
      const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      console.error(JSON.stringify({
        event: isTimeout ? 'supabase_auth_timeout' : 'supabase_auth_network_error',
        operation: 'sendEmailOtp',
        durationMs,
      }));
      throw new AppError(
        isTimeout ? 504 : 502,
        'SERVICE_UNAVAILABLE',
        isTimeout
          ? 'Email verification request timed out. Please try again.'
          : 'Unable to reach email verification service. Please try again.'
      );
    }
    if (!res.ok) {
      const durationMs = Date.now() - startedAt;
      let errorCode = 'unknown';
      try {
        const errBody = (await res.json()) as { error_code?: string; code?: string };
        if (typeof errBody?.error_code === 'string') errorCode = errBody.error_code;
        else if (typeof errBody?.code === 'string') errorCode = errBody.code;
      } catch {
        // ignore non-JSON upstream error body
      }
      console.error(JSON.stringify({
        event: 'supabase_auth_error',
        operation: 'sendEmailOtp',
        upstreamStatus: res.status,
        errorCode,
        durationMs,
      }));
      if (res.status === 429) {
        throw new RateLimitError();
      }
      if (res.status === 400 || res.status === 422) {
        throw new ValidationError('Unable to send OTP to this email address.');
      }
      throw new AppError(
        502,
        'SERVICE_UNAVAILABLE',
        'Email verification service is temporarily unavailable. Please try again shortly.'
      );
    }
  }

  async verifyEmailOtp(
    email: string,
    token: string
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    user: VerifiedSupabaseUser;
  }> {
    const res = await fetch(`${this.authUrl}/verify`, {
      method: 'POST',
      headers: {
        apikey: this.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'email',
        email: email.trim().toLowerCase(),
        token: token.trim(),
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      if (res.status === 429) {
        throw new RateLimitError();
      }
      if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 422) {
        throw new UnauthorizedError('Invalid or expired verification code.');
      }
      throw new Error(`Supabase email OTP verification failed (${res.status})`);
    }
    const data = (await res.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
      user: {
        id: string;
        email?: string;
        phone?: string;
        user_metadata?: Record<string, unknown>;
        phone_confirmed_at?: string | null;
        email_confirmed_at?: string | null;
        aal?: 'aal1' | 'aal2';
      };
    };
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
      user: {
        authUserId: data.user.id,
        email: data.user.email,
        phone: data.user.phone,
        fullName: extractUserFullName(data.user.user_metadata),
        phoneConfirmed: Boolean(data.user.phone_confirmed_at),
        emailConfirmed: Boolean(data.user.email_confirmed_at),
        aal: data.user.aal,
      },
    };
  }

  async verifyAccessToken(accessToken: string): Promise<VerifiedSupabaseUser | null> {
    if (!accessToken.trim()) return null;
    const res = await fetch(`${this.authUrl}/user`, {
      method: 'GET',
      headers: {
        apikey: this.apiKey,
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      id: string;
      email?: string;
      phone?: string;
      user_metadata?: Record<string, unknown>;
      phone_confirmed_at?: string | null;
      email_confirmed_at?: string | null;
      aal?: 'aal1' | 'aal2';
    };
    return {
      authUserId: data.id,
      email: data.email,
      phone: data.phone,
      fullName: extractUserFullName(data.user_metadata),
      phoneConfirmed: Boolean(data.phone_confirmed_at),
      emailConfirmed: Boolean(data.email_confirmed_at),
      aal: data.aal,
    };
  }

  getGoogleOAuthUrl(
    redirectTo: string,
    options?: { codeChallenge?: string; state?: string }
  ): string {
    const params = new URLSearchParams({
      provider: 'google',
      redirect_to: redirectTo,
    });
    if (options?.codeChallenge) {
      params.set('code_challenge', options.codeChallenge);
      params.set('code_challenge_method', 's256');
    }
    if (options?.state) {
      params.set('state', options.state);
    }
    return `${this.authUrl}/authorize?${params.toString()}`;
  }

  static generatePkcePair(): { codeVerifier: string; codeChallenge: string; state: string } {
    const codeVerifier = randomBytes(32).toString('base64url');
    const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
    const state = randomBytes(16).toString('hex');
    return { codeVerifier, codeChallenge, state };
  }

  async exchangeCodeForSession(
    authCode: string,
    codeVerifier: string
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    user: VerifiedSupabaseUser;
  }> {
    const res = await fetch(`${this.authUrl}/token?grant_type=pkce`, {
      method: 'POST',
      headers: {
        apikey: this.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        auth_code: authCode,
        code_verifier: codeVerifier,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      throw new Error(`Supabase PKCE code exchange failed (${res.status})`);
    }
    const data = (await res.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
      user: {
        id: string;
        email?: string;
        phone?: string;
        user_metadata?: Record<string, unknown>;
        phone_confirmed_at?: string | null;
        email_confirmed_at?: string | null;
        aal?: 'aal1' | 'aal2';
      };
    };
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
      user: {
        authUserId: data.user.id,
        email: data.user.email,
        phone: data.user.phone,
        fullName: extractUserFullName(data.user.user_metadata),
        phoneConfirmed: Boolean(data.user.phone_confirmed_at),
        emailConfirmed: Boolean(data.user.email_confirmed_at),
        aal: data.user.aal,
      },
    };
  }

  async refreshAccessToken(refreshToken: string): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    user: VerifiedSupabaseUser;
  }> {
    const res = await fetch(`${this.authUrl}/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        apikey: this.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      throw new UnauthorizedError('Your session has expired. Please sign in again.');
    }
    const data = (await res.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
      user: {
        id: string;
        email?: string;
        phone?: string;
        user_metadata?: Record<string, unknown>;
        phone_confirmed_at?: string | null;
        email_confirmed_at?: string | null;
        aal?: 'aal1' | 'aal2';
      };
    };
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
      user: {
        authUserId: data.user.id,
        email: data.user.email,
        phone: data.user.phone,
        fullName: extractUserFullName(data.user.user_metadata),
        phoneConfirmed: Boolean(data.user.phone_confirmed_at),
        emailConfirmed: Boolean(data.user.email_confirmed_at),
        aal: data.user.aal,
      },
    };
  }

  async listFactors(accessToken: string): Promise<
    Array<{ id: string; factorType: string; status: string; friendlyName?: string }>
  > {
    const res = await fetch(`${this.authUrl}/user`, {
      method: 'GET',
      headers: {
        apikey: this.apiKey,
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      factors?: Array<{
        id: string;
        factor_type: string;
        status: string;
        friendly_name?: string;
      }>;
    };
    return (data.factors || []).map((f) => ({
      id: f.id,
      factorType: f.factor_type,
      status: f.status,
      friendlyName: f.friendly_name,
    }));
  }

  async enrollTotp(accessToken: string, friendlyName = 'SPEXSY Staff Authenticator'): Promise<{
    factorId: string;
    qrCode: string;
    secret: string;
    uri: string;
  }> {
    const res = await fetch(`${this.authUrl}/factors`, {
      method: 'POST',
      headers: {
        apikey: this.apiKey,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        factor_type: 'totp',
        friendly_name: friendlyName,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      throw new Error(`Supabase TOTP enrollment failed (${res.status})`);
    }
    const data = (await res.json()) as {
      id: string;
      totp: { qr_code: string; secret: string; uri: string };
    };
    return {
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
      uri: data.totp.uri,
    };
  }

  async verifyTotp(accessToken: string, factorId: string, code: string): Promise<{
    accessToken: string;
    refreshToken: string;
    aal: 'aal2';
  }> {
    const challengeRes = await fetch(`${this.authUrl}/factors/${factorId}/challenge`, {
      method: 'POST',
      headers: {
        apikey: this.apiKey,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
      signal: AbortSignal.timeout(10000),
    });
    if (!challengeRes.ok) {
      throw new Error(`Supabase TOTP challenge failed (${challengeRes.status})`);
    }
    const challengeData = (await challengeRes.json()) as { id: string };

    const verifyRes = await fetch(`${this.authUrl}/factors/${factorId}/verify`, {
      method: 'POST',
      headers: {
        apikey: this.apiKey,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        challenge_id: challengeData.id,
        code,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!verifyRes.ok) {
      throw new Error(`Supabase TOTP verification failed (${verifyRes.status})`);
    }
    const verifyData = (await verifyRes.json()) as {
      access_token: string;
      refresh_token: string;
    };
    return {
      accessToken: verifyData.access_token,
      refreshToken: verifyData.refresh_token,
      aal: 'aal2',
    };
  }

  async refreshSession(refreshToken: string): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  }> {
    const res = await fetch(`${this.authUrl}/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        apikey: this.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      throw new Error(`Supabase token refresh failed (${res.status})`);
    }
    const data = (await res.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
    };
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
    };
  }

  async logout(accessToken: string): Promise<void> {
    await fetch(`${this.authUrl}/logout`, {
      method: 'POST',
      headers: {
        apikey: this.apiKey,
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(10000),
    });
  }
}
