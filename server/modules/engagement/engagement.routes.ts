import type { IncomingMessage, ServerResponse } from 'node:http';
import type {
  BirthdayPrivilegeStatus,
  EnquiryStatus,
  ReferralDbStatus,
  VisitFeedbackStatus,
} from '../../../shared/contracts/adminEngagement.js';
import { assertStaffPermission } from '../../authorization/authorize.js';
import { assertStaffStoreAccess, resolvePermittedStores } from '../../authorization/storeAccess.js';
import type { ServerConfig } from '../../config/env.js';
import { assertSameOriginCsrf, readJsonBody, sendSuccess } from '../../core/http.js';
import {
  ForbiddenError,
  MethodNotAllowedError,
  UnauthorizedError,
  ValidationError,
} from '../../errors/AppError.js';
import { resolveAuthContext, resolveStaffAuthContext } from '../../middleware/auth.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';

function normalizeStoreFilter(raw?: string | null): string | undefined {
  if (!raw || raw === 'all') return undefined;
  return raw.includes('mallathalli') ? 'spexsy-mallathalli' : 'spexsy-kengeri';
}

function parsePaginationQuery(url: URL) {
  return {
    search: url.searchParams.get('search') || undefined,
    storeId: normalizeStoreFilter(url.searchParams.get('storeId')),
    status: url.searchParams.get('status') || undefined,
    page: url.searchParams.get('page') ? Number(url.searchParams.get('page')) : 1,
    limit: url.searchParams.get('limit') ? Number(url.searchParams.get('limit')) : 20,
  };
}

async function requireActiveStaffProfile(
  req: IncomingMessage,
  config: ServerConfig,
  repos: RepositoryRegistry
) {
  const ctx = await resolveStaffAuthContext(req, config, repos);
  if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
    throw new UnauthorizedError('Staff authentication required.');
  }
  const staffRec = await repos.staff.findById(ctx.identity.staffId);
  if (!staffRec || !staffRec.isActive) {
    throw new UnauthorizedError('Staff account inactive.');
  }
  return repos.staff.toPublicProfile(staffRec);
}

export async function handleEngagementRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  method: string,
  repos: RepositoryRegistry,
  config: ServerConfig,
  requestId = 'req'
): Promise<boolean> {
  const path = url.pathname;

  // ---------------------------------------------------------------------------
  // CUSTOMER ENGAGEMENT ENDPOINTS
  // ---------------------------------------------------------------------------
  if (path === '/api/v1/customers/me/purchases') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer authentication required.');
    const purchases = await repos.engagement.listCustomerPurchases(ctx.identity.customerId);
    sendSuccess(res, 200, { purchases }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/birthday-benefit/claim') {
    if (method !== 'POST') throw new MethodNotAllowedError(['POST']);
    if (config.appEnv === 'production' && process.env.ENABLE_COMMERCIAL_ENGAGEMENT_REWARDS !== 'true') {
      throw new ForbiddenError('Birthday benefit issuance is currently disabled pending client approval.');
    }
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer authentication required.');
    assertSameOriginCsrf(req, config);
    const privilege = await repos.engagement.claimCustomerBirthdayBenefit(ctx.identity.customerId);
    sendSuccess(res, 200, { birthdayPrivilege: privilege }, requestId);
    return true;
  }

  // Note: GET /api/v1/customers/me/referrals is handled in loyalty.routes.ts
  if (path === '/api/v1/customers/me/referrals' && method === 'POST') {
    if (config.appEnv === 'production' && process.env.ENABLE_COMMERCIAL_ENGAGEMENT_REWARDS !== 'true') {
      throw new ForbiddenError('Referral reward submission is currently disabled pending client approval.');
    }
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer authentication required.');
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, config.bodyLimitBytes)) as {
      friendName?: string;
      friendMobile?: string;
      storeId?: string;
    };
    const friendName = typeof body?.friendName === 'string' ? body.friendName.trim() : '';
    const friendMobile = typeof body?.friendMobile === 'string' ? body.friendMobile.trim() : '';
    if (friendName.length < 2 || !friendMobile) {
      throw new ValidationError('Friend name and valid 10-digit mobile number are required.');
    }
    const referral = await repos.engagement.createCustomerReferral(ctx.identity.customerId, {
      friendName,
      friendMobile,
      storeId: body?.storeId,
    });
    sendSuccess(res, 201, { referral }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/feedback') {
    if (method !== 'GET' && method !== 'POST') throw new MethodNotAllowedError(['GET', 'POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer authentication required.');
    if (method === 'GET') {
      const items = await repos.engagement.listCustomerFeedback(ctx.identity.customerId);
      sendSuccess(res, 200, { feedback: items }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, config.bodyLimitBytes)) as {
      storeId?: string;
      rating?: number;
      comment?: string;
      callbackRequested?: boolean;
      visitRef?: string;
      appointmentId?: string;
    };
    const comment = typeof body?.comment === 'string' ? body.comment.trim() : '';
    if (!comment || comment.length < 3) {
      throw new ValidationError('Please share a brief comment about your SPEXSY studio visit.');
    }
    const created = await repos.engagement.createCustomerFeedback(ctx.identity.customerId, {
      storeId: body?.storeId || 'spexsy-kengeri',
      rating: Number(body?.rating ?? 5),
      comment,
      callbackRequested: Boolean(body?.callbackRequested),
      visitRef: body?.visitRef,
      appointmentId: body?.appointmentId,
    });
    sendSuccess(res, 201, { feedback: created }, requestId);
    return true;
  }

  // ---------------------------------------------------------------------------
  // STAFF ENGAGEMENT ENDPOINTS (MODULES 05, 10, 11, 12, 13, 14)
  // ---------------------------------------------------------------------------
  if (path === '/api/v1/staff/customers') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const staff = await requireActiveStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'customers:read');
    const result = await repos.engagement.listStaffCustomers(
      resolvePermittedStores(staff),
      parsePaginationQuery(url)
    );
    sendSuccess(res, 200, result, requestId);
    return true;
  }

  if (path === '/api/v1/staff/purchases') {
    if (method !== 'GET' && method !== 'POST') throw new MethodNotAllowedError(['GET', 'POST']);
    const staff = await requireActiveStaffProfile(req, config, repos);
    if (method === 'GET') {
      assertStaffPermission(staff, 'customers:read');
      const q = parsePaginationQuery(url);
      const customerId = url.searchParams.get('customerId') || undefined;
      const result = await repos.engagement.listStaffPurchases(resolvePermittedStores(staff), {
        ...q,
        customerId,
      });
      sendSuccess(res, 200, result, requestId);
      return true;
    }
    assertStaffPermission(staff, 'customers:update');
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, config.bodyLimitBytes)) as {
      customerId?: string;
      storeId?: string;
      billReference?: string;
      amountInr?: number;
      amountPaise?: number;
      summary?: string;
      category?: string;
      notes?: string;
    };
    const customerId = typeof body?.customerId === 'string' ? body.customerId.trim() : '';
    const storeId = normalizeStoreFilter(body?.storeId) || resolvePermittedStores(staff)[0] || 'spexsy-kengeri';
    const summary = typeof body?.summary === 'string' ? body.summary.trim() : '';
    if (!customerId || summary.length < 3) {
      throw new ValidationError('Customer ID and purchase summary are required.');
    }
    assertStaffStoreAccess(staff, storeId);
    const amountPaise =
      body?.amountPaise !== undefined
        ? Number(body.amountPaise)
        : body?.amountInr !== undefined
          ? Math.round(Number(body.amountInr) * 100)
          : undefined;

    const purchase = await repos.engagement.createVerifiedPurchase(staff.staffId, {
      customerId,
      storeId,
      billReference: body?.billReference,
      amountPaise,
      summary,
      category: body?.category,
      notes: body?.notes,
    });
    sendSuccess(res, 201, { purchase }, requestId);
    return true;
  }

  if (path === '/api/v1/staff/birthday-privileges') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const staff = await requireActiveStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'customers:read');
    const q = parsePaginationQuery(url);
    const monthParam = url.searchParams.get('month');
    const yearParam = url.searchParams.get('year');
    const result = await repos.engagement.listStaffBirthdayPrivileges(resolvePermittedStores(staff), {
      ...q,
      month: monthParam ? Number(monthParam) : undefined,
      year: yearParam ? Number(yearParam) : undefined,
    });
    sendSuccess(res, 200, result, requestId);
    return true;
  }

  const bdayMatch = path.match(/^\/api\/v1\/staff\/birthday-privileges\/([^/]+)$/);
  if (bdayMatch) {
    if (method !== 'PATCH') throw new MethodNotAllowedError(['PATCH']);
    const staff = await requireActiveStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'customers:update');
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, config.bodyLimitBytes)) as {
      status?: BirthdayPrivilegeStatus;
      storeId?: string;
      billReference?: string;
      notes?: string;
    };
    const validStatuses: BirthdayPrivilegeStatus[] = ['eligible', 'claimed', 'redeemed', 'expired', 'revoked'];
    if (!body?.status || !validStatuses.includes(body.status)) {
      throw new ValidationError('Invalid birthday privilege status.');
    }
    const updated = await repos.engagement.updateStaffBirthdayPrivilege(
      decodeURIComponent(bdayMatch[1]),
      staff.staffId,
      resolvePermittedStores(staff),
      {
        status: body.status,
        storeId: normalizeStoreFilter(body.storeId),
        billReference: body.billReference,
        notes: body.notes,
      }
    );
    sendSuccess(res, 200, { birthdayPrivilege: updated }, requestId);
    return true;
  }

  if (path === '/api/v1/staff/referrals') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const staff = await requireActiveStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'referrals:manage');
    const result = await repos.engagement.listStaffReferrals(
      resolvePermittedStores(staff),
      parsePaginationQuery(url)
    );
    sendSuccess(res, 200, result, requestId);
    return true;
  }

  const referralMatch = path.match(/^\/api\/v1\/staff\/referrals\/([^/]+)$/);
  if (referralMatch) {
    if (method !== 'PATCH') throw new MethodNotAllowedError(['PATCH']);
    const staff = await requireActiveStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'referrals:manage');
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, config.bodyLimitBytes)) as {
      status?: ReferralDbStatus;
      storeId?: string;
      verifiedPurchaseRef?: string;
      verifiedPurchaseId?: string;
      rewardNote?: string;
      staffNotes?: string;
    };
    const validStatuses: ReferralDbStatus[] = ['invited', 'visited_studio', 'verified', 'rejected_abuse'];
    if (!body?.status || !validStatuses.includes(body.status)) {
      throw new ValidationError('Invalid referral status.');
    }
    const updated = await repos.engagement.updateStaffReferral(
      decodeURIComponent(referralMatch[1]),
      staff.staffId,
      resolvePermittedStores(staff),
      {
        status: body.status,
        storeId: normalizeStoreFilter(body.storeId),
        verifiedPurchaseRef: body.verifiedPurchaseRef,
        verifiedPurchaseId: body.verifiedPurchaseId,
        rewardNote: body.rewardNote,
        staffNotes: body.staffNotes,
      }
    );
    sendSuccess(res, 200, { referral: updated }, requestId);
    return true;
  }

  if (path === '/api/v1/staff/feedback') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const staff = await requireActiveStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'feedback:manage');
    const q = parsePaginationQuery(url);
    const callbackOnly = url.searchParams.get('callbackOnly') === 'true';
    const result = await repos.engagement.listStaffFeedback(resolvePermittedStores(staff), {
      ...q,
      callbackOnly,
    });
    sendSuccess(res, 200, result, requestId);
    return true;
  }

  const feedbackMatch = path.match(/^\/api\/v1\/staff\/feedback\/([^/]+)$/);
  if (feedbackMatch) {
    if (method !== 'PATCH') throw new MethodNotAllowedError(['PATCH']);
    const staff = await requireActiveStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'feedback:manage');
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, config.bodyLimitBytes)) as {
      status?: VisitFeedbackStatus;
      callbackResolved?: boolean;
      staffNotes?: string;
    };
    const validStatuses: VisitFeedbackStatus[] = ['open', 'in_progress', 'resolved', 'archived'];
    if (body?.status !== undefined && !validStatuses.includes(body.status)) {
      throw new ValidationError('Invalid feedback status.');
    }
    const updated = await repos.engagement.updateStaffFeedback(
      decodeURIComponent(feedbackMatch[1]),
      staff.staffId,
      resolvePermittedStores(staff),
      {
        status: body.status,
        callbackResolved: body.callbackResolved,
        staffNotes: body.staffNotes,
      }
    );
    sendSuccess(res, 200, { feedback: updated }, requestId);
    return true;
  }

  if (path === '/api/v1/staff/enquiries') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const staff = await requireActiveStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'feedback:manage');
    const result = await repos.engagement.listStaffEnquiries(
      resolvePermittedStores(staff),
      parsePaginationQuery(url)
    );
    sendSuccess(res, 200, result, requestId);
    return true;
  }

  const enquiryMatch = path.match(/^\/api\/v1\/staff\/enquiries\/([^/]+)$/);
  if (enquiryMatch) {
    if (method !== 'PATCH') throw new MethodNotAllowedError(['PATCH']);
    const staff = await requireActiveStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'feedback:manage');
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, config.bodyLimitBytes)) as {
      status?: EnquiryStatus;
      staffNotes?: string;
    };
    const validStatuses: EnquiryStatus[] = ['open', 'replied', 'closed'];
    if (!body?.status || !validStatuses.includes(body.status)) {
      throw new ValidationError('Invalid enquiry status.');
    }
    const updated = await repos.engagement.updateStaffEnquiry(
      decodeURIComponent(enquiryMatch[1]),
      staff.staffId,
      resolvePermittedStores(staff),
      {
        status: body.status,
        staffNotes: body.staffNotes,
      }
    );
    sendSuccess(res, 200, { enquiry: updated }, requestId);
    return true;
  }

  if (path === '/api/v1/staff/engagement/analytics') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const staff = await requireActiveStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'reports:read');
    const summary = await repos.engagement.getEngagementAnalytics(resolvePermittedStores(staff));
    sendSuccess(res, 200, { analytics: summary }, requestId);
    return true;
  }

  return false;
}
