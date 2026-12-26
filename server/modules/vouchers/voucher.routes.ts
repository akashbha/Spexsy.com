import type { IncomingMessage, ServerResponse } from 'node:http';
import type {
  StaffVoucherValidationResult,
  VoucherEligibilityResult,
} from '../../../shared/contracts/vouchers.js';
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
  redeemVoucherSchema,
  updateVoucherConfigSchema,
  validateVoucherSchema,
} from './voucher.schemas.js';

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
      throw new ForbiddenError('Staff sessions cannot use customer voucher endpoints.');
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

function maskName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts
    .map((p) => (p.length <= 1 ? p : `${p[0]}${'*'.repeat(Math.min(4, p.length - 1))}`))
    .join(' ');
}

export async function handleVoucherRoutes(params: {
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

  // Public welcome voucher config (never exposes redemption credentials)
  if (pathname === '/api/v1/vouchers/welcome/config') {
    assertMethod(method, ['GET']);
    const cfg = await repos.vouchers.getConfig();
    sendSuccess(res, 200, { config: cfg }, requestId);
    return true;
  }

  // Customer Voucher Endpoints
  if (pathname.startsWith('/api/v1/customers/me/vouchers')) {
    const customerId = requireCustomerId(authCtx);
    const customer = await repos.customers.findById(customerId);
    const isEligible = Boolean(customer && (customer.emailVerified || customer.mobileVerified));

    if (pathname === '/api/v1/customers/me/vouchers' && method === 'GET') {
      const vouchers = isEligible ? await repos.vouchers.listByCustomerId(customerId) : [];
      sendSuccess(res, 200, { vouchers }, requestId);
      return true;
    }

    if (pathname === '/api/v1/customers/me/vouchers/welcome' && method === 'GET') {
      const voucher = isEligible
        ? await repos.vouchers.findWelcomeVoucherByCustomerId(customerId)
        : null;
      sendSuccess(res, 200, { voucher }, requestId);
      return true;
    }

    if (pathname === '/api/v1/customers/me/vouchers/welcome/eligibility' && method === 'GET') {
      const cfg = await repos.vouchers.getConfig();
      if (!isEligible) {
        sendSuccess(
          res,
          200,
          {
            eligible: false,
            reason: 'MOBILE_VERIFICATION_REQUIRED',
            existingVoucher: null,
            config: cfg,
          },
          requestId
        );
        return true;
      }
      const existing = await repos.vouchers.findWelcomeVoucherByCustomerId(customerId);
      let result: VoucherEligibilityResult;
      if (existing) {
        result = {
          eligible: false,
          reason:
            existing.status === 'ACTIVE'
              ? 'ALREADY_CLAIMED_ACTIVE'
              : existing.status === 'REDEEMED'
                ? 'ALREADY_REDEEMED'
                : 'EXPIRED_LIFETIME_USED',
          existingVoucher: existing,
          config: cfg,
        };
      } else if (!cfg.enabled) {
        result = {
          eligible: false,
          reason: 'PROGRAM_DISABLED',
          existingVoucher: null,
          config: cfg,
        };
      } else {
        result = {
          eligible: true,
          reason: 'ELIGIBLE',
          existingVoucher: null,
          config: cfg,
        };
      }
      sendSuccess(res, 200, result, requestId);
      return true;
    }

    if (pathname === '/api/v1/customers/me/vouchers/welcome/claim') {
      assertMethod(method, ['POST']);
      assertSameOriginCsrf(req, config);
      const { voucher, alreadyExisted } = await repos.vouchers.claimWelcomeVoucher(customerId);
      sendSuccess(
        res,
        alreadyExisted ? 200 : 201,
        { voucher, alreadyExisted },
        requestId
      );
      return true;
    }

    const byIdMatch = pathname.match(/^\/api\/v1\/customers\/me\/vouchers\/([^/]+)$/);
    if (byIdMatch) {
      assertMethod(method, ['GET']);
      const voucher = await repos.vouchers.findById(decodeURIComponent(byIdMatch[1]));
      if (!voucher || voucher.customerId !== customerId) {
        throw new NotFoundError('Voucher not found.');
      }
      sendSuccess(res, 200, { voucher }, requestId);
      return true;
    }

    return false;
  }

  // Staff Voucher Endpoints
  if (pathname.startsWith('/api/v1/staff/vouchers')) {
    const staff = await getStaffProfileOrNull(req, config, repos);

    if (pathname === '/api/v1/staff/vouchers') {
      assertMethod(method, ['GET']);
      assertStaffPermission(staff, 'vouchers:redeem');
      const status = url.searchParams.get('status') || undefined;
      const vouchers = await repos.vouchers.listAll(status);
      sendSuccess(res, 200, { vouchers }, requestId);
      return true;
    }

    if (pathname === '/api/v1/staff/vouchers/validate') {
      assertMethod(method, ['POST']);
      assertStaffPermission(staff, 'vouchers:redeem');
      assertSameOriginCsrf(req, config);
      const raw = await readJsonBody(req, config.bodyLimitBytes);
      const input = parseBody(validateVoucherSchema, raw);
      const voucher = await repos.vouchers.findByCodeOrToken(input.codeOrToken);
      if (!voucher) {
        throw new NotFoundError('Voucher code or QR token not found.');
      }
      const cust = await repos.customers.findById(voucher.customerId);
      const pubCust = cust ? repos.customers.toPublicProfile(cust) : null;

      const validation: StaffVoucherValidationResult = {
        valid: voucher.status === 'ACTIVE',
        reason:
          voucher.status === 'ACTIVE'
            ? undefined
            : `Voucher is ${voucher.status} and cannot be redeemed.`,
        voucher: {
          id: voucher.id,
          displayCode: voucher.displayCode,
          status: voucher.status,
          discountAmountPaise: voucher.discountAmountPaise,
          minPurchasePaise: voucher.minPurchasePaise,
          issuedAt: voucher.issuedAt,
          expiresAt: voucher.expiresAt,
          eligibleStoreIds: voucher.eligibleStoreIds,
          eligibleCategories: voucher.eligibleCategories,
          customerNameMasked: pubCust ? maskName(pubCust.fullName) : 'Customer',
          customerMobileMasked: pubCust ? pubCust.mobileMasked : '******',
        },
      };
      sendSuccess(res, 200, validation, requestId);
      return true;
    }

    if (pathname === '/api/v1/staff/vouchers/redeem') {
      assertMethod(method, ['POST']);
      const verifiedStaff = assertStaffPermission(staff, 'vouchers:redeem');
      assertSameOriginCsrf(req, config);
      const raw = await readJsonBody(req, config.bodyLimitBytes);
      const input = parseBody(redeemVoucherSchema, raw);
      assertStaffStoreAccess(verifiedStaff, input.storeId);

      const result = await repos.vouchers.redeemVoucher({
        codeOrToken: input.codeOrToken,
        storeId: input.storeId,
        staffId: verifiedStaff.staffId,
        purchaseCategory: input.purchaseCategory,
        eligibleBillPaise: input.eligibleBillPaise,
        invoiceReference: input.invoiceReference,
      });

      await repos.staff.appendAuditEvent({
        actorStaffId: verifiedStaff.staffId,
        actorEmail: verifiedStaff.email,
        action: 'voucher.redeem',
        targetEntity: 'voucher',
        targetId: result.voucher.id,
        storeId: input.storeId,
        requestId,
        outcome: 'success',
      });

      sendSuccess(res, 200, result, requestId);
      return true;
    }

    if (pathname === '/api/v1/staff/vouchers/redemptions') {
      assertMethod(method, ['GET']);
      const verifiedStaff = assertStaffPermission(staff, 'vouchers:redeem');
      const permitted = resolvePermittedStores(verifiedStaff);
      const redemptions = await repos.vouchers.listRedemptions(permitted);
      sendSuccess(res, 200, { redemptions }, requestId);
      return true;
    }

    if (pathname === '/api/v1/staff/vouchers/summary') {
      assertMethod(method, ['GET']);
      const verifiedStaff = assertStaffPermission(staff, 'vouchers:redeem');
      const permitted = resolvePermittedStores(verifiedStaff);
      const summary = await repos.vouchers.getSummary(permitted);
      sendSuccess(res, 200, { summary }, requestId);
      return true;
    }

    return false;
  }

  // Admin Rewards Configuration
  if (pathname === '/api/v1/staff/rewards/config') {
    assertMethod(method, ['GET', 'PATCH']);
    const staff = await getStaffProfileOrNull(req, config, repos);
    if (method === 'GET') {
      assertStaffPermission(staff, 'vouchers:redeem');
      const cfg = await repos.vouchers.getConfig();
      sendSuccess(res, 200, { config: cfg }, requestId);
      return true;
    }
    const verifiedAdmin = assertStaffPermission(staff, 'system:configure');
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(updateVoucherConfigSchema, raw);
    const updated = await repos.vouchers.updateConfig(input, verifiedAdmin.staffId);
    await repos.staff.appendAuditEvent({
      actorStaffId: verifiedAdmin.staffId,
      actorEmail: verifiedAdmin.email,
      action: 'rewards.config.update',
      targetEntity: 'rewards_config',
      targetId: 'welcome_500',
      storeId: null,
      requestId,
      outcome: 'success',
    });
    sendSuccess(res, 200, { config: updated }, requestId);
    return true;
  }

  return false;
}
