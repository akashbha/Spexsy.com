import type {
  ContactLensAvailability,
  ContactLensBatch,
  ContactLensBrand,
  ContactLensCategory,
  ContactLensInventory,
  ContactLensInventoryMovement,
  ContactLensProduct,
  ContactLensProductStatus,
  ContactLensType,
  ContactLensVariant,
  ReplacementSchedule,
} from '../../../shared/contracts/contactLenses.js';

export interface ContactLensQueryOptions {
  q?: string;
  category?: string;
  schedule?: ReplacementSchedule;
  lensType?: ContactLensType;
  sort?: 'featured' | 'price-asc' | 'price-desc' | 'name';
  includeUnpublished?: boolean;
}

export interface ContactLensRepository {
  listCategories(includeInactive?: boolean): Promise<ContactLensCategory[]>;
  upsertCategory(input: {
    id?: string;
    name: string;
    slug: string;
    description: string;
    active: boolean;
    sortOrder: number;
  }): Promise<ContactLensCategory>;
  listBrands(includeInactive?: boolean): Promise<ContactLensBrand[]>;
  listProducts(options?: ContactLensQueryOptions): Promise<ContactLensProduct[]>;
  findProductBySlug(slug: string, includeUnpublished?: boolean): Promise<ContactLensProduct | null>;
  findProductById(id: string, includeUnpublished?: boolean): Promise<ContactLensProduct | null>;
  createProduct(
    staffId: string,
    input: {
      name: string;
      slug: string;
      categoryId: string;
      categoryIds?: string[];
      description: string;
      productType: ContactLensType;
      replacementSchedule: ReplacementSchedule;
      packSize: string;
      sellingPricePaise: number;
      mrpPaise?: number;
      featured?: boolean;
      status?: ContactLensProductStatus;
      sku?: string;
      brandId?: string;
      images?: (Omit<ContactLensProduct['images'][number], 'id'> & {id?: string})[];
      lowStockThreshold?: number;
      initialStock?: number;
    }
  ): Promise<ContactLensProduct>;
  updateProduct(
    productId: string,
    patch: {
      categoryId?: string;
      brandId?: string;
      productType?: ContactLensType;
      replacementSchedule?: ReplacementSchedule;
      lowStockThreshold?: number;
      images?: (Omit<ContactLensProduct['images'][number], 'id'> & {id?: string})[];
      name?: string;
      description?: string;
      sellingPricePaise?: number;
      mrpPaise?: number;
      featured?: boolean;
      status?: ContactLensProductStatus;
      packSize?: string;
    }
  ): Promise<ContactLensProduct>;
  adjustInventory(
    sku: string,
    staffId: string,
    input: {
      mode: 'add' | 'reduce' | 'correct' | 'set_availability';
      quantity?: number;
      manualUnavailable?: boolean;
      lowStockThreshold?: number;
      note?: string;
      idempotencyKey?: string;
    }
  ): Promise<ContactLensInventory>;
  listBatches(sku?: string): Promise<ContactLensBatch[]>;
  addBatch(input: {
    sku: string;
    batchNumber: string;
    expiryDateIst: string;
    quantity: number;
  }): Promise<ContactLensBatch>;
  listMovements(sku?: string): Promise<ContactLensInventoryMovement[]>;
  getPublicAvailability(productId: string): Promise<{
    productId: string;
    availability: ContactLensAvailability;
    variants: Array<{ variantId: string; sku: string; label: string; availability: ContactLensAvailability }>;
  } | null>;
  addVariant(
    productId: string,
    staffId: string,
    input: {
      sku: string;
      label: string;
      packSize: string;
      lensColour?: string;
      spherePower?: string;
      cylinderPower?: string;
      axis?: string;
      addPower?: string;
      baseCurve?: string;
      diameter?: string;
      sellingPricePaise: number;
      mrpPaise?: number;
      initialStock?: number;
      lowStockThreshold?: number;
      active?: boolean;
    }
  ): Promise<ContactLensVariant>;
  updateVariant(
    variantId: string,
    patch: {
      label?: string;
      packSize?: string;
      lensColour?: string;
      spherePower?: string;
      cylinderPower?: string;
      axis?: string;
      addPower?: string;
      baseCurve?: string;
      diameter?: string;
      sellingPricePaise?: number;
      mrpPaise?: number;
      lowStockThreshold?: number;
      active?: boolean;
    }
  ): Promise<ContactLensVariant>;
}
