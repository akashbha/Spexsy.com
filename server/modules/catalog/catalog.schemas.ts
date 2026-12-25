import { z } from 'zod';
import { VERIFIED_STORE_IDS } from '../../authorization/permissions.js';

const productVariantSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  hex: z.string().trim().regex(/^#[0-9a-fA-F]{3,8}$/, 'Valid hex color required.'),
  colorFamily: z.string().trim().min(1),
  image: z.string().trim().min(1),
});

export const createSpectacleSchema = z.object({
  name: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().max(160).optional(),
  sku: z.string().trim().min(3).max(60),
  slug: z.string().trim().min(3).max(120).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens.'),
  brand: z.string().trim().max(80).optional(),
  category: z.enum(['Eyeglasses', 'Sunglasses', 'Blue-Cut', 'Kids', 'Contact Lenses']),
  collections: z.array(z.string().trim().min(1)).min(1),
  shape: z.string().trim().min(2),
  material: z.string().trim().min(2),
  weightGrams: z.number().positive().max(200).optional(),
  description: z.string().trim().min(5).max(1000),
  featured: z.boolean().optional(),
  publicationStatus: z.enum(['draft', 'published', 'inactive', 'archived']).optional(),
  isActive: z.boolean().optional(),
  images: z.array(z.string().trim().min(1)).optional(),
  variants: z.array(productVariantSchema).min(1),
});

export const updateSpectacleSchema = createSpectacleSchema.partial();

export const updateSpectacleStatusSchema = z.object({
  publicationStatus: z.enum(['draft', 'published', 'inactive', 'archived']).optional(),
  isActive: z.boolean().optional(),
  isArchived: z.boolean().optional(),
});

export const updateSpectacleFeaturedSchema = z.object({
  featured: z.boolean(),
});

export const addVariantSchema = productVariantSchema;
export const updateVariantSchema = productVariantSchema.partial();

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(60),
});

export const createCollectionSchema = z.object({
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  title: z.string().trim().min(2).max(120),
  kicker: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(500),
  image: z.string().trim().min(1),
});

export const updateSpectacleAvailabilitySchema = z.object({
  storeId: z.enum(VERIFIED_STORE_IDS),
  variantId: z.string().trim().min(1),
  status: z.enum(['available', 'unavailable']),
});

const contactLensVariantSchema = z.object({
  id: z.string().trim().min(1),
  sku: z.string().trim().min(3),
  label: z.string().trim().min(1),
  power: z.string().trim().min(1),
  cylinder: z.string().trim().optional(),
  axis: z.string().trim().optional(),
  addition: z.string().trim().optional(),
  colorName: z.string().trim().optional(),
});

export const createContactLensSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(3).max(120).regex(/^[a-z0-9-]+$/),
  sku: z.string().trim().min(3).max(60),
  brand: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(1000),
  images: z.array(z.string().trim().min(1)).optional(),
  packSize: z.string().trim().min(2),
  replacementSchedule: z.enum(['Daily Disposable', 'Bi-Weekly', 'Monthly', 'Quarterly', 'Yearly']),
  lensType: z.enum(['Spherical', 'Toric (Astigmatism)', 'Multifocal', 'Color Cosmetic']),
  powerOptions: z.array(z.string().trim().min(1)).min(1),
  baseCurve: z.string().trim().min(2),
  diameter: z.string().trim().min(2),
  prescriptionRequired: z.boolean().optional(),
  sellingPricePaise: z.number().int().nonnegative(),
  isActive: z.boolean().optional(),
  variants: z.array(contactLensVariantSchema).min(1),
});

export const updateContactLensSchema = createContactLensSchema.partial();

export const stockAdjustmentSchema = z.object({
  productId: z.string().trim().min(1),
  variantId: z.string().trim().min(1),
  storeId: z.enum(VERIFIED_STORE_IDS),
  movementType: z.enum(['received', 'adjustment', 'damaged', 'returned', 'reserved', 'released']),
  quantityDelta: z.number().int().refine((n) => n !== 0, 'Quantity delta cannot be zero.'),
  reason: z.string().trim().min(2).max(240),
  idempotencyKey: z.string().trim().min(4).max(120),
  expectedVersion: z.number().int().nonnegative().optional(),
  lowStockThreshold: z.number().int().nonnegative().optional(),
});
