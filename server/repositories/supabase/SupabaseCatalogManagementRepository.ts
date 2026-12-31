import { NotFoundError } from '../../errors/AppError.js';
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

function mapCategoryToDbId(category?: string): string {
  const normalized = (category ?? '').trim().toLowerCase();
  if (normalized === 'sunglasses') return 'sunglasses';
  if (normalized === 'blue-cut' || normalized === 'computer') return 'computer';
  if (normalized === 'kids') return 'kids';
  return 'eyeglasses';
}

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
        isActive: Boolean(row.is_active), isArchived: Boolean(!row.is_active),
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
    const id = input.slug.trim().toLowerCase() || `spec-${crypto.randomUUID().slice(0, 8)}`;
    const isActive = input.publicationStatus
      ? input.publicationStatus === 'published'
      : (input.isActive ?? true);
    await this.db.insert('products', {
      id,
      slug: input.slug.trim().toLowerCase(),
      name: input.name.trim(),
      subtitle: input.subtitle?.trim() || 'Optical Frame',
      category_id: mapCategoryToDbId(input.category),
      brand_id: 'spexsy',
      collections: input.collections,
      shape: input.shape,
      material: input.material,
      weight_grams: input.weightGrams ?? null,
      lens_mm: input.dimensions?.lensMm ?? null,
      bridge_mm: input.dimensions?.bridgeMm ?? null,
      temple_mm: input.dimensions?.templeMm ?? null,
      fit_size: input.fitSize ?? 'Medium',
      face_shapes: input.faceShapes ?? [],
      style_tags: input.styleTags ?? [],
      usage_tags: input.usageTags ?? [],
      lens_compatibility: input.lensCompatibility ?? [],
      description: input.description.trim(),
      care_note: input.careNote?.trim() || 'Wipe gently with microfiber cloth.',
      is_featured: Boolean(input.featured),
      is_active: isActive,
    });

    for (let i = 0; i < input.variants.length; i += 1) {
      const v = input.variants[i];
      await this.db.insert('product_variants', {
        id: v.id,
        product_id: id,
        color_name: v.name,
        color_hex: v.hex,
        color_family: v.colorFamily,
        sort_order: i,
        is_active: true,
      });
      await this.db.insert('product_images', {
        id: crypto.randomUUID(),
        product_id: id,
        variant_id: v.id,
        image_url: v.image,
        alt_text: `${input.name} — ${v.name}`,
        is_primary: i === 0,
        sort_order: i,
      });
    }

    const created = await this.findSpectacleById(id);
    if (!created) throw new NotFoundError('Created spectacle not found.');
    return created;
  }

  async updateSpectacle(idOrSlug: string, input: UpdateSpectacleProductInput): Promise<StaffSpectacleProduct | null> {
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.name !== undefined) payload.name = input.name.trim();
    if (input.subtitle !== undefined) payload.subtitle = input.subtitle.trim();
    if (input.category !== undefined) payload.category_id = mapCategoryToDbId(input.category);
    if (input.collections !== undefined) payload.collections = input.collections;
    if (input.shape !== undefined) payload.shape = input.shape;
    if (input.material !== undefined) payload.material = input.material;
    if (input.weightGrams !== undefined) payload.weight_grams = input.weightGrams;
    if (input.description !== undefined) payload.description = input.description.trim();
    if (input.featured !== undefined) payload.is_featured = input.featured;
    if (input.publicationStatus !== undefined) {
      payload.is_active = input.publicationStatus === 'published';
    } else if (input.isActive !== undefined) {
      payload.is_active = input.isActive;
    }
    const rows = await this.db.update<Record<string, unknown>>(
      'products',
      `or=(id.eq.${encodeURIComponent(idOrSlug)},slug.eq.${encodeURIComponent(idOrSlug)})`,
      payload
    );
    if (!rows[0]) return null;
    return this.findSpectacleById(String(rows[0].id));
  }

  async setSpectacleStatus(
    idOrSlug: string,
    patch: { isActive?: boolean; isArchived?: boolean; publicationStatus?: SpectaclePublicationStatus }
  ): Promise<StaffSpectacleProduct | null> {
    const nextActive =
      patch.isArchived === true
        ? false
        : patch.publicationStatus !== undefined
          ? patch.publicationStatus === 'published'
          : patch.isActive;
    return this.updateSpectacle(idOrSlug, nextActive !== undefined ? { isActive: nextActive } : {});
  }

  async setSpectacleFeatured(idOrSlug: string, featured: boolean): Promise<StaffSpectacleProduct | null> {
    return this.updateSpectacle(idOrSlug, { featured });
  }

  async addSpectacleVariant(idOrSlug: string, variant: PublicProductVariant): Promise<StaffSpectacleProduct | null> {
    const existing = await this.findSpectacleById(idOrSlug);
    if (!existing) return null;
    await this.db.insert('product_variants', {
      id: variant.id,
      product_id: existing.id,
      color_name: variant.name,
      color_hex: variant.hex,
      color_family: variant.colorFamily,
      sort_order: existing.variants.length,
      is_active: true,
    });
    await this.db.insert('product_images', {
      id: crypto.randomUUID(),
      product_id: existing.id,
      variant_id: variant.id,
      image_url: variant.image,
      alt_text: `${existing.name} — ${variant.name}`,
      is_primary: existing.variants.length === 0,
      sort_order: existing.variants.length,
    });
    return this.findSpectacleById(existing.id);
  }

  async updateSpectacleVariant(
    idOrSlug: string,
    variantId: string,
    patch: Partial<PublicProductVariant>
  ): Promise<StaffSpectacleProduct | null> {
    const existing = await this.findSpectacleById(idOrSlug);
    if (!existing) return null;
    const varPayload: Record<string, unknown> = {};
    if (patch.name !== undefined) varPayload.color_name = patch.name;
    if (patch.hex !== undefined) varPayload.color_hex = patch.hex;
    if (patch.colorFamily !== undefined) varPayload.color_family = patch.colorFamily;
    if (Object.keys(varPayload).length > 0) {
      await this.db.update(
        'product_variants',
        `id=eq.${encodeURIComponent(variantId)}&product_id=eq.${encodeURIComponent(existing.id)}`,
        varPayload
      );
    }
    if (patch.image !== undefined) {
      await this.db.update(
        'product_images',
        `variant_id=eq.${encodeURIComponent(variantId)}&product_id=eq.${encodeURIComponent(existing.id)}`,
        { image_url: patch.image }
      );
    }
    return this.findSpectacleById(existing.id);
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
    const rows = await this.db.select<{ name: string }>('product_categories', 'is_active=eq.true&order=sort_order.asc');
    return rows.map((r) => r.name);
  }

  async createCategory(name: string): Promise<string[]> {
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    await this.db.insert('product_categories', { id: slug || crypto.randomUUID(), slug: slug || crypto.randomUUID(), name: name.trim(), is_active: true });
    return this.listCategories();
  }

  async listCollections(): Promise<PublicCollection[]> {
    return new SupabaseProductRepository(this.db).listCollections();
  }

  async createCollection(input: PublicCollection): Promise<PublicCollection[]> {
    await this.db.insert('product_categories', {
      id: input.slug,
      slug: input.slug,
      name: input.title,
      description: input.description,
      is_active: true,
    });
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
    const rows = await this.db.insert<ContactLensProduct>('contact_lens_products', {
      id,
      slug: input.slug,
      name: input.name,
      category_id: 'cat-daily',
      brand_id: input.brand,
      description: input.description,
      product_type: input.lensType,
      replacement_schedule: input.replacementSchedule,
      pack_size: input.packSize,
      selling_price_paise: input.sellingPricePaise,
      images: (input.images ?? []).map((url) => ({ id: crypto.randomUUID(), url, altText: input.name, isPrimary: true })),
      featured: false,
      status: input.isActive === false ? 'DRAFT' : 'PUBLISHED',
    });
    return rows[0];
  }

  async updateContactLens(idOrSlug: string, input: UpdateContactLensInput): Promise<ContactLensProduct | null> {
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.name !== undefined) payload.name = input.name;
    if (input.description !== undefined) payload.description = input.description;
    if (input.brand !== undefined) payload.brand_id = input.brand;
    if (input.lensType !== undefined) payload.product_type = input.lensType;
    if (input.replacementSchedule !== undefined) payload.replacement_schedule = input.replacementSchedule;
    if (input.packSize !== undefined) payload.pack_size = input.packSize;
    if (input.sellingPricePaise !== undefined) payload.selling_price_paise = input.sellingPricePaise;
    if (input.isActive !== undefined) payload.status = input.isActive ? 'PUBLISHED' : 'DRAFT';
    const rows = await this.db.update<ContactLensProduct>(
      'contact_lens_products',
      `or=(id.eq.${encodeURIComponent(idOrSlug)},slug.eq.${encodeURIComponent(idOrSlug)})`,
      payload
    );
    return rows[0] ?? null;
  }

  async listInventory(): Promise<ContactLensInventoryRecord[]> {
    const rows = await this.db.select<Record<string, unknown>>('contact_lens_variants', '');
    return rows.map((r) => ({
      id: String(r.id),
      productId: String(r.product_id),
      variantId: String(r.id),
      storeId: 'spexsy-kengeri',
      sku: String(r.sku),
      quantityOnHand: Number(r.stock_on_hand ?? 0),
      reservedQuantity: Number(r.reserved_quantity ?? 0),
      availableQuantity: Math.max(0, Number(r.stock_on_hand ?? 0) - Number(r.reserved_quantity ?? 0)),
      lowStockThreshold: Number(r.low_stock_threshold ?? 10),
      version: 1,
      updatedAt: String(r.updated_at ?? new Date().toISOString()),
      updatedByStaffId: '',
    }));
  }

  async listLowStockInventory(): Promise<ContactLensInventoryRecord[]> {
    const all = await this.listInventory();
    return all.filter((r) => r.availableQuantity <= r.lowStockThreshold);
  }

  async adjustInventory(
    input: StockAdjustmentInput,
    actorStaffId: string
  ): Promise<{ record: ContactLensInventoryRecord; movement: StockMovementRecord }> {
    const variantRows = await this.db.select<Record<string, unknown>>(
      'contact_lens_variants',
      `id=eq.${encodeURIComponent(input.variantId)}&limit=1`
    );
    const variant = variantRows[0];
    if (!variant) throw new NotFoundError('Contact lens variant not found.');
    const delta = input.quantityDelta;
    const updatedVariant = await this.db.rpc<Record<string, unknown>>('adjust_contact_lens_inventory_atomic', {
      p_variant_id: input.variantId,
      p_delta: delta,
      p_reason: input.movementType.toUpperCase(),
      p_staff_id: actorStaffId,
      p_note: input.reason ?? null,
    });
    const record: ContactLensInventoryRecord = {
      id: String(updatedVariant.id ?? input.variantId),
      productId: String(updatedVariant.product_id ?? input.productId),
      variantId: String(updatedVariant.id ?? input.variantId),
      storeId: input.storeId,
      sku: String(updatedVariant.sku ?? variant.sku ?? ''),
      quantityOnHand: Number(updatedVariant.stock_on_hand ?? 0),
      reservedQuantity: Number(updatedVariant.reserved_quantity ?? 0),
      availableQuantity: Math.max(
        0,
        Number(updatedVariant.stock_on_hand ?? 0) - Number(updatedVariant.reserved_quantity ?? 0)
      ),
      lowStockThreshold: Number(updatedVariant.low_stock_threshold ?? 10),
      version: 1,
      updatedAt: String(updatedVariant.updated_at ?? new Date().toISOString()),
      updatedByStaffId: actorStaffId,
    };
    const movements = await this.listStockMovements();
    return {
      record,
      movement: movements[0] ?? {
        id: crypto.randomUUID(),
        productId: record.productId,
        variantId: record.variantId,
        storeId: input.storeId,
        sku: record.sku,
        movementType: input.movementType,
        quantityDelta: delta,
        previousOnHand: Math.max(0, record.quantityOnHand - delta),
        newOnHand: record.quantityOnHand,
        previousReserved: record.reservedQuantity,
        newReserved: record.reservedQuantity,
        reason: input.reason ?? '',
        idempotencyKey: input.idempotencyKey,
        actorStaffId,
        createdAt: new Date().toISOString(),
      },
    };
  }

  async listStockMovements(): Promise<StockMovementRecord[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'contact_lens_inventory_movements',
      'order=created_at.desc'
    );
    return rows.map((r) => ({
      id: String(r.id),
      productId: '',
      variantId: String(r.sku ?? ''),
      storeId: 'spexsy-kengeri',
      sku: String(r.sku ?? ''),
      movementType: 'adjustment',
      quantityDelta: Number(r.delta ?? 0),
      previousOnHand: 0,
      newOnHand: 0,
      previousReserved: 0,
      newReserved: 0,
      reason: String(r.note ?? r.reason ?? ''),
      idempotencyKey: String(r.id ?? ''),
      actorStaffId: String(r.acted_by_staff_id ?? ''),
      createdAt: String(r.created_at ?? new Date().toISOString()),
    }));
  }
}
