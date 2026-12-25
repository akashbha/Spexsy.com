import type { PublicProduct, PublicProductVariant } from './api.js';

export type SpectacleAvailabilityStatus = 'available' | 'unavailable' | 'unknown';

export type SpectaclePublicationStatus = 'draft' | 'published' | 'inactive' | 'archived';

export interface StaffSpectacleProduct extends PublicProduct {
  sku: string;
  brand: string;
  publicationStatus: SpectaclePublicationStatus;
  isActive: boolean;
  isArchived: boolean;
  images: string[];
  /** storeId -> variantId -> status */
  storeAvailability: Record<string, Record<string, SpectacleAvailabilityStatus>>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSpectacleProductInput {
  name: string;
  subtitle?: string;
  sku: string;
  slug: string;
  brand?: string;
  category: PublicProduct['category'];
  collections: string[];
  shape: string;
  material: string;
  weightGrams?: number;
  dimensions?: {
    lensMm: number;
    bridgeMm: number;
    templeMm: number;
  };
  fitSize?: PublicProduct['fitSize'];
  faceShapes?: string[];
  styleTags?: string[];
  usageTags?: string[];
  lensCompatibility?: string[];
  description: string;
  careNote?: string;
  featured?: boolean;
  publicationStatus?: SpectaclePublicationStatus;
  isActive?: boolean;
  images?: string[];
  variants: PublicProductVariant[];
}

export type UpdateSpectacleProductInput = Partial<CreateSpectacleProductInput>;

export interface UpdateSpectacleAvailabilityInput {
  storeId: string;
  variantId: string;
  status: 'available' | 'unavailable';
}

export type ContactLensReplacementSchedule =
  | 'Daily Disposable'
  | 'Bi-Weekly'
  | 'Monthly'
  | 'Quarterly'
  | 'Yearly';

export type ContactLensType =
  | 'Spherical'
  | 'Toric (Astigmatism)'
  | 'Multifocal'
  | 'Color Cosmetic';

export interface ContactLensVariant {
  id: string;
  sku: string;
  label: string;
  power: string;
  cylinder?: string;
  axis?: string;
  addition?: string;
  colorName?: string;
}

export interface ContactLensProduct {
  id: string;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  category: 'Contact Lenses';
  description: string;
  images: string[];
  packSize: string;
  replacementSchedule: ContactLensReplacementSchedule;
  lensType: ContactLensType;
  powerOptions: string[];
  cylinderOptions?: string[];
  axisOptions?: string[];
  additionOptions?: string[];
  baseCurve: string;
  diameter: string;
  colorOptions?: string[];
  prescriptionRequired: boolean;
  sellingPricePaise: number;
  isActive: boolean;
  isArchived: boolean;
  variants: ContactLensVariant[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateContactLensInput {
  name: string;
  slug: string;
  sku: string;
  brand: string;
  description: string;
  images?: string[];
  packSize: string;
  replacementSchedule: ContactLensReplacementSchedule;
  lensType: ContactLensType;
  powerOptions: string[];
  cylinderOptions?: string[];
  axisOptions?: string[];
  additionOptions?: string[];
  baseCurve: string;
  diameter: string;
  colorOptions?: string[];
  prescriptionRequired?: boolean;
  sellingPricePaise: number;
  isActive?: boolean;
  variants: ContactLensVariant[];
}

export type UpdateContactLensInput = Partial<CreateContactLensInput>;

export type StockMovementType =
  | 'received'
  | 'adjustment'
  | 'damaged'
  | 'returned'
  | 'reserved'
  | 'released';

export interface ContactLensInventoryRecord {
  id: string;
  productId: string;
  variantId: string;
  storeId: string;
  sku: string;
  quantityOnHand: number;
  reservedQuantity: number;
  availableQuantity: number;
  lowStockThreshold: number;
  version: number;
  updatedAt: string;
  updatedByStaffId: string;
}

export interface StockAdjustmentInput {
  productId: string;
  variantId: string;
  storeId: string;
  movementType: StockMovementType;
  quantityDelta: number;
  reason: string;
  idempotencyKey: string;
  expectedVersion?: number;
  lowStockThreshold?: number;
}

export interface StockMovementRecord {
  id: string;
  productId: string;
  variantId: string;
  storeId: string;
  sku: string;
  movementType: StockMovementType;
  quantityDelta: number;
  previousOnHand: number;
  newOnHand: number;
  previousReserved: number;
  newReserved: number;
  reason: string;
  idempotencyKey: string;
  actorStaffId: string;
  createdAt: string;
}
