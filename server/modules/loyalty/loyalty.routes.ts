import type { IncomingMessage, ServerResponse } from 'node:http';
import { assertStaffPermission } from '../../authorization/authorize.js';
import { checkoutStores } from '../../authorization/storeAccess.js';
import type { ServerConfig } from '../../config/env.js';
import { assertSameOriginCsrf, readJsonBody, sendSuccess } from '../../core/http.js';
import { ForbiddenError, MethodNotAllowedError, NotFoundError, UnauthorizedError, ValidationError } from '../../errors/AppError.js';
import { resolveAuthContext, resolveStaffAuthContext } from '../../middleware/auth.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';

export async function handleLoyaltyRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  method: string,
  repos: RepositoryRegistry,
  config: ServerConfig,
  requestId = 'req'
): Promise<boolean> {
  const path = url.pathname;

  if (path === '/api/v1/customers/me/loyalty/wallet') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    const wallet = await repos.loyalty.getWallet(ctx.identity.customerId);
    sendSuccess(res, 200, { wallet }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/loyalty/check-in') {
    if (method !== 'POST') throw new MethodNotAllowedError(['POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    assertSameOriginCsrf(req, config);
    const wallet = await repos.loyalty.checkIn(ctx.identity.customerId);
    sendSuccess(res, 200, { wallet }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/loyalty/redemptions') {
    if (method !== 'GET' && method !== 'POST') throw new MethodNotAllowedError(['GET', 'POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    if (method === 'GET') {
      const items = await repos.loyalty.listRedemptions(ctx.identity.customerId);
      sendSuccess(res, 200, { redemptions: items }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, 4096)) as {
      coins?: number;
      storeId?: 'kengeri' | 'mallathalli';
    };
    const result = await repos.loyalty.createRedemption(
      ctx.identity.customerId,
      Number(body.coins),
      body.storeId === 'mallathalli' ? 'mallathalli' : 'kengeri'
    );
    sendSuccess(res, 201, result, requestId);
    return true;
  }

  const cancelRedeemMatch = path.match(/^\/api\/v1\/customers\/me\/loyalty\/redemptions\/([^/]+)\/cancel$/);
  if (cancelRedeemMatch) {
    if (method !== 'POST') throw new MethodNotAllowedError(['POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    assertSameOriginCsrf(req, config);
    const result = await repos.loyalty.cancelRedemption(
      ctx.identity.customerId,
      cancelRedeemMatch[1]
    );
    sendSuccess(res, 200, result, requestId);
    return true;
  }

  if (path === '/api/v1/staff/loyalty/redemptions') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff auth required.');
    }
    const staffRec = await repos.staff.findById(ctx.identity.staffId);
    if (!staffRec || !staffRec.isActive) throw new UnauthorizedError('Staff inactive.');
    const publicStaff = repos.staff.toPublicProfile(staffRec);
    assertStaffPermission(publicStaff, 'coins:approve');
    const allRedemptions = await repos.loyalty.listRedemptions();
    const assigned = new Set(checkoutStores(publicStaff));
    const redemptions = allRedemptions.filter((r) =>
      assigned.has(String(r.storeId).replace(/^spexsy-/, '') as 'kengeri' | 'mallathalli')
    );
    sendSuccess(res, 200, { redemptions }, requestId);
    return true;
  }

  const staffRedeemMatch = path.match(/^\/api\/v1\/staff\/loyalty\/redemptions\/([^/]+)$/);
  if (staffRedeemMatch) {
    if (method !== 'PATCH') throw new MethodNotAllowedError(['PATCH']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff authentication required.');
    }
    const staffRec = await repos.staff.findById(ctx.identity.staffId);
    if (!staffRec || !staffRec.isActive) throw new UnauthorizedError('Staff inactive.');
    const publicStaff = repos.staff.toPublicProfile(staffRec);
    assertStaffPermission(publicStaff, 'coins:approve');
    assertSameOriginCsrf(req, config);
    const existing = (await repos.loyalty.listRedemptions()).find((r) => r.id === staffRedeemMatch[1]);
    if (!existing) {
      throw new NotFoundError('Redemption request not found.');
    }
    const assigned = new Set(checkoutStores(publicStaff));
    if (!assigned.has(String(existing.storeId).replace(/^spexsy-/, '') as 'kengeri' | 'mallathalli')) {
      throw new ForbiddenError(`Access denied for store: ${existing.storeId}`);
    }

    const body = (await readJsonBody(req, 4096)) as {
      status?: unknown;
      invoiceRef?: string;
    };
    if (body.status !== 'APPROVED' && body.status !== 'REJECTED') {
      throw new ValidationError('Invalid redemption status. Expected APPROVED or REJECTED.');
    }
    const redemption = await repos.loyalty.processRedemption(
      staffRedeemMatch[1],
      staffRec.id,
      body.status,
      body.invoiceRef
    );
    sendSuccess(res, 200, { redemption }, requestId);
    return true;
  }

  if (path === '/api/v1/staff/loyalty/adjust') {
    if (method !== 'POST') throw new MethodNotAllowedError(['POST']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff authentication required.');
    }
    const staffRec = await repos.staff.findById(ctx.identity.staffId);
    if (!staffRec || !staffRec.isActive) throw new UnauthorizedError('Staff inactive.');
    const publicStaff = repos.staff.toPublicProfile(staffRec);
    assertStaffPermission(publicStaff, 'coins:approve');
    assertSameOriginCsrf(req, config);

    const body = (await readJsonBody(req, 4096)) as {
      customerId?: unknown;
      delta?: unknown;
      reason?: unknown;
      storeId?: unknown;
      idempotencyKey?: unknown;
    };
    const customerId = typeof body.customerId === 'string' ? body.customerId.trim() : '';
    const delta = typeof body.delta === 'number' ? Math.trunc(body.delta) : 0;
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    const storeId = typeof body.storeId === 'string' ? body.storeId.trim() : '';
    const idempotencyKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key'].trim()
        : undefined;
    if (!customerId) throw new ValidationError('customerId is required.');
    if (!delta) throw new ValidationError('Non-zero integer delta is required.');
    if (!reason) throw new ValidationError('Mandatory audit reason is required.');
    if (!storeId) throw new ValidationError('storeId is required.');
    if (!idempotencyKey) throw new ValidationError('idempotencyKey is required.');

    const assigned = new Set(checkoutStores(publicStaff));
    if (!assigned.has(storeId.replace(/^spexsy-/, '') as 'kengeri' | 'mallathalli')) {
      throw new ForbiddenError(`Access denied for store: ${storeId}`);
    }

    const result = await repos.loyalty.adjustCoins(
      customerId,
      delta,
      reason,
      storeId,
      staffRec.id,
      idempotencyKey
    );
    sendSuccess(res, 200, result, requestId);
    return true;
  }

  if (path === '/api/v1/loyalty/config') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const rewardConfig = await repos.loyalty.getRewardConfig();
    sendSuccess(res, 200, { rewardConfig }, requestId);
    return true;
  }

  if (path === '/api/v1/staff/loyalty/config') {
    if (method !== 'PATCH') throw new MethodNotAllowedError(['PATCH']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff authentication required.');
    }
    const staffRec = await repos.staff.findById(ctx.identity.staffId);
    if (!staffRec || !staffRec.isActive) throw new UnauthorizedError('Staff inactive.');
    const publicStaff = repos.staff.toPublicProfile(staffRec);
    assertStaffPermission(publicStaff, 'coins:approve');
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, 4096)) as Record<string, unknown>;
    const rewardConfig = await repos.loyalty.updateRewardConfig(body, staffRec.id);
    sendSuccess(res, 200, { rewardConfig }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/referrals') {
    if (method === 'POST') return false;
    if (method !== 'GET') throw new MethodNotAllowedError(['GET', 'POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    const referral = await repos.loyalty.getReferrals(ctx.identity.customerId);
    sendSuccess(res, 200, { referral }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/birthday-benefit') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    const birthdayBenefit = await repos.loyalty.getBirthdayBenefit(ctx.identity.customerId);
    sendSuccess(res, 200, { birthdayBenefit }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/challenges') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    const challenges = await repos.loyalty.getChallenges(ctx.identity.customerId);
    sendSuccess(res, 200, { challenges }, requestId);
    return true;
  }

  return false;
}
