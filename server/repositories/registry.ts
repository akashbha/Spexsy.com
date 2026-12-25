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
import { MemoryFrameRequestRepository } from './memory/MemoryFrameRequestRepository.js';
import { MemoryProductRepository } from './memory/MemoryProductRepository.js';
import { MemorySessionRepository } from './memory/MemorySessionRepository.js';
import { MemoryStaffRepository } from './memory/MemoryStaffRepository.js';
import { MemoryStoreRepository } from './memory/MemoryStoreRepository.js';
import { MemoryVoucherRepository } from './memory/MemoryVoucherRepository.js';

let cachedMemoryRegistry: RepositoryRegistry | null = null;

export function getRepositories(config: ServerConfig): RepositoryRegistry {
  // Production must never silently fall back to in-memory development data.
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
    throw new ConfigurationError(
      'Supabase repository adapter will be enabled in Phase 3.2.'
    );
  }

  if (!cachedMemoryRegistry) {
    const catalogManagement = new MemoryCatalogManagementRepository();
    const contactLenses = new MemoryContactLensRepository();
    const cart = new MemoryCartRepository(contactLenses);
    cachedMemoryRegistry = {
      stores: new MemoryStoreRepository(),
      products: new MemoryProductRepository(() => catalogManagement.getPublicSpectacles()),
      catalogManagement,
      appointments: new MemoryAppointmentRepository(),
      enquiries: new MemoryEnquiryRepository(),
      customers: new MemoryCustomerRepository(),
      customerAccount: new MemoryCustomerAccountRepository(),
      sessions: new MemorySessionRepository(),
      staff: new MemoryStaffRepository(),
      vouchers: new MemoryVoucherRepository(),
      frameRequests: new MemoryFrameRequestRepository(),
      contactLenses,
      cart,
      delivery: new MemoryDeliveryRepository(),
      orders: new MemoryOrderRepository(cart, contactLenses),
      loyalty: new MemoryLoyaltyRepository(),
      care: new MemoryCareRepository(),
    };
  }

  return cachedMemoryRegistry;
}
