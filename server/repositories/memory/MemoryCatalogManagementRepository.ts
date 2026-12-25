import { randomUUID } from 'node:crypto';
import { COLLECTIONS, INITIAL_SAMPLE_PRODUCTS } from '../../../src/data/catalogData.js';
import type { PublicCollection, PublicProduct, PublicProductVariant } from '../../../shared/contracts/api.js';
import type {
  ContactLensInventoryRecord,
  ContactLensProduct,
  CreateContactLensInput,
  CreateSpectacleProductInput,
  SpectacleAvailabilityStatus,
  SpectaclePublicationStatus,
  StaffSpectacleProduct,
  StockAdjustmentInput,
  StockMovementRecord,
  UpdateContactLensInput,
  UpdateSpectacleProductInput,
} from '../../../shared/contracts/catalogManagement.js';
import { AppError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import type { CatalogManagementRepository } from '../interfaces/CatalogManagementRepository.js';

function mapInitialSpectacles(): StaffSpectacleProduct[] {
  const now = new Date().toISOString();
  return INITIAL_SAMPLE_PRODUCTS.map((p, idx) => ({
    id: p.id,
    slug: p.slug,
    sku: `SPX-FRM-${String(idx + 1).padStart(3, '0')}`,
    brand: 'SPEXSY Studio',
    name: p.name,
    subtitle: p.subtitle,
    category: p.category,
    collections: [...p.collections],
    shape: p.shape,
    material: p.material,
    weightGrams: p.weightGrams,
    dimensions: { ...p.dimensions },
    fitSize: p.fitSize,
    faceShapes: [...p.faceShapes],
    styleTags: [...p.styleTags],
    usageTags: [...p.usageTags],
    lensCompatibility: [...p.lensCompatibility],
    description: p.description,
    careNote: p.careNote,
    featured: Boolean(p.featured),
    publicationStatus: 'published',
    isActive: true,
    isArchived: false,
    images: p.variants.map((v) => v.image),
    variants: p.variants.map((v) => ({ ...v })),
    storeAvailability: {
      'spexsy-kengeri': Object.fromEntries(p.variants.map((v) => [v.id, 'unknown'])),
      'spexsy-mallathalli': Object.fromEntries(p.variants.map((v) => [v.id, 'unknown'])),
    },
    createdAt: now,
    updatedAt: now,
  }));
}

function seedContactLenses(): ContactLensProduct[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'cl-acuvue-oasys-1day',
      slug: 'acuvue-oasys-1-day-30-pack',
      sku: 'SPX-CL-001',
      name: 'Acuvue Oasys 1-Day with HydraLuxe (30 Pack)',
      brand: 'Acuvue',
      category: 'Contact Lenses',
      description: 'Daily disposable silicone hydrogel lenses designed for long screen hours.',
      images: ['/src/assets/images/contact-lenses-hero.jpg'],
      packSize: '30 Lenses / Box',
      replacementSchedule: 'Daily Disposable',
      lensType: 'Spherical',
      powerOptions: ['-1.00', '-1.50', '-2.00', '-2.50', '-3.00'],
      baseCurve: '8.5 mm',
      diameter: '14.3 mm',
      prescriptionRequired: true,
      sellingPricePaise: 245000,
      isActive: true,
      isArchived: false,
      variants: [
        { id: 'cl-v1-m200', sku: 'SPX-CL-001-M200', label: '-2.00 D', power: '-2.00' },
        { id: 'cl-v1-m250', sku: 'SPX-CL-001-M250', label: '-2.50 D', power: '-2.50' },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function seedInventory(): ContactLensInventoryRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'inv-kengeri-m200',
      productId: 'cl-acuvue-oasys-1day',
      variantId: 'cl-v1-m200',
      storeId: 'spexsy-kengeri',
      sku: 'SPX-CL-001-M200',
      quantityOnHand: 12,
      reservedQuantity: 2,
      availableQuantity: 10,
      lowStockThreshold: 4,
      version: 1,
      updatedAt: now,
      updatedByStaffId: 'staff-admin-01',
    },
    {
      id: 'inv-mallathalli-m200',
      productId: 'cl-acuvue-oasys-1day',
      variantId: 'cl-v1-m200',
      storeId: 'spexsy-mallathalli',
      sku: 'SPX-CL-001-M200',
      quantityOnHand: 3,
      reservedQuantity: 0,
      availableQuantity: 3,
      lowStockThreshold: 4,
      version: 1,
      updatedAt: now,
      updatedByStaffId: 'staff-admin-01',
    },
  ];
}

export class MemoryCatalogManagementRepository implements CatalogManagementRepository {
  private readonly spectacles: StaffSpectacleProduct[];
  private readonly contactLenses: ContactLensProduct[];
  private readonly inventory: ContactLensInventoryRecord[];
  private readonly movements: StockMovementRecord[] = [];
  private readonly usedIdempotencyKeys = new Set<string>();
  private readonly categories: string[] = ['Eyeglasses', 'Sunglasses', 'Blue-Cut', 'Kids', 'Contact Lenses'];
  private readonly collections: PublicCollection[];

  constructor() {
    this.spectacles = mapInitialSpectacles();
    this.contactLenses = seedContactLenses();
    this.inventory = seedInventory();
    this.collections = COLLECTIONS.map((c) => ({
      slug: c.slug,
      title: c.title,
      kicker: c.kicker,
      description: c.description,
      image: c.image,
    }));
  }

  async listSpectacles(includeArchived = false): Promise<StaffSpectacleProduct[]> {
    return this.spectacles
      .filter((s) => (includeArchived ? true : !s.isArchived))
      .map((s) => ({ ...s }));
  }

  async findSpectacleById(idOrSlug: string): Promise<StaffSpectacleProduct | null> {
    return this.spectacles.find((s) => s.id === idOrSlug || s.slug === idOrSlug) ?? null;
  }

  async createSpectacle(input: CreateSpectacleProductInput): Promise<StaffSpectacleProduct> {
    const cleanSku = input.sku.trim().toUpperCase();
    const cleanSlug = input.slug.trim().toLowerCase();
    if (this.spectacles.some((s) => s.sku.toUpperCase() === cleanSku)) {
      throw new AppError(409, 'VALIDATION_ERROR', `Duplicate SKU: ${cleanSku}`);
    }
    if (this.spectacles.some((s) => s.slug.toLowerCase() === cleanSlug)) {
      throw new AppError(409, 'VALIDATION_ERROR', `Duplicate slug: ${cleanSlug}`);
    }

    const now = new Date().toISOString();
    const created: StaffSpectacleProduct = {
      id: cleanSlug,
      slug: cleanSlug,
      sku: cleanSku,
      brand: input.brand?.trim() || 'SPEXSY Studio',
      name: input.name.trim(),
      subtitle: input.subtitle?.trim() || 'Optical Frame',
      category: input.category,
      collections: [...input.collections],
      shape: input.shape.trim(),
      material: input.material.trim(),
      weightGrams: input.weightGrams ?? 18,
      dimensions: input.dimensions ?? { lensMm: 50, bridgeMm: 19, templeMm: 145 },
      fitSize: input.fitSize ?? 'Medium',
      faceShapes: input.faceShapes ?? ['Oval', 'Round'],
      styleTags: input.styleTags ?? ['Contemporary'],
      usageTags: input.usageTags ?? ['Everyday'],
      lensCompatibility: input.lensCompatibility ?? ['Single Vision', 'Blue-Cut'],
      description: input.description.trim(),
      careNote: input.careNote?.trim() || 'Wipe with microfiber cloth.',
      featured: Boolean(input.featured),
      publicationStatus: input.publicationStatus ?? (input.isActive === false ? 'draft' : 'published'),
      isActive: input.publicationStatus ? input.publicationStatus === 'published' : (input.isActive ?? true),
      isArchived: false,
      images: input.images && input.images.length > 0 ? [...input.images] : input.variants.map((v) => v.image),
      variants: input.variants.map((v) => ({ ...v })),
      storeAvailability: {
        'spexsy-kengeri': Object.fromEntries(input.variants.map((v) => [v.id, 'unknown'])),
        'spexsy-mallathalli': Object.fromEntries(input.variants.map((v) => [v.id, 'unknown'])),
      },
      createdAt: now,
      updatedAt: now,
    };
    this.spectacles.unshift(created);
    return created;
  }

  async updateSpectacle(
    idOrSlug: string,
    input: UpdateSpectacleProductInput
  ): Promise<StaffSpectacleProduct | null> {
    const idx = this.spectacles.findIndex((s) => s.id === idOrSlug || s.slug === idOrSlug);
    if (idx === -1) return null;
    const existing = this.spectacles[idx];
    const updated: StaffSpectacleProduct = {
      ...existing,
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.subtitle !== undefined ? { subtitle: input.subtitle.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.featured !== undefined ? { featured: input.featured } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.collections !== undefined ? { collections: [...input.collections] } : {}),
      ...(input.images !== undefined ? { images: [...input.images] } : {}),
      ...(input.variants !== undefined ? { variants: input.variants.map((v) => ({ ...v })) } : {}),
      updatedAt: new Date().toISOString(),
    };
    this.spectacles[idx] = updated;
    return updated;
  }

  async setSpectacleStatus(
    idOrSlug: string,
    patch: { isActive?: boolean; isArchived?: boolean; publicationStatus?: SpectaclePublicationStatus }
  ): Promise<StaffSpectacleProduct | null> {
    const idx = this.spectacles.findIndex((s) => s.id === idOrSlug || s.slug === idOrSlug);
    if (idx === -1) return null;
    const existing = this.spectacles[idx];
    const nextPub: SpectaclePublicationStatus =
      patch.publicationStatus ??
      (patch.isArchived ? 'archived' : patch.isActive === false ? 'inactive' : patch.isActive === true ? 'published' : existing.publicationStatus);
    const updated: StaffSpectacleProduct = {
      ...existing,
      publicationStatus: nextPub,
      isArchived: nextPub === 'archived',
      isActive: nextPub === 'published',
      updatedAt: new Date().toISOString(),
    };
    this.spectacles[idx] = updated;
    return updated;
  }

  async setSpectacleFeatured(idOrSlug: string, featured: boolean): Promise<StaffSpectacleProduct | null> {
    const idx = this.spectacles.findIndex((s) => s.id === idOrSlug || s.slug === idOrSlug);
    if (idx === -1) return null;
    const updated: StaffSpectacleProduct = {
      ...this.spectacles[idx],
      featured,
      updatedAt: new Date().toISOString(),
    };
    this.spectacles[idx] = updated;
    return updated;
  }

  async addSpectacleVariant(
    idOrSlug: string,
    variant: PublicProductVariant
  ): Promise<StaffSpectacleProduct | null> {
    const idx = this.spectacles.findIndex((s) => s.id === idOrSlug || s.slug === idOrSlug);
    if (idx === -1) return null;
    const existing = this.spectacles[idx];
    if (existing.variants.some((v) => v.id === variant.id)) {
      throw new AppError(409, 'VALIDATION_ERROR', `Variant "${variant.id}" already exists.`);
    }
    const updated: StaffSpectacleProduct = {
      ...existing,
      variants: [...existing.variants, { ...variant }],
      storeAvailability: {
        'spexsy-kengeri': { ...(existing.storeAvailability['spexsy-kengeri'] ?? {}), [variant.id]: 'unknown' },
        'spexsy-mallathalli': { ...(existing.storeAvailability['spexsy-mallathalli'] ?? {}), [variant.id]: 'unknown' },
      },
      updatedAt: new Date().toISOString(),
    };
    this.spectacles[idx] = updated;
    return updated;
  }

  async updateSpectacleVariant(
    idOrSlug: string,
    variantId: string,
    patch: Partial<PublicProductVariant>
  ): Promise<StaffSpectacleProduct | null> {
    const idx = this.spectacles.findIndex((s) => s.id === idOrSlug || s.slug === idOrSlug);
    if (idx === -1) return null;
    const existing = this.spectacles[idx];
    const vIdx = existing.variants.findIndex((v) => v.id === variantId);
    if (vIdx === -1) throw new NotFoundError(`Variant "${variantId}" not found.`);
    const nextVariants = existing.variants.map((v, i) => (i === vIdx ? { ...v, ...patch } : v));
    const updated: StaffSpectacleProduct = {
      ...existing,
      variants: nextVariants,
      updatedAt: new Date().toISOString(),
    };
    this.spectacles[idx] = updated;
    return updated;
  }

  async setSpectacleAvailability(
    idOrSlug: string,
    storeId: string,
    variantId: string,
    status: 'available' | 'unavailable'
  ): Promise<StaffSpectacleProduct | null> {
    const idx = this.spectacles.findIndex((s) => s.id === idOrSlug || s.slug === idOrSlug);
    if (idx === -1) return null;
    const existing = this.spectacles[idx];
    if (!existing.variants.some((v) => v.id === variantId)) {
      throw new NotFoundError(`Variant "${variantId}" not found on product.`);
    }
    const nextStoreMap: Record<string, SpectacleAvailabilityStatus> = {
      ...(existing.storeAvailability[storeId] ?? {}),
      [variantId]: status,
    };
    const updated: StaffSpectacleProduct = {
      ...existing,
      storeAvailability: {
        ...existing.storeAvailability,
        [storeId]: nextStoreMap,
      },
      updatedAt: new Date().toISOString(),
    };
    this.spectacles[idx] = updated;
    return updated;
  }

  getPublicSpectacles(): PublicProduct[] {
    return this.spectacles
      .filter((s) => s.isActive && !s.isArchived)
      .map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        subtitle: s.subtitle,
        category: s.category,
        collections: [...s.collections],
        shape: s.shape,
        material: s.material,
        weightGrams: s.weightGrams,
        dimensions: { ...s.dimensions },
        fitSize: s.fitSize,
        faceShapes: [...s.faceShapes],
        styleTags: [...s.styleTags],
        usageTags: [...s.usageTags],
        lensCompatibility: [...s.lensCompatibility],
        description: s.description,
        careNote: s.careNote,
        featured: s.featured,
        variants: s.variants.map((v) => ({ ...v })),
      }));
  }

  async listCategories(): Promise<string[]> {
    return [...this.categories];
  }

  async createCategory(name: string): Promise<string[]> {
    const clean = name.trim();
    if (!this.categories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      this.categories.push(clean);
    }
    return [...this.categories];
  }

  async listCollections(): Promise<PublicCollection[]> {
    return [...this.collections];
  }

  async createCollection(input: PublicCollection): Promise<PublicCollection[]> {
    if (this.collections.some((c) => c.slug === input.slug)) {
      throw new AppError(409, 'VALIDATION_ERROR', `Collection "${input.slug}" already exists.`);
    }
    this.collections.push({ ...input });
    return [...this.collections];
  }

  async listContactLenses(includeArchived = false): Promise<ContactLensProduct[]> {
    return this.contactLenses
      .filter((c) => (includeArchived ? true : !c.isArchived))
      .map((c) => ({ ...c }));
  }

  async findContactLensById(idOrSlug: string): Promise<ContactLensProduct | null> {
    return this.contactLenses.find((c) => c.id === idOrSlug || c.slug === idOrSlug) ?? null;
  }

  async createContactLens(input: CreateContactLensInput): Promise<ContactLensProduct> {
    const cleanSku = input.sku.trim().toUpperCase();
    const cleanSlug = input.slug.trim().toLowerCase();
    if (this.contactLenses.some((c) => c.sku.toUpperCase() === cleanSku)) {
      throw new AppError(409, 'VALIDATION_ERROR', `Duplicate contact lens SKU: ${cleanSku}`);
    }
    if (this.contactLenses.some((c) => c.slug.toLowerCase() === cleanSlug)) {
      throw new AppError(409, 'VALIDATION_ERROR', `Duplicate contact lens slug: ${cleanSlug}`);
    }
    const now = new Date().toISOString();
    const created: ContactLensProduct = {
      id: cleanSlug,
      slug: cleanSlug,
      sku: cleanSku,
      name: input.name.trim(),
      brand: input.brand.trim(),
      category: 'Contact Lenses',
      description: input.description.trim(),
      images: input.images ? [...input.images] : [],
      packSize: input.packSize.trim(),
      replacementSchedule: input.replacementSchedule,
      lensType: input.lensType,
      powerOptions: [...input.powerOptions],
      cylinderOptions: input.cylinderOptions ? [...input.cylinderOptions] : undefined,
      axisOptions: input.axisOptions ? [...input.axisOptions] : undefined,
      additionOptions: input.additionOptions ? [...input.additionOptions] : undefined,
      baseCurve: input.baseCurve.trim(),
      diameter: input.diameter.trim(),
      colorOptions: input.colorOptions ? [...input.colorOptions] : undefined,
      prescriptionRequired: input.prescriptionRequired ?? true,
      sellingPricePaise: input.sellingPricePaise,
      isActive: input.isActive ?? true,
      isArchived: false,
      variants: input.variants.map((v) => ({ ...v })),
      createdAt: now,
      updatedAt: now,
    };
    this.contactLenses.unshift(created);
    return created;
  }

  async updateContactLens(
    idOrSlug: string,
    input: UpdateContactLensInput
  ): Promise<ContactLensProduct | null> {
    const idx = this.contactLenses.findIndex((c) => c.id === idOrSlug || c.slug === idOrSlug);
    if (idx === -1) return null;
    const existing = this.contactLenses[idx];
    const updated: ContactLensProduct = {
      ...existing,
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.sellingPricePaise !== undefined ? { sellingPricePaise: input.sellingPricePaise } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.variants !== undefined ? { variants: input.variants.map((v) => ({ ...v })) } : {}),
      updatedAt: new Date().toISOString(),
    };
    this.contactLenses[idx] = updated;
    return updated;
  }

  async listInventory(filters?: {
    storeId?: string;
    productId?: string;
  }): Promise<ContactLensInventoryRecord[]> {
    return this.inventory.filter(
      (r) =>
        (!filters?.storeId || r.storeId === filters.storeId) &&
        (!filters?.productId || r.productId === filters.productId)
    );
  }

  async listLowStockInventory(storeId?: string): Promise<ContactLensInventoryRecord[]> {
    return this.inventory.filter(
      (r) =>
        (!storeId || r.storeId === storeId) &&
        r.availableQuantity <= r.lowStockThreshold
    );
  }

  async adjustInventory(
    input: StockAdjustmentInput,
    actorStaffId: string
  ): Promise<{ record: ContactLensInventoryRecord; movement: StockMovementRecord }> {
    if (this.usedIdempotencyKeys.has(input.idempotencyKey)) {
      throw new AppError(409, 'VALIDATION_ERROR', 'Duplicate stock adjustment request.');
    }

    const lens = await this.findContactLensById(input.productId);
    if (!lens) {
      throw new NotFoundError('Contact lens product not found.');
    }
    const variant = lens.variants.find((v) => v.id === input.variantId);
    if (!variant) {
      throw new NotFoundError('Contact lens variant not found.');
    }

    let idx = this.inventory.findIndex(
      (r) =>
        r.productId === lens.id &&
        r.variantId === variant.id &&
        r.storeId === input.storeId
    );

    if (idx === -1) {
      const initial: ContactLensInventoryRecord = {
        id: `inv-${randomUUID()}`,
        productId: lens.id,
        variantId: variant.id,
        storeId: input.storeId,
        sku: variant.sku,
        quantityOnHand: 0,
        reservedQuantity: 0,
        availableQuantity: 0,
        lowStockThreshold: input.lowStockThreshold ?? 4,
        version: 0,
        updatedAt: new Date().toISOString(),
        updatedByStaffId: actorStaffId,
      };
      this.inventory.push(initial);
      idx = this.inventory.length - 1;
    }

    const existing = this.inventory[idx];
    if (input.expectedVersion !== undefined && existing.version !== input.expectedVersion) {
      throw new AppError(409, 'VALIDATION_ERROR', 'Inventory version conflict. Please refresh.');
    }

    let nextOnHand = existing.quantityOnHand;
    let nextReserved = existing.reservedQuantity;

    if (input.movementType === 'reserved') {
      nextReserved += input.quantityDelta;
    } else if (input.movementType === 'released') {
      nextReserved -= Math.abs(input.quantityDelta);
    } else {
      nextOnHand += input.quantityDelta;
    }

    if (nextOnHand < 0) {
      throw new ValidationError('Inventory quantity on hand cannot be negative.');
    }
    if (nextReserved < 0 || nextReserved > nextOnHand) {
      throw new ValidationError('Reserved quantity cannot exceed physical stock or be negative.');
    }

    const now = new Date().toISOString();
    const updated: ContactLensInventoryRecord = {
      ...existing,
      quantityOnHand: nextOnHand,
      reservedQuantity: nextReserved,
      availableQuantity: nextOnHand - nextReserved,
      lowStockThreshold: input.lowStockThreshold ?? existing.lowStockThreshold,
      version: existing.version + 1,
      updatedAt: now,
      updatedByStaffId: actorStaffId,
    };
    this.inventory[idx] = updated;

    const movement: StockMovementRecord = {
      id: `mov-${randomUUID()}`,
      productId: lens.id,
      variantId: variant.id,
      storeId: input.storeId,
      sku: variant.sku,
      movementType: input.movementType,
      quantityDelta: input.quantityDelta,
      previousOnHand: existing.quantityOnHand,
      newOnHand: nextOnHand,
      previousReserved: existing.reservedQuantity,
      newReserved: nextReserved,
      reason: input.reason.trim(),
      idempotencyKey: input.idempotencyKey,
      actorStaffId,
      createdAt: now,
    };
    this.movements.unshift(movement);
    this.usedIdempotencyKeys.add(input.idempotencyKey);

    return { record: updated, movement };
  }

  async listStockMovements(filters?: {
    storeId?: string;
    productId?: string;
    limit?: number;
  }): Promise<StockMovementRecord[]> {
    const filtered = this.movements.filter(
      (m) =>
        (!filters?.storeId || m.storeId === filters.storeId) &&
        (!filters?.productId || m.productId === filters.productId)
    );
    return filtered.slice(0, filters?.limit ?? 50);
  }
}
