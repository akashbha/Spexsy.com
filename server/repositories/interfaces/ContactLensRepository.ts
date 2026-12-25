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
      initialStock?: number;
    }
  ): Promise<ContactLensProduct>;
  updateProduct(
    productId: string,
    patch: {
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
}
