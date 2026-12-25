import { randomBytes, randomUUID } from 'node:crypto';
import type {
  FrameRequestStatus,
  FrameRequestStatusEvent,
  FrameRequestSummary,
  PublicFrameRequest,
  StaffFrameRequest,
} from '../../../shared/contracts/frameRequests.js';
import { AppError, ValidationError } from '../../errors/AppError.js';
import type { FrameRequestRepository } from '../interfaces/FrameRequestRepository.js';

const ALLOWED_TRANSITIONS: Record<FrameRequestStatus, FrameRequestStatus[]> = {
  RECEIVED: ['UNDER_REVIEW', 'AVAILABLE_AT_STORE', 'UNAVAILABLE', 'CANCELLED'],
  UNDER_REVIEW: ['AVAILABLE_AT_STORE', 'CUSTOMER_CONTACTED', 'UNAVAILABLE', 'CANCELLED'],
  AVAILABLE_AT_STORE: ['CUSTOMER_CONTACTED', 'COMPLETED', 'UNAVAILABLE', 'CANCELLED'],
  CUSTOMER_CONTACTED: ['COMPLETED', 'AVAILABLE_AT_STORE', 'UNAVAILABLE', 'CANCELLED'],
  COMPLETED: [],
  UNAVAILABLE: [],
  CANCELLED: [],
};

export class MemoryFrameRequestRepository implements FrameRequestRepository {
  private readonly items: StaffFrameRequest[] = [];
  private readonly idempotencyMap = new Map<string, string>();

  toPublic(req: StaffFrameRequest): PublicFrameRequest {
    return {
      id: req.id,
      referenceCode: req.referenceCode,
      customerId: req.customerId,
      productId: req.productId,
      variantId: req.variantId,
      productNameSnapshot: req.productNameSnapshot,
      colorNameSnapshot: req.colorNameSnapshot,
      productImageSnapshot: req.productImageSnapshot,
      storeId: req.storeId,
      customerNotes: req.customerNotes,
      status: req.status,
      customerVisibleMessage: req.customerVisibleMessage,
      createdAt: req.createdAt,
      updatedAt: req.updatedAt,
      history: [...req.history],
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
      const existingId = this.idempotencyMap.get(
        `${params.customerId}:${params.idempotencyKey}`
      );
      if (existingId) {
        const found = this.items.find((i) => i.id === existingId);
        if (found) return { request: this.toPublic(found), alreadyExisted: true };
      }
    }

    const now = new Date().toISOString();
    const id = `frm-${randomUUID()}`;
    const referenceCode = `SPX-FRM-${randomBytes(4).toString('hex').toUpperCase()}`;
    const created: StaffFrameRequest = {
      id,
      referenceCode,
      customerId: params.customerId,
      productId: params.productId,
      variantId: params.variantId,
      productNameSnapshot: params.productNameSnapshot,
      colorNameSnapshot: params.colorNameSnapshot,
      productImageSnapshot: params.productImageSnapshot,
      storeId: params.storeId,
      customerNotes: params.customerNotes?.trim() || undefined,
      status: 'RECEIVED',
      customerVisibleMessage: 'Your frame request has been received by our studio team.',
      createdAt: now,
      updatedAt: now,
      internalNotes: [],
      history: [
        {
          id: `evt-${randomUUID()}`,
          previousStatus: null,
          newStatus: 'RECEIVED',
          actorKind: 'customer',
          actorId: params.customerId,
          storeId: params.storeId,
          customerMessage: 'Request received.',
          timestamp: now,
        },
      ],
    };

    this.items.unshift(created);
    if (params.idempotencyKey) {
      this.idempotencyMap.set(`${params.customerId}:${params.idempotencyKey}`, id);
    }
    return { request: this.toPublic(created), alreadyExisted: false };
  }

  async listByCustomerId(customerId: string): Promise<PublicFrameRequest[]> {
    return this.items
      .filter((i) => i.customerId === customerId)
      .map((i) => this.toPublic(i));
  }

  async findByIdForCustomer(
    customerId: string,
    id: string
  ): Promise<PublicFrameRequest | null> {
    const found = this.items.find((i) => i.id === id && i.customerId === customerId);
    return found ? this.toPublic(found) : null;
  }

  async cancelByCustomer(
    customerId: string,
    id: string
  ): Promise<PublicFrameRequest | null> {
    const found = this.items.find((i) => i.id === id && i.customerId === customerId);
    if (!found) return null;
    if (found.status !== 'RECEIVED' && found.status !== 'UNDER_REVIEW') {
      throw new ValidationError(
        `Cannot cancel request in ${found.status} status.`
      );
    }
    const now = new Date().toISOString();
    const prev = found.status;
    found.status = 'CANCELLED';
    found.updatedAt = now;
    found.customerVisibleMessage = 'Cancelled by customer.';
    found.history.push({
      id: `evt-${randomUUID()}`,
      previousStatus: prev,
      newStatus: 'CANCELLED',
      actorKind: 'customer',
      actorId: customerId,
      storeId: found.storeId,
      customerMessage: 'Cancelled by customer.',
      timestamp: now,
    });
    return this.toPublic(found);
  }

  async listForStaff(filters?: {
    storeIds?: string[];
    status?: FrameRequestStatus;
    q?: string;
  }): Promise<StaffFrameRequest[]> {
    const needle = filters?.q?.trim().toLowerCase();
    return this.items
      .filter((i) => {
        if (filters?.storeIds && !filters.storeIds.includes(i.storeId)) return false;
        if (filters?.status && i.status !== filters.status) return false;
        if (
          needle &&
          !i.referenceCode.toLowerCase().includes(needle) &&
          !i.productNameSnapshot.toLowerCase().includes(needle)
        ) {
          return false;
        }
        return true;
      })
      .map((i) => ({ ...i, history: [...i.history], internalNotes: [...i.internalNotes] }));
  }

  async findByIdForStaff(id: string): Promise<StaffFrameRequest | null> {
    const found = this.items.find((i) => i.id === id);
    return found
      ? { ...found, history: [...found.history], internalNotes: [...found.internalNotes] }
      : null;
  }

  async updateStatusByStaff(params: {
    id: string;
    newStatus: FrameRequestStatus;
    staffId: string;
    customerMessage?: string;
  }): Promise<StaffFrameRequest | null> {
    const found = this.items.find((i) => i.id === params.id);
    if (!found) return null;

    const allowed = ALLOWED_TRANSITIONS[found.status] ?? [];
    if (!allowed.includes(params.newStatus)) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `Invalid status transition from ${found.status} to ${params.newStatus}.`
      );
    }

    const now = new Date().toISOString();
    const prev = found.status;
    found.status = params.newStatus;
    found.updatedAt = now;
    if (params.customerMessage) {
      found.customerVisibleMessage = params.customerMessage.trim();
    }
    found.history.push({
      id: `evt-${randomUUID()}`,
      previousStatus: prev,
      newStatus: params.newStatus,
      actorKind: 'staff',
      actorId: params.staffId,
      storeId: found.storeId,
      customerMessage: params.customerMessage?.trim(),
      timestamp: now,
    });
    return { ...found, history: [...found.history], internalNotes: [...found.internalNotes] };
  }

  async assignStaff(id: string, assignedStaffId: string): Promise<StaffFrameRequest | null> {
    const found = this.items.find((i) => i.id === id);
    if (!found) return null;
    found.assignedStaffId = assignedStaffId;
    found.updatedAt = new Date().toISOString();
    return { ...found, history: [...found.history], internalNotes: [...found.internalNotes] };
  }

  async addInternalNote(
    id: string,
    staffId: string,
    note: string
  ): Promise<StaffFrameRequest | null> {
    const found = this.items.find((i) => i.id === id);
    if (!found) return null;
    const now = new Date().toISOString();
    found.internalNotes.unshift({
      id: `note-${randomUUID()}`,
      staffId,
      note: note.trim(),
      createdAt: now,
    });
    found.updatedAt = now;
    return { ...found, history: [...found.history], internalNotes: [...found.internalNotes] };
  }

  async getHistory(id: string): Promise<FrameRequestStatusEvent[] | null> {
    const found = this.items.find((i) => i.id === id);
    return found ? [...found.history] : null;
  }

  async getSummary(storeIds?: string[]): Promise<FrameRequestSummary> {
    const scoped = this.items.filter(
      (i) => !storeIds || storeIds.includes(i.storeId)
    );
    return {
      total: scoped.length,
      received: scoped.filter((i) => i.status === 'RECEIVED').length,
      underReview: scoped.filter((i) => i.status === 'UNDER_REVIEW').length,
      availableAtStore: scoped.filter((i) => i.status === 'AVAILABLE_AT_STORE').length,
      customerContacted: scoped.filter((i) => i.status === 'CUSTOMER_CONTACTED').length,
      completed: scoped.filter((i) => i.status === 'COMPLETED').length,
      unavailable: scoped.filter((i) => i.status === 'UNAVAILABLE').length,
      cancelled: scoped.filter((i) => i.status === 'CANCELLED').length,
    };
  }
}
