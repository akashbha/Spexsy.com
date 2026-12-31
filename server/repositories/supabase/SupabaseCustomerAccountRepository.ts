import { ValidationError } from '../../errors/AppError.js';
import type {
  CreateAddressInput,
  CustomerAddress,
  CustomerPreferences,
  UpdateAddressInput,
  UpdatePreferencesInput,
  CustomerDeletionRequest,
} from '../../../shared/contracts/customer.js';
import crypto from 'node:crypto';
import type { CustomerWishlistItem } from '../../../shared/contracts/customer.js';
import type { CustomerAccountRepository } from '../interfaces/CustomerAccountRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseCustomerAccountRepository implements CustomerAccountRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  private mapSavedAddress(row: Record<string, unknown>, customerId: string): CustomerAddress {
    return {
      id: String(row.id),
      customerId,
      label: String(row.label ?? 'Home'),
      recipientName: String(row.recipient_name ?? ''),
      contactNumber: String(row.contact_number ?? ''),
      addressLine: String(row.address_line ?? ''),
      landmark: row.landmark ? String(row.landmark) : undefined,
      locality: String(row.locality ?? ''),
      city: String(row.city ?? 'Bengaluru'),
      state: String(row.state ?? 'Karnataka'),
      pinCode: String(row.pin_code ?? ''),
      isDefault: Boolean(row.is_default),
      createdAt: String(row.created_at ?? new Date().toISOString()),
      updatedAt: String(row.updated_at ?? row.created_at ?? new Date().toISOString()),
    };
  }

  async listAddresses(customerId: string): Promise<CustomerAddress[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'customer_saved_addresses',
      `customer_id=eq.${encodeURIComponent(customerId)}&order=is_default.desc,created_at.desc`
    );
    return rows.map((row) => this.mapSavedAddress(row, customerId));
  }

  async findAddressById(customerId: string, addressId: string): Promise<CustomerAddress | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'customer_saved_addresses',
      `id=eq.${encodeURIComponent(addressId)}&customer_id=eq.${encodeURIComponent(customerId)}&limit=1`
    );
    return rows[0] ? this.mapSavedAddress(rows[0], customerId) : null;
  }

  async createAddress(customerId: string, input: CreateAddressInput): Promise<CustomerAddress> {
    const existing = await this.listAddresses(customerId);
    const shouldBeDefault = Boolean(input.isDefault) || existing.length === 0;
    if (shouldBeDefault && existing.some((a) => a.isDefault)) {
      await this.db.update(
        'customer_saved_addresses',
        `customer_id=eq.${encodeURIComponent(customerId)}&is_default=eq.true`,
        { is_default: false, updated_at: new Date().toISOString() }
      );
    }
    const now = new Date().toISOString();
    const rows = await this.db.insert<Record<string, unknown>>('customer_saved_addresses', {
      customer_id: customerId,
      label: input.label.trim(),
      recipient_name: input.recipientName.trim(),
      contact_number: input.contactNumber.trim(),
      address_line: input.addressLine.trim(),
      landmark: input.landmark?.trim() || null,
      locality: input.locality.trim(),
      city: input.city.trim(),
      state: input.state.trim(),
      pin_code: input.pinCode.trim(),
      is_default: shouldBeDefault,
      created_at: now,
      updated_at: now,
    });
    if (!rows[0]) {
      throw new ValidationError('Could not save address record.');
    }
    return this.mapSavedAddress(rows[0], customerId);
  }

  async updateAddress(
    customerId: string,
    addressId: string,
    input: UpdateAddressInput
  ): Promise<CustomerAddress | null> {
    const existing = await this.findAddressById(customerId, addressId);
    if (!existing) return null;
    if (input.isDefault === true) {
      await this.db.update(
        'customer_saved_addresses',
        `customer_id=eq.${encodeURIComponent(customerId)}&is_default=eq.true&id=neq.${encodeURIComponent(addressId)}`,
        { is_default: false, updated_at: new Date().toISOString() }
      );
    }
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.label !== undefined) payload.label = input.label.trim();
    if (input.recipientName !== undefined) payload.recipient_name = input.recipientName.trim();
    if (input.contactNumber !== undefined) payload.contact_number = input.contactNumber.trim();
    if (input.addressLine !== undefined) payload.address_line = input.addressLine.trim();
    if (input.landmark !== undefined) payload.landmark = input.landmark?.trim() || null;
    if (input.locality !== undefined) payload.locality = input.locality.trim();
    if (input.city !== undefined) payload.city = input.city.trim();
    if (input.state !== undefined) payload.state = input.state.trim();
    if (input.pinCode !== undefined) payload.pin_code = input.pinCode.trim();
    if (input.isDefault !== undefined) payload.is_default = input.isDefault;

    const rows = await this.db.update<Record<string, unknown>>(
      'customer_saved_addresses',
      `id=eq.${encodeURIComponent(addressId)}&customer_id=eq.${encodeURIComponent(customerId)}`,
      payload
    );
    return rows[0] ? this.mapSavedAddress(rows[0], customerId) : null;
  }

  async deleteAddress(customerId: string, addressId: string): Promise<boolean> {
    const existing = await this.findAddressById(customerId, addressId);
    if (!existing) return false;
    await this.db.delete(
      'customer_saved_addresses',
      `id=eq.${encodeURIComponent(addressId)}&customer_id=eq.${encodeURIComponent(customerId)}`
    );
    if (existing.isDefault) {
      const remaining = await this.listAddresses(customerId);
      if (remaining[0]) {
        await this.db.update(
          'customer_saved_addresses',
          `id=eq.${encodeURIComponent(remaining[0].id)}&customer_id=eq.${encodeURIComponent(customerId)}`,
          { is_default: true, updated_at: new Date().toISOString() }
        );
      }
    }
    return true;
  }

  async setDefaultAddress(customerId: string, addressId: string): Promise<CustomerAddress | null> {
    const existing = await this.findAddressById(customerId, addressId);
    if (!existing) return null;
    const now = new Date().toISOString();
    await this.db.update(
      'customer_saved_addresses',
      `customer_id=eq.${encodeURIComponent(customerId)}&is_default=eq.true&id=neq.${encodeURIComponent(addressId)}`,
      { is_default: false, updated_at: now }
    );
    const rows = await this.db.update<Record<string, unknown>>(
      'customer_saved_addresses',
      `id=eq.${encodeURIComponent(addressId)}&customer_id=eq.${encodeURIComponent(customerId)}`,
      { is_default: true, updated_at: now }
    );
    return rows[0] ? this.mapSavedAddress(rows[0], customerId) : null;
  }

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
