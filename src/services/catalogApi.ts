import type {
  ContactLensInventoryRecord,
  ContactLensProduct,
  CreateContactLensInput,
  CreateSpectacleProductInput,
  StaffSpectacleProduct,
  StockAdjustmentInput,
  StockMovementRecord,
  UpdateSpectacleAvailabilityInput,
} from '../../shared/contracts/catalogManagement';
import { apiRequest } from './apiClient';

export const catalogApi = {
  async listSpectacles(includeArchived = false): Promise<{ products: StaffSpectacleProduct[]; supportsProductEditing: boolean }> {
    const res = await apiRequest<{ products: StaffSpectacleProduct[]; supportsProductEditing: boolean }>(
      `/api/v1/staff/products?includeArchived=${includeArchived ? 'true' : 'false'}`
    );
    return res.data;
  },

  async createSpectacle(input: CreateSpectacleProductInput): Promise<{ product: StaffSpectacleProduct }> {
    const res = await apiRequest<{ product: StaffSpectacleProduct }>('/api/v1/staff/products', {
      method: 'POST',
      body: input,
    });
    return res.data;
  },

  async setSpectacleStatus(
    id: string,
    patch: { isActive?: boolean; isArchived?: boolean }
  ): Promise<{ product: StaffSpectacleProduct }> {
    const res = await apiRequest<{ product: StaffSpectacleProduct }>(
      `/api/v1/staff/products/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: patch }
    );
    return res.data;
  },

  async setSpectacleAvailability(
    id: string,
    input: UpdateSpectacleAvailabilityInput
  ): Promise<{ product: StaffSpectacleProduct }> {
    const res = await apiRequest<{ product: StaffSpectacleProduct }>(
      `/api/v1/staff/products/${encodeURIComponent(id)}/availability`,
      { method: 'PATCH', body: input }
    );
    return res.data;
  },

  async listContactLenses(): Promise<{ contactLenses: ContactLensProduct[] }> {
    const res = await apiRequest<{ contactLenses: ContactLensProduct[] }>(
      '/api/v1/staff/contact-lenses'
    );
    return res.data;
  },

  async createContactLens(
    input: CreateContactLensInput
  ): Promise<{ contactLens: ContactLensProduct }> {
    const res = await apiRequest<{ contactLens: ContactLensProduct }>(
      '/api/v1/staff/contact-lenses',
      { method: 'POST', body: input }
    );
    return res.data;
  },

  async listInventory(storeId?: string): Promise<{ inventory: ContactLensInventoryRecord[] }> {
    const qs = storeId && storeId !== 'all' ? `?storeId=${encodeURIComponent(storeId)}` : '';
    const res = await apiRequest<{ inventory: ContactLensInventoryRecord[] }>(
      `/api/v1/staff/inventory${qs}`
    );
    return res.data;
  },

  async adjustInventory(
    input: StockAdjustmentInput
  ): Promise<{ record: ContactLensInventoryRecord; movement: StockMovementRecord }> {
    const res = await apiRequest<{
      record: ContactLensInventoryRecord;
      movement: StockMovementRecord;
    }>('/api/v1/staff/inventory/adjustments', {
      method: 'POST',
      body: input,
    });
    return res.data;
  },

  async listMovements(): Promise<{ movements: StockMovementRecord[] }> {
    const res = await apiRequest<{ movements: StockMovementRecord[] }>(
      '/api/v1/staff/inventory/movements'
    );
    return res.data;
  },
};
