import { z } from 'zod';

export const addCartItemSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1),
  eyeSelection: z.enum(['both', 'left', 'right', 'none']).default('none'),
  prescriptionSummary: z.string().max(120).optional(),
  quantity: z.number().int().min(1).max(20).default(1),
  idempotencyKey: z.string().max(100).optional(),
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(20),
});
