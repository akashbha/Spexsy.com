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
import type {
  AppointmentStatus,
  AppointmentSummary,
  CreateAppointmentInput,
  CustomerRescheduleInput,
  PublicAppointment,
  SlotConfig,
  StaffAppointment,
  StaffProposeRescheduleInput,
} from '../../../shared/contracts/appointments.js';

import type { CatalogManagementRepository } from './CatalogManagementRepository.js';
import type { ContactLensRepository } from './ContactLensRepository.js';
import type { CartRepository } from './CartRepository.js';
import type { DeliveryRepository } from './DeliveryRepository.js';
import type { OrderRepository } from './OrderRepository.js';
import type { LoyaltyRepository } from './LoyaltyRepository.js';
import type { CareRepository } from './CareRepository.js';
import type { CustomerAccountRepository } from './CustomerAccountRepository.js';
import type { CustomerRepository } from './CustomerRepository.js';
import type { EngagementRepository } from './EngagementRepository.js';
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
  createAppointment(
    customer: { id: string; name: string; phone: string; email?: string },
    store: PublicStore,
    input: CreateAppointmentInput
  ): Promise<PublicAppointment>;
  listCustomerAppointments(customerId: string): Promise<PublicAppointment[]>;
  findCustomerAppointmentById(
    customerId: string,
    appointmentId: string
  ): Promise<PublicAppointment | null>;
  rescheduleCustomerAppointment(
    customerId: string,
    appointmentId: string,
    store: PublicStore,
    input: CustomerRescheduleInput
  ): Promise<PublicAppointment>;
  acceptProposedReschedule(
    customerId: string,
    appointmentId: string,
    store: PublicStore
  ): Promise<PublicAppointment>;
  cancelCustomerAppointment(
    customerId: string,
    appointmentId: string,
    reason?: string
  ): Promise<PublicAppointment>;
  listStaffAppointments(options: {
    allowedStoreIds: string[];
    storeId?: string;
    status?: AppointmentStatus;
    dateIst?: string;
    search?: string;
  }): Promise<{ items: StaffAppointment[]; summary: AppointmentSummary }>;
  findStaffAppointmentById(
    appointmentId: string,
    allowedStoreIds: string[]
  ): Promise<StaffAppointment | null>;
  transitionStaffAppointment(
    appointmentId: string,
    allowedStoreIds: string[],
    staffId: string,
    action: 'approve' | 'decline' | 'propose_reschedule' | 'check_in' | 'complete' | 'no_show' | 'cancel',
    payload?: {
      staffNotes?: string;
      declineReason?: string;
      cancelReason?: string;
      reschedule?: StaffProposeRescheduleInput;
    }
  ): Promise<StaffAppointment>;
  getSlotConfig(storeId: string): Promise<SlotConfig>;
  updateSlotConfig(
    storeId: string,
    staffId: string,
    patch: {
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
    }
  ): Promise<SlotConfig>;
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
  contactLenses: ContactLensRepository;
  cart: CartRepository;
  delivery: DeliveryRepository;
  orders: OrderRepository;
  loyalty: LoyaltyRepository;
  care: CareRepository;
  engagement: EngagementRepository;
}
