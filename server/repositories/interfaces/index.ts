import type {
  CreateEnquiryInput,
  EnquirySubmissionResult,
  PaginationMeta,
  PublicAppointmentService,
  PublicCollection,
  PublicProduct,
  PublicStore,
  StoreAvailabilityResult,
} from '../../../shared/contracts/api.js';

import type { CatalogManagementRepository } from './CatalogManagementRepository.js';
import type { CustomerAccountRepository } from './CustomerAccountRepository.js';
import type { CustomerRepository } from './CustomerRepository.js';
import type { FrameRequestRepository } from './FrameRequestRepository.js';
import type { SessionRepository } from './SessionRepository.js';
import type { StaffRepository } from './StaffRepository.js';
import type { VoucherRepository } from './VoucherRepository.js';

export interface ProductQueryOptions {
  q?: string;
  collection?: string;
  category?: string;
  shape?: string;
  material?: string;
  color?: string;
  sort?: 'featured' | 'name' | 'weight-asc' | 'weight-desc';
  page: number;
  limit: number;
}

export interface PaginatedProductsResult {
  items: PublicProduct[];
  pagination: PaginationMeta;
}

export interface StoreRepository {
  listStores(): Promise<PublicStore[]>;
  findStoreBySlug(slug: string): Promise<PublicStore | null>;
}

export interface ProductRepository {
  queryProducts(options: ProductQueryOptions): Promise<PaginatedProductsResult>;
  findProductBySlug(slug: string): Promise<PublicProduct | null>;
  findRelatedProducts(slug: string, limit?: number): Promise<PublicProduct[] | null>;
  listCollections(): Promise<PublicCollection[]>;
}

export interface AppointmentRepository {
  listServices(): Promise<PublicAppointmentService[]>;
  findServiceById(serviceId: string): Promise<PublicAppointmentService | null>;
  getSyntheticAvailability(
    store: PublicStore,
    dateIst: string,
    serviceId: string | null
  ): Promise<StoreAvailabilityResult>;
}

export interface EnquiryRepository {
  createEnquiry(input: CreateEnquiryInput): Promise<EnquirySubmissionResult>;
  listEnquiriesCount(): Promise<number>;
}

export interface RepositoryRegistry {
  stores: StoreRepository;
  products: ProductRepository;
  catalogManagement: CatalogManagementRepository;
  appointments: AppointmentRepository;
  enquiries: EnquiryRepository;
  customers: CustomerRepository;
  customerAccount: CustomerAccountRepository;
  sessions: SessionRepository;
  staff: StaffRepository;
  vouchers: VoucherRepository;
  frameRequests: FrameRequestRepository;
}
