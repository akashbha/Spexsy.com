import { INITIAL_STUDIOS, stores as storeDirectory } from '../../../src/data/storesData.js';
import type { PublicStore } from '../../../shared/contracts/api.js';
import type { StoreRepository } from '../interfaces/index.js';

export class MemoryStoreRepository implements StoreRepository {
  private readonly stores: PublicStore[];

  constructor() {
    this.stores = INITIAL_STUDIOS.map((branch) => {
      const dir = storeDirectory.find((d) => d.storeId === branch.id);
      const googleMapsUrl =
        dir?.googleMapsUrl ||
        `https://www.google.com/maps/search/?api=1&query=${branch.coordinates.lat},${branch.coordinates.lng}`;

      return {
        id: branch.id,
        slug: branch.slug,
        name: branch.name,
        locality: branch.locality,
        city: branch.city,
        verificationStatus: branch.verificationStatus,
        addressText: branch.addressText,
        hoursText: branch.hoursText,
        phoneText: branch.phoneText,
        directionsNote: branch.directionsNote,
        googleMapsUrl,
        coordinates: {
          lat: branch.coordinates.lat,
          lng: branch.coordinates.lng,
          provisional: branch.coordinates.provisional,
        },
        deliveryRadiusKm: branch.deliveryRadiusKm,
        availableServiceIds: [...branch.availableServiceIds],
        optometryNote: branch.optometryNote,
      };
    });
  }

  async listStores(): Promise<PublicStore[]> {
    return this.stores;
  }

  async findStoreBySlug(slug: string): Promise<PublicStore | null> {
    const normalized = slug.trim().toLowerCase();
    return this.stores.find((s) => s.slug.toLowerCase() === normalized) || null;
  }
}
