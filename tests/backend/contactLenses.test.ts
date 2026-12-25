import { describe, expect, it } from 'vitest';
import { ROLE_PERMISSIONS } from '../../server/authorization/rolePermissions.js';
import { adjustContactLensInventorySchema } from '../../server/modules/contactLenses/contactLens.schemas.js';
import { MemoryContactLensRepository } from '../../server/repositories/memory/MemoryContactLensRepository.js';
import { LocalDevImageStorage } from '../../server/storage/LocalDevImageStorage.js';
import os from 'node:os';
import path from 'node:path';

describe('SPEXSY Phase 3.10 Contact Lens Catalog & Centralized Inventory', () => {
  it('seeds 7 categories and 12 unbranded demo products with 100 shared stock each', async () => {
    const repo = new MemoryContactLensRepository();
    const categories = await repo.listCategories();
    const products = await repo.listProducts();

    expect(categories.length).toBe(7);
    expect(products.length).toBe(12);
    for (const p of products) {
      expect(p.isDemoRecord).toBe(true);
      expect(p.status).toBe('PUBLISHED');
      expect(p.variants[0].inventory.stockOnHand).toBe(100);
      expect(p.variants[0].inventory.reservedQuantity).toBe(0);
      expect(p.variants[0].inventory.availability).toBe('IN_STOCK');
    }

    const daily = await repo.findProductBySlug('daily-clear-30-pack');
    expect(daily?.sellingPricePaise).toBe(269900);
    const storageCase = await repo.findProductBySlug('contact-lens-storage-case');
    expect(storageCase?.sellingPricePaise).toBe(9900);
  });

  it('supports draft creation, publishing, price update, archiving, and shared stock adjustments', async () => {
    const repo = new MemoryContactLensRepository();
    const draft = await repo.createProduct('admin-1', {
      name: 'Demo Toric Test Pack',
      slug: 'demo-toric-test-pack',
      categoryId: 'cat-toric',
      description: 'Test toric contact lens pack.',
      productType: 'toric',
      replacementSchedule: 'monthly',
      packSize: '3 lenses',
      sellingPricePaise: 129900,
      status: 'DRAFT',
      sku: 'SPX-CL-TEST-01',
      initialStock: 15,
    });

    // Draft is hidden from public list
    expect(await repo.findProductBySlug('demo-toric-test-pack', false)).toBeNull();

    // Publish and update price
    await repo.updateProduct(draft.id, { status: 'PUBLISHED', sellingPricePaise: 139900 });
    const pub = await repo.findProductBySlug('demo-toric-test-pack', false);
    expect(pub?.sellingPricePaise).toBe(139900);

    // Reduce stock to trigger LOW_STOCK (<= 10) and OUT_OF_STOCK (0)
    const low = await repo.adjustInventory('SPX-CL-TEST-01', 'admin-1', {
      mode: 'reduce',
      quantity: 10,
      idempotencyKey: 'adj-1',
    });
    expect(low.availableQuantity).toBe(5);
    expect(low.availability).toBe('LOW_STOCK');

    // Duplicate idempotency key rejected
    await expect(
      repo.adjustInventory('SPX-CL-TEST-01', 'admin-1', {
        mode: 'reduce',
        quantity: 1,
        idempotencyKey: 'adj-1',
      })
    ).rejects.toThrow(/Duplicate/i);

    // Negative stock rejected
    await expect(
      repo.adjustInventory('SPX-CL-TEST-01', 'admin-1', {
        mode: 'reduce',
        quantity: 10,
      })
    ).rejects.toThrow(/negative/i);

    const zero = await repo.adjustInventory('SPX-CL-TEST-01', 'admin-1', {
      mode: 'reduce',
      quantity: 5,
    });
    expect(zero.availableQuantity).toBe(0);
    expect(zero.availability).toBe('OUT_OF_STOCK');

    // Expired batch rejected
    await expect(
      repo.addBatch({
        sku: 'SPX-CL-TEST-01',
        batchNumber: 'B-OLD',
        expiryDateIst: '2020-01-01',
        quantity: 10,
      })
    ).rejects.toThrow(/expired/i);

    // Archive hides from public
    await repo.updateProduct(draft.id, { status: 'ARCHIVED' });
    expect(await repo.findProductBySlug('demo-toric-test-pack', false)).toBeNull();
  });

  it('does not consume idempotencyKey when validation fails', async () => {
    const repo = new MemoryContactLensRepository();
    const daily = await repo.findProductBySlug('daily-clear-30-pack');
    const sku = daily!.variants[0].sku;
    const key = 'retry-after-fail-1';

    await expect(
      repo.adjustInventory(sku, 'admin-1', {
        mode: 'add',
        quantity: -5,
        idempotencyKey: key,
      })
    ).rejects.toThrow(/negative/i);

    const ok = await repo.adjustInventory(sku, 'admin-1', {
      mode: 'add',
      quantity: 5,
      idempotencyKey: key,
    });
    expect(ok.stockOnHand).toBe(105);

    await expect(
      repo.adjustInventory(sku, 'admin-1', {
        mode: 'add',
        quantity: 5,
        idempotencyKey: key,
      })
    ).rejects.toThrow(/Duplicate/i);
  });

  it('restricts contact lens management, pricing, and history permissions to admin', () => {
    expect(ROLE_PERMISSIONS.admin).toEqual(
      expect.arrayContaining([
        'contact_lens_catalog:read',
        'contact_lens_catalog:manage',
        'contact_lens_pricing:manage',
        'contact_lens_inventory:read',
        'contact_lens_inventory:manage',
        'contact_lens_history:read',
      ])
    );
    expect(ROLE_PERMISSIONS.store_manager).toContain('contact_lens_catalog:read');
    expect(ROLE_PERMISSIONS.store_manager).toContain('contact_lens_inventory:read');
    expect(ROLE_PERMISSIONS.store_manager).not.toContain('contact_lens_catalog:manage');
    expect(ROLE_PERMISSIONS.store_manager).not.toContain('contact_lens_pricing:manage');
    expect(ROLE_PERMISSIONS.store_manager).not.toContain('contact_lens_inventory:manage');
    expect(ROLE_PERMISSIONS.store_manager).not.toContain('contact_lens_history:read');
  });

  it('supports full product editing, image management, and rejects invalid category or price', async () => {
    const repo = new MemoryContactLensRepository();
    const created = await repo.createProduct('admin-1', {
      name: 'Generic Daily Lens',
      slug: 'generic-daily-lens-edit-test',
      categoryId: 'cat-daily',
      description: 'Initial daily lens description.',
      productType: 'clear',
      replacementSchedule: 'daily',
      packSize: '30 lenses',
      sellingPricePaise: 99900,
      status: 'DRAFT',
      initialStock: 20,
    });

    const updated = await repo.updateProduct(created.id, {
      name: 'Generic Daily Lens Pro',
      description: 'Updated breathable daily lens description.',
      categoryId: 'cat-monthly',
      productType: 'toric',
      replacementSchedule: 'monthly',
      packSize: '6 lenses',
      sellingPricePaise: 89900,
      mrpPaise: 109900,
      featured: true,
      status: 'PUBLISHED',
      lowStockThreshold: 5,
      images: [
        { url: '/images/contact-lenses/toric.svg', altText: 'Toric primary', isPrimary: true },
        { url: '/images/contact-lenses/monthly-clear.svg', altText: 'Monthly secondary', isPrimary: false },
      ],
    });

    expect(updated.name).toBe('Generic Daily Lens Pro');
    expect(updated.categoryId).toBe('cat-monthly');
    expect(updated.sellingPricePaise).toBe(89900);
    expect(updated.featured).toBe(true);
    expect(updated.images.length).toBe(2);
    expect(updated.variants[0].inventory.lowStockThreshold).toBe(5);

    await expect(
      repo.updateProduct(created.id, { sellingPricePaise: 0 })
    ).rejects.toThrow(/greater than zero/i);

    await expect(
      repo.updateProduct(created.id, { categoryId: 'non-existent-cat' })
    ).rejects.toThrow(/Invalid contact lens category/i);
  });

  it('validates stock adjustment quantities and correction reasons in schema', () => {
    const missingQty = adjustContactLensInventorySchema.safeParse({ mode: 'add' });
    expect(missingQty.success).toBe(false);

    const missingReason = adjustContactLensInventorySchema.safeParse({
      mode: 'correct',
      quantity: 10,
      note: 'ab',
    });
    expect(missingReason.success).toBe(false);

    const validCorrect = adjustContactLensInventorySchema.safeParse({
      mode: 'correct',
      quantity: 10,
      note: 'Physical shelf recount',
    });
    expect(validCorrect.success).toBe(true);
  });

  it('validates uploaded image format and rejects SVG or executable payloads', async () => {
    const tmpDir = path.join(os.tmpdir(), `spexsy-img-test-${Date.now()}`);
    const storage = new LocalDevImageStorage(tmpDir);

    // Reject SVG
    await expect(
      storage.saveImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))
    ).rejects.toThrow(/Unsupported or invalid image format/i);

    // Accept valid 64x64 PNG header
    const png = Buffer.alloc(32, 0);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    png.writeUInt32BE(64, 16);
    png.writeUInt32BE(64, 20);
    const saved = await storage.saveImage(png);
    expect(saved.mimeType).toBe('image/png');
    expect(saved.url).toMatch(/^\/api\/v1\/contact-lenses\/uploads\/cl-img-.*\.png$/);

    const readBack = await storage.readImage(saved.filename);
    expect(readBack?.mimeType).toBe('image/png');
  });

  it('supports multiple variants per product, enforces SKU uniqueness, and manages independent SKU stock', async () => {
    const repo = new MemoryContactLensRepository();
    const daily = await repo.findProductBySlug('daily-clear-30-pack');
    expect(daily).not.toBeNull();

    const v2 = await repo.addVariant(daily!.id, 'admin-1', {
      sku: 'SPX-CL-DAILY-MINUS-200',
      label: '-2.00 SPH (30 lenses)',
      packSize: '30 lenses',
      spherePower: '-2.00',
      sellingPricePaise: 279900,
      initialStock: 25,
    });
    expect(v2.sku).toBe('SPX-CL-DAILY-MINUS-200');
    expect(v2.sellingPricePaise).toBe(279900);
    expect(v2.inventory.availableQuantity).toBe(25);

    // Duplicate SKU rejected
    await expect(
      repo.addVariant(daily!.id, 'admin-1', {
        sku: 'SPX-CL-DAILY-MINUS-200',
        label: 'Duplicate',
        packSize: '30 lenses',
        sellingPricePaise: 279900,
      })
    ).rejects.toThrow(/already exists/i);

    // Independent stock adjustment on v2 does not affect v1
    await repo.adjustInventory('SPX-CL-DAILY-MINUS-200', 'admin-1', {
      mode: 'reduce',
      quantity: 5,
      idempotencyKey: 'var-2-reduce',
    });
    const refreshed = await repo.findProductBySlug('daily-clear-30-pack');
    expect(refreshed?.variants[0].inventory.availableQuantity).toBe(100);
    expect(refreshed?.variants[1].inventory.availableQuantity).toBe(20);

    // Deactivate variant
    const deactivated = await repo.updateVariant(v2.id, { active: false });
    expect(deactivated.active).toBe(false);
    expect(deactivated.inventory.availability).toBe('TEMPORARILY_UNAVAILABLE');
  });
});
