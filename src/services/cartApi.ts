import type { CartEyeSelection, CartSummary } from '../../shared/contracts/cart';
import { apiRequest } from './apiClient';

export const cartApi = {
  getCart(): Promise<{ cart: CartSummary }> {
    return apiRequest<{ cart: CartSummary }>('/api/v1/customers/me/cart').then((r) => r.data);
  },

  addItem(input: {
    productId: string;
    variantId: string;
    eyeSelection: CartEyeSelection;
    prescriptionSummary?: string;
    quantity: number;
    idempotencyKey?: string;
  }): Promise<{ cart: CartSummary }> {
    return apiRequest<{ cart: CartSummary }>('/api/v1/customers/me/cart/items', {
      method: 'POST',
      body: input,
    }).then((r) => r.data);
  },

  updateItem(itemId: string, quantity: number): Promise<{ cart: CartSummary }> {
    return apiRequest<{ cart: CartSummary }>(
      `/api/v1/customers/me/cart/items/${encodeURIComponent(itemId)}`,
      { method: 'PATCH', body: { quantity } }
    ).then((r) => r.data);
  },

  removeItem(itemId: string): Promise<{ cart: CartSummary }> {
    return apiRequest<{ cart: CartSummary }>(
      `/api/v1/customers/me/cart/items/${encodeURIComponent(itemId)}`,
      { method: 'DELETE' }
    ).then((r) => r.data);
  },

  clearCart(): Promise<{ cart: CartSummary }> {
    return apiRequest<{ cart: CartSummary }>('/api/v1/customers/me/cart', {
      method: 'DELETE',
    }).then((r) => r.data);
  },

  validateCart(): Promise<{ cart: CartSummary }> {
    return apiRequest<{ cart: CartSummary }>('/api/v1/customers/me/cart/validate', {
      method: 'POST',
    }).then((r) => r.data);
  },
};
