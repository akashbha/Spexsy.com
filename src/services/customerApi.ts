import type { PublicCustomerProfile } from '../../shared/contracts/auth';
import type {
  CreateAddressInput,
  CustomerAddress,
  CustomerDashboardSummary,
  CustomerDeletionRequest,
  CustomerPreferences,
  UpdateAddressInput,
  UpdateCustomerProfileInput,
  UpdatePreferencesInput,
} from '../../shared/contracts/customer';
import { apiRequest } from './apiClient';

export const customerApi = {
  async getProfile(): Promise<{ customer: PublicCustomerProfile }> {
    const res = await apiRequest<{ customer: PublicCustomerProfile }>('/api/v1/customers/me');
    return res.data;
  },

  async updateProfile(input: UpdateCustomerProfileInput): Promise<{ customer: PublicCustomerProfile }> {
    const res = await apiRequest<{ customer: PublicCustomerProfile }>('/api/v1/customers/me', {
      method: 'PATCH',
      body: input,
    });
    return res.data;
  },

  async listAddresses(): Promise<{ addresses: CustomerAddress[] }> {
    const res = await apiRequest<{ addresses: CustomerAddress[] }>('/api/v1/customers/me/addresses');
    return res.data;
  },

  async createAddress(input: CreateAddressInput): Promise<{ address: CustomerAddress }> {
    const res = await apiRequest<{ address: CustomerAddress }>('/api/v1/customers/me/addresses', {
      method: 'POST',
      body: input,
    });
    return res.data;
  },

  async updateAddress(
    addressId: string,
    input: UpdateAddressInput
  ): Promise<{ address: CustomerAddress }> {
    const res = await apiRequest<{ address: CustomerAddress }>(
      `/api/v1/customers/me/addresses/${encodeURIComponent(addressId)}`,
      { method: 'PATCH', body: input }
    );
    return res.data;
  },

  async deleteAddress(addressId: string): Promise<{ deleted: boolean; addressId: string }> {
    const res = await apiRequest<{ deleted: boolean; addressId: string }>(
      `/api/v1/customers/me/addresses/${encodeURIComponent(addressId)}`,
      { method: 'DELETE', body: {} }
    );
    return res.data;
  },

  async setDefaultAddress(addressId: string): Promise<{ address: CustomerAddress }> {
    const res = await apiRequest<{ address: CustomerAddress }>(
      `/api/v1/customers/me/addresses/${encodeURIComponent(addressId)}/default`,
      { method: 'PATCH', body: {} }
    );
    return res.data;
  },

  async setPreferredStore(preferredStoreId: string): Promise<{
    preferredStoreId: string;
    customer: PublicCustomerProfile;
  }> {
    const res = await apiRequest<{
      preferredStoreId: string;
      customer: PublicCustomerProfile;
    }>('/api/v1/customers/me/preferred-store', {
      method: 'PUT',
      body: { preferredStoreId },
    });
    return res.data;
  },

  async getWishlist(): Promise<{ productIds: string[] }> {
    const res = await apiRequest<{ productIds: string[] }>('/api/v1/customers/me/wishlist');
    return res.data;
  },

  async addWishlistItem(productId: string): Promise<{ productIds: string[] }> {
    const res = await apiRequest<{ productIds: string[] }>('/api/v1/customers/me/wishlist', {
      method: 'POST',
      body: { productId },
    });
    return res.data;
  },

  async removeWishlistItem(productId: string): Promise<{ productIds: string[] }> {
    const res = await apiRequest<{ productIds: string[] }>(
      `/api/v1/customers/me/wishlist/${encodeURIComponent(productId)}`,
      { method: 'DELETE', body: {} }
    );
    return res.data;
  },

  async getPreferences(): Promise<{ preferences: CustomerPreferences }> {
    const res = await apiRequest<{ preferences: CustomerPreferences }>(
      '/api/v1/customers/me/preferences'
    );
    return res.data;
  },

  async updatePreferences(
    input: UpdatePreferencesInput
  ): Promise<{ preferences: CustomerPreferences }> {
    const res = await apiRequest<{ preferences: CustomerPreferences }>(
      '/api/v1/customers/me/preferences',
      { method: 'PATCH', body: input }
    );
    return res.data;
  },

  async getDashboard(): Promise<CustomerDashboardSummary> {
    const res = await apiRequest<CustomerDashboardSummary>('/api/v1/customers/me/dashboard');
    return res.data;
  },

  async getDeletionRequest(): Promise<{ deletionRequest: CustomerDeletionRequest | null }> {
    const res = await apiRequest<{ deletionRequest: CustomerDeletionRequest | null }>(
      '/api/v1/customers/me/deletion-requests'
    );
    return res.data;
  },

  async createDeletionRequest(
    reason?: string
  ): Promise<{ deletionRequest: CustomerDeletionRequest }> {
    const res = await apiRequest<{ deletionRequest: CustomerDeletionRequest }>(
      '/api/v1/customers/me/deletion-requests',
      { method: 'POST', body: { confirm: true, reason } }
    );
    return res.data;
  },
};
