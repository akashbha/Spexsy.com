import type {
  BirthdayBenefit,
  ChallengeRecord,
  CoinRedemptionRequest,
  CoinWallet,
  ReferralSummary,
} from '../../../shared/contracts/loyalty.js';

export interface LoyaltyRepository {
  getWallet(customerId: string): Promise<CoinWallet>;
  checkIn(customerId: string): Promise<CoinWallet>;
  listRedemptions(customerId?: string): Promise<CoinRedemptionRequest[]>;
  createRedemption(
    customerId: string,
    coins: number,
    storeId: 'kengeri' | 'mallathalli'
  ): Promise<{ redemption: CoinRedemptionRequest; wallet: CoinWallet }>;
  cancelRedemption(
    customerId: string,
    redemptionId: string
  ): Promise<{ redemption: CoinRedemptionRequest; wallet: CoinWallet }>;
  processRedemption(
    redemptionId: string,
    staffId: string,
    status: 'APPROVED' | 'REJECTED',
    invoiceRef?: string
  ): Promise<CoinRedemptionRequest>;
  getReferrals(customerId: string): Promise<ReferralSummary>;
  getBirthdayBenefit(customerId: string): Promise<BirthdayBenefit>;
  getChallenges(customerId: string): Promise<ChallengeRecord[]>;
  joinChallenge(customerId: string, challengeId: string): Promise<ChallengeRecord[]>;
  adjustCoins(
    customerId: string,
    delta: number,
    reason: string,
    storeId: string,
    staffId: string,
    idempotencyKey?: string
  ): Promise<{ wallet: CoinWallet; transaction: CoinWallet['transactions'][number] }>;
  getRewardConfig(): Promise<Record<string, unknown>>;
  updateRewardConfig(patch: Record<string, unknown>, staffId?: string): Promise<Record<string, unknown>>;
}
