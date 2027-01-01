import crypto from 'node:crypto';
import { STUDIO_SERVICES } from '../../../src/data/storesData.js';
import type {
  PublicAppointmentService,
  PublicStore,
  StoreAvailabilityResult,
} from '../../../shared/contracts/api.js';
import type {
  AppointmentStatus,
  AppointmentSummary,
  CreateAppointmentInput,
  CustomerRescheduleInput,
  OperatingHourRule,
  PublicAppointment,
  SlotConfig,
  StaffAppointment,
  StaffProposeRescheduleInput,
} from '../../../shared/contracts/appointments.js';
import { AppError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import { getTodayIst, getWeekdayFromDateIst } from '../../../shared/utils/dateIst.js';
import type { AppointmentRepository } from '../interfaces/index.js';

const ACTIVE_SLOT_STATUSES = new Set<AppointmentStatus>([
  'PENDING',
  'CONFIRMED',
  'RESCHEDULE_PROPOSED',
  'CHECKED_IN',
]);

function getIstNow(): { dateIst: string; minutesFromMidnight: number } {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }
  const dateIst = `${map.year}-${map.month}-${map.day}`;
  const hour = Number(map.hour === '24' ? '0' : map.hour);
  const minute = Number(map.minute);
  return { dateIst, minutesFromMidnight: hour * 60 + minute };
}

function parseTimeSlotToMinutes(timeSlot: string): number {
  const match = timeSlot.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) {
    const h24 = timeSlot.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!h24) return -1;
    return Number(h24[1]) * 60 + Number(h24[2]);
  }
  let hour = Number(match[1]);
  const min = Number(match[2]);
  const period = match[3].toUpperCase();
  if (period === 'PM' && hour !== 12) hour += 12;
  if (period === 'AM' && hour === 12) hour = 0;
  return hour * 60 + min;
}

function formatMinutesToSlot(totalMins: number): string {
  const h24 = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
}

function generateReference(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = crypto.randomBytes(8);
  for (let i = 0; i < 8; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `SPX-APT-${suffix}`;
}

export class MemoryAppointmentRepository implements AppointmentRepository {
  private readonly services: PublicAppointmentService[];
  private readonly appointments = new Map<string, StaffAppointment>();
  private readonly slotConfigs = new Map<string, SlotConfig>();

  constructor() {
    this.services = STUDIO_SERVICES.filter((s) => s.active).map((s) => ({
      id: s.id,
      name: s.name,
      durationMins: s.durationMins,
      summary: s.summary,
      inStoreOnly: s.inStoreOnly,
    }));

    const nowIso = new Date().toISOString();
    this.slotConfigs.set('spexsy-kengeri', {
      storeId: 'spexsy-kengeri',
      storeName: 'SPEXSY Kengeri',
      openTime: '11:00',
      closeTime: '21:30',
      slotIntervalMins: 30,
      defaultCapacity: 2,
      slotCapacityOverrides: {},
      blockedSlots: [],
      holidays: [],
      temporaryClosures: [],
      updatedAt: nowIso,
    });

    this.slotConfigs.set('spexsy-mallathalli', {
      storeId: 'spexsy-mallathalli',
      storeName: 'SPEXSY Mallathalli',
      openTime: '10:30',
      closeTime: '21:00',
      slotIntervalMins: 30,
      defaultCapacity: 2,
      slotCapacityOverrides: {},
      blockedSlots: [],
      holidays: [],
      temporaryClosures: [],
      updatedAt: nowIso,
    });
  }

  async listServices(): Promise<PublicAppointmentService[]> {
    return this.services;
  }

  async findServiceById(serviceId: string): Promise<PublicAppointmentService | null> {
    return this.services.find((s) => s.id === serviceId) || null;
  }

  private getOrCreateConfig(storeId: string, storeName?: string): SlotConfig {
    let config = this.slotConfigs.get(storeId);
    if (!config) {
      config = {
        storeId,
        storeName: storeName || storeId,
        openTime: '10:30',
        closeTime: '21:00',
        slotIntervalMins: 30,
        defaultCapacity: 2,
        slotCapacityOverrides: {},
        blockedSlots: [],
        holidays: [],
        temporaryClosures: [],
        updatedAt: new Date().toISOString(),
      };
      this.slotConfigs.set(storeId, config);
    }
    return config;
  }

  private generateTimeSlotsForConfig(config: SlotConfig, dateIst?: string): string[] {
    const dayRule = dateIst
      ? config.operatingHours?.find((h) => h.dayOfWeek === getWeekdayFromDateIst(dateIst))
      : undefined;
    const openMins = parseTimeSlotToMinutes(dayRule?.opensAt ?? config.openTime);
    const closeMins = parseTimeSlotToMinutes(dayRule?.closesAt ?? config.closeTime);
    const interval = Math.max(15, config.slotIntervalMins || 30);
    const slots: string[] = [];
    // Last slot starts at least 30 mins before close
    for (let m = openMins; m <= closeMins - 30; m += interval) {
      slots.push(formatMinutesToSlot(m));
    }
    return slots;
  }

  private isDateClosed(config: SlotConfig, dateIst: string): string | null {
    const dow = getWeekdayFromDateIst(dateIst);
    const dayRule = config.operatingHours?.find((h) => h.dayOfWeek === dow);
    if (dayRule?.isClosed) return 'Studio is closed on this weekday.';
    const holiday = config.holidays.find((h) => h.dateIst === dateIst);
    if (holiday) return `Store holiday: ${holiday.reason}`;
    const closure = config.temporaryClosures.find(
      (c) => dateIst >= c.startDateIst && dateIst <= c.endDateIst
    );
    if (closure) return `Temporary closure: ${closure.reason}`;
    return null;
  }

  private getSlotCapacity(config: SlotConfig, dateIst: string, timeSlot: string): number {
    const dateKey = `${dateIst}|${timeSlot}`;
    if (dateKey in config.slotCapacityOverrides) {
      return config.slotCapacityOverrides[dateKey];
    }
    if (timeSlot in config.slotCapacityOverrides) {
      return config.slotCapacityOverrides[timeSlot];
    }
    return config.defaultCapacity;
  }

  private countBookedInSlot(
    storeId: string,
    dateIst: string,
    timeSlot: string,
    excludeAppointmentId?: string
  ): number {
    let count = 0;
    for (const apt of this.appointments.values()) {
      if (apt.id === excludeAppointmentId) continue;
      if (
        apt.storeId === storeId &&
        apt.dateIst === dateIst &&
        apt.timeSlot === timeSlot &&
        ACTIVE_SLOT_STATUSES.has(apt.status)
      ) {
        count += 1;
      }
    }
    return count;
  }

  private assertSlotBookable(
    store: PublicStore,
    dateIst: string,
    timeSlot: string,
    excludeAppointmentId?: string
  ): void {
    const istNow = getIstNow();
    if (dateIst < istNow.dateIst) {
      throw new ValidationError('Cannot book an appointment in the past.');
    }

    const slotMins = parseTimeSlotToMinutes(timeSlot);
    if (slotMins < 0) {
      throw new ValidationError('Invalid time slot format.');
    }

    if (dateIst === istNow.dateIst && slotMins <= istNow.minutesFromMidnight) {
      throw new ValidationError('Cannot book a time slot that has already passed today.');
    }

    const config = this.getOrCreateConfig(store.id, store.name);
    const closedReason = this.isDateClosed(config, dateIst);
    if (closedReason) {
      throw new AppError(409, 'RESOURCE_CONFLICT' as never, closedReason);
    }

    const validSlots = this.generateTimeSlotsForConfig(config, dateIst);
    if (!validSlots.includes(timeSlot)) {
      throw new ValidationError('Selected time slot is outside store hours.');
    }

    const blocked = config.blockedSlots.find(
      (b) => b.dateIst === dateIst && b.timeSlot === timeSlot
    );
    if (blocked) {
      throw new AppError(409, 'RESOURCE_CONFLICT' as never,
        blocked.reason ? `Slot blocked: ${blocked.reason}` : 'This time slot is blocked by the store.'
      );
    }

    const capacity = this.getSlotCapacity(config, dateIst, timeSlot);
    const booked = this.countBookedInSlot(store.id, dateIst, timeSlot, excludeAppointmentId);
    if (booked >= capacity) {
      throw new AppError(409, 'RESOURCE_CONFLICT' as never, 'This time slot is already at full capacity.');
    }
  }

  async getSyntheticAvailability(
    store: PublicStore,
    dateIst: string,
    serviceId: string | null
  ): Promise<StoreAvailabilityResult> {
    const config = this.getOrCreateConfig(store.id, store.name);
    const closedReason = this.isDateClosed(config, dateIst);
    const istNow = getIstNow();
    const validSlots = this.generateTimeSlotsForConfig(config, dateIst);

    const slots = validSlots.map((timeSlot) => {
      const slotMins = parseTimeSlotToMinutes(timeSlot);
      const isPast =
        dateIst < istNow.dateIst ||
        (dateIst === istNow.dateIst && slotMins <= istNow.minutesFromMidnight);
      const isBlocked = config.blockedSlots.some(
        (b) => b.dateIst === dateIst && b.timeSlot === timeSlot
      );
      const capacity = this.getSlotCapacity(config, dateIst, timeSlot);
      const booked = this.countBookedInSlot(store.id, dateIst, timeSlot);
      const remainingCapacity =
        closedReason || isPast || isBlocked ? 0 : Math.max(0, capacity - booked);

      return {
        timeSlot,
        available: remainingCapacity > 0,
        capacity,
        remainingCapacity,
      };
    });

    return {
      storeId: store.id,
      storeSlug: store.slug,
      serviceId,
      dateIst,
      timezone: 'Asia/Kolkata',
      isDevelopmentFixture: true,
      note: closedReason || 'Live development store slot availability.',
      slots,
    };
  }

  private toPublicAppointment(apt: StaffAppointment): PublicAppointment {
    const { customerName: _cn, customerPhone: _cp, customerEmail: _ce, ...pub } = apt;
    return {
      ...pub,
      history: [...pub.history],
    };
  }

  async createAppointment(
    customer: { id: string; name: string; phone: string; email?: string },
    store: PublicStore,
    input: CreateAppointmentInput
  ): Promise<PublicAppointment> {
    const service = await this.findServiceById(input.serviceId);
    if (!service) {
      throw new NotFoundError('Appointment service not found.');
    }

    this.assertSlotBookable(store, input.dateIst, input.timeSlot);

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const appointment: StaffAppointment = {
      id,
      reference: generateReference(),
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      customerEmail: customer.email,
      storeId: store.id,
      storeName: store.name,
      storeSlug: store.slug,
      serviceId: service.id,
      serviceName: service.name,
      durationMins: service.durationMins,
      dateIst: input.dateIst,
      timeSlot: input.timeSlot,
      status: 'PENDING',
      customerNotes: input.customerNotes?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
      history: [
        {
          id: crypto.randomUUID(),
          status: 'PENDING',
          changedByRole: 'customer',
          changedById: customer.id,
          note: 'Appointment request submitted; awaiting staff confirmation.',
          createdAt: now,
        },
      ],
    };

    this.appointments.set(id, appointment);
    return this.toPublicAppointment(appointment);
  }

  async listCustomerAppointments(customerId: string): Promise<PublicAppointment[]> {
    return Array.from(this.appointments.values())
      .filter((a) => a.customerId === customerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((a) => this.toPublicAppointment(a));
  }

  async findCustomerAppointmentById(
    customerId: string,
    appointmentId: string
  ): Promise<PublicAppointment | null> {
    const apt = this.appointments.get(appointmentId);
    if (!apt || apt.customerId !== customerId) return null;
    return this.toPublicAppointment(apt);
  }

  async rescheduleCustomerAppointment(
    customerId: string,
    appointmentId: string,
    store: PublicStore,
    input: CustomerRescheduleInput
  ): Promise<PublicAppointment> {
    const apt = this.appointments.get(appointmentId);
    if (!apt || apt.customerId !== customerId) {
      throw new NotFoundError('Appointment not found.');
    }
    if (!['PENDING', 'CONFIRMED', 'RESCHEDULE_PROPOSED'].includes(apt.status)) {
      throw new AppError(409, 'RESOURCE_CONFLICT' as never, `Cannot reschedule an appointment with status ${apt.status}.`);
    }

    this.assertSlotBookable(store, input.dateIst, input.timeSlot, apt.id);

    const now = new Date().toISOString();
    apt.dateIst = input.dateIst;
    apt.timeSlot = input.timeSlot;
    apt.proposedDateIst = undefined;
    apt.proposedTimeSlot = undefined;
    apt.status = 'PENDING';
    apt.updatedAt = now;
    apt.history.push({
      id: crypto.randomUUID(),
      status: 'PENDING',
      changedByRole: 'customer',
      changedById: customerId,
      note: input.note?.trim() || 'Customer requested reschedule; awaiting staff confirmation.',
      createdAt: now,
    });

    return this.toPublicAppointment(apt);
  }

  async acceptProposedReschedule(
    customerId: string,
    appointmentId: string,
    store: PublicStore
  ): Promise<PublicAppointment> {
    const apt = this.appointments.get(appointmentId);
    if (!apt || apt.customerId !== customerId) {
      throw new NotFoundError('Appointment not found.');
    }
    if (apt.status !== 'RESCHEDULE_PROPOSED' || !apt.proposedDateIst || !apt.proposedTimeSlot) {
      throw new AppError(409, 'RESOURCE_CONFLICT' as never, 'No proposed reschedule is available to accept.');
    }

    this.assertSlotBookable(store, apt.proposedDateIst, apt.proposedTimeSlot, apt.id);

    const now = new Date().toISOString();
    apt.dateIst = apt.proposedDateIst;
    apt.timeSlot = apt.proposedTimeSlot;
    apt.proposedDateIst = undefined;
    apt.proposedTimeSlot = undefined;
    apt.status = 'CONFIRMED';
    apt.updatedAt = now;
    apt.history.push({
      id: crypto.randomUUID(),
      status: 'CONFIRMED',
      changedByRole: 'customer',
      changedById: customerId,
      note: 'Customer accepted proposed reschedule.',
      createdAt: now,
    });

    return this.toPublicAppointment(apt);
  }

  async cancelCustomerAppointment(
    customerId: string,
    appointmentId: string,
    reason?: string
  ): Promise<PublicAppointment> {
    const apt = this.appointments.get(appointmentId);
    if (!apt || apt.customerId !== customerId) {
      throw new NotFoundError('Appointment not found.');
    }
    if (!['PENDING', 'CONFIRMED', 'RESCHEDULE_PROPOSED'].includes(apt.status)) {
      throw new AppError(409, 'RESOURCE_CONFLICT' as never, `Cannot cancel an appointment with status ${apt.status}.`);
    }

    const now = new Date().toISOString();
    apt.status = 'CANCELLED';
    apt.cancelReason = reason?.trim() || 'Cancelled by customer.';
    apt.updatedAt = now;
    apt.history.push({
      id: crypto.randomUUID(),
      status: 'CANCELLED',
      changedByRole: 'customer',
      changedById: customerId,
      note: apt.cancelReason,
      createdAt: now,
    });

    return this.toPublicAppointment(apt);
  }

  async listStaffAppointments(options: {
    allowedStoreIds: string[];
    storeId?: string;
    status?: AppointmentStatus;
    dateIst?: string;
    search?: string;
  }): Promise<{ items: StaffAppointment[]; summary: AppointmentSummary }> {
    const allowedSet = new Set(options.allowedStoreIds);
    const storeScoped = Array.from(this.appointments.values()).filter((a) =>
      allowedSet.has(a.storeId)
    );

    const todayIst = getIstNow().dateIst;
    const summary: AppointmentSummary = {
      total: storeScoped.length,
      pending: 0,
      confirmed: 0,
      rescheduleProposed: 0,
      checkedIn: 0,
      completed: 0,
      declined: 0,
      cancelled: 0,
      noShow: 0,
      todayCount: 0,
    };

    for (const apt of storeScoped) {
      if (apt.dateIst === todayIst) summary.todayCount += 1;
      switch (apt.status) {
        case 'PENDING':
          summary.pending += 1;
          break;
        case 'CONFIRMED':
          summary.confirmed += 1;
          break;
        case 'RESCHEDULE_PROPOSED':
          summary.rescheduleProposed += 1;
          break;
        case 'CHECKED_IN':
          summary.checkedIn += 1;
          break;
        case 'COMPLETED':
          summary.completed += 1;
          break;
        case 'DECLINED':
          summary.declined += 1;
          break;
        case 'CANCELLED':
          summary.cancelled += 1;
          break;
        case 'NO_SHOW':
          summary.noShow += 1;
          break;
      }
    }

    const q = options.search?.trim().toLowerCase();
    const items = storeScoped
      .filter((a) => {
        if (options.storeId && a.storeId !== options.storeId) return false;
        if (options.status && a.status !== options.status) return false;
        if (options.dateIst && a.dateIst !== options.dateIst) return false;
        if (q) {
          const hay = `${a.reference} ${a.customerName} ${a.customerPhone} ${a.serviceName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((a) => ({ ...a, history: [...a.history] }));

    return { items, summary };
  }

  async findStaffAppointmentById(
    appointmentId: string,
    allowedStoreIds: string[]
  ): Promise<StaffAppointment | null> {
    const apt = this.appointments.get(appointmentId);
    if (!apt || !allowedStoreIds.includes(apt.storeId)) return null;
    return { ...apt, history: [...apt.history] };
  }

  async transitionStaffAppointment(
    appointmentId: string,
    allowedStoreIds: string[],
    staffId: string,
    action: 'approve' | 'decline' | 'propose_reschedule' | 'check_in' | 'complete' | 'no_show' | 'cancel',
    payload?: {
      staffNotes?: string;
      declineReason?: string;
      cancelReason?: string;
      reschedule?: StaffProposeRescheduleInput;
    }
  ): Promise<StaffAppointment> {
    const apt = this.appointments.get(appointmentId);
    if (!apt || !allowedStoreIds.includes(apt.storeId)) {
      throw new NotFoundError('Appointment not found for your store.');
    }

    const now = new Date().toISOString();
    let nextStatus: AppointmentStatus;
    let note = payload?.staffNotes?.trim();

    switch (action) {
      case 'approve':
        if (!['PENDING', 'RESCHEDULE_PROPOSED'].includes(apt.status)) {
          throw new AppError(409, 'RESOURCE_CONFLICT' as never, `Cannot approve from ${apt.status}.`);
        }
        nextStatus = 'CONFIRMED';
        note = note || 'Appointment confirmed by studio staff.';
        break;
      case 'decline':
        if (!['PENDING', 'RESCHEDULE_PROPOSED'].includes(apt.status)) {
          throw new AppError(409, 'RESOURCE_CONFLICT' as never, `Cannot decline from ${apt.status}.`);
        }
        nextStatus = 'DECLINED';
        apt.declineReason = payload?.declineReason?.trim() || 'Declined by studio staff.';
        note = note || apt.declineReason;
        break;
      case 'propose_reschedule':
        if (!['PENDING', 'CONFIRMED'].includes(apt.status)) {
          throw new AppError(409, 'RESOURCE_CONFLICT' as never, `Cannot propose reschedule from ${apt.status}.`);
        }
        if (!payload?.reschedule?.proposedDateIst || !payload?.reschedule?.proposedTimeSlot) {
          throw new ValidationError('Proposed date and time slot are required.');
        }
        nextStatus = 'RESCHEDULE_PROPOSED';
        apt.proposedDateIst = payload.reschedule.proposedDateIst;
        apt.proposedTimeSlot = payload.reschedule.proposedTimeSlot;
        note =
          note ||
          `Proposed new slot: ${apt.proposedDateIst} at ${apt.proposedTimeSlot}.`;
        break;
      case 'check_in':
        if (apt.status !== 'CONFIRMED') {
          throw new AppError(409, 'RESOURCE_CONFLICT' as never, `Cannot check in from ${apt.status}.`);
        }
        nextStatus = 'CHECKED_IN';
        note = note || 'Customer checked in at studio.';
        break;
      case 'complete':
        if (!['CHECKED_IN', 'CONFIRMED'].includes(apt.status)) {
          throw new AppError(409, 'RESOURCE_CONFLICT' as never, `Cannot complete from ${apt.status}.`);
        }
        nextStatus = 'COMPLETED';
        note = note || 'Appointment completed.';
        break;
      case 'no_show':
        if (apt.status !== 'CONFIRMED') {
          throw new AppError(409, 'RESOURCE_CONFLICT' as never, `Cannot mark no-show from ${apt.status}.`);
        }
        nextStatus = 'NO_SHOW';
        note = note || 'Customer did not arrive for confirmed appointment.';
        break;
      case 'cancel':
        if (!['PENDING', 'CONFIRMED', 'RESCHEDULE_PROPOSED'].includes(apt.status)) {
          throw new AppError(409, 'RESOURCE_CONFLICT' as never, `Cannot cancel from ${apt.status}.`);
        }
        nextStatus = 'CANCELLED';
        apt.cancelReason = payload?.cancelReason?.trim() || 'Cancelled by studio staff.';
        note = note || apt.cancelReason;
        break;
    }

    apt.status = nextStatus;
    if (payload?.staffNotes?.trim()) {
      apt.staffNotes = payload.staffNotes.trim();
    }
    apt.updatedAt = now;
    apt.history.push({
      id: crypto.randomUUID(),
      status: nextStatus,
      changedByRole: 'staff',
      changedById: staffId,
      note,
      createdAt: now,
    });

    return { ...apt, history: [...apt.history] };
  }

  async getSlotConfig(storeId: string): Promise<SlotConfig> {
    const config = this.getOrCreateConfig(storeId);
    const operatingHours: OperatingHourRule[] =
      config.operatingHours ??
      Array.from({ length: 7 }, (_, day) => ({
        dayOfWeek: day,
        opensAt: config.openTime,
        closesAt: config.closeTime,
        isClosed: false,
      }));
    return {
      ...config,
      slotCapacityOverrides: { ...config.slotCapacityOverrides },
      blockedSlots: [...config.blockedSlots],
      holidays: [...config.holidays],
      temporaryClosures: [...config.temporaryClosures],
      operatingHours: operatingHours.map((h) => ({ ...h })),
    };
  }

  async updateSlotConfig(
    storeId: string,
    staffId: string,
    patch: {
      defaultCapacity?: number;
      slotIntervalMins?: number;
      openTime?: string;
      closeTime?: string;
      slotCapacityOverrides?: Record<string, number>;
      blockSlot?: { dateIst: string; timeSlot: string; reason?: string };
      unblockSlotId?: string;
      addHoliday?: { dateIst: string; reason: string };
      removeHolidayId?: string;
      addClosure?: { startDateIst: string; endDateIst: string; reason: string };
      removeClosureId?: string;
      operatingHours?: Array<{
        dayOfWeek: number;
        opensAt?: string;
        closesAt?: string;
        isClosed: boolean;
      }>;
      confirmActiveConflicts?: boolean;
    }
  ): Promise<SlotConfig> {
    const config = this.getOrCreateConfig(storeId);
    const now = new Date().toISOString();
    const todayIst = getIstNow().dateIst;
    const activeFuture = [...this.appointments.values()].filter(
      (a) => a.storeId === storeId && a.dateIst >= todayIst && ACTIVE_SLOT_STATUSES.has(a.status)
    );

    const toMins = (hhmm: string): number => {
      const [h, m] = hhmm.split(':').map(Number);
      return h * 60 + m;
    };

    // --- PHASE 1: Validate all requested changes before mutating config (atomic) ---
    if (typeof patch.defaultCapacity === 'number' && patch.defaultCapacity >= 1) {
      for (const apt of activeFuture) {
        const hasOverride =
          `${apt.dateIst}|${apt.timeSlot}` in config.slotCapacityOverrides ||
          apt.timeSlot in config.slotCapacityOverrides;
        if (!hasOverride) {
          const booked = this.countBookedInSlot(storeId, apt.dateIst, apt.timeSlot);
          if (booked > patch.defaultCapacity) {
            throw new ValidationError(
              `Cannot reduce capacity for ${apt.timeSlot} on ${apt.dateIst} below ${booked} active booking(s).`
            );
          }
        }
      }
    }

    if (patch.slotCapacityOverrides) {
      for (const [key, cap] of Object.entries(patch.slotCapacityOverrides)) {
        const slotLabel = key.includes('|') ? key.split('|')[1] : key;
        const scopedDate = key.includes('|') ? key.split('|')[0] : null;
        for (const apt of activeFuture) {
          if (apt.timeSlot === slotLabel && (!scopedDate || apt.dateIst === scopedDate)) {
            const booked = this.countBookedInSlot(storeId, apt.dateIst, apt.timeSlot);
            if (booked > cap) {
              throw new ValidationError(
                `Cannot reduce capacity for ${slotLabel} on ${apt.dateIst} below ${booked} active booking(s).`
              );
            }
          }
        }
      }
    }

    const baseHours =
      config.operatingHours ??
      Array.from({ length: 7 }, (_, day) => ({
        dayOfWeek: day,
        opensAt: config.openTime,
        closesAt: config.closeTime,
        isClosed: false,
      }));

    if (patch.operatingHours && patch.operatingHours.length > 0) {
      for (const rule of patch.operatingHours) {
        const prev = baseHours.find((h) => h.dayOfWeek === rule.dayOfWeek);
        const opensAt = rule.opensAt ?? prev?.opensAt ?? config.openTime;
        const closesAt = rule.closesAt ?? prev?.closesAt ?? config.closeTime;
        if (!rule.isClosed && closesAt <= opensAt) {
          throw new ValidationError('Closing time must be after opening time.');
        }
        const dayAppointments = activeFuture.filter(
          (a) => getWeekdayFromDateIst(a.dateIst) === rule.dayOfWeek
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
          const outOfRange = dayAppointments.filter((a) => {
            const slotM = parseTimeSlotToMinutes(a.timeSlot);
            return slotM < openM || slotM >= closeM;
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
      const conflicts = this.countBookedInSlot(storeId, patch.blockSlot.dateIst, patch.blockSlot.timeSlot);
      if (conflicts > 0 && !patch.confirmActiveConflicts) {
        throw new AppError(
          409,
          'RESOURCE_CONFLICT' as never,
          `Slot ${patch.blockSlot.timeSlot} on ${patch.blockSlot.dateIst} has ${conflicts} active booking(s). Confirm to block new bookings without cancelling existing ones.`
        );
      }
    }

    if (patch.addHoliday) {
      const conflicts = activeFuture.filter((a) => a.dateIst === patch.addHoliday!.dateIst).length;
      if (conflicts > 0 && !patch.confirmActiveConflicts) {
        throw new AppError(
          409,
          'RESOURCE_CONFLICT' as never,
          `Date ${patch.addHoliday.dateIst} has ${conflicts} active appointment(s). Confirm holiday without silently cancelling existing bookings.`
        );
      }
    }

    if (patch.addClosure) {
      if (patch.addClosure.endDateIst < patch.addClosure.startDateIst) {
        throw new ValidationError('Closure end date must be on or after start date.');
      }
      const conflicts = activeFuture.filter(
        (a) =>
          a.dateIst >= patch.addClosure!.startDateIst && a.dateIst <= patch.addClosure!.endDateIst
      ).length;
      if (conflicts > 0 && !patch.confirmActiveConflicts) {
        throw new AppError(
          409,
          'RESOURCE_CONFLICT' as never,
          `Closure range ${patch.addClosure.startDateIst} to ${patch.addClosure.endDateIst} has ${conflicts} active appointment(s). Confirm closure without silently cancelling existing bookings.`
        );
      }
    }

    // --- PHASE 2: Apply validated mutations ---
    if (typeof patch.defaultCapacity === 'number' && patch.defaultCapacity >= 1) {
      config.defaultCapacity = patch.defaultCapacity;
    }
    if (typeof patch.slotIntervalMins === 'number' && patch.slotIntervalMins >= 15) {
      config.slotIntervalMins = patch.slotIntervalMins;
    }
    if (patch.openTime) config.openTime = patch.openTime;
    if (patch.closeTime) config.closeTime = patch.closeTime;
    if (patch.slotCapacityOverrides) {
      config.slotCapacityOverrides = {
        ...config.slotCapacityOverrides,
        ...patch.slotCapacityOverrides,
      };
    }
    if (patch.operatingHours && patch.operatingHours.length > 0) {
      const current = baseHours.map((h) => ({ ...h }));
      for (const rule of patch.operatingHours) {
        const idx = current.findIndex((h) => h.dayOfWeek === rule.dayOfWeek);
        const nextRule: OperatingHourRule = {
          dayOfWeek: rule.dayOfWeek,
          opensAt: rule.opensAt ?? current[idx]?.opensAt ?? config.openTime,
          closesAt: rule.closesAt ?? current[idx]?.closesAt ?? config.closeTime,
          isClosed: rule.isClosed,
        };
        if (idx >= 0) current[idx] = nextRule;
        else current.push(nextRule);
      }
      config.operatingHours = current.sort((a, b) => a.dayOfWeek - b.dayOfWeek);
    }
    if (patch.blockSlot) {
      const exists = config.blockedSlots.some(
        (b) => b.dateIst === patch.blockSlot!.dateIst && b.timeSlot === patch.blockSlot!.timeSlot
      );
      if (!exists) {
        config.blockedSlots.push({
          id: crypto.randomUUID(),
          dateIst: patch.blockSlot.dateIst,
          timeSlot: patch.blockSlot.timeSlot,
          reason: patch.blockSlot.reason,
          createdByStaffId: staffId,
          createdAt: now,
        });
      }
    }
    if (patch.unblockSlotId) {
      config.blockedSlots = config.blockedSlots.filter((b) => b.id !== patch.unblockSlotId);
    }
    if (patch.addHoliday) {
      config.holidays.push({
        id: crypto.randomUUID(),
        dateIst: patch.addHoliday.dateIst,
        reason: patch.addHoliday.reason,
        createdByStaffId: staffId,
        createdAt: now,
      });
    }
    if (patch.removeHolidayId) {
      config.holidays = config.holidays.filter((h) => h.id !== patch.removeHolidayId);
    }
    if (patch.addClosure) {
      config.temporaryClosures.push({
        id: crypto.randomUUID(),
        startDateIst: patch.addClosure.startDateIst,
        endDateIst: patch.addClosure.endDateIst,
        reason: patch.addClosure.reason,
        createdByStaffId: staffId,
        createdAt: now,
      });
    }
    if (patch.removeClosureId) {
      config.temporaryClosures = config.temporaryClosures.filter((c) => c.id !== patch.removeClosureId);
    }

    config.updatedAt = now;
    return this.getSlotConfig(storeId);
  }
}
