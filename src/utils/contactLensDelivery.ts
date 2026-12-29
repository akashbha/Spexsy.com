import type {
  DeliveryEligibilityResult,
  StoreDeliveryConfig,
  StoreDistanceInfo,
} from '../../shared/contracts/delivery';
import { calculateHaversineKm } from '../services/spexsyPlatformAdapter';

export type DeliveryLookupSource = 'gps' | 'pincode' | 'landmark';

export interface ReconciledDeliveryCheck {
  source: DeliveryLookupSource;
  locationLabel: string;
  pincode?: string;
  latitude: number;
  longitude: number;
  authoritativeBackendCheck: boolean;
  result: DeliveryEligibilityResult;
}

/**
 * Computes delivery eligibility directly against the live backend StoreDeliveryConfig
 * entries returned by /api/v1/delivery/stores when a customer is browsing unauthenticated
 * (before checkout triggers the authenticated POST /api/v1/customers/me/delivery/eligibility call).
 */
export function evaluateEligibilityFromStoreConfigs(
  latitude: number,
  longitude: number,
  stores: StoreDeliveryConfig[],
  subtotalPaise = 0
): DeliveryEligibilityResult {
  if (!stores.length) {
    return {
      eligibleForLocalDelivery: false,
      deliveryChargePaise: 0,
      minOrderPaise: 0,
      reason: 'Store delivery configurations are unavailable right now. Please contact a branch directly.',
      storeDistances: [],
    };
  }

  const storeDistances: StoreDistanceInfo[] = stores.map((store) => {
    const distanceKm = calculateHaversineKm(latitude, longitude, store.latitude, store.longitude);
    return {
      storeId: store.storeId,
      storeName: store.storeName,
      distanceKm,
      withinRadius: store.deliveryEnabled && distanceKm <= store.radiusKm,
      deliveryEnabled: store.deliveryEnabled,
      deliveryChargePaise: store.deliveryChargePaise,
    };
  });

  const eligibleStores = storeDistances
    .filter((entry) => entry.withinRadius)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  if (eligibleStores.length > 0) {
    const best = eligibleStores[0];
    const cfg = stores.find((s) => s.storeId === best.storeId)!;
    if (subtotalPaise > 0 && cfg.minOrderPaise > 0 && subtotalPaise < cfg.minOrderPaise) {
      return {
        eligibleForLocalDelivery: false,
        assignedStoreId: cfg.storeId,
        assignedStoreName: cfg.storeName,
        distanceKm: best.distanceKm,
        deliveryChargePaise: cfg.deliveryChargePaise,
        minOrderPaise: cfg.minOrderPaise,
        reason: `Minimum order for local delivery from ${cfg.storeName} is ₹${Math.round(
          cfg.minOrderPaise / 100
        ).toLocaleString('en-IN')}.`,
        storeDistances,
      };
    }

    return {
      eligibleForLocalDelivery: true,
      assignedStoreId: cfg.storeId,
      assignedStoreName: cfg.storeName,
      distanceKm: best.distanceKm,
      deliveryChargePaise: cfg.deliveryChargePaise,
      minOrderPaise: cfg.minOrderPaise,
      reason: `Eligible for local delivery from ${cfg.storeName} (${best.distanceKm} km from store; active ${cfg.radiusKm} km local zone).`,
      storeDistances,
    };
  }

  const nearest = [...storeDistances].sort((a, b) => a.distanceKm - b.distanceKm)[0];
  const nearestCfg = stores.find((s) => s.storeId === nearest?.storeId);
  const radiusLabel = nearestCfg ? `${nearestCfg.radiusKm} km` : 'configured';
  return {
    eligibleForLocalDelivery: false,
    assignedStoreId: nearest?.storeId,
    assignedStoreName: nearest?.storeName,
    distanceKm: nearest?.distanceKm,
    deliveryChargePaise: 0,
    minOrderPaise: 0,
    reason: `Outside ${radiusLabel} local delivery radius (nearest: ${nearest?.storeName ?? 'SPEXSY studio'} at ${nearest?.distanceKm ?? '—'} km).${
      nearestCfg?.specialDeliveryEnabled
        ? ' You can request Special Delivery or choose free Store Pickup.'
        : ' Free Store Pickup is available at Kengeri and Mallathalli.'
    }`,
    storeDistances,
  };
}

export function formatDeliveryChargeLabel(chargePaise: number): string {
  if (chargePaise <= 0) return 'Free local delivery';
  return `₹${Math.round(chargePaise / 100).toLocaleString('en-IN')} delivery fee`;
}
