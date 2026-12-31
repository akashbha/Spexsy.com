import { createHash, randomUUID } from 'node:crypto';
import type {
  AdminCustomerRecord,
  BirthdayPrivilegeRecord,
  BirthdayPrivilegeStatus,
  CreateCustomerFeedbackInput,
  CreateCustomerReferralInput,
  CreateVerifiedPurchaseInput,
  EngagementAnalyticsSummary,
  EnquiryStatus,
  PaginatedEngagementResult,
  PaginationQuery,
  ReferralDbStatus,
  StaffEnquiryRecord,
  StaffReferralRecord,
  UpdateBirthdayPrivilegeInput,
  UpdateStaffEnquiryInput,
  UpdateStaffFeedbackInput,
  UpdateStaffReferralInput,
  VerifiedPurchaseRecord,
  VisitFeedbackRecord,
  VisitFeedbackStatus,
} from '../../../shared/contracts/adminEngagement.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import { normalizeIndianMobile } from '../../modules/auth/auth.schemas.js';
import type { CustomerRepository } from '../interfaces/CustomerRepository.js';
import type { StaffRepository } from '../interfaces/StaffRepository.js';
import type { EngagementRepository } from '../interfaces/EngagementRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

function normalizeStoreId(storeId?: string | null): 'spexsy-kengeri' | 'spexsy-mallathalli' {
  if (storeId && storeId.includes('mallathalli')) return 'spexsy-mallathalli';
  return 'spexsy-kengeri';
}

function parseMonthNumber(birthMonth?: string | number | null): number | null {
  if (birthMonth === undefined || birthMonth === null) return null;
  if (typeof birthMonth === 'number' && Number.isInteger(birthMonth) && birthMonth >= 1 && birthMonth <= 12) {
    return birthMonth;
  }
  const s = String(birthMonth).trim();
  const n = Number(s);
  if (Number.isInteger(n) && n >= 1 && n <= 12) return n;
  const idx = MONTH_NAMES.findIndex((m) => m.toLowerCase() === s.toLowerCase());
  return idx >= 0 ? idx + 1 : null;
}

function paginateItems<T>(items: T[], query: PaginationQuery): PaginatedEngagementResult<T> {
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const page = Math.max(Number(query.page) || 1, 1);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  return {
    items: items.slice(start, start + limit),
    total,
    page: safePage,
    limit,
    totalPages,
  };
}

function hashMobile(mobile: string): string {
  return createHash('sha256').update(`spexsy-ref:${mobile}`).digest('hex');
}

function maskMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, '');
  if (digits.length < 4) return '******';
  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

export class SupabaseEngagementRepository implements EngagementRepository {
  constructor(
    private readonly db: SupabaseRestClient,
    private readonly customers: CustomerRepository,
    private readonly staff: StaffRepository
  ) {}

  // Keep API page counts accurate beyond the first PostgREST page.
  private async listRows(table: string, query: string): Promise<Record<string, unknown>[]> {
    const key = table === 'coin_wallets' ? 'customer_id' : 'id';
    const ordered = query.includes('order=') ? query + ',' + key : query + '&order=' + key;
    const rows: Record<string, unknown>[] = [];
    for (;;) {
      const batch = await this.db.select<Record<string, unknown>>(
        table, ordered + '&limit=500&offset=' + rows.length
      );
      rows.push(...batch);
      if (batch.length < 500) return rows;
    }
  }

  private async logAudit(
    staffId: string,
    storeId: string | null,
    action: string,
    targetEntity: string,
    targetId: string | null
  ): Promise<void> {
    const actor = await this.staff.findById(staffId);
    await this.staff.appendAuditEvent({
      actorStaffId: staffId,
      actorEmail: actor?.email ?? null,
      action,
      targetEntity,
      targetId,
      storeId,
      requestId: `eng-${randomUUID().slice(0, 8)}`,
      outcome: 'success',
    });
  }

  async listStaffCustomers(
    allowedStoreIds: string[],
    query: PaginationQuery
  ): Promise<PaginatedEngagementResult<AdminCustomerRecord>> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreId(s)));
    const requestedStore = query.storeId ? normalizeStoreId(query.storeId) : null;
    if (requestedStore && !allowed.has(requestedStore)) {
      throw new ForbiddenError(`Access denied for store: ${requestedStore}`);
    }

    const [customerRows, purchaseRows, walletRows] = await Promise.all([
      this.listRows('customers', 'account_status=neq.deleted&order=created_at.desc'),
      this.listRows('verified_purchases', 'select=customer_id,store_id,amount_paise'),
      this.listRows('coin_wallets', 'select=customer_id,current_balance'),
    ]);

    const purchaseStats = new Map<string, { count: number; totalPaise: number }>();
    for (const row of purchaseRows) {
      if (!row.store_id || !allowed.has(normalizeStoreId(String(row.store_id)))) continue;
      if (requestedStore && normalizeStoreId(String(row.store_id)) !== requestedStore) continue;
      const cid = String(row.customer_id);
      const prev = purchaseStats.get(cid) ?? { count: 0, totalPaise: 0 };
      prev.count += 1;
      prev.totalPaise += Number(row.amount_paise ?? 0);
      purchaseStats.set(cid, prev);
    }

    const walletMap = new Map<string, number>();
    for (const row of walletRows) {
      walletMap.set(String(row.customer_id), Number(row.current_balance ?? 0));
    }

    const search = (query.search || '').trim().toLowerCase();
    const mapped: AdminCustomerRecord[] = [];
    for (const row of customerRows) {
      const storeId = normalizeStoreId(String(row.preferred_store_id ?? 'spexsy-kengeri'));
      if (!allowed.has(storeId)) continue;
      if (requestedStore && storeId !== requestedStore) continue;

      const customerId = String(row.id);
      const fullName = String(row.full_name ?? '');
      const rawMob = row.mobile_number ? String(row.mobile_number) : '';
      const mobileMasked = maskMobile(rawMob);
      const email = row.email ? String(row.email) : '';
      const memberCode = row.member_code ? String(row.member_code) : '';

      if (
        search &&
        !`${fullName} ${email} ${mobileMasked} ${memberCode} ${customerId}`
          .toLowerCase()
          .includes(search)
      ) {
        continue;
      }

      const monthNum = parseMonthNumber(row.birth_month as string | number | null);
      const stats = purchaseStats.get(customerId) ?? { count: 0, totalPaise: 0 };

      mapped.push({
        customerId,
        fullName,
        mobileMasked: rawMob ? mobileMasked : '',
        email,
        preferredStoreId: storeId,
        birthMonth: monthNum ? MONTH_NAMES[monthNum - 1] : undefined,
        mobileVerified: Boolean(row.mobile_verified),
        emailVerified: Boolean(row.email_verified),
        registeredAt: String(row.created_at ?? new Date().toISOString()),
        verifiedPurchasesCount: stats.count,
        totalPurchasePaise: stats.totalPaise,
        coinBalance: walletMap.get(customerId) ?? 0,
      });
    }

    return paginateItems(mapped, query);
  }

  private mapPurchase(
    row: Record<string, unknown>,
    custMap?: Map<string, { name: string; mobileMasked: string }>
  ): VerifiedPurchaseRecord {
    const cid = String(row.customer_id);
    const cust = custMap?.get(cid);
    return {
      id: String(row.id),
      referenceCode: String(row.reference_code),
      customerId: cid,
      customerName: cust?.name,
      customerMobileMasked: cust?.mobileMasked,
      storeId: normalizeStoreId(String(row.store_id ?? 'spexsy-kengeri')),
      billReference: row.bill_reference ? String(row.bill_reference) : undefined,
      amountPaise:
        row.amount_paise !== null && row.amount_paise !== undefined
          ? Number(row.amount_paise)
          : undefined,
      summary: String(row.summary ?? ''),
      category: String(row.category ?? 'optical_eyewear'),
      notes: row.notes ? String(row.notes) : undefined,
      verifiedByStaffId: row.verified_by_staff_id ? String(row.verified_by_staff_id) : undefined,
      verifiedAt: String(row.verified_at ?? row.created_at),
      createdAt: String(row.created_at ?? row.verified_at),
    };
  }

  async listCustomerPurchases(customerId: string): Promise<VerifiedPurchaseRecord[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'verified_purchases',
      `customer_id=eq.${encodeURIComponent(customerId)}&order=verified_at.desc`
    );
    return rows.map((row) => this.mapPurchase(row));
  }

  async listStaffPurchases(
    allowedStoreIds: string[],
    query: PaginationQuery & { customerId?: string }
  ): Promise<PaginatedEngagementResult<VerifiedPurchaseRecord>> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreId(s)));
    const requestedStore = query.storeId ? normalizeStoreId(query.storeId) : null;
    if (requestedStore && !allowed.has(requestedStore)) {
      throw new ForbiddenError(`Access denied for store: ${requestedStore}`);
    }

    const [rows, custRows] = await Promise.all([
      this.listRows('verified_purchases', 'order=verified_at.desc'),
      this.listRows('customers', 'select=id,full_name,mobile_number'),
    ]);

    const custMap = new Map<string, { name: string; mobileMasked: string }>();
    for (const c of custRows) {
      custMap.set(String(c.id), {
        name: String(c.full_name ?? ''),
        mobileMasked: c.mobile_number ? maskMobile(String(c.mobile_number)) : '',
      });
    }

    const search = (query.search || '').trim().toLowerCase();
    const mapped = rows
      .map((row) => this.mapPurchase(row, custMap))
      .filter((p) => {
        if (!allowed.has(normalizeStoreId(p.storeId))) return false;
        if (requestedStore && normalizeStoreId(p.storeId) !== requestedStore) return false;
        if (query.customerId && p.customerId !== query.customerId) return false;
        if (
          search &&
          !`${p.referenceCode} ${p.customerName || ''} ${p.billReference || ''} ${p.summary}`
            .toLowerCase()
            .includes(search)
        ) {
          return false;
        }
        return true;
      });

    return paginateItems(mapped, query);
  }

  async createVerifiedPurchase(
    staffId: string,
    input: CreateVerifiedPurchaseInput
  ): Promise<VerifiedPurchaseRecord> {
    const customer = await this.customers.findById(input.customerId);
    if (!customer) throw new NotFoundError('Customer profile not found.');
    const storeId = normalizeStoreId(input.storeId);
    const id = randomUUID();
    const referenceCode = `SPX-PUR-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
    const now = new Date().toISOString();

    const rows = await this.db.insert<Record<string, unknown>>('verified_purchases', {
      id,
      reference_code: referenceCode,
      customer_id: customer.customerId,
      store_id: storeId,
      bill_reference: input.billReference?.trim() || null,
      amount_paise:
        input.amountPaise !== undefined && Number.isFinite(input.amountPaise)
          ? Math.max(0, Math.round(input.amountPaise))
          : null,
      summary: input.summary.trim(),
      category: input.category?.trim() || 'optical_eyewear',
      notes: input.notes?.trim() || null,
      verified_by_staff_id: staffId,
      verified_at: now,
      created_at: now,
    });

    await this.logAudit(staffId, storeId, 'verified_purchase.logged', 'verified_purchases', id);

    const created = this.mapPurchase(rows[0] ?? {
      id,
      reference_code: referenceCode,
      customer_id: customer.customerId,
      store_id: storeId,
      summary: input.summary.trim(),
      verified_at: now,
      created_at: now,
    });
    return {
      ...created,
      customerName: customer.fullName,
      customerMobileMasked: this.customers.toPublicProfile(customer).mobileMasked,
    };
  }

  private mapBirthday(
    row: Record<string, unknown>,
    custMap?: Map<string, { name: string; mobileMasked: string }>
  ): BirthdayPrivilegeRecord {
    const cid = String(row.customer_id);
    const cust = custMap?.get(cid);
    return {
      id: String(row.id),
      customerId: cid,
      customerName: cust?.name || 'SPEXSY Member',
      customerMobileMasked: cust?.mobileMasked || '',
      benefitYear: Number(row.benefit_year),
      birthMonth: Number(row.birth_month),
      storeId: row.store_id ? normalizeStoreId(String(row.store_id)) : undefined,
      referenceCode: String(row.reference_code),
      status: (row.status as BirthdayPrivilegeStatus) || 'eligible',
      benefitDescription: String(row.benefit_description ?? ''),
      claimedAt: row.claimed_at ? String(row.claimed_at) : undefined,
      redeemedAt: row.redeemed_at ? String(row.redeemed_at) : undefined,
      redeemedStoreId: row.redeemed_store_id ? normalizeStoreId(String(row.redeemed_store_id)) : undefined,
      billReference: row.bill_reference ? String(row.bill_reference) : undefined,
      processedByStaffId: row.processed_by_staff_id ? String(row.processed_by_staff_id) : undefined,
      notes: row.notes ? String(row.notes) : undefined,
      createdAt: String(row.created_at ?? new Date().toISOString()),
      updatedAt: String(row.updated_at ?? row.created_at ?? new Date().toISOString()),
    };
  }

  async claimCustomerBirthdayBenefit(customerId: string): Promise<BirthdayPrivilegeRecord> {
    const customer = await this.customers.findById(customerId);
    if (!customer) throw new NotFoundError('Customer profile not found.');
    const birthMonth = parseMonthNumber(customer.birthMonth);
    if (!birthMonth) {
      throw new ValidationError('Add your birth month in Profile Settings before claiming your birthday privilege.');
    }

    const year = new Date().getUTCFullYear();
    const existing = await this.db.select<Record<string, unknown>>(
      'birthday_privileges',
      `customer_id=eq.${encodeURIComponent(customerId)}&benefit_year=eq.${year}&limit=1`
    );

    const now = new Date().toISOString();
    if (existing[0]) {
      const status = String(existing[0].status);
      if (status === 'eligible') {
        const updated = await this.db.update<Record<string, unknown>>(
          'birthday_privileges',
          `id=eq.${encodeURIComponent(String(existing[0].id))}&status=eq.eligible`,
          { status: 'claimed', claimed_at: now, updated_at: now }
        );
        if (!updated.length) throw new ValidationError('Privilege changed. Refresh first.');
        return this.mapBirthday(updated[0]);
      }
      return this.mapBirthday(existing[0]);
    }

    const id = randomUUID();
    const referenceCode = 'SPX-BDAY-' + year + '-' + randomUUID().slice(0, 8).toUpperCase();
    const inserted = await this.db.insert<Record<string, unknown>>('birthday_privileges', {
      id,
      customer_id: customerId,
      benefit_year: year,
      birth_month: birthMonth,
      store_id: normalizeStoreId(customer.preferredStoreId),
      reference_code: referenceCode,
      status: 'claimed',
      benefit_description:
        'Complimentary birthday month eye care privilege & optical benefit at SPEXSY Kengeri or Mallathalli.',
      claimed_at: now,
      created_at: now,
      updated_at: now,
    });
    return this.mapBirthday(inserted[0] ?? {
      id,
      customer_id: customerId,
      benefit_year: year,
      birth_month: birthMonth,
      store_id: normalizeStoreId(customer.preferredStoreId),
      reference_code: referenceCode,
      status: 'claimed',
      benefit_description:
        'Complimentary birthday month eye care privilege & optical benefit at SPEXSY Kengeri or Mallathalli.',
      claimed_at: now,
      created_at: now,
      updated_at: now,
    });
  }

  async listStaffBirthdayPrivileges(
    allowedStoreIds: string[],
    query: PaginationQuery & { month?: number; year?: number }
  ): Promise<PaginatedEngagementResult<BirthdayPrivilegeRecord>> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreId(s)));
    const requestedStore = query.storeId ? normalizeStoreId(query.storeId) : null;
    if (requestedStore && !allowed.has(requestedStore)) {
      throw new ForbiddenError(`Access denied for store: ${requestedStore}`);
    }
    const targetYear = query.year || new Date().getUTCFullYear();

    const [privRows, custRows] = await Promise.all([
      this.listRows('birthday_privileges', `benefit_year=eq.${targetYear}&order=updated_at.desc`),
      this.listRows('customers', 'select=id,full_name,mobile_number,preferred_store_id,created_at,birth_month&account_status=neq.deleted'),
    ]);

    const custMap = new Map<string, { name: string; mobileMasked: string; storeId: ReturnType<typeof normalizeStoreId> }>();
    const existingByCustomer = new Set(privRows.map((r) => String(r.customer_id)));

    for (const c of custRows) {
      const cid = String(c.id);
      custMap.set(cid, {
        name: String(c.full_name ?? ''),
        mobileMasked: c.mobile_number ? maskMobile(String(c.mobile_number)) : '',
        storeId: normalizeStoreId(String(c.preferred_store_id ?? 'spexsy-kengeri')),
      });
    }

    // Listing a branch must never persist eligibility or overwrite a concurrent claim.
    for (const c of custRows) {
      const cid = String(c.id);
      const month = parseMonthNumber(c.birth_month as string | number | null);
      const store = custMap.get(cid)?.storeId;
      if (!month || !store || !allowed.has(store) || existingByCustomer.has(cid)) continue;
      privRows.push({
        id: 'eligible-' + targetYear + '-' + cid, customer_id: cid,
        benefit_year: targetYear, birth_month: month, store_id: store, status: 'eligible',
        reference_code: 'Not claimed', created_at: c.created_at, updated_at: c.created_at,
      });
    }

    const search = (query.search || '').trim().toLowerCase();
    const mapped = privRows
      .map((r) => this.mapBirthday(r, custMap))
      .filter((b) => {
        const s = normalizeStoreId(b.storeId);
        if (!allowed.has(s)) return false;
        if (requestedStore && s !== requestedStore) return false;
        if (query.status && b.status !== query.status) return false;
        if (query.month && b.birthMonth !== query.month) return false;
        if (
          search &&
          !`${b.customerName} ${b.referenceCode} ${b.customerMobileMasked}`
            .toLowerCase()
            .includes(search)
        ) {
          return false;
        }
        return true;
      });

    return paginateItems(mapped, query);
  }

  async updateStaffBirthdayPrivilege(
    id: string,
    staffId: string,
    allowedStoreIds: string[],
    input: UpdateBirthdayPrivilegeInput
  ): Promise<BirthdayPrivilegeRecord> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreId(s)));
    if (id.startsWith('eligible-')) throw new ValidationError('A customer must claim the code first.');
    const rows = await this.db.select<Record<string, unknown>>(
      'birthday_privileges',
      `id=eq.${encodeURIComponent(id)}&limit=1`
    );
    const current = rows[0];
    if (!current) throw new NotFoundError('Birthday privilege record not found.');
    if (['redeemed', 'expired', 'revoked'].includes(String(current.status))) throw new ValidationError('Privilege is no longer active.');

    const currentStore = normalizeStoreId(String(current.store_id ?? 'spexsy-kengeri'));
    if (!allowed.has(currentStore)) {
      throw new ForbiddenError(`Access denied for store: ${currentStore}`);
    }
    const targetStore = input.storeId ? normalizeStoreId(input.storeId) : currentStore;
    if (!allowed.has(targetStore)) {
      throw new ForbiddenError(`Access denied for store: ${targetStore}`);
    }

    const now = new Date().toISOString();
    const patch: Record<string, unknown> = {
      status: input.status,
      processed_by_staff_id: staffId,
      notes: input.notes?.trim() ?? current.notes ?? null,
      updated_at: now,
    };
    if (input.status === 'claimed' && !current.claimed_at) patch.claimed_at = now;
    if (input.status === 'redeemed') {
      patch.redeemed_at = now;
      patch.redeemed_store_id = targetStore;
    }
    if (input.billReference !== undefined) patch.bill_reference = input.billReference.trim() || null;

    const updated = await this.db.update<Record<string, unknown>>(
      'birthday_privileges',
      `id=eq.${encodeURIComponent(id)}&status=eq.${encodeURIComponent(String(current.status))}`,
      patch
    );
    if (!updated.length) throw new ValidationError('Privilege changed. Refresh before trying again.');

    const refCode = String(updated[0]?.reference_code ?? current.reference_code);
    await this.logAudit(staffId, targetStore, 'birthday_privilege.updated', 'birthday_privileges', id);

    const cust = await this.customers.findById(String(current.customer_id));
    const custMap = cust
      ? new Map([[cust.customerId, { name: cust.fullName, mobileMasked: this.customers.toPublicProfile(cust).mobileMasked }]])
      : undefined;
    return this.mapBirthday(updated[0] ?? current, custMap);
  }

  private mapReferral(
    row: Record<string, unknown>,
    custMap?: Map<string, { name: string; mobileMasked: string }>
  ): StaffReferralRecord {
    const referrerId = String(row.referrer_customer_id);
    const cust = custMap?.get(referrerId);
    return {
      id: String(row.id),
      referrerCustomerId: referrerId,
      referrerName: cust?.name || 'SPEXSY Member',
      referrerMobileMasked: cust?.mobileMasked || '',
      referralCode: String(row.referral_code),
      friendName: String(row.friend_name),
      friendContactMasked: String(row.friend_contact_masked),
      referredCustomerId: row.referred_customer_id ? String(row.referred_customer_id) : undefined,
      status: (row.status as ReferralDbStatus) || 'invited',
      storeId: row.store_id ? normalizeStoreId(String(row.store_id)) : undefined,
      verifiedPurchaseRef: row.verified_purchase_ref ? String(row.verified_purchase_ref) : undefined,
      verifiedPurchaseId: row.verified_purchase_id ? String(row.verified_purchase_id) : undefined,
      rewardNote: String(row.reward_note ?? ''),
      staffNotes: row.staff_notes ? String(row.staff_notes) : undefined,
      verifiedByStaffId: row.verified_by_staff ? String(row.verified_by_staff) : undefined,
      createdAt: String(row.created_at ?? new Date().toISOString()),
      updatedAt: String(row.updated_at ?? row.created_at ?? new Date().toISOString()),
    };
  }

  async createCustomerReferral(
    customerId: string,
    input: CreateCustomerReferralInput
  ): Promise<StaffReferralRecord> {
    const customer = await this.customers.findById(customerId);
    if (!customer) throw new NotFoundError('Customer profile not found.');

    const purchases = await this.listCustomerPurchases(customerId);
    if (purchases.length === 0) {
      throw new ForbiddenError(
        'Referral invitations unlock once you have at least one verified in-store purchase at SPEXSY.'
      );
    }

    const normalizedFriendMobile = normalizeIndianMobile(input.friendMobile);
    if (customer.normalizedMobile && normalizedFriendMobile === customer.normalizedMobile) {
      throw new ValidationError('Self-referral is not allowed.');
    }
    const mobileHash = hashMobile(normalizedFriendMobile);
    const existing = await this.db.select<Record<string, unknown>>(
      'referrals',
      `friend_mobile_hash=eq.${encodeURIComponent(mobileHash)}&status=neq.rejected_abuse&limit=1`
    );
    if (existing.length > 0) {
      throw new ValidationError('This friend has already been referred.');
    }

    const custRows = await this.db.select<{ member_code?: string }>(
      'customers',
      `id=eq.${encodeURIComponent(customerId)}&select=member_code&limit=1`
    );
    const referralCode =
      custRows[0]?.member_code || `SPX-REF-${customerId.slice(-6).toUpperCase()}`;
    const storeId = normalizeStoreId(input.storeId || customer.preferredStoreId);
    const id = randomUUID();
    const now = new Date().toISOString();

    const inserted = await this.db.insert<Record<string, unknown>>('referrals', {
      id,
      referrer_customer_id: customerId,
      referral_code: referralCode,
      friend_name: input.friendName.trim(),
      friend_mobile_hash: mobileHash,
      friend_contact_masked: maskMobile(normalizedFriendMobile),
      status: 'invited',
      store_id: storeId,
      reward_note: 'Subject to friend in-store purchase verification at SPEXSY.',
      created_at: now,
      updated_at: now,
    });

    const custMap = new Map([
      [customerId, { name: customer.fullName, mobileMasked: this.customers.toPublicProfile(customer).mobileMasked }],
    ]);
    return this.mapReferral(inserted[0] ?? {
      id,
      referrer_customer_id: customerId,
      referral_code: referralCode,
      friend_name: input.friendName.trim(),
      friend_contact_masked: maskMobile(normalizedFriendMobile),
      status: 'invited',
      store_id: storeId,
      reward_note: 'Subject to friend in-store purchase verification at SPEXSY.',
      created_at: now,
      updated_at: now,
    }, custMap);
  }

  async listStaffReferrals(
    allowedStoreIds: string[],
    query: PaginationQuery
  ): Promise<PaginatedEngagementResult<StaffReferralRecord>> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreId(s)));
    const requestedStore = query.storeId ? normalizeStoreId(query.storeId) : null;
    if (requestedStore && !allowed.has(requestedStore)) {
      throw new ForbiddenError(`Access denied for store: ${requestedStore}`);
    }

    const [rows, custRows] = await Promise.all([
      this.listRows('referrals', 'order=created_at.desc'),
      this.listRows('customers', 'select=id,full_name,mobile_number'),
    ]);
    const custMap = new Map<string, { name: string; mobileMasked: string }>();
    for (const c of custRows) {
      custMap.set(String(c.id), {
        name: String(c.full_name ?? ''),
        mobileMasked: c.mobile_number ? maskMobile(String(c.mobile_number)) : '',
      });
    }

    const search = (query.search || '').trim().toLowerCase();
    const mapped = rows
      .map((r) => this.mapReferral(r, custMap))
      .filter((r) => {
        const s = normalizeStoreId(r.storeId);
        if (!allowed.has(s)) return false;
        if (requestedStore && s !== requestedStore) return false;
        if (query.status && r.status !== query.status) return false;
        if (
          search &&
          !`${r.referrerName} ${r.friendName} ${r.referralCode} ${r.friendContactMasked}`
            .toLowerCase()
            .includes(search)
        ) {
          return false;
        }
        return true;
      });
    return paginateItems(mapped, query);
  }

  async updateStaffReferral(
    id: string,
    staffId: string,
    allowedStoreIds: string[],
    input: UpdateStaffReferralInput
  ): Promise<StaffReferralRecord> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreId(s)));
    const rows = await this.db.select<Record<string, unknown>>(
      'referrals',
      `id=eq.${encodeURIComponent(id)}&limit=1`
    );
    const current = rows[0];
    if (!current) throw new NotFoundError('Referral record not found.');

    const currentStore = normalizeStoreId(String(current.store_id ?? 'spexsy-kengeri'));
    if (!allowed.has(currentStore)) {
      throw new ForbiddenError(`Access denied for store: ${currentStore}`);
    }
    const targetStore = input.storeId ? normalizeStoreId(input.storeId) : currentStore;
    if (!allowed.has(targetStore)) {
      throw new ForbiddenError(`Access denied for store: ${targetStore}`);
    }

    const now = new Date().toISOString();
    const updated = await this.db.update<Record<string, unknown>>(
      'referrals',
      `id=eq.${encodeURIComponent(id)}`,
      {
        status: input.status,
        store_id: targetStore,
        verified_purchase_ref: input.verifiedPurchaseRef?.trim() ?? current.verified_purchase_ref ?? null,
        verified_purchase_id: input.verifiedPurchaseId ?? current.verified_purchase_id ?? null,
        reward_note: input.rewardNote?.trim() ?? current.reward_note,
        staff_notes: input.staffNotes?.trim() ?? current.staff_notes ?? null,
        verified_by_staff: staffId,
        verified_by_staff_id: staffId,
        updated_at: now,
      }
    );

    await this.logAudit(staffId, targetStore, 'referral.updated', 'referrals', id);

    const cust = await this.customers.findById(String(current.referrer_customer_id));
    const custMap = cust
      ? new Map([[cust.customerId, { name: cust.fullName, mobileMasked: this.customers.toPublicProfile(cust).mobileMasked }]])
      : undefined;
    return this.mapReferral(updated[0] ?? current, custMap);
  }

  private mapFeedback(
    row: Record<string, unknown>,
    custMap?: Map<string, string>
  ): VisitFeedbackRecord {
    const cid = String(row.customer_id);
    const resolved = Boolean(row.callback_resolved);
    const rawStatus = row.status ? String(row.status) : resolved ? 'resolved' : 'open';
    return {
      id: String(row.id),
      customerId: cid,
      customerName: row.customer_name ? String(row.customer_name) : custMap?.get(cid) || 'SPEXSY Member',
      appointmentId: row.appointment_id ? String(row.appointment_id) : undefined,
      storeId: normalizeStoreId(String(row.store_id ?? 'spexsy-kengeri')),
      visitRef: row.visit_ref ? String(row.visit_ref) : undefined,
      rating: Number(row.rating),
      comment: String(row.comment ?? ''),
      callbackRequested: Boolean(row.callback_requested),
      callbackResolved: resolved,
      status: rawStatus as VisitFeedbackStatus,
      staffNotes: row.staff_notes ? String(row.staff_notes) : undefined,
      resolvedByStaffId: row.resolved_by_staff_id ? String(row.resolved_by_staff_id) : undefined,
      resolvedAt: row.resolved_at ? String(row.resolved_at) : undefined,
      createdAt: String(row.created_at ?? new Date().toISOString()),
    };
  }

  async listCustomerFeedback(customerId: string): Promise<VisitFeedbackRecord[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'visit_feedback',
      `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
    );
    return rows.map((row) => this.mapFeedback(row));
  }

  async createCustomerFeedback(
    customerId: string,
    input: CreateCustomerFeedbackInput
  ): Promise<VisitFeedbackRecord> {
    const customer = await this.customers.findById(customerId);
    if (!customer) throw new NotFoundError('Customer profile not found.');
    const rating = Math.round(Number(input.rating));
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new ValidationError('Rating must be between 1 and 5.');
    }
    const storeId = normalizeStoreId(input.storeId);
    const id = randomUUID();
    const now = new Date().toISOString();
    const inserted = await this.db.insert<Record<string, unknown>>('visit_feedback', {
      id,
      customer_id: customerId,
      customer_name: customer.fullName,
      appointment_id: input.appointmentId || null,
      store_id: storeId,
      visit_ref: input.visitRef?.trim() || null,
      rating,
      comment: input.comment.trim(),
      callback_requested: Boolean(input.callbackRequested),
      callback_resolved: !input.callbackRequested,
      status: 'open',
      created_at: now,
    });
    return this.mapFeedback(inserted[0] ?? {
      id,
      customer_id: customerId,
      customer_name: customer.fullName,
      store_id: storeId,
      rating,
      comment: input.comment.trim(),
      callback_requested: Boolean(input.callbackRequested),
      callback_resolved: !input.callbackRequested,
      status: 'open',
      created_at: now,
    });
  }

  async listStaffFeedback(
    allowedStoreIds: string[],
    query: PaginationQuery & { callbackOnly?: boolean }
  ): Promise<PaginatedEngagementResult<VisitFeedbackRecord>> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreId(s)));
    const requestedStore = query.storeId ? normalizeStoreId(query.storeId) : null;
    if (requestedStore && !allowed.has(requestedStore)) {
      throw new ForbiddenError(`Access denied for store: ${requestedStore}`);
    }

    const [rows, custRows] = await Promise.all([
      this.listRows('visit_feedback', 'order=created_at.desc'),
      this.listRows('customers', 'select=id,full_name'),
    ]);
    const custMap = new Map<string, string>();
    for (const c of custRows) {
      custMap.set(String(c.id), String(c.full_name ?? 'SPEXSY Member'));
    }

    const search = (query.search || '').trim().toLowerCase();
    const mapped = rows
      .map((r) => this.mapFeedback(r, custMap))
      .filter((f) => {
        if (!allowed.has(normalizeStoreId(f.storeId))) return false;
        if (requestedStore && normalizeStoreId(f.storeId) !== requestedStore) return false;
        if (query.status && f.status !== query.status) return false;
        if (query.callbackOnly && !f.callbackRequested) return false;
        if (
          search &&
          !`${f.customerName} ${f.comment} ${f.visitRef || ''}`.toLowerCase().includes(search)
        ) {
          return false;
        }
        return true;
      });
    return paginateItems(mapped, query);
  }

  async updateStaffFeedback(
    id: string,
    staffId: string,
    allowedStoreIds: string[],
    input: UpdateStaffFeedbackInput
  ): Promise<VisitFeedbackRecord> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreId(s)));
    const rows = await this.db.select<Record<string, unknown>>(
      'visit_feedback',
      `id=eq.${encodeURIComponent(id)}&limit=1`
    );
    const current = rows[0];
    if (!current) throw new NotFoundError('Feedback record not found.');
    const storeId = normalizeStoreId(String(current.store_id ?? 'spexsy-kengeri'));
    if (!allowed.has(storeId)) {
      throw new ForbiddenError(`Access denied for store: ${storeId}`);
    }

    const resolved =
      input.callbackResolved !== undefined
        ? input.callbackResolved
        : Boolean(current.callback_resolved);
    const status = input.status ?? (resolved ? 'resolved' : (String(current.status || 'open') as VisitFeedbackStatus));
    const now = new Date().toISOString();

    const updated = await this.db.update<Record<string, unknown>>(
      'visit_feedback',
      `id=eq.${encodeURIComponent(id)}`,
      {
        callback_resolved: resolved,
        status,
        staff_notes: input.staffNotes?.trim() ?? current.staff_notes ?? null,
        resolved_by_staff_id: resolved || status === 'resolved' ? staffId : current.resolved_by_staff_id ?? null,
        resolved_at: resolved || status === 'resolved' ? now : current.resolved_at ?? null,
      }
    );

    await this.logAudit(staffId, storeId, 'feedback.updated', 'visit_feedback', id);

    return this.mapFeedback(updated[0] ?? current);
  }

  private mapEnquiry(row: Record<string, unknown>): StaffEnquiryRecord {
    return {
      id: String(row.id),
      customerId: row.customer_id ? String(row.customer_id) : undefined,
      storeId: row.store_id ? normalizeStoreId(String(row.store_id)) : undefined,
      customerName: String(row.customer_name ?? ''),
      contact: String(row.contact ?? ''),
      topic: String(row.topic ?? ''),
      message: String(row.message ?? ''),
      status: (row.status as EnquiryStatus) || 'open',
      staffNotes: row.staff_notes ? String(row.staff_notes) : undefined,
      repliedByStaffId: row.replied_by_staff_id ? String(row.replied_by_staff_id) : undefined,
      repliedAt: row.replied_at ? String(row.replied_at) : undefined,
      createdAt: String(row.created_at ?? new Date().toISOString()),
    };
  }

  async listStaffEnquiries(
    allowedStoreIds: string[],
    query: PaginationQuery
  ): Promise<PaginatedEngagementResult<StaffEnquiryRecord>> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreId(s)));
    const requestedStore = query.storeId ? normalizeStoreId(query.storeId) : null;
    if (requestedStore && !allowed.has(requestedStore)) {
      throw new ForbiddenError(`Access denied for store: ${requestedStore}`);
    }

    const rows = await this.listRows('customer_enquiries', 'order=created_at.desc');
    const search = (query.search || '').trim().toLowerCase();
    const mapped = rows
      .map((r) => this.mapEnquiry(r))
      .filter((e) => {
        if (e.storeId && !allowed.has(normalizeStoreId(e.storeId))) return false;
        if (requestedStore && e.storeId && normalizeStoreId(e.storeId) !== requestedStore) {
          return false;
        }
        if (query.status && e.status !== query.status) return false;
        if (
          search &&
          !`${e.customerName} ${e.contact} ${e.topic} ${e.message}`.toLowerCase().includes(search)
        ) {
          return false;
        }
        return true;
      });
    return paginateItems(mapped, query);
  }

  async updateStaffEnquiry(
    id: string,
    staffId: string,
    allowedStoreIds: string[],
    input: UpdateStaffEnquiryInput
  ): Promise<StaffEnquiryRecord> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreId(s)));
    const rows = await this.db.select<Record<string, unknown>>(
      'customer_enquiries',
      `id=eq.${encodeURIComponent(id)}&limit=1`
    );
    const current = rows[0];
    if (!current) throw new NotFoundError('Enquiry record not found.');

    const rawStore = current.store_id ? normalizeStoreId(String(current.store_id)) : undefined;
    if (rawStore && !allowed.has(rawStore)) {
      throw new ForbiddenError(`Access denied for store: ${rawStore}`);
    }
    const auditStore = rawStore || normalizeStoreId(allowedStoreIds[0]);
    const now = new Date().toISOString();
    const updated = await this.db.update<Record<string, unknown>>(
      'customer_enquiries',
      `id=eq.${encodeURIComponent(id)}`,
      {
        status: input.status,
        staff_notes: input.staffNotes?.trim() ?? current.staff_notes ?? null,
        replied_by_staff_id: staffId,
        replied_at: now,
        updated_at: now,
      }
    );

    await this.logAudit(staffId, auditStore, 'enquiry.updated', 'customer_enquiries', id);

    return this.mapEnquiry(updated[0] ?? current);
  }

  async getEngagementAnalytics(allowedStoreIds: string[]): Promise<EngagementAnalyticsSummary> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreId(s)));
    const [custRows, purchaseRows, bdayRows, refRows, fbRows, enqRows] = await Promise.all([
      this.listRows('customers', 'select=id,preferred_store_id&account_status=neq.deleted'),
      this.listRows('verified_purchases', 'select=store_id,amount_paise'),
      this.listRows('birthday_privileges', `select=store_id,status&benefit_year=eq.${new Date().getUTCFullYear()}`),
      this.listRows('referrals', 'select=store_id,status'),
      this.listRows('visit_feedback', 'select=store_id,rating,callback_requested,callback_resolved'),
      this.listRows('customer_enquiries', 'select=store_id,status'),
    ]);

    const customers = custRows.filter((c) => allowed.has(normalizeStoreId(String(c.preferred_store_id ?? 'spexsy-kengeri'))));
    const purchases = purchaseRows.filter((p) => allowed.has(normalizeStoreId(String(p.store_id ?? 'spexsy-kengeri'))));
    const bdays = bdayRows.filter((b) => allowed.has(normalizeStoreId(String(b.store_id ?? 'spexsy-kengeri'))));
    const refs = refRows.filter((r) => allowed.has(normalizeStoreId(String(r.store_id ?? 'spexsy-kengeri'))));
    const fbs = fbRows.filter((f) => allowed.has(normalizeStoreId(String(f.store_id ?? 'spexsy-kengeri'))));
    const enqs = enqRows.filter((e) => !e.store_id || allowed.has(normalizeStoreId(String(e.store_id))));

    const ratingSum = fbs.reduce((s, f) => s + Number(f.rating ?? 0), 0);
    return {
      totalCustomers: customers.length,
      totalVerifiedPurchases: purchases.length,
      totalVerifiedRevenuePaise: purchases.reduce((s, p) => s + Number(p.amount_paise ?? 0), 0),
      birthdayPrivileges: {
        eligible: bdays.filter((b) => b.status === 'eligible').length,
        claimed: bdays.filter((b) => b.status === 'claimed').length,
        redeemed: bdays.filter((b) => b.status === 'redeemed').length,
      },
      referrals: {
        invited: refs.filter((r) => r.status === 'invited').length,
        visitedStudio: refs.filter((r) => r.status === 'visited_studio').length,
        verified: refs.filter((r) => r.status === 'verified').length,
        rejectedAbuse: refs.filter((r) => r.status === 'rejected_abuse').length,
      },
      feedback: {
        total: fbs.length,
        openCallbacks: fbs.filter((f) => Boolean(f.callback_requested) && !Boolean(f.callback_resolved)).length,
        averageRating: fbs.length > 0 ? Number((ratingSum / fbs.length).toFixed(2)) : 0,
      },
      openEnquiries: enqs.filter((e) => e.status === 'open').length,
    };
  }
}
