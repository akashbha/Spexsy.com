import { describe, expect, it } from 'vitest';
import { MemoryCartRepository } from '../../server/repositories/memory/MemoryCartRepository.js';
import { MemoryContactLensRepository } from '../../server/repositories/memory/MemoryContactLensRepository.js';

describe('SPEXSY Phase 3.11 Contact Lens Shopping Cart', () => {
  it('adds valid SKUs with server-derived prices, does not deduct stock, and isolates customers', async () => {
    const clRepo = new MemoryContactLensRepository();
    const cartRepo = new MemoryCartRepository(clRepo);
    const daily = await clRepo.findProductBySlug('daily-clear-30-pack');
    const variant = daily!.variants[0];

    const cartA = await cartRepo.addItem('cust-a', {
      productId: daily!.id,
      variantId: variant.id,
      eyeSelection: 'left',
      prescriptionSummary: 'OS -1.50',
      quantity: 2,
      idempotencyKey: 'cart-a-1',
    });

    expect(cartA.totalQuantity).toBe(2);
    expect(cartA.subtotalPaise).toBe(269900 * 2);
    expect(cartA.items[0].unitPricePaise).toBe(269900);

    // Stock is NOT deducted by cart operations
    const after = await clRepo.findProductBySlug('daily-clear-30-pack');
    expect(after!.variants[0].inventory.availableQuantity).toBe(100);

    // Customer B has an isolated empty cart
    const cartB = await cartRepo.getCart('cust-b');
    expect(cartB.items.length).toBe(0);
  });

  it('rejects excess stock, inactive variants, spectacles, and revalidates price changes', async () => {
    const clRepo = new MemoryContactLensRepository();
    const cartRepo = new MemoryCartRepository(clRepo);
    const daily = await clRepo.findProductBySlug('daily-clear-30-pack');
    const variant = daily!.variants[0];

    // Excess stock rejected
    await expect(
      cartRepo.addItem('cust-a', {
        productId: daily!.id,
        variantId: variant.id,
        eyeSelection: 'both',
        quantity: 101,
      })
    ).rejects.toThrow(/exceeds available stock/i);

    // Spectacle / non-contact-lens rejected
    await expect(
      cartRepo.addItem('cust-a', {
        productId: 'spec-frame-1',
        variantId: 'spec-var-1',
        eyeSelection: 'none',
        quantity: 1,
      })
    ).rejects.toThrow(/not available/i);

    // Add 1, then update product price and verify revalidation
    const added = await cartRepo.addItem('cust-a', {
      productId: daily!.id,
      variantId: variant.id,
      eyeSelection: 'both',
      quantity: 1,
    });
    expect(added.subtotalPaise).toBe(269900);

    await clRepo.updateProduct(daily!.id, { sellingPricePaise: 249900 });
    const revalidated = await cartRepo.getCart('cust-a');
    expect(revalidated.hasPriceChanges).toBe(true);
    expect(revalidated.items[0].unitPricePaise).toBe(249900);
    expect(revalidated.subtotalPaise).toBe(249900);

    // Deactivate variant -> flagged unavailable
    await clRepo.updateVariant(variant.id, { active: false });
    const afterDeactivate = await cartRepo.getCart('cust-a');
    expect(afterDeactivate.hasUnavailableItems).toBe(true);
    expect(afterDeactivate.items[0].isAvailable).toBe(false);
  });
});
