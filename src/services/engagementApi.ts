import type {
  AdminCustomerRecord,
  BirthdayPrivilegeRecord,
  CreateCustomerFeedbackInput,
  CreateCustomerReferralInput,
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
} from '../../shared/contracts/adminEngagement';
import { apiRequest } from './apiClient';

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '' && v !== 'all') {
      qs.set(k, String(v));
    }
  }
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : '';
}

export const engagementApi = {
  // Customer endpoints
  listMyPurchases(): Promise<{ purchases: VerifiedPurchaseRecord[] }> {
    return apiRequest<{ purchases: VerifiedPurchaseRecord[] }>(
      '/api/v1/customers/me/purchases'
    ).then((r) => r.data);
  },

  claimBirthdayBenefit(): Promise<{ birthdayPrivilege: BirthdayPrivilegeRecord }> {
    return apiRequest<{ birthdayPrivilege: BirthdayPrivilegeRecord }>(
      '/api/v1/customers/me/birthday-benefit/claim',
      { method: 'POST', body: {} }
    ).then((r) => r.data);
  },

  submitReferral(input: CreateCustomerReferralInput): Promise<{ referral: StaffReferralRecord }> {
    return apiRequest<{ referral: StaffReferralRecord }>('/api/v1/customers/me/referrals', {
      method: 'POST',
      body: input,
    }).then((r) => r.data);
  },

  listMyFeedback(): Promise<{ feedback: VisitFeedbackRecord[] }> {
    return apiRequest<{ feedback: VisitFeedbackRecord[] }>('/api/v1/customers/me/feedback').then(
      (r) => r.data
    );
  },

  submitFeedback(input: CreateCustomerFeedbackInput): Promise<{ feedback: VisitFeedbackRecord }> {
    return apiRequest<{ feedback: VisitFeedbackRecord }>('/api/v1/customers/me/feedback', {
      method: 'POST',
      body: input,
    }).then((r) => r.data);
  },

  // Staff endpoints
  staffListCustomers(
    query: PaginationQuery = {}
  ): Promise<PaginatedEngagementResult<AdminCustomerRecord>> {
    return apiRequest<PaginatedEngagementResult<AdminCustomerRecord>>(
      `/api/v1/staff/customers${buildQuery({ ...query })}`
    ).then((r) => r.data);
  },

  staffListPurchases(
    query: PaginationQuery & { customerId?: string } = {}
  ): Promise<PaginatedEngagementResult<VerifiedPurchaseRecord>> {
    return apiRequest<PaginatedEngagementResult<VerifiedPurchaseRecord>>(
      `/api/v1/staff/purchases${buildQuery({ ...query })}`
    ).then((r) => r.data);
  },

  staffCreatePurchase(payload: {
    customerId: string;
    storeId: string;
    billReference?: string;
    amountInr?: number;
    summary: string;
    category?: string;
    notes?: string;
  }): Promise<{ purchase: VerifiedPurchaseRecord }> {
    return apiRequest<{ purchase: VerifiedPurchaseRecord }>('/api/v1/staff/purchases', {
      method: 'POST',
      body: payload,
    }).then((r) => r.data);
  },

  staffListBirthdayPrivileges(
    query: PaginationQuery & { month?: number; year?: number } = {}
  ): Promise<PaginatedEngagementResult<BirthdayPrivilegeRecord>> {
    return apiRequest<PaginatedEngagementResult<BirthdayPrivilegeRecord>>(
      `/api/v1/staff/birthday-privileges${buildQuery({ ...query })}`
    ).then((r) => r.data);
  },

  staffUpdateBirthdayPrivilege(
    id: string,
    payload: UpdateBirthdayPrivilegeInput
  ): Promise<{ birthdayPrivilege: BirthdayPrivilegeRecord }> {
    return apiRequest<{ birthdayPrivilege: BirthdayPrivilegeRecord }>(
      `/api/v1/staff/birthday-privileges/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: payload }
    ).then((r) => r.data);
  },

  staffListReferrals(
    query: PaginationQuery = {}
  ): Promise<PaginatedEngagementResult<StaffReferralRecord>> {
    return apiRequest<PaginatedEngagementResult<StaffReferralRecord>>(
      `/api/v1/staff/referrals${buildQuery({ ...query })}`
    ).then((r) => r.data);
  },

  staffUpdateReferral(
    id: string,
    payload: UpdateStaffReferralInput
  ): Promise<{ referral: StaffReferralRecord }> {
    return apiRequest<{ referral: StaffReferralRecord }>(
      `/api/v1/staff/referrals/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: payload }
    ).then((r) => r.data);
  },

  staffListFeedback(
    query: PaginationQuery & { callbackOnly?: boolean } = {}
  ): Promise<PaginatedEngagementResult<VisitFeedbackRecord>> {
    return apiRequest<PaginatedEngagementResult<VisitFeedbackRecord>>(
      `/api/v1/staff/feedback${buildQuery({ ...query })}`
    ).then((r) => r.data);
  },

  staffUpdateFeedback(
    id: string,
    payload: UpdateStaffFeedbackInput
  ): Promise<{ feedback: VisitFeedbackRecord }> {
    return apiRequest<{ feedback: VisitFeedbackRecord }>(
      `/api/v1/staff/feedback/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: payload }
    ).then((r) => r.data);
  },

  staffListEnquiries(
    query: PaginationQuery = {}
  ): Promise<PaginatedEngagementResult<StaffEnquiryRecord>> {
    return apiRequest<PaginatedEngagementResult<StaffEnquiryRecord>>(
      `/api/v1/staff/enquiries${buildQuery({ ...query })}`
    ).then((r) => r.data);
  },

  staffUpdateEnquiry(
    id: string,
    payload: UpdateStaffEnquiryInput
  ): Promise<{ enquiry: StaffEnquiryRecord }> {
    return apiRequest<{ enquiry: StaffEnquiryRecord }>(
      `/api/v1/staff/enquiries/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: payload }
    ).then((r) => r.data);
  },

  staffGetAnalytics(): Promise<{ analytics: EngagementAnalyticsSummary }> {
    return apiRequest<{ analytics: EngagementAnalyticsSummary }>(
      '/api/v1/staff/engagement/analytics'
    ).then((r) => r.data);
  },
};
