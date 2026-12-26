import type {
  BirthdayBenefit,
  ChallengeRecord,
  CoinRedemptionRequest,
  CoinWallet,
  ReferralSummary,
} from '../../shared/contracts/loyalty';
import { apiRequest } from './apiClient';

export const loyaltyApi = {
  getWallet(): Promise<{ wallet: CoinWallet }> {
    return apiRequest<{ wallet: CoinWallet }>('/api/v1/customers/me/loyalty/wallet').then(
      (r) => r.data
    );
  },

  checkIn(): Promise<{ wallet: CoinWallet }> {
    return apiRequest<{ wallet: CoinWallet }>('/api/v1/customers/me/loyalty/check-in', {
      method: 'POST',
    }).then((r) => r.data);
  },

  listRedemptions(): Promise<{ redemptions: CoinRedemptionRequest[] }> {
    return apiRequest<{ redemptions: CoinRedemptionRequest[] }>(
      '/api/v1/customers/me/loyalty/redemptions'
    ).then((r) => r.data);
  },

  requestRedemption(
    coins: number,
    storeId: 'kengeri' | 'mallathalli'
  ): Promise<{ redemption: CoinRedemptionRequest; wallet: CoinWallet }> {
    return apiRequest<{ redemption: CoinRedemptionRequest; wallet: CoinWallet }>(
      '/api/v1/customers/me/loyalty/redemptions',
      { method: 'POST', body: { coins, storeId } }
    ).then((r) => r.data);
  },

  cancelRedemption(id: string): Promise<{ redemption: CoinRedemptionRequest; wallet: CoinWallet }> {
    return apiRequest<{ redemption: CoinRedemptionRequest; wallet: CoinWallet }>(
      `/api/v1/customers/me/loyalty/redemptions/${encodeURIComponent(id)}/cancel`,
      { method: 'POST', body: {} }
    ).then((r) => r.data);
  },

  getReferrals(): Promise<{ referral: ReferralSummary }> {
    return apiRequest<{ referral: ReferralSummary }>('/api/v1/customers/me/referrals').then(
      (r) => r.data
    );
  },

  getBirthdayBenefit(): Promise<{ birthdayBenefit: BirthdayBenefit }> {
    return apiRequest<{ birthdayBenefit: BirthdayBenefit }>(
      '/api/v1/customers/me/birthday-benefit'
    ).then((r) => r.data);
  },

  getChallenges(): Promise<{ challenges: ChallengeRecord[] }> {
    return apiRequest<{ challenges: ChallengeRecord[] }>('/api/v1/customers/me/challenges').then(
      (r) => r.data
    );
  },

  staffListRedemptions(): Promise<{ redemptions: CoinRedemptionRequest[] }> {
    return apiRequest<{ redemptions: CoinRedemptionRequest[] }>(
      '/api/v1/staff/loyalty/redemptions'
    ).then((r) => r.data);
  },

  staffProcessRedemption(
    id: string,
    action: 'APPROVE' | 'REJECT',
    invoiceRef?: string
  ): Promise<{ redemption: CoinRedemptionRequest }> {
    return apiRequest<{ redemption: CoinRedemptionRequest }>(
      `/api/v1/staff/loyalty/redemptions/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: { status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED', invoiceRef },
      }
    ).then((r) => r.data);
  },

  staffAdjustCoins(payload: {
    customerId: string;
    delta: number;
    reason: string;
    storeId: string;
    idempotencyKey: string;
  }): Promise<{ wallet: CoinWallet; transaction: CoinWallet['transactions'][number] }> {
    return apiRequest<{ wallet: CoinWallet; transaction: CoinWallet['transactions'][number] }>(
      '/api/v1/staff/loyalty/adjust',
      {
        method: 'POST',
        body: payload,
      }
    ).then((r) => r.data);
  },

  getRewardConfig(): Promise<{ rewardConfig: Record<string, unknown> }> {
    return apiRequest<{ rewardConfig: Record<string, unknown> }>('/api/v1/loyalty/config').then(
      (r) => r.data
    );
  },

  staffUpdateRewardConfig(
    patch: Record<string, unknown>
  ): Promise<{ rewardConfig: Record<string, unknown> }> {
    return apiRequest<{ rewardConfig: Record<string, unknown> }>('/api/v1/staff/loyalty/config', {
      method: 'PATCH',
      body: patch,
    }).then((r) => r.data);
  },
};
