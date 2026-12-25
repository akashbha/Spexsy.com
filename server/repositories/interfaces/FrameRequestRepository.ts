import type {
  FrameRequestStatus,
  FrameRequestStatusEvent,
  FrameRequestSummary,
  PublicFrameRequest,
  StaffFrameRequest,
} from '../../../shared/contracts/frameRequests.js';

export interface FrameRequestRepository {
  create(params: {
    customerId: string;
    productId: string;
    variantId: string;
    productNameSnapshot: string;
    colorNameSnapshot: string;
    productImageSnapshot: string;
    storeId: string;
    customerNotes?: string;
    idempotencyKey?: string;
  }): Promise<{ request: PublicFrameRequest; alreadyExisted: boolean }>;

  listByCustomerId(customerId: string): Promise<PublicFrameRequest[]>;
  findByIdForCustomer(customerId: string, id: string): Promise<PublicFrameRequest | null>;
  cancelByCustomer(
    customerId: string,
    id: string
  ): Promise<PublicFrameRequest | null>;

  listForStaff(filters?: {
    storeIds?: string[];
    status?: FrameRequestStatus;
    q?: string;
  }): Promise<StaffFrameRequest[]>;
  findByIdForStaff(id: string): Promise<StaffFrameRequest | null>;
  updateStatusByStaff(params: {
    id: string;
    newStatus: FrameRequestStatus;
    staffId: string;
    customerMessage?: string;
  }): Promise<StaffFrameRequest | null>;
  assignStaff(id: string, assignedStaffId: string): Promise<StaffFrameRequest | null>;
  addInternalNote(id: string, staffId: string, note: string): Promise<StaffFrameRequest | null>;
  getHistory(id: string): Promise<FrameRequestStatusEvent[] | null>;
  getSummary(storeIds?: string[]): Promise<FrameRequestSummary>;

  toPublic(req: StaffFrameRequest): PublicFrameRequest;
}
