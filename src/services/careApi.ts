import type {
  CustomerPrescription,
  CustomerReminder,
  RepairRequest,
} from '../../shared/contracts/care';
import { apiRequest } from './apiClient';

export const careApi = {
  listReminders(): Promise<{ reminders: CustomerReminder[] }> {
    return apiRequest<{ reminders: CustomerReminder[] }>('/api/v1/customers/me/reminders').then(
      (r) => r.data
    );
  },

  createReminder(input: {
    title: string;
    category?: CustomerReminder['category'];
    dueDateIst?: string;
  }): Promise<{ reminder: CustomerReminder }> {
    return apiRequest<{ reminder: CustomerReminder }>('/api/v1/customers/me/reminders', {
      method: 'POST',
      body: input,
    }).then((r) => r.data);
  },

  updateReminder(
    id: string,
    patch: { enabled?: boolean; dueDateIst?: string; title?: string }
  ): Promise<{ reminder: CustomerReminder }> {
    return apiRequest<{ reminder: CustomerReminder }>(
      `/api/v1/customers/me/reminders/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: patch }
    ).then((r) => r.data);
  },

  staffListReminders(): Promise<{ reminders: CustomerReminder[] }> {
    return apiRequest<{ reminders: CustomerReminder[] }>('/api/v1/staff/reminders').then(
      (r) => r.data
    );
  },

  staffUpdateReminder(
    id: string,
    patch: { enabled?: boolean; dueDateIst?: string; title?: string }
  ): Promise<{ reminder: CustomerReminder }> {
    return apiRequest<{ reminder: CustomerReminder }>(
      `/api/v1/staff/reminders/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: patch }
    ).then((r) => r.data);
  },

  staffListPrescriptions(storeId?: string): Promise<{ prescriptions: CustomerPrescription[] }> {
    return apiRequest<{ prescriptions: CustomerPrescription[] }>('/api/v1/staff/prescriptions' + (storeId ? '?storeId=' + encodeURIComponent(storeId) : '')).then(
      (r) => r.data
    );
  },

  staffReviewPrescription(
    id: string,
    patch: { status?: CustomerPrescription['status']; reviewNote?: string }
  ): Promise<{ prescription: CustomerPrescription }> {
    return apiRequest<{ prescription: CustomerPrescription }>(
      `/api/v1/staff/prescriptions/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: patch }
    ).then((r) => r.data);
  },

  listPrescriptions(): Promise<{ prescriptions: CustomerPrescription[] }> {
    return apiRequest<{ prescriptions: CustomerPrescription[] }>(
      '/api/v1/customers/me/prescriptions'
    ).then((r) => r.data);
  },

  createPrescription(
    input: Partial<CustomerPrescription>
  ): Promise<{ prescription: CustomerPrescription }> {
    return apiRequest<{ prescription: CustomerPrescription }>(
      '/api/v1/customers/me/prescriptions',
      { method: 'POST', body: input }
    ).then((r) => r.data);
  },

  listRepairs(): Promise<{ repairs: RepairRequest[] }> {
    return apiRequest<{ repairs: RepairRequest[] }>('/api/v1/customers/me/repairs').then(
      (r) => r.data
    );
  },

  createRepair(input: {
    storeId: 'kengeri' | 'mallathalli';
    issueDescription: string;
  }): Promise<{ repair: RepairRequest }> {
    return apiRequest<{ repair: RepairRequest }>('/api/v1/customers/me/repairs', {
      method: 'POST',
      body: input,
    }).then((r) => r.data);
  },

  staffListRepairs(storeId?: 'kengeri' | 'mallathalli'): Promise<{ repairs: RepairRequest[] }> {
    const qs = storeId ? `?storeId=${encodeURIComponent(storeId)}` : '';
    return apiRequest<{ repairs: RepairRequest[] }>(`/api/v1/staff/repairs${qs}`).then(
      (r) => r.data
    );
  },

  staffUpdateRepair(
    id: string,
    input: { status: RepairRequest['status']; estimatePaise?: number }
  ): Promise<{ repair: RepairRequest }> {
    return apiRequest<{ repair: RepairRequest }>(
      `/api/v1/staff/repairs/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: input,
      }
    ).then((r) => r.data);
  },
};
