export interface CustomerReminder {
  id: string;
  customerId: string;
  title: string;
  category:
    | 'APPOINTMENT'
    | 'EYE_CHECKUP'
    | 'LENS_REPLACEMENT'
    | 'LENS_REORDER'
    | 'PRESCRIPTION_REVIEW'
    | 'REPAIR_COLLECTION'
    | 'ORDER_PICKUP'
    | 'VOUCHER_EXPIRY';
  dueDateIst: string;
  enabled: boolean;
  completed: boolean;
  createdAt: string;
}

export interface CustomerPrescription {
  storeId?: string;
  id: string;
  customerId: string;
  odSphere?: string;
  odCylinder?: string;
  odAxis?: string;
  odAdd?: string;
  osSphere?: string;
  osCylinder?: string;
  osAxis?: string;
  osAdd?: string;
  prescribedDate?: string;
  practitionerName?: string;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'VERIFIED' | 'NEEDS_CLARIFICATION' | 'REJECTED';
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RepairRequest {
  id: string;
  reference: string;
  customerId: string;
  storeId: 'kengeri' | 'mallathalli';
  issueDescription: string;
  status:
    | 'SUBMITTED'
    | 'RECEIVED'
    | 'UNDER_INSPECTION'
    | 'ESTIMATE_PREPARED'
    | 'AWAITING_CUSTOMER_APPROVAL'
    | 'APPROVED'
    | 'IN_REPAIR'
    | 'READY_FOR_COLLECTION'
    | 'COMPLETED'
    | 'DECLINED'
    | 'CANCELLED';
  estimatePaise?: number;
  staffNote?: string;
  collectionInstructions?: string;
  createdAt: string;
  updatedAt: string;
}
