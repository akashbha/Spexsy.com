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
    const items = rows.map((r) => {
      const p = products.find((x) => x.id === r.product_id);
      const v = p?.variants.find((x) => x.id === r.variant_id);
      const qty = Number(r.quantity);
      const unitPrice = v?.sellingPricePaise ?? Number(r.saved_unit_price_paise);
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
        isAvailable: Boolean(p && v && p.status === 'PUBLISHED' && v.active !== false),
      };
    });
    return {
      customerId,
      items,
      totalQuantity,
      subtotalPaise,
      hasUnavailableItems: items.some((i) => !i.isAvailable),
      hasPriceChanges: false,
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
      throw new Error('Contact lens product or variant is unavailable.');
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
