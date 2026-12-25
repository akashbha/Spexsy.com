import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type {
  CustomerPrescription,
  CustomerReminder,
  RepairRequest,
} from '../../../shared/contracts/care.js';
import { assertStaffPermission } from '../../authorization/authorize.js';
import type { ServerConfig } from '../../config/env.js';
import { assertSameOriginCsrf, readJsonBody, sendSuccess } from '../../core/http.js';
import {
  MethodNotAllowedError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../errors/AppError.js';
import { resolveAuthContext, resolveStaffAuthContext } from '../../middleware/auth.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';

const reminders = new Map<string, CustomerReminder>();
const prescriptions = new Map<string, CustomerPrescription>();
const repairs = new Map<string, RepairRequest>();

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

  // Customer Reminders
  if (path === '/api/v1/customers/me/reminders') {
    if (method !== 'GET' && method !== 'POST') throw new MethodNotAllowedError(['GET', 'POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    if (method === 'GET') {
      const customerId = ctx.identity.customerId;
      const items = Array.from(reminders.values()).filter((r) => r.customerId === customerId);
      sendSuccess(res, 200, { reminders: items }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, 4096)) as Partial<CustomerReminder>;
    if (!body.title?.trim()) throw new ValidationError('Reminder title is required.');
    const rec: CustomerReminder = {
      id: `rem-${crypto.randomUUID().slice(0, 8)}`,
      customerId: ctx.identity.customerId,
      title: body.title.trim(),
      category: body.category ?? 'EYE_CHECKUP',
      dueDateIst: body.dueDateIst ?? new Date().toISOString().slice(0, 10),
      enabled: body.enabled ?? true,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    reminders.set(rec.id, rec);
    sendSuccess(res, 201, { reminder: rec }, requestId);
    return true;
  }

  // Customer Prescriptions
  if (path === '/api/v1/customers/me/prescriptions') {
    if (method !== 'GET' && method !== 'POST') throw new MethodNotAllowedError(['GET', 'POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    if (method === 'GET') {
      const customerId = ctx.identity.customerId;
      const items = Array.from(prescriptions.values()).filter((p) => p.customerId === customerId);
      sendSuccess(res, 200, { prescriptions: items }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, 8192)) as Partial<CustomerPrescription>;
    const now = new Date().toISOString();
    const rec: CustomerPrescription = {
      id: `rx-${crypto.randomUUID().slice(0, 8)}`,
      customerId: ctx.identity.customerId,
      odSphere: body.odSphere,
      odCylinder: body.odCylinder,
      odAxis: body.odAxis,
      odAdd: body.odAdd,
      osSphere: body.osSphere,
      osCylinder: body.osCylinder,
      osAxis: body.osAxis,
      osAdd: body.osAdd,
      prescribedDate: body.prescribedDate,
      practitionerName: body.practitionerName,
      status: 'SUBMITTED',
      createdAt: now,
      updatedAt: now,
    };
    prescriptions.set(rec.id, rec);
    sendSuccess(res, 201, { prescription: rec }, requestId);
    return true;
  }

  // Staff Prescription Review
  const staffRxMatch = path.match(/^\/api\/v1\/staff\/prescriptions\/([^/]+)$/);
  if (staffRxMatch) {
    if (method !== 'PATCH') throw new MethodNotAllowedError(['PATCH']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff auth required.');
    }
    const staffRec = await repos.staff.findById(ctx.identity.staffId);
    if (!staffRec || !staffRec.isActive) throw new UnauthorizedError('Staff inactive.');
    assertStaffPermission(repos.staff.toPublicProfile(staffRec), 'prescriptions:read');
    assertSameOriginCsrf(req, config);

    const rec = prescriptions.get(staffRxMatch[1]);
    if (!rec) throw new NotFoundError('Prescription not found.');
    const body = (await readJsonBody(req, 4096)) as {
      status?: CustomerPrescription['status'];
      reviewNote?: string;
    };
    if (body.status) rec.status = body.status;
    if (body.reviewNote !== undefined) rec.reviewNote = body.reviewNote;
    rec.updatedAt = new Date().toISOString();
    sendSuccess(res, 200, { prescription: rec }, requestId);
    return true;
  }

  // Customer Repairs
  if (path === '/api/v1/customers/me/repairs') {
    if (method !== 'GET' && method !== 'POST') throw new MethodNotAllowedError(['GET', 'POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    if (method === 'GET') {
      const customerId = ctx.identity.customerId;
      const items = Array.from(repairs.values()).filter((r) => r.customerId === customerId);
      sendSuccess(res, 200, { repairs: items }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, 8192)) as {
      storeId?: 'kengeri' | 'mallathalli';
      issueDescription?: string;
    };
    if (!body.issueDescription?.trim()) {
      throw new ValidationError('Repair issue description is required.');
    }
    const now = new Date().toISOString();
    const rec: RepairRequest = {
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      reference: `SPX-REP-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      customerId: ctx.identity.customerId,
      storeId: body.storeId === 'mallathalli' ? 'mallathalli' : 'kengeri',
      issueDescription: body.issueDescription.trim(),
      status: 'SUBMITTED',
      createdAt: now,
      updatedAt: now,
    };
    repairs.set(rec.id, rec);
    sendSuccess(res, 201, { repair: rec }, requestId);
    return true;
  }

  // Staff Repairs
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

    const rec = repairs.get(staffRepMatch[1]);
    if (!rec) throw new NotFoundError('Repair request not found.');
    const body = (await readJsonBody(req, 4096)) as {
      status?: RepairRequest['status'];
      estimatePaise?: number;
    };
    if (body.status) rec.status = body.status;
    if (typeof body.estimatePaise === 'number') rec.estimatePaise = body.estimatePaise;
    rec.updatedAt = new Date().toISOString();
    sendSuccess(res, 200, { repair: rec }, requestId);
    return true;
  }

  return false;
}
