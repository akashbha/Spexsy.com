export type StoreVerificationStatus = 'provisional' | 'verified';

export type RepairStage =
  | 'Received'
  | 'Inspecting'
  | 'In Repair'
  | 'Ready for Pickup'
  | 'Collected';

export interface RepairTimelineEntry {
  stage: RepairStage;
  timestamp: string;
  note: string;
  updatedBy: string;
}

export interface TrackedRepair {
  id: string;
  referenceCode: string;
  customerId: string;
  customerName: string;
  mobileNumber: string;
  storeId: string;
  storeName: string;
  frameModel: string;
  issueDescription: string;
  photoName?: string;
  status: RepairStage;
  lastUpdated: string;
  staffNote: string;
  collectionInstructions?: string;
  timeline: RepairTimelineEntry[];
  isDemoRecord: true;
}

export type PrescriptionStatus = 'Submitted' | 'Reviewed';

export interface PrescriptionSubmission {
  id: string;
  referenceCode: string;
  customerId: string;
  customerName: string;
  storeId: string;
  storeName: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  previewUrl?: string; // In-memory object URL only; never persisted to localStorage
  notes?: string;
  status: PrescriptionStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  staffReviewNote?: string;
  isDemoRecord: true;
}

export type RewardType = 'welcome' | 'birthday';
export type RewardStatus = 'Available' | 'Redeemed' | 'Pending Verification';

export interface MemberReward {
  id: string;
  type: RewardType;
  title: string;
  couponCode: string;
  benefitSummary: string; // Configurable label; never fabricated rupee discounts
  eligibilityNote: string;
  expiryLabel: string; // Configurable / pending store policy
  status: RewardStatus;
  redeemedAt?: string;
  redeemedStoreName?: string;
  verifiedByStaff?: string;
}

export interface VerifiedPurchaseRecord {
  id: string;
  referenceCode: string;
  customerId: string;
  customerName: string;
  storeId: string;
  storeName: string;
  verifiedAt: string;
  verifiedBy: string;
  summary: string;
}

export interface CustomerMembership {
  customerId: string;
  memberCode: string;
  tierLabel: string;
  joinedLabel: string;
  homeStoreId: string;
  verifiedVisitsCount: number;
  hasVerifiedPurchase: boolean;
  verifiedPurchases: VerifiedPurchaseRecord[];
  rewards: MemberReward[];
}

export type ReferralStatus = 'Invited' | 'Visited Studio' | 'Verified';

export interface ReferralEntry {
  id: string;
  friendName: string;
  friendContactMasked: string;
  invitedAt: string;
  status: ReferralStatus;
  storeName?: string;
  rewardNote: string;
}

export interface CareActivityLog {
  id: string;
  type: 'cleaning' | 'adjustment' | 'inspection' | 'storage';
  title: string;
  completedAt: string;
  notes?: string;
}

export interface CareTaskItem {
  id: string;
  title: string;
  cadenceLabel: string; // User-configurable personal habit cadence
  dueDateLabel: string;
  completed: boolean;
  category: 'cleaning' | 'adjustment' | 'inspection';
}

export interface EyeCareReminder {
  id: string;
  title: string;
  scheduledDateIso: string;
  scheduledDateLabel: string;
  storeId: string;
  storeName: string;
  channel: 'SMS' | 'Email' | 'Both';
  enabled: boolean;
  consentGiven: boolean;
  status: 'Upcoming' | 'Sent (Demo)' | 'Paused';
}

export interface ChallengeTask {
  id: string;
  dayLabel: string;
  title: string;
  habitDetail: string;
  completed: boolean;
}

export interface VisitFeedback {
  id: string;
  customerId: string;
  customerName: string;
  mobileNumber: string;
  visitRef?: string;
  storeId: string;
  storeName: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  callbackRequested: boolean;
  callbackResolved: boolean;
  submittedAt: string;
  isDemoRecord: true;
}

export interface StaffSession {
  signedIn: boolean;
  staffName: string;
  role: 'Store Manager' | 'Optometrist' | 'Workshop Specialist';
  assignedStoreId: 'all' | 'spexsy-kengeri' | 'spexsy-mallathalli';
}

export interface StaffAuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  targetRef: string;
  storeName: string;
}
