import type {
  ContactLensBatch,
  ContactLensBrand,
  ContactLensCategory,
  ContactLensInventory,
  ContactLensInventoryMovement,
  ContactLensProduct,
  ContactLensProductStatus,
  ContactLensType,
  ReplacementSchedule,
} from '../../shared/contracts/contactLenses';
import { apiRequest } from './apiClient';

export const contactLensApi = {
  listCategories(): Promise<{ categories: ContactLensCategory[] }> {
    return apiRequest<{ categories: ContactLensCategory[] }>('/api/v1/contact-lenses/categories').then(
      (r) => r.data
    );
  },

  listBrands(): Promise<{ brands: ContactLensBrand[] }> {
    return apiRequest<{ brands: ContactLensBrand[] }>('/api/v1/contact-lenses/brands').then(
      (r) => r.data
    );
  },

  listProducts(params?: {
    q?: string;
    category?: string;
    schedule?: ReplacementSchedule;
    lensType?: ContactLensType;
    sort?: 'featured' | 'price-asc' | 'price-desc' | 'name';
  }): Promise<{ items: ContactLensProduct[] }> {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.category) qs.set('category', params.category);
    if (params?.schedule) qs.set('schedule', params.schedule);
    if (params?.lensType) qs.set('lensType', params.lensType);
    if (params?.sort) qs.set('sort', params.sort);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{ items: ContactLensProduct[] }>(`/api/v1/contact-lenses/products${suffix}`).then(
      (r) => r.data
    );
  },

  getProductBySlug(slug: string): Promise<{ product: ContactLensProduct }> {
    return apiRequest<{ product: ContactLensProduct }>(
      `/api/v1/contact-lenses/products/${encodeURIComponent(slug)}`
    ).then((r) => r.data);
  },

  listStaffProducts(): Promise<{ items: ContactLensProduct[] }> {
    return apiRequest<{ items: ContactLensProduct[] }>('/api/v1/staff/contact-lenses/products').then(
      (r) => r.data
    );
  },

  createStaffProduct(input: {
    name: string;
    slug: string;
    categoryId: string;
    brandId?: string;
    description: string;
    productType: ContactLensType;
    replacementSchedule: ReplacementSchedule;
    packSize: string;
    sellingPricePaise: number;
    mrpPaise?: number;
    featured?: boolean;
    status?: ContactLensProductStatus;
    initialStock?: number;
    lowStockThreshold?: number;
    images?: Array<{ id?: string; url: string; altText: string; isPrimary: boolean }>;
  }): Promise<{ product: ContactLensProduct }> {
    return apiRequest<{ product: ContactLensProduct }>('/api/v1/staff/contact-lenses/products', {
      method: 'POST',
      body: input,
    }).then((r) => r.data);
  },

  updateStaffProduct(
    productId: string,
    patch: {
      name?: string;
      description?: string;
      categoryId?: string;
      categoryIds?: string[];
      brandId?: string | null;
      productType?: ContactLensType;
      replacementSchedule?: ReplacementSchedule;
      packSize?: string;
      sellingPricePaise?: number;
      mrpPaise?: number | null;
      status?: ContactLensProductStatus;
      featured?: boolean;
      lowStockThreshold?: number;
      images?: Array<{ id?: string; url: string; altText: string; isPrimary: boolean }>;
    }
  ): Promise<{ product: ContactLensProduct }> {
    return apiRequest<{ product: ContactLensProduct }>(
      `/api/v1/staff/contact-lenses/products/${encodeURIComponent(productId)}`,
      { method: 'PATCH', body: patch }
    ).then((r) => r.data);
  },

  uploadImage(dataUrl: string, filename?: string): Promise<{ image: { url: string; filename: string; mimeType: string; sizeBytes: number; width: number; height: number } }> {
    return apiRequest<{ image: { url: string; filename: string; mimeType: string; sizeBytes: number; width: number; height: number } }>(
      '/api/v1/staff/contact-lenses/images/upload',
      { method: 'POST', body: { dataUrl, filename } }
    ).then((r) => r.data);
  },

  addStaffVariant(
    productId: string,
    input: {
      sku: string;
      label: string;
      packSize: string;
      lensColour?: string;
      spherePower?: string;
      cylinderPower?: string;
      axis?: string;
      addPower?: string;
      baseCurve?: string;
      diameter?: string;
      sellingPricePaise: number;
      mrpPaise?: number;
      initialStock?: number;
      lowStockThreshold?: number;
      active?: boolean;
    }
  ) {
    return apiRequest<{ variant: unknown }>(
      `/api/v1/staff/contact-lenses/products/${encodeURIComponent(productId)}/variants`,
      { method: 'POST', body: input }
    ).then((r) => r.data);
  },

  updateStaffVariant(
    variantId: string,
    patch: {
      label?: string;
      packSize?: string;
      sellingPricePaise?: number;
      lowStockThreshold?: number;
      active?: boolean;
    }
  ) {
    return apiRequest<{ variant: unknown }>(
      `/api/v1/staff/contact-lenses/variants/${encodeURIComponent(variantId)}`,
      { method: 'PATCH', body: patch }
    ).then((r) => r.data);
  },

  adjustInventory(
    sku: string,
    input: {
      mode: 'add' | 'reduce' | 'correct' | 'set_availability';
      quantity?: number;
      manualUnavailable?: boolean;
      lowStockThreshold?: number;
      note?: string;
      idempotencyKey?: string;
    }
  ): Promise<{ inventory: ContactLensInventory }> {
    return apiRequest<{ inventory: ContactLensInventory }>(
      `/api/v1/staff/contact-lenses/inventory/${encodeURIComponent(sku)}`,
      { method: 'PATCH', body: input }
    ).then((r) => r.data);
  },

  listBatches(sku?: string): Promise<{ batches: ContactLensBatch[] }> {
    const suffix = sku ? `?sku=${encodeURIComponent(sku)}` : '';
    return apiRequest<{ batches: ContactLensBatch[] }>(`/api/v1/staff/contact-lenses/batches${suffix}`).then(
      (r) => r.data
    );
  },

  listMovements(sku?: string): Promise<{ movements: ContactLensInventoryMovement[] }> {
    const suffix = sku ? `?sku=${encodeURIComponent(sku)}` : '';
    return apiRequest<{ movements: ContactLensInventoryMovement[] }>(
      `/api/v1/staff/contact-lenses/movements${suffix}`
    ).then((r) => r.data);
  },
};
