import { getSupabaseServerConfig } from '../repositories/supabase/supabaseClient.js';

export interface VerifiedSupabaseUser {
  authUserId: string;
  email?: string;
  phone?: string;
  phoneConfirmed: boolean;
  emailConfirmed: boolean;
  aal?: 'aal1' | 'aal2';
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
    this.authUrl = `${cfg.url.replace(/\/$/, '')}/auth/v1`;
    this.apiKey = cfg.serviceRoleKey;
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
      phone_confirmed_at?: string | null;
      email_confirmed_at?: string | null;
      aal?: 'aal1' | 'aal2';
    };
    return {
      authUserId: data.id,
      email: data.email,
      phone: data.phone,
      phoneConfirmed: Boolean(data.phone_confirmed_at),
      emailConfirmed: Boolean(data.email_confirmed_at),
      aal: data.aal,
    };
  }

  getGoogleOAuthUrl(redirectTo: string): string {
    const params = new URLSearchParams({
      provider: 'google',
      redirect_to: redirectTo,
    });
    return `${this.authUrl}/authorize?${params.toString()}`;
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
