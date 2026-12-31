import crypto from 'node:crypto';
import type { PublicCustomerProfile } from '../../../shared/contracts/auth.js';
import type {
  CreateCustomerParams,
  CustomerRepository,
  StoredCustomerRecord,
} from '../interfaces/CustomerRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

function parseBirthMonthToInt(raw?: string | number | null): number | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= 12) return raw;
  const s = String(raw).trim();
  if (!s) return null;
  const num = Number(s);
  if (Number.isInteger(num) && num >= 1 && num <= 12) return num;
  const idx = MONTH_NAMES.findIndex((m) => m.toLowerCase() === s.toLowerCase());
  return idx >= 0 ? idx + 1 : null;
}

function formatBirthMonth(val: unknown): string | undefined {
  if (val === undefined || val === null) return undefined;
  const n = Number(val);
  if (Number.isInteger(n) && n >= 1 && n <= 12) return MONTH_NAMES[n - 1];
  const s = String(val).trim();
  return s || undefined;
}

export class SupabaseCustomerRepository implements CustomerRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  private map(row: Record<string, unknown>): StoredCustomerRecord {
    return {
      customerId: String(row.id),
      authUserId: row.auth_user_id ? String(row.auth_user_id) : undefined,
      fullName: String(row.full_name ?? ''),
      normalizedMobile: row.mobile_number ? String(row.mobile_number) : '',
      normalizedEmail: row.email ? String(row.email) : '',
      mobileVerified: Boolean(row.mobile_verified ?? false),
      emailVerified: Boolean(row.email_verified ?? false),
      preferredStoreId: String(row.preferred_store_id ?? 'spexsy-kengeri'),
      birthMonth: formatBirthMonth(row.birth_month),
      createdAtIso: String(row.created_at ?? new Date().toISOString()),
    };
  }

  async resolveVerifiedCustomer(userId: string, email: string, name: string) {
    const rows = await this.db.rpc<Record<string, unknown>[]>('resolve_verified_customer', {
      p_user: userId, p_email: email, p_name: name,
    });
    return rows.length === 1 ? this.map(rows[0]) : null;
  }

  async findById(customerId: string): Promise<StoredCustomerRecord | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'customers',
      `id=eq.${encodeURIComponent(customerId)}&limit=1`
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async findByAuthUserId(authUserId: string): Promise<StoredCustomerRecord | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'customers',
      `auth_user_id=eq.${encodeURIComponent(authUserId)}&limit=1`
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async findByMobile(normalizedMobile: string): Promise<StoredCustomerRecord | null> {
    if (!normalizedMobile) return null;
    const rows = await this.db.select<Record<string, unknown>>(
      'customers',
      `mobile_number=eq.${encodeURIComponent(normalizedMobile)}&limit=1`
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async findByEmail(normalizedEmail: string): Promise<StoredCustomerRecord | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'customers',
      `email=eq.${encodeURIComponent(normalizedEmail)}&limit=1`
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async listAll(): Promise<StoredCustomerRecord[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'customers',
      'order=created_at.desc&limit=500'
    );
    return rows.map((row) => this.map(row));
  }

  async linkAuthUserId(
    customerId: string,
    authUserId: string,
    emailVerified = true
  ): Promise<StoredCustomerRecord | null> {
    const rows = await this.db.update<Record<string, unknown>>(
      'customers',
      `id=eq.${encodeURIComponent(customerId)}&auth_user_id=is.null&account_status=eq.active`,
      {
        auth_user_id: authUserId,
        email_verified: emailVerified,
        updated_at: new Date().toISOString(),
      }
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async createVerifiedCustomer(params: CreateCustomerParams): Promise<StoredCustomerRecord> {
    const id = crypto.randomUUID();
    const memberCode = `SPX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const rows = await this.db.insert<Record<string, unknown>>('customers', {
      id,
      auth_user_id: params.authUserId ?? null,
      member_code: memberCode,
      full_name: params.fullName,
      mobile_number: params.normalizedMobile || null,
      email: params.normalizedEmail || null,
      preferred_store_id: params.preferredStoreId,
      birth_month: parseBirthMonthToInt(params.birthMonth),
      mobile_verified: params.mobileVerified ?? Boolean(params.normalizedMobile),
      email_verified: params.emailVerified ?? false,
    });
    return this.map(rows[0]);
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
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.fullName !== undefined) payload.full_name = patch.fullName;
    if (patch.preferredStoreId !== undefined) payload.preferred_store_id = patch.preferredStoreId;
    if (patch.birthMonth !== undefined) {
      payload.birth_month = parseBirthMonthToInt(patch.birthMonth);
    }
    if (patch.normalizedMobile !== undefined) payload.mobile_number = patch.normalizedMobile || null;
    if (patch.mobileVerified !== undefined) payload.mobile_verified = patch.mobileVerified;
    const rows = await this.db.update<Record<string, unknown>>(
      'customers',
      `id=eq.${encodeURIComponent(customerId)}`,
      payload
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  toPublicProfile(record: StoredCustomerRecord): PublicCustomerProfile {
    const rawMob = record.normalizedMobile || '';
    const mobileMasked =
      rawMob.length >= 4
        ? `${rawMob.slice(0, Math.max(0, rawMob.length - 4)).replace(/\d/g, '*')}${rawMob.slice(-4)}`
        : '';
    return {
      customerId: record.customerId,
      fullName: record.fullName,
      mobileMasked,
      email: record.normalizedEmail ?? '',
      preferredStoreId: record.preferredStoreId,
      birthMonth: record.birthMonth,
      mobileVerified: record.mobileVerified,
      emailVerified: record.emailVerified,
      registeredAt: record.createdAtIso,
    };
  }
}
