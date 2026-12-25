import type {
  CreateStaffUserInput,
  PublicStaffProfile,
  StaffAuditEvent,
  StaffAuthSuccessData,
  StaffLoginChallengeData,
  StaffLoginStartInput,
  StaffLoginVerifyInput,
  StaffSessionData,
  UpdateStaffUserInput,
} from '../../shared/contracts/staffAuth';
import { apiRequest } from './apiClient';

export const staffAuthApi = {
  async getSession(signal?: AbortSignal): Promise<StaffSessionData> {
    const res = await apiRequest<StaffSessionData>('/api/v1/staff/auth/session', { signal });
    return res.data;
  },

  async startLogin(input: StaffLoginStartInput): Promise<StaffLoginChallengeData> {
    const res = await apiRequest<StaffLoginChallengeData>('/api/v1/staff/auth/login/start', {
      method: 'POST',
      body: input,
    });
    return res.data;
  },

  async verifyLogin(input: StaffLoginVerifyInput): Promise<StaffAuthSuccessData> {
    const res = await apiRequest<StaffAuthSuccessData>('/api/v1/staff/auth/login/verify', {
      method: 'POST',
      body: input,
    });
    return res.data;
  },

  async logout(): Promise<{ signedOut: boolean }> {
    const res = await apiRequest<{ signedOut: boolean }>('/api/v1/staff/auth/logout', {
      method: 'POST',
      body: {},
    });
    return res.data;
  },

  async listUsers(): Promise<{ users: PublicStaffProfile[] }> {
    const res = await apiRequest<{ users: PublicStaffProfile[] }>('/api/v1/staff/users');
    return res.data;
  },

  async createUser(input: CreateStaffUserInput): Promise<{ user: PublicStaffProfile }> {
    const res = await apiRequest<{ user: PublicStaffProfile }>('/api/v1/staff/users', {
      method: 'POST',
      body: input,
    });
    return res.data;
  },

  async updateUser(id: string, input: UpdateStaffUserInput): Promise<{ user: PublicStaffProfile }> {
    const res = await apiRequest<{ user: PublicStaffProfile }>(
      `/api/v1/staff/users/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: input }
    );
    return res.data;
  },

  async updateUserStatus(id: string, isActive: boolean): Promise<{ user: PublicStaffProfile }> {
    const res = await apiRequest<{ user: PublicStaffProfile }>(
      `/api/v1/staff/users/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: { isActive } }
    );
    return res.data;
  },

  async listAuditEvents(): Promise<{ events: StaffAuditEvent[] }> {
    const res = await apiRequest<{ events: StaffAuditEvent[] }>('/api/v1/staff/audit');
    return res.data;
  },

  async enrollMfa(accessToken: string): Promise<{
    factorId: string;
    qrCode: string;
    secret: string;
    uri: string;
  }> {
    const res = await apiRequest<{
      factorId: string;
      qrCode: string;
      secret: string;
      uri: string;
    }>('/api/v1/staff/mfa/enroll', {
      method: 'POST',
      body: { accessToken },
    });
    return res.data;
  },

  async verifyMfa(
    accessToken: string,
    factorId: string,
    code: string
  ): Promise<{ accessToken: string; refreshToken: string; aal: 'aal2' }> {
    const res = await apiRequest<{ accessToken: string; refreshToken: string; aal: 'aal2' }>(
      '/api/v1/staff/mfa/verify',
      {
        method: 'POST',
        body: { accessToken, factorId, code },
      }
    );
    return res.data;
  },
};
