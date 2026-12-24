import type {
  CreateEnquiryInput,
  EnquirySubmissionResult,
  PaginationMeta,
  PublicAppointmentService,
  PublicCollection,
  PublicProduct,
  PublicStore,
  StoreAvailabilityResult,
} from '../../shared/contracts/api';
import { apiRequest, type ApiRequestOptions } from './apiClient';

export interface ProductFilterParams {
  q?: string;
  collection?: string;
  category?: string;
  shape?: string;
  material?: string;
  color?: string;
  sort?: 'featured' | 'name' | 'weight-asc' | 'weight-desc';
  page?: number;
  limit?: number;
}

function toQueryString(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const spexsyApi = {
  async fetchStores(opts?: ApiRequestOptions): Promise<PublicStore[]> {
    const res = await apiRequest<{ stores: PublicStore[] }>('/api/v1/stores', opts);
    return res.data.stores;
  },

  async fetchStoreBySlug(slug: string, opts?: ApiRequestOptions): Promise<PublicStore> {
    const res = await apiRequest<{ store: PublicStore }>(
      `/api/v1/stores/${encodeURIComponent(slug)}`,
      opts
    );
    return res.data.store;
  },

  async fetchStoreServices(
    slug: string,
    opts?: ApiRequestOptions
  ): Promise<{ store: PublicStore; services: PublicAppointmentService[] }> {
    const res = await apiRequest<{
      store: PublicStore;
      services: PublicAppointmentService[];
    }>(`/api/v1/stores/${encodeURIComponent(slug)}/services`, opts);
    return res.data;
  },

  async fetchProducts(
    filters: ProductFilterParams = {},
    opts?: ApiRequestOptions
  ): Promise<{ products: PublicProduct[]; pagination?: PaginationMeta }> {
    const qs = toQueryString({
      q: filters.q,
      collection: filters.collection,
      category: filters.category,
      shape: filters.shape,
      material: filters.material,
      color: filters.color,
      sort: filters.sort,
      page: filters.page,
      limit: filters.limit,
    });
    const res = await apiRequest<{ products: PublicProduct[] }>(
      `/api/v1/products${qs}`,
      opts
    );
    return { products: res.data.products, pagination: res.pagination };
  },

  async fetchProductBySlug(
    slug: string,
    opts?: ApiRequestOptions
  ): Promise<PublicProduct> {
    const res = await apiRequest<{ product: PublicProduct }>(
      `/api/v1/products/${encodeURIComponent(slug)}`,
      opts
    );
    return res.data.product;
  },

  async fetchRelatedProducts(
    slug: string,
    opts?: ApiRequestOptions
  ): Promise<PublicProduct[]> {
    const res = await apiRequest<{ products: PublicProduct[] }>(
      `/api/v1/products/${encodeURIComponent(slug)}/related`,
      opts
    );
    return res.data.products;
  },

  async fetchCollections(opts?: ApiRequestOptions): Promise<PublicCollection[]> {
    const res = await apiRequest<{ collections: PublicCollection[] }>(
      '/api/v1/collections',
      opts
    );
    return res.data.collections;
  },

  async fetchAppointmentServices(
    opts?: ApiRequestOptions
  ): Promise<PublicAppointmentService[]> {
    const res = await apiRequest<{ services: PublicAppointmentService[] }>(
      '/api/v1/appointment-services',
      opts
    );
    return res.data.services;
  },

  async fetchStoreAvailability(
    slug: string,
    params: { date?: string; serviceId?: string } = {},
    opts?: ApiRequestOptions
  ): Promise<StoreAvailabilityResult> {
    const qs = toQueryString(params);
    const res = await apiRequest<StoreAvailabilityResult>(
      `/api/v1/stores/${encodeURIComponent(slug)}/availability${qs}`,
      opts
    );
    return res.data;
  },

  async submitEnquiry(
    payload: CreateEnquiryInput,
    opts?: ApiRequestOptions
  ): Promise<EnquirySubmissionResult> {
    const res = await apiRequest<EnquirySubmissionResult>('/api/v1/enquiries', {
      ...opts,
      method: 'POST',
      body: payload,
    });
    return res.data;
  },
};
