import type {
  AppointmentStatus,
  AppointmentSummary,
  CreateAppointmentInput,
  CustomerRescheduleInput,
  PublicAppointment,
  SlotConfig,
  StaffAppointment,
  StaffProposeRescheduleInput,
} from '../../shared/contracts/appointments';
import type { PublicAppointmentService, StoreAvailabilityResult } from '../../shared/contracts/api';
import { apiRequest } from './apiClient';

const apiClient = {
  get: <T>(path: string) => apiRequest<T>(path, { method: 'GET' }).then((r) => r.data),
  post: <T>(path: string, body: unknown) =>
    apiRequest<T>(path, { method: 'POST', body }).then((r) => r.data),
  patch: <T>(path: string, body: unknown) =>
    apiRequest<T>(path, { method: 'PATCH', body }).then((r) => r.data),
};

export const appointmentApi = {
  listServices(): Promise<{ services: PublicAppointmentService[] }> {
    return apiClient.get('/api/v1/appointment-services');
  },

  getStoreAvailability(
    storeSlug: string,
    dateIst: string,
    serviceId?: string
  ): Promise<StoreAvailabilityResult> {
    const params = new URLSearchParams({ date: dateIst });
    if (serviceId) params.set('serviceId', serviceId);
    return apiClient.get(`/api/v1/stores/${encodeURIComponent(storeSlug)}/availability?${params.toString()}`);
  },

  listMyAppointments(): Promise<{ items: PublicAppointment[] }> {
    return apiClient.get('/api/v1/customers/me/appointments');
  },

  createAppointment(input: CreateAppointmentInput): Promise<{ appointment: PublicAppointment }> {
    return apiClient.post('/api/v1/customers/me/appointments', input);
  },

  rescheduleMyAppointment(
    appointmentId: string,
    input: CustomerRescheduleInput
  ): Promise<{ appointment: PublicAppointment }> {
    return apiClient.post(`/api/v1/customers/me/appointments/${encodeURIComponent(appointmentId)}/reschedule`, input);
  },

  acceptProposedReschedule(appointmentId: string): Promise<{ appointment: PublicAppointment }> {
    return apiClient.post(`/api/v1/customers/me/appointments/${encodeURIComponent(appointmentId)}/accept-reschedule`, {});
  },

  cancelMyAppointment(
    appointmentId: string,
    reason?: string
  ): Promise<{ appointment: PublicAppointment }> {
    return apiClient.post(`/api/v1/customers/me/appointments/${encodeURIComponent(appointmentId)}/cancel`, {
      reason,
    });
  },

  listStaffAppointments(params?: {
    storeId?: string;
    status?: AppointmentStatus;
    dateIst?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    items: StaffAppointment[];
    summary: AppointmentSummary;
    pagination?: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const qs = new URLSearchParams();
    if (params?.storeId) qs.set('storeId', params.storeId);
    if (params?.status) qs.set('status', params.status);
    if (params?.dateIst) qs.set('dateIst', params.dateIst);
    if (params?.search) qs.set('search', params.search);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiClient.get(`/api/v1/staff/appointments${suffix}`);
  },

  approveAppointment(
    appointmentId: string,
    staffNotes?: string
  ): Promise<{ appointment: StaffAppointment }> {
    return apiClient.post(`/api/v1/staff/appointments/${encodeURIComponent(appointmentId)}/approve`, {
      staffNotes,
    });
  },

  declineAppointment(
    appointmentId: string,
    declineReason: string,
    staffNotes?: string
  ): Promise<{ appointment: StaffAppointment }> {
    return apiClient.post(`/api/v1/staff/appointments/${encodeURIComponent(appointmentId)}/decline`, {
      declineReason,
      staffNotes,
    });
  },

  proposeReschedule(
    appointmentId: string,
    input: StaffProposeRescheduleInput
  ): Promise<{ appointment: StaffAppointment }> {
    return apiClient.post(
      `/api/v1/staff/appointments/${encodeURIComponent(appointmentId)}/propose-reschedule`,
      input
    );
  },

  checkInAppointment(
    appointmentId: string,
    staffNotes?: string
  ): Promise<{ appointment: StaffAppointment }> {
    return apiClient.post(`/api/v1/staff/appointments/${encodeURIComponent(appointmentId)}/check-in`, {
      staffNotes,
    });
  },

  completeAppointment(
    appointmentId: string,
    staffNotes?: string
  ): Promise<{ appointment: StaffAppointment }> {
    return apiClient.post(`/api/v1/staff/appointments/${encodeURIComponent(appointmentId)}/complete`, {
      staffNotes,
    });
  },

  noShowAppointment(
    appointmentId: string,
    staffNotes?: string
  ): Promise<{ appointment: StaffAppointment }> {
    return apiClient.post(`/api/v1/staff/appointments/${encodeURIComponent(appointmentId)}/no-show`, {
      staffNotes,
    });
  },

  cancelStaffAppointment(
    appointmentId: string,
    cancelReason?: string
  ): Promise<{ appointment: StaffAppointment }> {
    return apiClient.post(`/api/v1/staff/appointments/${encodeURIComponent(appointmentId)}/cancel`, {
      cancelReason,
    });
  },

  getSlotConfig(storeId: string): Promise<{ slotConfig: SlotConfig }> {
    return apiClient.get(`/api/v1/staff/appointments/slots?storeId=${encodeURIComponent(storeId)}`);
  },

  updateSlotConfig(patch: {
    storeId: string;
    defaultCapacity?: number;
    slotIntervalMins?: number;
    openTime?: string;
    closeTime?: string;
    slotCapacityOverrides?: Record<string, number>;
    blockSlot?: { dateIst: string; timeSlot: string; reason?: string };
    unblockSlotId?: string;
    addHoliday?: { dateIst: string; reason: string };
    removeHolidayId?: string;
    addClosure?: { startDateIst: string; endDateIst: string; reason: string };
    removeClosureId?: string;
    operatingHours?: Array<{
      dayOfWeek: number;
      opensAt?: string;
      closesAt?: string;
      isClosed: boolean;
    }>;
    confirmActiveConflicts?: boolean;
  }): Promise<{ slotConfig: SlotConfig }> {
    return apiClient.patch('/api/v1/staff/appointments/slots', patch);
  },
};
