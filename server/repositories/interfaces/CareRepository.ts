import type {
  CustomerPrescription,
  CustomerReminder,
  RepairRequest,
} from '../../../shared/contracts/care.js';

export interface CareRepository {
  listReminders(customerId?: string): Promise<CustomerReminder[]>;
  createReminder(
    customerId: string,
    input: { title: string; category?: CustomerReminder['category']; dueDateIst?: string; enabled?: boolean }
  ): Promise<CustomerReminder>;
  updateReminder(
    id: string,
    patch: { enabled?: boolean; dueDateIst?: string; title?: string },
    customerId?: string
  ): Promise<CustomerReminder>;
  listPrescriptions(customerId?: string): Promise<CustomerPrescription[]>;
  createPrescription(
    customerId: string,
    input: Partial<CustomerPrescription>
  ): Promise<CustomerPrescription>;
  reviewPrescription(
    id: string,
    patch: { status?: CustomerPrescription['status']; reviewNote?: string }
  ): Promise<CustomerPrescription>;
  listRepairs(customerId?: string): Promise<RepairRequest[]>;
  createRepair(
    customerId: string,
    input: { storeId: 'kengeri' | 'mallathalli'; issueDescription: string }
  ): Promise<RepairRequest>;
  updateRepair(
    id: string,
    patch: { status?: RepairRequest['status']; estimatePaise?: number }
  ): Promise<RepairRequest>;
}
