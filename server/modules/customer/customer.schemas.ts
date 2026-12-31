import { z } from 'zod';
import { VERIFIED_STORE_IDS } from '../../authorization/permissions.js';

const storeIdSchema = z.enum(VERIFIED_STORE_IDS);

export const updateCustomerProfileSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120).optional(),
    birthMonth: z.string().trim().min(1).max(20).optional(),
    preferredStoreId: storeIdSchema.optional(),
    mobileNumber: z
      .string()
      .trim()
      .regex(/^(?:\+91[\s-]?)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.')
      .optional(),
  })
  .strict();

export const createAddressSchema = z
  .object({
    label: z.string().trim().min(2, 'Address label is required.').max(40),
    recipientName: z.string().trim().min(2, 'Recipient name is required.').max(120),
    contactNumber: z
      .string()
      .trim()
      .regex(/^(?:\+91[\s-]?)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.'),
    addressLine: z.string().trim().min(5, 'Address line is required.').max(250),
    landmark: z.string().trim().max(120).optional(),
    locality: z.string().trim().min(2, 'Locality is required.').max(120),
    city: z.string().trim().min(2, 'City is required.').max(80),
    state: z.string().trim().min(2, 'State is required.').max(80),
    pinCode: z
      .string()
      .trim()
      .regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit Indian PIN code.'),
    isDefault: z.boolean().optional(),
  })
  .strict();

export const updateAddressSchema = createAddressSchema.partial().strict();

export const preferredStoreSchema = z
  .object({
    preferredStoreId: storeIdSchema,
  })
  .strict();

export const addWishlistItemSchema = z
  .object({
    productId: z.string().trim().min(1, 'Product ID is required.').max(120),
  })
  .strict();

export const updatePreferencesSchema = z
  .object({
    appointmentReminders: z.boolean().optional(),
    serviceUpdates: z.boolean().optional(),
    eyeCareReminders: z.boolean().optional(),
    promotionalSms: z.boolean().optional(),
    promotionalEmail: z.boolean().optional(),
    whatsappUpdates: z.boolean().optional(),
  })
  .strict();

export const createDeletionRequestSchema = z
  .object({
    confirm: z.literal(true, {
      error: 'Explicit confirmation is required to submit an account deletion request.',
    }),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();
