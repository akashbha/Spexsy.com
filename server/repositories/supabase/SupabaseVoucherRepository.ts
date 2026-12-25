import crypto from 'node:crypto';
import type {
  IssuedVoucher,
  UpdateWelcomeVoucherConfigInput,
  VoucherAnalyticsSummary,
  VoucherRedemptionRecord,
  WelcomeVoucherConfig,
} from '../../../shared/contracts/vouchers.js';
import type { VoucherRepository } from '../interfaces/VoucherRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseVoucherRepository implements VoucherRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  async getConfig(): Promise<WelcomeVoucherConfig> {
    return {
      discountAmountPaise: 50000,
      minPurchasePaise: 200000,
      validityDays: 30,
      enabled: true,
    } as unknown as WelcomeVoucherConfig;
  }

  async updateConfig(
    patch: UpdateWelcomeVoucherConfigInput,
    _staffId: string
  ): Promise<WelcomeVoucherConfig> {
    return { ...(await this.getConfig()), ...patch };
  }

  async findById(id: string): Promise<IssuedVoucher | null> {
    const rows = await this.db.select<IssuedVoucher>(
      'welcome_vouchers',
      `id=eq.${encodeURIComponent(id)}&limit=1`
    );
    return rows[0] ?? null;
  }

  async findByCodeOrToken(codeOrToken: string): Promise<IssuedVoucher | null> {
    const rows = await this.db.select<IssuedVoucher>(
      'welcome_vouchers',
      `or=(code.eq.${encodeURIComponent(codeOrToken)},qr_token.eq.${encodeURIComponent(codeOrToken)})&limit=1`
    );
    return rows[0] ?? null;
  }

  async findWelcomeVoucherByCustomerId(customerId: string): Promise<IssuedVoucher | null> {
    const rows = await this.db.select<IssuedVoucher>(
      'welcome_vouchers',
      `customer_id=eq.${encodeURIComponent(customerId)}&limit=1`
    );
    return rows[0] ?? null;
  }

  async listByCustomerId(customerId: string): Promise<IssuedVoucher[]> {
    return this.db.select<IssuedVoucher>(
      'welcome_vouchers',
      `customer_id=eq.${encodeURIComponent(customerId)}`
    );
  }

  async listAll(status?: string): Promise<IssuedVoucher[]> {
    const q = status ? `status=eq.${encodeURIComponent(status)}` : '';
    return this.db.select<IssuedVoucher>('welcome_vouchers', q);
  }

  async claimWelcomeVoucher(
    customerId: string
  ): Promise<{ voucher: IssuedVoucher; alreadyExisted: boolean }> {
    const existing = await this.findWelcomeVoucherByCustomerId(customerId);
    if (existing) return { voucher: existing, alreadyExisted: true };
    const id = `vch-${crypto.randomUUID().slice(0, 8)}`;
    const code = `SPX-VCH-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const qrToken = `spxv1_${crypto.randomUUID().replace(/-/g, '')}`;
    const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
    const rows = await this.db.insert<IssuedVoucher>('welcome_vouchers', {
      id,
      customer_id: customerId,
      code,
      qr_token: qrToken,
      discount_amount_inr: 500,
      min_purchase_inr: 2000,
      status: 'ACTIVE',
      expires_at: expiresAt,
    });
    return { voucher: rows[0], alreadyExisted: false };
  }

  async redeemVoucher(params: {
    codeOrToken: string;
    storeId: string;
    staffId: string;
    purchaseCategory: string;
    eligibleBillPaise: number;
    invoiceReference: string;
  }): Promise<{ voucher: IssuedVoucher; redemption: VoucherRedemptionRecord }> {
    const rows = await this.db.update<IssuedVoucher>(
      'welcome_vouchers',
      `or=(code.eq.${encodeURIComponent(params.codeOrToken)},qr_token.eq.${encodeURIComponent(params.codeOrToken)})`,
      {
        status: 'REDEEMED',
        redeemed_by_staff_id: params.staffId,
        redeemed_store_id: params.storeId,
        redeemed_bill_amount_inr: Math.round(params.eligibleBillPaise / 100),
        redeemed_at: new Date().toISOString(),
      }
    );
    return {
      voucher: rows[0],
      redemption: {
        id: crypto.randomUUID(),
        invoiceReference: params.invoiceReference,
        storeId: params.storeId,
        staffId: params.staffId,
      } as unknown as VoucherRedemptionRecord,
    };
  }

  async listRedemptions(_storeIds?: string[]): Promise<VoucherRedemptionRecord[]> {
    return [];
  }

  async getSummary(_storeIds?: string[]): Promise<VoucherAnalyticsSummary> {
    const all = await this.listAll();
    return { totalIssued: all.length } as unknown as VoucherAnalyticsSummary;
  }
}
