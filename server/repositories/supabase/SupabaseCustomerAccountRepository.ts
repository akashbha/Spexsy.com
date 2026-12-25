import crypto from 'node:crypto';
import type { CustomerWishlistItem } from '../../../shared/contracts/customer.js';
import type { CustomerAccountRepository } from '../interfaces/CustomerAccountRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseCustomerAccountRepository implements CustomerAccountRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  async listAddresses(customerId: string) {
    return this.db.select(
      'customer_addresses',
      `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
    ) as never;
  }

  async findAddressById(customerId: string, addressId: string) {
    const rows = await this.db.select(
      'customer_addresses',
      `id=eq.${encodeURIComponent(addressId)}&customer_id=eq.${encodeURIComponent(customerId)}&limit=1`
    );
    return (rows[0] ?? null) as never;
  }

  async createAddress(customerId: string, input: unknown) {
    const rows = await this.db.insert('customer_addresses', {
      id: crypto.randomUUID(),
      customer_id: customerId,
      ...(input as Record<string, unknown>),
    });
    return rows[0] as never;
  }

  async updateAddress(customerId: string, addressId: string, patch: unknown) {
    const rows = await this.db.update(
      'customer_addresses',
      `id=eq.${encodeURIComponent(addressId)}&customer_id=eq.${encodeURIComponent(customerId)}`,
      { ...(patch as Record<string, unknown>), updated_at: new Date().toISOString() }
    );
    return (rows[0] ?? null) as never;
  }

  async deleteAddress(customerId: string, addressId: string) {
    await this.db.delete(
      'customer_addresses',
      `id=eq.${encodeURIComponent(addressId)}&customer_id=eq.${encodeURIComponent(customerId)}`
    );
    return true;
  }

  async setDefaultAddress(customerId: string, addressId: string) {
    return this.updateAddress(customerId, addressId, { isDefault: true });
  }

  async getPreferences(customerId: string) {
    const rows = await this.db.select(
      'customer_preferences',
      `customer_id=eq.${encodeURIComponent(customerId)}&limit=1`
    );
    return (
      rows[0] ?? {
        customerId,
        preferredStoreId: 'kengeri',
        smsReminders: true,
        whatsappUpdates: true,
        emailUpdates: false,
        marketingOptIn: false,
        updatedAt: new Date().toISOString(),
      }
    ) as never;
  }

  async updatePreferences(customerId: string, patch: unknown) {
    const rows = await this.db.insert('customer_preferences', {
      customer_id: customerId,
      ...(patch as Record<string, unknown>),
      updated_at: new Date().toISOString(),
    });
    return rows[0] as never;
  }

  async listWishlist(customerId: string): Promise<CustomerWishlistItem[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'customer_wishlists',
      `customer_id=eq.${encodeURIComponent(customerId)}`
    );
    return rows.map((r) => ({
      productId: String(r.product_id),
      addedAt: String(r.created_at ?? new Date().toISOString()),
    }));
  }

  async addWishlistItem(customerId: string, productId: string): Promise<CustomerWishlistItem[]> {
    await this.db.insert('customer_wishlists', {
      customer_id: customerId,
      product_id: productId,
    });
    return this.listWishlist(customerId);
  }

  async removeWishlistItem(customerId: string, productId: string): Promise<CustomerWishlistItem[]> {
    await this.db.delete(
      'customer_wishlists',
      `customer_id=eq.${encodeURIComponent(customerId)}&product_id=eq.${encodeURIComponent(productId)}`
    );
    return this.listWishlist(customerId);
  }

  async listConsents(customerId: string) {
    return this.db.select(
      'customer_consents',
      `customer_id=eq.${encodeURIComponent(customerId)}`
    ) as never;
  }

  async recordConsent(customerId: string, input: unknown) {
    const rows = await this.db.insert('customer_consents', {
      id: crypto.randomUUID(),
      customer_id: customerId,
      ...(input as Record<string, unknown>),
    });
    return rows[0] as never;
  }

  async getLatestDeletionRequest(customerId: string) {
    const rows = await this.db.select(
      'account_deletion_requests',
      `customer_id=eq.${encodeURIComponent(customerId)}&limit=1`
    );
    return (rows[0] ?? null) as never;
  }

  async createDeletionRequest(customerId: string, reason?: string) {
    const rows = await this.db.insert('account_deletion_requests', {
      id: crypto.randomUUID(),
      customer_id: customerId,
      reason: reason ?? null,
      status: 'REQUESTED',
    });
    return rows[0] as never;
  }
}
