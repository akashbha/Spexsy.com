import { z } from 'zod';

const contactLensImageInputSchema = z.object({
  id: z.string().min(1).max(80).optional(),
  url: z.string().min(1).max(500),
  altText: z.string().min(1).max(200),
  isPrimary: z.boolean(),
});

export const createContactLensProductSchema = z.object({
  name: z.string().min(2).max(120),
  slug: z.string().min(2).max(120).regex(/^[a-z0-9-]+$/),
  categoryId: z.string().min(1),
  categoryIds: z.array(z.string().min(1)).optional(),
  brandId: z.string().max(80).optional(),
  description: z.string().min(5).max(1000),
  productType: z.enum(['clear', 'coloured', 'toric', 'multifocal', 'solution', 'accessory']),
  replacementSchedule: z.enum(['daily', 'two-week', 'monthly', 'solution-accessory']),
  packSize: z.string().min(1).max(60),
  sellingPricePaise: z.number().int().positive(),
  mrpPaise: z.number().int().positive().optional(),
  featured: z.boolean().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  sku: z.string().min(3).max(40).optional(),
  initialStock: z.number().int().min(0).optional(),
  lowStockThreshold: z.number().int().min(0).optional(),
  images: z.array(contactLensImageInputSchema).max(10).optional(),
});

export const updateContactLensProductSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  description: z.string().min(5).max(1000).optional(),
  categoryId: z.string().min(1).optional(),
  categoryIds: z.array(z.string().min(1)).optional(),
  brandId: z.string().max(80).optional(),
  productType: z.enum(['clear', 'coloured', 'toric', 'multifocal', 'solution', 'accessory']).optional(),
  replacementSchedule: z.enum(['daily', 'two-week', 'monthly', 'solution-accessory']).optional(),
  sellingPricePaise: z.number().int().positive().optional(),
  mrpPaise: z.number().int().positive().optional(),
  featured: z.boolean().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  packSize: z.string().min(1).max(60).optional(),
  lowStockThreshold: z.number().int().min(0).optional(),
  images: z.array(contactLensImageInputSchema).max(10).optional(),
});

export const adjustContactLensInventorySchema = z
  .object({
    mode: z.enum(['add', 'reduce', 'correct', 'set_availability']),
    quantity: z.number().int().min(0).optional(),
    manualUnavailable: z.boolean().optional(),
    lowStockThreshold: z.number().int().min(0).optional(),
    note: z.string().max(300).optional(),
    idempotencyKey: z.string().max(100).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode === 'add' || data.mode === 'reduce' || data.mode === 'correct') {
      if (typeof data.quantity !== 'number' || !Number.isInteger(data.quantity) || data.quantity < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['quantity'],
          message: 'A non-negative integer quantity is required for this adjustment mode.',
        });
      }
    }
    if (data.mode === 'correct' && (!data.note || data.note.trim().length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['note'],
        message: 'A meaningful reason (at least 3 characters) is required for stock corrections.',
      });
    }
  });

export const addContactLensBatchSchema = z.object({
  sku: z.string().min(3).max(40),
  batchNumber: z.string().min(2).max(60),
  expiryDateIst: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quantity: z.number().int().min(1),
});

export const upsertContactLensCategorySchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2).max(80),
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  description: z.string().min(2).max(300),
  active: z.boolean(),
  sortOrder: z.number().int().min(0),
});

export const createContactLensVariantSchema = z.object({
  sku: z.string().min(3).max(40),
  label: z.string().min(1).max(80),
  packSize: z.string().min(1).max(60),
  lensColour: z.string().max(40).optional(),
  spherePower: z.string().max(20).optional(),
  cylinderPower: z.string().max(20).optional(),
  axis: z.string().max(20).optional(),
  addPower: z.string().max(20).optional(),
  baseCurve: z.string().max(20).optional(),
  diameter: z.string().max(20).optional(),
  sellingPricePaise: z.number().int().positive(),
  mrpPaise: z.number().int().positive().optional(),
  initialStock: z.number().int().min(0).optional(),
  lowStockThreshold: z.number().int().min(0).optional(),
  active: z.boolean().optional(),
});

export const updateContactLensVariantSchema = z.object({
  label: z.string().min(1).max(80).optional(),
  packSize: z.string().min(1).max(60).optional(),
  lensColour: z.string().max(40).optional(),
  spherePower: z.string().max(20).optional(),
  cylinderPower: z.string().max(20).optional(),
  axis: z.string().max(20).optional(),
  addPower: z.string().max(20).optional(),
  baseCurve: z.string().max(20).optional(),
  diameter: z.string().max(20).optional(),
  sellingPricePaise: z.number().int().positive().optional(),
  mrpPaise: z.number().int().positive().optional(),
  lowStockThreshold: z.number().int().min(0).optional(),
  active: z.boolean().optional(),
});
