import crypto from 'node:crypto';
import type {
  CustomerPrescription,
  CustomerReminder,
  RepairRequest,
} from '../../../shared/contracts/care.js';
import { NotFoundError } from '../../errors/AppError.js';
import type { CareRepository } from '../interfaces/CareRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseCareRepository implements CareRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  private mapReminder(row: Record<string, unknown>): CustomerReminder {
    return {
      id: String(row.id),
      customerId: String(row.customer_id),
      title: String(row.title ?? ''),
      category: (row.category as CustomerReminder['category']) ?? 'EYE_CHECKUP',
      dueDateIst: String(row.due_date_ist ?? ''),
      enabled: Boolean(row.enabled ?? true),
      completed: Boolean(row.completed ?? false),
      createdAt: String(row.created_at ?? new Date().toISOString()),
    };
  }

  private mapPrescription(row: Record<string, unknown>): CustomerPrescription {
    return {
      id: String(row.id),
      customerId: String(row.customer_id),
      storeId: row.store_id ? String(row.store_id) : undefined,
      odSphere: row.od_sphere ? String(row.od_sphere) : undefined,
      odCylinder: row.od_cylinder ? String(row.od_cylinder) : undefined,
      odAxis: row.od_axis ? String(row.od_axis) : undefined,
      odAdd: row.od_add ? String(row.od_add) : undefined,
      osSphere: row.os_sphere ? String(row.os_sphere) : undefined,
      osCylinder: row.os_cylinder ? String(row.os_cylinder) : undefined,
      osAxis: row.os_axis ? String(row.os_axis) : undefined,
      osAdd: row.os_add ? String(row.os_add) : undefined,
      prescribedDate: row.prescribed_date ? String(row.prescribed_date) : undefined,
      practitionerName: row.practitioner_name ? String(row.practitioner_name) : undefined,
      status: (row.status as CustomerPrescription['status']) ?? 'SUBMITTED',
      reviewNote: row.review_note ? String(row.review_note) : undefined,
      createdAt: String(row.created_at ?? new Date().toISOString()),
      updatedAt: String(row.updated_at ?? new Date().toISOString()),
    };
  }

  private mapRepair(row: Record<string, unknown>): RepairRequest {
    return {
      id: String(row.id),
      reference: String(row.reference ?? ''),
      customerId: String(row.customer_id),
      storeId: String(row.store_id ?? 'kengeri').includes('mallathalli') ? 'mallathalli' : 'kengeri',
      issueDescription: String(row.issue_description ?? ''),
      status: (row.status as RepairRequest['status']) ?? 'SUBMITTED',
      estimatePaise:
        row.estimate_paise !== null && row.estimate_paise !== undefined
          ? Number(row.estimate_paise)
          : undefined,
      createdAt: String(row.created_at ?? new Date().toISOString()),
      updatedAt: String(row.updated_at ?? new Date().toISOString()),
    };
  }

  async listReminders(customerId?: string): Promise<CustomerReminder[]> {
    const query = customerId
      ? `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
      : 'order=created_at.desc';
    const rows = await this.db.select<Record<string, unknown>>('customer_reminders', query);
    return rows.map((r) => this.mapReminder(r));
  }

  async createReminder(
    customerId: string,
    input: { title: string; category?: CustomerReminder['category']; dueDateIst?: string; enabled?: boolean }
  ): Promise<CustomerReminder> {
    const rows = await this.db.insert<Record<string, unknown>>('customer_reminders', {
      id: `rem-${crypto.randomUUID().slice(0, 8)}`,
      customer_id: customerId,
      title: input.title,
      category: input.category ?? 'EYE_CHECKUP',
      due_date_ist: input.dueDateIst ?? new Date().toISOString().slice(0, 10),
      enabled: input.enabled ?? true,
      completed: false,
    });
    return this.mapReminder(rows[0]);
  }

  async updateReminder(
    id: string,
    patch: { enabled?: boolean; dueDateIst?: string; title?: string },
    customerId?: string
  ): Promise<CustomerReminder> {
    const updatePayload: Record<string, unknown> = {};
    if (patch.enabled !== undefined) updatePayload.enabled = patch.enabled;
    if (patch.dueDateIst !== undefined) updatePayload.due_date_ist = patch.dueDateIst;
    if (patch.title !== undefined) updatePayload.title = patch.title;
    const filter = customerId
      ? `id=eq.${encodeURIComponent(id)}&customer_id=eq.${encodeURIComponent(customerId)}`
      : `id=eq.${encodeURIComponent(id)}`;
    const rows = await this.db.update<Record<string, unknown>>('customer_reminders', filter, updatePayload);
    if (!rows[0]) throw new NotFoundError('Reminder not found.');
    return this.mapReminder(rows[0]);
  }

  async listPrescriptions(customerId?: string): Promise<CustomerPrescription[]> {
    const query = customerId
      ? `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
      : 'order=created_at.desc';
    const rows = await this.db.select<Record<string, unknown>>('customer_prescriptions', query);
    return rows.map((r) => this.mapPrescription(r));
  }

  async createPrescription(
    customerId: string,
    input: Partial<CustomerPrescription>
  ): Promise<CustomerPrescription> {
    const rows = await this.db.insert<Record<string, unknown>>('customer_prescriptions', {
      id: `rx-${crypto.randomUUID().slice(0, 8)}`,
      customer_id: customerId,
      store_id: input.storeId ?? null,
      od_sphere: input.odSphere ?? null,
      od_cylinder: input.odCylinder ?? null,
      od_axis: input.odAxis ?? null,
      od_add: input.odAdd ?? null,
      os_sphere: input.osSphere ?? null,
      os_cylinder: input.osCylinder ?? null,
      os_axis: input.osAxis ?? null,
      os_add: input.osAdd ?? null,
      prescribed_date: input.prescribedDate ?? null,
      practitioner_name: input.practitionerName ?? null,
      status: 'SUBMITTED',
      review_note: null,
    });
    return this.mapPrescription(rows[0]);
  }

  async reviewPrescription(
    id: string,
    patch: { status?: CustomerPrescription['status']; reviewNote?: string }
  ): Promise<CustomerPrescription> {
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.status !== undefined) payload.status = patch.status;
    if (patch.reviewNote !== undefined) payload.review_note = patch.reviewNote;
    const rows = await this.db.update<Record<string, unknown>>(
      'customer_prescriptions',
      `id=eq.${encodeURIComponent(id)}`,
      payload
    );
    if (!rows[0]) throw new NotFoundError('Prescription not found.');
    return this.mapPrescription(rows[0]);
  }

  async listRepairs(customerId?: string): Promise<RepairRequest[]> {
    const q = customerId
      ? `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
      : 'order=created_at.desc';
    const rows = await this.db.select<Record<string, unknown>>('repair_requests', q);
    return rows.map((r) => this.mapRepair(r));
  }

  async createRepair(
    customerId: string,
    input: { storeId: 'kengeri' | 'mallathalli'; issueDescription: string }
  ): Promise<RepairRequest> {
    const rows = await this.db.insert<Record<string, unknown>>('repair_requests', {
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      reference: `SPX-REP-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      customer_id: customerId,
      store_id: input.storeId,
      issue_description: input.issueDescription,
      status: 'SUBMITTED',
    });
    return this.mapRepair(rows[0]);
  }

  async updateRepair(
    id: string,
    patch: { status?: RepairRequest['status']; estimatePaise?: number }
  ): Promise<RepairRequest> {
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.status !== undefined) payload.status = patch.status;
    if (patch.estimatePaise !== undefined) payload.estimate_paise = patch.estimatePaise;
    const rows = await this.db.update<Record<string, unknown>>(
      'repair_requests',
      `id=eq.${encodeURIComponent(id)}`,
      payload
    );
    if (!rows[0]) throw new NotFoundError('Repair request not found.');
    return this.mapRepair(rows[0]);
  }
}
