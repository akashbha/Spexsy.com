export type EngagementStoreFilter = 'spexsy-kengeri' | 'spexsy-mallathalli';

export interface PaginationQuery {
  search?: string;
  storeId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedEngagementResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface VerifiedPurchaseRecord {
  id: string;
  referenceCode: string;
  customerId: string;
  customerName?: string;
  customerMobileMasked?: string;
  storeId: string;
  billReference?: string;
  amountPaise?: number;
  summary: string;
  category: string;
  notes?: string;
  verifiedByStaffId?: string;
  verifiedAt: string;
  createdAt: string;
}

export interface CreateVerifiedPurchaseInput {
  customerId: string;
  storeId: string;
  billReference?: string;
  amountPaise?: number;
  summary: string;
  category?: string;
  notes?: string;
}

export interface AdminCustomerRecord {
  customerId: string;
  fullName: string;
  mobileMasked: string;
  email: string;
  preferredStoreId: string;
  birthMonth?: string;
  mobileVerified: boolean;
  emailVerified: boolean;
  registeredAt: string;
  verifiedPurchasesCount: number;
  totalPurchasePaise: number;
  coinBalance: number;
}

export type BirthdayPrivilegeStatus = 'eligible' | 'claimed' | 'redeemed' | 'expired' | 'revoked';

export interface BirthdayPrivilegeRecord {
  id: string;
  customerId: string;
  customerName: string;
  customerMobileMasked: string;
  benefitYear: number;
  birthMonth: number;
  storeId?: string;
  referenceCode: string;
  status: BirthdayPrivilegeStatus;
  benefitDescription: string;
  claimedAt?: string;
  redeemedAt?: string;
  redeemedStoreId?: string;
  billReference?: string;
  processedByStaffId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateBirthdayPrivilegeInput {
  status: BirthdayPrivilegeStatus;
  storeId?: string;
  billReference?: string;
  notes?: string;
}

export type ReferralDbStatus = 'invited' | 'visited_studio' | 'verified' | 'rejected_abuse';

export interface StaffReferralRecord {
  id: string;
  referrerCustomerId: string;
  referrerName: string;
  referrerMobileMasked: string;
  referralCode: string;
  friendName: string;
  friendContactMasked: string;
  referredCustomerId?: string;
  status: ReferralDbStatus;
  storeId?: string;
  verifiedPurchaseRef?: string;
  verifiedPurchaseId?: string;
  rewardNote: string;
  staffNotes?: string;
  verifiedByStaffId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCustomerReferralInput {
  friendName: string;
  friendMobile: string;
  storeId?: string;
}

export interface UpdateStaffReferralInput {
  status: ReferralDbStatus;
  storeId?: string;
  verifiedPurchaseRef?: string;
  verifiedPurchaseId?: string;
  rewardNote?: string;
  staffNotes?: string;
}

export type VisitFeedbackStatus = 'open' | 'in_progress' | 'resolved' | 'archived';

export interface VisitFeedbackRecord {
  id: string;
  customerId: string;
  customerName: string;
  appointmentId?: string;
  storeId: string;
  visitRef?: string;
  rating: number;
  comment: string;
  callbackRequested: boolean;
  callbackResolved: boolean;
  status: VisitFeedbackStatus;
  staffNotes?: string;
  resolvedByStaffId?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface CreateCustomerFeedbackInput {
  storeId: string;
  rating: number;
  comment: string;
  callbackRequested: boolean;
  visitRef?: string;
  appointmentId?: string;
}

export interface UpdateStaffFeedbackInput {
  status?: VisitFeedbackStatus;
  callbackResolved?: boolean;
  staffNotes?: string;
}

export type EnquiryStatus = 'open' | 'replied' | 'closed';

export interface StaffEnquiryRecord {
  id: string;
  customerId?: string;
  storeId?: string;
  customerName: string;
  contact: string;
  topic: string;
  message: string;
  status: EnquiryStatus;
  staffNotes?: string;
  repliedByStaffId?: string;
  repliedAt?: string;
  createdAt: string;
}

export interface UpdateStaffEnquiryInput {
  status: EnquiryStatus;
  staffNotes?: string;
}

export interface EngagementAnalyticsSummary {
  totalCustomers: number;
  totalVerifiedPurchases: number;
  totalVerifiedRevenuePaise: number;
  birthdayPrivileges: {
    eligible: number;
    claimed: number;
    redeemed: number;
  };
  referrals: {
    invited: number;
    visitedStudio: number;
    verified: number;
    rejectedAbuse: number;
  };
  feedback: {
    total: number;
    openCallbacks: number;
    averageRating: number;
  };
  openEnquiries: number;
}
