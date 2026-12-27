import { ValidationError } from '../../errors/AppError.js';
import type { CustomerAddress, CustomerPreferences, UpdatePreferencesInput, CustomerDeletionRequest } from '../../../shared/contracts/customer.js';
import crypto from 'node:crypto';
import type { CustomerWishlistItem } from '../../../shared/contracts/customer.js';
import type { CustomerAccountRepository } from '../interfaces/CustomerAccountRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseCustomerAccountRepository implements CustomerAccountRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  // Delivery snapshots are owned by the delivery workflow, not editable address-book entries.
  async listAddresses(customerId: string): Promise<CustomerAddress[]> {
    const rows = await this.db.select<Record<string, string>>('delivery_addresses',
      'select=id,address_line_1,landmark,locality,city,pincode,created_at&customer_id=eq.' +
      encodeURIComponent(customerId) + '&order=created_at.desc');
    return rows.map(r => ({
      id:r.id, customerId, label:'Delivery address', recipientName:'', contactNumber:'',
      addressLine:r.address_line_1, landmark:r.landmark, locality:r.locality, city:r.city,
      state:'', pinCode:r.pincode, isDefault:false, createdAt:r.created_at, updatedAt:r.created_at,
    }));
  }

  async findAddressById(customerId: string, addressId: string) {
    return (await this.listAddresses(customerId)).find(row => row.id === addressId) ?? null;
  }

  private readOnlyAddress(): never {
    throw new ValidationError('Enter your delivery address in the cart. Delivery history is read-only.');
  }

  async createAddress() { return this.readOnlyAddress(); }
  async updateAddress() { return this.readOnlyAddress(); }
  async deleteAddress() { return this.readOnlyAddress(); }
  async setDefaultAddress() { return this.readOnlyAddress(); }

  async getPreferences(customerId: string): Promise<CustomerPreferences> {
    const [row] = await this.db.select<Record<string, unknown>>('notification_preferences',
      'customer_id=eq.' + encodeURIComponent(customerId) + '&limit=1');
    return {
      appointmentReminders: Boolean(row?.appointment_reminders ?? true),
      whatsappUpdates: Boolean(row?.whatsapp_enabled),
      // Never infer consent for other purposes from general channel settings.
      serviceUpdates:false, eyeCareReminders:false, promotionalSms:false, promotionalEmail:false,
      updatedAt: String(row?.updated_at ?? ''),
    };
  }

  async updatePreferences(customerId: string, patch: UpdatePreferencesInput) {
    if (Object.keys(patch).some(k => !['appointmentReminders','whatsappUpdates'].includes(k))) {
      throw new ValidationError('This preference is not available online.');
    }
    const payload = {
      appointment_reminders:patch.appointmentReminders, whatsapp_enabled:patch.whatsappUpdates,
      updated_at:new Date().toISOString(),
    };
    const rows = await this.db.update('notification_preferences',
      'customer_id=eq.' + encodeURIComponent(customerId), payload);
    if (!rows.length) await this.db.insert('notification_preferences', {customer_id:customerId,...payload});
    return this.getPreferences(customerId);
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

  async getLatestDeletionRequest(customerId: string): Promise<CustomerDeletionRequest | null> {
    const [row] = await this.db.select<Record<string,string>>('account_deletion_requests',
      'select=id,reason,requested_at&customer_id=eq.' + encodeURIComponent(customerId) +
      '&status=eq.requested&order=requested_at.desc&limit=1');
    return row ? { id:row.id, referenceCode:row.id, customerId, status:'requested',
      reason:row.reason, requestedAt:row.requested_at } : null;
  }

  async createDeletionRequest(customerId: string, reason?: string): Promise<CustomerDeletionRequest> {
    const [row] = await this.db.insert<Record<string,string>>('account_deletion_requests', {
      customer_id:customerId, reason:reason ?? null, status:'requested',
    });
    return {id:row.id,referenceCode:row.id,customerId,reason,status:'requested',requestedAt:row.requested_at};
  }
}
