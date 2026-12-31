import { randomUUID } from 'node:crypto';
import type { CreateEnquiryInput, EnquirySubmissionResult } from '../../../shared/contracts/api.js';
import type { EnquiryRepository } from '../interfaces/index.js';

export interface StoredDevEnquiry extends CreateEnquiryInput {
  id: string;
  referenceCode: string;
  storeId?: string;
  status: 'open' | 'replied' | 'closed';
  staffNotes?: string;
  repliedByStaffId?: string;
  repliedAt?: string;
  createdAt: string;
}

function normalizeMemoryEnquiryStore(slug?: string): string | undefined {
  if (!slug) return undefined;
  if (slug.includes('mallathalli')) return 'spexsy-mallathalli';
  if (slug.includes('kengeri')) return 'spexsy-kengeri';
  return undefined;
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
      storeId: normalizeMemoryEnquiryStore(input.preferredStoreSlug),
      status: 'open',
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

  listRawRecords(): StoredDevEnquiry[] {
    return this.records;
  }
}
