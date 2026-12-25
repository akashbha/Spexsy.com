import type {
  IssuedVoucher,
  StaffVoucherValidationResult,
  UpdateWelcomeVoucherConfigInput,
  VoucherAnalyticsSummary,
  VoucherEligibilityResult,
  VoucherRedemptionRecord,
  WelcomeVoucherConfig,
} from '../../shared/contracts/vouchers';
import { apiRequest } from './apiClient';

export const voucherApi = {
  async getPublicConfig(): Promise<{ config: WelcomeVoucherConfig }> {
    const res = await apiRequest<{ config: WelcomeVoucherConfig }>(
      '/api/v1/vouchers/welcome/config'
    );
    return res.data;
  },

  async getWelcomeEligibility(): Promise<VoucherEligibilityResult> {
    const res = await apiRequest<VoucherEligibilityResult>(
      '/api/v1/customers/me/vouchers/welcome/eligibility'
    );
    return res.data;
  },

  async claimWelcomeVoucher(): Promise<{
    voucher: IssuedVoucher;
    alreadyExisted: boolean;
  }> {
    const res = await apiRequest<{
      voucher: IssuedVoucher;
      alreadyExisted: boolean;
    }>('/api/v1/customers/me/vouchers/welcome/claim', {
      method: 'POST',
      body: {},
    });
    return res.data;
  },

  async getMyWelcomeVoucher(): Promise<{ voucher: IssuedVoucher | null }> {
    const res = await apiRequest<{ voucher: IssuedVoucher | null }>(
      '/api/v1/customers/me/vouchers/welcome'
    );
    return res.data;
  },

  async staffValidateVoucher(codeOrToken: string): Promise<StaffVoucherValidationResult> {
    const res = await apiRequest<StaffVoucherValidationResult>(
      '/api/v1/staff/vouchers/validate',
      { method: 'POST', body: { codeOrToken } }
    );
    return res.data;
  },

  async staffRedeemVoucher(input: {
    codeOrToken: string;
    storeId: string;
    purchaseCategory: string;
    eligibleBillPaise: number;
    invoiceReference: string;
  }): Promise<{ voucher: IssuedVoucher; redemption: VoucherRedemptionRecord }> {
    const res = await apiRequest<{
      voucher: IssuedVoucher;
      redemption: VoucherRedemptionRecord;
    }>('/api/v1/staff/vouchers/redeem', {
      method: 'POST',
      body: input,
    });
    return res.data;
  },

  async staffGetSummary(): Promise<{ summary: VoucherAnalyticsSummary }> {
    const res = await apiRequest<{ summary: VoucherAnalyticsSummary }>(
      '/api/v1/staff/vouchers/summary'
    );
    return res.data;
  },

  async adminUpdateConfig(
    patch: UpdateWelcomeVoucherConfigInput
  ): Promise<{ config: WelcomeVoucherConfig }> {
    const res = await apiRequest<{ config: WelcomeVoucherConfig }>(
      '/api/v1/staff/rewards/config',
      { method: 'PATCH', body: patch }
    );
    return res.data;
  },
};
