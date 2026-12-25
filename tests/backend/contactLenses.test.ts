import { describe, expect, it } from 'vitest';
import { ROLE_PERMISSIONS } from '../../server/authorization/rolePermissions.js';
import { MemoryContactLensRepository } from '../../server/repositories/memory/MemoryContactLensRepository.js';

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
});
