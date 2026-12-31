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

  async resolveVerifiedCustomer(userId: string, email: string, name: string, phone = '') {
    const matches = [...this.byId.values()].filter(row =>
      row.authUserId === userId || row.normalizedEmail.toLowerCase() === email);
    if (matches.length > 1) return null;
    const row = matches[0];
    if (!row) return this.createVerifiedCustomer({
      authUserId: userId, normalizedEmail: email, emailVerified: true, fullName: name,
      normalizedMobile: phone, mobileVerified: !!phone, preferredStoreId: 'spexsy-kengeri',
    });
    if (row.normalizedEmail.toLowerCase() !== email || (row.authUserId && row.authUserId !== userId)) return null;
    return this.linkAuthUserId(row.customerId, userId, true);
  }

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

  async listAll(): Promise<StoredCustomerRecord[]> {
    return [...this.byId.values()].sort(
      (a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime()
    );
  }

  async linkAuthUserId(
    customerId: string,
    authUserId: string,
    emailVerified = true
  ): Promise<StoredCustomerRecord | null> {
    const existing = this.byId.get(customerId);
    if (!existing || (existing.authUserId && existing.authUserId !== authUserId)) return null;
    const owner = this.byAuthUserId.get(authUserId);
    if (owner && owner !== customerId) return null;
    const updated: StoredCustomerRecord = {
      ...existing,
      authUserId,
      emailVerified: existing.emailVerified || emailVerified,
    };
    this.byId.set(customerId, updated);
    this.byAuthUserId.set(authUserId, customerId);
    return updated;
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
    patch: {
      fullName?: string;
      preferredStoreId?: string;
      birthMonth?: string;
      normalizedMobile?: string;
      mobileVerified?: boolean;
    }
  ): Promise<StoredCustomerRecord | null> {
    const existing = this.byId.get(customerId);
    if (!existing) return null;
    if (patch.normalizedMobile && patch.normalizedMobile !== existing.normalizedMobile && existing.normalizedMobile) {
      this.byMobile.delete(existing.normalizedMobile);
    }
    const updated: StoredCustomerRecord = {
      ...existing,
      ...(patch.fullName !== undefined ? { fullName: patch.fullName.trim() } : {}),
      ...(patch.preferredStoreId !== undefined
        ? { preferredStoreId: patch.preferredStoreId }
        : {}),
      ...(patch.birthMonth !== undefined ? { birthMonth: patch.birthMonth } : {}),
      ...(patch.normalizedMobile !== undefined
        ? { normalizedMobile: patch.normalizedMobile }
        : {}),
      ...(patch.mobileVerified !== undefined ? { mobileVerified: patch.mobileVerified } : {}),
    };
    this.byId.set(customerId, updated);
    if (updated.normalizedMobile) {
      this.byMobile.set(updated.normalizedMobile, customerId);
    }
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
