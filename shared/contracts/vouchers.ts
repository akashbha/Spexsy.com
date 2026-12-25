export type VoucherStatus = 'ACTIVE' | 'REDEEMED' | 'EXPIRED' | 'CANCELLED';

export interface WelcomeVoucherConfig {
  enabled: boolean;
  discountAmountPaise: number;
  minPurchasePaise: number;
  validityDays: number;
  eligibleStoreIds: string[];
  eligibleCategories: string[];
  popupEnabled: boolean;
  popupDismissalHours: number;
  updatedAt: string;
  updatedByStaffId?: string;
}

export interface UpdateWelcomeVoucherConfigInput {
  enabled?: boolean;
  discountAmountPaise?: number;
  minPurchasePaise?: number;
  validityDays?: number;
  eligibleStoreIds?: string[];
  eligibleCategories?: string[];
  popupEnabled?: boolean;
  popupDismissalHours?: number;
}

export interface IssuedVoucher {
  id: string;
  displayCode: string;
  qrToken: string;
  customerId: string;
  voucherType: 'WELCOME_500';
  discountAmountPaise: number;
  minPurchasePaise: number;
  eligibleStoreIds: string[];
  eligibleCategories: string[];
  status: VoucherStatus;
  issuedAt: string;
  expiresAt: string;
  redeemedAt?: string;
  redeemedStoreId?: string;
  redeemedByStaffId?: string;
  invoiceReference?: string;
  eligibleBillPaise?: number;
  finalPayablePaise?: number;
}

export interface VoucherEligibilityResult {
  eligible: boolean;
  reason:
    | 'ELIGIBLE'
    | 'ALREADY_CLAIMED_ACTIVE'
    | 'ALREADY_REDEEMED'
    | 'EXPIRED_LIFETIME_USED'
    | 'PROGRAM_DISABLED';
  existingVoucher: IssuedVoucher | null;
  config: WelcomeVoucherConfig;
}

export interface VoucherRedemptionRecord {
  id: string;
  voucherId: string;
  displayCode: string;
  customerId: string;
  storeId: string;
  staffId: string;
  purchaseCategory: string;
  eligibleBillPaise: number;
  discountAppliedPaise: number;
  finalPayablePaise: number;
  invoiceReference: string;
  redeemedAt: string;
}

export interface StaffVoucherValidationResult {
  valid: boolean;
  reason?: string;
  voucher: {
    id: string;
    displayCode: string;
    status: VoucherStatus;
    discountAmountPaise: number;
    minPurchasePaise: number;
    issuedAt: string;
    expiresAt: string;
    eligibleStoreIds: string[];
    eligibleCategories: string[];
    customerNameMasked: string;
    customerMobileMasked: string;
  };
}

export interface VoucherAnalyticsSummary {
  totalIssued: number;
  activeCount: number;
  redeemedCount: number;
  expiredCount: number;
  cancelledCount: number;
  redemptionRatePercent: number;
  totalDiscountPaise: number;
  byStore: Record<string, { redeemedCount: number; totalDiscountPaise: number }>;
}
