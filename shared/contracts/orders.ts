import type { FulfilmentMethod } from './delivery.js';

export type PaymentMethod = 'RAZORPAY' | 'COD' | 'PAY_AT_STORE';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PENDING_REVIEW'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'COLLECTED'
  | 'CANCELLED';

export type PaymentStatus =
  | 'PENDING'
  | 'PAID'
  | 'FAILED'
  | 'COD_PENDING'
  | 'REFUND_PENDING'
  | 'REFUNDED';

export interface ContactLensOrderItem {
  id: string;
  productId: string;
  variantId: string;
  sku: string;
  productName: string;
  variantLabel: string;
  packSize: string;
  eyeSelection: 'both' | 'left' | 'right' | 'none';
  prescriptionSummary?: string;
  quantity: number;
  unitPricePaise: number;
  lineSubtotalPaise: number;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  note?: string;
  actedBy: string;
  at: string;
}

export interface ContactLensOrder {
  id: string;
  reference: string;
  customerId: string;
  assignedStoreId: 'kengeri' | 'mallathalli';
  fulfilmentMethod: FulfilmentMethod;
  deliveryAddress?: string;
  specialDeliveryRequestId?: string;
  items: ContactLensOrderItem[];
  subtotalPaise: number;
  deliveryChargePaise: number;
  totalPayablePaise: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  providerOrderId?: string;
  providerPaymentId?: string;
  reservationExpiresAt?: string;
  statusHistory: OrderStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}
