import { checkoutStores, orderStoreFilter } from '../../authorization/storeAccess.js';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { assertStaffPermission } from '../../authorization/authorize.js';
import type { ServerConfig } from '../../config/env.js';
import { assertSameOriginCsrf, readJsonBody, sendSuccess } from '../../core/http.js';
import {
  ForbiddenError,
  MethodNotAllowedError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../errors/AppError.js';
import { resolveAuthContext, resolveStaffAuthContext } from '../../middleware/auth.js';
import { paymentProvider } from '../../payments/PaymentProvider.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';
import {
  createOrderSchema,
  updateOrderStatusSchema,
  verifyRazorpayPaymentSchema,
} from './order.schemas.js';

function customerOrder(order: import('../../../shared/contracts/orders.js').ContactLensOrder) {
  return {...order, statusHistory: order.statusHistory.map(h => ({
    status: h.status, at: h.at, actedBy: h.actedBy === order.customerId ? 'Customer' : 'Studio',
  }))};
}

function assertMethod(method: string, allowed: string[]) {
  if (!allowed.includes(method)) {
    throw new MethodNotAllowedError(allowed);
  }
}

function parseBody<T>(
  schema: {
    safeParse: (
      v: unknown
    ) =>
      | { success: true; data: T }
      | { success: false; error: { flatten: () => { fieldErrors: Record<string, string[] | undefined> } } };
  },
  raw: unknown
): T {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const rawFields = result.error.flatten().fieldErrors ?? {};
    const fields: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(rawFields)) {
      if (v && v.length > 0) fields[k] = v;
    }
    throw new ValidationError('Invalid order payload.', fields);
  }
  return result.data;
}

export async function handleOrderRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  method: string,
  repos: RepositoryRegistry,
  config: ServerConfig,
  requestId = 'req'
): Promise<boolean> {
  const path = url.pathname;

  // Customer: List & Place Orders
  if (path === '/api/v1/customers/me/orders') {
    assertMethod(method, ['GET', 'POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') {
      throw new UnauthorizedError('Verified customer authentication required.');
    }

    if (method === 'GET') {
      const orders = await repos.orders.listByCustomer(ctx.identity.customerId);
      sendSuccess(res, 200, { orders: orders.map(customerOrder) }, requestId);
      return true;
    }

    assertSameOriginCsrf(req, config);
    const body = parseBody(createOrderSchema, await readJsonBody(req, 16384));

    if (body.paymentMethod === 'RAZORPAY') {
      throw new ValidationError(
        'Online Razorpay payments are currently on hold. Please choose Cash on Delivery or Pay at Store.'
      );
    }
    if (
      (body.fulfilmentMethod === 'LOCAL_DELIVERY' || body.fulfilmentMethod === 'SPECIAL_DELIVERY') &&
      body.paymentMethod !== 'COD'
    ) {
      throw new ValidationError('Home delivery orders must use Cash on Delivery (COD).');
    }
    if (body.fulfilmentMethod === 'STORE_PICKUP' && body.paymentMethod !== 'PAY_AT_STORE') {
      throw new ValidationError('Studio pickup orders must use Pay at Store.');
    }

    let deliveryChargePaise = 0;
    let assignedStoreId = body.assignedStoreId;

    let serializedAddress: string | undefined = undefined;
    if (body.fulfilmentMethod === 'LOCAL_DELIVERY') {
      if (!body.deliveryAddressDetails) {
        throw new ValidationError(
          'Structured delivery address details (recipient name, 10-digit phone, house/flat, street/locality, city, state, 6-digit PIN) are required for local delivery.'
        );
      }
      const d = body.deliveryAddressDetails;
      serializedAddress = [
        d.recipientName,
        d.deliveryPhone,
        d.houseFlat,
        d.streetLocality,
        d.landmark,
        d.city,
        d.state,
        d.pincode,
      ]
        .filter(Boolean)
        .join(', ');
    }
    if (body.fulfilmentMethod === 'LOCAL_DELIVERY') {
      if (typeof body.latitude !== 'number' || typeof body.longitude !== 'number') {
        throw new ValidationError('Coordinates are required for local delivery.');
      }
      const cart = await repos.cart.getCart(ctx.identity.customerId);
      const elig = await repos.delivery.checkEligibility(body.latitude, body.longitude, cart.subtotalPaise);
      if (!elig.eligibleForLocalDelivery || !elig.assignedStoreId) {
        throw new ValidationError(elig.reason);
      }
      assignedStoreId = elig.assignedStoreId;
      deliveryChargePaise = elig.deliveryChargePaise;
    } else if (body.fulfilmentMethod === 'SPECIAL_DELIVERY') {
      if (!body.specialDeliveryRequestId) {
        throw new ValidationError('Approved special delivery request ID is required.');
      }
      const sdrs = await repos.delivery.listSpecialRequests(ctx.identity.customerId);
      const sdr = sdrs.find((r) => r.id === body.specialDeliveryRequestId);
      if (!sdr || sdr.status !== 'APPROVED') {
        throw new ValidationError('Special delivery request is not approved.');
      }
      serializedAddress = sdr.deliveryAddress?.trim() || undefined;
      if (!serializedAddress) {
        throw new ValidationError('Approved special delivery request is missing a delivery address.');
      }
      assignedStoreId = sdr.assignedStoreId ?? sdr.preferredStoreId;
      deliveryChargePaise = sdr.customDeliveryChargePaise ?? 0;
    }

    const order = await repos.orders.createFromCart(ctx.identity.customerId, {
      fulfilmentMethod: body.fulfilmentMethod,
      assignedStoreId,
      deliveryAddress: serializedAddress,
      deliveryChargePaise,
      specialDeliveryRequestId: body.fulfilmentMethod === 'SPECIAL_DELIVERY' ? body.specialDeliveryRequestId : undefined,
      paymentMethod: body.paymentMethod,
      idempotencyKey: body.idempotencyKey,
    });

    sendSuccess(res, 201, { order: customerOrder(order), providerPayload: null }, requestId);
    return true;
  }

  // Customer: Verify Razorpay payment
  const verifyMatch = path.match(/^\/api\/v1\/customers\/me\/orders\/([^/]+)\/razorpay\/verify$/);
  if (verifyMatch) {
    assertMethod(method, ['POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') {
      throw new UnauthorizedError('Verified customer authentication required.');
    }
    assertSameOriginCsrf(req, config);
    const order = await repos.orders.findById(verifyMatch[1]);
    if (!order || order.customerId !== ctx.identity.customerId) {
      throw new NotFoundError('Order not found.');
    }
    const body = parseBody(verifyRazorpayPaymentSchema, await readJsonBody(req, 8192));
    if (order.paymentMethod !== 'RAZORPAY' || !order.providerOrderId || order.providerOrderId !== body.providerOrderId) {
      throw new ValidationError('Provider order ID mismatch.');
    }
    const valid = paymentProvider.verifySignature(body);
    if (!valid) {
      throw new ValidationError('Invalid payment signature.');
    }
    const updated = await repos.orders.markPaid(order.id, body.providerPaymentId, ctx.identity.customerId);
    sendSuccess(res, 200, { order: customerOrder(updated) }, requestId);
    return true;
  }

  // Customer: Cancel order
  const cancelMatch = path.match(/^\/api\/v1\/customers\/me\/orders\/([^/]+)\/cancel$/);
  if (cancelMatch) {
    assertMethod(method, ['POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') {
      throw new UnauthorizedError('Verified customer authentication required.');
    }
    assertSameOriginCsrf(req, config);
    const order = await repos.orders.findById(cancelMatch[1]);
    if (!order || order.customerId !== ctx.identity.customerId) {
      throw new NotFoundError('Order not found.');
    }
    const updated = await repos.orders.cancelOrder(order.id, ctx.identity.customerId, 'Customer requested cancellation');
    sendSuccess(res, 200, { order: customerOrder(updated) }, requestId);
    return true;
  }

  // Staff: List orders
  if (path === '/api/v1/staff/orders') {
    assertMethod(method, ['GET']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff authentication required.');
    }
    const staffRec = await repos.staff.findById(ctx.identity.staffId);
    if (!staffRec || !staffRec.isActive) throw new UnauthorizedError('Staff account inactive.');
    const staff = repos.staff.toPublicProfile(staffRec);
    assertStaffPermission(staff, 'contact_lenses:manage');
    const requested = url.searchParams.get('storeId');
    const storeFilter = orderStoreFilter(staff, requested);
    const orders = await repos.orders.listForStaff(storeFilter);
    sendSuccess(res, 200, { orders }, requestId);
    return true;
  }

  // Staff: Update order status
  const staffStatusMatch = path.match(/^\/api\/v1\/staff\/orders\/([^/]+)\/status$/);
  if (staffStatusMatch) {
    assertMethod(method, ['PATCH']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff authentication required.');
    }
    const staffRec = await repos.staff.findById(ctx.identity.staffId);
    if (!staffRec || !staffRec.isActive) throw new UnauthorizedError('Staff account inactive.');
    const staff = repos.staff.toPublicProfile(staffRec);
    assertStaffPermission(staff, 'contact_lenses:manage');
    assertSameOriginCsrf(req, config);

    const order = await repos.orders.findById(staffStatusMatch[1]);
    if (!order) throw new NotFoundError('Order not found.');
    if (!checkoutStores(staff).includes(order.assignedStoreId)) {
      throw new ForbiddenError('Store isolation: cannot manage another store order.');
    }

    const body = parseBody(updateOrderStatusSchema, await readJsonBody(req, 8192));
    if (!body.orderStatus && !body.paymentStatus) throw new ValidationError('Select an order or payment status.');
    const pickup = order.fulfilmentMethod === 'STORE_PICKUP';
    const next: Record<string,string> = {
      PENDING_REVIEW: 'CONFIRMED', CONFIRMED: 'PREPARING',
      PREPARING: pickup ? 'READY_FOR_PICKUP' : 'OUT_FOR_DELIVERY',
      READY_FOR_PICKUP: 'COLLECTED', OUT_FOR_DELIVERY: 'DELIVERED',
    };
    if (
      order.orderStatus === 'CANCELLED' ||
      order.orderStatus === 'DELIVERED' ||
      order.orderStatus === 'COLLECTED' ||
      (body.orderStatus && body.orderStatus !== 'CANCELLED' && next[order.orderStatus] !== body.orderStatus)
    ) {
      throw new ValidationError('Invalid order transition.');
    }
    const updated =
      body.orderStatus === 'CANCELLED'
        ? await repos.orders.cancelOrder(order.id, staff.staffId, body.note)
        : await repos.orders.updateStatus(order.id, staff.staffId, body);
    sendSuccess(res, 200, { order: updated }, requestId);
    return true;
  }

  return false;
}
