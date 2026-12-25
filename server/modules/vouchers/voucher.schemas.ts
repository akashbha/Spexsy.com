import { z } from 'zod';
import { VERIFIED_STORE_IDS } from '../../authorization/permissions.js';

export const validateVoucherSchema = z.object({
  codeOrToken: z.string().trim().min(4, 'Voucher code or QR token is required.').max(120),
});

export const redeemVoucherSchema = z.object({
  codeOrToken: z.string().trim().min(4, 'Voucher code or QR token is required.').max(120),
  storeId: z.enum(VERIFIED_STORE_IDS),
  purchaseCategory: z.string().trim().min(2, 'Purchase category is required.').max(80),
  eligibleBillPaise: z.number().int().positive('Eligible bill amount must be positive.'),
  invoiceReference: z.string().trim().min(2, 'Invoice reference is required.').max(80),
});

export const updateVoucherConfigSchema = z
  .object({
    enabled: z.boolean().optional(),
    discountAmountPaise: z.number().int().positive().max(500000).optional(),
    minPurchasePaise: z.number().int().positive().max(5000000).optional(),
    validityDays: z.number().int().min(1).max(365).optional(),
    eligibleStoreIds: z.array(z.enum(VERIFIED_STORE_IDS)).min(1).optional(),
    eligibleCategories: z.array(z.string().trim().min(1)).min(1).optional(),
    popupEnabled: z.boolean().optional(),
    popupDismissalHours: z.number().int().min(1).max(168).optional(),
  })
  .strict();
