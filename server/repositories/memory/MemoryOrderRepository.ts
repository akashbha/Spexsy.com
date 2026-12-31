import crypto from 'node:crypto';
import type { FulfilmentMethod } from '../../../shared/contracts/delivery.js';
import type {
  ContactLensOrder,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../../../shared/contracts/orders.js';
import { AppError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import type { CartRepository } from '../interfaces/CartRepository.js';
import type { ContactLensRepository } from '../interfaces/ContactLensRepository.js';
import type { OrderRepository } from '../interfaces/OrderRepository.js';

export class MemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, ContactLensOrder>();
  private readonly seenIdempotencyKeys = new Set<string>();

  constructor(
    private readonly cartRepo: CartRepository,
    private readonly contactLenses: ContactLensRepository
  ) {}

  async createFromCart(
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
  ): Promise<ContactLensOrder> {
    if (input.idempotencyKey && this.seenIdempotencyKeys.has(input.idempotencyKey)) {
      throw new AppError(409, 'RESOURCE_CONFLICT' as never, 'Duplicate order submission.');
    }

    const cart = await this.cartRepo.validateCart(customerId);
    if (cart.items.length === 0) {
      throw new ValidationError('Cannot place order with an empty cart.');
    }
    if (cart.hasUnavailableItems) {
      throw new ValidationError('One or more cart items are unavailable or exceed stock.');
    }

    const products = await this.contactLenses.listProducts({ includeUnpublished: true });

    // Reserve stock atomically in memory
    for (const item of cart.items) {
      const prod = products.find((p) => p.id === item.productId);
      const variant = prod?.variants.find((v) => v.id === item.variantId);
      if (!variant || variant.inventory.availableQuantity < item.quantity) {
        throw new ValidationError(`Insufficient stock for SKU ${item.sku}.`);
      }
      variant.inventory.reservedQuantity += item.quantity;
      variant.inventory.availableQuantity = Math.max(
        0,
        variant.inventory.stockOnHand - variant.inventory.reservedQuantity
      );
    }

    const now = new Date().toISOString();
    const id = `ord-${crypto.randomUUID().slice(0, 8)}`;
    const reference = `SPX-ORD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const hasRx = cart.items.some((i) => i.eyeSelection !== 'none');
    const orderStatus: OrderStatus =
      input.paymentMethod === 'RAZORPAY'
        ? 'PENDING_PAYMENT'
        : hasRx
          ? 'PENDING_REVIEW'
          : 'CONFIRMED';
    const paymentStatus: PaymentStatus =
      input.paymentMethod === 'COD' ? 'COD_PENDING' : 'PENDING';

    const order: ContactLensOrder = {
      id,
      reference,
      customerId,
      assignedStoreId: input.assignedStoreId,
      fulfilmentMethod: input.fulfilmentMethod,
      deliveryAddress: input.deliveryAddress,
      specialDeliveryRequestId: input.specialDeliveryRequestId,
      items: cart.items.map((i) => ({
        id: `oi-${crypto.randomUUID().slice(0, 8)}`,
        productId: i.productId,
        variantId: i.variantId,
        sku: i.sku,
        productName: i.productName,
        variantLabel: i.variantLabel,
        packSize: i.packSize,
        eyeSelection: i.eyeSelection,
        prescriptionSummary: i.prescriptionSummary,
        quantity: i.quantity,
        unitPricePaise: i.unitPricePaise,
        lineSubtotalPaise: i.lineSubtotalPaise,
      })),
      subtotalPaise: cart.subtotalPaise,
      deliveryChargePaise: input.deliveryChargePaise,
      totalPayablePaise: cart.subtotalPaise + input.deliveryChargePaise,
      paymentMethod: input.paymentMethod,
      paymentStatus,
      orderStatus,
      reservationExpiresAt:
        input.paymentMethod === 'RAZORPAY'
          ? new Date(Date.now() + 15 * 60 * 1000).toISOString()
          : undefined,
      statusHistory: [{ status: orderStatus, actedBy: customerId, at: now }],
      createdAt: now,
      updatedAt: now,
    };

    this.orders.set(id, order);
    if (input.idempotencyKey) {
      this.seenIdempotencyKeys.add(input.idempotencyKey);
    }
    await this.cartRepo.clearCart(customerId);
    return order;
  }

  async listByCustomer(customerId: string): Promise<ContactLensOrder[]> {
    return Array.from(this.orders.values()).filter((o) => o.customerId === customerId);
  }

  async findById(id: string): Promise<ContactLensOrder | null> {
    return this.orders.get(id) ?? null;
  }

  async findByProviderOrderId(providerOrderId: string): Promise<ContactLensOrder | null> {
    for (const o of this.orders.values()) {
      if (o.providerOrderId === providerOrderId) return o;
    }
    return null;
  }

  async listForStaff(storeId?: 'kengeri' | 'mallathalli'): Promise<ContactLensOrder[]> {
    const all = Array.from(this.orders.values());
    if (storeId) return all.filter((o) => o.assignedStoreId === storeId);
    return all;
  }

  async setProviderOrderId(orderId: string, providerOrderId: string): Promise<ContactLensOrder> {
    const order = this.orders.get(orderId);
    if (!order) throw new NotFoundError('Order not found.');
    order.providerOrderId = providerOrderId;
    order.updatedAt = new Date().toISOString();
    return order;
  }

  async markPaid(orderId: string, providerPaymentId: string, actedBy: string): Promise<ContactLensOrder> {
    const order = this.orders.get(orderId);
    if (!order) throw new NotFoundError('Order not found.');
    if (order.paymentStatus === 'PAID') return order;
    const hasRx = order.items.some((i) => i.eyeSelection !== 'none');
    order.paymentStatus = 'PAID';
    order.providerPaymentId = providerPaymentId;
    order.orderStatus = hasRx ? 'PENDING_REVIEW' : 'CONFIRMED';
    order.updatedAt = new Date().toISOString();
    order.statusHistory.push({
      status: order.orderStatus,
      note: `Payment verified (${providerPaymentId})`,
      actedBy,
      at: order.updatedAt,
    });
    return order;
  }

  async cancelOrder(orderId: string, actedBy: string, reason?: string): Promise<ContactLensOrder> {
    const order = this.orders.get(orderId);
    if (!order) throw new NotFoundError('Order not found.');
    if (order.orderStatus === 'DELIVERED' || order.orderStatus === 'COLLECTED' || order.orderStatus === 'CANCELLED') {
      throw new ValidationError('Order cannot be cancelled in its current state.');
    }

    const products = await this.contactLenses.listProducts({ includeUnpublished: true });
    for (const item of order.items) {
      const prod = products.find((p) => p.id === item.productId);
      const variant = prod?.variants.find((v) => v.id === item.variantId);
      if (variant) {
        variant.inventory.reservedQuantity = Math.max(0, variant.inventory.reservedQuantity - item.quantity);
        variant.inventory.availableQuantity = Math.max(
          0,
          variant.inventory.stockOnHand - variant.inventory.reservedQuantity
        );
      }
    }

    order.orderStatus = 'CANCELLED';
    if (order.paymentStatus === 'PAID') {
      order.paymentStatus = 'REFUND_PENDING';
    }
    order.updatedAt = new Date().toISOString();
    order.statusHistory.push({
      status: 'CANCELLED',
      note: reason || 'Cancelled',
      actedBy,
      at: order.updatedAt,
    });
    return order;
  }

  async updateStatus(
    orderId: string,
    actedBy: string,
    patch: { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus; note?: string }
  ): Promise<ContactLensOrder> {
    const order = this.orders.get(orderId);
    if (!order) throw new NotFoundError('Order not found.');
    if (order.orderStatus === 'CANCELLED' || order.orderStatus === 'DELIVERED' || order.orderStatus === 'COLLECTED') {
      throw new ValidationError('Order cannot be modified after completion or cancellation.');
    }
    if (patch.orderStatus === 'CANCELLED') {
      return this.cancelOrder(orderId, actedBy, patch.note);
    }

    if (patch.paymentStatus === 'PAID' && order.paymentMethod === 'RAZORPAY') {
      throw new ValidationError('Staff cannot manually mark Razorpay orders as PAID.');
    }

    if (
      patch.orderStatus === 'DELIVERED' ||
      patch.orderStatus === 'COLLECTED'
    ) {
      const products = await this.contactLenses.listProducts({ includeUnpublished: true });
      for (const item of order.items) {
        const prod = products.find((p) => p.id === item.productId);
        const variant = prod?.variants.find((v) => v.id === item.variantId);
        if (variant) {
          variant.inventory.reservedQuantity = Math.max(0, variant.inventory.reservedQuantity - item.quantity);
          variant.inventory.stockOnHand = Math.max(0, variant.inventory.stockOnHand - item.quantity);
          variant.inventory.availableQuantity = Math.max(
            0,
            variant.inventory.stockOnHand - variant.inventory.reservedQuantity
          );
        }
      }
    }

    if (patch.orderStatus) order.orderStatus = patch.orderStatus;
    if (patch.paymentStatus) order.paymentStatus = patch.paymentStatus;
    order.updatedAt = new Date().toISOString();
    order.statusHistory.push({
      status: order.orderStatus,
      note: patch.note,
      actedBy,
      at: order.updatedAt,
    });
    return order;
  }
}
