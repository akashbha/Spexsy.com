import { randomBytes, randomUUID } from 'node:crypto';
import type {
  IssuedVoucher,
  UpdateWelcomeVoucherConfigInput,
  VoucherAnalyticsSummary,
  VoucherRedemptionRecord,
  WelcomeVoucherConfig,
} from '../../../shared/contracts/vouchers.js';
import { AppError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import type { VoucherRepository } from '../interfaces/VoucherRepository.js';

function generateDisplayCode(): string {
  const token = randomBytes(6).toString('hex').toUpperCase();
  return `SPX500-${token}`;
}

export class MemoryVoucherRepository implements VoucherRepository {
  private config: WelcomeVoucherConfig = {
    enabled: true,
    discountAmountPaise: 50000, // ₹500
    minPurchasePaise: 200000, // ₹2,000
    validityDays: 30,
    eligibleStoreIds: ['spexsy-kengeri', 'spexsy-mallathalli'],
    eligibleCategories: ['Spectacles', 'Eyeglasses', 'Sunglasses', 'Blue-Cut', 'Kids'],
    popupEnabled: true,
    popupDismissalHours: 24,
    updatedAt: new Date().toISOString(),
  };

  private readonly vouchers: IssuedVoucher[] = [];
  private readonly redemptions: VoucherRedemptionRecord[] = [];
  private readonly redeemingCodes = new Set<string>();

  private refreshExpiration(v: IssuedVoucher): IssuedVoucher {
    if (v.status === 'ACTIVE' && Date.now() > new Date(v.expiresAt).getTime()) {
      v.status = 'EXPIRED';
    }
    return v;
  }

  async getConfig(): Promise<WelcomeVoucherConfig> {
    return {
      ...this.config,
      eligibleStoreIds: [...this.config.eligibleStoreIds],
      eligibleCategories: [...this.config.eligibleCategories],
    };
  }

  async updateConfig(
    patch: UpdateWelcomeVoucherConfigInput,
    staffId: string
  ): Promise<WelcomeVoucherConfig> {
    this.config = {
      ...this.config,
      ...patch,
      updatedAt: new Date().toISOString(),
      updatedByStaffId: staffId,
    };
    return this.getConfig();
  }

  async findById(id: string): Promise<IssuedVoucher | null> {
    const found = this.vouchers.find((v) => v.id === id);
    return found ? { ...this.refreshExpiration(found) } : null;
  }

  async findByCodeOrToken(codeOrToken: string): Promise<IssuedVoucher | null> {
    const needle = codeOrToken.trim();
    const upper = needle.toUpperCase();
    const found = this.vouchers.find(
      (v) => v.displayCode.toUpperCase() === upper || v.qrToken === needle
    );
    return found ? { ...this.refreshExpiration(found) } : null;
  }

  async findWelcomeVoucherByCustomerId(customerId: string): Promise<IssuedVoucher | null> {
    const found = this.vouchers.find(
      (v) => v.customerId === customerId && v.voucherType === 'WELCOME_500'
    );
    return found ? { ...this.refreshExpiration(found) } : null;
  }

  async listByCustomerId(customerId: string): Promise<IssuedVoucher[]> {
    return this.vouchers
      .filter((v) => v.customerId === customerId)
      .map((v) => ({ ...this.refreshExpiration(v) }));
  }

  async listAll(status?: string): Promise<IssuedVoucher[]> {
    return this.vouchers
      .map((v) => ({ ...this.refreshExpiration(v) }))
      .filter((v) => (!status ? true : v.status === status));
  }

  async claimWelcomeVoucher(customerId: string): Promise<{
    voucher: IssuedVoucher;
    alreadyExisted: boolean;
  }> {
    const existing = await this.findWelcomeVoucherByCustomerId(customerId);
    if (existing) {
      return { voucher: existing, alreadyExisted: true };
    }

    if (!this.config.enabled) {
      throw new ValidationError('Welcome voucher program is currently paused.');
    }

    const now = new Date();
    const expires = new Date(now.getTime() + this.config.validityDays * 86400 * 1000);
    const created: IssuedVoucher = {
      id: `vch-${randomUUID()}`,
      displayCode: generateDisplayCode(),
      qrToken: `spxv1_${randomBytes(18).toString('hex')}`,
      customerId,
      voucherType: 'WELCOME_500',
      // Snapshot commercial rules at issuance time
      discountAmountPaise: this.config.discountAmountPaise,
      minPurchasePaise: this.config.minPurchasePaise,
      eligibleStoreIds: [...this.config.eligibleStoreIds],
      eligibleCategories: [...this.config.eligibleCategories],
      status: 'ACTIVE',
      issuedAt: now.toISOString(),
      expiresAt: expires.toISOString(),
    };
    this.vouchers.unshift(created);
    return { voucher: { ...created }, alreadyExisted: false };
  }

  async redeemVoucher(params: {
    codeOrToken: string;
    storeId: string;
    staffId: string;
    purchaseCategory: string;
    eligibleBillPaise: number;
    invoiceReference: string;
  }): Promise<{ voucher: IssuedVoucher; redemption: VoucherRedemptionRecord }> {
    const needle = params.codeOrToken.trim();
    const upper = needle.toUpperCase();
    const target = this.vouchers.find(
      (v) => v.displayCode.toUpperCase() === upper || v.qrToken === needle
    );
    if (!target) {
      throw new NotFoundError('Voucher not found.');
    }

    if (this.redeemingCodes.has(target.id)) {
      throw new AppError(409, 'VALIDATION_ERROR', 'Concurrent redemption in progress.');
    }
    this.redeemingCodes.add(target.id);

    try {
      this.refreshExpiration(target);

      if (target.status === 'REDEEMED') {
        throw new AppError(409, 'VALIDATION_ERROR', 'This voucher has already been redeemed.');
      }
      if (target.status === 'EXPIRED') {
        throw new ValidationError('This voucher has expired and cannot be redeemed.');
      }
      if (target.status === 'CANCELLED') {
        throw new ValidationError('This voucher has been cancelled.');
      }
      if (!target.eligibleStoreIds.includes(params.storeId)) {
        throw new ValidationError('This voucher is not valid at the selected store.');
      }
      if (
        !target.eligibleCategories.some(
          (c) => c.toLowerCase() === params.purchaseCategory.trim().toLowerCase()
        )
      ) {
        throw new ValidationError(
          `Welcome voucher applies only to in-store spectacle purchases (${target.eligibleCategories.join(', ')}).`
        );
      }
      if (params.eligibleBillPaise < target.minPurchasePaise) {
        const minInr = Math.round(target.minPurchasePaise / 100);
        throw new ValidationError(
          `Minimum eligible spectacle purchase is ₹${minInr.toLocaleString('en-IN')}.`
        );
      }

      const nowIso = new Date().toISOString();
      const finalPayablePaise = Math.max(0, params.eligibleBillPaise - target.discountAmountPaise);
      target.status = 'REDEEMED';
      target.redeemedAt = nowIso;
      target.redeemedStoreId = params.storeId;
      target.redeemedByStaffId = params.staffId;
      target.invoiceReference = params.invoiceReference.trim();
      target.eligibleBillPaise = params.eligibleBillPaise;
      target.finalPayablePaise = finalPayablePaise;

      const redemption: VoucherRedemptionRecord = {
        id: `red-${randomUUID()}`,
        voucherId: target.id,
        displayCode: target.displayCode,
        customerId: target.customerId,
        storeId: params.storeId,
        staffId: params.staffId,
        purchaseCategory: params.purchaseCategory.trim(),
        eligibleBillPaise: params.eligibleBillPaise,
        discountAppliedPaise: target.discountAmountPaise,
        finalPayablePaise,
        invoiceReference: params.invoiceReference.trim(),
        redeemedAt: nowIso,
      };
      this.redemptions.unshift(redemption);

      return { voucher: { ...target }, redemption };
    } finally {
      this.redeemingCodes.delete(target.id);
    }
  }

  async listRedemptions(storeIds?: string[]): Promise<VoucherRedemptionRecord[]> {
    return this.redemptions.filter(
      (r) => !storeIds || storeIds.includes(r.storeId)
    );
  }

  async getSummary(storeIds?: string[]): Promise<VoucherAnalyticsSummary> {
    const all = await this.listAll();
    const activeCount = all.filter((v) => v.status === 'ACTIVE').length;
    const redeemedCount = all.filter((v) => v.status === 'REDEEMED').length;
    const expiredCount = all.filter((v) => v.status === 'EXPIRED').length;
    const cancelledCount = all.filter((v) => v.status === 'CANCELLED').length;
    const totalIssued = all.length;

    const scopedRedemptions = await this.listRedemptions(storeIds);
    const byStore: Record<string, { redeemedCount: number; totalDiscountPaise: number }> = {};
    let totalDiscountPaise = 0;

    for (const r of scopedRedemptions) {
      totalDiscountPaise += r.discountAppliedPaise;
      if (!byStore[r.storeId]) {
        byStore[r.storeId] = { redeemedCount: 0, totalDiscountPaise: 0 };
      }
      byStore[r.storeId].redeemedCount += 1;
      byStore[r.storeId].totalDiscountPaise += r.discountAppliedPaise;
    }

    return {
      totalIssued,
      activeCount,
      redeemedCount,
      expiredCount,
      cancelledCount,
      redemptionRatePercent:
        totalIssued > 0 ? Math.round((redeemedCount / totalIssued) * 100) : 0,
      totalDiscountPaise,
      byStore,
    };
  }

  /** Test-only helper to simulate voucher expiration without real waiting */
  expireVoucherForTest(voucherId: string): void {
    const v = this.vouchers.find((item) => item.id === voucherId);
    if (v) {
      v.expiresAt = new Date(Date.now() - 60000).toISOString();
      v.status = 'EXPIRED';
    }
  }
}
