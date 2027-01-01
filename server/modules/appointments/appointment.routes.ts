import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AppointmentStatus } from '../../../shared/contracts/appointments.js';
import { assertStaffPermission } from '../../authorization/authorize.js';
import {
  dispatchAppointmentEmail,
  getStaffNotificationEmail,
} from '../../services/appointmentEmailService.js';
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
  createAppointmentSchema,
  customerCancelSchema,
  customerRescheduleSchema,
  staffApproveSchema,
  staffDeclineSchema,
  staffNoteSchema,
  staffProposeRescheduleSchema,
  staffCancelSchema,
  updateSlotConfigSchema,
} from './appointment.schemas.js';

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
    throw new ValidationError('Invalid request payload.', fields);
  }
  return result.data;
}

function requireCustomerId(authCtx: RequestAuthContext): string {
  if (authCtx.identity.kind !== 'customer') {
    if (authCtx.identity.kind === 'staff' || authCtx.identity.kind === 'admin') {
      throw new ForbiddenError('Staff sessions cannot use customer appointment routes.');
    }
    throw new UnauthorizedError('Customer authentication required.');
  }
  return authCtx.identity.customerId;
}

async function requireStaffProfile(
  req: IncomingMessage,
  config: ServerConfig,
  repos: RepositoryRegistry
) {
  const ctx = await resolveStaffAuthContext(req, config, repos);
  if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
    throw new UnauthorizedError('Staff authentication required.');
  }
  const rec = await repos.staff.findById(ctx.identity.staffId);
  if (!rec || !rec.isActive) {
    throw new UnauthorizedError('Staff account is inactive or not found.');
  }
  return repos.staff.toPublicProfile(rec);
}

async function notifyCustomerAppointment(
  repos: RepositoryRegistry,
  appointment: { customerId: string; customerEmail?: string | null } & Parameters<typeof dispatchAppointmentEmail>[0]['appointment'] | null,
  event: 'BOOKING_CONFIRMED' | 'BOOKING_RESCHEDULE_PROPOSED' | 'BOOKING_RESCHEDULED' | 'BOOKING_DECLINED' | 'BOOKING_CANCELLED'
): Promise<void> {
  if (!appointment) return;
  try {
    const recipient =
      appointment.customerEmail ||
      (await repos.customers.findById(appointment.customerId))?.normalizedEmail;
    if (!recipient) return;
    await dispatchAppointmentEmail({ event, to: recipient, appointment });
  } catch {
    // Email delivery failure must not roll back a committed appointment mutation
  }
}

export async function handleAppointmentRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  method: string,
  auth: RequestAuthContext,
  repos: RepositoryRegistry,
  config: ServerConfig,
  requestId = 'req'
): Promise<boolean> {
  const path = url.pathname;

  // Customer: List & Create appointments
  if (path === '/api/v1/customers/me/appointments') {
    assertMethod(method, ['GET', 'POST']);
    const customerId = requireCustomerId(auth);

    if (method === 'GET') {
      const items = await repos.appointments.listCustomerAppointments(customerId);
      sendSuccess(res, 200, { items }, requestId);
      return true;
    }

    assertSameOriginCsrf(req, config);
    const body = parseBody(createAppointmentSchema, await readJsonBody(req, 65536));
    const customer = await repos.customers.findById(customerId);
    if (!customer) {
      throw new UnauthorizedError('Customer account not found.');
    }

    const stores = await repos.stores.listStores();
    const store = stores.find((s) => s.id === body.storeId || s.slug === body.storeId);
    if (!store) {
      throw new NotFoundError('Store not found.');
    }

    const appointment = await repos.appointments.createAppointment(
      {
        id: customer.customerId,
        name: customer.fullName,
        phone: customer.normalizedMobile,
        email: customer.normalizedEmail,
      },
      store,
      body
    );

    await Promise.allSettled([
      dispatchAppointmentEmail({
        event: 'BOOKING_RECEIVED',
        to: customer.normalizedEmail,
        appointment,
      }),
      dispatchAppointmentEmail({
        event: 'STAFF_NEW_BOOKING',
        to: getStaffNotificationEmail(),
        appointment,
      }),
    ]);
    sendSuccess(res, 201, { appointment }, requestId);
    return true;
  }

  // Customer: Reschedule, Accept Proposed Reschedule, Cancel
  const customerActionMatch = path.match(
    /^\/api\/v1\/customers\/me\/appointments\/([^/]+)\/(reschedule|accept-reschedule|cancel)$/
  );
  if (customerActionMatch) {
    assertMethod(method, ['POST']);
    const customerId = requireCustomerId(auth);
    assertSameOriginCsrf(req, config);

    const [, appointmentId, action] = customerActionMatch;
    const existing = await repos.appointments.findCustomerAppointmentById(customerId, appointmentId);
    if (!existing) {
      throw new NotFoundError('Appointment not found.');
    }

    const stores = await repos.stores.listStores();
    const store = stores.find((s) => s.id === existing.storeId);
    if (!store) {
      throw new NotFoundError('Store not found.');
    }

    if (action === 'reschedule') {
      const body = parseBody(customerRescheduleSchema, await readJsonBody(req, 65536));
      const appointment = await repos.appointments.rescheduleCustomerAppointment(
        customerId,
        appointmentId,
        store,
        body
      );
      await notifyCustomerAppointment(repos, appointment, 'BOOKING_RESCHEDULED');
      sendSuccess(res, 200, { appointment }, requestId);
      return true;
    }

    if (action === 'accept-reschedule') {
      const appointment = await repos.appointments.acceptProposedReschedule(
        customerId,
        appointmentId,
        store
      );
      await notifyCustomerAppointment(repos, appointment, 'BOOKING_CONFIRMED');
      sendSuccess(res, 200, { appointment }, requestId);
      return true;
    }

    const body = parseBody(customerCancelSchema, await readJsonBody(req, 65536));
    const appointment = await repos.appointments.cancelCustomerAppointment(
      customerId,
      appointmentId,
      body.reason
    );
    await notifyCustomerAppointment(repos, appointment, 'BOOKING_CANCELLED');
    sendSuccess(res, 200, { appointment }, requestId);
    return true;
  }

  // Staff: List appointments
  if (path === '/api/v1/staff/appointments') {
    assertMethod(method, ['GET']);
    const staff = await requireStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'appointments:read');

    const requestedStoreId = url.searchParams.get('storeId') || undefined;
    if (requestedStoreId) {
      assertStaffStoreAccess(staff, requestedStoreId);
    }

    const allowedStoreIds = resolvePermittedStores(staff);
    const status = (url.searchParams.get('status') as AppointmentStatus | null) || undefined;
    const dateIst = url.searchParams.get('dateIst') || undefined;
    const search = url.searchParams.get('search') || undefined;

    const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get('limit') || '25', 10) || 25));

    const result = await (repos.appointments.listStaffAppointments as (opts: {
      allowedStoreIds: string[];
      storeId?: string;
      status?: AppointmentStatus;
      dateIst?: string;
      search?: string;
      page?: number;
      limit?: number;
    }) => Promise<unknown>)({
      allowedStoreIds,
      storeId: requestedStoreId,
      status,
      dateIst,
      search,
      page,
      limit,
    });
    sendSuccess(res, 200, result, requestId);
    return true;
  }

  // Staff: Transition appointment status
  const staffActionMatch = path.match(
    /^\/api\/v1\/staff\/appointments\/([^/]+)\/(approve|decline|propose-reschedule|check-in|complete|no-show|cancel)$/
  );
  if (staffActionMatch) {
    assertMethod(method, ['POST']);
    const staff = await requireStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'appointments:manage');
    assertSameOriginCsrf(req, config);

    const [, appointmentId, rawAction] = staffActionMatch;
    const allowedStoreIds = resolvePermittedStores(staff);

    if (rawAction === 'approve') {
      const body = parseBody(staffApproveSchema, await readJsonBody(req, 65536));
      const appointment = await repos.appointments.transitionStaffAppointment(
        appointmentId,
        allowedStoreIds,
        staff.staffId,
        'approve',
        { staffNotes: body.staffNotes }
      );
      await notifyCustomerAppointment(repos, appointment, 'BOOKING_CONFIRMED');
      sendSuccess(res, 200, { appointment }, requestId);
      return true;
    }

    if (rawAction === 'decline') {
      const body = parseBody(staffDeclineSchema, await readJsonBody(req, 65536));
      const appointment = await repos.appointments.transitionStaffAppointment(
        appointmentId,
        allowedStoreIds,
        staff.staffId,
        'decline',
        { declineReason: body.declineReason, staffNotes: body.staffNotes }
      );
      await notifyCustomerAppointment(repos, appointment, 'BOOKING_DECLINED');
      sendSuccess(res, 200, { appointment }, requestId);
      return true;
    }

    if (rawAction === 'propose-reschedule') {
      const body = parseBody(staffProposeRescheduleSchema, await readJsonBody(req, 65536));
      const appointment = await repos.appointments.transitionStaffAppointment(
        appointmentId,
        allowedStoreIds,
        staff.staffId,
        'propose_reschedule',
        { reschedule: body, staffNotes: body.staffNotes }
      );
      await notifyCustomerAppointment(repos, appointment, 'BOOKING_RESCHEDULE_PROPOSED');
      sendSuccess(res, 200, { appointment }, requestId);
      return true;
    }

    const actionMap: Record<string, 'check_in' | 'complete' | 'no_show' | 'cancel'> = {
      'check-in': 'check_in',
      complete: 'complete',
      'no-show': 'no_show',
      cancel: 'cancel',
    };
    const body =
      rawAction === 'cancel'
        ? parseBody(staffCancelSchema, await readJsonBody(req, 65536))
        : parseBody(staffNoteSchema, await readJsonBody(req, 65536));
    const appointment = await repos.appointments.transitionStaffAppointment(
      appointmentId,
      allowedStoreIds,
      staff.staffId,
      actionMap[rawAction],
      { staffNotes: body.staffNotes, cancelReason: body.cancelReason }
    );
    if (rawAction === 'cancel') {
      await notifyCustomerAppointment(repos, appointment, 'BOOKING_CANCELLED');
    }
    sendSuccess(res, 200, { appointment }, requestId);
    return true;
  }

  // Staff: Slot Configuration & Calendar Management
  if (path === '/api/v1/staff/appointments/slots') {
    assertMethod(method, ['GET', 'PATCH']);
    const staff = await requireStaffProfile(req, config, repos);
    const allowedStoreIds = resolvePermittedStores(staff);

    if (method === 'GET') {
      assertStaffPermission(staff, 'appointments:read');
      const requestedStoreId = url.searchParams.get('storeId') || allowedStoreIds[0];
      if (!requestedStoreId || !allowedStoreIds.includes(requestedStoreId)) {
        throw new ForbiddenError('Not authorized for this store.');
      }
      const slotConfig = await repos.appointments.getSlotConfig(requestedStoreId);
      sendSuccess(res, 200, { slotConfig }, requestId);
      return true;
    }

    assertStaffPermission(staff, 'appointments:manage');
    assertSameOriginCsrf(req, config);
    const body = parseBody(updateSlotConfigSchema, await readJsonBody(req, 65536));
    assertStaffStoreAccess(staff, body.storeId);
    const slotConfig = await repos.appointments.updateSlotConfig(
      body.storeId,
      staff.staffId,
      body
    );
    sendSuccess(res, 200, { slotConfig }, requestId);
    return true;
  }

  return false;
}
