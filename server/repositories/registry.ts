import type { ServerConfig } from '../config/env.js';
import { ConfigurationError } from '../errors/AppError.js';
import type { RepositoryRegistry } from './interfaces/index.js';
import { MemoryAppointmentRepository } from './memory/MemoryAppointmentRepository.js';
import { MemoryCatalogManagementRepository } from './memory/MemoryCatalogManagementRepository.js';
import { MemoryContactLensRepository } from './memory/MemoryContactLensRepository.js';
import { MemoryCartRepository } from './memory/MemoryCartRepository.js';
import { MemoryDeliveryRepository } from './memory/MemoryDeliveryRepository.js';
import { MemoryOrderRepository } from './memory/MemoryOrderRepository.js';
import { MemoryLoyaltyRepository } from './memory/MemoryLoyaltyRepository.js';
import { MemoryCareRepository } from './memory/MemoryCareRepository.js';
import { MemoryCustomerAccountRepository } from './memory/MemoryCustomerAccountRepository.js';
import { MemoryCustomerRepository } from './memory/MemoryCustomerRepository.js';
import { MemoryEnquiryRepository } from './memory/MemoryEnquiryRepository.js';
import { MemoryEngagementRepository } from './memory/MemoryEngagementRepository.js';
import { MemoryFrameRequestRepository } from './memory/MemoryFrameRequestRepository.js';
import { MemoryProductRepository } from './memory/MemoryProductRepository.js';
import { MemorySessionRepository } from './memory/MemorySessionRepository.js';
import { MemoryStaffRepository } from './memory/MemoryStaffRepository.js';
import { MemoryStoreRepository } from './memory/MemoryStoreRepository.js';
import { MemoryVoucherRepository } from './memory/MemoryVoucherRepository.js';
import { SupabaseRestClient } from './supabase/supabaseClient.js';
import { SupabaseStoreRepository } from './supabase/SupabaseStoreRepository.js';
import { SupabaseProductRepository } from './supabase/SupabaseProductRepository.js';
import { SupabaseCatalogManagementRepository } from './supabase/SupabaseCatalogManagementRepository.js';
import { SupabaseContactLensRepository } from './supabase/SupabaseContactLensRepository.js';
import { SupabaseDeliveryRepository } from './supabase/SupabaseDeliveryRepository.js';
import { SupabaseCustomerRepository } from './supabase/SupabaseCustomerRepository.js';
import { SupabaseCustomerAccountRepository } from './supabase/SupabaseCustomerAccountRepository.js';
import { SupabaseSessionRepository } from './supabase/SupabaseSessionRepository.js';
import { SupabaseStaffRepository } from './supabase/SupabaseStaffRepository.js';
import { SupabaseAppointmentRepository } from './supabase/SupabaseAppointmentRepository.js';
import { SupabaseEnquiryRepository } from './supabase/SupabaseEnquiryRepository.js';
import { SupabaseFrameRequestRepository } from './supabase/SupabaseFrameRequestRepository.js';
import { SupabaseVoucherRepository } from './supabase/SupabaseVoucherRepository.js';
import { SupabaseCartRepository } from './supabase/SupabaseCartRepository.js';
import { SupabaseOrderRepository } from './supabase/SupabaseOrderRepository.js';
import { SupabaseLoyaltyRepository } from './supabase/SupabaseLoyaltyRepository.js';
import { SupabaseCareRepository } from './supabase/SupabaseCareRepository.js';
import { SupabaseEngagementRepository } from './supabase/SupabaseEngagementRepository.js';

let cachedMemoryRegistry: RepositoryRegistry | null = null;

export function getRepositories(config: ServerConfig): RepositoryRegistry {
  if (config.appEnv === 'production' && config.dataProvider === 'memory') {
    throw new ConfigurationError(
      'In-memory data provider is disabled in production. Configure Supabase persistence.'
    );
  }

  if (config.dataProvider === 'supabase') {
    if (!config.supabaseConfigured) {
      throw new ConfigurationError(
        'Supabase persistence is selected but database credentials are not configured.'
      );
    }
    const db = new SupabaseRestClient();
    const contactLenses = new SupabaseContactLensRepository(db);
    const cart = new SupabaseCartRepository(db, contactLenses);
    const customers = new SupabaseCustomerRepository(db);
    const staff = new SupabaseStaffRepository(db);
    return {
      stores: new SupabaseStoreRepository(db),
      products: new SupabaseProductRepository(db),
      catalogManagement: new SupabaseCatalogManagementRepository(db),
      appointments: new SupabaseAppointmentRepository(db),
      enquiries: new SupabaseEnquiryRepository(db),
      customers,
      customerAccount: new SupabaseCustomerAccountRepository(db),
      sessions: new SupabaseSessionRepository(db),
      staff,
      vouchers: new SupabaseVoucherRepository(db),
      frameRequests: new SupabaseFrameRequestRepository(db),
      contactLenses,
      cart,
      delivery: new SupabaseDeliveryRepository(db),
      orders: new SupabaseOrderRepository(db, cart),
      loyalty: new SupabaseLoyaltyRepository(db),
      care: new SupabaseCareRepository(db),
      engagement: new SupabaseEngagementRepository(db, customers, staff),
    };
  }

  if (!cachedMemoryRegistry) {
    const catalogManagement = new MemoryCatalogManagementRepository();
    const contactLenses = new MemoryContactLensRepository();
    const cart = new MemoryCartRepository(contactLenses);
    const customers = new MemoryCustomerRepository();
    const staff = new MemoryStaffRepository();
    const enquiries = new MemoryEnquiryRepository();
    const loyalty = new MemoryLoyaltyRepository();
    cachedMemoryRegistry = {
      stores: new MemoryStoreRepository(),
      products: new MemoryProductRepository(() => catalogManagement.getPublicSpectacles()),
      catalogManagement,
      appointments: new MemoryAppointmentRepository(),
      enquiries,
      customers,
      customerAccount: new MemoryCustomerAccountRepository(),
      sessions: new MemorySessionRepository(),
      staff,
      vouchers: new MemoryVoucherRepository(),
      frameRequests: new MemoryFrameRequestRepository(),
      contactLenses,
      cart,
      delivery: new MemoryDeliveryRepository(),
      orders: new MemoryOrderRepository(cart, contactLenses),
      loyalty,
      care: new MemoryCareRepository(),
      engagement: new MemoryEngagementRepository(customers, loyalty, staff, enquiries),
    };
  }

  return cachedMemoryRegistry;
}
