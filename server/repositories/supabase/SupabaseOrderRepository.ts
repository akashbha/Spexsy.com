import crypto from 'node:crypto';
import type { FulfilmentMethod } from '../../../shared/contracts/delivery.js';
import type {
  ContactLensOrder,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../../../shared/contracts/orders.js';
import { NotFoundError } from '../../errors/AppError.js';
import type { CartRepository } from '../interfaces/CartRepository.js';
import type { OrderRepository } from '../interfaces/OrderRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseOrderRepository implements OrderRepository {
  constructor(
    private readonly db: SupabaseRestClient,
    private readonly cartRepo: CartRepository
  ) {}

  private map(row: Record<string, unknown>, items: ContactLensOrder['items'] = []): ContactLensOrder {
    return {
      id: String(row.id),
      reference: String(row.reference),
      customerId: String(row.customer_id),
      assignedStoreId: row.assigned_store_id as 'kengeri' | 'mallathalli',
      fulfilmentMethod: row.fulfilment_method as FulfilmentMethod,
      deliveryAddress: row.delivery_address ? String(row.delivery_address) : undefined,
      specialDeliveryRequestId: row.special_delivery_request_id
        ? String(row.special_delivery_request_id)
        : undefined,
      items,
      subtotalPaise: Number(row.subtotal_paise),
      deliveryChargePaise: Number(row.delivery_charge_paise),
      totalPayablePaise: Number(row.total_payable_paise),
      paymentMethod: row.payment_method as PaymentMethod,
      paymentStatus: row.payment_status as PaymentStatus,
      orderStatus: row.order_status as OrderStatus,
      providerOrderId: row.provider_order_id ? String(row.provider_order_id) : undefined,
      providerPaymentId: row.provider_payment_id ? String(row.provider_payment_id) : undefined,
      statusHistory: [],
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  async createFromCart(
    customerId: string,
    input: {
      fulfilmentMethod: FulfilmentMethod;
      assignedStoreId: 'kengeri' | 'mallathalli';
      deliveryAddress?: string;
      deliveryChargePaise: number;
      specialDeliveryRequestId?: string;
      paymentMethod: PaymentMethod;
    }
  ): Promise<ContactLensOrder> {
    const cart = await this.cartRepo.validateCart(customerId);
    const id = `ord-${crypto.randomUUID().slice(0, 8)}`;
    const reference = `SPX-ORD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const orderStatus: OrderStatus = 'CONFIRMED';
    const paymentStatus: PaymentStatus = input.paymentMethod === 'COD' ? 'COD_PENDING' : 'PENDING';
    const rows = await this.db.insert<Record<string, unknown>>('contact_lens_orders', {
      id,
      reference,
      customer_id: customerId,
      assigned_store_id: input.assignedStoreId,
      fulfilment_method: input.fulfilmentMethod,
      delivery_address: input.deliveryAddress ?? null,
      special_delivery_request_id: input.specialDeliveryRequestId ?? null,
      subtotal_paise: cart.subtotalPaise,
      delivery_charge_paise: input.deliveryChargePaise,
      total_payable_paise: cart.subtotalPaise + input.deliveryChargePaise,
      payment_method: input.paymentMethod,
      payment_status: paymentStatus,
      order_status: orderStatus,
    });
    for (const item of cart.items) {
      await this.db.insert('contact_lens_order_items', {
        id: `oi-${crypto.randomUUID().slice(0, 8)}`,
        order_id: id,
        product_id: item.productId,
        variant_id: item.variantId,
        sku: item.sku,
        product_name: item.productName,
        variant_label: item.variantLabel,
        pack_size: item.packSize,
        eye_selection: item.eyeSelection,
        prescription_summary: item.prescriptionSummary ?? null,
        quantity: item.quantity,
        unit_price_paise: item.unitPricePaise,
        line_subtotal_paise: item.lineSubtotalPaise,
      });
    }
    await this.cartRepo.clearCart(customerId);
    return this.map(rows[0]);
  }

  async listByCustomer(customerId: string): Promise<ContactLensOrder[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'contact_lens_orders',
      `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
    );
    return rows.map((r) => this.map(r));
  }

  async findById(id: string): Promise<ContactLensOrder | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'contact_lens_orders',
      `id=eq.${encodeURIComponent(id)}&limit=1`
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async findByProviderOrderId(providerOrderId: string): Promise<ContactLensOrder | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'contact_lens_orders',
      `provider_order_id=eq.${encodeURIComponent(providerOrderId)}&limit=1`
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async listForStaff(storeId?: 'kengeri' | 'mallathalli'): Promise<ContactLensOrder[]> {
    const q = storeId
      ? `assigned_store_id=eq.${encodeURIComponent(storeId)}&order=created_at.desc`
      : 'order=created_at.desc';
    const rows = await this.db.select<Record<string, unknown>>('contact_lens_orders', q);
    return rows.map((r) => this.map(r));
  }

  async setProviderOrderId(orderId: string, providerOrderId: string): Promise<ContactLensOrder> {
    const rows = await this.db.update<Record<string, unknown>>(
      'contact_lens_orders',
      `id=eq.${encodeURIComponent(orderId)}`,
      { provider_order_id: providerOrderId, updated_at: new Date().toISOString() }
    );
    if (!rows[0]) throw new NotFoundError('Order not found.');
    return this.map(rows[0]);
  }

  async markPaid(orderId: string, providerPaymentId: string): Promise<ContactLensOrder> {
    const rows = await this.db.update<Record<string, unknown>>(
      'contact_lens_orders',
      `id=eq.${encodeURIComponent(orderId)}`,
      {
        payment_status: 'PAID',
        provider_payment_id: providerPaymentId,
        order_status: 'CONFIRMED',
        updated_at: new Date().toISOString(),
      }
    );
    if (!rows[0]) throw new NotFoundError('Order not found.');
    return this.map(rows[0]);
  }

  async cancelOrder(orderId: string): Promise<ContactLensOrder> {
    const rows = await this.db.update<Record<string, unknown>>(
      'contact_lens_orders',
      `id=eq.${encodeURIComponent(orderId)}`,
      { order_status: 'CANCELLED', updated_at: new Date().toISOString() }
    );
    if (!rows[0]) throw new NotFoundError('Order not found.');
    return this.map(rows[0]);
  }

  async updateStatus(
    orderId: string,
    _actedBy: string,
    patch: { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus }
  ): Promise<ContactLensOrder> {
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.orderStatus) payload.order_status = patch.orderStatus;
    if (patch.paymentStatus) payload.payment_status = patch.paymentStatus;
    const rows = await this.db.update<Record<string, unknown>>(
      'contact_lens_orders',
      `id=eq.${encodeURIComponent(orderId)}`,
      payload
    );
    if (!rows[0]) throw new NotFoundError('Order not found.');
    return this.map(rows[0]);
  }
}
