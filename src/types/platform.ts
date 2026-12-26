export type StoreVerificationStatus = 'provisional' | 'verified';

export type RepairStage =
  | 'Received'
  | 'Inspecting'
  | 'In Repair'
  | 'Ready for Pickup'
  | 'Collected'
  | 'Declined'
  | 'Cancelled';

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
  isDemoRecord: boolean;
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
  isDemoRecord: boolean;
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
  isDemoRecord: boolean;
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

// ---------------------------------------------------------------------------
// ₹500 Welcome Voucher & Configurable Loyalty Policy
// ---------------------------------------------------------------------------
export type WelcomeVoucherStatus = 'Available' | 'Redeemed' | 'Expired' | 'Cancelled';

export interface WelcomeVoucher {
  id: string;
  customerId: string;
  voucherCode: string;
  qrOpaqueToken: string; // Opaque identifier only — zero raw PII in QR
  amountInr: number;
  issuedAt: string;
  expiresAt: string;
  status: WelcomeVoucherStatus;
  termsSummary: string;
  redeemedAt?: string;
  redeemedStoreId?: string;
  redeemedStoreName?: string;
  verifiedByStaff?: string;
  isDemoRecord: boolean;
}

export interface RewardConfig {
  welcomeVoucherAmountInr: number;
  welcomeVoucherValidityDays: number;
  welcomeVoucherTerms: string;
  dailyCheckInCoins: number;
  coinInrValue: number; // 1 SPEXSY Coin = ₹1
  minCoinsToRedeem: number;
  maxCoinsPerVisitLabel: string; // Configurable policy label
  coinExpiryPolicyLabel: string; // Configurable policy label
  stackingPolicyLabel: string;   // Configurable policy label
  referralPolicyNote: string;    // Configurable policy note
}

// ---------------------------------------------------------------------------
// SPEXSY Coins Wallet, Daily Check-In & In-Store Coin Redemption
// ---------------------------------------------------------------------------
export type CoinTransactionType =
  | 'Daily Check-In'
  | 'In-Store Redemption'
  | 'Staff Credit Adjustment'
  | 'Staff Debit Adjustment'
  | 'Referral Reward';

export interface CoinTransaction {
  id: string;
  type: CoinTransactionType;
  coinsDelta: number; // positive or negative
  balanceAfter: number;
  referenceCode: string;
  description: string;
  timestamp: string;
  storeName?: string;
  actedByStaff?: string;
  isDemoRecord: boolean;
}

export interface DailyCheckInRecord {
  dateIst: string; // YYYY-MM-DD in Asia/Kolkata
  coinsAwarded: number;
  claimedAtLabel: string;
}

export type CoinRedemptionStatus =
  | 'Pending Store Verification'
  | 'Approved & Redeemed'
  | 'Rejected'
  | 'Cancelled';

export interface CoinRedemptionRequest {
  id: string;
  customerId: string;
  customerName: string;
  referenceCode: string;
  qrOpaqueToken: string;
  coinsRequested: number;
  equivalentInr: number;
  storeId: string;
  storeName: string;
  status: CoinRedemptionStatus;
  createdAt: string;
  resolvedAt?: string;
  verifiedByStaff?: string;
  staffNote?: string;
  isDemoRecord: boolean;
}

export interface CoinWalletState {
  customerId: string;
  balance: number;
  totalEarned: number;
  totalRedeemed: number;
  currentStreak: number;
  longestStreak: number;
  lastCheckInDateIst: string | null;
  checkInHistory: DailyCheckInRecord[];
  transactions: CoinTransaction[];
  redemptionRequests: CoinRedemptionRequest[];
}

// ---------------------------------------------------------------------------
// Eyewear Frame Requests (Offline Discovery -> Store Verification)
// ---------------------------------------------------------------------------
export type FrameRequestStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Availability Confirmed'
  | 'Ready for Store Visit'
  | 'Completed'
  | 'Unavailable'
  | 'Cancelled';

export interface FrameRequestTimelineEntry {
  status: FrameRequestStatus;
  timestamp: string;
  note: string;
  updatedBy: string;
}

export interface FrameRequest {
  id: string;
  referenceCode: string;
  customerId: string;
  customerName: string;
  mobileNumber: string;
  email?: string;
  productId?: string;
  frameName: string;
  category: 'Eyeglasses' | 'Sunglasses' | 'Computer' | 'Kids';
  preferredShape: string;
  preferredColour: string;
  preferredMaterial: string;
  previewImageUrl?: string;
  uploadedReferenceName?: string;
  uploadedReferenceUrl?: string; // In-memory object URL only
  preferredStoreId: string;
  preferredStoreName: string;
  notes?: string;
  status: FrameRequestStatus;
  staffNote?: string;
  createdAt: string;
  timeline: FrameRequestTimelineEntry[];
  isDemoRecord: boolean;
}

export interface RequestFramePrefill {
  productId?: string;
  variantId?: string;
  frameName?: string;
  category?: 'Eyeglasses' | 'Sunglasses' | 'Computer' | 'Kids';
  preferredShape?: string;
  preferredColour?: string;
  preferredMaterial?: string;
  previewImageUrl?: string;
  notes?: string;
}

// ---------------------------------------------------------------------------
// Contact Lenses & 3 km Local Delivery / Store Pickup Fulfilment
// ---------------------------------------------------------------------------
export type ContactLensFulfilmentMode = 'local_delivery' | 'store_pickup';

export type ContactLensFulfilmentStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready for Pickup'
  | 'Out for Delivery'
  | 'Completed'
  | 'Cancelled'
  | 'Unavailable';

export interface ContactLensCategory {
  id: string;
  slug: string;
  name: string;
  shortTag: string;
  replacementSchedule: string;
  summary: string;
  idealFor: string;
  careGuidance: string[];
  options: string[];
  image: string;
  enabled: boolean;
}

export interface DeliveryEligibilityResult {
  eligible: boolean;
  distanceKm: number;
  radiusLimitKm: number;
  nearestStoreId: string;
  nearestStoreName: string;
  message: string;
  coordinates: { lat: number; lng: number };
}

export interface ContactLensTimelineEntry {
  status: ContactLensFulfilmentStatus;
  timestamp: string;
  note: string;
  updatedBy: string;
}

export interface ContactLensRequest {
  id: string;
  referenceCode: string;
  customerId: string;
  customerName: string;
  mobileNumber: string;
  email?: string;
  categoryId: string;
  categoryName: string;
  optionLabel: string;
  quantityBoxes: number;
  prescriptionDetails?: string;
  prescriptionFileName?: string;
  prescriptionPreviewUrl?: string; // In-memory object URL only
  prescriptionVerified: boolean;
  fulfilmentMode: ContactLensFulfilmentMode;
  storeId: string;
  storeName: string;
  deliveryAddress?: {
    addressLine: string;
    locality: string;
    pincode: string;
    instructions?: string;
    distanceKm: number;
    coordinates: { lat: number; lng: number };
  };
  status: ContactLensFulfilmentStatus;
  staffNote?: string;
  createdAt: string;
  timeline: ContactLensTimelineEntry[];
  isDemoRecord: boolean;
}

