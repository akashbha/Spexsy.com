import type { CartEyeSelection, CartSummary } from '../../../shared/contracts/cart.js';

export interface CartRepository {
  getCart(customerId: string): Promise<CartSummary>;
  addItem(
    customerId: string,
    input: {
      productId: string;
      variantId: string;
      eyeSelection: CartEyeSelection;
      prescriptionSummary?: string;
      quantity: number;
      idempotencyKey?: string;
    }
  ): Promise<CartSummary>;
  updateItem(customerId: string, itemId: string, quantity: number): Promise<CartSummary>;
  removeItem(customerId: string, itemId: string): Promise<CartSummary>;
  clearCart(customerId: string): Promise<CartSummary>;
  validateCart(customerId: string): Promise<CartSummary>;
}
