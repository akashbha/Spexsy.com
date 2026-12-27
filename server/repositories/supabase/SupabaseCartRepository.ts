import { ValidationError } from '../../errors/AppError.js';
import crypto from 'node:crypto';
import type { CartEyeSelection, CartSummary } from '../../../shared/contracts/cart.js';
import type { CartRepository } from '../interfaces/CartRepository.js';
import type { ContactLensRepository } from '../interfaces/ContactLensRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseCartRepository implements CartRepository {
  constructor(
    private readonly db: SupabaseRestClient,
    private readonly contactLenses: ContactLensRepository
  ) {}

  async getCart(customerId: string): Promise<CartSummary> {
    const rows = await this.db.select<Record<string, unknown>>(
      'customer_cart_items',
      `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.asc`
    );
    const products = await this.contactLenses.listProducts({ includeUnpublished: true });
    let totalQuantity = 0;
    let subtotalPaise = 0;
    const demand = new Map<unknown, number>();
    for (const row of rows) demand.set(row.variant_id, (demand.get(row.variant_id) ?? 0) + Number(row.quantity));
    let hasPriceChanges = false;
    const items = rows.map((r) => {
      const p = products.find((x) => x.id === r.product_id);
      const v = p?.variants.find((x) => x.id === r.variant_id);
      const qty = Number(r.quantity);
      const unitPrice = v?.sellingPricePaise ?? Number(r.saved_unit_price_paise);
      if (unitPrice !== Number(r.saved_unit_price_paise)) hasPriceChanges = true;
      const isAvailable = Boolean(p && v && p.status === 'PUBLISHED' && v.active &&
        !v.inventory.manualUnavailable && (demand.get(v.id) ?? 0) <= v.inventory.availableQuantity);
      const lineSub = unitPrice * qty;
      totalQuantity += qty;
      subtotalPaise += lineSub;
      return {
        id: String(r.id),
        productId: String(r.product_id),
        productSlug: p?.slug ?? '',
        productName: p?.name ?? 'Product',
        primaryImageUrl: p?.images[0]?.url ?? '/images/contact-lenses/neutral-placeholder.svg',
        variantId: String(r.variant_id),
        sku: v?.sku ?? '',
        variantLabel: v?.label ?? '',
        packSize: v?.packSize ?? '',
        productType: p?.productType ?? 'clear',
        eyeSelection: r.eye_selection as CartEyeSelection,
        prescriptionSummary: r.prescription_summary ? String(r.prescription_summary) : undefined,
        quantity: qty,
        unitPricePaise: unitPrice,
        lineSubtotalPaise: lineSub,
        availableQuantity: v?.inventory.availableQuantity ?? 0,
        isAvailable,
        unavailableReason: isAvailable ? undefined : 'Unavailable in the requested quantity.',
        priceChanged: unitPrice !== Number(r.saved_unit_price_paise),
        previousUnitPricePaise: Number(r.saved_unit_price_paise),
      };
    });
    return {
      customerId,
      items,
      totalQuantity,
      subtotalPaise,
      hasUnavailableItems: items.some((i) => !i.isAvailable),
      hasPriceChanges,
      updatedAt: new Date().toISOString(),
    };
  }

  async addItem(
    customerId: string,
    input: {
      productId: string;
      variantId: string;
      eyeSelection: CartEyeSelection;
      prescriptionSummary?: string;
      quantity: number;
    }
  ): Promise<CartSummary> {
    const prods = await this.contactLenses.listProducts({ includeUnpublished: false });
    const p = prods.find((x) => x.id === input.productId);
    const v = p?.variants.find((x) => x.id === input.variantId && x.active);
    if (!p || !v) {
      throw new ValidationError('Contact lens product or variant is unavailable.');
    }
    const previous = await this.getCart(customerId);
    const requested = previous.items.filter(i => i.variantId === v.id).reduce((n,i) => n + i.quantity, input.quantity);
    if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 20 ||
        v.inventory.manualUnavailable || requested > v.inventory.availableQuantity) {
      throw new ValidationError('Requested quantity unavailable.');
    }
    await this.db.insert('customer_cart_items', {
      id: `cart-${crypto.randomUUID().slice(0, 8)}`,
      customer_id: customerId,
      product_id: input.productId,
      variant_id: input.variantId,
      eye_selection: input.eyeSelection,
      prescription_summary: input.prescriptionSummary ?? null,
      quantity: input.quantity,
      saved_unit_price_paise: v?.sellingPricePaise ?? 0,
    });
    return this.getCart(customerId);
  }

  async updateItem(customerId: string, itemId: string, quantity: number): Promise<CartSummary> {
    const cart = await this.getCart(customerId);
    const item = cart.items.find(i => i.id === itemId);
    if (!item || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      throw new ValidationError('Invalid cart item or quantity.');
    }
    const product = await this.contactLenses.findProductById(item.productId);
    const variant = product?.variants.find(v => v.id === item.variantId && v.active);
    const requested = cart.items.filter(i => i.id !== itemId && i.variantId === item.variantId)
      .reduce((n,i) => n + i.quantity, quantity);
    if (!variant || variant.inventory.manualUnavailable || requested > variant.inventory.availableQuantity) {
      throw new ValidationError('Requested quantity unavailable.');
    }
    await this.db.update(
      'customer_cart_items',
      `id=eq.${encodeURIComponent(itemId)}&customer_id=eq.${encodeURIComponent(customerId)}`,
      { quantity, updated_at: new Date().toISOString() }
    );
    return this.getCart(customerId);
  }

  async removeItem(customerId: string, itemId: string): Promise<CartSummary> {
    await this.db.delete(
      'customer_cart_items',
      `id=eq.${encodeURIComponent(itemId)}&customer_id=eq.${encodeURIComponent(customerId)}`
    );
    return this.getCart(customerId);
  }

  async clearCart(customerId: string): Promise<CartSummary> {
    await this.db.delete('customer_cart_items', `customer_id=eq.${encodeURIComponent(customerId)}`);
    return this.getCart(customerId);
  }

  async validateCart(customerId: string): Promise<CartSummary> {
    return this.getCart(customerId);
  }
}
