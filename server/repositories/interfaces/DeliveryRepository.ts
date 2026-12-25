import type {
  DeliveryEligibilityResult,
  SpecialDeliveryRequest,
  SpecialDeliveryStatus,
  StoreDeliveryConfig,
} from '../../../shared/contracts/delivery.js';

export interface DeliveryRepository {
  listStoreConfigs(): Promise<StoreDeliveryConfig[]>;
  updateStoreConfig(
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
  ): Promise<StoreDeliveryConfig>;
  checkEligibility(
    latitude: number,
    longitude: number,
    subtotalPaise?: number
  ): Promise<DeliveryEligibilityResult>;
  listSpecialRequests(customerId?: string): Promise<SpecialDeliveryRequest[]>;
  createSpecialRequest(input: {
    customerId: string;
    customerName: string;
    customerMobile: string;
    deliveryAddress: string;
    latitude?: number;
    longitude?: number;
    preferredStoreId: 'kengeri' | 'mallathalli';
    itemsSnapshot: SpecialDeliveryRequest['itemsSnapshot'];
    notes?: string;
  }): Promise<SpecialDeliveryRequest>;
  updateSpecialRequest(
    id: string,
    patch: {
      status: SpecialDeliveryStatus;
      assignedStoreId?: 'kengeri' | 'mallathalli';
      customDeliveryChargePaise?: number;
    }
  ): Promise<SpecialDeliveryRequest>;
}
