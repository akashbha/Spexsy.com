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
    const id = crypto.randomUUID();
    const reference = `SPX-FRM-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const custRows = await this.db.select<Record<string, unknown>>(
      'customers',
      `id=eq.${encodeURIComponent(params.customerId)}&select=full_name,mobile_number,email&limit=1`
    );
    const cust = custRows[0] ?? {};
    const rows = await this.db.insert<Record<string, unknown>>('frame_requests', {
      id,
      reference_code: reference,
      customer_id: params.customerId,
      customer_name: String(cust.full_name ?? 'SPEXSY Customer'),
      mobile_number: String(cust.mobile_number ?? '+910000000000'),
      email: cust.email ? String(cust.email) : null,
      product_id: params.productId,
      frame_name: params.productNameSnapshot,
      category: 'Eyeglasses',
      preferred_shape: 'Custom',
      preferred_colour: params.colorNameSnapshot,
      reference_image_storage_path: params.productImageSnapshot,
      preferred_store_id: params.storeId,
      customer_notes: params.customerNotes ?? null,
      status: 'NEW' as PublicFrameRequest['status'],
    });
    const row = rows[0] ?? {};
    const request = {
      id: String(row.id ?? id),
      referenceCode: String(row.reference_code ?? reference),
      customerId: String(row.customer_id ?? params.customerId),
      productId: String(row.product_id ?? params.productId),
      variantId: params.variantId,
      productNameSnapshot: String(row.frame_name ?? params.productNameSnapshot),
      colorNameSnapshot: String(row.preferred_colour ?? params.colorNameSnapshot),
      productImageSnapshot: String(row.reference_image_storage_path ?? params.productImageSnapshot),
      storeId: String(row.preferred_store_id ?? params.storeId),
      customerNotes: row.customer_notes ? String(row.customer_notes) : undefined,
      status: 'NEW',
      createdAt: String(row.created_at ?? new Date().toISOString()),
      updatedAt: String(row.created_at ?? new Date().toISOString()),
    } as unknown as PublicFrameRequest;
    return { request, alreadyExisted: false };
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
        status: String(params.newStatus).toLowerCase(),
        ...(params.customerMessage ? { staff_notes: params.customerMessage } : {}),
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
