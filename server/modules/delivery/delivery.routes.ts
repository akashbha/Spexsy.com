import { checkoutStores } from '../../authorization/storeAccess.js';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { assertStaffPermission } from '../../authorization/authorize.js';
import type { ServerConfig } from '../../config/env.js';
import { assertSameOriginCsrf, readJsonBody, sendSuccess } from '../../core/http.js';
import { ForbiddenError, MethodNotAllowedError, UnauthorizedError, ValidationError } from '../../errors/AppError.js';
import { resolveAuthContext, resolveStaffAuthContext } from '../../middleware/auth.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';
import {
  checkDeliveryEligibilitySchema,
  createSpecialDeliveryRequestSchema,
  updateSpecialDeliveryStatusSchema,
  updateStoreDeliveryConfigSchema,
} from './delivery.schemas.js';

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
    throw new ValidationError('Invalid delivery payload.', fields);
  }
  return result.data;
}

export async function handleDeliveryRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  method: string,
  repos: RepositoryRegistry,
  config: ServerConfig,
  requestId = 'req'
): Promise<boolean> {
  const path = url.pathname;

  if (path === '/api/v1/delivery/stores') {
    assertMethod(method, ['GET']);
    const stores = await repos.delivery.listStoreConfigs();
    sendSuccess(res, 200, { stores }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/delivery/eligibility') {
    assertMethod(method, ['POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') {
      throw new UnauthorizedError('Verified customer authentication required.');
    }
    assertSameOriginCsrf(req, config);
    const body = parseBody(checkDeliveryEligibilitySchema, await readJsonBody(req, 8192));
    const cart = await repos.cart.getCart(ctx.identity.customerId);
    const eligibility = await repos.delivery.checkEligibility(
      body.latitude,
      body.longitude,
      body.subtotalPaise ?? cart.subtotalPaise
    );
    sendSuccess(res, 200, { eligibility }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/delivery/special-requests') {
    assertMethod(method, ['GET', 'POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') {
      throw new UnauthorizedError('Verified customer authentication required.');
    }
    if (method === 'GET') {
      const requests = await repos.delivery.listSpecialRequests(ctx.identity.customerId);
      sendSuccess(res, 200, { requests }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const body = parseBody(createSpecialDeliveryRequestSchema, await readJsonBody(req, 16384));
    const customer = await repos.customers.findById(ctx.identity.customerId);
    const cart = await repos.cart.getCart(ctx.identity.customerId);
    const request = await repos.delivery.createSpecialRequest({
      customerId: ctx.identity.customerId,
      customerName: customer?.fullName ?? 'SPEXSY Customer',
      customerMobile: customer?.normalizedMobile ?? '',
      deliveryAddress: body.deliveryAddress,
      latitude: body.latitude,
      longitude: body.longitude,
      preferredStoreId: body.preferredStoreId,
      itemsSnapshot: cart.items.map((i) => ({
        sku: i.sku,
        productName: i.productName,
        quantity: i.quantity,
        unitPricePaise: i.unitPricePaise,
      })),
      notes: body.notes,
    });
    sendSuccess(res, 201, { request }, requestId);
    return true;
  }

  if (path === '/api/v1/staff/delivery/config') {
    assertMethod(method, ['GET']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff authentication required.');
    }
    const staff = await repos.staff.findById(ctx.identity.staffId);
    if (!staff || !staff.isActive) throw new UnauthorizedError('Staff account inactive.');
    assertStaffPermission(repos.staff.toPublicProfile(staff), 'stores:read');
    const stores = await repos.delivery.listStoreConfigs();
    sendSuccess(res, 200, { stores }, requestId);
    return true;
  }

  const cfgMatch = path.match(/^\/api\/v1\/staff\/delivery\/config\/(kengeri|mallathalli)$/);
  if (cfgMatch) {
    assertMethod(method, ['PATCH']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff authentication required.');
    }
    const staff = await repos.staff.findById(ctx.identity.staffId);
    if (!staff || !staff.isActive) throw new UnauthorizedError('Staff account inactive.');
    assertStaffPermission(repos.staff.toPublicProfile(staff), 'system:configure');
    assertSameOriginCsrf(req, config);
    if (!checkoutStores(repos.staff.toPublicProfile(staff)).some(id => id === cfgMatch[1])) {
      throw new ForbiddenError('Store assignment required.');
    }
    const body = parseBody(updateStoreDeliveryConfigSchema, await readJsonBody(req, 8192));
    const store = await repos.delivery.updateStoreConfig(
      cfgMatch[1] as 'kengeri' | 'mallathalli',
      body
    );
    sendSuccess(res, 200, { store }, requestId);
    return true;
  }

  if (path === '/api/v1/staff/delivery/special-requests') {
    assertMethod(method, ['GET']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff authentication required.');
    }
    const staff = await repos.staff.findById(ctx.identity.staffId);
    if (!staff || !staff.isActive) throw new UnauthorizedError('Staff account inactive.');
    assertStaffPermission(repos.staff.toPublicProfile(staff), 'contact_lenses:manage');
    const stores = checkoutStores(repos.staff.toPublicProfile(staff));
    const requests = (await repos.delivery.listSpecialRequests())
      .filter(r => stores.includes(r.assignedStoreId ?? r.preferredStoreId));
    sendSuccess(res, 200, { requests }, requestId);
    return true;
  }

  const sdrMatch = path.match(/^\/api\/v1\/staff\/delivery\/special-requests\/([^/]+)$/);
  if (sdrMatch) {
    assertMethod(method, ['PATCH']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff authentication required.');
    }
    const staff = await repos.staff.findById(ctx.identity.staffId);
    if (!staff || !staff.isActive) throw new UnauthorizedError('Staff account inactive.');
    assertStaffPermission(repos.staff.toPublicProfile(staff), 'contact_lenses:manage');
    assertSameOriginCsrf(req, config);
    const body = parseBody(updateSpecialDeliveryStatusSchema, await readJsonBody(req, 8192));
    const stores = checkoutStores(repos.staff.toPublicProfile(staff));
    const existing = (await repos.delivery.listSpecialRequests()).find(r => r.id === sdrMatch[1]);
    if (!existing || !stores.includes(existing.assignedStoreId ?? existing.preferredStoreId) ||
        (body.assignedStoreId && !stores.includes(body.assignedStoreId))) {
      throw new ForbiddenError('Store assignment required.');
    }
    const request = await repos.delivery.updateSpecialRequest(sdrMatch[1], body);
    sendSuccess(res, 200, { request }, requestId);
    return true;
  }

  return false;
}
