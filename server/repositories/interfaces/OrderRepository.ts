import type { FulfilmentMethod } from '../../../shared/contracts/delivery.js';
import type {
  ContactLensOrder,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../../../shared/contracts/orders.js';

export interface OrderRepository {
  createFromCart(
    customerId: string,
    input: {
      fulfilmentMethod: FulfilmentMethod;
      assignedStoreId: 'kengeri' | 'mallathalli';
      deliveryAddress?: string;
      deliveryChargePaise: number;
      specialDeliveryRequestId?: string;
      paymentMethod: PaymentMethod;
      idempotencyKey?: string;
    }
  ): Promise<ContactLensOrder>;
  listByCustomer(customerId: string): Promise<ContactLensOrder[]>;
  findById(id: string): Promise<ContactLensOrder | null>;
  findByProviderOrderId(providerOrderId: string): Promise<ContactLensOrder | null>;
  listForStaff(storeId?: 'kengeri' | 'mallathalli'): Promise<ContactLensOrder[]>;
  setProviderOrderId(orderId: string, providerOrderId: string): Promise<ContactLensOrder>;
  markPaid(orderId: string, providerPaymentId: string, actedBy: string): Promise<ContactLensOrder>;
  cancelOrder(orderId: string, actedBy: string, reason?: string): Promise<ContactLensOrder>;
  updateStatus(
    orderId: string,
    actedBy: string,
    patch: { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus; note?: string }
  ): Promise<ContactLensOrder>;
}
