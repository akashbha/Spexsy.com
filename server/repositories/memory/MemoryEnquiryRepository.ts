import { randomUUID } from 'node:crypto';
import type { CreateEnquiryInput, EnquirySubmissionResult } from '../../../shared/contracts/api.js';
import type { EnquiryRepository } from '../interfaces/index.js';

interface StoredDevEnquiry extends CreateEnquiryInput {
  id: string;
  referenceCode: string;
  createdAt: string;
}

export class MemoryEnquiryRepository implements EnquiryRepository {
  private readonly records: StoredDevEnquiry[] = [];

  async createEnquiry(input: CreateEnquiryInput): Promise<EnquirySubmissionResult> {
    const createdAt = new Date().toISOString();
    const referenceCode = `DEV-ENQ-${randomUUID().slice(0, 6).toUpperCase()}`;

    this.records.push({
      ...input,
      id: randomUUID(),
      referenceCode,
      createdAt,
    });

    return {
      referenceCode,
      status: 'received_dev_memory',
      isTemporaryMemoryRecord: true,
      message:
        'Development enquiry received in temporary memory storage. Records do not persist across server restarts and no SMS/email was sent.',
      createdAt,
    };
  }

  async listEnquiriesCount(): Promise<number> {
    return this.records.length;
  }
}
