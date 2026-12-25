import { z } from 'zod';
import { VERIFIED_STORE_IDS } from '../../authorization/permissions.js';

export const createFrameRequestSchema = z.object({
  productId: z.string().trim().min(1, 'Product ID is required.').max(120),
  variantId: z.string().trim().min(1, 'Variant ID is required.').max(120),
  storeId: z.enum(VERIFIED_STORE_IDS),
  customerNotes: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().trim().min(4).max(120).optional(),
});

export const updateFrameRequestStatusSchema = z.object({
  status: z.enum([
    'RECEIVED',
    'UNDER_REVIEW',
    'AVAILABLE_AT_STORE',
    'CUSTOMER_CONTACTED',
    'COMPLETED',
    'UNAVAILABLE',
    'CANCELLED',
  ]),
  customerMessage: z.string().trim().max(300).optional(),
});

export const assignFrameRequestSchema = z.object({
  assignedStaffId: z.string().trim().min(1, 'Staff ID is required.'),
});

export const addInternalNoteSchema = z.object({
  note: z.string().trim().min(2, 'Note cannot be empty.').max(500),
});
