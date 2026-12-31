import type {
  AdminCustomerRecord,
  BirthdayPrivilegeRecord,
  CreateCustomerFeedbackInput,
  CreateCustomerReferralInput,
  CreateVerifiedPurchaseInput,
  EngagementAnalyticsSummary,
  PaginatedEngagementResult,
  PaginationQuery,
  StaffEnquiryRecord,
  StaffReferralRecord,
  UpdateBirthdayPrivilegeInput,
  UpdateStaffEnquiryInput,
  UpdateStaffFeedbackInput,
  UpdateStaffReferralInput,
  VerifiedPurchaseRecord,
  VisitFeedbackRecord,
} from '../../../shared/contracts/adminEngagement.js';

export interface EngagementRepository {
  // Customer & Verified Purchases (Module 10)
  listStaffCustomers(
    allowedStoreIds: string[],
    query: PaginationQuery
  ): Promise<PaginatedEngagementResult<AdminCustomerRecord>>;
  listCustomerPurchases(customerId: string): Promise<VerifiedPurchaseRecord[]>;
  listStaffPurchases(
    allowedStoreIds: string[],
    query: PaginationQuery & { customerId?: string }
  ): Promise<PaginatedEngagementResult<VerifiedPurchaseRecord>>;
  createVerifiedPurchase(
    staffId: string,
    input: CreateVerifiedPurchaseInput
  ): Promise<VerifiedPurchaseRecord>;

  // Birthday Privileges (Module 11)
  claimCustomerBirthdayBenefit(customerId: string): Promise<BirthdayPrivilegeRecord>;
  listStaffBirthdayPrivileges(
    allowedStoreIds: string[],
    query: PaginationQuery & { month?: number; year?: number }
  ): Promise<PaginatedEngagementResult<BirthdayPrivilegeRecord>>;
  updateStaffBirthdayPrivilege(
    id: string,
    staffId: string,
    allowedStoreIds: string[],
    input: UpdateBirthdayPrivilegeInput
  ): Promise<BirthdayPrivilegeRecord>;

  // Referrals (Module 12)
  createCustomerReferral(
    customerId: string,
    input: CreateCustomerReferralInput
  ): Promise<StaffReferralRecord>;
  listStaffReferrals(
    allowedStoreIds: string[],
    query: PaginationQuery
  ): Promise<PaginatedEngagementResult<StaffReferralRecord>>;
  updateStaffReferral(
    id: string,
    staffId: string,
    allowedStoreIds: string[],
    input: UpdateStaffReferralInput
  ): Promise<StaffReferralRecord>;

  // Visit Feedback & Callbacks (Module 13)
  listCustomerFeedback(customerId: string): Promise<VisitFeedbackRecord[]>;
  createCustomerFeedback(
    customerId: string,
    input: CreateCustomerFeedbackInput
  ): Promise<VisitFeedbackRecord>;
  listStaffFeedback(
    allowedStoreIds: string[],
    query: PaginationQuery & { callbackOnly?: boolean }
  ): Promise<PaginatedEngagementResult<VisitFeedbackRecord>>;
  updateStaffFeedback(
    id: string,
    staffId: string,
    allowedStoreIds: string[],
    input: UpdateStaffFeedbackInput
  ): Promise<VisitFeedbackRecord>;

  // General Studio Enquiries Oversight (Module 14)
  listStaffEnquiries(
    allowedStoreIds: string[],
    query: PaginationQuery
  ): Promise<PaginatedEngagementResult<StaffEnquiryRecord>>;
  updateStaffEnquiry(
    id: string,
    staffId: string,
    allowedStoreIds: string[],
    input: UpdateStaffEnquiryInput
  ): Promise<StaffEnquiryRecord>;

  // Live Analytics Summary (Module 05)
  getEngagementAnalytics(allowedStoreIds: string[]): Promise<EngagementAnalyticsSummary>;
}
