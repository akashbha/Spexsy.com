import { createHash, randomUUID } from 'node:crypto';
import type {
  AdminCustomerRecord,
  BirthdayPrivilegeRecord,
  CreateCustomerFeedbackInput,
  CreateCustomerReferralInput,
  CreateVerifiedPurchaseInput,
  EngagementAnalyticsSummary,
  PaginatedEngagementResult,
  PaginationQuery,
  StaffEnquiryRecord,
  StaffReferralRecord,
  UpdateBirthdayPrivilegeInput,
  UpdateStaffEnquiryInput,
  UpdateStaffFeedbackInput,
  UpdateStaffReferralInput,
  VerifiedPurchaseRecord,
  VisitFeedbackRecord,
} from '../../../shared/contracts/adminEngagement.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import { normalizeIndianMobile } from '../../modules/auth/auth.schemas.js';
import type { CustomerRepository } from '../interfaces/CustomerRepository.js';
import type { StaffRepository } from '../interfaces/StaffRepository.js';
import type { EngagementRepository } from '../interfaces/EngagementRepository.js';
import type { LoyaltyRepository } from '../interfaces/LoyaltyRepository.js';
import type { MemoryEnquiryRepository } from './MemoryEnquiryRepository.js';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export function normalizeStoreIdValue(storeId?: string | null): 'spexsy-kengeri' | 'spexsy-mallathalli' {
  if (storeId && storeId.includes('mallathalli')) return 'spexsy-mallathalli';
  return 'spexsy-kengeri';
}

function parseMonthNumber(birthMonth?: string): number {
  if (!birthMonth) return 10;
  const n = Number(birthMonth);
  if (Number.isInteger(n) && n >= 1 && n <= 12) return n;
  const idx = MONTH_NAMES.findIndex((m) => m.toLowerCase() === birthMonth.trim().toLowerCase());
  return idx >= 0 ? idx + 1 : 10;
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

function hashMobileForReferral(mobile: string): string {
  return createHash('sha256').update(`spexsy-ref:${mobile}`).digest('hex');
}

function maskMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, '');
  if (digits.length < 4) return '******';
  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

export class MemoryEngagementRepository implements EngagementRepository {
  private readonly purchases: VerifiedPurchaseRecord[] = [];
  private readonly birthdays = new Map<string, BirthdayPrivilegeRecord>();
  private readonly referrals: StaffReferralRecord[] = [];
  private readonly referralHashes = new Set<string>();
  private readonly feedback: VisitFeedbackRecord[] = [];

  constructor(
    private readonly customers: CustomerRepository,
    private readonly loyalty: LoyaltyRepository,
    private readonly staff: StaffRepository,
    private readonly enquiries: MemoryEnquiryRepository
  ) {}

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
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreIdValue(s)));
    const allCustomers = await this.customers.listAll();
    const search = (query.search || '').trim().toLowerCase();
    const requestedStore = query.storeId ? normalizeStoreIdValue(query.storeId) : null;

    if (requestedStore && !allowed.has(requestedStore)) {
      throw new ForbiddenError(`Access denied for store: ${requestedStore}`);
    }

    const mapped: AdminCustomerRecord[] = [];
    for (const rec of allCustomers) {
      const storeId = normalizeStoreIdValue(rec.preferredStoreId);
      if (!allowed.has(storeId)) continue;
      if (requestedStore && storeId !== requestedStore) continue;

      const pub = this.customers.toPublicProfile(rec);
      const custPurchases = this.purchases.filter((p) => p.customerId === rec.customerId);
      const wallet = await this.loyalty.getWallet(rec.customerId);

      if (
        search &&
        !`${pub.fullName} ${pub.email} ${pub.mobileMasked} ${rec.customerId}`
          .toLowerCase()
          .includes(search)
      ) {
        continue;
      }

      mapped.push({
        customerId: pub.customerId,
        fullName: pub.fullName,
        mobileMasked: pub.mobileMasked,
        email: pub.email,
        preferredStoreId: storeId,
        birthMonth: pub.birthMonth,
        mobileVerified: pub.mobileVerified,
        emailVerified: pub.emailVerified,
        registeredAt: pub.registeredAt,
        verifiedPurchasesCount: custPurchases.length,
        totalPurchasePaise: custPurchases.reduce((sum, p) => sum + (p.amountPaise ?? 0), 0),
        coinBalance: wallet.balance,
      });
    }

    return paginateItems(mapped, query);
  }

  async listCustomerPurchases(customerId: string): Promise<VerifiedPurchaseRecord[]> {
    return this.purchases
      .filter((p) => p.customerId === customerId)
      .sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt));
  }

  async listStaffPurchases(
    allowedStoreIds: string[],
    query: PaginationQuery & { customerId?: string }
  ): Promise<PaginatedEngagementResult<VerifiedPurchaseRecord>> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreIdValue(s)));
    const requestedStore = query.storeId ? normalizeStoreIdValue(query.storeId) : null;
    if (requestedStore && !allowed.has(requestedStore)) {
      throw new ForbiddenError(`Access denied for store: ${requestedStore}`);
    }
    const search = (query.search || '').trim().toLowerCase();
    const filtered = this.purchases
      .filter((p) => {
        const s = normalizeStoreIdValue(p.storeId);
        if (!allowed.has(s)) return false;
        if (requestedStore && s !== requestedStore) return false;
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
      })
      .sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt));
    return paginateItems(filtered, query);
  }

  async createVerifiedPurchase(
    staffId: string,
    input: CreateVerifiedPurchaseInput
  ): Promise<VerifiedPurchaseRecord> {
    const customer = await this.customers.findById(input.customerId);
    if (!customer) {
      throw new NotFoundError('Customer profile not found.');
    }
    const storeId = normalizeStoreIdValue(input.storeId);
    const now = new Date().toISOString();
    const record: VerifiedPurchaseRecord = {
      id: randomUUID(),
      referenceCode: `SPX-PUR-${randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`,
      customerId: customer.customerId,
      customerName: customer.fullName,
      customerMobileMasked: this.customers.toPublicProfile(customer).mobileMasked,
      storeId,
      billReference: input.billReference?.trim() || undefined,
      amountPaise:
        input.amountPaise !== undefined && Number.isFinite(input.amountPaise)
          ? Math.max(0, Math.round(input.amountPaise))
          : undefined,
      summary: input.summary.trim(),
      category: input.category?.trim() || 'optical_eyewear',
      notes: input.notes?.trim() || undefined,
      verifiedByStaffId: staffId,
      verifiedAt: now,
      createdAt: now,
    };
    this.purchases.unshift(record);
    const refSummary = await this.loyalty.getReferrals(customer.customerId);
    refSummary.membership = {
      memberCode: refSummary.membership?.memberCode || `SPX-${customer.customerId.slice(-6).toUpperCase()}`,
      joinedAt: refSummary.membership?.joinedAt || customer.createdAtIso,
      hasVerifiedPurchase: true,
    };
    await this.logAudit(staffId, storeId, 'verified_purchase.logged', 'verified_purchases', record.id);
    return record;
  }

  private async ensureBirthdayRecord(customerId: string): Promise<BirthdayPrivilegeRecord> {
    const year = new Date().getUTCFullYear();
    const key = `${customerId}:${year}`;
    const existing = this.birthdays.get(key);
    if (existing) return existing;

    const customer = await this.customers.findById(customerId);
    if (!customer) throw new NotFoundError('Customer profile not found.');
    const now = new Date().toISOString();
    const created: BirthdayPrivilegeRecord = {
      id: randomUUID(),
      customerId: customer.customerId,
      customerName: customer.fullName,
      customerMobileMasked: this.customers.toPublicProfile(customer).mobileMasked,
      benefitYear: year,
      birthMonth: parseMonthNumber(customer.birthMonth),
      storeId: normalizeStoreIdValue(customer.preferredStoreId),
      referenceCode: `SPX-BDAY-${year}-${customer.customerId.replace(/[^a-zA-Z0-9]/g, '').slice(-5).toUpperCase()}`,
      status: 'eligible',
      benefitDescription:
        'Complimentary birthday month eye care privilege & optical benefit at SPEXSY Kengeri or Mallathalli.',
      createdAt: now,
      updatedAt: now,
    };
    this.birthdays.set(key, created);
    return created;
  }

  async claimCustomerBirthdayBenefit(customerId: string): Promise<BirthdayPrivilegeRecord> {
    const customer = await this.customers.findById(customerId);
    if (!customer) throw new NotFoundError('Customer profile not found.');
    if (!customer.birthMonth) {
      throw new ValidationError('Add your birth month in Profile Settings before claiming your birthday privilege.');
    }
    const existing = await this.ensureBirthdayRecord(customerId);
    if (existing.status === 'redeemed' || existing.status === 'revoked' || existing.status === 'expired') {
      return existing;
    }
    if (existing.status === 'claimed') return existing;

    const now = new Date().toISOString();
    const updated: BirthdayPrivilegeRecord = {
      ...existing,
      status: 'claimed',
      claimedAt: now,
      updatedAt: now,
    };
    this.birthdays.set(`${customerId}:${updated.benefitYear}`, updated);
    const loyaltyBday = await this.loyalty.getBirthdayBenefit(customerId);
    loyaltyBday.eligible = true;
    loyaltyBday.claimed = true;
    loyaltyBday.redeemed = false;
    loyaltyBday.reference = updated.referenceCode;
    return updated;
  }

  async listStaffBirthdayPrivileges(
    allowedStoreIds: string[],
    query: PaginationQuery & { month?: number; year?: number }
  ): Promise<PaginatedEngagementResult<BirthdayPrivilegeRecord>> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreIdValue(s)));
    const requestedStore = query.storeId ? normalizeStoreIdValue(query.storeId) : null;
    if (requestedStore && !allowed.has(requestedStore)) {
      throw new ForbiddenError(`Access denied for store: ${requestedStore}`);
    }
    const allCustomers = await this.customers.listAll();
    for (const c of allCustomers) {
      if (c.birthMonth) {
        await this.ensureBirthdayRecord(c.customerId);
      }
    }
    const search = (query.search || '').trim().toLowerCase();
    const filtered = [...this.birthdays.values()]
      .filter((b) => {
        const s = normalizeStoreIdValue(b.storeId);
        if (!allowed.has(s)) return false;
        if (requestedStore && s !== requestedStore) return false;
        if (query.status && b.status !== query.status) return false;
        if (query.month && b.birthMonth !== query.month) return false;
        if (query.year && b.benefitYear !== query.year) return false;
        if (
          search &&
          !`${b.customerName} ${b.referenceCode} ${b.customerMobileMasked}`
            .toLowerCase()
            .includes(search)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return paginateItems(filtered, query);
  }

  async updateStaffBirthdayPrivilege(
    id: string,
    staffId: string,
    allowedStoreIds: string[],
    input: UpdateBirthdayPrivilegeInput
  ): Promise<BirthdayPrivilegeRecord> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreIdValue(s)));
    const entry = [...this.birthdays.entries()].find(([, v]) => v.id === id);
    if (!entry) throw new NotFoundError('Birthday privilege record not found.');
    const [key, current] = entry;
    const currentStore = normalizeStoreIdValue(current.storeId);
    if (!allowed.has(currentStore)) {
      throw new ForbiddenError(`Access denied for store: ${currentStore}`);
    }
    const targetStore = input.storeId ? normalizeStoreIdValue(input.storeId) : currentStore;
    if (!allowed.has(targetStore)) {
      throw new ForbiddenError(`Access denied for store: ${targetStore}`);
    }
    const now = new Date().toISOString();
    const updated: BirthdayPrivilegeRecord = {
      ...current,
      status: input.status,
      redeemedStoreId: input.status === 'redeemed' ? targetStore : current.redeemedStoreId,
      redeemedAt: input.status === 'redeemed' ? now : current.redeemedAt,
      claimedAt: input.status === 'claimed' && !current.claimedAt ? now : current.claimedAt,
      billReference: input.billReference?.trim() || current.billReference,
      processedByStaffId: staffId,
      notes: input.notes?.trim() ?? current.notes,
      updatedAt: now,
    };
    this.birthdays.set(key, updated);
    const loyaltyBday = await this.loyalty.getBirthdayBenefit(current.customerId);
    loyaltyBday.eligible = updated.status !== 'revoked' && updated.status !== 'expired';
    loyaltyBday.claimed = updated.status === 'claimed' || updated.status === 'redeemed';
    loyaltyBday.redeemed = updated.status === 'redeemed';
    loyaltyBday.reference = updated.referenceCode;
    await this.logAudit(staffId, targetStore, 'birthday_privilege.updated', 'birthday_privileges', updated.id);
    return updated;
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
    const hash = hashMobileForReferral(normalizedFriendMobile);
    if (this.referralHashes.has(hash)) {
      throw new ValidationError('This friend has already been referred.');
    }

    const now = new Date().toISOString();
    const summary = await this.loyalty.getReferrals(customerId);
    const storeId = normalizeStoreIdValue(input.storeId || customer.preferredStoreId);
    const rec: StaffReferralRecord = {
      id: randomUUID(),
      referrerCustomerId: customerId,
      referrerName: customer.fullName,
      referrerMobileMasked: this.customers.toPublicProfile(customer).mobileMasked,
      referralCode: summary.referralCode,
      friendName: input.friendName.trim(),
      friendContactMasked: maskMobile(normalizedFriendMobile),
      status: 'invited',
      storeId,
      rewardNote: 'Subject to friend in-store purchase verification at SPEXSY.',
      createdAt: now,
      updatedAt: now,
    };
    this.referrals.unshift(rec);
    this.referralHashes.add(hash);
    summary.referrals.unshift({
      id: rec.id,
      referredName: rec.friendName,
      status: 'PENDING',
      createdAt: rec.createdAt,
    });
    return rec;
  }

  async listStaffReferrals(
    allowedStoreIds: string[],
    query: PaginationQuery
  ): Promise<PaginatedEngagementResult<StaffReferralRecord>> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreIdValue(s)));
    const requestedStore = query.storeId ? normalizeStoreIdValue(query.storeId) : null;
    if (requestedStore && !allowed.has(requestedStore)) {
      throw new ForbiddenError(`Access denied for store: ${requestedStore}`);
    }
    const search = (query.search || '').trim().toLowerCase();
    const filtered = this.referrals.filter((r) => {
      const s = normalizeStoreIdValue(r.storeId);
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
    return paginateItems(filtered, query);
  }

  async updateStaffReferral(
    id: string,
    staffId: string,
    allowedStoreIds: string[],
    input: UpdateStaffReferralInput
  ): Promise<StaffReferralRecord> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreIdValue(s)));
    const idx = this.referrals.findIndex((r) => r.id === id);
    if (idx === -1) throw new NotFoundError('Referral record not found.');
    const current = this.referrals[idx];
    const currentStore = normalizeStoreIdValue(current.storeId);
    if (!allowed.has(currentStore)) {
      throw new ForbiddenError(`Access denied for store: ${currentStore}`);
    }
    const targetStore = input.storeId ? normalizeStoreIdValue(input.storeId) : currentStore;
    if (!allowed.has(targetStore)) {
      throw new ForbiddenError(`Access denied for store: ${targetStore}`);
    }

    const updated: StaffReferralRecord = {
      ...current,
      status: input.status,
      storeId: targetStore,
      verifiedPurchaseRef: input.verifiedPurchaseRef?.trim() || current.verifiedPurchaseRef,
      verifiedPurchaseId: input.verifiedPurchaseId || current.verifiedPurchaseId,
      rewardNote: input.rewardNote?.trim() || current.rewardNote,
      staffNotes: input.staffNotes?.trim() ?? current.staffNotes,
      verifiedByStaffId: staffId,
      updatedAt: new Date().toISOString(),
    };
    this.referrals[idx] = updated;

    const statusToCustomer: Record<
      StaffReferralRecord['status'],
      'PENDING' | 'REGISTERED' | 'QUALIFIED' | 'REJECTED'
    > = {
      invited: 'PENDING',
      visited_studio: 'REGISTERED',
      verified: 'QUALIFIED',
      rejected_abuse: 'REJECTED',
    };
    const summary = await this.loyalty.getReferrals(current.referrerCustomerId);
    const refEntry = summary.referrals.find((item) => item.id === id);
    if (refEntry) {
      refEntry.status = statusToCustomer[updated.status];
    }

    await this.logAudit(staffId, targetStore, 'referral.updated', 'referrals', updated.id);
    return updated;
  }

  async listCustomerFeedback(customerId: string): Promise<VisitFeedbackRecord[]> {
    return this.feedback.filter((f) => f.customerId === customerId);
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
    const storeId = normalizeStoreIdValue(input.storeId);
    const record: VisitFeedbackRecord = {
      id: randomUUID(),
      customerId,
      customerName: customer.fullName,
      appointmentId: input.appointmentId,
      storeId,
      visitRef: input.visitRef?.trim() || undefined,
      rating,
      comment: input.comment.trim(),
      callbackRequested: Boolean(input.callbackRequested),
      callbackResolved: !input.callbackRequested,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    this.feedback.unshift(record);
    return record;
  }

  async listStaffFeedback(
    allowedStoreIds: string[],
    query: PaginationQuery & { callbackOnly?: boolean }
  ): Promise<PaginatedEngagementResult<VisitFeedbackRecord>> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreIdValue(s)));
    const requestedStore = query.storeId ? normalizeStoreIdValue(query.storeId) : null;
    if (requestedStore && !allowed.has(requestedStore)) {
      throw new ForbiddenError(`Access denied for store: ${requestedStore}`);
    }
    const search = (query.search || '').trim().toLowerCase();
    const filtered = this.feedback.filter((f) => {
      const s = normalizeStoreIdValue(f.storeId);
      if (!allowed.has(s)) return false;
      if (requestedStore && s !== requestedStore) return false;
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
    return paginateItems(filtered, query);
  }

  async updateStaffFeedback(
    id: string,
    staffId: string,
    allowedStoreIds: string[],
    input: UpdateStaffFeedbackInput
  ): Promise<VisitFeedbackRecord> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreIdValue(s)));
    const idx = this.feedback.findIndex((f) => f.id === id);
    if (idx === -1) throw new NotFoundError('Feedback record not found.');
    const current = this.feedback[idx];
    const storeId = normalizeStoreIdValue(current.storeId);
    if (!allowed.has(storeId)) {
      throw new ForbiddenError(`Access denied for store: ${storeId}`);
    }
    const resolved =
      input.callbackResolved !== undefined ? input.callbackResolved : current.callbackResolved;
    const status = input.status ?? (resolved ? 'resolved' : current.status);
    const now = new Date().toISOString();
    const updated: VisitFeedbackRecord = {
      ...current,
      callbackResolved: resolved,
      status,
      staffNotes: input.staffNotes?.trim() ?? current.staffNotes,
      resolvedByStaffId: resolved || status === 'resolved' ? staffId : current.resolvedByStaffId,
      resolvedAt: resolved || status === 'resolved' ? now : current.resolvedAt,
    };
    this.feedback[idx] = updated;
    await this.logAudit(staffId, storeId, 'feedback.updated', 'visit_feedback', updated.id);
    return updated;
  }

  async listStaffEnquiries(
    allowedStoreIds: string[],
    query: PaginationQuery
  ): Promise<PaginatedEngagementResult<StaffEnquiryRecord>> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreIdValue(s)));
    const requestedStore = query.storeId ? normalizeStoreIdValue(query.storeId) : null;
    if (requestedStore && !allowed.has(requestedStore)) {
      throw new ForbiddenError(`Access denied for store: ${requestedStore}`);
    }
    const search = (query.search || '').trim().toLowerCase();
    const rows = this.enquiries.listRawRecords();
    const mapped: StaffEnquiryRecord[] = rows
      .filter((e) => {
        if (e.storeId && !allowed.has(normalizeStoreIdValue(e.storeId))) return false;
        if (requestedStore && e.storeId && normalizeStoreIdValue(e.storeId) !== requestedStore) {
          return false;
        }
        if (query.status && e.status !== query.status) return false;
        if (
          search &&
          !`${e.name} ${e.mobileNumber} ${e.email || ''} ${e.category} ${e.message}`
            .toLowerCase()
            .includes(search)
        ) {
          return false;
        }
        return true;
      })
      .map((e) => ({
        id: e.id,
        storeId: e.storeId,
        customerName: e.name,
        contact: e.email ? `${e.mobileNumber} · ${e.email}` : e.mobileNumber,
        topic: e.category,
        message: e.message,
        status: e.status,
        staffNotes: e.staffNotes,
        repliedByStaffId: e.repliedByStaffId,
        repliedAt: e.repliedAt,
        createdAt: e.createdAt,
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return paginateItems(mapped, query);
  }

  async updateStaffEnquiry(
    id: string,
    staffId: string,
    allowedStoreIds: string[],
    input: UpdateStaffEnquiryInput
  ): Promise<StaffEnquiryRecord> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreIdValue(s)));
    const rec = this.enquiries.listRawRecords().find((r) => r.id === id);
    if (!rec) throw new NotFoundError('Enquiry record not found.');
    const storeId = rec.storeId ? normalizeStoreIdValue(rec.storeId) : allowedStoreIds[0] || 'spexsy-kengeri';
    if (rec.storeId && !allowed.has(normalizeStoreIdValue(rec.storeId))) {
      throw new ForbiddenError(`Access denied for store: ${rec.storeId}`);
    }
    rec.status = input.status;
    if (input.staffNotes !== undefined) rec.staffNotes = input.staffNotes.trim();
    rec.repliedByStaffId = staffId;
    rec.repliedAt = new Date().toISOString();

    await this.logAudit(staffId, normalizeStoreIdValue(storeId), 'enquiry.updated', 'customer_enquiries', rec.id);

    return {
      id: rec.id,
      storeId: rec.storeId,
      customerName: rec.name,
      contact: rec.email ? `${rec.mobileNumber} · ${rec.email}` : rec.mobileNumber,
      topic: rec.category,
      message: rec.message,
      status: rec.status,
      staffNotes: rec.staffNotes,
      repliedByStaffId: rec.repliedByStaffId,
      repliedAt: rec.repliedAt,
      createdAt: rec.createdAt,
    };
  }

  async getEngagementAnalytics(allowedStoreIds: string[]): Promise<EngagementAnalyticsSummary> {
    const allowed = new Set(allowedStoreIds.map((s) => normalizeStoreIdValue(s)));
    const customers = (await this.customers.listAll()).filter((c) =>
      allowed.has(normalizeStoreIdValue(c.preferredStoreId))
    );
    const purchases = this.purchases.filter((p) => allowed.has(normalizeStoreIdValue(p.storeId)));
    const bdays = [...this.birthdays.values()].filter((b) =>
      allowed.has(normalizeStoreIdValue(b.storeId))
    );
    const refs = this.referrals.filter((r) => allowed.has(normalizeStoreIdValue(r.storeId)));
    const fbs = this.feedback.filter((f) => allowed.has(normalizeStoreIdValue(f.storeId)));
    const enqs = this.enquiries
      .listRawRecords()
      .filter((e) => !e.storeId || allowed.has(normalizeStoreIdValue(e.storeId)));

    const ratingSum = fbs.reduce((s, f) => s + f.rating, 0);
    return {
      totalCustomers: customers.length,
      totalVerifiedPurchases: purchases.length,
      totalVerifiedRevenuePaise: purchases.reduce((s, p) => s + (p.amountPaise ?? 0), 0),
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
        openCallbacks: fbs.filter((f) => f.callbackRequested && !f.callbackResolved).length,
        averageRating: fbs.length > 0 ? Number((ratingSum / fbs.length).toFixed(2)) : 0,
      },
      openEnquiries: enqs.filter((e) => e.status === 'open').length,
    };
  }
}
