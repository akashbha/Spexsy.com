import crypto from 'node:crypto';
import type { EnquiryRepository } from '../interfaces/index.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseEnquiryRepository implements EnquiryRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  async createEnquiry(input: unknown) {
    const id = `enq-${crypto.randomUUID().slice(0, 8)}`;
    const referenceCode = `SPX-ENQ-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    await this.db.insert('enquiries', {
      id,
      reference: referenceCode,
      ...(input as Record<string, unknown>),
    });
    return {
      enquiryId: id,
      referenceCode,
      status: 'RECEIVED',
      createdAt: new Date().toISOString(),
    } as never;
  }

  async listEnquiriesCount(): Promise<number> {
    const rows = await this.db.select('enquiries', 'select=id');
    return rows.length;
  }
}
