import type { FulfilmentMethod } from '../../shared/contracts/delivery';
import type {
  ContactLensOrder,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../../shared/contracts/orders';
import { apiRequest } from './apiClient';

export const orderApi = {
  placeOrder(input: {
    fulfilmentMethod: FulfilmentMethod;
    assignedStoreId: 'kengeri' | 'mallathalli';
    deliveryAddress?: string;
    deliveryAddressDetails?: {
      recipientName: string;
      deliveryPhone: string;
      houseFlat: string;
      streetLocality: string;
      landmark?: string;
      city: string;
      state: string;
      pincode: string;
      instructions?: string;
    };
    latitude?: number;
    longitude?: number;
    specialDeliveryRequestId?: string;
    paymentMethod: PaymentMethod;
    idempotencyKey?: string;
  }): Promise<{ order: ContactLensOrder; providerPayload: unknown }> {
    return apiRequest<{ order: ContactLensOrder; providerPayload: unknown }>(
      '/api/v1/customers/me/orders',
      { method: 'POST', body: input }
    ).then((r) => r.data);
  },

  listCustomerOrders(): Promise<{ orders: ContactLensOrder[] }> {
    return apiRequest<{ orders: ContactLensOrder[] }>('/api/v1/customers/me/orders').then(
      (r) => r.data
    );
  },

  cancelCustomerOrder(orderId: string): Promise<{ order: ContactLensOrder }> {
    return apiRequest<{ order: ContactLensOrder }>(
      `/api/v1/customers/me/orders/${encodeURIComponent(orderId)}/cancel`,
      { method: 'POST' }
    ).then((r) => r.data);
  },

  listStaffOrders(storeId?: 'kengeri' | 'mallathalli'): Promise<{ orders: ContactLensOrder[] }> {
    const qs = storeId ? `?storeId=${storeId}` : '';
    return apiRequest<{ orders: ContactLensOrder[] }>(`/api/v1/staff/orders${qs}`).then(
      (r) => r.data
    );
  },

  updateStaffOrderStatus(
    orderId: string,
    patch: { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus; note?: string }
  ): Promise<{ order: ContactLensOrder }> {
    return apiRequest<{ order: ContactLensOrder }>(
      `/api/v1/staff/orders/${encodeURIComponent(orderId)}/status`,
      { method: 'PATCH', body: patch }
    ).then((r) => r.data);
  },
};
