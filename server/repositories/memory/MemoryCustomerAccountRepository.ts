import { randomUUID } from 'node:crypto';
import type {
  CreateAddressInput,
  CustomerAddress,
  CustomerDeletionRequest,
  CustomerPreferences,
  CustomerWishlistItem,
  UpdateAddressInput,
  UpdatePreferencesInput,
} from '../../../shared/contracts/customer.js';
import type { CustomerAccountRepository } from '../interfaces/CustomerAccountRepository.js';

function defaultPreferences(): CustomerPreferences {
  return {
    appointmentReminders: true,
    serviceUpdates: true,
    eyeCareReminders: true,
    promotionalSms: false,
    promotionalEmail: false,
    whatsappUpdates: false,
    updatedAt: new Date().toISOString(),
  };
}

export class MemoryCustomerAccountRepository implements CustomerAccountRepository {
  private readonly addresses = new Map<string, CustomerAddress[]>();
  private readonly preferences = new Map<string, CustomerPreferences>();
  private readonly wishlists = new Map<string, CustomerWishlistItem[]>();
  private readonly deletionRequests = new Map<string, CustomerDeletionRequest[]>();

  async listAddresses(customerId: string): Promise<CustomerAddress[]> {
    return [...(this.addresses.get(customerId) ?? [])];
  }

  async findAddressById(
    customerId: string,
    addressId: string
  ): Promise<CustomerAddress | null> {
    const list = this.addresses.get(customerId) ?? [];
    return list.find((a) => a.id === addressId) ?? null;
  }

  async createAddress(
    customerId: string,
    input: CreateAddressInput
  ): Promise<CustomerAddress> {
    const list = this.addresses.get(customerId) ?? [];
    const now = new Date().toISOString();
    const shouldBeDefault = Boolean(input.isDefault) || list.length === 0;

    const updatedList = shouldBeDefault
      ? list.map((a) => ({ ...a, isDefault: false }))
      : [...list];

    const created: CustomerAddress = {
      id: `addr-${randomUUID()}`,
      customerId,
      label: input.label.trim(),
      recipientName: input.recipientName.trim(),
      contactNumber: input.contactNumber.trim(),
      addressLine: input.addressLine.trim(),
      landmark: input.landmark?.trim() || undefined,
      locality: input.locality.trim(),
      city: input.city.trim(),
      state: input.state.trim(),
      pinCode: input.pinCode.trim(),
      isDefault: shouldBeDefault,
      createdAt: now,
      updatedAt: now,
    };

    updatedList.push(created);
    this.addresses.set(customerId, updatedList);
    return created;
  }

  async updateAddress(
    customerId: string,
    addressId: string,
    input: UpdateAddressInput
  ): Promise<CustomerAddress | null> {
    const list = this.addresses.get(customerId) ?? [];
    const idx = list.findIndex((a) => a.id === addressId);
    if (idx === -1) return null;

    const now = new Date().toISOString();
    const makeDefault = input.isDefault === true;

    const nextList = list.map((a, i) => {
      if (i !== idx) {
        return makeDefault ? { ...a, isDefault: false } : a;
      }
      return {
        ...a,
        ...(input.label !== undefined ? { label: input.label.trim() } : {}),
        ...(input.recipientName !== undefined
          ? { recipientName: input.recipientName.trim() }
          : {}),
        ...(input.contactNumber !== undefined
          ? { contactNumber: input.contactNumber.trim() }
          : {}),
        ...(input.addressLine !== undefined
          ? { addressLine: input.addressLine.trim() }
          : {}),
        ...(input.landmark !== undefined
          ? { landmark: input.landmark.trim() || undefined }
          : {}),
        ...(input.locality !== undefined ? { locality: input.locality.trim() } : {}),
        ...(input.city !== undefined ? { city: input.city.trim() } : {}),
        ...(input.state !== undefined ? { state: input.state.trim() } : {}),
        ...(input.pinCode !== undefined ? { pinCode: input.pinCode.trim() } : {}),
        ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
        updatedAt: now,
      };
    });

    this.addresses.set(customerId, nextList);
    return nextList[idx];
  }

  async deleteAddress(customerId: string, addressId: string): Promise<boolean> {
    const list = this.addresses.get(customerId) ?? [];
    const target = list.find((a) => a.id === addressId);
    if (!target) return false;

    const remaining = list.filter((a) => a.id !== addressId);
    if (target.isDefault && remaining.length > 0) {
      remaining[0] = { ...remaining[0], isDefault: true, updatedAt: new Date().toISOString() };
    }
    this.addresses.set(customerId, remaining);
    return true;
  }

  async setDefaultAddress(
    customerId: string,
    addressId: string
  ): Promise<CustomerAddress | null> {
    const list = this.addresses.get(customerId) ?? [];
    if (!list.some((a) => a.id === addressId)) return null;
    const now = new Date().toISOString();
    const nextList = list.map((a) => ({
      ...a,
      isDefault: a.id === addressId,
      updatedAt: a.id === addressId ? now : a.updatedAt,
    }));
    this.addresses.set(customerId, nextList);
    return nextList.find((a) => a.id === addressId) ?? null;
  }

  async getPreferences(customerId: string): Promise<CustomerPreferences> {
    const existing = this.preferences.get(customerId);
    if (existing) return existing;
    const initial = defaultPreferences();
    this.preferences.set(customerId, initial);
    return initial;
  }

  async updatePreferences(
    customerId: string,
    input: UpdatePreferencesInput
  ): Promise<CustomerPreferences> {
    const current = await this.getPreferences(customerId);
    const updated: CustomerPreferences = {
      ...current,
      ...input,
      updatedAt: new Date().toISOString(),
    };
    this.preferences.set(customerId, updated);
    return updated;
  }

  async listWishlist(customerId: string): Promise<CustomerWishlistItem[]> {
    return [...(this.wishlists.get(customerId) ?? [])];
  }

  async addWishlistItem(
    customerId: string,
    productId: string
  ): Promise<CustomerWishlistItem[]> {
    const list = this.wishlists.get(customerId) ?? [];
    if (!list.some((item) => item.productId === productId)) {
      list.push({ productId, addedAt: new Date().toISOString() });
      this.wishlists.set(customerId, list);
    }
    return [...list];
  }

  async removeWishlistItem(
    customerId: string,
    productId: string
  ): Promise<CustomerWishlistItem[]> {
    const list = this.wishlists.get(customerId) ?? [];
    const next = list.filter((item) => item.productId !== productId);
    this.wishlists.set(customerId, next);
    return [...next];
  }

  async getLatestDeletionRequest(
    customerId: string
  ): Promise<CustomerDeletionRequest | null> {
    const list = this.deletionRequests.get(customerId) ?? [];
    return list[0] ?? null;
  }

  async createDeletionRequest(
    customerId: string,
    reason?: string
  ): Promise<CustomerDeletionRequest> {
    const list = this.deletionRequests.get(customerId) ?? [];
    const req: CustomerDeletionRequest = {
      id: `del-${randomUUID()}`,
      referenceCode: `SPX-DEL-${Date.now().toString(36).toUpperCase().slice(-6)}`,
      customerId,
      reason: reason?.trim() || undefined,
      status: 'requested',
      requestedAt: new Date().toISOString(),
    };
    list.unshift(req);
    this.deletionRequests.set(customerId, list);
    return req;
  }
}
