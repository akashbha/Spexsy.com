import crypto from 'node:crypto';
import type {
  CustomerPrescription,
  CustomerReminder,
  RepairRequest,
} from '../../../shared/contracts/care.js';
import type { CareRepository } from '../interfaces/CareRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseCareRepository implements CareRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  async listReminders(customerId: string): Promise<CustomerReminder[]> {
    return this.db.select<CustomerReminder>(
      'customer_reminders',
      `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
    );
  }

  async createReminder(
    customerId: string,
    input: { title: string; category?: CustomerReminder['category']; dueDateIst?: string; enabled?: boolean }
  ): Promise<CustomerReminder> {
    const rows = await this.db.insert<CustomerReminder>('customer_reminders', {
      id: `rem-${crypto.randomUUID().slice(0, 8)}`,
      customer_id: customerId,
      title: input.title,
      category: input.category ?? 'EYE_CHECKUP',
      due_date_ist: input.dueDateIst ?? new Date().toISOString().slice(0, 10),
      enabled: input.enabled ?? true,
    });
    return rows[0];
  }

  async listPrescriptions(customerId: string): Promise<CustomerPrescription[]> {
    return this.db.select<CustomerPrescription>(
      'customer_prescriptions',
      `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
    );
  }

  async createPrescription(
    customerId: string,
    input: Partial<CustomerPrescription>
  ): Promise<CustomerPrescription> {
    const rows = await this.db.insert<CustomerPrescription>('customer_prescriptions', {
      id: `rx-${crypto.randomUUID().slice(0, 8)}`,
      customer_id: customerId,
      status: 'SUBMITTED',
      ...input,
    });
    return rows[0];
  }

  async reviewPrescription(
    id: string,
    patch: { status?: CustomerPrescription['status']; reviewNote?: string }
  ): Promise<CustomerPrescription> {
    const rows = await this.db.update<CustomerPrescription>(
      'customer_prescriptions',
      `id=eq.${encodeURIComponent(id)}`,
      { ...patch, updated_at: new Date().toISOString() }
    );
    return rows[0];
  }

  async listRepairs(customerId?: string): Promise<RepairRequest[]> {
    const q = customerId
      ? `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
      : 'order=created_at.desc';
    return this.db.select<RepairRequest>('repair_requests', q);
  }

  async createRepair(
    customerId: string,
    input: { storeId: 'kengeri' | 'mallathalli'; issueDescription: string }
  ): Promise<RepairRequest> {
    const rows = await this.db.insert<RepairRequest>('repair_requests', {
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      reference: `SPX-REP-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      customer_id: customerId,
      store_id: input.storeId,
      issue_description: input.issueDescription,
      status: 'SUBMITTED',
    });
    return rows[0];
  }

  async updateRepair(
    id: string,
    patch: { status?: RepairRequest['status']; estimatePaise?: number }
  ): Promise<RepairRequest> {
    const rows = await this.db.update<RepairRequest>(
      'repair_requests',
      `id=eq.${encodeURIComponent(id)}`,
      { ...patch, updated_at: new Date().toISOString() }
    );
    return rows[0];
  }
}
