import type {
  CreateFrameRequestInput,
  FrameRequestStatus,
  FrameRequestSummary,
  PublicFrameRequest,
  StaffFrameRequest,
} from '../../shared/contracts/frameRequests';
import { apiRequest } from './apiClient';

export const frameRequestApi = {
  async createRequest(input: CreateFrameRequestInput): Promise<{
    request: PublicFrameRequest;
    alreadyExisted: boolean;
  }> {
    const res = await apiRequest<{
      request: PublicFrameRequest;
      alreadyExisted: boolean;
    }>('/api/v1/customers/me/frame-requests', {
      method: 'POST',
      body: input,
    });
    return res.data;
  },

  async listMyRequests(): Promise<{ requests: PublicFrameRequest[] }> {
    const res = await apiRequest<{ requests: PublicFrameRequest[] }>(
      '/api/v1/customers/me/frame-requests'
    );
    return res.data;
  },

  async cancelMyRequest(id: string): Promise<{ request: PublicFrameRequest }> {
    const res = await apiRequest<{ request: PublicFrameRequest }>(
      `/api/v1/customers/me/frame-requests/${encodeURIComponent(id)}/cancel`,
      { method: 'PATCH', body: {} }
    );
    return res.data;
  },

  async staffListRequests(filters?: {
    storeId?: string;
    status?: FrameRequestStatus;
    q?: string;
  }): Promise<{ requests: StaffFrameRequest[] }> {
    const params = new URLSearchParams();
    if (filters?.storeId && filters.storeId !== 'all') params.set('storeId', filters.storeId);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.q) params.set('q', filters.q);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest<{ requests: StaffFrameRequest[] }>(
      `/api/v1/staff/frame-requests${qs}`
    );
    return res.data;
  },

  async staffUpdateStatus(
    id: string,
    status: FrameRequestStatus,
    customerMessage?: string
  ): Promise<{ request: StaffFrameRequest }> {
    const res = await apiRequest<{ request: StaffFrameRequest }>(
      `/api/v1/staff/frame-requests/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: { status, customerMessage } }
    );
    return res.data;
  },

  async staffGetSummary(): Promise<{ summary: FrameRequestSummary }> {
    const res = await apiRequest<{ summary: FrameRequestSummary }>(
      '/api/v1/staff/frame-requests/summary'
    );
    return res.data;
  },
};
