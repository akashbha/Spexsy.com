import type { IncomingMessage, ServerResponse } from 'node:http';
import type { CustomerDashboardSummary } from '../../../shared/contracts/customer.js';
import type { ServerConfig } from '../../config/env.js';
import {
  assertSameOriginCsrf,
  readJsonBody,
  sendSuccess,
} from '../../core/http.js';
import {
  AppError,
  ForbiddenError,
  MethodNotAllowedError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../errors/AppError.js';
import { normalizeIndianMobile } from '../auth/auth.schemas.js';
import type { RequestAuthContext } from '../../middleware/auth.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';
import {
  addWishlistItemSchema,
  createAddressSchema,
  createDeletionRequestSchema,
  preferredStoreSchema,
  updateAddressSchema,
  updateCustomerProfileSchema,
  updatePreferencesSchema,
} from './customer.schemas.js';

function assertMethod(method: string, allowed: string[]) {
  if (!allowed.includes(method)) {
    throw new MethodNotAllowedError(allowed);
  }
}

function parseBody<T>(
  schema: {
    safeParse: (data: unknown) => {
      success: boolean;
      data?: T;
      error?: { flatten: () => { fieldErrors: Record<string, string[] | undefined> } };
    };
  },
  raw: unknown
): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success || !parsed.data) {
    const rawFields = parsed.error?.flatten().fieldErrors ?? {};
    const fields: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(rawFields)) {
      if (v && v.length > 0) fields[k] = v;
    }
    throw new ValidationError('Please check the submitted details.', fields);
  }
  return parsed.data;
}

function requireCustomerId(authCtx: RequestAuthContext): string {
  if (authCtx.identity.kind !== 'customer') {
    if (authCtx.identity.kind === 'staff' || authCtx.identity.kind === 'admin') {
      throw new ForbiddenError('Staff sessions cannot access private customer routes.');
    }
    throw new UnauthorizedError('Customer authentication is required.');
  }
  return authCtx.identity.customerId;
}

export async function handleCustomerRoutes(params: {
  req: IncomingMessage;
  res: ServerResponse;
  pathname: string;
  method: string;
  config: ServerConfig;
  repos: RepositoryRegistry;
  authCtx: RequestAuthContext;
  requestId: string;
}): Promise<boolean> {
  const { req, res, pathname, method, config, repos, authCtx, requestId } = params;

  if (!pathname.startsWith('/api/v1/customers/me')) {
    return false;
  }

  const customerId = requireCustomerId(authCtx);

  // Profile: GET / PATCH /api/v1/customers/me
  if (pathname === '/api/v1/customers/me') {
    assertMethod(method, ['GET', 'PATCH']);
    if (method === 'GET') {
      const record = await repos.customers.findById(customerId);
      if (!record) throw new UnauthorizedError('Customer session is no longer valid.');
      sendSuccess(res, 200, { customer: repos.customers.toPublicProfile(record) }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(updateCustomerProfileSchema, raw);
    const patch: {
      fullName?: string;
      birthMonth?: string;
      preferredStoreId?: string;
      normalizedMobile?: string;
    } = {
      ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
      ...(input.birthMonth !== undefined ? { birthMonth: input.birthMonth } : {}),
      ...(input.preferredStoreId !== undefined ? { preferredStoreId: input.preferredStoreId } : {}),
    };
    if (input.mobileNumber !== undefined) {
      const normalized = normalizeIndianMobile(input.mobileNumber);
      const existing = await repos.customers.findByMobile(normalized);
      if (existing && existing.customerId !== customerId) {
        throw new ValidationError('An account with this mobile number already exists.', {
          mobileNumber: ['An account with this mobile number already exists.'],
        });
      }
      patch.normalizedMobile = normalized;
    }
    const updated = await repos.customers.updateProfile(customerId, patch);
    if (!updated) throw new NotFoundError('Customer profile not found.');
    sendSuccess(res, 200, { customer: repos.customers.toPublicProfile(updated) }, requestId);
    return true;
  }

  // Preferred Store: GET / PUT /api/v1/customers/me/preferred-store
  if (pathname === '/api/v1/customers/me/preferred-store') {
    assertMethod(method, ['GET', 'PUT']);
    if (method === 'GET') {
      const record = await repos.customers.findById(customerId);
      if (!record) throw new NotFoundError('Customer profile not found.');
      sendSuccess(res, 200, { preferredStoreId: record.preferredStoreId }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(preferredStoreSchema, raw);
    const updated = await repos.customers.updateProfile(customerId, {
      preferredStoreId: input.preferredStoreId,
    });
    if (!updated) throw new NotFoundError('Customer profile not found.');
    sendSuccess(
      res,
      200,
      {
        preferredStoreId: updated.preferredStoreId,
        customer: repos.customers.toPublicProfile(updated),
      },
      requestId
    );
    return true;
  }

  // Addresses: GET / POST /api/v1/customers/me/addresses
  if (pathname === '/api/v1/customers/me/addresses') {
    assertMethod(method, ['GET', 'POST']);
    if (method === 'GET') {
      const addresses = await repos.customerAccount.listAddresses(customerId);
      sendSuccess(res, 200, { addresses }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(createAddressSchema, raw);
    const address = await repos.customerAccount.createAddress(customerId, input);
    sendSuccess(res, 201, { address }, requestId);
    return true;
  }

  const addrDefaultMatch = pathname.match(/^\/api\/v1\/customers\/me\/addresses\/([^/]+)\/default$/);
  if (addrDefaultMatch) {
    assertMethod(method, ['PATCH']);
    assertSameOriginCsrf(req, config);
    const addressId = decodeURIComponent(addrDefaultMatch[1]);
    const address = await repos.customerAccount.setDefaultAddress(customerId, addressId);
    if (!address) throw new NotFoundError('Address not found.');
    sendSuccess(res, 200, { address }, requestId);
    return true;
  }

  const addrByIdMatch = pathname.match(/^\/api\/v1\/customers\/me\/addresses\/([^/]+)$/);
  if (addrByIdMatch) {
    assertMethod(method, ['PATCH', 'DELETE']);
    assertSameOriginCsrf(req, config);
    const addressId = decodeURIComponent(addrByIdMatch[1]);
    if (method === 'PATCH') {
      const raw = await readJsonBody(req, config.bodyLimitBytes);
      const input = parseBody(updateAddressSchema, raw);
      const address = await repos.customerAccount.updateAddress(customerId, addressId, input);
      if (!address) throw new NotFoundError('Address not found.');
      sendSuccess(res, 200, { address }, requestId);
      return true;
    }
    const deleted = await repos.customerAccount.deleteAddress(customerId, addressId);
    if (!deleted) throw new NotFoundError('Address not found.');
    sendSuccess(res, 200, { deleted: true, addressId }, requestId);
    return true;
  }

  // Wishlist: GET / POST /api/v1/customers/me/wishlist
  if (pathname === '/api/v1/customers/me/wishlist') {
    assertMethod(method, ['GET', 'POST']);
    if (method === 'GET') {
      const items = await repos.customerAccount.listWishlist(customerId);
      sendSuccess(
        res,
        200,
        { items, productIds: items.map((i) => i.productId) },
        requestId
      );
      return true;
    }
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(addWishlistItemSchema, raw);
    const product = await repos.products.findProductBySlug(input.productId);
    if (!product) {
      throw new NotFoundError('Product not found in catalog.');
    }
    const items = await repos.customerAccount.addWishlistItem(customerId, input.productId);
    sendSuccess(
      res,
      200,
      { items, productIds: items.map((i) => i.productId) },
      requestId
    );
    return true;
  }

  const wishlistItemMatch = pathname.match(/^\/api\/v1\/customers\/me\/wishlist\/([^/]+)$/);
  if (wishlistItemMatch) {
    assertMethod(method, ['DELETE']);
    assertSameOriginCsrf(req, config);
    const productId = decodeURIComponent(wishlistItemMatch[1]);
    const items = await repos.customerAccount.removeWishlistItem(customerId, productId);
    sendSuccess(
      res,
      200,
      { items, productIds: items.map((i) => i.productId) },
      requestId
    );
    return true;
  }

  // Preferences: GET / PATCH /api/v1/customers/me/preferences
  if (pathname === '/api/v1/customers/me/preferences') {
    assertMethod(method, ['GET', 'PATCH']);
    if (method === 'GET') {
      const preferences = await repos.customerAccount.getPreferences(customerId);
      sendSuccess(res, 200, { preferences }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(updatePreferencesSchema, raw);
    const preferences = await repos.customerAccount.updatePreferences(customerId, input);
    sendSuccess(res, 200, { preferences }, requestId);
    return true;
  }

  // Account Deletion Requests: GET / POST /api/v1/customers/me/deletion-requests
  if (pathname === '/api/v1/customers/me/deletion-requests') {
    assertMethod(method, ['GET', 'POST']);
    if (method === 'GET') {
      const deletionRequest = await repos.customerAccount.getLatestDeletionRequest(customerId);
      sendSuccess(res, 200, { deletionRequest }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(createDeletionRequestSchema, raw);
    const existing = await repos.customerAccount.getLatestDeletionRequest(customerId);
    if (existing && existing.status === 'requested') {
      throw new AppError(
        409,
        'VALIDATION_ERROR',
        `An account deletion request (${existing.referenceCode}) is already pending.`
      );
    }
    const deletionRequest = await repos.customerAccount.createDeletionRequest(
      customerId,
      input.reason
    );
    sendSuccess(res, 201, { deletionRequest }, requestId);
    return true;
  }

  // Consolidated Customer Dashboard Summary: GET /api/v1/customers/me/dashboard
  if (pathname === '/api/v1/customers/me/dashboard') {
    assertMethod(method, ['GET']);
    const record = await repos.customers.findById(customerId);
    if (!record) throw new UnauthorizedError('Customer session is no longer valid.');

    const [addresses, wishlist, preferences, deletionRequest] = await Promise.all([
      repos.customerAccount.listAddresses(customerId),
      repos.customerAccount.listWishlist(customerId),
      repos.customerAccount.getPreferences(customerId),
      repos.customerAccount.getLatestDeletionRequest(customerId),
    ]);

    async function count(label: string, records: Promise<unknown[]>): Promise<CustomerDashboardSummary['modules']['appointments']> {
      try {
        const total = (await records).length;
        return { status: total ? 'available' : 'no_records', count: total, message: label + ': ' + total };
      } catch {
        return { status: 'feature_unavailable', count: 0, message: label + ' temporarily unavailable.' };
      }
    }
    const [appointments, frameRequests, contactLensRequests, prescriptions, repairs, welcomeVoucher,
      coinWallet, referrals, reminders] = await Promise.all([
      count('Appointments', repos.appointments.listCustomerAppointments(customerId)),
      count('Frame requests', repos.frameRequests.listByCustomerId(customerId)),
      count('Contact lens orders', repos.orders.listByCustomer(customerId)),
      count('Prescriptions', repos.care.listPrescriptions(customerId)),
      count('Repairs', repos.care.listRepairs(customerId)),
      count('Welcome vouchers', repos.vouchers.listByCustomerId(customerId)),
      count('Coin transactions', repos.loyalty.getWallet(customerId).then(wallet => wallet.transactions)),
      count('Referrals', repos.loyalty.getReferrals(customerId).then(summary => summary.referrals)),
      count('Reminders', repos.care.listReminders(customerId)),
    ]);

    const summary: CustomerDashboardSummary = {
      profile: repos.customers.toPublicProfile(record),
      preferredStoreId: record.preferredStoreId,
      wishlist: {
        count: wishlist.length,
        productIds: wishlist.map((w) => w.productId),
      },
      addressesCount: addresses.length,
      preferences,
      deletionRequest,
      modules: {
        appointments, frameRequests, contactLensRequests, prescriptions, repairs,
        welcomeVoucher, coinWallet, referrals, reminders,
      },
    };

    sendSuccess(res, 200, summary, requestId);
    return true;
  }

  return false;
}
