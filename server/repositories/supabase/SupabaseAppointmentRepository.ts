import { AppError, SlotUnavailableError, ValidationError } from '../../errors/AppError.js';
import { getTodayIst, getWeekdayFromDateIst } from '../../../shared/utils/dateIst.js';
import crypto from 'node:crypto';
import type {
  AvailabilitySlotItem,
  PublicAppointmentService,
  StoreAvailabilityResult,
} from '../../../shared/contracts/api.js';
import type {
  AppointmentStatus,
  BlockedSlot,
  OperatingHourRule,
  PublicAppointment,
  SlotConfig,
  StaffAppointment,
  StoreHoliday,
  TemporaryClosure,
} from '../../../shared/contracts/appointments.js';
import { ForbiddenError, NotFoundError } from '../../errors/AppError.js';
import type { AppointmentRepository } from '../interfaces/index.js';
import type { SupabaseRestClient } from './supabaseClient.js';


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
    store: { id: string; slug?: string },
    dateIst: string,
    serviceId: string | null
  ): Promise<StoreAvailabilityResult> {
    const rows = await this.db.rpc<{ label: string; capacity: number; remaining: number }[]>(
      'branch_slots', { p_store: store.id, p_day: dateIst }
    );
    const slots: AvailabilitySlotItem[] = rows.map(row => ({
      timeSlot: row.label, capacity: row.capacity, remainingCapacity: row.remaining,
      available: row.remaining > 0,
    }));
    return {
      storeId: store.id, storeSlug: store.slug ?? store.id.replace(/^spexsy-/, 'bengaluru-'), dateIst,
      serviceId, timezone: 'Asia/Kolkata', isDevelopmentFixture: false, note: '', slots,
    };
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
      throw new SlotUnavailableError();
    }
    const rows = await this.db.update<Record<string, unknown>>(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&customer_id=eq.${encodeURIComponent(customerId)}&status=in.(pending,confirmed,reschedule_proposed)`,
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
    if (
      String(existing.status).toLowerCase() !== 'reschedule_proposed' ||
      !existing.proposed_date ||
      !existing.proposed_time_slot
    ) {
      throw new ValidationError('No pending reschedule proposal to accept.');
    }
    const slotRows = await this.db.rpc<{ label: string; remaining: number }[]>('branch_slots', {
      p_store: String(existing.store_id),
      p_day: String(existing.proposed_date),
    });
    const slot = slotRows.find((s) => s.label === String(existing.proposed_time_slot));
    if (!slot || slot.remaining <= 0) {
      throw new ValidationError('Proposed slot is no longer available.');
    }
    const rows = await this.db.update<Record<string, unknown>>(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&customer_id=eq.${encodeURIComponent(customerId)}&status=eq.reschedule_proposed`,
      {
        appointment_date: existing.proposed_date,
        time_slot: existing.proposed_time_slot,
        proposed_date: null,
        proposed_time_slot: null,
        status: 'confirmed',
        updated_at: new Date().toISOString(),
      }
    );
    if (!rows[0]) throw new ValidationError('Appointment changed. Refresh and retry.');
    return this.mapAppointment(rows[0]);
  }

  async cancelCustomerAppointment(
    customerId: string,
    appointmentId: string,
    reason?: string
  ): Promise<PublicAppointment> {
    const rows = await this.db.update<Record<string, unknown>>(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&customer_id=eq.${encodeURIComponent(customerId)}&status=in.(pending,confirmed,reschedule_proposed)`,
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
    action: Parameters<AppointmentRepository['transitionStaffAppointment']>[3],
    payload?: Parameters<AppointmentRepository['transitionStaffAppointment']>[4]
  ): Promise<StaffAppointment> {
    const existing = await this.findStaffAppointmentById(appointmentId, allowedStoreIds);
    if (!existing) throw new NotFoundError('Appointment not found.');

    const statusMap: Record<string, string> = {
      approve: 'confirmed',
      decline: 'declined',
      propose_reschedule: 'reschedule_proposed',
      complete: 'completed',
      no_show: 'no_show',
      cancel: 'cancelled',
    };
    const nextStatus = statusMap[action];
    const allowed =
      existing.status === 'PENDING'
        ? ['approve', 'decline', 'propose_reschedule', 'cancel']
        : existing.status === 'CONFIRMED'
          ? ['complete', 'no_show', 'propose_reschedule', 'cancel']
          : existing.status === 'RESCHEDULE_PROPOSED'
            ? ['approve', 'cancel']
            : [];
    if (!nextStatus || !allowed.includes(action)) {
      throw new ForbiddenError(`Invalid appointment action: ${action}`);
    }
    const patch: Record<string, unknown> = {
      updated_by_staff_id: staffId,
      updated_at: new Date().toISOString(),
      status: nextStatus,
    };
    if (action === 'propose_reschedule') {
      const r = payload?.reschedule as { proposedDateIst?: string; proposedTimeSlot?: string; dateIst?: string; timeSlot?: string } | undefined;
      const dateIst = r?.proposedDateIst ?? r?.dateIst;
      const timeSlot = r?.proposedTimeSlot ?? r?.timeSlot;
      if (!dateIst || !timeSlot) {
        throw new ValidationError('Proposed date and time slot are required.');
      }
      const slotRows = await this.db.rpc<{ label: string; remaining: number }[]>('branch_slots', {
        p_store: existing.storeId,
        p_day: dateIst,
      });
      const slot = slotRows.find((s) => s.label === timeSlot);
      if (!slot || slot.remaining <= 0) {
        throw new ValidationError('Proposed slot is unavailable.');
      }
      patch.proposed_date = dateIst;
      patch.proposed_time_slot = timeSlot;
    }
    if (action === 'cancel' && payload?.cancelReason) {
      patch.cancellation_reason = payload.cancelReason;
    }
    const rows = await this.db.update<Record<string, unknown>>(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&status=eq.${existing.status.toLowerCase()}`,
      patch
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

  async getSlotConfig(storeId: string): Promise<SlotConfig> {
    const storeRows = await this.db.select<Record<string, unknown>>(
      'store_configurations',
      `id=eq.${encodeURIComponent(storeId)}&limit=1`
    );
    const storeRow = storeRows[0];
    if (!storeRow) throw new NotFoundError('Studio not found.');

    const [hourRows, slotRows, blockedRows, closureRows] = await Promise.all([
      this.db.select<Record<string, unknown>>(
        'store_operating_hours',
        `store_id=eq.${encodeURIComponent(storeId)}&order=day_of_week.asc`
      ),
      this.db.select<Record<string, unknown>>(
        'store_slot_configs',
        `store_id=eq.${encodeURIComponent(storeId)}&day_of_week=is.null&order=time_slot.asc`
      ),
      this.db.select<Record<string, unknown>>(
        'store_blocked_slots',
        `store_id=eq.${encodeURIComponent(storeId)}&order=blocked_date.asc,time_slot.asc`
      ),
      this.db.select<Record<string, unknown>>(
        'store_holidays_and_closures',
        `store_id=eq.${encodeURIComponent(storeId)}&is_active=eq.true&order=closure_date.asc`
      ),
    ]);

    const defaultOpens = storeId === 'spexsy-kengeri' ? '11:00' : '10:30';
    const defaultCloses = storeId === 'spexsy-kengeri' ? '21:30' : '21:00';
    const hoursByDay = new Map<number, Record<string, unknown>>(
      hourRows.map((r) => [Number(r.day_of_week), r])
    );
    const operatingHours: OperatingHourRule[] = Array.from({ length: 7 }, (_, day) => {
      const row = hoursByDay.get(day);
      return {
        dayOfWeek: day,
        opensAt: row?.opens_at ? String(row.opens_at).slice(0, 5) : defaultOpens,
        closesAt: row?.closes_at ? String(row.closes_at).slice(0, 5) : defaultCloses,
        isClosed: Boolean(row?.is_closed ?? false),
      };
    });

    const todayIst = getTodayIst();
    const todayDow = getWeekdayFromDateIst(todayIst);
    const todayHours = operatingHours.find((h) => h.dayOfWeek === todayDow) ?? operatingHours[0];

    const slotCapacityOverrides: Record<string, number> = {};
    for (const r of slotRows) {
      slotCapacityOverrides[String(r.time_slot)] = r.is_active === false ? 0 : Number(r.max_capacity ?? 1);
    }

    const blockedSlots: BlockedSlot[] = blockedRows.map((r) => ({
      id: String(r.id),
      dateIst: String(r.blocked_date),
      timeSlot: String(r.time_slot),
      reason: r.reason ? String(r.reason) : undefined,
      createdByStaffId: String(r.blocked_by_staff_id ?? ''),
      createdAt: String(r.created_at ?? new Date().toISOString()),
    }));

    const holidays: StoreHoliday[] = [];
    const temporaryClosures: TemporaryClosure[] = [];
    for (const r of closureRows) {
      if (String(r.closure_type ?? 'holiday') === 'holiday') {
        holidays.push({
          id: String(r.id),
          dateIst: String(r.closure_date),
          reason: String(r.reason ?? ''),
          createdByStaffId: String(r.created_by_staff_id ?? ''),
          createdAt: String(r.created_at ?? new Date().toISOString()),
        });
      } else {
        temporaryClosures.push({
          id: String(r.id),
          startDateIst: String(r.closure_date),
          endDateIst: String(r.end_date ?? r.closure_date),
          reason: String(r.reason ?? ''),
          createdByStaffId: String(r.created_by_staff_id ?? ''),
          createdAt: String(r.created_at ?? new Date().toISOString()),
        });
      }
    }

    return {
      storeId,
      storeName: String(
        storeRow.name ?? (storeId === 'spexsy-mallathalli' ? 'SPEXSY Mallathalli' : 'SPEXSY Kengeri')
      ),
      openTime: todayHours.opensAt,
      closeTime: todayHours.closesAt,
      slotIntervalMins: Number(slotRows[0]?.duration_mins ?? 30),
      defaultCapacity: Number(slotRows[0]?.max_capacity ?? 1),
      slotCapacityOverrides,
      blockedSlots,
      holidays,
      temporaryClosures,
      operatingHours,
      updatedAt: String(storeRow.updated_at ?? new Date().toISOString()),
    };
  }

  async updateSlotConfig(
    storeId: string,
    staffId: string,
    patch: Parameters<AppointmentRepository['updateSlotConfig']>[2]
  ): Promise<SlotConfig> {
    if (patch.slotCapacityOverrides) {
      for (const key of Object.keys(patch.slotCapacityOverrides)) {
        if (key.includes('|')) {
          throw new ValidationError(
            'Date-specific capacity overrides are not supported by the database schema; use recurring slot rules or block individual slots.'
          );
        }
      }
    }

    try {
      await this.db.rpc('update_studio_slot_calendar', {
        p_store_id: storeId,
        p_staff_id: staffId,
        p_payload: patch,
      });
      return this.getSlotConfig(storeId);
    } catch (rpcErr) {
      const msg = rpcErr instanceof Error ? rpcErr.message : String(rpcErr);
      if (msg.includes('ACTIVE_BOOKING_CONFLICT:')) {
        throw new AppError(409, 'RESOURCE_CONFLICT' as never, msg.split('ACTIVE_BOOKING_CONFLICT:')[1].trim());
      }
      if (msg.includes('Cannot reduce capacity') || msg.includes('Closing time must be') || msg.includes('Closure end date') || msg.includes('Date-specific capacity')) {
        throw new ValidationError(msg);
      }
      if (msg.includes('Studio not found')) {
        throw new NotFoundError('Studio not found.');
      }
      // Fallback only when migration 033 RPC is not yet deployed (PGRST202)
      if (!msg.includes('PGRST202') && !msg.includes('update_studio_slot_calendar')) {
        throw rpcErr;
      }
    }

    const storeRows = await this.db.select<Record<string, unknown>>(
      'store_configurations',
      `id=eq.${encodeURIComponent(storeId)}&limit=1`
    );
    if (!storeRows[0]) throw new NotFoundError('Studio not found.');

    const todayIst = getTodayIst();
    const [activeFutureRows, existingSlots, existingHours] = await Promise.all([
      this.db.select<{ appointment_date: string; time_slot: string }>(
        'appointments',
        `store_id=eq.${encodeURIComponent(storeId)}&appointment_date=gte.${todayIst}&status=in.(pending,confirmed,checked_in,reschedule_proposed)&select=appointment_date,time_slot`
      ),
      this.db.select<Record<string, unknown>>(
        'store_slot_configs',
        `store_id=eq.${encodeURIComponent(storeId)}&day_of_week=is.null&order=time_slot.asc`
      ),
      this.db.select<Record<string, unknown>>(
        'store_operating_hours',
        `store_id=eq.${encodeURIComponent(storeId)}&order=day_of_week.asc`
      ),
    ]);

    const activeCountByDateSlot = new Map<string, number>();
    for (const r of activeFutureRows) {
      const k = `${r.appointment_date}|${r.time_slot}`;
      activeCountByDateSlot.set(k, (activeCountByDateSlot.get(k) ?? 0) + 1);
    }

    const fallbackSlots = [
      '10:30 AM', '11:00 AM', '11:30 AM', '12:30 PM',
      '02:30 PM', '03:30 PM', '04:30 PM', '05:30 PM', '06:30 PM',
    ];
    const targetSlotLabels = existingSlots.length
      ? existingSlots.map((s) => String(s.time_slot))
      : fallbackSlots;

    const toMins = (hhmm: string): number => {
      const [h, m] = hhmm.split(':').map(Number);
      return h * 60 + m;
    };
    const slotToMins = (label: string): number => {
      const m = label.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
      if (!m) return -1;
      let h = Number(m[1]);
      const min = Number(m[2]);
      const p = m[3].toUpperCase();
      if (p === 'PM' && h !== 12) h += 12;
      if (p === 'AM' && h === 12) h = 0;
      return h * 60 + min;
    };

    // --- Validate ALL requested changes before writing ---
    if (typeof patch.defaultCapacity === 'number') {
      for (const [key, count] of activeCountByDateSlot.entries()) {
        const [d, s] = key.split('|');
        if (targetSlotLabels.includes(s) && count > patch.defaultCapacity) {
          throw new ValidationError(
            `Cannot reduce capacity for ${s} on ${d} below ${count} active booking(s).`
          );
        }
      }
    }

    if (patch.slotCapacityOverrides) {
      for (const [slotLabel, cap] of Object.entries(patch.slotCapacityOverrides)) {
        for (const [dateSlot, count] of activeCountByDateSlot.entries()) {
          const [d, s] = dateSlot.split('|');
          if (s === slotLabel && count > cap) {
            throw new ValidationError(
              `Cannot reduce capacity for ${slotLabel} on ${d} below ${count} active booking(s).`
            );
          }
        }
      }
    }

    const defaultOpens = storeId === 'spexsy-kengeri' ? '11:00' : '10:30';
    const defaultCloses = storeId === 'spexsy-kengeri' ? '21:30' : '21:00';
    const hoursMap = new Map(existingHours.map((h) => [Number(h.day_of_week), h]));
    if (patch.operatingHours && patch.operatingHours.length > 0) {
      for (const rule of patch.operatingHours) {
        const prev = hoursMap.get(rule.dayOfWeek);
        const opensAt = rule.opensAt ?? (prev?.opens_at ? String(prev.opens_at).slice(0, 5) : defaultOpens);
        const closesAt = rule.closesAt ?? (prev?.closes_at ? String(prev.closes_at).slice(0, 5) : defaultCloses);
        if (!rule.isClosed && closesAt <= opensAt) {
          throw new ValidationError('Closing time must be after opening time.');
        }
        const dayAppointments = activeFutureRows.filter(
          (r) => getWeekdayFromDateIst(r.appointment_date) === rule.dayOfWeek
        );
        if (rule.isClosed) {
          if (dayAppointments.length > 0 && !patch.confirmActiveConflicts) {
            throw new AppError(
              409,
              'RESOURCE_CONFLICT' as never,
              `Closing this weekday affects ${dayAppointments.length} active upcoming appointment(s). Confirm to proceed without cancelling existing bookings.`
            );
          }
        } else {
          const openM = toMins(opensAt);
          const closeM = toMins(closesAt);
          const outOfRange = dayAppointments.filter((r) => {
            const sm = slotToMins(r.time_slot);
            return sm < openM || sm >= closeM;
          });
          if (outOfRange.length > 0 && !patch.confirmActiveConflicts) {
            throw new AppError(
              409,
              'RESOURCE_CONFLICT' as never,
              `Shortening operating hours affects ${outOfRange.length} active upcoming appointment(s). Confirm to proceed without cancelling existing bookings.`
            );
          }
        }
      }
    }

    if (patch.blockSlot) {
      const { dateIst, timeSlot } = patch.blockSlot;
      const activeAtSlot = activeCountByDateSlot.get(`${dateIst}|${timeSlot}`) ?? 0;
      if (activeAtSlot > 0 && !patch.confirmActiveConflicts) {
        throw new AppError(
          409,
          'RESOURCE_CONFLICT' as never,
          `Slot ${timeSlot} on ${dateIst} has ${activeAtSlot} active booking(s). Confirm to block new bookings without cancelling existing ones.`
        );
      }
    }

    if (patch.addHoliday) {
      const conflicts = activeFutureRows.filter((r) => r.appointment_date === patch.addHoliday!.dateIst).length;
      if (conflicts > 0 && !patch.confirmActiveConflicts) {
        throw new AppError(
          409,
          'RESOURCE_CONFLICT' as never,
          `Date ${patch.addHoliday.dateIst} has ${conflicts} active appointment(s). Confirm holiday without silently cancelling existing bookings.`
        );
      }
    }

    if (patch.addClosure) {
      const { startDateIst, endDateIst } = patch.addClosure;
      if (endDateIst < startDateIst) {
        throw new ValidationError('Closure end date must be on or after start date.');
      }
      const conflicts = activeFutureRows.filter(
        (r) => r.appointment_date >= startDateIst && r.appointment_date <= endDateIst
      ).length;
      if (conflicts > 0 && !patch.confirmActiveConflicts) {
        throw new AppError(
          409,
          'RESOURCE_CONFLICT' as never,
          `Closure range ${startDateIst} to ${endDateIst} has ${conflicts} active appointment(s). Confirm closure without silently cancelling existing bookings.`
        );
      }
    }

    // --- Apply validated writes ---
    if (typeof patch.defaultCapacity === 'number' || typeof patch.slotIntervalMins === 'number') {
      if (existingSlots.length > 0) {
        const prevDefaultCap = Number(existingSlots[0]?.max_capacity ?? 1);
        for (const row of existingSlots) {
          const isCustomCap = Number(row.max_capacity ?? 1) !== prevDefaultCap;
          const nextRowPatch: Record<string, unknown> = {};
          if (typeof patch.defaultCapacity === 'number' && !isCustomCap) {
            nextRowPatch.max_capacity = patch.defaultCapacity;
          }
          if (typeof patch.slotIntervalMins === 'number') {
            nextRowPatch.duration_mins = patch.slotIntervalMins;
          }
          if (Object.keys(nextRowPatch).length > 0) {
            await this.db.update(
              'store_slot_configs',
              `id=eq.${encodeURIComponent(String(row.id))}`,
              nextRowPatch
            );
          }
        }
      } else {
        await this.db.insert(
          'store_slot_configs',
          targetSlotLabels.map((timeSlot) => ({
            id: crypto.randomUUID(),
            store_id: storeId,
            day_of_week: null,
            time_slot: timeSlot,
            duration_mins: patch.slotIntervalMins ?? 30,
            max_capacity: patch.defaultCapacity ?? 1,
            is_active: true,
          })),
          'store_id,day_of_week,time_slot'
        );
      }
    }

    if (patch.slotCapacityOverrides) {
      for (const [slotLabel, cap] of Object.entries(patch.slotCapacityOverrides)) {
        await this.db.insert(
          'store_slot_configs',
          {
            id: crypto.randomUUID(),
            store_id: storeId,
            day_of_week: null,
            time_slot: slotLabel,
            duration_mins: patch.slotIntervalMins ?? 30,
            max_capacity: Math.max(1, cap),
            is_active: cap > 0,
          },
          'store_id,day_of_week,time_slot'
        );
      }
    }

    if (patch.operatingHours && patch.operatingHours.length > 0) {
      for (const rule of patch.operatingHours) {
        await this.db.insert(
          'store_operating_hours',
          {
            id: crypto.randomUUID(),
            store_id: storeId,
            day_of_week: rule.dayOfWeek,
            opens_at: rule.isClosed ? null : (rule.opensAt ?? defaultOpens),
            closes_at: rule.isClosed ? null : (rule.closesAt ?? defaultCloses),
            is_closed: rule.isClosed,
          },
          'store_id,day_of_week'
        );
      }
    }

    if (patch.blockSlot) {
      const { dateIst, timeSlot, reason } = patch.blockSlot;
      await this.db.insert(
        'store_blocked_slots',
        {
          id: crypto.randomUUID(),
          store_id: storeId,
          blocked_date: dateIst,
          time_slot: timeSlot,
          reason: reason ?? null,
          blocked_by_staff_id: staffId,
        },
        'store_id,blocked_date,time_slot'
      );
    }

    if (patch.unblockSlotId) {
      await this.db.delete(
        'store_blocked_slots',
        `id=eq.${encodeURIComponent(patch.unblockSlotId)}&store_id=eq.${encodeURIComponent(storeId)}`
      );
    }

    if (patch.addHoliday) {
      await this.db.insert('store_holidays_and_closures', {
        id: crypto.randomUUID(),
        store_id: storeId,
        closure_date: patch.addHoliday.dateIst,
        end_date: patch.addHoliday.dateIst,
        closure_type: 'holiday',
        reason: patch.addHoliday.reason,
        is_active: true,
        created_by_staff_id: staffId,
      });
    }

    if (patch.removeHolidayId) {
      await this.db.delete(
        'store_holidays_and_closures',
        `id=eq.${encodeURIComponent(patch.removeHolidayId)}&store_id=eq.${encodeURIComponent(storeId)}`
      );
    }

    if (patch.addClosure) {
      await this.db.insert('store_holidays_and_closures', {
        id: crypto.randomUUID(),
        store_id: storeId,
        closure_date: patch.addClosure.startDateIst,
        end_date: patch.addClosure.endDateIst,
        closure_type: 'temporary_closure',
        reason: patch.addClosure.reason,
        is_active: true,
        created_by_staff_id: staffId,
      });
    }

    if (patch.removeClosureId) {
      await this.db.delete(
        'store_holidays_and_closures',
        `id=eq.${encodeURIComponent(patch.removeClosureId)}&store_id=eq.${encodeURIComponent(storeId)}`
      );
    }

    await this.db.insert('staff_activity_logs', {
      staff_id: staffId,
      store_id: storeId,
      activity_type: 'SLOT_CALENDAR_UPDATED',
      summary: `Updated slot & calendar configuration for ${storeId}`,
      metadata: {
        storeId,
        updatedKeys: Object.keys(patch).filter((k) => k !== 'storeId' && k !== 'confirmActiveConflicts'),
      },
    });

    return this.getSlotConfig(storeId);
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
