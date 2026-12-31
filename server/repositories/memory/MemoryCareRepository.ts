import crypto from 'node:crypto';
import type {
  CustomerPrescription,
  CustomerReminder,
  RepairRequest,
} from '../../../shared/contracts/care.js';
import { NotFoundError, ValidationError } from '../../errors/AppError.js';
import type { CareRepository } from '../interfaces/CareRepository.js';

export class MemoryCareRepository implements CareRepository {
  private readonly reminders = new Map<string, CustomerReminder>();
  private readonly prescriptions = new Map<string, CustomerPrescription>();
  private readonly repairs = new Map<string, RepairRequest>();

  async listReminders(customerId?: string): Promise<CustomerReminder[]> {
    const all = Array.from(this.reminders.values());
    return customerId ? all.filter((r) => r.customerId === customerId) : all;
  }

  async createReminder(
    customerId: string,
    input: { title: string; category?: CustomerReminder['category']; dueDateIst?: string; enabled?: boolean }
  ): Promise<CustomerReminder> {
    if (!input.title?.trim()) throw new ValidationError('Reminder title is required.');
    const rec: CustomerReminder = {
      id: `rem-${crypto.randomUUID().slice(0, 8)}`,
      customerId,
      title: input.title.trim(),
      category: input.category ?? 'EYE_CHECKUP',
      dueDateIst: input.dueDateIst ?? new Date().toISOString().slice(0, 10),
      enabled: input.enabled ?? true,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    this.reminders.set(rec.id, rec);
    return rec;
  }

  async updateReminder(
    id: string,
    patch: { enabled?: boolean; dueDateIst?: string; title?: string },
    customerId?: string
  ): Promise<CustomerReminder> {
    const rec = this.reminders.get(id);
    if (!rec || (customerId && rec.customerId !== customerId)) {
      throw new NotFoundError('Reminder not found.');
    }
    if (patch.enabled !== undefined) rec.enabled = patch.enabled;
    if (patch.dueDateIst !== undefined) rec.dueDateIst = patch.dueDateIst;
    if (patch.title !== undefined) rec.title = patch.title;
    return rec;
  }

  async listPrescriptions(customerId?: string): Promise<CustomerPrescription[]> {
    const all = Array.from(this.prescriptions.values());
    return customerId ? all.filter((p) => p.customerId === customerId) : all;
  }

  async createPrescription(
    customerId: string,
    input: Partial<CustomerPrescription>
  ): Promise<CustomerPrescription> {
    const now = new Date().toISOString();
    const rec: CustomerPrescription = {
      id: `rx-${crypto.randomUUID().slice(0, 8)}`,
      customerId,
      storeId: input.storeId,
        odSphere: input.odSphere,
      odCylinder: input.odCylinder,
      odAxis: input.odAxis,
      odAdd: input.odAdd,
      osSphere: input.osSphere,
      osCylinder: input.osCylinder,
      osAxis: input.osAxis,
      osAdd: input.osAdd,
      prescribedDate: input.prescribedDate,
      practitionerName: input.practitionerName,
      status: 'SUBMITTED',
      createdAt: now,
      updatedAt: now,
    };
    this.prescriptions.set(rec.id, rec);
    return rec;
  }

  async reviewPrescription(
    id: string,
    patch: { status?: CustomerPrescription['status']; reviewNote?: string }
  ): Promise<CustomerPrescription> {
    const rec = this.prescriptions.get(id);
    if (!rec) throw new NotFoundError('Prescription not found.');
    if (patch.status) rec.status = patch.status;
    if (patch.reviewNote !== undefined) rec.reviewNote = patch.reviewNote;
    rec.updatedAt = new Date().toISOString();
    return rec;
  }

  async listRepairs(customerId?: string): Promise<RepairRequest[]> {
    const all = Array.from(this.repairs.values());
    return customerId ? all.filter((r) => r.customerId === customerId) : all;
  }

  async createRepair(
    customerId: string,
    input: { storeId: 'kengeri' | 'mallathalli'; issueDescription: string }
  ): Promise<RepairRequest> {
    if (!input.issueDescription?.trim()) {
      throw new ValidationError('Repair issue description is required.');
    }
    const now = new Date().toISOString();
    const rec: RepairRequest = {
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      reference: `SPX-REP-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      customerId,
      storeId: input.storeId,
      issueDescription: input.issueDescription.trim(),
      status: 'SUBMITTED',
      createdAt: now,
      updatedAt: now,
    };
    this.repairs.set(rec.id, rec);
    return rec;
  }

  async updateRepair(
    id: string,
    patch: { status?: RepairRequest['status']; estimatePaise?: number }
  ): Promise<RepairRequest> {
    const rec = this.repairs.get(id);
    if (!rec) throw new NotFoundError('Repair request not found.');
    if (patch.status) rec.status = patch.status;
    if (typeof patch.estimatePaise === 'number') rec.estimatePaise = patch.estimatePaise;
    rec.updatedAt = new Date().toISOString();
    return rec;
  }
}
