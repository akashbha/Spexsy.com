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
import type { SupabaseRestClient } from './supabaseClient.js';

interface DbDeliveryConfigRow {
  store_id: 'kengeri' | 'mallathalli';
  store_name: string;
  latitude: number;
  longitude: number;
  delivery_enabled: boolean;
  radius_km: number;
  delivery_charge_paise: number;
  min_order_paise: number;
  pickup_enabled: boolean;
  special_delivery_enabled: boolean;
  updated_at: string;
}

interface DbSpecialDeliveryRow {
  id: string;
  reference: string;
  customer_id: string;
  delivery_address: string;
  latitude: number | null;
  longitude: number | null;
  distance_km: number | null;
  preferred_store_id: 'kengeri' | 'mallathalli';
  assigned_store_id: 'kengeri' | 'mallathalli' | null;
  custom_delivery_charge_paise: number | null;
  status: SpecialDeliveryStatus;
  created_at: string;
  updated_at: string;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

export class SupabaseDeliveryRepository implements DeliveryRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  private mapConfig(row: DbDeliveryConfigRow): StoreDeliveryConfig {
    return {
      storeId: row.store_id,
      storeName: row.store_name,
      address:
        row.store_id === 'kengeri'
          ? '80 Feet Road, Kengeri Satellite Town, Bengaluru 560060'
          : 'Outer Ring Road, Mallathalli, Bengaluru 560056',
      openingHours: '10:00 AM – 8:30 PM (Mon–Sun)',
      phone: row.store_id === 'kengeri' ? '+91 80 2848 1234' : '+91 80 2321 5678',
      latitude: row.latitude,
      longitude: row.longitude,
      deliveryEnabled: row.delivery_enabled,
      radiusKm: row.radius_km,
      deliveryChargePaise: row.delivery_charge_paise,
      minOrderPaise: row.min_order_paise,
      pickupEnabled: row.pickup_enabled,
      specialDeliveryEnabled: row.special_delivery_enabled,
      updatedAt: row.updated_at,
    };
  }

  private mapSpecial(row: DbSpecialDeliveryRow): SpecialDeliveryRequest {
    return {
      id: row.id,
      reference: row.reference,
      customerId: row.customer_id,
      customerName: 'SPEXSY Customer',
      customerMobile: '',
      deliveryAddress: row.delivery_address,
      latitude: row.latitude ?? undefined,
      longitude: row.longitude ?? undefined,
      distanceKm: row.distance_km ?? undefined,
      preferredStoreId: row.preferred_store_id,
      assignedStoreId: row.assigned_store_id ?? undefined,
      customDeliveryChargePaise: row.custom_delivery_charge_paise ?? undefined,
      itemsSnapshot: [],
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async listStoreConfigs(): Promise<StoreDeliveryConfig[]> {
    const rows = await this.db.select<DbDeliveryConfigRow>(
      'store_delivery_configs',
      'order=store_id.asc'
    );
    return rows.map((r) => this.mapConfig(r));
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
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.deliveryEnabled !== undefined) payload.delivery_enabled = patch.deliveryEnabled;
    if (patch.radiusKm !== undefined) payload.radius_km = patch.radiusKm;
    if (patch.deliveryChargePaise !== undefined) payload.delivery_charge_paise = patch.deliveryChargePaise;
    if (patch.minOrderPaise !== undefined) payload.min_order_paise = patch.minOrderPaise;
    if (patch.pickupEnabled !== undefined) payload.pickup_enabled = patch.pickupEnabled;
    if (patch.specialDeliveryEnabled !== undefined) payload.special_delivery_enabled = patch.specialDeliveryEnabled;

    const rows = await this.db.update<DbDeliveryConfigRow>(
      'store_delivery_configs',
      `store_id=eq.${encodeURIComponent(storeId)}`,
      payload
    );
    if (!rows[0]) throw new NotFoundError('Store delivery configuration not found.');
    return this.mapConfig(rows[0]);
  }

  async checkEligibility(
    latitude: number,
    longitude: number,
    subtotalPaise = 0
  ): Promise<DeliveryEligibilityResult> {
    const stores = await this.listStoreConfigs();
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

    const eligible = storeDistances.filter((d) => d.withinRadius).sort((a, b) => a.distanceKm - b.distanceKm);
    if (eligible.length > 0) {
      const best = eligible[0];
      const cfg = stores.find((s) => s.storeId === best.storeId)!;
      if (subtotalPaise > 0 && cfg.minOrderPaise > 0 && subtotalPaise < cfg.minOrderPaise) {
        return {
          eligibleForLocalDelivery: false,
          assignedStoreId: best.storeId,
          assignedStoreName: best.storeName,
          distanceKm: best.distanceKm,
          deliveryChargePaise: cfg.deliveryChargePaise,
          minOrderPaise: cfg.minOrderPaise,
          reason: `Minimum order for local delivery from ${best.storeName} is ₹${Math.round(cfg.minOrderPaise / 100)}.`,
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
      reason: `Outside configured delivery radius.`,
      storeDistances,
    };
  }

  async listSpecialRequests(customerId?: string): Promise<SpecialDeliveryRequest[]> {
    const query = customerId
      ? `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
      : 'order=created_at.desc';
    const rows = await this.db.select<DbSpecialDeliveryRow>('special_delivery_requests', query);
    return rows.map((r) => this.mapSpecial(r));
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
    const id = `sdr-${crypto.randomUUID().slice(0, 8)}`;
    const reference = `SPX-SDR-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const rows = await this.db.insert<DbSpecialDeliveryRow>('special_delivery_requests', {
      id,
      reference,
      customer_id: input.customerId,
      delivery_address: input.deliveryAddress,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      preferred_store_id: input.preferredStoreId,
      status: 'REQUESTED',
    });
    return this.mapSpecial(rows[0]);
  }

  async updateSpecialRequest(
    id: string,
    patch: {
      status: SpecialDeliveryStatus;
      assignedStoreId?: 'kengeri' | 'mallathalli';
      customDeliveryChargePaise?: number;
    }
  ): Promise<SpecialDeliveryRequest> {
    const payload: Record<string, unknown> = {
      status: patch.status,
      updated_at: new Date().toISOString(),
    };
    if (patch.assignedStoreId !== undefined) payload.assigned_store_id = patch.assignedStoreId;
    if (patch.customDeliveryChargePaise !== undefined) {
      payload.custom_delivery_charge_paise = patch.customDeliveryChargePaise;
    }
    const rows = await this.db.update<DbSpecialDeliveryRow>(
      'special_delivery_requests',
      `id=eq.${encodeURIComponent(id)}`,
      payload
    );
    if (!rows[0]) throw new NotFoundError('Special delivery request not found.');
    return this.mapSpecial(rows[0]);
  }
}
