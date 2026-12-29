import { SupabaseProductRepository } from './SupabaseProductRepository.js';
import crypto from 'node:crypto';
import type { PublicCollection, PublicProduct, PublicProductVariant } from '../../../shared/contracts/api.js';
import type {
  ContactLensInventoryRecord,
  ContactLensProduct,
  CreateContactLensInput,
  CreateSpectacleProductInput,
  SpectaclePublicationStatus,
  StaffSpectacleProduct,
  StockAdjustmentInput,
  StockMovementRecord,
  UpdateContactLensInput,
  UpdateSpectacleProductInput,
} from '../../../shared/contracts/catalogManagement.js';
import type { CatalogManagementRepository } from '../interfaces/CatalogManagementRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseCatalogManagementRepository implements CatalogManagementRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  async listSpectacles(includeArchived = false): Promise<StaffSpectacleProduct[]> {
    const q = includeArchived ? 'order=created_at.desc' : 'is_active=eq.true&order=created_at.desc';
    return this.hydrate(await this.db.select<Record<string, unknown>>('products', q));
  }

  private async hydrate(rows: Record<string, unknown>[]): Promise<StaffSpectacleProduct[]> {
    if (!rows.length) return [];
    const products = await new SupabaseProductRepository(this.db).hydrateProducts(rows);
    const availability = await this.db.select<{
      product_id: string; store_id: string; variant_id: string; availability_status: string;
    }>('store_product_availability', 'variant_id=not.is.null&product_id=in.(' +
      products.map(p => encodeURIComponent(p.id)).join(',') + ')');
    return products.map((p, i) => {
      const row = rows[i];
      const storeAvailability: StaffSpectacleProduct['storeAvailability'] = Object.create(null);
      for (const item of availability) {
        if (item.product_id !== p.id) continue;
        const store = storeAvailability[item.store_id] ??= Object.create(null);
        store[item.variant_id] = item.availability_status === 'in_store' ? 'available'
          : item.availability_status === 'out_of_stock' ? 'unavailable' : 'unknown';
      }
      return {
        ...p, storeAvailability, sku: String(row.sku ?? p.id), brand: String(row.brand_id ?? ''),
        isActive: Boolean(row.is_active), isArchived: Boolean(row.is_archived),
        publicationStatus: row.is_active ? 'published' : 'inactive',
        images: p.variants.map(v => v.image).filter(Boolean),
        createdAt: String(row.created_at), updatedAt: String(row.updated_at),
      };
    });
  }

  async findSpectacleById(idOrSlug: string): Promise<StaffSpectacleProduct | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'products',
      `or=(id.eq.${encodeURIComponent(idOrSlug)},slug.eq.${encodeURIComponent(idOrSlug)})&limit=1`
    );
    return (await this.hydrate(rows))[0] ?? null;
  }

  async createSpectacle(input: CreateSpectacleProductInput): Promise<StaffSpectacleProduct> {
    const id = `spec-${crypto.randomUUID().slice(0, 8)}`;
    const rows = await this.db.insert<StaffSpectacleProduct>('products', { id, ...input });
    return rows[0];
  }

  async updateSpectacle(idOrSlug: string, input: UpdateSpectacleProductInput): Promise<StaffSpectacleProduct | null> {
    const rows = await this.db.update<StaffSpectacleProduct>(
      'products',
      `or=(id.eq.${encodeURIComponent(idOrSlug)},slug.eq.${encodeURIComponent(idOrSlug)})`,
      { ...input, updated_at: new Date().toISOString() }
    );
    return rows[0] ?? null;
  }

  async setSpectacleStatus(
    idOrSlug: string,
    patch: { isActive?: boolean; isArchived?: boolean; publicationStatus?: SpectaclePublicationStatus }
  ): Promise<StaffSpectacleProduct | null> {
    return this.updateSpectacle(idOrSlug, patch as UpdateSpectacleProductInput);
  }

  async setSpectacleFeatured(idOrSlug: string, featured: boolean): Promise<StaffSpectacleProduct | null> {
    return this.updateSpectacle(idOrSlug, { featured } as UpdateSpectacleProductInput);
  }

  async addSpectacleVariant(idOrSlug: string, _variant: PublicProductVariant): Promise<StaffSpectacleProduct | null> {
    return this.findSpectacleById(idOrSlug);
  }

  async updateSpectacleVariant(
    idOrSlug: string,
    _variantId: string,
    _patch: Partial<PublicProductVariant>
  ): Promise<StaffSpectacleProduct | null> {
    return this.findSpectacleById(idOrSlug);
  }

  async setSpectacleAvailability(
    idOrSlug: string,
    storeId: string,
    variantId: string,
    status: 'available' | 'unavailable'
  ): Promise<StaffSpectacleProduct | null> {
    const product = await this.findSpectacleById(idOrSlug);
    if (!product?.variants.some(v => v.id === variantId)) return null;
    const saved = await this.db.insert('store_product_availability', {
      store_id: storeId, product_id: product.id, variant_id: variantId,
      availability_status: status === 'available' ? 'in_store' : 'out_of_stock',
      updated_at: new Date().toISOString(),
    }, 'store_id,product_id,variant_id');
    if (!saved.length) throw new Error('Availability update was not confirmed.');
    (product.storeAvailability[storeId] ??= Object.create(null))[variantId] = status;
    return product;
  }

  getPublicSpectacles(): PublicProduct[] {
    return [];
  }

  async listCategories(): Promise<string[]> {
    const rows = await this.db.select<{ name: string }>('spectacle_categories', 'order=sort_order.asc');
    return rows.map((r) => r.name);
  }

  async createCategory(name: string): Promise<string[]> {
    await this.db.insert('spectacle_categories', { id: crypto.randomUUID(), name });
    return this.listCategories();
  }

  async listCollections(): Promise<PublicCollection[]> {
    return this.db.select<PublicCollection>('spectacle_collections', 'order=sort_order.asc');
  }

  async createCollection(input: PublicCollection): Promise<PublicCollection[]> {
    await this.db.insert('spectacle_collections', input);
    return this.listCollections();
  }

  async listContactLenses(includeArchived = false): Promise<ContactLensProduct[]> {
    const q = includeArchived ? 'order=created_at.desc' : 'status=neq.ARCHIVED&order=created_at.desc';
    return this.db.select<ContactLensProduct>('contact_lens_products', q);
  }

  async findContactLensById(idOrSlug: string): Promise<ContactLensProduct | null> {
    const rows = await this.db.select<ContactLensProduct>(
      'contact_lens_products',
      `or=(id.eq.${encodeURIComponent(idOrSlug)},slug.eq.${encodeURIComponent(idOrSlug)})&limit=1`
    );
    return rows[0] ?? null;
  }

  async createContactLens(input: CreateContactLensInput): Promise<ContactLensProduct> {
    const id = `cl-${crypto.randomUUID().slice(0, 8)}`;
    const rows = await this.db.insert<ContactLensProduct>('contact_lens_products', { id, ...input });
    return rows[0];
  }

  async updateContactLens(idOrSlug: string, input: UpdateContactLensInput): Promise<ContactLensProduct | null> {
    const rows = await this.db.update<ContactLensProduct>(
      'contact_lens_products',
      `or=(id.eq.${encodeURIComponent(idOrSlug)},slug.eq.${encodeURIComponent(idOrSlug)})`,
      { ...input, updated_at: new Date().toISOString() }
    );
    return rows[0] ?? null;
  }

  async listInventory(): Promise<ContactLensInventoryRecord[]> {
    return this.db.select<ContactLensInventoryRecord>('contact_lens_variants', '');
  }

  async listLowStockInventory(): Promise<ContactLensInventoryRecord[]> {
    return [];
  }

  async adjustInventory(
    input: StockAdjustmentInput,
    actorStaffId: string
  ): Promise<{ record: ContactLensInventoryRecord; movement: StockMovementRecord }> {
    const rows = await this.db.insert<StockMovementRecord>('contact_lens_inventory_movements', {
      id: crypto.randomUUID(),
      acted_by_staff_id: actorStaffId,
      ...input,
    });
    return { record: {} as ContactLensInventoryRecord, movement: rows[0] };
  }

  async listStockMovements(): Promise<StockMovementRecord[]> {
    return this.db.select<StockMovementRecord>('contact_lens_inventory_movements', 'order=created_at.desc');
  }
}
