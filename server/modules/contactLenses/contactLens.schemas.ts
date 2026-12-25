import { z } from 'zod';

export const createContactLensProductSchema = z.object({
  name: z.string().min(2).max(120),
  slug: z.string().min(2).max(120).regex(/^[a-z0-9-]+$/),
  categoryId: z.string().min(1),
  categoryIds: z.array(z.string().min(1)).optional(),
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
});

export const updateContactLensProductSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  description: z.string().min(5).max(1000).optional(),
  sellingPricePaise: z.number().int().positive().optional(),
  mrpPaise: z.number().int().positive().optional(),
  featured: z.boolean().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  packSize: z.string().min(1).max(60).optional(),
});

export const adjustContactLensInventorySchema = z.object({
  mode: z.enum(['add', 'reduce', 'correct', 'set_availability']),
  quantity: z.number().int().min(0).optional(),
  manualUnavailable: z.boolean().optional(),
  lowStockThreshold: z.number().int().min(0).optional(),
  note: z.string().max(300).optional(),
  idempotencyKey: z.string().max(100).optional(),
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
