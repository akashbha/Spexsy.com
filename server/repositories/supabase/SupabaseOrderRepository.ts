import { ValidationError } from '../../errors/AppError.js';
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

const details = 'select=*,contact_lens_order_items(*),contact_lens_order_history(*)&contact_lens_order_history.order=created_at.asc';

export class SupabaseOrderRepository implements OrderRepository {
  constructor(
    private readonly db: SupabaseRestClient,
    private readonly cartRepo: CartRepository
  ) {}

  private map(row: Record<string, unknown>): ContactLensOrder {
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
      items: ((row.contact_lens_order_items ?? []) as Record<string, unknown>[]).map(i => ({
        id: String(i.id), productId: String(i.product_id), variantId: String(i.variant_id),
        sku: String(i.sku), productName: String(i.product_name), variantLabel: String(i.variant_label),
        packSize: String(i.pack_size), eyeSelection: i.eye_selection as ContactLensOrder['items'][number]['eyeSelection'],
        prescriptionSummary: i.prescription_summary ? String(i.prescription_summary) : undefined,
        quantity: Number(i.quantity), unitPricePaise: Number(i.unit_price_paise), lineSubtotalPaise: Number(i.line_subtotal_paise),
      })),
      subtotalPaise: Number(row.subtotal_paise),
      deliveryChargePaise: Number(row.delivery_charge_paise),
      totalPayablePaise: Number(row.total_payable_paise),
      paymentMethod: row.payment_method as PaymentMethod,
      paymentStatus: row.payment_status as PaymentStatus,
      orderStatus: row.order_status as OrderStatus,
      providerOrderId: row.provider_order_id ? String(row.provider_order_id) : undefined,
      providerPaymentId: row.provider_payment_id ? String(row.provider_payment_id) : undefined,
      statusHistory: ((row.contact_lens_order_history ?? []) as Record<string, unknown>[]).map(h => ({
        status: h.status as OrderStatus, at: String(h.created_at), actedBy: String(h.acted_by),
        note: h.note ? String(h.note) : undefined,
      })),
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
    if (!cart.items.length || cart.hasUnavailableItems || cart.hasPriceChanges) {
      throw new ValidationError('Cart changed. Remove unavailable or repriced items and add them again.');
    }
    const id = `ord-${crypto.randomUUID().slice(0, 8)}`;
    const reference = `SPX-ORD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const orderStatus: OrderStatus = cart.items.some(i => i.eyeSelection !== 'none') ? 'PENDING_REVIEW' : 'CONFIRMED';
    const paymentStatus: PaymentStatus = input.paymentMethod === 'COD' ? 'COD_PENDING' : 'PENDING';
    await this.db.rpc<Record<string, unknown>>('place_contact_lens_order_atomic', {
      p_customer_id: customerId,
      p_order_id: id,
      p_reference: reference,
      p_assigned_store_id: input.assignedStoreId,
      p_fulfilment_method: input.fulfilmentMethod,
      p_delivery_address: input.deliveryAddress ?? null,
      p_special_delivery_request_id: input.specialDeliveryRequestId ?? null,
      p_payment_method: input.paymentMethod,
      p_payment_status: paymentStatus,
      p_order_status: orderStatus,
    });
    return this.recordStatus(id, orderStatus, customerId);
  }

  private async recordStatus(orderId: string, status: OrderStatus, actor: string) {
    await this.db.insert('contact_lens_order_history', { order_id: orderId, status, acted_by: actor });
    return this.reload(orderId);
  }

  private async reload(orderId: string) {
    const order = await this.findById(orderId);
    if (!order) throw new NotFoundError('Order not found.');
    return order;
  }

  async listByCustomer(customerId: string): Promise<ContactLensOrder[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'contact_lens_orders',
      `${details}&customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
    );
    return rows.map((r) => this.map(r));
  }

  async findById(id: string): Promise<ContactLensOrder | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'contact_lens_orders',
      `${details}&id=eq.${encodeURIComponent(id)}&limit=1`
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async findByProviderOrderId(providerOrderId: string): Promise<ContactLensOrder | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'contact_lens_orders',
      `${details}&provider_order_id=eq.${encodeURIComponent(providerOrderId)}&limit=1`
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async listForStaff(storeId?: 'kengeri' | 'mallathalli'): Promise<ContactLensOrder[]> {
    const q = storeId
      ? `assigned_store_id=eq.${encodeURIComponent(storeId)}&order=created_at.desc`
      : 'order=created_at.desc';
    const rows = await this.db.select<Record<string, unknown>>('contact_lens_orders', details + '&' + q);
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

  async cancelOrder(orderId: string, actor?: string): Promise<ContactLensOrder> {
    const existing = await this.findById(orderId);
    if (!existing) throw new NotFoundError('Order not found.');
    await this.db.rpc<Record<string, unknown>>('cancel_contact_lens_order_atomic', {
      p_order_id: orderId,
      p_customer_id: existing.customerId,
    });
    return this.recordStatus(orderId, 'CANCELLED', actor ?? existing.customerId);
  }

  async updateStatus(
    orderId: string,
    actedBy: string,
    patch: { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus }
  ): Promise<ContactLensOrder> {
    if (patch.orderStatus === 'DELIVERED' || patch.orderStatus === 'COLLECTED') {
      await this.db.rpc<Record<string, unknown>>('complete_contact_lens_order_atomic', {
        p_order_id: orderId,
        p_new_status: patch.orderStatus,
        p_staff_id: actedBy,
      });
      if (patch.paymentStatus) {
        const updated = await this.db.update<Record<string, unknown>>(
          'contact_lens_orders',
          `id=eq.${encodeURIComponent(orderId)}`,
          { payment_status: patch.paymentStatus, updated_at: new Date().toISOString() }
        );
        if (!updated[0]) throw new NotFoundError("Order not found.");
      }
      return this.recordStatus(orderId, patch.orderStatus, actedBy);
    }
    if (patch.orderStatus === 'CANCELLED') {
      return this.cancelOrder(orderId, actedBy);
    }
    const current = await this.reload(orderId);
    if (patch.orderStatus && ['CANCELLED', 'DELIVERED', 'COLLECTED'].includes(current.orderStatus)) {
      throw new ValidationError('Order is already finalized.');
    }
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.orderStatus) payload.order_status = patch.orderStatus;
    if (patch.paymentStatus) payload.payment_status = patch.paymentStatus;
    const rows = await this.db.update<Record<string, unknown>>(
      'contact_lens_orders',
      `id=eq.${encodeURIComponent(orderId)}&order_status=eq.${current.orderStatus}`,
      payload
    );
    if (!rows[0]) throw new NotFoundError('Order not found.');
    return patch.orderStatus && patch.orderStatus !== current.orderStatus
      ? this.recordStatus(orderId, patch.orderStatus, actedBy) : this.reload(orderId);
  }
}
