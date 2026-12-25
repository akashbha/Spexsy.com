import type {
  CreateAddressInput,
  CustomerAddress,
  CustomerDeletionRequest,
  CustomerPreferences,
  CustomerWishlistItem,
  UpdateAddressInput,
  UpdatePreferencesInput,
} from '../../../shared/contracts/customer.js';

export interface CustomerAccountRepository {
  // Addresses
  listAddresses(customerId: string): Promise<CustomerAddress[]>;
  findAddressById(customerId: string, addressId: string): Promise<CustomerAddress | null>;
  createAddress(customerId: string, input: CreateAddressInput): Promise<CustomerAddress>;
  updateAddress(
    customerId: string,
    addressId: string,
    input: UpdateAddressInput
  ): Promise<CustomerAddress | null>;
  deleteAddress(customerId: string, addressId: string): Promise<boolean>;
  setDefaultAddress(customerId: string, addressId: string): Promise<CustomerAddress | null>;

  // Preferences
  getPreferences(customerId: string): Promise<CustomerPreferences>;
  updatePreferences(
    customerId: string,
    input: UpdatePreferencesInput
  ): Promise<CustomerPreferences>;

  // Wishlist
  listWishlist(customerId: string): Promise<CustomerWishlistItem[]>;
  addWishlistItem(customerId: string, productId: string): Promise<CustomerWishlistItem[]>;
  removeWishlistItem(customerId: string, productId: string): Promise<CustomerWishlistItem[]>;

  // Account Deletion Requests
  getLatestDeletionRequest(customerId: string): Promise<CustomerDeletionRequest | null>;
  createDeletionRequest(
    customerId: string,
    reason?: string
  ): Promise<CustomerDeletionRequest>;
}
