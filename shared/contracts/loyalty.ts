export interface CoinTransaction {
  id: string;
  delta: number;
  type: 'DAILY_CHECK_IN' | 'REDEMPTION_HOLD' | 'REDEMPTION_APPROVED' | 'REDEMPTION_RELEASED' | 'ADMIN_ADJUSTMENT' | 'REFERRAL_REWARD' | 'CHALLENGE_REWARD';
  note: string;
  createdAt: string;
  balanceAfter?: number;
  referenceCode?: string;
  storeId?: string;
  actedByStaff?: string;
}

export interface CoinWallet {
  customerId: string;
  balance: number;
  heldCoins: number;
  availableBalance: number;
  totalEarned: number;
  totalRedeemed: number;
  currentStreak: number;
  longestStreak: number;
  lastCheckInIstDate?: string;
  transactions: CoinTransaction[];
}

export interface CoinRedemptionRequest {
  id: string;
  reference: string;
  customerId: string;
  coins: number;
  storeId: 'kengeri' | 'mallathalli';
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  invoiceRef?: string;
  actedByStaffId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReferralSummary {
  customerId: string;
  referralCode: string;
  membership?: { memberCode: string; joinedAt: string; hasVerifiedPurchase: boolean };
  referrals: Array<{
    id: string;
    referredName: string;
    status: 'PENDING' | 'REGISTERED' | 'QUALIFIED' | 'REWARDED' | 'REJECTED';
    createdAt: string;
  }>;
}

export interface BirthdayBenefit {
  customerId: string;
  eligible: boolean;
  claimed: boolean;
  redeemed: boolean;
  description: string;
  reference?: string;
}

export interface ChallengeRecord {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  joined: boolean;
  completed: boolean;
}
