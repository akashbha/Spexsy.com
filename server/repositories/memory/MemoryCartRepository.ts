import crypto from 'node:crypto';
import type { CartEyeSelection, CartItem, CartSummary } from '../../../shared/contracts/cart.js';
import { AppError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import type { CartRepository } from '../interfaces/CartRepository.js';
import type { ContactLensRepository } from '../interfaces/ContactLensRepository.js';

interface StoredCartRow {
  id: string;
  productId: string;
  variantId: string;
  eyeSelection: CartEyeSelection;
  prescriptionSummary?: string;
  quantity: number;
  savedUnitPricePaise: number;
}

export class MemoryCartRepository implements CartRepository {
  private readonly carts = new Map<string, StoredCartRow[]>();
  private readonly seenIdempotencyKeys = new Set<string>();

  constructor(private readonly contactLenses: ContactLensRepository) {}

  private async buildSummary(customerId: string): Promise<CartSummary> {
    const rows = this.carts.get(customerId) ?? [];
    const products = await this.contactLenses.listProducts({ includeUnpublished: true });
    const items: CartItem[] = [];
    let totalQuantity = 0;
    let subtotalPaise = 0;
    let hasUnavailableItems = false;
    let hasPriceChanges = false;

    for (const row of rows) {
      const product = products.find((p) => p.id === row.productId);
      const variant = product?.variants.find((v) => v.id === row.variantId);

      if (!product || !variant || product.status !== 'PUBLISHED' || variant.active === false) {
        hasUnavailableItems = true;
        items.push({
          id: row.id,
          productId: row.productId,
          productSlug: product?.slug ?? '',
          productName: product?.name ?? 'Unavailable Product',
          primaryImageUrl:
            (product?.images.find((i) => i.isPrimary) ?? product?.images[0])?.url ??
            '/images/contact-lenses/neutral-placeholder.svg',
          variantId: row.variantId,
          sku: variant?.sku ?? 'N/A',
          variantLabel: variant?.label ?? 'Unavailable',
          packSize: variant?.packSize ?? '',
          productType: product?.productType ?? 'clear',
          eyeSelection: row.eyeSelection,
          prescriptionSummary: row.prescriptionSummary,
          quantity: row.quantity,
          unitPricePaise: row.savedUnitPricePaise,
          lineSubtotalPaise: row.savedUnitPricePaise * row.quantity,
          availableQuantity: 0,
          isAvailable: false,
          unavailableReason: 'This product or variant is no longer available.',
        });
        continue;
      }

      const availQty = variant.inventory.availableQuantity;
      const isAvail =
        variant.inventory.availability !== 'OUT_OF_STOCK' &&
        variant.inventory.availability !== 'TEMPORARILY_UNAVAILABLE' &&
        availQty >= row.quantity;
      if (!isAvail) hasUnavailableItems = true;

      const currentPrice = variant.sellingPricePaise;
      const priceChanged = currentPrice !== row.savedUnitPricePaise;
      if (priceChanged) hasPriceChanges = true;

      const lineSubtotalPaise = currentPrice * row.quantity;
      totalQuantity += row.quantity;
      subtotalPaise += lineSubtotalPaise;

      items.push({
        id: row.id,
        productId: product.id,
        productSlug: product.slug,
        productName: product.name,
        primaryImageUrl:
          (product.images.find((i) => i.isPrimary) ?? product.images[0])?.url ??
          '/images/contact-lenses/neutral-placeholder.svg',
        variantId: variant.id,
        sku: variant.sku,
        variantLabel: variant.label,
        packSize: variant.packSize,
        productType: product.productType,
        eyeSelection: row.eyeSelection,
        prescriptionSummary: row.prescriptionSummary,
        quantity: row.quantity,
        unitPricePaise: currentPrice,
        previousUnitPricePaise: priceChanged ? row.savedUnitPricePaise : undefined,
        priceChanged,
        lineSubtotalPaise,
        availableQuantity: availQty,
        isAvailable: isAvail,
        unavailableReason: isAvail
          ? undefined
          : availQty === 0
            ? 'Out of stock'
            : `Only ${availQty} pack(s) available`,
      });
    }

    return {
      customerId,
      items,
      totalQuantity,
      subtotalPaise,
      hasUnavailableItems,
      hasPriceChanges,
      updatedAt: new Date().toISOString(),
    };
  }

  async getCart(customerId: string): Promise<CartSummary> {
    return this.buildSummary(customerId);
  }

  async addItem(
    customerId: string,
    input: {
      productId: string;
      variantId: string;
      eyeSelection: CartEyeSelection;
      prescriptionSummary?: string;
      quantity: number;
      idempotencyKey?: string;
    }
  ): Promise<CartSummary> {
    if (input.idempotencyKey && this.seenIdempotencyKeys.has(input.idempotencyKey)) {
      throw new AppError(409, 'RESOURCE_CONFLICT' as never, 'Duplicate cart addition.');
    }

    const products = await this.contactLenses.listProducts({ includeUnpublished: true });
    const product = products.find((p) => p.id === input.productId);
    if (!product || product.status !== 'PUBLISHED') {
      throw new ValidationError('Contact lens product is not available for purchase.');
    }
    const variant = product.variants.find((v) => v.id === input.variantId);
    if (!variant || variant.active === false) {
      throw new ValidationError('Selected contact lens variant is inactive or not found.');
    }
    if (
      variant.inventory.availability === 'OUT_OF_STOCK' ||
      variant.inventory.availability === 'TEMPORARILY_UNAVAILABLE'
    ) {
      throw new ValidationError('Selected contact lens variant is currently unavailable.');
    }

    const rows = this.carts.get(customerId) ?? [];
    const existingForSkuQty = rows
      .filter((r) => r.variantId === variant.id)
      .reduce((sum, r) => sum + r.quantity, 0);

    if (existingForSkuQty + input.quantity > variant.inventory.availableQuantity) {
      throw new ValidationError(
        `Requested quantity exceeds available stock (${variant.inventory.availableQuantity} available).`
      );
    }

    const existingSameLine = rows.find(
      (r) =>
        r.productId === product.id &&
        r.variantId === variant.id &&
        r.eyeSelection === input.eyeSelection &&
        (r.prescriptionSummary ?? '') === (input.prescriptionSummary ?? '')
    );

    if (existingSameLine) {
      existingSameLine.quantity += input.quantity;
      existingSameLine.savedUnitPricePaise = variant.sellingPricePaise;
    } else {
      rows.push({
        id: `cart-${crypto.randomUUID().slice(0, 8)}`,
        productId: product.id,
        variantId: variant.id,
        eyeSelection: input.eyeSelection,
        prescriptionSummary: input.prescriptionSummary,
        quantity: input.quantity,
        savedUnitPricePaise: variant.sellingPricePaise,
      });
    }

    this.carts.set(customerId, rows);
    if (input.idempotencyKey) {
      this.seenIdempotencyKeys.add(input.idempotencyKey);
    }
    return this.buildSummary(customerId);
  }

  async updateItem(customerId: string, itemId: string, quantity: number): Promise<CartSummary> {
    const rows = this.carts.get(customerId) ?? [];
    const target = rows.find((r) => r.id === itemId);
    if (!target) {
      throw new NotFoundError('Cart item not found.');
    }

    const products = await this.contactLenses.listProducts({ includeUnpublished: true });
    const product = products.find((p) => p.id === target.productId);
    const variant = product?.variants.find((v) => v.id === target.variantId);
    if (!product || !variant || product.status !== 'PUBLISHED' || variant.active === false) {
      throw new ValidationError('Selected contact lens variant is no longer available.');
    }

    const otherSkuQty = rows
      .filter((r) => r.variantId === target.variantId && r.id !== itemId)
      .reduce((sum, r) => sum + r.quantity, 0);

    if (otherSkuQty + quantity > variant.inventory.availableQuantity) {
      throw new ValidationError(
        `Requested quantity exceeds available stock (${variant.inventory.availableQuantity} available).`
      );
    }

    target.quantity = quantity;
    target.savedUnitPricePaise = variant.sellingPricePaise;
    return this.buildSummary(customerId);
  }

  async removeItem(customerId: string, itemId: string): Promise<CartSummary> {
    const rows = this.carts.get(customerId) ?? [];
    const next = rows.filter((r) => r.id !== itemId);
    if (next.length === rows.length) {
      throw new NotFoundError('Cart item not found.');
    }
    this.carts.set(customerId, next);
    return this.buildSummary(customerId);
  }

  async clearCart(customerId: string): Promise<CartSummary> {
    this.carts.set(customerId, []);
    return this.buildSummary(customerId);
  }

  async validateCart(customerId: string): Promise<CartSummary> {
    return this.buildSummary(customerId);
  }
}
