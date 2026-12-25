export type FrameRequestStatus =
  | 'RECEIVED'
  | 'UNDER_REVIEW'
  | 'AVAILABLE_AT_STORE'
  | 'CUSTOMER_CONTACTED'
  | 'COMPLETED'
  | 'UNAVAILABLE'
  | 'CANCELLED';

export interface FrameRequestStatusEvent {
  id: string;
  previousStatus: FrameRequestStatus | null;
  newStatus: FrameRequestStatus;
  actorKind: 'customer' | 'staff';
  actorId: string;
  storeId: string;
  customerMessage?: string;
  timestamp: string;
}

export interface PublicFrameRequest {
  id: string;
  referenceCode: string;
  customerId: string;
  productId: string;
  variantId: string;
  productNameSnapshot: string;
  colorNameSnapshot: string;
  productImageSnapshot: string;
  storeId: string;
  customerNotes?: string;
  status: FrameRequestStatus;
  customerVisibleMessage?: string;
  createdAt: string;
  updatedAt: string;
  history: FrameRequestStatusEvent[];
}

export interface StaffFrameRequest extends PublicFrameRequest {
  assignedStaffId?: string;
  internalNotes: Array<{
    id: string;
    staffId: string;
    note: string;
    createdAt: string;
  }>;
}

export interface CreateFrameRequestInput {
  productId: string;
  variantId: string;
  storeId: string;
  customerNotes?: string;
  idempotencyKey?: string;
}

export interface FrameRequestSummary {
  total: number;
  received: number;
  underReview: number;
  availableAtStore: number;
  customerContacted: number;
  completed: number;
  unavailable: number;
  cancelled: number;
}
