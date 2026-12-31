import type {
  AuthSessionData,
  AuthSuccessData,
  LoginStartInput,
  OtpChallengeStartData,
  OtpResendInput,
  OtpVerifyInput,
  PublicCustomerProfile,
  RecoverStartInput,
  RegisterStartInput,
} from '../../shared/contracts/auth';
import { apiRequest, type ApiRequestOptions } from './apiClient';

export const authApi = {
  async getSession(opts?: ApiRequestOptions): Promise<AuthSessionData> {
    const res = await apiRequest<AuthSessionData>('/api/v1/auth/session', opts);
    return res.data;
  },

  async startRegister(
    payload: RegisterStartInput,
    opts?: ApiRequestOptions
  ): Promise<OtpChallengeStartData> {
    const res = await apiRequest<OtpChallengeStartData>('/api/v1/auth/register/start', {
      ...opts,
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async verifyRegister(
    payload: OtpVerifyInput,
    opts?: ApiRequestOptions
  ): Promise<AuthSuccessData> {
    const res = await apiRequest<AuthSuccessData>('/api/v1/auth/register/verify', {
      ...opts,
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async startLogin(
    payload: LoginStartInput,
    opts?: ApiRequestOptions
  ): Promise<OtpChallengeStartData> {
    const res = await apiRequest<OtpChallengeStartData>('/api/v1/auth/login/start', {
      ...opts,
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async verifyLogin(
    payload: OtpVerifyInput,
    opts?: ApiRequestOptions
  ): Promise<AuthSuccessData> {
    const res = await apiRequest<AuthSuccessData>('/api/v1/auth/login/verify', {
      ...opts,
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async startRecover(
    payload: RecoverStartInput,
    opts?: ApiRequestOptions
  ): Promise<OtpChallengeStartData> {
    const res = await apiRequest<OtpChallengeStartData>('/api/v1/auth/recover/start', {
      ...opts,
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async verifyRecover(
    payload: OtpVerifyInput,
    opts?: ApiRequestOptions
  ): Promise<AuthSuccessData> {
    const res = await apiRequest<AuthSuccessData>('/api/v1/auth/recover/verify', {
      ...opts,
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async resendOtp(
    payload: OtpResendInput,
    opts?: ApiRequestOptions
  ): Promise<OtpChallengeStartData> {
    const res = await apiRequest<OtpChallengeStartData>('/api/v1/auth/otp/resend', {
      ...opts,
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async logout(opts?: ApiRequestOptions): Promise<void> {
    await apiRequest<{ loggedOut: boolean }>('/api/v1/auth/logout', {
      ...opts,
      method: 'POST',
      body: {},
    });
  },

  async getMyProfile(opts?: ApiRequestOptions): Promise<PublicCustomerProfile> {
    const res = await apiRequest<{ customer: PublicCustomerProfile }>(
      '/api/v1/customers/me',
      opts
    );
    return res.data.customer;
  },

  async startEmailOtp(
    email: string,
    opts?: ApiRequestOptions
  ): Promise<{ sent: boolean; cooldownSeconds: number }> {
    const res = await apiRequest<{ sent: boolean; cooldownSeconds: number }>(
      '/api/v1/auth/email/start',
      {
        ...opts,
        method: 'POST',
        body: { email },
      }
    );
    return res.data;
  },

  async verifyEmailOtp(
    email: string,
    code: string,
    opts?: ApiRequestOptions
  ): Promise<{ customer: PublicCustomerProfile; mobileVerified: boolean }> {
    const res = await apiRequest<{ customer: PublicCustomerProfile; mobileVerified: boolean }>(
      '/api/v1/auth/email/verify',
      {
        ...opts,
        method: 'POST',
        body: { email, code },
      }
    );
    return res.data;
  },

  async getGoogleAuthUrl(opts?: ApiRequestOptions): Promise<{ url: string }> {
    const res = await apiRequest<{ url: string }>('/api/v1/auth/google/url', opts);
    return res.data;
  },

  async refreshSession(opts?: ApiRequestOptions): Promise<{
    authenticated: boolean;
    customer: PublicCustomerProfile;
    authProvider: 'development' | 'supabase';
    refreshed: boolean;
  }> {
    const res = await apiRequest<{
      authenticated: boolean;
      customer: PublicCustomerProfile;
      authProvider: 'development' | 'supabase';
      refreshed: boolean;
    }>('/api/v1/auth/refresh', {
      ...opts,
      method: 'POST',
      body: {},
    });
    return res.data;
  },
};
