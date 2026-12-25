import type { IncomingMessage, ServerResponse } from 'node:http';
import type { FrameRequestStatus } from '../../../shared/contracts/frameRequests.js';
import { assertStaffPermission } from '../../authorization/authorize.js';
import { assertStaffStoreAccess, resolvePermittedStores } from '../../authorization/storeAccess.js';
import type { ServerConfig } from '../../config/env.js';
import { assertSameOriginCsrf, readJsonBody, sendSuccess } from '../../core/http.js';
import {
  ForbiddenError,
  MethodNotAllowedError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../errors/AppError.js';
import { resolveStaffAuthContext, type RequestAuthContext } from '../../middleware/auth.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';
import {
  addInternalNoteSchema,
  assignFrameRequestSchema,
  createFrameRequestSchema,
  updateFrameRequestStatusSchema,
} from './frameRequest.schemas.js';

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
      throw new ForbiddenError('Staff sessions cannot use customer frame request routes.');
    }
    throw new UnauthorizedError('Customer authentication is required.');
  }
  return authCtx.identity.customerId;
}

async function getStaffProfileOrNull(
  req: IncomingMessage,
  config: ServerConfig,
  repos: RepositoryRegistry
) {
  const ctx = await resolveStaffAuthContext(req, config, repos);
  if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') return null;
  const rec = await repos.staff.findById(ctx.identity.staffId);
  if (!rec || !rec.isActive) return null;
  return repos.staff.toPublicProfile(rec);
}

export async function handleFrameRequestRoutes(params: {
  req: IncomingMessage;
  res: ServerResponse;
  pathname: string;
  url: URL;
  method: string;
  config: ServerConfig;
  repos: RepositoryRegistry;
  authCtx: RequestAuthContext;
  requestId: string;
}): Promise<boolean> {
  const { req, res, pathname, url, method, config, repos, authCtx, requestId } = params;

  // Customer Frame Request Endpoints
  if (pathname.startsWith('/api/v1/customers/me/frame-requests')) {
    const customerId = requireCustomerId(authCtx);

    if (pathname === '/api/v1/customers/me/frame-requests') {
      assertMethod(method, ['GET', 'POST']);
      if (method === 'GET') {
        const requests = await repos.frameRequests.listByCustomerId(customerId);
        sendSuccess(res, 200, { requests }, requestId);
        return true;
      }

      assertSameOriginCsrf(req, config);
      const raw = await readJsonBody(req, config.bodyLimitBytes);
      const input = parseBody(createFrameRequestSchema, raw);

      const product = await repos.catalogManagement.findSpectacleById(input.productId);
      if (!product || product.isArchived || !product.isActive) {
        throw new NotFoundError('Selected spectacle design is not available.');
      }
      const variant =
        input.variantId === 'default'
          ? product.variants[0]
          : product.variants.find((v) => v.id === input.variantId);
      if (!variant) {
        throw new NotFoundError('Selected color variant was not found.');
      }

      const { request, alreadyExisted } = await repos.frameRequests.create({
        customerId,
        productId: product.id,
        variantId: variant.id,
        productNameSnapshot: product.name,
        colorNameSnapshot: variant.name,
        productImageSnapshot: variant.image,
        storeId: input.storeId,
        customerNotes: input.customerNotes,
        idempotencyKey: input.idempotencyKey,
      });

      sendSuccess(res, alreadyExisted ? 200 : 201, { request, alreadyExisted }, requestId);
      return true;
    }

    const cancelMatch = pathname.match(
      /^\/api\/v1\/customers\/me\/frame-requests\/([^/]+)\/cancel$/
    );
    if (cancelMatch) {
      assertMethod(method, ['PATCH']);
      assertSameOriginCsrf(req, config);
      const request = await repos.frameRequests.cancelByCustomer(
        customerId,
        decodeURIComponent(cancelMatch[1])
      );
      if (!request) throw new NotFoundError('Frame request not found.');
      sendSuccess(res, 200, { request }, requestId);
      return true;
    }

    const historyMatch = pathname.match(
      /^\/api\/v1\/customers\/me\/frame-requests\/([^/]+)\/history$/
    );
    if (historyMatch) {
      assertMethod(method, ['GET']);
      const request = await repos.frameRequests.findByIdForCustomer(
        customerId,
        decodeURIComponent(historyMatch[1])
      );
      if (!request) throw new NotFoundError('Frame request not found.');
      sendSuccess(res, 200, { history: request.history }, requestId);
      return true;
    }

    const byIdMatch = pathname.match(/^\/api\/v1\/customers\/me\/frame-requests\/([^/]+)$/);
    if (byIdMatch) {
      assertMethod(method, ['GET']);
      const request = await repos.frameRequests.findByIdForCustomer(
        customerId,
        decodeURIComponent(byIdMatch[1])
      );
      if (!request) throw new NotFoundError('Frame request not found.');
      sendSuccess(res, 200, { request }, requestId);
      return true;
    }

    return false;
  }

  // Staff Frame Request Endpoints
  if (pathname.startsWith('/api/v1/staff/frame-requests')) {
    const staff = await getStaffProfileOrNull(req, config, repos);

    // Static summary route MUST come before dynamic :id routes
    if (pathname === '/api/v1/staff/frame-requests/summary') {
      assertMethod(method, ['GET']);
      const verifiedStaff = assertStaffPermission(staff, 'frame_requests:manage');
      const permitted = resolvePermittedStores(verifiedStaff);
      const summary = await repos.frameRequests.getSummary(permitted);
      sendSuccess(res, 200, { summary }, requestId);
      return true;
    }

    if (pathname === '/api/v1/staff/frame-requests') {
      assertMethod(method, ['GET']);
      const verifiedStaff = assertStaffPermission(staff, 'frame_requests:manage');
      const permitted = resolvePermittedStores(verifiedStaff);
      const storeFilter = url.searchParams.get('storeId');
      if (storeFilter) assertStaffStoreAccess(verifiedStaff, storeFilter);
      const statusFilter = (url.searchParams.get('status') || undefined) as
        | FrameRequestStatus
        | undefined;
      const q = url.searchParams.get('q') || undefined;

      const requests = await repos.frameRequests.listForStaff({
        storeIds: storeFilter ? [storeFilter] : permitted,
        status: statusFilter,
        q,
      });
      sendSuccess(res, 200, { requests }, requestId);
      return true;
    }

    const statusMatch = pathname.match(
      /^\/api\/v1\/staff\/frame-requests\/([^/]+)\/status$/
    );
    if (statusMatch) {
      assertMethod(method, ['PATCH']);
      const verifiedStaff = assertStaffPermission(staff, 'frame_requests:manage');
      assertSameOriginCsrf(req, config);
      const existing = await repos.frameRequests.findByIdForStaff(
        decodeURIComponent(statusMatch[1])
      );
      if (!existing) throw new NotFoundError('Frame request not found.');
      assertStaffStoreAccess(verifiedStaff, existing.storeId);

      const raw = await readJsonBody(req, config.bodyLimitBytes);
      const input = parseBody(updateFrameRequestStatusSchema, raw);
      const updated = await repos.frameRequests.updateStatusByStaff({
        id: existing.id,
        newStatus: input.status,
        staffId: verifiedStaff.staffId,
        customerMessage: input.customerMessage,
      });
      await repos.staff.appendAuditEvent({
        actorStaffId: verifiedStaff.staffId,
        actorEmail: verifiedStaff.email,
        action: 'frame_request.status.update',
        targetEntity: 'frame_request',
        targetId: existing.id,
        storeId: existing.storeId,
        requestId,
        outcome: 'success',
      });
      sendSuccess(res, 200, { request: updated }, requestId);
      return true;
    }

    const assignMatch = pathname.match(
      /^\/api\/v1\/staff\/frame-requests\/([^/]+)\/assign$/
    );
    if (assignMatch) {
      assertMethod(method, ['PATCH']);
      const verifiedStaff = assertStaffPermission(staff, 'frame_requests:manage');
      assertSameOriginCsrf(req, config);
      const existing = await repos.frameRequests.findByIdForStaff(
        decodeURIComponent(assignMatch[1])
      );
      if (!existing) throw new NotFoundError('Frame request not found.');
      assertStaffStoreAccess(verifiedStaff, existing.storeId);

      const raw = await readJsonBody(req, config.bodyLimitBytes);
      const input = parseBody(assignFrameRequestSchema, raw);
      const targetStaff = await repos.staff.findById(input.assignedStaffId);
      if (!targetStaff || !targetStaff.isActive) {
        throw new ValidationError('Target staff member is inactive or does not exist.');
      }
      const targetProfile = repos.staff.toPublicProfile(targetStaff);
      assertStaffStoreAccess(targetProfile, existing.storeId);

      const updated = await repos.frameRequests.assignStaff(existing.id, targetStaff.id);
      sendSuccess(res, 200, { request: updated }, requestId);
      return true;
    }

    const notesMatch = pathname.match(/^\/api\/v1\/staff\/frame-requests\/([^/]+)\/notes$/);
    if (notesMatch) {
      assertMethod(method, ['POST']);
      const verifiedStaff = assertStaffPermission(staff, 'frame_requests:manage');
      assertSameOriginCsrf(req, config);
      const existing = await repos.frameRequests.findByIdForStaff(
        decodeURIComponent(notesMatch[1])
      );
      if (!existing) throw new NotFoundError('Frame request not found.');
      assertStaffStoreAccess(verifiedStaff, existing.storeId);

      const raw = await readJsonBody(req, config.bodyLimitBytes);
      const input = parseBody(addInternalNoteSchema, raw);
      const updated = await repos.frameRequests.addInternalNote(
        existing.id,
        verifiedStaff.staffId,
        input.note
      );
      sendSuccess(res, 201, { request: updated }, requestId);
      return true;
    }

    const historyMatch = pathname.match(
      /^\/api\/v1\/staff\/frame-requests\/([^/]+)\/history$/
    );
    if (historyMatch) {
      assertMethod(method, ['GET']);
      const verifiedStaff = assertStaffPermission(staff, 'frame_requests:manage');
      const existing = await repos.frameRequests.findByIdForStaff(
        decodeURIComponent(historyMatch[1])
      );
      if (!existing) throw new NotFoundError('Frame request not found.');
      assertStaffStoreAccess(verifiedStaff, existing.storeId);
      sendSuccess(res, 200, { history: existing.history }, requestId);
      return true;
    }

    const byIdMatch = pathname.match(/^\/api\/v1\/staff\/frame-requests\/([^/]+)$/);
    if (byIdMatch) {
      assertMethod(method, ['GET']);
      const verifiedStaff = assertStaffPermission(staff, 'frame_requests:manage');
      const existing = await repos.frameRequests.findByIdForStaff(
        decodeURIComponent(byIdMatch[1])
      );
      if (!existing) throw new NotFoundError('Frame request not found.');
      assertStaffStoreAccess(verifiedStaff, existing.storeId);
      sendSuccess(res, 200, { request: existing }, requestId);
      return true;
    }

    return false;
  }

  return false;
}
