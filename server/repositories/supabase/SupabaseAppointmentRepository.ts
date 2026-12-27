import { ConfigurationError, ValidationError } from '../../errors/AppError.js';
import crypto from 'node:crypto';
import type {
  AvailabilitySlotItem,
  PublicAppointmentService,
  StoreAvailabilityResult,
} from '../../../shared/contracts/api.js';
import type {
  AppointmentStatus,
  PublicAppointment,
  StaffAppointment,
} from '../../../shared/contracts/appointments.js';
import { ForbiddenError, NotFoundError } from '../../errors/AppError.js';
import type { AppointmentRepository } from '../interfaces/index.js';
import type { SupabaseRestClient } from './supabaseClient.js';

const DEFAULT_TIME_SLOTS = [
  '10:30 AM',
  '11:00 AM',
  '11:30 AM',
  '12:00 PM',
  '02:30 PM',
  '03:00 PM',
  '04:00 PM',
  '05:00 PM',
  '06:00 PM',
];

function mapAppointmentStatus(raw: unknown): AppointmentStatus {
  const s = String(raw ?? 'pending').toLowerCase();
  const map: Record<string, AppointmentStatus> = {
    pending: 'PENDING',
    confirmed: 'CONFIRMED',
    declined: 'DECLINED',
    reschedule_proposed: 'RESCHEDULE_PROPOSED',
    checked_in: 'CHECKED_IN',
    completed: 'COMPLETED',
    no_show: 'NO_SHOW',
    cancelled: 'CANCELLED',
  };
  return map[s] ?? 'PENDING';
}

export class SupabaseAppointmentRepository implements AppointmentRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  private mapService(row: Record<string, unknown>): PublicAppointmentService {
    return {
      id: String(row.id),
      name: String(row.name ?? ''),
      durationMins: Number(row.duration_mins ?? 30),
      summary: String(row.summary ?? ''),
      inStoreOnly: Boolean(row.in_store_only ?? true),
    };
  }

  private mapAppointment(row: Record<string, unknown>): PublicAppointment {
    return {
      id: String(row.id),
      reference: String(row.reference_code ?? row.reference ?? ''),
      customerId: String(row.customer_id),
      storeId: String(row.store_id),
      storeName: String(row.store_id) === 'spexsy-mallathalli' ? 'SPEXSY Mallathalli' : 'SPEXSY Kengeri',
      serviceId: String(row.service_id),
      serviceName: String(row.service_name ?? row.service_id ?? ''),
      dateIst: String(row.appointment_date ?? ''),
      timeSlot: String(row.time_slot ?? ''),
      status: mapAppointmentStatus(row.status),
      customerName: String(row.customer_name ?? ''),

      customerNotes: row.notes ? String(row.notes) : undefined,
      proposedDateIst: row.proposed_date ? String(row.proposed_date) : undefined,
      proposedTimeSlot: row.proposed_time_slot ? String(row.proposed_time_slot) : undefined,
      cancellationReason: row.cancellation_reason ? String(row.cancellation_reason) : undefined,
      createdAt: String(row.created_at ?? new Date().toISOString()),
      updatedAt: String(row.updated_at ?? new Date().toISOString()),
    } as unknown as PublicAppointment;
  }

  private mapStaffAppointment(row: Record<string, unknown>): StaffAppointment {
    return {
      ...(this.mapAppointment(row) as unknown as StaffAppointment),
      customerName: String(row.customer_name ?? ''),
      customerPhone: String(row.mobile_number ?? ''),
    };
  }

  async listServices(): Promise<PublicAppointmentService[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'appointment_services',
      'order=sort_order.asc'
    );
    return rows.map((r) => this.mapService(r));
  }

  async findServiceById(serviceId: string): Promise<PublicAppointmentService | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'appointment_services',
      `id=eq.${encodeURIComponent(serviceId)}&limit=1`
    );
    return rows[0] ? this.mapService(rows[0]) : null;
  }

  async getSyntheticAvailability(
    store: { id: string },
    dateIst: string,
    serviceId: string | null
  ): Promise<StoreAvailabilityResult> {
    const weekday = new Date(dateIst).getUTCDay();
    const [slotConfigs, blockedRows, holidayRows, bookedRows] = await Promise.all([
      this.db.select<Record<string, unknown>>(
        'store_slot_configs',
        `store_id=eq.${encodeURIComponent(store.id)}&is_active=eq.true&or=(day_of_week.is.null,day_of_week.eq.${weekday})&order=day_of_week.asc.nullsfirst`
      ),
      this.db.select<Record<string, unknown>>(
        'store_blocked_slots',
        `store_id=eq.${encodeURIComponent(store.id)}&blocked_date=eq.${encodeURIComponent(dateIst)}`
      ),
      this.db.select<Record<string, unknown>>(
        'store_holidays_and_closures',
        `store_id=eq.${encodeURIComponent(store.id)}&is_active=eq.true&closure_date=lte.${dateIst}&or=(end_date.gte.${dateIst},and(end_date.is.null,closure_date.eq.${dateIst}))`
      ),
      this.db.select<Record<string, unknown>>(
        'appointments',
        `store_id=eq.${encodeURIComponent(store.id)}&appointment_date=eq.${encodeURIComponent(dateIst)}&status=in.(pending,confirmed)`
      ),
    ]);

    const isHoliday = holidayRows.length > 0;
    const blockedSet = new Set(blockedRows.map((b) => String(b.time_slot)));
    const bookedCounts = new Map<string, number>();
    for (const apt of bookedRows) {
      const slot = String(apt.time_slot);
      bookedCounts.set(slot, (bookedCounts.get(slot) ?? 0) + 1);
    }

    const slotsSource =
      slotConfigs.length > 0
        ? Array.from(new Set(slotConfigs.map((c) => String(c.time_slot))))
        : DEFAULT_TIME_SLOTS;

    const capacityBySlot = new Map<string, number>();
    for (const cfg of slotConfigs) {
      capacityBySlot.set(String(cfg.time_slot), Number(cfg.max_capacity ?? 1));
    }

    const slots: AvailabilitySlotItem[] = slotsSource.map((timeSlot) => {
      const maxCap = capacityBySlot.get(timeSlot) ?? 1;
      const booked = bookedCounts.get(timeSlot) ?? 0;
      const remaining = Math.max(0, maxCap - booked);
      const blocked = isHoliday || blockedSet.has(timeSlot);
      return {
        timeSlot,
        available: !blocked && remaining > 0,
        capacity: maxCap,
        remainingCapacity: blocked ? 0 : remaining,
        reason: isHoliday
          ? 'Store closed on selected date'
          : blockedSet.has(timeSlot)
            ? 'Slot blocked by studio'
            : remaining === 0
              ? 'Fully booked'
              : undefined,
      } as unknown as AvailabilitySlotItem;
    });

    return {
      storeId: store.id,
      dateIst,
      serviceId: serviceId ?? undefined,
      slots,
    } as unknown as StoreAvailabilityResult;
  }

  async createAppointment(
    customer: { id: string; name: string; phone: string; email?: string },
    store: { id: string },
    input: Parameters<AppointmentRepository['createAppointment']>[2]
  ): Promise<PublicAppointment> {
    const appointmentId = await this.db.rpc<string>('book_appointment_atomic', {
      p_customer_id: customer.id,
      p_service_id: input.serviceId,
      p_store_id: store.id,
      p_appointment_date: input.dateIst,
      p_time_slot: input.timeSlot,
      p_customer_name: customer.name,
      p_mobile_number: customer.phone,
      p_email: customer.email ?? null,
      p_notes: input.customerNotes ?? null,
      p_trial_frame_ids: (input as { trialFrameIds?: string[] }).trialFrameIds ?? [],
    });
    const rows = await this.db.select<Record<string, unknown>>(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&limit=1`
    );
    if (!rows[0]) throw new NotFoundError('Booked appointment not found.');
    return this.mapAppointment(rows[0]);
  }

  async listCustomerAppointments(customerId: string): Promise<PublicAppointment[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'appointments',
      `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
    );
    return rows.map((r) => this.mapAppointment(r));
  }

  async findCustomerAppointmentById(
    customerId: string,
    appointmentId: string
  ): Promise<PublicAppointment | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&customer_id=eq.${encodeURIComponent(customerId)}&limit=1`
    );
    return rows[0] ? this.mapAppointment(rows[0]) : null;
  }

  async rescheduleCustomerAppointment(
    customerId: string,
    appointmentId: string,
    store: { id: string },
    input: { dateIst: string; timeSlot: string }
  ): Promise<PublicAppointment> {
    const availability = await this.getSyntheticAvailability(store, input.dateIst, null);
    if (!availability.slots.some(slot => slot.timeSlot === input.timeSlot && slot.available)) {
      throw new ValidationError('Select an available slot.');
    }
    const rows = await this.db.update<Record<string, unknown>>(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&customer_id=eq.${encodeURIComponent(customerId)}&status=in.(pending,confirmed)`,
      {
        ...(input.dateIst ? { appointment_date: input.dateIst } : {}),
        ...(input.timeSlot ? { time_slot: input.timeSlot } : {}),
        status: 'pending',
        updated_at: new Date().toISOString(),
      }
    );
    if (!rows[0]) throw new NotFoundError('Appointment not found.');
    return this.mapAppointment(rows[0]);
  }

  async acceptProposedReschedule(
    customerId: string,
    appointmentId: string,
    _store: unknown
  ): Promise<PublicAppointment> {
    const existingRows = await this.db.select<Record<string, unknown>>(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&customer_id=eq.${encodeURIComponent(customerId)}&limit=1`
    );
    const existing = existingRows[0];
    if (!existing) throw new NotFoundError('Appointment not found.');
    const rows = await this.db.update<Record<string, unknown>>(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&customer_id=eq.${encodeURIComponent(customerId)}&status=in.(pending,confirmed)`,
      {
        appointment_date: existing.proposed_date ?? existing.appointment_date,
        time_slot: existing.proposed_time_slot ?? existing.time_slot,
        proposed_date: null,
        proposed_time_slot: null,
        status: 'confirmed',
        updated_at: new Date().toISOString(),
      }
    );
    if (!rows[0]) throw new NotFoundError('Appointment not found.');
    return this.mapAppointment(rows[0]);
  }

  async cancelCustomerAppointment(
    customerId: string,
    appointmentId: string,
    reason?: string
  ): Promise<PublicAppointment> {
    const rows = await this.db.update<Record<string, unknown>>(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&customer_id=eq.${encodeURIComponent(customerId)}&status=in.(pending,confirmed)`,
      {
        status: 'cancelled',
        cancellation_reason: reason ?? null,
        updated_at: new Date().toISOString(),
      }
    );
    if (!rows[0]) throw new NotFoundError('Appointment not found.');
    return this.mapAppointment(rows[0]);
  }

  async listStaffAppointments(
    options: Parameters<AppointmentRepository['listStaffAppointments']>[0] & {
      page?: number;
      limit?: number;
    }
  ) {
    const allowed = options.allowedStoreIds ?? [];
    if (allowed.length === 0) {
      throw new ForbiddenError('No store access assigned to this staff account.');
    }
    const page = Math.max(1, options.page ?? 1);
    const limit = Math.min(100, Math.max(1, options.limit ?? 25));
    const offset = (page - 1) * limit;

    let baseFilter = 'order=created_at.desc,id.desc';
    if (options.status) {
      baseFilter = `status=eq.${encodeURIComponent(String(options.status).toLowerCase())}&${baseFilter}`;
    }
    if (options.dateIst) {
      baseFilter = `appointment_date=eq.${encodeURIComponent(options.dateIst)}&${baseFilter}`;
    }
    if (options.storeId) {
      if (!allowed.includes(options.storeId)) {
        throw new ForbiddenError('Store-level permission denied.');
      }
      baseFilter = `store_id=eq.${encodeURIComponent(options.storeId)}&${baseFilter}`;
    } else {
      const storeIn = allowed.map((s) => encodeURIComponent(s)).join(',');
      baseFilter = `store_id=in.(${storeIn})&${baseFilter}`;
    }
    const search = options.search?.trim();
    if (search) {
      const esc = encodeURIComponent(`*${search}*`);
      baseFilter = `or=(reference_code.ilike.${esc},customer_name.ilike.${esc},mobile_number.ilike.${esc})&${baseFilter}`;
    }

    const [rows, countRows] = await Promise.all([
      this.db.select<Record<string, unknown>>(
        'appointments',
        `${baseFilter}&limit=${limit}&offset=${offset}`
      ),
      this.db.select<{ status?: string; appointment_date?: string }>(
        'appointments',
        `select=status,appointment_date&${baseFilter}&limit=10000`
      ),
    ]);

    const searchLower = search?.toLowerCase();
    const items = rows
      .map((r) => this.mapStaffAppointment(r))
      .filter(
        (a) =>
          (!options.status || a.status === options.status) &&
          (!options.dateIst || a.dateIst === options.dateIst) &&
          (!searchLower ||
            [a.reference, a.customerName, a.customerPhone].some((v) =>
              v.toLowerCase().includes(searchLower)
            ))
      );
    const total = countRows.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const count = (status: AppointmentStatus) =>
      countRows.filter((a) => String(a.status || '').toUpperCase() === status).length;
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
    return {
      items,
      pagination: { page, limit, total, totalPages },
      summary: {
        total,
        pending: count('PENDING'),
        confirmed: count('CONFIRMED'),
        rescheduleProposed: count('RESCHEDULE_PROPOSED'),
        checkedIn: count('CHECKED_IN'),
        completed: count('COMPLETED'),
        declined: count('DECLINED'),
        cancelled: count('CANCELLED'),
        noShow: count('NO_SHOW'),
        todayCount: countRows.filter((a) => a.appointment_date === today).length,
      },
    };
  }

  async findStaffAppointmentById(
    appointmentId: string,
    allowedStoreIds: string[]
  ): Promise<StaffAppointment | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&limit=1`
    );
    const row = rows[0];
    if (!row) return null;
    if (!allowedStoreIds.includes(String(row.store_id))) {
      throw new ForbiddenError('Store-level permission denied.');
    }
    return this.mapStaffAppointment(row);
  }

  async transitionStaffAppointment(
    appointmentId: string,
    allowedStoreIds: string[],
    staffId: string,
    action: string
  ): Promise<StaffAppointment> {
    const existing = await this.findStaffAppointmentById(appointmentId, allowedStoreIds);
    if (!existing) throw new NotFoundError('Appointment not found.');

    const statusMap: Record<string, string> = {
      approve: 'confirmed',
      decline: 'cancelled',
      complete: 'completed',
      no_show: 'no_show',
      cancel: 'cancelled',
    };
    const nextStatus = statusMap[action];
    const allowed = existing.status === 'PENDING' ? ['approve', 'decline', 'cancel']
      : existing.status === 'CONFIRMED' ? ['complete', 'no_show', 'cancel'] : [];
    if (!nextStatus || !allowed.includes(action)) {
      throw new ForbiddenError(`Invalid appointment action: ${action}`);
    }
    const rows = await this.db.update<Record<string, unknown>>(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&status=eq.${existing.status.toLowerCase()}`,
      {
        updated_by_staff_id: staffId,
        updated_at: new Date().toISOString(),
        status: nextStatus,
      }
    );
    if (!rows[0]) throw new ValidationError('Appointment changed. Refresh and retry.');
    await this.db.insert('staff_activity_logs', {
      staff_id: staffId,
      store_id: existing.storeId,
      activity_type: `APPOINTMENT_${action.toUpperCase()}`,
      summary: `Appointment ${appointmentId} transitioned to ${nextStatus}`,
      metadata: { appointmentId, action, nextStatus },
    });
    return this.mapStaffAppointment(rows[0]);
  }

  async getSlotConfig(_storeId: string): Promise<never> {
    throw new ConfigurationError('Slot configuration is unavailable.');
  }

  async updateSlotConfig(_storeId: string, _patch: unknown): Promise<never> {
    throw new ConfigurationError('Slot configuration is unavailable.');
  }

  async getStaffSlotRules(storeId: string) {
    return this.db.select<Record<string, unknown>>(
      'store_slot_configs',
      `store_id=eq.${encodeURIComponent(storeId)}&order=time_slot.asc`
    ) as never;
  }

  async upsertSlotRule(storeId: string, rule: { timeSlot: string; maxCapacity?: number; isActive?: boolean }) {
    const rows = await this.db.insert<Record<string, unknown>>('store_slot_configs', {
      id: crypto.randomUUID(),
      store_id: storeId,
      time_slot: rule.timeSlot,
      max_capacity: rule.maxCapacity ?? 1,
      is_active: rule.isActive ?? true,
    });
    return rows[0] as never;
  }

  async listStoreHolidays(storeId: string) {
    return this.db.select<Record<string, unknown>>(
      'store_holidays_and_closures',
      `store_id=eq.${encodeURIComponent(storeId)}&order=closure_date.asc`
    ) as never;
  }

  async addStoreHoliday(storeId: string, holiday: { dateIst: string; reason?: string }) {
    const rows = await this.db.insert<Record<string, unknown>>('store_holidays_and_closures', {
      id: crypto.randomUUID(),
      store_id: storeId,
      closure_date: holiday.dateIst,
      reason: holiday.reason ?? 'Studio Holiday',
    });
    return rows[0] as never;
  }

  async removeStoreHoliday(storeId: string, holidayId: string) {
    await this.db.delete(
      'store_holidays_and_closures',
      `id=eq.${encodeURIComponent(holidayId)}&store_id=eq.${encodeURIComponent(storeId)}`
    );
    return true as never;
  }
}
