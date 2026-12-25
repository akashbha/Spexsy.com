import crypto from 'node:crypto';
import type {
  FrameRequestStatus,
  FrameRequestStatusEvent,
  FrameRequestSummary,
  PublicFrameRequest,
  StaffFrameRequest,
} from '../../../shared/contracts/frameRequests.js';
import type { FrameRequestRepository } from '../interfaces/FrameRequestRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseFrameRequestRepository implements FrameRequestRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  async create(params: {
    customerId: string;
    productId: string;
    variantId: string;
    productNameSnapshot: string;
    colorNameSnapshot: string;
    productImageSnapshot: string;
    storeId: string;
    customerNotes?: string;
    idempotencyKey?: string;
  }): Promise<{ request: PublicFrameRequest; alreadyExisted: boolean }> {
    const id = `fr-${crypto.randomUUID().slice(0, 8)}`;
    const reference = `SPX-FRM-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const rows = await this.db.insert<PublicFrameRequest>('frame_requests', {
      id,
      reference,
      customer_id: params.customerId,
      product_id: params.productId,
      variant_id: params.variantId,
      product_name_snapshot: params.productNameSnapshot,
      color_name_snapshot: params.colorNameSnapshot,
      product_image_snapshot: params.productImageSnapshot,
      store_id: params.storeId,
      customer_notes: params.customerNotes ?? null,
      status: 'SUBMITTED',
    });
    return { request: rows[0], alreadyExisted: false };
  }

  async listByCustomerId(customerId: string): Promise<PublicFrameRequest[]> {
    return this.db.select<PublicFrameRequest>(
      'frame_requests',
      `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
    );
  }

  async findByIdForCustomer(customerId: string, id: string): Promise<PublicFrameRequest | null> {
    const rows = await this.db.select<PublicFrameRequest>(
      'frame_requests',
      `id=eq.${encodeURIComponent(id)}&customer_id=eq.${encodeURIComponent(customerId)}&limit=1`
    );
    return rows[0] ?? null;
  }

  async cancelByCustomer(customerId: string, id: string): Promise<PublicFrameRequest | null> {
    const rows = await this.db.update<PublicFrameRequest>(
      'frame_requests',
      `id=eq.${encodeURIComponent(id)}&customer_id=eq.${encodeURIComponent(customerId)}`,
      { status: 'CANCELLED', updated_at: new Date().toISOString() }
    );
    return rows[0] ?? null;
  }

  async listForStaff(_filters?: {
    storeIds?: string[];
    status?: FrameRequestStatus;
    q?: string;
  }): Promise<StaffFrameRequest[]> {
    return this.db.select<StaffFrameRequest>('frame_requests', 'order=created_at.desc');
  }

  async findByIdForStaff(id: string): Promise<StaffFrameRequest | null> {
    const rows = await this.db.select<StaffFrameRequest>(
      'frame_requests',
      `id=eq.${encodeURIComponent(id)}&limit=1`
    );
    return rows[0] ?? null;
  }

  async updateStatusByStaff(params: {
    id: string;
    newStatus: FrameRequestStatus;
    staffId: string;
    customerMessage?: string;
  }): Promise<StaffFrameRequest | null> {
    const rows = await this.db.update<StaffFrameRequest>(
      'frame_requests',
      `id=eq.${encodeURIComponent(params.id)}`,
      {
        status: params.newStatus,
        acted_by_staff_id: params.staffId,
        customer_message: params.customerMessage ?? null,
        updated_at: new Date().toISOString(),
      }
    );
    return rows[0] ?? null;
  }

  async assignStaff(id: string, assignedStaffId: string): Promise<StaffFrameRequest | null> {
    const rows = await this.db.update<StaffFrameRequest>(
      'frame_requests',
      `id=eq.${encodeURIComponent(id)}`,
      { assigned_staff_id: assignedStaffId, updated_at: new Date().toISOString() }
    );
    return rows[0] ?? null;
  }

  async addInternalNote(id: string, staffId: string, note: string): Promise<StaffFrameRequest | null> {
    const rows = await this.db.update<StaffFrameRequest>(
      'frame_requests',
      `id=eq.${encodeURIComponent(id)}`,
      { internal_note: note, acted_by_staff_id: staffId, updated_at: new Date().toISOString() }
    );
    return rows[0] ?? null;
  }

  async getHistory(_id: string): Promise<FrameRequestStatusEvent[] | null> {
    return [];
  }

  async getSummary(_storeIds?: string[]): Promise<FrameRequestSummary> {
    const rows = await this.listForStaff();
    return { total: rows.length } as unknown as FrameRequestSummary;
  }

  toPublic(req: StaffFrameRequest): PublicFrameRequest {
    return req;
  }
}
