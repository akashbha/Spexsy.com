import { assertStaffStoreAccess, assertValidStoreIds, checkoutStores, assertAllStoreAccess } from '../../authorization/storeAccess.js';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type {
  CustomerPrescription,
  CustomerReminder,
  RepairRequest,
} from '../../../shared/contracts/care.js';
import { assertStaffPermission } from '../../authorization/authorize.js';
import type { ServerConfig } from '../../config/env.js';
import { assertSameOriginCsrf, readJsonBody, sendSuccess } from '../../core/http.js';
import { ForbiddenError, MethodNotAllowedError, UnauthorizedError } from '../../errors/AppError.js';
import { resolveAuthContext, resolveStaffAuthContext } from '../../middleware/auth.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';

export async function handleCareRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  method: string,
  repos: RepositoryRegistry,
  config: ServerConfig,
  requestId = 'req'
): Promise<boolean> {
  const path = url.pathname;

  if (path === '/api/v1/customers/me/reminders') {
    if (method !== 'GET' && method !== 'POST') throw new MethodNotAllowedError(['GET', 'POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    if (method === 'GET') {
      const items = await repos.care.listReminders(ctx.identity.customerId);
      sendSuccess(res, 200, { reminders: items }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, 4096)) as Partial<CustomerReminder>;
    const reminder = await repos.care.createReminder(ctx.identity.customerId, {
      title: body.title ?? '',
      category: body.category,
      dueDateIst: body.dueDateIst,
      enabled: body.enabled,
    });
    sendSuccess(res, 201, { reminder }, requestId);
    return true;
  }

  const custRemMatch = path.match(/^\/api\/v1\/customers\/me\/reminders\/([^/]+)$/);
  if (custRemMatch) {
    if (method !== 'PATCH') throw new MethodNotAllowedError(['PATCH']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, 4096)) as {
      enabled?: boolean;
      dueDateIst?: string;
      title?: string;
    };
    const reminder = await repos.care.updateReminder(
      custRemMatch[1],
      body,
      ctx.identity.customerId
    );
    sendSuccess(res, 200, { reminder }, requestId);
    return true;
  }

  if (path === '/api/v1/staff/reminders') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff authentication required.');
    }
    const staffRec = await repos.staff.findById(ctx.identity.staffId);
    if (!staffRec || !staffRec.isActive) throw new UnauthorizedError('Staff inactive.');
    assertStaffPermission(repos.staff.toPublicProfile(staffRec), 'reminders:manage');
    assertAllStoreAccess(repos.staff.toPublicProfile(staffRec));
    const reminders = await repos.care.listReminders();
    sendSuccess(res, 200, { reminders }, requestId);
    return true;
  }

  const staffRemMatch = path.match(/^\/api\/v1\/staff\/reminders\/([^/]+)$/);
  if (staffRemMatch) {
    if (method !== 'PATCH') throw new MethodNotAllowedError(['PATCH']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff authentication required.');
    }
    const staffRec = await repos.staff.findById(ctx.identity.staffId);
    if (!staffRec || !staffRec.isActive) throw new UnauthorizedError('Staff inactive.');
    assertStaffPermission(repos.staff.toPublicProfile(staffRec), 'reminders:manage');
    assertAllStoreAccess(repos.staff.toPublicProfile(staffRec));
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, 4096)) as {
      enabled?: boolean;
      dueDateIst?: string;
      title?: string;
    };
    const reminder = await repos.care.updateReminder(staffRemMatch[1], body);
    sendSuccess(res, 200, { reminder }, requestId);
    return true;
  }

  if (path === '/api/v1/staff/prescriptions') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff authentication required.');
    }
    const staffRec = await repos.staff.findById(ctx.identity.staffId);
    if (!staffRec || !staffRec.isActive) throw new UnauthorizedError('Staff inactive.');
    assertStaffPermission(repos.staff.toPublicProfile(staffRec), 'prescriptions:read');
    assertAllStoreAccess(repos.staff.toPublicProfile(staffRec));
    const store = url.searchParams.get('storeId');
    if (store && store !== 'all') assertStaffStoreAccess(repos.staff.toPublicProfile(staffRec), store);
    const rows = await repos.care.listPrescriptions();
    const prescriptions = store && store !== 'all' ? rows.filter(row => row.storeId === store) : rows;
    sendSuccess(res, 200, { prescriptions }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/prescriptions') {
    if (method !== 'GET' && method !== 'POST') throw new MethodNotAllowedError(['GET', 'POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    if (method === 'GET') {
      const items = await repos.care.listPrescriptions(ctx.identity.customerId);
      sendSuccess(res, 200, { prescriptions: items }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, 8192)) as Partial<CustomerPrescription>;
    if (body.storeId !== undefined) assertValidStoreIds([body.storeId]);
    const prescription = await repos.care.createPrescription(ctx.identity.customerId, body);
    sendSuccess(res, 201, { prescription }, requestId);
    return true;
  }

  const staffRxMatch = path.match(/^\/api\/v1\/staff\/prescriptions\/([^/]+)$/);
  if (staffRxMatch) {
    if (method !== 'PATCH') throw new MethodNotAllowedError(['PATCH']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff auth required.');
    }
    const staffRec = await repos.staff.findById(ctx.identity.staffId);
    if (!staffRec || !staffRec.isActive) throw new UnauthorizedError('Staff inactive.');
    assertStaffPermission(repos.staff.toPublicProfile(staffRec), 'prescriptions:manage');
    assertAllStoreAccess(repos.staff.toPublicProfile(staffRec));
    assertSameOriginCsrf(req, config);

    const body = (await readJsonBody(req, 4096)) as {
      status?: CustomerPrescription['status'];
      reviewNote?: string;
    };
    const prescription = await repos.care.reviewPrescription(staffRxMatch[1], body);
    sendSuccess(res, 200, { prescription }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/repairs') {
    if (method !== 'GET' && method !== 'POST') throw new MethodNotAllowedError(['GET', 'POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    if (method === 'GET') {
      const items = await repos.care.listRepairs(ctx.identity.customerId);
      sendSuccess(res, 200, { repairs: items }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, 8192)) as {
      storeId?: 'kengeri' | 'mallathalli';
      issueDescription?: string;
    };
    const repair = await repos.care.createRepair(ctx.identity.customerId, {
      storeId: body.storeId === 'mallathalli' ? 'mallathalli' : 'kengeri',
      issueDescription: body.issueDescription ?? '',
    });
    sendSuccess(res, 201, { repair }, requestId);
    return true;
  }

  if (path === '/api/v1/staff/repairs') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff auth required.');
    }
    const staffRec = await repos.staff.findById(ctx.identity.staffId);
    if (!staffRec || !staffRec.isActive) throw new UnauthorizedError('Staff inactive.');
    const publicStaff = repos.staff.toPublicProfile(staffRec);
    assertStaffPermission(publicStaff, 'repairs:manage');
    const allRepairs = await repos.care.listRepairs();
    const assigned = new Set(checkoutStores(publicStaff));
    const repairs = allRepairs.filter((r) => assigned.has(r.storeId));
    sendSuccess(res, 200, { repairs }, requestId);
    return true;
  }

  const staffRepMatch = path.match(/^\/api\/v1\/staff\/repairs\/([^/]+)$/);
  if (staffRepMatch) {
    if (method !== 'PATCH') throw new MethodNotAllowedError(['PATCH']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff auth required.');
    }
    const staffRec = await repos.staff.findById(ctx.identity.staffId);
    if (!staffRec || !staffRec.isActive) throw new UnauthorizedError('Staff inactive.');
    assertStaffPermission(repos.staff.toPublicProfile(staffRec), 'repairs:manage');
    assertSameOriginCsrf(req, config);

    const body = (await readJsonBody(req, 4096)) as {
      status?: RepairRequest['status'];
      estimatePaise?: number;
    };
    const stores = checkoutStores(repos.staff.toPublicProfile(staffRec));
    const existing = (await repos.care.listRepairs()).find(r => r.id === staffRepMatch[1]);
    if (!existing || !stores.includes(existing.storeId)) throw new ForbiddenError('Store assignment required.');
    const repair = await repos.care.updateRepair(staffRepMatch[1], body);
    sendSuccess(res, 200, { repair }, requestId);
    return true;
  }

  return false;
}
