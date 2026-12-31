import crypto from 'node:crypto';
import type { CreateEnquiryInput } from '../../../shared/contracts/api.js';
import type { EnquiryRepository } from '../interfaces/index.js';
import type { SupabaseRestClient } from './supabaseClient.js';

function resolveStoreId(slug?: string): string | null {
  if (!slug) return null;
  if (slug.includes('mallathalli')) return 'spexsy-mallathalli';
  if (slug.includes('kengeri')) return 'spexsy-kengeri';
  return null;
}

export class SupabaseEnquiryRepository implements EnquiryRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  async createEnquiry(input: CreateEnquiryInput) {
    const id = crypto.randomUUID();
    const referenceCode = `SPX-ENQ-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
    const contact = input.email ? `${input.mobileNumber} · ${input.email}` : input.mobileNumber;
    const rows = await this.db.insert<{ id: string; created_at?: string }>('customer_enquiries', {
      id,
      store_id: resolveStoreId(input.preferredStoreSlug),
      customer_name: input.name,
      contact,
      topic: input.category,
      message: input.message,
      status: 'open',
    });
    return {
      enquiryId: rows[0]?.id ?? id,
      referenceCode,
      status: 'received_dev_memory' as const,
      isTemporaryMemoryRecord: false,
      message: 'Enquiry saved for studio follow-up.',
      createdAt: rows[0]?.created_at ?? new Date().toISOString(),
    } as never;
  }

  async listEnquiriesCount(): Promise<number> {
    const rows = await this.db.select('customer_enquiries', 'select=id');
    return rows.length;
  }
}
