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
    const rows = await this.db.insert<Record<string, unknown>>('contact_lens_categories', {
      id,
      name: input.name,
      slug: input.slug,
      description: input.description,
      replacement_schedule: input.name,
      summary: input.description,
      care_guidance: input.description,
      enabled: input.active,
      active: input.active,
      sort_order: input.sortOrder,
    });
    const r = rows[0] ?? {};
    return {
      id: String(r.id ?? id),
      name: String(r.name ?? input.name),
      slug: String(r.slug ?? input.slug),
      description: String(r.description ?? r.summary ?? input.description),
      active: Boolean(r.enabled ?? r.active ?? input.active),
      sortOrder: Number(r.sort_order ?? input.sortOrder),
    };
  }

  async listBrands(includeInactive = false): Promise<ContactLensBrand[]> {
    const query = includeInactive ? 'order=name.asc' : 'is_active=eq.true&order=name.asc';
    const rows = await this.db.select<Record<string, unknown>>('brands', query);
    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name ?? ''),
      slug: String(r.slug ?? r.id),
      active: Boolean(r.is_active ?? true),
    }));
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
    const products = prods.map<ContactLensProduct>((p) => {
      const pVars = vars
        .filter((v) => v.product_id === p.id && (filters?.includeUnpublished || v.active !== false))
        .map((v) => ({
          id: String(v.id),
          productId: String(v.product_id),
          sku: String(v.sku),
          label: String(v.label),
          packSize: String(v.pack_size),
          lensColour: v.lens_colour ? String(v.lens_colour) : undefined,
          spherePower: v.sphere_power ? String(v.sphere_power) : undefined,
          cylinderPower: v.cylinder_power ? String(v.cylinder_power) : undefined,
          baseCurve: v.base_curve as string | undefined,
          diameter: v.diameter as string | undefined,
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
            availability: (v.manual_unavailable || !v.active || Number(v.stock_on_hand ?? 0) - Number(v.reserved_quantity ?? 0) <= 0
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
        brandId: p.brand_id ? String(p.brand_id) : undefined,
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
    const term = filters?.q?.trim().toLowerCase();
    return products.filter(p =>
      (!term || [p.name,p.description,p.brandId,...p.variants.map(v => v.sku)].join(' ').toLowerCase().includes(term)) &&
      (!filters?.category || p.categoryId === filters.category) &&
      (!filters?.schedule || p.replacementSchedule === filters.schedule) &&
      (!filters?.lensType || p.productType === filters.lensType)
    ).sort((a,b) => {
      switch (filters?.sort) {
        case 'name': return a.name.localeCompare(b.name);
        case 'price-asc': return a.sellingPricePaise - b.sellingPricePaise;
        case 'price-desc': return b.sellingPricePaise - a.sellingPricePaise;
        case 'featured': return Number(b.featured) - Number(a.featured);
        default: return 0;
      }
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
    input: Parameters<ContactLensRepository['createProduct']>[1]
  ): Promise<ContactLensProduct> {
    const id = `cl-${crypto.randomUUID().slice(0, 8)}`;
    const sku = input.sku || `SPX-CL-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const categories = await this.listCategories();
    if (!categories.some(c => c.id === input.categoryId)) throw new ValidationError('Select an active category.');
    if ((await this.db.select('contact_lens_variants', 'select=id&sku=eq.' + encodeURIComponent(sku) + '&limit=1')).length) {
      throw new ValidationError('SKU already exists.');
    }
    await this.db.insert('contact_lens_products', {
      id,
      slug: input.slug,
      name: input.name,
      category_id: input.categoryId,
      brand_id: input.brandId ?? null,
      images: input.images?.map(i => ({...i,id:i.id ?? crypto.randomUUID()})) ?? [],
      description: input.description,
      product_type: input.productType,
      replacement_schedule: input.replacementSchedule,
      pack_size: input.packSize,
      selling_price_paise: input.sellingPricePaise,
      mrp_paise: input.mrpPaise ?? null,
      featured: Boolean(input.featured),
      status: 'DRAFT',
    });
    await this.db.insert('contact_lens_variants', {
      id: `${id}-var-1`,
      product_id: id,
      sku,
      label: input.packSize,
      pack_size: input.packSize,
      selling_price_paise: input.sellingPricePaise,
      mrp_paise: input.mrpPaise ?? null,
      low_stock_threshold: input.lowStockThreshold ?? 10,
      stock_on_hand: Math.max(0, input.initialStock ?? 0),
    });
    if (input.status && input.status !== 'DRAFT') return this.updateProduct(id, {status: input.status});
    const created = await this.findProductBySlug(input.slug, true);
    if (!created) throw new NotFoundError('Created product not found.');
    return created;
  }

  async updateProduct(
    productId: string,
    patch: Parameters<ContactLensRepository['updateProduct']>[1]
  ): Promise<ContactLensProduct> {
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.categoryId !== undefined) payload.category_id = patch.categoryId;
    if (patch.brandId !== undefined) payload.brand_id = patch.brandId;
    if (patch.productType !== undefined) payload.product_type = patch.productType;
    if (patch.replacementSchedule !== undefined) payload.replacement_schedule = patch.replacementSchedule;
    if (patch.images) payload.images = patch.images.map(i => ({...i,id:i.id ?? crypto.randomUUID()}));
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
    if ([patch.lowStockThreshold,patch.sellingPricePaise,patch.packSize,patch.mrpPaise].some(x => x !== undefined)) {
      await this.db.update('contact_lens_variants', 'id=eq.' + encodeURIComponent(productId + '-var-1') +
        '&product_id=eq.' + encodeURIComponent(productId), {
        low_stock_threshold: patch.lowStockThreshold, selling_price_paise: patch.sellingPricePaise,
        pack_size: patch.packSize, mrp_paise: patch.mrpPaise, updated_at: payload.updated_at,
      });
    }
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

  private mapBatch(row: Record<string, unknown>): ContactLensBatch {
    const expiryDateIst = String(row.expiry_date_ist);
    return {
      id: String(row.id), sku: String(row.sku), batchNumber: String(row.batch_number),
      expiryDateIst, quantity: Number(row.quantity), createdAt: String(row.created_at),
      isExpired: expiryDateIst < new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' }),
    };
  }

  async listBatches(sku?: string): Promise<ContactLensBatch[]> {
    const q = sku ? `sku=eq.${encodeURIComponent(sku)}` : '';
    return (await this.db.select<Record<string, unknown>>('contact_lens_batches', q)).map(row => this.mapBatch(row));
  }

  async addBatch(input: {
    sku: string;
    batchNumber: string;
    expiryDateIst: string;
    quantity: number;
  }): Promise<ContactLensBatch> {
    const id = `bat-${crypto.randomUUID().slice(0, 8)}`;
    const rows = await this.db.insert<Record<string, unknown>>('contact_lens_batches', {
      id,
      sku: input.sku,
      batch_number: input.batchNumber,
      expiry_date_ist: input.expiryDateIst,
      quantity: input.quantity,
    });
    return this.mapBatch(rows[0]);
  }

  async listMovements(sku?: string): Promise<ContactLensInventoryMovement[]> {
    const q = sku ? `sku=eq.${encodeURIComponent(sku)}&order=created_at.desc` : 'order=created_at.desc';
    const rows = await this.db.select<Record<string, unknown>>('contact_lens_inventory_movements', q);
    const reasons: Record<string, ContactLensInventoryMovement['reason']> = {
      ADD: 'STOCK_ADD', REDUCE: 'STOCK_REDUCE', CORRECT: 'STOCK_CORRECTION', order_fulfilled: 'ORDER_FULFILLED',
    };
    return rows.map(row => ({
      id: String(row.id), sku: String(row.sku), delta: Number(row.delta),
      reason: reasons[String(row.reason)] ?? row.reason as ContactLensInventoryMovement['reason'],
      note: row.note ? String(row.note) : undefined, actedByStaffId: String(row.acted_by_staff_id),
      createdAt: String(row.created_at),
    }));
  }

  async getPublicAvailability(productId: string) {
    const prods = await this.listProducts({ includeUnpublished: false });
    const p = prods.find((x) => x.id === productId);
    if (!p) return null;
    return {
      productId: p.id,
      availability: p.variants.find(v => v.inventory.availability === 'IN_STOCK')?.inventory.availability ?? 'OUT_OF_STOCK',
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
      baseCurve?: string;
      diameter?: string;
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
      base_curve: input.baseCurve,
      diameter: input.diameter,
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
      lensColour: input.lensColour,
      spherePower: input.spherePower,
      cylinderPower: input.cylinderPower,
      axis: input.axis,
      baseCurve: input.baseCurve,
      diameter: input.diameter,
      addPower: input.addPower,
      sellingPricePaise: input.sellingPricePaise,
      mrpPaise: input.mrpPaise,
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
    patch: Parameters<ContactLensRepository['updateVariant']>[1]
  ): Promise<ContactLensVariant> {
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.lensColour !== undefined) payload.lens_colour = patch.lensColour;
    if (patch.spherePower !== undefined) payload.sphere_power = patch.spherePower;
    if (patch.cylinderPower !== undefined) payload.cylinder_power = patch.cylinderPower;
    if (patch.axis !== undefined) payload.axis = patch.axis;
    if (patch.addPower !== undefined) payload.add_power = patch.addPower;
    if (patch.baseCurve !== undefined) payload.base_curve = patch.baseCurve;
    if (patch.diameter !== undefined) payload.diameter = patch.diameter;
    if (patch.mrpPaise !== undefined) payload.mrp_paise = patch.mrpPaise;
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
      lensColour: v.lens_colour ? String(v.lens_colour) : undefined,
      spherePower: v.sphere_power ? String(v.sphere_power) : undefined,
      cylinderPower: v.cylinder_power ? String(v.cylinder_power) : undefined,
      axis: v.axis ? String(v.axis) : undefined,
      baseCurve: v.base_curve ? String(v.base_curve) : undefined,
      diameter: v.diameter ? String(v.diameter) : undefined,
      addPower: v.add_power ? String(v.add_power) : undefined,
      sellingPricePaise: Number(v.selling_price_paise),
      mrpPaise: v.mrp_paise !== null && v.mrp_paise !== undefined ? Number(v.mrp_paise) : undefined,
      active: Boolean(v.active ?? true),
      inventory: {
        sku: String(v.sku),
        stockOnHand: Number(v.stock_on_hand ?? 0),
        reservedQuantity: Number(v.reserved_quantity ?? 0),
        availableQuantity: Math.max(0, Number(v.stock_on_hand ?? 0) - Number(v.reserved_quantity ?? 0)),
        lowStockThreshold: Number(v.low_stock_threshold ?? 10),
        manualUnavailable: Boolean(v.manual_unavailable ?? false),
        availability: v.active && !v.manual_unavailable && Number(v.stock_on_hand) > Number(v.reserved_quantity) ? 'IN_STOCK' : 'OUT_OF_STOCK',
        updatedAt: String(v.updated_at),
      },
      isDemoRecord: false,
    };
  }
}
