import type {
  IssuedVoucher,
  UpdateWelcomeVoucherConfigInput,
  VoucherAnalyticsSummary,
  VoucherRedemptionRecord,
  WelcomeVoucherConfig,
} from '../../../shared/contracts/vouchers.js';

export interface VoucherRepository {
  getConfig(): Promise<WelcomeVoucherConfig>;
  updateConfig(
    patch: UpdateWelcomeVoucherConfigInput,
    staffId: string
  ): Promise<WelcomeVoucherConfig>;

  findById(id: string): Promise<IssuedVoucher | null>;
  findByCodeOrToken(codeOrToken: string): Promise<IssuedVoucher | null>;
  findWelcomeVoucherByCustomerId(customerId: string): Promise<IssuedVoucher | null>;
  listByCustomerId(customerId: string): Promise<IssuedVoucher[]>;
  listAll(status?: string): Promise<IssuedVoucher[]>;

  claimWelcomeVoucher(customerId: string): Promise<{
    voucher: IssuedVoucher;
    alreadyExisted: boolean;
  }>;

  redeemVoucher(params: {
    codeOrToken: string;
    storeId: string;
    staffId: string;
    purchaseCategory: string;
    eligibleBillPaise: number;
    invoiceReference: string;
  }): Promise<{ voucher: IssuedVoucher; redemption: VoucherRedemptionRecord }>;

  listRedemptions(storeIds?: string[]): Promise<VoucherRedemptionRecord[]>;
  getSummary(storeIds?: string[]): Promise<VoucherAnalyticsSummary>;
}
