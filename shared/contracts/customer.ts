import type { PublicCustomerProfile } from './auth.js';

export interface UpdateCustomerProfileInput {
  fullName?: string;
  birthMonth?: string;
  dateOfBirth?: string;
  preferredStoreId?: string;
  mobileNumber?: string;
}

export interface CustomerAddress {
  id: string;
  customerId: string;
  label: string;
  recipientName: string;
  contactNumber: string;
  addressLine: string;
  landmark?: string;
  locality: string;
  city: string;
  state: string;
  pinCode: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAddressInput {
  label: string;
  recipientName: string;
  contactNumber: string;
  addressLine: string;
  landmark?: string;
  locality: string;
  city: string;
  state: string;
  pinCode: string;
  isDefault?: boolean;
}

export type UpdateAddressInput = Partial<CreateAddressInput>;

export interface CustomerPreferences {
  appointmentReminders: boolean;
  serviceUpdates: boolean;
  eyeCareReminders: boolean;
  promotionalSms: boolean;
  promotionalEmail: boolean;
  whatsappUpdates: boolean;
  updatedAt: string;
}

export type UpdatePreferencesInput = Partial<Omit<CustomerPreferences, 'updatedAt'>>;

export interface CustomerWishlistItem {
  productId: string;
  addedAt: string;
}

export interface CustomerDeletionRequest {
  id: string;
  referenceCode: string;
  customerId: string;
  reason?: string;
  status: 'requested';
  requestedAt: string;
}

export interface DashboardModuleAvailability {
  status: 'available' | 'no_records' | 'feature_unavailable';
  count: number;
  message: string;
}

export interface CustomerDashboardSummary {
  profile: PublicCustomerProfile;
  preferredStoreId: string;
  wishlist: {
    count: number;
    productIds: string[];
  };
  addressesCount: number;
  preferences: CustomerPreferences;
  deletionRequest: CustomerDeletionRequest | null;
  modules: {
    appointments: DashboardModuleAvailability;
    frameRequests: DashboardModuleAvailability;
    contactLensRequests: DashboardModuleAvailability;
    prescriptions: DashboardModuleAvailability;
    repairs: DashboardModuleAvailability;
    welcomeVoucher: DashboardModuleAvailability;
    coinWallet: DashboardModuleAvailability;
    referrals: DashboardModuleAvailability;
    reminders: DashboardModuleAvailability;
  };
}
