import crypto from 'node:crypto';
import type { AppointmentRepository } from '../interfaces/index.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseAppointmentRepository implements AppointmentRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  async listServices() {
    return this.db.select('appointment_services', 'order=sort_order.asc') as never;
  }

  async findServiceById(serviceId: string) {
    const rows = await this.db.select(
      'appointment_services',
      `id=eq.${encodeURIComponent(serviceId)}&limit=1`
    );
    return (rows[0] ?? null) as never;
  }

  async getSyntheticAvailability(store: { id: string }, dateIst: string, serviceId: string | null) {
    return { storeId: store.id, dateIst, serviceId, slots: [] } as never;
  }

  async createAppointment(
    customer: { id: string; name: string; phone: string; email?: string },
    store: { id: string },
    input: Parameters<AppointmentRepository['createAppointment']>[2]
  ) {
    const appointmentId = await this.db.rpc<string>('book_appointment_atomic', {
      p_customer_id: customer.id,
      p_service_id: input.serviceId,
      p_store_id: store.id,
      p_appointment_date: input.dateIst,
      p_time_slot: input.timeSlot,
      p_customer_name: customer.name,
      p_mobile_number: customer.phone,
      p_email: customer.email ?? null,
      p_notes: (input as { customerNote?: string }).customerNote ?? null,
      p_trial_frame_ids: (input as { trialFrameIds?: string[] }).trialFrameIds ?? [],
    });
    const rows = await this.db.select<Record<string, unknown>>(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&limit=1`
    );
    return (rows[0] ?? null) as never;
  }

  async listCustomerAppointments(customerId: string) {
    return this.db.select(
      'appointments',
      `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
    ) as never;
  }

  async findCustomerAppointmentById(customerId: string, appointmentId: string) {
    const rows = await this.db.select(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&customer_id=eq.${encodeURIComponent(customerId)}&limit=1`
    );
    return (rows[0] ?? null) as never;
  }

  async rescheduleCustomerAppointment(
    customerId: string,
    appointmentId: string,
    _store: unknown,
    input: unknown
  ) {
    const rows = await this.db.update(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&customer_id=eq.${encodeURIComponent(customerId)}`,
      { ...(input as Record<string, unknown>), status: 'PENDING', updated_at: new Date().toISOString() }
    );
    return rows[0] as never;
  }

  async acceptProposedReschedule(customerId: string, appointmentId: string, _store: unknown) {
    const rows = await this.db.update(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&customer_id=eq.${encodeURIComponent(customerId)}`,
      { status: 'CONFIRMED', updated_at: new Date().toISOString() }
    );
    return rows[0] as never;
  }

  async cancelCustomerAppointment(customerId: string, appointmentId: string, reason?: string) {
    const rows = await this.db.update(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&customer_id=eq.${encodeURIComponent(customerId)}`,
      { status: 'CANCELLED', cancellation_reason: reason ?? null, updated_at: new Date().toISOString() }
    );
    return rows[0] as never;
  }

  async listStaffAppointments(_options: unknown) {
    const items = await this.db.select('appointments', 'order=created_at.desc');
    return { items, summary: { total: items.length } } as never;
  }

  async findStaffAppointmentById(appointmentId: string, _allowedStoreIds: string[]) {
    const rows = await this.db.select(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}&limit=1`
    );
    return (rows[0] ?? null) as never;
  }

  async transitionStaffAppointment(
    appointmentId: string,
    _allowedStoreIds: string[],
    staffId: string,
    action: string
  ) {
    const statusMap: Record<string, string> = {
      approve: 'CONFIRMED',
      decline: 'DECLINED',
      propose_reschedule: 'RESCHEDULE_PROPOSED',
      check_in: 'CHECKED_IN',
      complete: 'COMPLETED',
      no_show: 'NO_SHOW',
      cancel: 'CANCELLED',
    };
    const rows = await this.db.update(
      'appointments',
      `id=eq.${encodeURIComponent(appointmentId)}`,
      { status: statusMap[action] ?? 'PENDING', acted_by_staff_id: staffId, updated_at: new Date().toISOString() }
    );
    return rows[0] as never;
  }

  async getSlotConfig(_storeId: string) {
    return {} as never;
  }

  async updateSlotConfig(_storeId: string, _patch: unknown) {
    return {} as never;
  }

  async getStaffSlotRules(_storeId: string) {
    return [] as never;
  }

  async upsertSlotRule(_storeId: string, _rule: unknown) {
    return {} as never;
  }

  async listStoreHolidays(_storeId: string) {
    return [] as never;
  }

  async addStoreHoliday(_storeId: string, _holiday: unknown) {
    return {} as never;
  }

  async removeStoreHoliday(_storeId: string, _dateIst: string) {
    return true as never;
  }
}
