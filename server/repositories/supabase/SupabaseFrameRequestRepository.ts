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
    const res = await this.db.rpc<{ request: Record<string, unknown>; already_existed: boolean }>(
      'create_frame_request_atomic',
      {
        p_customer_id: params.customerId,
        p_product_id: params.productId,
        p_variant_id: params.variantId,
        p_product_name_snapshot: params.productNameSnapshot,
        p_color_name_snapshot: params.colorNameSnapshot,
        p_product_image_snapshot: params.productImageSnapshot,
        p_store_id: params.storeId,
        p_customer_notes: params.customerNotes ?? null,
        p_idempotency_key: params.idempotencyKey ?? null,
      }
    );
    const id = String(res.request.id);
    const history = (await this.getHistory(id)) ?? [];
    return {
      request: this.mapToPublic(res.request, history),
      alreadyExisted: Boolean(res.already_existed),
    };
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
    const row = await this.db.rpc<Record<string, unknown> | null>(
      'cancel_frame_request_atomic',
      {
        p_customer_id: customerId,
        p_id: id,
      }
    );
    if (!row) return null;
    const history = (await this.getHistory(id)) ?? [];
    return this.mapToPublic(row, history);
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
    const row = await this.db.rpc<Record<string, unknown> | null>(
      'update_frame_request_status_atomic',
      {
        p_id: params.id,
        p_new_status: params.newStatus,
        p_staff_id: params.staffId,
        p_customer_message: params.customerMessage ?? null,
      }
    );
    if (!row) return null;
    const history = (await this.getHistory(params.id)) ?? [];
    return this.mapToStaff(row, history);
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
