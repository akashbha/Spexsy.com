import { randomUUID } from 'node:crypto';
import type { PublicCustomerProfile } from '../../../shared/contracts/auth.js';
import type {
  CreateCustomerParams,
  CustomerRepository,
  StoredCustomerRecord,
} from '../interfaces/CustomerRepository.js';

export function maskIndianMobile(normalizedMobile: string): string {
  const digits = normalizedMobile.replace(/\D/g, '');
  if (digits.length < 4) return '******';
  const last4 = digits.slice(-4);
  return `+91 ••••••${last4}`;
}

export class MemoryCustomerRepository implements CustomerRepository {
  private readonly byId = new Map<string, StoredCustomerRecord>();
  private readonly byMobile = new Map<string, string>();
  private readonly byEmail = new Map<string, string>();
  private readonly byAuthUserId = new Map<string, string>();

  async findById(customerId: string): Promise<StoredCustomerRecord | null> {
    return this.byId.get(customerId) || null;
  }

  async findByAuthUserId(authUserId: string): Promise<StoredCustomerRecord | null> {
    const id = this.byAuthUserId.get(authUserId);
    return id ? this.byId.get(id) || null : null;
  }

  async findByMobile(normalizedMobile: string): Promise<StoredCustomerRecord | null> {
    if (!normalizedMobile) return null;
    const id = this.byMobile.get(normalizedMobile);
    return id ? this.byId.get(id) || null : null;
  }

  async findByEmail(normalizedEmail: string): Promise<StoredCustomerRecord | null> {
    const id = this.byEmail.get(normalizedEmail.toLowerCase());
    return id ? this.byId.get(id) || null : null;
  }

  async createVerifiedCustomer(params: CreateCustomerParams): Promise<StoredCustomerRecord> {
    const customerId = `cust_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const record: StoredCustomerRecord = {
      customerId,
      authUserId: params.authUserId,
      fullName: params.fullName,
      normalizedMobile: params.normalizedMobile,
      normalizedEmail: params.normalizedEmail.toLowerCase(),
      mobileVerified: params.mobileVerified ?? Boolean(params.normalizedMobile),
      emailVerified: params.emailVerified ?? false,
      preferredStoreId: params.preferredStoreId,
      birthMonth: params.birthMonth,
      createdAtIso: new Date().toISOString(),
    };

    this.byId.set(customerId, record);
    if (record.authUserId) {
      this.byAuthUserId.set(record.authUserId, customerId);
    }
    if (record.normalizedMobile) {
      this.byMobile.set(record.normalizedMobile, customerId);
    }
    if (record.normalizedEmail) {
      this.byEmail.set(record.normalizedEmail, customerId);
    }
    return record;
  }

  async updateProfile(
    customerId: string,
    patch: { fullName?: string; preferredStoreId?: string; birthMonth?: string }
  ): Promise<StoredCustomerRecord | null> {
    const existing = this.byId.get(customerId);
    if (!existing) return null;
    const updated: StoredCustomerRecord = {
      ...existing,
      ...(patch.fullName !== undefined ? { fullName: patch.fullName.trim() } : {}),
      ...(patch.preferredStoreId !== undefined
        ? { preferredStoreId: patch.preferredStoreId }
        : {}),
      ...(patch.birthMonth !== undefined ? { birthMonth: patch.birthMonth } : {}),
    };
    this.byId.set(customerId, updated);
    return updated;
  }

  toPublicProfile(record: StoredCustomerRecord): PublicCustomerProfile {
    const registeredAt = new Date(record.createdAtIso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    });

    return {
      customerId: record.customerId,
      fullName: record.fullName,
      mobileMasked: maskIndianMobile(record.normalizedMobile),
      email: record.normalizedEmail,
      mobileVerified: record.mobileVerified,
      emailVerified: record.emailVerified,
      preferredStoreId: record.preferredStoreId,
      birthMonth: record.birthMonth,
      registeredAt,
    };
  }
}
