import type {
  IssuedVoucher,
  UpdateWelcomeVoucherConfigInput,
  VoucherAnalyticsSummary,
  VoucherRedemptionRecord,
  WelcomeVoucherConfig,
} from '../../../shared/contracts/vouchers.js';
import { NotFoundError } from '../../errors/AppError.js';
import type { VoucherRepository } from '../interfaces/VoucherRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

function mapVoucherStatus(raw: unknown): IssuedVoucher['status'] {
  const s = String(raw ?? 'available').toLowerCase();
  if (s === 'redeemed') return 'REDEEMED';
  if (s === 'expired') return 'EXPIRED';
  if (s === 'cancelled') return 'CANCELLED';
  return 'ACTIVE';
}

function toDbStoreId(storeId: string): string {
  if (storeId === 'kengeri') return 'spexsy-kengeri';
  if (storeId === 'mallathalli') return 'spexsy-mallathalli';
  return storeId;
}

export class SupabaseVoucherRepository implements VoucherRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  private mapVoucher(row: Record<string, unknown>): IssuedVoucher {
    const amountPaise = Number(row.amount_paise ?? Number(row.amount_inr ?? 500) * 100);
    const minPurchasePaise = Number(row.min_bill_paise ?? 200000);
    return {
      id: String(row.id),
      displayCode: String(row.voucher_code ?? row.code ?? ''),
      qrToken: String(row.qr_opaque_token ?? row.qr_token ?? ''),
      customerId: String(row.customer_id),
      voucherType: 'WELCOME_500',
      discountAmountPaise: amountPaise,
      minPurchasePaise,
      eligibleStoreIds: ['kengeri', 'mallathalli'],
      eligibleCategories: ['spectacles', 'sunglasses', 'computer-glasses', 'kids-eyewear'],
      status: mapVoucherStatus(row.status),
      issuedAt: String(row.issued_at ?? row.created_at ?? new Date().toISOString()),
      expiresAt: String(row.expires_at ?? new Date().toISOString()),
      redeemedAt: row.redeemed_at ? String(row.redeemed_at) : undefined,
      redeemedStoreId: row.redeemed_store_id ? String(row.redeemed_store_id) : undefined,
      redeemedByStaffId: row.redeemed_by_staff_id
        ? String(row.redeemed_by_staff_id)
        : row.redeemed_by_staff
          ? String(row.redeemed_by_staff)
          : undefined,
    };
  }

  private mapRedemption(
    row: Record<string, unknown>,
    displayCode = ''
  ): VoucherRedemptionRecord {
    const eligibleBillPaise = Number(row.bill_amount_paise ?? 0);
    const discountAppliedPaise = Number(row.discount_applied_paise ?? 50000);
    return {
      id: String(row.id),
      voucherId: String(row.voucher_id),
      displayCode,
      customerId: String(row.customer_id),
      storeId: String(row.store_id),
      staffId: String(row.verified_by_staff_id ?? row.verified_by_staff ?? ''),
      purchaseCategory: 'spectacles',
      eligibleBillPaise,
      discountAppliedPaise,
      finalPayablePaise: Math.max(0, eligibleBillPaise - discountAppliedPaise),
      invoiceReference: row.bill_reference ? String(row.bill_reference) : '',
      redeemedAt: String(row.redeemed_at ?? new Date().toISOString()),
    };
  }

  async getConfig(): Promise<WelcomeVoucherConfig> {
    const rows = await this.db.select<Record<string, unknown>>(
      'reward_configurations',
      'id=eq.1&limit=1'
    );
    const r = rows[0];
    return {
      enabled: Boolean(r?.welcome_voucher_enabled ?? true),
      discountAmountPaise: Number(r?.welcome_voucher_amount_paise ?? 50000),
      minPurchasePaise: Number(r?.welcome_voucher_min_bill_paise ?? 200000),
      validityDays: Number(r?.welcome_voucher_validity_days ?? 30),
      eligibleStoreIds: ['kengeri', 'mallathalli'],
      eligibleCategories: ['spectacles', 'sunglasses', 'computer-glasses', 'kids-eyewear'],
      popupEnabled: true,
      popupDismissalHours: 24,
      updatedAt: String(r?.updated_at ?? new Date().toISOString()),
      updatedByStaffId: r?.updated_by_staff_id ? String(r.updated_by_staff_id) : undefined,
    };
  }

  async updateConfig(
    patch: UpdateWelcomeVoucherConfigInput,
    staffId: string
  ): Promise<WelcomeVoucherConfig> {
    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
      updated_by_staff_id: staffId,
    };
    if (patch.enabled !== undefined) payload.welcome_voucher_enabled = patch.enabled;
    if (patch.discountAmountPaise !== undefined) {
      payload.welcome_voucher_amount_paise = patch.discountAmountPaise;
    }
    if (patch.minPurchasePaise !== undefined) {
      payload.welcome_voucher_min_bill_paise = patch.minPurchasePaise;
    }
    if (patch.validityDays !== undefined) {
      payload.welcome_voucher_validity_days = patch.validityDays;
    }
    await this.db.update('reward_configurations', 'id=eq.1', payload);
    return this.getConfig();
  }

  async findById(id: string): Promise<IssuedVoucher | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'welcome_vouchers',
      `id=eq.${encodeURIComponent(id)}&limit=1`
    );
    return rows[0] ? this.mapVoucher(rows[0]) : null;
  }

  async findByCodeOrToken(codeOrToken: string): Promise<IssuedVoucher | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'welcome_vouchers',
      `or=(voucher_code.eq.${encodeURIComponent(codeOrToken)},qr_opaque_token.eq.${encodeURIComponent(codeOrToken)})&limit=1`
    );
    return rows[0] ? this.mapVoucher(rows[0]) : null;
  }

  async findWelcomeVoucherByCustomerId(customerId: string): Promise<IssuedVoucher | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'welcome_vouchers',
      `customer_id=eq.${encodeURIComponent(customerId)}&limit=1`
    );
    return rows[0] ? this.mapVoucher(rows[0]) : null;
  }

  async listByCustomerId(customerId: string): Promise<IssuedVoucher[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'welcome_vouchers',
      `customer_id=eq.${encodeURIComponent(customerId)}`
    );
    return rows.map((r) => this.mapVoucher(r));
  }

  async listAll(status?: string): Promise<IssuedVoucher[]> {
    const dbStatus =
      status === 'ACTIVE'
        ? 'available'
        : status === 'REDEEMED'
          ? 'redeemed'
          : status === 'EXPIRED'
            ? 'expired'
            : status?.toLowerCase();
    const q = dbStatus ? `status=eq.${encodeURIComponent(dbStatus)}` : '';
    const rows = await this.db.select<Record<string, unknown>>('welcome_vouchers', q);
    return rows.map((r) => this.mapVoucher(r));
  }

  async claimWelcomeVoucher(
    customerId: string
  ): Promise<{ voucher: IssuedVoucher; alreadyExisted: boolean }> {
    const existing = await this.findWelcomeVoucherByCustomerId(customerId);
    if (existing) return { voucher: existing, alreadyExisted: true };
    const row = await this.db.rpc<Record<string, unknown>>('issue_welcome_voucher_atomic', {
      p_customer_id: customerId,
    });
    return { voucher: this.mapVoucher(row), alreadyExisted: false };
  }

  async redeemVoucher(params: {
    codeOrToken: string;
    storeId: string;
    staffId: string;
    purchaseCategory: string;
    eligibleBillPaise: number;
    invoiceReference: string;
  }): Promise<{ voucher: IssuedVoucher; redemption: VoucherRedemptionRecord }> {
    const target = await this.findByCodeOrToken(params.codeOrToken);
    if (!target) {
      throw new NotFoundError('Welcome voucher not found.');
    }
    const redemptionId = await this.db.rpc<string>('redeem_welcome_voucher_atomic', {
      p_voucher_code: target.displayCode,
      p_store_id: toDbStoreId(params.storeId),
      p_staff_id: params.staffId,
      p_bill_reference: params.invoiceReference,
      p_bill_amount_paise: params.eligibleBillPaise,
    });
    const updatedVoucher = (await this.findById(target.id)) ?? target;
    const redemptionRows = await this.db.select<Record<string, unknown>>(
      'voucher_redemptions',
      `id=eq.${encodeURIComponent(redemptionId)}&limit=1`
    );
    return {
      voucher: updatedVoucher,
      redemption: redemptionRows[0]
        ? this.mapRedemption(redemptionRows[0], target.displayCode)
        : {
            id: redemptionId,
            voucherId: target.id,
            displayCode: target.displayCode,
            customerId: target.customerId,
            storeId: params.storeId,
            staffId: params.staffId,
            purchaseCategory: params.purchaseCategory,
            eligibleBillPaise: params.eligibleBillPaise,
            discountAppliedPaise: target.discountAmountPaise,
            finalPayablePaise: Math.max(0, params.eligibleBillPaise - target.discountAmountPaise),
            invoiceReference: params.invoiceReference,
            redeemedAt: new Date().toISOString(),
          },
    };
  }

  async listRedemptions(storeIds?: string[]): Promise<VoucherRedemptionRecord[]> {
    let q = 'order=redeemed_at.desc';
    if (storeIds && storeIds.length > 0) {
      const mapped = storeIds.map((s) => encodeURIComponent(toDbStoreId(s))).join(',');
      q = `store_id=in.(${mapped})&${q}`;
    }
    const rows = await this.db.select<Record<string, unknown>>('voucher_redemptions', q);
    return rows.map((r) => this.mapRedemption(r));
  }

  async getSummary(storeIds?: string[]): Promise<VoucherAnalyticsSummary> {
    const [all, redemptions] = await Promise.all([
      this.listAll(),
      this.listRedemptions(storeIds),
    ]);
    const totalIssued = all.length;
    const activeCount = all.filter((v) => v.status === 'ACTIVE').length;
    const redeemedCount = redemptions.length;
    const expiredCount = all.filter((v) => v.status === 'EXPIRED').length;
    const cancelledCount = all.filter((v) => v.status === 'CANCELLED').length;
    const totalDiscountPaise = redemptions.reduce((sum, r) => sum + r.discountAppliedPaise, 0);
    const byStore: Record<string, { redeemedCount: number; totalDiscountPaise: number }> = {};
    for (const r of redemptions) {
      if (!byStore[r.storeId]) byStore[r.storeId] = { redeemedCount: 0, totalDiscountPaise: 0 };
      byStore[r.storeId].redeemedCount += 1;
      byStore[r.storeId].totalDiscountPaise += r.discountAppliedPaise;
    }
    return {
      totalIssued,
      activeCount,
      redeemedCount,
      expiredCount,
      cancelledCount,
      redemptionRatePercent: totalIssued > 0 ? Math.round((redeemedCount / totalIssued) * 100) : 0,
      totalDiscountPaise,
      byStore,
    };
  }
}
