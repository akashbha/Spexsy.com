export type FulfilmentMethod = 'LOCAL_DELIVERY' | 'STORE_PICKUP' | 'SPECIAL_DELIVERY';

export type SpecialDeliveryStatus =
  | 'REQUESTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'DECLINED'
  | 'CUSTOMER_CONTACTED'
  | 'CANCELLED';

export interface StoreDeliveryConfig {
  storeId: 'kengeri' | 'mallathalli';
  storeName: string;
  address: string;
  openingHours: string;
  phone: string;
  latitude: number;
  longitude: number;
  deliveryEnabled: boolean;
  radiusKm: number;
  deliveryChargePaise: number;
  minOrderPaise: number;
  pickupEnabled: boolean;
  specialDeliveryEnabled: boolean;
  updatedAt: string;
}

export interface StoreDistanceInfo {
  storeId: 'kengeri' | 'mallathalli';
  storeName: string;
  distanceKm: number;
  withinRadius: boolean;
  deliveryEnabled: boolean;
  deliveryChargePaise: number;
}

export interface DeliveryEligibilityResult {
  eligibleForLocalDelivery: boolean;
  assignedStoreId?: 'kengeri' | 'mallathalli';
  assignedStoreName?: string;
  distanceKm?: number;
  deliveryChargePaise: number;
  minOrderPaise: number;
  reason: string;
  storeDistances: StoreDistanceInfo[];
}

export interface SpecialDeliveryRequest {
  id: string;
  reference: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  deliveryAddress: string;
  latitude?: number;
  longitude?: number;
  distanceKm?: number;
  preferredStoreId: 'kengeri' | 'mallathalli';
  assignedStoreId?: 'kengeri' | 'mallathalli';
  customDeliveryChargePaise?: number;
  itemsSnapshot: Array<{
    sku: string;
    productName: string;
    quantity: number;
    unitPricePaise: number;
  }>;
  notes?: string;
  status: SpecialDeliveryStatus;
  createdAt: string;
  updatedAt: string;
}
