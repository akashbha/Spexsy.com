import crypto from 'node:crypto';
import type {
  DeliveryEligibilityResult,
  SpecialDeliveryRequest,
  SpecialDeliveryStatus,
  StoreDeliveryConfig,
  StoreDistanceInfo,
} from '../../../shared/contracts/delivery.js';
import { NotFoundError } from '../../errors/AppError.js';
import type { DeliveryRepository } from '../interfaces/DeliveryRepository.js';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export class MemoryDeliveryRepository implements DeliveryRepository {
  private readonly configs = new Map<'kengeri' | 'mallathalli', StoreDeliveryConfig>();
  private readonly specialRequests = new Map<string, SpecialDeliveryRequest>();

  constructor() {
    const now = new Date().toISOString();
    this.configs.set('kengeri', {
      storeId: 'kengeri',
      storeName: 'SPEXSY Kengeri',
      address: '80 Feet Road, Kengeri Satellite Town, Bengaluru 560060',
      openingHours: '10:00 AM – 8:30 PM (Mon–Sun)',
      phone: '+91 80 2848 1234',
      latitude: 12.9081,
      longitude: 77.482,
      deliveryEnabled: true,
      radiusKm: 4,
      deliveryChargePaise: 0,
      minOrderPaise: 0,
      pickupEnabled: true,
      specialDeliveryEnabled: true,
      updatedAt: now,
    });
    this.configs.set('mallathalli', {
      storeId: 'mallathalli',
      storeName: 'SPEXSY Mallathalli',
      address: 'Outer Ring Road, Mallathalli, Bengaluru 560056',
      openingHours: '10:00 AM – 8:30 PM (Mon–Sun)',
      phone: '+91 80 2321 5678',
      latitude: 12.9592,
      longitude: 77.5015,
      deliveryEnabled: true,
      radiusKm: 4,
      deliveryChargePaise: 0,
      minOrderPaise: 0,
      pickupEnabled: true,
      specialDeliveryEnabled: true,
      updatedAt: now,
    });
  }

  async listStoreConfigs(): Promise<StoreDeliveryConfig[]> {
    return Array.from(this.configs.values());
  }

  async updateStoreConfig(
    storeId: 'kengeri' | 'mallathalli',
    patch: Partial<
      Pick<
        StoreDeliveryConfig,
        | 'deliveryEnabled'
        | 'radiusKm'
        | 'deliveryChargePaise'
        | 'minOrderPaise'
        | 'pickupEnabled'
        | 'specialDeliveryEnabled'
      >
    >
  ): Promise<StoreDeliveryConfig> {
    const existing = this.configs.get(storeId);
    if (!existing) throw new NotFoundError('Store delivery configuration not found.');
    const updated: StoreDeliveryConfig = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.configs.set(storeId, updated);
    return updated;
  }

  async checkEligibility(
    latitude: number,
    longitude: number,
    subtotalPaise = 0
  ): Promise<DeliveryEligibilityResult> {
    const stores = Array.from(this.configs.values());
    const storeDistances: StoreDistanceInfo[] = stores.map((s) => {
      const distanceKm = haversineKm(latitude, longitude, s.latitude, s.longitude);
      return {
        storeId: s.storeId,
        storeName: s.storeName,
        distanceKm,
        withinRadius: s.deliveryEnabled && distanceKm <= s.radiusKm,
        deliveryEnabled: s.deliveryEnabled,
        deliveryChargePaise: s.deliveryChargePaise,
      };
    });

    const eligible = storeDistances
      .filter((d) => d.withinRadius)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    if (eligible.length > 0) {
      const best = eligible[0];
      const cfg = this.configs.get(best.storeId)!;
      if (subtotalPaise > 0 && cfg.minOrderPaise > 0 && subtotalPaise < cfg.minOrderPaise) {
        return {
          eligibleForLocalDelivery: false,
          assignedStoreId: best.storeId,
          assignedStoreName: best.storeName,
          distanceKm: best.distanceKm,
          deliveryChargePaise: cfg.deliveryChargePaise,
          minOrderPaise: cfg.minOrderPaise,
          reason: `Minimum order for local delivery from ${best.storeName} is ₹${Math.round(
            cfg.minOrderPaise / 100
          )}.`,
          storeDistances,
        };
      }
      return {
        eligibleForLocalDelivery: true,
        assignedStoreId: best.storeId,
        assignedStoreName: best.storeName,
        distanceKm: best.distanceKm,
        deliveryChargePaise: cfg.deliveryChargePaise,
        minOrderPaise: cfg.minOrderPaise,
        reason: `Eligible for local delivery from ${best.storeName} (${best.distanceKm} km radius distance).`,
        storeDistances,
      };
    }

    const nearest = [...storeDistances].sort((a, b) => a.distanceKm - b.distanceKm)[0];
    return {
      eligibleForLocalDelivery: false,
      distanceKm: nearest?.distanceKm,
      deliveryChargePaise: 0,
      minOrderPaise: 0,
      reason: `Outside configured delivery radius (nearest: ${nearest?.storeName} at ${nearest?.distanceKm} km). You may request Special Delivery or choose Store Pickup.`,
      storeDistances,
    };
  }

  async listSpecialRequests(customerId?: string): Promise<SpecialDeliveryRequest[]> {
    const all = Array.from(this.specialRequests.values());
    if (customerId) return all.filter((r) => r.customerId === customerId);
    return all;
  }

  async createSpecialRequest(input: {
    customerId: string;
    customerName: string;
    customerMobile: string;
    deliveryAddress: string;
    latitude?: number;
    longitude?: number;
    preferredStoreId: 'kengeri' | 'mallathalli';
    itemsSnapshot: SpecialDeliveryRequest['itemsSnapshot'];
    notes?: string;
  }): Promise<SpecialDeliveryRequest> {
    const now = new Date().toISOString();
    const id = `sdr-${crypto.randomUUID().slice(0, 8)}`;
    const reference = `SPX-SDR-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    let distanceKm: number | undefined;
    if (typeof input.latitude === 'number' && typeof input.longitude === 'number') {
      const store = this.configs.get(input.preferredStoreId);
      if (store) {
        distanceKm = haversineKm(input.latitude, input.longitude, store.latitude, store.longitude);
      }
    }
    const req: SpecialDeliveryRequest = {
      id,
      reference,
      customerId: input.customerId,
      customerName: input.customerName,
      customerMobile: input.customerMobile,
      deliveryAddress: input.deliveryAddress,
      latitude: input.latitude,
      longitude: input.longitude,
      distanceKm,
      preferredStoreId: input.preferredStoreId,
      itemsSnapshot: input.itemsSnapshot,
      notes: input.notes,
      status: 'REQUESTED',
      createdAt: now,
      updatedAt: now,
    };
    this.specialRequests.set(id, req);
    return req;
  }

  async updateSpecialRequest(
    id: string,
    patch: {
      status: SpecialDeliveryStatus;
      assignedStoreId?: 'kengeri' | 'mallathalli';
      customDeliveryChargePaise?: number;
    }
  ): Promise<SpecialDeliveryRequest> {
    const existing = this.specialRequests.get(id);
    if (!existing) throw new NotFoundError('Special delivery request not found.');
    const updated: SpecialDeliveryRequest = {
      ...existing,
      status: patch.status,
      assignedStoreId: patch.assignedStoreId ?? existing.assignedStoreId,
      customDeliveryChargePaise:
        patch.customDeliveryChargePaise !== undefined
          ? patch.customDeliveryChargePaise
          : existing.customDeliveryChargePaise,
      updatedAt: new Date().toISOString(),
    };
    this.specialRequests.set(id, updated);
    return updated;
  }
}
