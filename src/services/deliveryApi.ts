import type {
  DeliveryEligibilityResult,
  SpecialDeliveryRequest,
  SpecialDeliveryStatus,
  StoreDeliveryConfig,
} from '../../shared/contracts/delivery';
import { apiRequest } from './apiClient';

export const deliveryApi = {
  listPublicStores(): Promise<{ stores: StoreDeliveryConfig[] }> {
    return apiRequest<{ stores: StoreDeliveryConfig[] }>('/api/v1/delivery/stores').then((r) => r.data);
  },

  checkEligibility(latitude: number, longitude: number, subtotalPaise?: number): Promise<{ eligibility: DeliveryEligibilityResult }> {
    return apiRequest<{ eligibility: DeliveryEligibilityResult }>('/api/v1/customers/me/delivery/eligibility', {
      method: 'POST',
      body: { latitude, longitude, subtotalPaise },
    }).then((r) => r.data);
  },

  listMySpecialRequests() {
    return apiRequest<{ requests: SpecialDeliveryRequest[] }>('/api/v1/customers/me/delivery/special-requests').then(r => r.data);
  },

  createSpecialRequest(input: {
    deliveryAddress: string;
    latitude?: number;
    longitude?: number;
    preferredStoreId: 'kengeri' | 'mallathalli';
    notes?: string;
  }): Promise<{ request: SpecialDeliveryRequest }> {
    return apiRequest<{ request: SpecialDeliveryRequest }>('/api/v1/customers/me/delivery/special-requests', {
      method: 'POST',
      body: input,
    }).then((r) => r.data);
  },

  listStaffConfigs(): Promise<{ stores: StoreDeliveryConfig[] }> {
    return apiRequest<{ stores: StoreDeliveryConfig[] }>('/api/v1/staff/delivery/config').then((r) => r.data);
  },

  updateStaffConfig(
    storeId: 'kengeri' | 'mallathalli',
    patch: Partial<
      Pick<
        StoreDeliveryConfig,
        'deliveryEnabled' | 'radiusKm' | 'deliveryChargePaise' | 'minOrderPaise' | 'pickupEnabled' | 'specialDeliveryEnabled'
      >
    >
  ): Promise<{ store: StoreDeliveryConfig }> {
    return apiRequest<{ store: StoreDeliveryConfig }>(`/api/v1/staff/delivery/config/${storeId}`, {
      method: 'PATCH',
      body: patch,
    }).then((r) => r.data);
  },

  listStaffSpecialRequests(): Promise<{ requests: SpecialDeliveryRequest[] }> {
    return apiRequest<{ requests: SpecialDeliveryRequest[] }>('/api/v1/staff/delivery/special-requests').then(
      (r) => r.data
    );
  },

  updateStaffSpecialRequest(
    id: string,
    patch: {
      status: SpecialDeliveryStatus;
      assignedStoreId?: 'kengeri' | 'mallathalli';
      customDeliveryChargePaise?: number;
    }
  ): Promise<{ request: SpecialDeliveryRequest }> {
    return apiRequest<{ request: SpecialDeliveryRequest }>(
      `/api/v1/staff/delivery/special-requests/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: patch }
    ).then((r) => r.data);
  },
};
