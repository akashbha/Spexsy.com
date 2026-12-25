import type { PublicCustomerProfile } from '../../../shared/contracts/auth.js';

export interface StoredCustomerRecord {
  customerId: string;
  authUserId?: string;
  fullName: string;
  normalizedMobile: string;
  normalizedEmail: string;
  mobileVerified: boolean;
  emailVerified: boolean;
  preferredStoreId: string;
  birthMonth?: string;
  createdAtIso: string;
}

export interface CreateCustomerParams {
  authUserId?: string;
  fullName: string;
  normalizedMobile: string;
  normalizedEmail: string;
  mobileVerified?: boolean;
  emailVerified?: boolean;
  preferredStoreId: string;
  birthMonth?: string;
}

export interface CustomerRepository {
  findById(customerId: string): Promise<StoredCustomerRecord | null>;
  findByAuthUserId?(authUserId: string): Promise<StoredCustomerRecord | null>;
  findByMobile(normalizedMobile: string): Promise<StoredCustomerRecord | null>;
  findByEmail(normalizedEmail: string): Promise<StoredCustomerRecord | null>;
  createVerifiedCustomer(params: CreateCustomerParams): Promise<StoredCustomerRecord>;
  updateProfile(
    customerId: string,
    patch: { fullName?: string; preferredStoreId?: string; birthMonth?: string }
  ): Promise<StoredCustomerRecord | null>;
  toPublicProfile(record: StoredCustomerRecord): PublicCustomerProfile;
}
