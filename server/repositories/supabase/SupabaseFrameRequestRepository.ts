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

const DB_TO_CONTRACT_STATUS: Record<string, FrameRequestStatus> = {
  submitted: 'RECEIVED',
  under_review: 'UNDER_REVIEW',
  availability_confirmed: 'AVAILABLE_AT_STORE',
  ready_for_store_visit: 'CUSTOMER_CONTACTED',
  completed: 'COMPLETED',
  unavailable: 'UNAVAILABLE',
  cancelled: 'CANCELLED',
};

const CONTRACT_TO_DB_STATUS: Record<FrameRequestStatus, string> = {
  RECEIVED: 'submitted',
  UNDER_REVIEW: 'under_review',
  AVAILABLE_AT_STORE: 'availability_confirmed',
  CUSTOMER_CONTACTED: 'ready_for_store_visit',
  COMPLETED: 'completed',
  UNAVAILABLE: 'unavailable',
  CANCELLED: 'cancelled',
};

export class SupabaseFrameRequestRepository implements FrameRequestRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  private mapStatus(raw: unknown): FrameRequestStatus {
    const key = String(raw ?? 'submitted').toLowerCase();
    return DB_TO_CONTRACT_STATUS[key] ?? 'RECEIVED';
  }

  private mapToPublic(
    row: Record<string, unknown>,
    history: FrameRequestStatusEvent[] = []
  ): PublicFrameRequest {
    const status = this.mapStatus(row.status);
    const createdAt = String(row.created_at ?? new Date().toISOString());
    const updatedAt = String(row.updated_at ?? createdAt);
    return {
      id: String(row.id),
      referenceCode: String(row.reference_code ?? ''),
      customerId: String(row.customer_id ?? ''),
      productId: String(row.product_id ?? ''),
      variantId: String(row.variant_id ?? ''),
      productNameSnapshot: String(row.frame_name ?? ''),
      colorNameSnapshot: String(row.preferred_colour ?? ''),
      productImageSnapshot: String(row.reference_image_storage_path ?? ''),
      storeId: String(row.preferred_store_id ?? 'spexsy-kengeri'),
      customerNotes: row.customer_notes ? String(row.customer_notes) : undefined,
      status,
      customerVisibleMessage: row.customer_visible_message
        ? String(row.customer_visible_message)
        : undefined,
      createdAt,
      updatedAt,
      history,
    };
  }

  private mapToStaff(
    row: Record<string, unknown>,
    history: FrameRequestStatusEvent[] = []
  ): StaffFrameRequest {
    const pub = this.mapToPublic(row, history);
    return {
      ...pub,
      assignedStaffId: row.assigned_staff_id ? String(row.assigned_staff_id) : undefined,
      internalNotes: row.staff_notes
        ? [
            {
              id: `note-${pub.id}`,
              staffId: String(row.updated_by_staff_id ?? ''),
              note: String(row.staff_notes),
              createdAt: pub.updatedAt,
            },
          ]
        : [],
    };
  }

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
    if (params.idempotencyKey) {
      const existing = await this.db.select<Record<string, unknown>>(
        'frame_requests',
        `customer_id=eq.${encodeURIComponent(params.customerId)}&idempotency_key=eq.${encodeURIComponent(params.idempotencyKey)}&limit=1`
      );
      if (existing[0]) {
        return { request: this.mapToPublic(existing[0]), alreadyExisted: true };
      }
    }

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
      mobile_number: cust.mobile_number ? String(cust.mobile_number) : '',
      email: cust.email ? String(cust.email) : null,
      product_id: params.productId,
      variant_id: params.variantId,
      frame_name: params.productNameSnapshot,
      category: 'Eyeglasses',
      preferred_shape: 'Custom',
      preferred_colour: params.colorNameSnapshot,
      reference_image_storage_path: params.productImageSnapshot,
      preferred_store_id: params.storeId,
      customer_notes: params.customerNotes ?? null,
      idempotency_key: params.idempotencyKey ?? null,
      status: CONTRACT_TO_DB_STATUS.RECEIVED,
    });
    await this.db.insert('frame_request_status_history', {
      frame_request_id: id,
      previous_status: null,
      new_status: 'RECEIVED',
      note: 'Frame request submitted by customer',
      updated_by_staff_id: null,
      updated_by_label: `customer:${params.customerId}`,
    });
    const history = (await this.getHistory(id)) ?? [];
    return { request: this.mapToPublic(rows[0], history), alreadyExisted: false };
  }

  async listByCustomerId(customerId: string): Promise<PublicFrameRequest[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'frame_requests',
      `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
    );
    return rows.map((r) => this.mapToPublic(r));
  }

  async findByIdForCustomer(customerId: string, id: string): Promise<PublicFrameRequest | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'frame_requests',
      `id=eq.${encodeURIComponent(id)}&customer_id=eq.${encodeURIComponent(customerId)}&limit=1`
    );
    if (!rows[0]) return null;
    const history = (await this.getHistory(id)) ?? [];
    return this.mapToPublic(rows[0], history);
  }

  async cancelByCustomer(customerId: string, id: string): Promise<PublicFrameRequest | null> {
    const existing = await this.findByIdForCustomer(customerId, id);
    const rows = await this.db.update<Record<string, unknown>>(
      'frame_requests',
      `id=eq.${encodeURIComponent(id)}&customer_id=eq.${encodeURIComponent(customerId)}`,
      { status: CONTRACT_TO_DB_STATUS.CANCELLED }
    );
    if (rows[0]) {
      await this.db.insert('frame_request_status_history', {
        frame_request_id: id,
        previous_status: existing?.status ?? null,
        new_status: 'CANCELLED',
        note: 'Cancelled by customer',
        updated_by_staff_id: null,
        updated_by_label: `customer:${customerId}`,
      });
      const history = (await this.getHistory(id)) ?? [];
      return this.mapToPublic(rows[0], history);
    }
    return null;
  }

  async listForStaff(filters?: {
    storeIds?: string[];
    status?: FrameRequestStatus;
  }): Promise<StaffFrameRequest[]> {
    const parts = ['order=created_at.desc'];
    if (filters?.status) {
      parts.push(`status=eq.${encodeURIComponent(CONTRACT_TO_DB_STATUS[filters.status])}`);
    }
    const rows = await this.db.select<Record<string, unknown>>('frame_requests', parts.join('&'));
    const mapped = rows.map((r) => this.mapToStaff(r));
    if (filters?.storeIds) {
      if (filters.storeIds.length === 0) return [];
      const allowed = new Set(filters.storeIds.map((s) => s.replace(/^spexsy-/, '')));
      return mapped.filter((r) => allowed.has(r.storeId.replace(/^spexsy-/, '')));
    }
    return mapped;
  }

  async findByIdForStaff(id: string): Promise<StaffFrameRequest | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'frame_requests',
      `id=eq.${encodeURIComponent(id)}&limit=1`
    );
    return rows[0] ? this.mapToStaff(rows[0]) : null;
  }

  async updateStatusByStaff(params: {
    id: string;
    newStatus: FrameRequestStatus;
    staffId: string;
    customerMessage?: string;
  }): Promise<StaffFrameRequest | null> {
    const existing = await this.findByIdForStaff(params.id);
    const dbStatus = CONTRACT_TO_DB_STATUS[params.newStatus];
    const rows = await this.db.update<Record<string, unknown>>(
      'frame_requests',
      `id=eq.${encodeURIComponent(params.id)}`,
      {
        status: dbStatus,
        updated_by_staff_id: params.staffId,
        ...(params.customerMessage !== undefined
          ? { customer_visible_message: params.customerMessage }
          : {}),
      }
    );
    if (rows[0]) {
      await this.db.insert('frame_request_status_history', {
        frame_request_id: params.id,
        previous_status: existing?.status ?? null,
        new_status: params.newStatus,
        note: params.customerMessage ?? `Status updated to ${params.newStatus}`,
        updated_by_staff_id: params.staffId,
        updated_by_label: `staff:${params.staffId}`,
      });
      const history = (await this.getHistory(params.id)) ?? [];
      return this.mapToStaff(rows[0], history);
    }
    return null;
  }

  async assignStaff(id: string, assignedStaffId: string): Promise<StaffFrameRequest | null> {
    const rows = await this.db.update<Record<string, unknown>>(
      'frame_requests',
      `id=eq.${encodeURIComponent(id)}`,
      { assigned_staff_id: assignedStaffId }
    );
    return rows[0] ? this.mapToStaff(rows[0]) : null;
  }

  async addInternalNote(id: string, staffId: string, note: string): Promise<StaffFrameRequest | null> {
    const rows = await this.db.update<Record<string, unknown>>(
      'frame_requests',
      `id=eq.${encodeURIComponent(id)}`,
      { updated_by_staff_id: staffId, staff_notes: note }
    );
    return rows[0] ? this.mapToStaff(rows[0]) : null;
  }

  async getHistory(id: string): Promise<FrameRequestStatusEvent[] | null> {
    const reqRows = await this.db.select<Record<string, unknown>>(
      'frame_requests',
      `id=eq.${encodeURIComponent(id)}&select=id,preferred_store_id&limit=1`
    );
    if (!reqRows[0]) return null;
    const storeId = String(reqRows[0].preferred_store_id ?? 'spexsy-kengeri');
    const rows = await this.db.select<Record<string, unknown>>(
      'frame_request_status_history',
      `frame_request_id=eq.${encodeURIComponent(id)}&order=created_at.asc`
    );
    return rows.map((r) => ({
      id: String(r.id),
      previousStatus: r.previous_status ? (String(r.previous_status) as FrameRequestStatus) : null,
      newStatus: String(r.new_status) as FrameRequestStatus,
      actorKind: r.updated_by_staff_id ? 'staff' : 'customer',
      actorId: String(r.updated_by_staff_id ?? r.updated_by_label ?? ''),
      storeId,
      customerMessage: r.note ? String(r.note) : undefined,
      timestamp: String(r.created_at ?? new Date().toISOString()),
    }));
  }

  async getSummary(storeIds?: string[]): Promise<FrameRequestSummary> {
    const items = await this.listForStaff(storeIds ? { storeIds } : undefined);
    return {
      total: items.length,
      received: items.filter((i) => i.status === 'RECEIVED').length,
      underReview: items.filter((i) => i.status === 'UNDER_REVIEW').length,
      availableAtStore: items.filter((i) => i.status === 'AVAILABLE_AT_STORE').length,
      customerContacted: items.filter((i) => i.status === 'CUSTOMER_CONTACTED').length,
      completed: items.filter((i) => i.status === 'COMPLETED').length,
      unavailable: items.filter((i) => i.status === 'UNAVAILABLE').length,
      cancelled: items.filter((i) => i.status === 'CANCELLED').length,
    };
  }

  toPublic(record: StaffFrameRequest): PublicFrameRequest {
    const { assignedStaffId: _a, internalNotes: _n, ...pub } = record;
    return pub;
  }
}
