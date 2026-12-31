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
  ReplacementSchedule,
} from '../../../shared/contracts/contactLenses.js';
import { AppError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import type { ContactLensQueryOptions, ContactLensRepository } from '../interfaces/ContactLensRepository.js';

const SEED_IMAGE_BY_ID: Record<string, string> = {
  'cl-01': '/images/temporary/contact-lenses/daily-clear-30-pack.webp',
  'cl-02': '/images/temporary/contact-lenses/monthly-clear-pack.webp',
  'cl-03': '/images/temporary/contact-lenses/monthly-clear-pack.webp',
  'cl-04': '/images/temporary/contact-lenses/two-week-clear-6-pack.webp',
  'cl-05': '/images/temporary/contact-lenses/colour-natural-brown.webp',
  'cl-06': '/images/temporary/contact-lenses/colour-ocean-blue.webp',
  'cl-07': '/images/temporary/contact-lenses/colour-mist-grey.webp',
  'cl-08': '/images/temporary/contact-lenses/toric-monthly-3-pack.webp',
  'cl-09': '/images/temporary/contact-lenses/multifocal-monthly-3-pack.webp',
  'cl-10': '/images/temporary/accessories/solution-120ml.webp',
  'cl-11': '/images/temporary/accessories/solution-360ml-kit.webp',
  'cl-12': '/images/temporary/accessories/contact-lens-storage-case.webp',
};

function getTodayIst(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
}

function computeAvailability(
  inv: Pick<ContactLensInventory, 'stockOnHand' | 'reservedQuantity' | 'lowStockThreshold' | 'manualUnavailable'>,
  status: ContactLensProductStatus
): ContactLensAvailability {
  if (status === 'ARCHIVED') return 'ARCHIVED';
  if (inv.manualUnavailable) return 'TEMPORARILY_UNAVAILABLE';
  const available = Math.max(0, inv.stockOnHand - inv.reservedQuantity);
  if (available <= 0) return 'OUT_OF_STOCK';
  if (available <= inv.lowStockThreshold) return 'LOW_STOCK';
  return 'IN_STOCK';
}

export class MemoryContactLensRepository implements ContactLensRepository {
  private readonly categories: ContactLensCategory[] = [
    { id: 'cat-daily', name: 'Daily Disposable', slug: 'daily-disposable', description: 'Fresh single-use lenses every day.', active: true, sortOrder: 1 },
    { id: 'cat-monthly', name: 'Monthly Disposable', slug: 'monthly-disposable', description: '30-day replacement schedule lenses.', active: true, sortOrder: 2 },
    { id: 'cat-two-week', name: 'Two-Week Disposable', slug: 'two-week-disposable', description: '14-day replacement schedule lenses.', active: true, sortOrder: 3 },
    { id: 'cat-coloured', name: 'Coloured Contact Lenses', slug: 'coloured-contact-lenses', description: 'Cosmetic tinted lenses.', active: true, sortOrder: 4 },
    { id: 'cat-toric', name: 'Toric Contact Lenses', slug: 'toric-contact-lenses', description: 'Astigmatism-correcting cylinder & axis lenses.', active: true, sortOrder: 5 },
    { id: 'cat-multifocal', name: 'Multifocal Contact Lenses', slug: 'multifocal-contact-lenses', description: 'Near and distance addition power lenses.', active: true, sortOrder: 6 },
    { id: 'cat-solutions', name: 'Lens Solutions and Accessories', slug: 'lens-solutions-accessories', description: 'Multipurpose solutions and storage cases.', active: true, sortOrder: 7 },
  ];

  private readonly brands: ContactLensBrand[] = [
    { id: 'brand-unbranded', name: 'Studio Standard (Demo)', slug: 'studio-standard-demo', active: true },
  ];

  private readonly products = new Map<string, ContactLensProduct>();
  private readonly batches: ContactLensBatch[] = [];
  private readonly movements: ContactLensInventoryMovement[] = [];
  private readonly seenIdempotencyKeys = new Set<string>();

  constructor() {
    const now = new Date().toISOString();
    const seeds: Array<{
      id: string;
      slug: string;
      sku: string;
      name: string;
      categoryId: string;
      categoryIds: string[];
      productType: ContactLensType;
      replacementSchedule: ReplacementSchedule;
      packSize: string;
      sellingPricePaise: number;
      description: string;
      featured?: boolean;
      lensColour?: string;
      supportedPowers?: string[];
    }> = [
      {
        id: 'cl-01',
        slug: 'daily-clear-30-pack',
        sku: 'SPX-CL-DLY-30',
        name: 'Daily Clear Contact Lenses',
        categoryId: 'cat-daily',
        categoryIds: ['cat-daily'],
        productType: 'clear',
        replacementSchedule: 'daily',
        packSize: '30 lenses',
        sellingPricePaise: 269900,
        description: 'Generic demonstration daily disposable clear contact lenses (30-pack).',
        featured: true,
        supportedPowers: ['-1.00', '-1.50', '-2.00', '-2.50', '-3.00', '+1.00'],
      },
      {
        id: 'cl-02',
        slug: 'monthly-clear-3-pack',
        sku: 'SPX-CL-MTH-03',
        name: 'Monthly Clear Contact Lenses',
        categoryId: 'cat-monthly',
        categoryIds: ['cat-monthly'],
        productType: 'clear',
        replacementSchedule: 'monthly',
        packSize: '3 lenses',
        sellingPricePaise: 74900,
        description: 'Generic demonstration monthly disposable clear contact lenses (3-pack).',
        featured: true,
        supportedPowers: ['-1.00', '-2.00', '-3.00', '-4.00', '+1.50'],
      },
      {
        id: 'cl-03',
        slug: 'monthly-clear-6-pack',
        sku: 'SPX-CL-MTH-06',
        name: 'Monthly Clear Contact Lenses',
        categoryId: 'cat-monthly',
        categoryIds: ['cat-monthly'],
        productType: 'clear',
        replacementSchedule: 'monthly',
        packSize: '6 lenses',
        sellingPricePaise: 149900,
        description: 'Generic demonstration monthly disposable clear contact lenses (6-pack).',
        supportedPowers: ['-1.00', '-2.00', '-3.00', '-4.00'],
      },
      {
        id: 'cl-04',
        slug: 'two-week-clear-6-pack',
        sku: 'SPX-CL-2WK-06',
        name: 'Two-Week Clear Contact Lenses',
        categoryId: 'cat-two-week',
        categoryIds: ['cat-two-week'],
        productType: 'clear',
        replacementSchedule: 'two-week',
        packSize: '6 lenses',
        sellingPricePaise: 159900,
        description: 'Generic demonstration two-week disposable clear contact lenses (6-pack).',
        supportedPowers: ['-1.00', '-2.00', '-3.00'],
      },
      {
        id: 'cl-05',
        slug: 'natural-brown-colour-2-pack',
        sku: 'SPX-CL-COL-BRN',
        name: 'Natural Brown Colour Lenses',
        categoryId: 'cat-coloured',
        categoryIds: ['cat-coloured', 'cat-monthly'],
        productType: 'coloured',
        replacementSchedule: 'monthly',
        packSize: '2 lenses',
        sellingPricePaise: 119900,
        lensColour: 'Natural Brown',
        description: 'Generic demonstration coloured contact lenses in Natural Brown (2-pack).',
        supportedPowers: ['0.00', '-1.00', '-2.00'],
      },
      {
        id: 'cl-06',
        slug: 'ocean-blue-colour-2-pack',
        sku: 'SPX-CL-COL-BLU',
        name: 'Ocean Blue Colour Lenses',
        categoryId: 'cat-coloured',
        categoryIds: ['cat-coloured', 'cat-monthly'],
        productType: 'coloured',
        replacementSchedule: 'monthly',
        packSize: '2 lenses',
        sellingPricePaise: 119900,
        lensColour: 'Ocean Blue',
        description: 'Generic demonstration coloured contact lenses in Ocean Blue (2-pack).',
        supportedPowers: ['0.00', '-1.00', '-2.00'],
      },
      {
        id: 'cl-07',
        slug: 'mist-grey-colour-2-pack',
        sku: 'SPX-CL-COL-GRY',
        name: 'Mist Grey Colour Lenses',
        categoryId: 'cat-coloured',
        categoryIds: ['cat-coloured', 'cat-monthly'],
        productType: 'coloured',
        replacementSchedule: 'monthly',
        packSize: '2 lenses',
        sellingPricePaise: 119900,
        lensColour: 'Mist Grey',
        description: 'Generic demonstration coloured contact lenses in Mist Grey (2-pack).',
        supportedPowers: ['0.00', '-1.00', '-2.00'],
      },
      {
        id: 'cl-08',
        slug: 'monthly-toric-3-pack',
        sku: 'SPX-CL-TOR-03',
        name: 'Monthly Toric Contact Lenses',
        categoryId: 'cat-toric',
        categoryIds: ['cat-toric', 'cat-monthly'],
        productType: 'toric',
        replacementSchedule: 'monthly',
        packSize: '3 lenses',
        sellingPricePaise: 109900,
        description: 'Generic demonstration monthly toric contact lenses for astigmatism (3-pack).',
        supportedPowers: ['-1.00 / -0.75 x 180', '-2.00 / -1.25 x 90'],
      },
      {
        id: 'cl-09',
        slug: 'monthly-multifocal-3-pack',
        sku: 'SPX-CL-MUL-03',
        name: 'Monthly Multifocal Contact Lenses',
        categoryId: 'cat-multifocal',
        categoryIds: ['cat-multifocal', 'cat-monthly'],
        productType: 'multifocal',
        replacementSchedule: 'monthly',
        packSize: '3 lenses',
        sellingPricePaise: 324900,
        description: 'Generic demonstration monthly multifocal contact lenses (3-pack).',
        supportedPowers: ['-1.00 ADD +1.50', '+1.00 ADD +2.00'],
      },
      {
        id: 'cl-10',
        slug: 'multipurpose-solution-120ml',
        sku: 'SPX-CL-SOL-120',
        name: 'Multipurpose Lens Solution',
        categoryId: 'cat-solutions',
        categoryIds: ['cat-solutions'],
        productType: 'solution',
        replacementSchedule: 'solution-accessory',
        packSize: '120 ml',
        sellingPricePaise: 25900,
        description: 'Generic demonstration multipurpose contact lens care solution (120 ml).',
      },
      {
        id: 'cl-11',
        slug: 'multipurpose-solution-360ml',
        sku: 'SPX-CL-SOL-360',
        name: 'Multipurpose Lens Solution',
        categoryId: 'cat-solutions',
        categoryIds: ['cat-solutions'],
        productType: 'solution',
        replacementSchedule: 'solution-accessory',
        packSize: '360 ml',
        sellingPricePaise: 41900,
        description: 'Generic demonstration multipurpose contact lens care solution (360 ml).',
      },
      {
        id: 'cl-12',
        slug: 'contact-lens-storage-case',
        sku: 'SPX-CL-CASE-01',
        name: 'Contact Lens Storage Case',
        categoryId: 'cat-solutions',
        categoryIds: ['cat-solutions'],
        productType: 'accessory',
        replacementSchedule: 'solution-accessory',
        packSize: '1 case',
        sellingPricePaise: 9900,
        description: 'Generic demonstration contact lens storage case (1 case).',
      },
    ];

    for (const s of seeds) {
      const inv: ContactLensInventory = {
        sku: s.sku,
        stockOnHand: 100,
        reservedQuantity: 0,
        availableQuantity: 100,
        lowStockThreshold: 10,
        manualUnavailable: false,
        availability: 'IN_STOCK',
        updatedAt: now,
      };
      this.products.set(s.id, {
        id: s.id,
        slug: s.slug,
        name: s.name,
        categoryId: s.categoryId,
        categoryIds: s.categoryIds,
        brandId: 'brand-unbranded',
        description: s.description,
        productType: s.productType,
        replacementSchedule: s.replacementSchedule,
        packSize: s.packSize,
        sellingPricePaise: s.sellingPricePaise,
        images: [
          {
            id: `${s.id}-img-1`,
            url: SEED_IMAGE_BY_ID[s.id] || '/images/contact-lens-placeholder.svg',
            altText: `${s.name} (${s.packSize})`,
            isPrimary: true,
          },
        ],
        variants: [
          {
            id: `${s.id}-var-1`,
            productId: s.id,
            sku: s.sku,
            label: s.packSize,
            packSize: s.packSize,
            lensColour: s.lensColour,
            supportedPowers: s.supportedPowers,
            sellingPricePaise: s.sellingPricePaise,
            inventory: inv,
            isDemoRecord: true,
          },
        ],
        featured: Boolean(s.featured),
        status: 'PUBLISHED',
        isDemoRecord: true,
        createdAt: now,
        updatedAt: now,
      });

      this.movements.push({
        id: crypto.randomUUID(),
        sku: s.sku,
        delta: 100,
        reason: 'INITIAL_SEED',
        note: 'Initial centralized development stock (100 packs)',
        actedByStaffId: 'system-seed',
        createdAt: now,
      });
    }
  }

  async listCategories(includeInactive = false): Promise<ContactLensCategory[]> {
    return this.categories
      .filter((c) => includeInactive || c.active)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async upsertCategory(input: {
    id?: string;
    name: string;
    slug: string;
    description: string;
    active: boolean;
    sortOrder: number;
  }): Promise<ContactLensCategory> {
    if (input.id) {
      const existing = this.categories.find((c) => c.id === input.id);
      if (existing) {
        existing.name = input.name;
        existing.slug = input.slug;
        existing.description = input.description;
        existing.active = input.active;
        existing.sortOrder = input.sortOrder;
        return { ...existing };
      }
    }
    const created: ContactLensCategory = {
      id: input.id || `cat-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name,
      slug: input.slug,
      description: input.description,
      active: input.active,
      sortOrder: input.sortOrder,
    };
    this.categories.push(created);
    return { ...created };
  }

  async listBrands(includeInactive = false): Promise<ContactLensBrand[]> {
    return this.brands.filter((b) => includeInactive || b.active);
  }

  async listProducts(options: ContactLensQueryOptions = {}): Promise<ContactLensProduct[]> {
    const q = options.q?.trim().toLowerCase();
    let list = Array.from(this.products.values()).filter((p) => {
      if (!options.includeUnpublished && p.status !== 'PUBLISHED') return false;
      if (options.category && !p.categoryIds.includes(options.category) && p.categoryId !== options.category) {
        return false;
      }
      if (options.schedule && p.replacementSchedule !== options.schedule) return false;
      if (options.lensType && p.productType !== options.lensType) return false;
      if (q) {
        const hay = `${p.name} ${p.description} ${p.packSize} ${p.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (options.sort === 'price-asc') {
      list = list.sort((a, b) => a.sellingPricePaise - b.sellingPricePaise);
    } else if (options.sort === 'price-desc') {
      list = list.sort((a, b) => b.sellingPricePaise - a.sellingPricePaise);
    } else if (options.sort === 'name') {
      list = list.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      list = list.sort((a, b) => Number(b.featured) - Number(a.featured));
    }

    return list;
  }

  async findProductBySlug(slug: string, includeUnpublished = false): Promise<ContactLensProduct | null> {
    for (const p of this.products.values()) {
      if (p.slug === slug && (includeUnpublished || p.status === 'PUBLISHED')) {
        return p;
      }
    }
    return null;
  }

  async findProductById(id: string, includeUnpublished = false): Promise<ContactLensProduct | null> {
    const p = this.products.get(id);
    if (!p) return null;
    if (!includeUnpublished && p.status !== 'PUBLISHED') return null;
    return p;
  }

  async createProduct(
    staffId: string,
    input: {
      name: string;
      slug: string;
      categoryId: string;
      categoryIds?: string[];
      brandId?: string;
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
      lowStockThreshold?: number;
      images?: Array<{ id?: string; url: string; altText: string; isPrimary: boolean }>;
    }
  ): Promise<ContactLensProduct> {
    if (input.sellingPricePaise <= 0) {
      throw new ValidationError('Selling price must be greater than zero.');
    }
    if (!this.categories.some((c) => c.id === input.categoryId)) {
      throw new ValidationError('Invalid contact lens category.');
    }
    const now = new Date().toISOString();
    const id = `cl-${crypto.randomUUID().slice(0, 8)}`;
    const sku = input.sku || `SPX-CL-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const stockOnHand = Math.max(0, input.initialStock ?? 0);
    const lowStockThreshold = Math.max(0, input.lowStockThreshold ?? 10);
    const status: ContactLensProductStatus = input.status ?? 'DRAFT';

    const inv: ContactLensInventory = {
      sku,
      stockOnHand,
      reservedQuantity: 0,
      availableQuantity: stockOnHand,
      lowStockThreshold,
      manualUnavailable: false,
      availability: computeAvailability(
        { stockOnHand, reservedQuantity: 0, lowStockThreshold, manualUnavailable: false },
        status
      ),
      updatedAt: now,
    };

    const images = input.images?.length
      ? input.images.map((img, idx) => ({
          id: img.id || `${id}-img-${idx + 1}`,
          url: img.url,
          altText: img.altText,
          isPrimary: img.isPrimary,
        }))
      : [
          {
            id: `${id}-img-1`,
            url: '/images/contact-lenses/neutral-placeholder.svg',
            altText: `${input.name} (${input.packSize})`,
            isPrimary: true,
          },
        ];

    const product: ContactLensProduct = {
      id,
      slug: input.slug,
      name: input.name,
      categoryId: input.categoryId,
      categoryIds: input.categoryIds?.length ? input.categoryIds : [input.categoryId],
      brandId: input.brandId || undefined,
      description: input.description,
      productType: input.productType,
      replacementSchedule: input.replacementSchedule,
      packSize: input.packSize,
      sellingPricePaise: input.sellingPricePaise,
      mrpPaise: input.mrpPaise,
      images,
      variants: [
        {
          id: `${id}-var-1`,
          productId: id,
          sku,
          label: input.packSize,
          packSize: input.packSize,
          sellingPricePaise: input.sellingPricePaise,
          mrpPaise: input.mrpPaise,
          inventory: inv,
          isDemoRecord: true,
        },
      ],
      featured: Boolean(input.featured),
      status,
      isDemoRecord: true,
      createdAt: now,
      updatedAt: now,
    };

    this.products.set(id, product);
    this.movements.push({
      id: crypto.randomUUID(),
      sku,
      delta: stockOnHand,
      reason: 'INITIAL_SEED',
      note: 'Product created',
      actedByStaffId: staffId,
      createdAt: now,
    });
    return product;
  }

  async updateProduct(
    productId: string,
    patch: {
      name?: string;
      description?: string;
      categoryId?: string;
      categoryIds?: string[];
      brandId?: string | null;
      productType?: ContactLensType;
      replacementSchedule?: ReplacementSchedule;
      sellingPricePaise?: number;
      mrpPaise?: number | null;
      featured?: boolean;
      status?: ContactLensProductStatus;
      packSize?: string;
      lowStockThreshold?: number;
      images?: Array<{ id?: string; url: string; altText: string; isPrimary: boolean }>;
    }
  ): Promise<ContactLensProduct> {
    const product = this.products.get(productId);
    if (!product) {
      throw new NotFoundError('Contact lens product not found.');
    }
    if (typeof patch.sellingPricePaise === 'number' && patch.sellingPricePaise <= 0) {
      throw new ValidationError('Selling price must be greater than zero.');
    }
    if (patch.categoryId !== undefined && !this.categories.some((c) => c.id === patch.categoryId)) {
      throw new ValidationError('Invalid contact lens category.');
    }
    if (patch.name !== undefined) product.name = patch.name;
    if (patch.description !== undefined) product.description = patch.description;
    if (patch.categoryId !== undefined) {
      product.categoryId = patch.categoryId;
      product.categoryIds = patch.categoryIds?.length ? patch.categoryIds : [patch.categoryId];
    } else if (patch.categoryIds !== undefined) {
      product.categoryIds = patch.categoryIds;
    }
    if (patch.brandId !== undefined) product.brandId = patch.brandId || undefined;
    if (patch.productType !== undefined) product.productType = patch.productType;
    if (patch.replacementSchedule !== undefined) product.replacementSchedule = patch.replacementSchedule;
    if (patch.sellingPricePaise !== undefined) {
      product.sellingPricePaise = patch.sellingPricePaise;
      for (const v of product.variants) v.sellingPricePaise = patch.sellingPricePaise;
    }
    if (patch.mrpPaise !== undefined) product.mrpPaise = patch.mrpPaise ?? undefined;
    if (patch.featured !== undefined) product.featured = patch.featured;
    if (patch.packSize !== undefined) product.packSize = patch.packSize;
    if (typeof patch.lowStockThreshold === 'number' && patch.lowStockThreshold >= 0) {
      for (const v of product.variants) {
        v.inventory.lowStockThreshold = patch.lowStockThreshold;
        v.inventory.availability = computeAvailability(v.inventory, product.status);
      }
    }
    if (patch.images !== undefined) {
      const normalized = patch.images.map((img, idx) => ({
        id: img.id || `${product.id}-img-${idx + 1}`,
        url: img.url,
        altText: img.altText,
        isPrimary: img.isPrimary,
      }));
      if (normalized.length > 0 && !normalized.some((i) => i.isPrimary)) {
        normalized[0].isPrimary = true;
      }
      product.images = normalized;
    }
    if (patch.status !== undefined) {
      product.status = patch.status;
      for (const v of product.variants) {
        v.inventory.availability = computeAvailability(v.inventory, product.status);
      }
    }
    product.updatedAt = new Date().toISOString();
    return product;
  }

  async addVariant(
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
  ) {
    const product = this.products.get(productId);
    if (!product) {
      throw new NotFoundError('Contact lens product not found.');
    }
    const skuNorm = input.sku.trim();
    for (const p of this.products.values()) {
      if (p.variants.some((v) => v.sku.toLowerCase() === skuNorm.toLowerCase())) {
        throw new AppError(409, 'RESOURCE_CONFLICT' as never, `SKU ${skuNorm} already exists.`);
      }
    }
    const now = new Date().toISOString();
    const stockOnHand = Math.max(0, input.initialStock ?? 0);
    const lowStockThreshold = Math.max(0, input.lowStockThreshold ?? 10);
    const active = input.active ?? true;
    const inv: ContactLensInventory = {
      sku: skuNorm,
      stockOnHand,
      reservedQuantity: 0,
      availableQuantity: stockOnHand,
      lowStockThreshold,
      manualUnavailable: !active,
      availability: computeAvailability(
        { stockOnHand, reservedQuantity: 0, lowStockThreshold, manualUnavailable: !active },
        product.status
      ),
      updatedAt: now,
    };
    const variant = {
      id: `${product.id}-var-${crypto.randomUUID().slice(0, 6)}`,
      productId: product.id,
      sku: skuNorm,
      label: input.label,
      packSize: input.packSize,
      lensColour: input.lensColour,
      spherePower: input.spherePower,
      cylinderPower: input.cylinderPower,
      axis: input.axis,
      addPower: input.addPower,
      baseCurve: input.baseCurve,
      diameter: input.diameter,
      sellingPricePaise: input.sellingPricePaise,
      mrpPaise: input.mrpPaise,
      active,
      inventory: inv,
      isDemoRecord: true,
    };
    product.variants.push(variant);
    product.updatedAt = now;
    if (stockOnHand > 0) {
      this.movements.push({
        id: crypto.randomUUID(),
        sku: skuNorm,
        delta: stockOnHand,
        reason: 'INITIAL_SEED',
        note: 'Initial variant stock',
        actedByStaffId: staffId,
        createdAt: now,
      });
    }
    return variant;
  }

  async updateVariant(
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
  ) {
    for (const product of this.products.values()) {
      const variant = product.variants.find((v) => v.id === variantId);
      if (!variant) continue;
      if (patch.label !== undefined) variant.label = patch.label;
      if (patch.packSize !== undefined) variant.packSize = patch.packSize;
      if (patch.lensColour !== undefined) variant.lensColour = patch.lensColour;
      if (patch.spherePower !== undefined) variant.spherePower = patch.spherePower;
      if (patch.cylinderPower !== undefined) variant.cylinderPower = patch.cylinderPower;
      if (patch.axis !== undefined) variant.axis = patch.axis;
      if (patch.addPower !== undefined) variant.addPower = patch.addPower;
      if (patch.baseCurve !== undefined) variant.baseCurve = patch.baseCurve;
      if (patch.diameter !== undefined) variant.diameter = patch.diameter;
      if (patch.sellingPricePaise !== undefined) variant.sellingPricePaise = patch.sellingPricePaise;
      if (patch.mrpPaise !== undefined) variant.mrpPaise = patch.mrpPaise;
      if (typeof patch.lowStockThreshold === 'number' && patch.lowStockThreshold >= 0) {
        variant.inventory.lowStockThreshold = patch.lowStockThreshold;
      }
      if (typeof patch.active === 'boolean') {
        variant.active = patch.active;
        variant.inventory.manualUnavailable = !patch.active;
      }
      variant.inventory.availability = computeAvailability(variant.inventory, product.status);
      variant.inventory.updatedAt = new Date().toISOString();
      product.updatedAt = variant.inventory.updatedAt;
      return variant;
    }
    throw new NotFoundError('Contact lens variant not found.');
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
    if (input.idempotencyKey && this.seenIdempotencyKeys.has(input.idempotencyKey)) {
      throw new AppError(409, 'RESOURCE_CONFLICT' as never, 'Duplicate inventory adjustment.');
    }

    for (const product of this.products.values()) {
      for (const variant of product.variants) {
        if (variant.sku !== sku) continue;
        const inv = variant.inventory;
        let delta = 0;

        if (input.mode === 'add') {
          const qty = input.quantity ?? 0;
          if (qty < 0) throw new ValidationError('Quantity cannot be negative.');
          inv.stockOnHand += qty;
          delta = qty;
        } else if (input.mode === 'reduce') {
          const qty = input.quantity ?? 0;
          if (qty < 0) throw new ValidationError('Quantity cannot be negative.');
          if (inv.stockOnHand - qty < inv.reservedQuantity) {
            throw new ValidationError('Stock reduction would result in negative available stock.');
          }
          inv.stockOnHand -= qty;
          delta = -qty;
        } else if (input.mode === 'correct') {
          const qty = input.quantity ?? 0;
          if (qty < inv.reservedQuantity) {
            throw new ValidationError('Corrected stock cannot be negative or below reserved quantity.');
          }
          delta = qty - inv.stockOnHand;
          inv.stockOnHand = qty;
        } else if (input.mode === 'set_availability') {
          if (typeof input.manualUnavailable === 'boolean') {
            inv.manualUnavailable = input.manualUnavailable;
          }
        }

        if (typeof input.lowStockThreshold === 'number' && input.lowStockThreshold >= 0) {
          inv.lowStockThreshold = input.lowStockThreshold;
        }

        inv.availableQuantity = Math.max(0, inv.stockOnHand - inv.reservedQuantity);
        inv.availability = computeAvailability(inv, product.status);
        inv.updatedAt = new Date().toISOString();

        if (input.idempotencyKey) {
          this.seenIdempotencyKeys.add(input.idempotencyKey);
        }

        if (delta !== 0) {
          this.movements.push({
            id: crypto.randomUUID(),
            sku,
            delta,
            reason:
              input.mode === 'add'
                ? 'STOCK_ADD'
                : input.mode === 'reduce'
                  ? 'STOCK_REDUCE'
                  : 'STOCK_CORRECTION',
            note: input.note,
            actedByStaffId: staffId,
            createdAt: inv.updatedAt,
          });
        }
        return { ...inv };
      }
    }

    throw new NotFoundError(`SKU ${sku} not found.`);
  }

  async listBatches(sku?: string): Promise<ContactLensBatch[]> {
    const today = getTodayIst();
    return this.batches
      .filter((b) => (!sku || b.sku === sku) && b.expiryDateIst >= today)
      .map((b) => ({ ...b, isExpired: b.expiryDateIst < today }));
  }

  async addBatch(input: {
    sku: string;
    batchNumber: string;
    expiryDateIst: string;
    quantity: number;
  }): Promise<ContactLensBatch> {
    const today = getTodayIst();
    if (input.expiryDateIst < today) {
      throw new ValidationError('Cannot add an already expired batch.');
    }
    const batch: ContactLensBatch = {
      id: crypto.randomUUID(),
      sku: input.sku,
      batchNumber: input.batchNumber,
      expiryDateIst: input.expiryDateIst,
      quantity: input.quantity,
      isExpired: false,
      createdAt: new Date().toISOString(),
    };
    this.batches.push(batch);
    return { ...batch };
  }

  async listMovements(sku?: string): Promise<ContactLensInventoryMovement[]> {
    return this.movements
      .filter((m) => !sku || m.sku === sku)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getPublicAvailability(productId: string) {
    const product = await this.findProductById(productId, false);
    if (!product) return null;
    const variants = product.variants.map((v) => ({
      variantId: v.id,
      sku: v.sku,
      label: v.label,
      availability: v.inventory.availability,
    }));
    const states = variants.map((v) => v.availability);
    const availability: ContactLensAvailability = states.includes('IN_STOCK')
      ? 'IN_STOCK'
      : states.includes('LOW_STOCK')
        ? 'LOW_STOCK'
        : states.includes('OUT_OF_STOCK')
          ? 'OUT_OF_STOCK'
          : 'TEMPORARILY_UNAVAILABLE';
    return {
      productId: product.id,
      availability,
      variants,
    };
  }
}
