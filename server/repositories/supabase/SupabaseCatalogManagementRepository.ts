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
    const q = includeArchived ? 'order=created_at.desc' : 'is_archived=eq.false&order=created_at.desc';
    return this.db.select<StaffSpectacleProduct>('products', q);
  }

  async findSpectacleById(idOrSlug: string): Promise<StaffSpectacleProduct | null> {
    const rows = await this.db.select<StaffSpectacleProduct>(
      'products',
      `or=(id.eq.${encodeURIComponent(idOrSlug)},slug.eq.${encodeURIComponent(idOrSlug)})&limit=1`
    );
    return rows[0] ?? null;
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
    _storeId: string,
    _variantId: string,
    _status: 'available' | 'unavailable'
  ): Promise<StaffSpectacleProduct | null> {
    return this.findSpectacleById(idOrSlug);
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
