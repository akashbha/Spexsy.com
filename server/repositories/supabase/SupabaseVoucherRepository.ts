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
      customerId: String(row.customer_id),
      code: String(row.voucher_code ?? row.code ?? ''),
      qrToken: String(row.qr_opaque_token ?? row.qr_token ?? ''),
      discountAmountInr: Math.round(amountPaise / 100),
      minPurchaseInr: Math.round(minPurchasePaise / 100),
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
    } as unknown as IssuedVoucher;
  }

  private mapRedemption(row: Record<string, unknown>): VoucherRedemptionRecord {
    return {
      id: String(row.id),
      voucherId: String(row.voucher_id),
      customerId: String(row.customer_id),
      storeId: String(row.store_id),
      staffId: String(row.verified_by_staff_id ?? row.verified_by_staff ?? ''),
      staffName: String(row.verified_by_staff ?? ''),
      invoiceReference: row.bill_reference ? String(row.bill_reference) : '',
      billAmountPaise: Number(row.bill_amount_paise ?? 0),
      discountAppliedPaise: Number(row.discount_applied_paise ?? 50000),
      redeemedAt: String(row.redeemed_at ?? new Date().toISOString()),
    } as unknown as VoucherRedemptionRecord;
  }

  async getConfig(): Promise<WelcomeVoucherConfig> {
    const rows = await this.db.select<Record<string, unknown>>(
      'reward_configurations',
      'id=eq.1&limit=1'
    );
    const r = rows[0];
    return {
      discountAmountPaise: Number(r?.welcome_voucher_amount_paise ?? 50000),
      minPurchasePaise: Number(r?.welcome_voucher_min_bill_paise ?? 200000),
      validityDays: Number(r?.welcome_voucher_validity_days ?? 30),
      enabled: Boolean(r?.welcome_voucher_enabled ?? true),
    } as unknown as WelcomeVoucherConfig;
  }

  async updateConfig(
    patch: UpdateWelcomeVoucherConfigInput,
    _staffId: string
  ): Promise<WelcomeVoucherConfig> {
    return { ...(await this.getConfig()), ...patch };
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
    const q = status ? `status=eq.${encodeURIComponent(status.toLowerCase())}` : '';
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
      p_voucher_code: (target as unknown as { code: string }).code,
      p_store_id: toDbStoreId(params.storeId),
      p_staff_id: params.staffId,
      p_bill_reference: params.invoiceReference,
      p_bill_amount_paise: params.eligibleBillPaise,
    });
    const updatedVoucher = await this.findById(target.id);
    const redemptionRows = await this.db.select<Record<string, unknown>>(
      'voucher_redemptions',
      `id=eq.${encodeURIComponent(redemptionId)}&limit=1`
    );
    return {
      voucher: updatedVoucher ?? target,
      redemption: redemptionRows[0]
        ? this.mapRedemption(redemptionRows[0])
        : ({
            id: redemptionId,
            invoiceReference: params.invoiceReference,
            storeId: params.storeId,
            staffId: params.staffId,
          } as unknown as VoucherRedemptionRecord),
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
    return {
      totalIssued: all.length,
      activeCount: all.filter((v) => v.status === 'ACTIVE').length,
      redeemedCount: redemptions.length,
      expiredCount: all.filter((v) => v.status === 'EXPIRED').length,
    } as unknown as VoucherAnalyticsSummary;
  }
}
