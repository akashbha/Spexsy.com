import crypto from 'node:crypto';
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
import { AppError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import type { ContactLensRepository } from '../interfaces/ContactLensRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseContactLensRepository implements ContactLensRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  async listCategories(includeInactive = false): Promise<ContactLensCategory[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'contact_lens_categories',
      'order=id.asc'
    );
    return rows
      .filter((r) => {
        if (includeInactive) return true;
        if (r.enabled === false || r.active === false || r.is_active === false) return false;
        return true;
      })
      .map((r) => ({
        id: String(r.id),
        name: String(r.name ?? ''),
        slug: String(r.slug ?? r.id),
        description: String(r.description ?? r.summary ?? ''),
        active: Boolean(r.enabled ?? r.active ?? r.is_active ?? true),
        sortOrder: Number(r.sort_order ?? r.display_order ?? 0),
      }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async upsertCategory(input: Omit<ContactLensCategory, 'id'> & { id?: string }): Promise<ContactLensCategory> {
    const id = input.id || `cat-${crypto.randomUUID().slice(0, 8)}`;
    const rows = await this.db.insert<ContactLensCategory>('contact_lens_categories', {
      id,
      name: input.name,
      slug: input.slug,
      description: input.description,
      active: input.active,
      sort_order: input.sortOrder,
    });
    return rows[0];
  }

  async listBrands(_includeInactive = false): Promise<ContactLensBrand[]> {
    return [];
  }

  async listProducts(filters?: {
    q?: string;
    category?: string;
    schedule?: ReplacementSchedule;
    lensType?: ContactLensType;
    sort?: 'featured' | 'price-asc' | 'price-desc' | 'name';
    includeUnpublished?: boolean;
  }): Promise<ContactLensProduct[]> {
    const q = filters?.includeUnpublished
      ? 'order=created_at.desc'
      : 'status=eq.PUBLISHED&order=created_at.desc';
    const prods = await this.db.select<Record<string, unknown>>('contact_lens_products', q);
    const vars = await this.db.select<Record<string, unknown>>('contact_lens_variants', '');
    return prods.map((p) => {
      const pVars = vars
        .filter((v) => v.product_id === p.id)
        .map((v) => ({
          id: String(v.id),
          productId: String(v.product_id),
          sku: String(v.sku),
          label: String(v.label),
          packSize: String(v.pack_size),
          lensColour: v.lens_colour ? String(v.lens_colour) : undefined,
          spherePower: v.sphere_power ? String(v.sphere_power) : undefined,
          cylinderPower: v.cylinder_power ? String(v.cylinder_power) : undefined,
          axis: v.axis ? String(v.axis) : undefined,
          addPower: v.add_power ? String(v.add_power) : undefined,
          sellingPricePaise: Number(v.selling_price_paise),
          mrpPaise: v.mrp_paise ? Number(v.mrp_paise) : undefined,
          active: Boolean(v.active ?? true),
          inventory: {
            sku: String(v.sku),
            stockOnHand: Number(v.stock_on_hand ?? 0),
            reservedQuantity: Number(v.reserved_quantity ?? 0),
            availableQuantity: Math.max(0, Number(v.stock_on_hand ?? 0) - Number(v.reserved_quantity ?? 0)),
            lowStockThreshold: Number(v.low_stock_threshold ?? 10),
            manualUnavailable: Boolean(v.manual_unavailable ?? false),
            availability: (Number(v.stock_on_hand ?? 0) - Number(v.reserved_quantity ?? 0) <= 0
              ? 'OUT_OF_STOCK'
              : 'IN_STOCK') as ContactLensAvailability,
            updatedAt: String(v.updated_at ?? new Date().toISOString()),
          },
          isDemoRecord: false,
        }));
      return {
        id: String(p.id),
        slug: String(p.slug),
        name: String(p.name),
        categoryId: String(p.category_id),
        categoryIds: [String(p.category_id)],
        description: String(p.description),
        productType: p.product_type as ContactLensType,
        replacementSchedule: p.replacement_schedule as ReplacementSchedule,
        packSize: String(p.pack_size),
        sellingPricePaise: Number(p.selling_price_paise),
        mrpPaise: p.mrp_paise ? Number(p.mrp_paise) : undefined,
        images: Array.isArray(p.images) ? (p.images as ContactLensProduct['images']) : [],
        variants: pVars,
        featured: Boolean(p.featured),
        status: p.status as ContactLensProductStatus,
        isDemoRecord: false,
        createdAt: String(p.created_at),
        updatedAt: String(p.updated_at),
      };
    });
  }

  async findProductBySlug(slug: string, includeUnpublished = false): Promise<ContactLensProduct | null> {
    const list = await this.listProducts({ includeUnpublished });
    return list.find((p) => p.slug === slug) ?? null;
  }

  async findProductById(productId: string, includeUnpublished = false): Promise<ContactLensProduct | null> {
    const list = await this.listProducts({ includeUnpublished });
    return list.find((p) => p.id === productId) ?? null;
  }

  async createProduct(
    _staffId: string,
    input: {
      name: string;
      slug: string;
      categoryId: string;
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
  ): Promise<ContactLensProduct> {
    const id = `cl-${crypto.randomUUID().slice(0, 8)}`;
    const sku = input.sku || `SPX-CL-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    await this.db.insert('contact_lens_products', {
      id,
      slug: input.slug,
      name: input.name,
      category_id: input.categoryId,
      description: input.description,
      product_type: input.productType,
      replacement_schedule: input.replacementSchedule,
      pack_size: input.packSize,
      selling_price_paise: input.sellingPricePaise,
      mrp_paise: input.mrpPaise ?? null,
      featured: Boolean(input.featured),
      status: input.status ?? 'DRAFT',
    });
    await this.db.insert('contact_lens_variants', {
      id: `${id}-var-1`,
      product_id: id,
      sku,
      label: input.packSize,
      pack_size: input.packSize,
      selling_price_paise: input.sellingPricePaise,
      stock_on_hand: Math.max(0, input.initialStock ?? 0),
    });
    const created = await this.findProductBySlug(input.slug, true);
    if (!created) throw new NotFoundError('Created product not found.');
    return created;
  }

  async updateProduct(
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
  ): Promise<ContactLensProduct> {
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.name !== undefined) payload.name = patch.name;
    if (patch.description !== undefined) payload.description = patch.description;
    if (patch.sellingPricePaise !== undefined) payload.selling_price_paise = patch.sellingPricePaise;
    if (patch.mrpPaise !== undefined) payload.mrp_paise = patch.mrpPaise;
    if (patch.featured !== undefined) payload.featured = patch.featured;
    if (patch.status !== undefined) payload.status = patch.status;
    if (patch.packSize !== undefined) payload.pack_size = patch.packSize;
    const rows = await this.db.update<Record<string, unknown>>(
      'contact_lens_products',
      `id=eq.${encodeURIComponent(productId)}`,
      payload
    );
    if (!rows[0]) throw new NotFoundError('Contact lens product not found.');
    const found = await this.findProductBySlug(String(rows[0].slug), true);
    if (!found) throw new NotFoundError('Contact lens product not found.');
    return found;
  }

  async adjustInventory(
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
  ): Promise<ContactLensInventory> {
    if (input.idempotencyKey) {
      const existing = await this.db.select('idempotency_keys', `key=eq.${encodeURIComponent(input.idempotencyKey)}`);
      if (existing.length > 0) {
        throw new AppError(409, 'RESOURCE_CONFLICT' as never, 'Duplicate inventory adjustment.');
      }
    }
    const vars = await this.db.select<Record<string, unknown>>(
      'contact_lens_variants',
      `sku=eq.${encodeURIComponent(sku)}&limit=1`
    );
    const v = vars[0];
    if (!v) throw new NotFoundError(`SKU ${sku} not found.`);
    let stock = Number(v.stock_on_hand ?? 0);
    const reserved = Number(v.reserved_quantity ?? 0);
    const qty = input.quantity ?? 0;
    let delta = 0;
    if (input.mode === 'add') {
      if (qty < 0) throw new ValidationError('Quantity cannot be negative.');
      stock += qty;
      delta = qty;
    } else if (input.mode === 'reduce') {
      if (qty < 0 || stock - qty < reserved) throw new ValidationError('Insufficient available stock.');
      stock -= qty;
      delta = -qty;
    } else if (input.mode === 'correct') {
      if (qty < reserved) throw new ValidationError('Corrected stock below reserved quantity.');
      delta = qty - stock;
      stock = qty;
    }
    const now = new Date().toISOString();
    let updatedVariant = v;
    if (delta !== 0) {
      updatedVariant = await this.db.rpc<Record<string, unknown>>(
        'adjust_contact_lens_inventory_atomic',
        {
          p_variant_id: String(v.id),
          p_delta: delta,
          p_reason: input.mode.toUpperCase(),
          p_staff_id: staffId,
          p_note: input.note ?? null,
        }
      );
    }
    if (input.manualUnavailable !== undefined || input.lowStockThreshold !== undefined) {
      const patched = await this.db.update<Record<string, unknown>>(
        'contact_lens_variants',
        `id=eq.${encodeURIComponent(String(v.id))}`,
        {
          manual_unavailable: input.manualUnavailable ?? v.manual_unavailable,
          low_stock_threshold: input.lowStockThreshold ?? v.low_stock_threshold,
          updated_at: now,
        }
      );
      if (patched[0]) updatedVariant = patched[0];
    }
    if (input.idempotencyKey) {
      await this.db.insert('idempotency_keys', { key: input.idempotencyKey, scope: 'inventory_adjust' });
    }
    const finalStock = Number(updatedVariant.stock_on_hand ?? stock);
    const finalReserved = Number(updatedVariant.reserved_quantity ?? reserved);
    const finalThreshold = Number(updatedVariant.low_stock_threshold ?? input.lowStockThreshold ?? 10);
    const finalUnavailable = Boolean(updatedVariant.manual_unavailable ?? input.manualUnavailable ?? false);
    return {
      sku,
      stockOnHand: finalStock,
      reservedQuantity: finalReserved,
      availableQuantity: Math.max(0, finalStock - finalReserved),
      lowStockThreshold: finalThreshold,
      manualUnavailable: finalUnavailable,
      availability: finalUnavailable || finalStock - finalReserved <= 0 ? 'OUT_OF_STOCK' : 'IN_STOCK',
      updatedAt: String(updatedVariant.updated_at ?? now),
    };
  }

  async listBatches(sku?: string): Promise<ContactLensBatch[]> {
    const q = sku ? `sku=eq.${encodeURIComponent(sku)}` : '';
    return this.db.select<ContactLensBatch>('contact_lens_batches', q);
  }

  async addBatch(input: {
    sku: string;
    batchNumber: string;
    expiryDateIst: string;
    quantity: number;
  }): Promise<ContactLensBatch> {
    const id = `bat-${crypto.randomUUID().slice(0, 8)}`;
    const rows = await this.db.insert<ContactLensBatch>('contact_lens_batches', {
      id,
      sku: input.sku,
      batch_number: input.batchNumber,
      expiry_date_ist: input.expiryDateIst,
      quantity: input.quantity,
    });
    return rows[0];
  }

  async listMovements(sku?: string): Promise<ContactLensInventoryMovement[]> {
    const q = sku ? `sku=eq.${encodeURIComponent(sku)}&order=created_at.desc` : 'order=created_at.desc';
    return this.db.select<ContactLensInventoryMovement>('contact_lens_inventory_movements', q);
  }

  async getPublicAvailability(productId: string) {
    const prods = await this.listProducts({ includeUnpublished: false });
    const p = prods.find((x) => x.id === productId);
    if (!p) return null;
    return {
      productId: p.id,
      availability: p.variants[0]?.inventory.availability ?? 'OUT_OF_STOCK',
      variants: p.variants.map((v) => ({
        variantId: v.id,
        sku: v.sku,
        label: v.label,
        availability: v.inventory.availability,
      })),
    };
  }

  async addVariant(
    productId: string,
    _staffId: string,
    input: {
      sku: string;
      label: string;
      packSize: string;
      lensColour?: string;
      spherePower?: string;
      cylinderPower?: string;
      axis?: string;
      addPower?: string;
      sellingPricePaise: number;
      mrpPaise?: number;
      initialStock?: number;
      lowStockThreshold?: number;
      active?: boolean;
    }
  ): Promise<ContactLensVariant> {
    const id = `${productId}-var-${crypto.randomUUID().slice(0, 6)}`;
    await this.db.insert('contact_lens_variants', {
      id,
      product_id: productId,
      sku: input.sku,
      label: input.label,
      pack_size: input.packSize,
      lens_colour: input.lensColour ?? null,
      sphere_power: input.spherePower ?? null,
      cylinder_power: input.cylinderPower ?? null,
      axis: input.axis ?? null,
      add_power: input.addPower ?? null,
      selling_price_paise: input.sellingPricePaise,
      mrp_paise: input.mrpPaise ?? null,
      stock_on_hand: input.initialStock ?? 0,
      low_stock_threshold: input.lowStockThreshold ?? 10,
      active: input.active ?? true,
    });
    return {
      id,
      productId,
      sku: input.sku,
      label: input.label,
      packSize: input.packSize,
      sellingPricePaise: input.sellingPricePaise,
      active: input.active ?? true,
      inventory: {
        sku: input.sku,
        stockOnHand: input.initialStock ?? 0,
        reservedQuantity: 0,
        availableQuantity: input.initialStock ?? 0,
        lowStockThreshold: input.lowStockThreshold ?? 10,
        manualUnavailable: false,
        availability: (input.initialStock ?? 0) > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK',
        updatedAt: new Date().toISOString(),
      },
      isDemoRecord: false,
    };
  }

  async updateVariant(
    variantId: string,
    patch: {
      label?: string;
      packSize?: string;
      sellingPricePaise?: number;
      lowStockThreshold?: number;
      active?: boolean;
    }
  ): Promise<ContactLensVariant> {
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.label !== undefined) payload.label = patch.label;
    if (patch.packSize !== undefined) payload.pack_size = patch.packSize;
    if (patch.sellingPricePaise !== undefined) payload.selling_price_paise = patch.sellingPricePaise;
    if (patch.lowStockThreshold !== undefined) payload.low_stock_threshold = patch.lowStockThreshold;
    if (patch.active !== undefined) payload.active = patch.active;
    const rows = await this.db.update<Record<string, unknown>>(
      'contact_lens_variants',
      `id=eq.${encodeURIComponent(variantId)}`,
      payload
    );
    if (!rows[0]) throw new NotFoundError('Contact lens variant not found.');
    const v = rows[0];
    return {
      id: String(v.id),
      productId: String(v.product_id),
      sku: String(v.sku),
      label: String(v.label),
      packSize: String(v.pack_size),
      sellingPricePaise: Number(v.selling_price_paise),
      active: Boolean(v.active ?? true),
      inventory: {
        sku: String(v.sku),
        stockOnHand: Number(v.stock_on_hand ?? 0),
        reservedQuantity: Number(v.reserved_quantity ?? 0),
        availableQuantity: Math.max(0, Number(v.stock_on_hand ?? 0) - Number(v.reserved_quantity ?? 0)),
        lowStockThreshold: Number(v.low_stock_threshold ?? 10),
        manualUnavailable: Boolean(v.manual_unavailable ?? false),
        availability: 'IN_STOCK',
        updatedAt: String(v.updated_at),
      },
      isDemoRecord: false,
    };
  }
}
