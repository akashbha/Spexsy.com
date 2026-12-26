import type {
  BirthdayBenefit,
  ChallengeRecord,
  CoinRedemptionRequest,
  CoinWallet,
  ReferralSummary,
} from '../../../shared/contracts/loyalty.js';
import type { LoyaltyRepository } from '../interfaces/LoyaltyRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseLoyaltyRepository implements LoyaltyRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  private mapRedemption(row: Record<string, unknown>): CoinRedemptionRequest {
    const rawStatus = String(row.status ?? 'pending_verification');
    const statusMap: Record<string, CoinRedemptionRequest['status']> = {
      pending_verification: 'PENDING',
      PENDING: 'PENDING',
      approved_redeemed: 'APPROVED',
      APPROVED: 'APPROVED',
      rejected: 'REJECTED',
      REJECTED: 'REJECTED',
      cancelled: 'CANCELLED',
      CANCELLED: 'CANCELLED',
    };
    const rawStore = String(row.store_id ?? 'spexsy-kengeri');
    return {
      id: String(row.id),
      reference: String(row.reference_code ?? row.reference ?? ''),
      customerId: String(row.customer_id),
      coins: Number(row.coins_requested ?? row.coins ?? 0),
      storeId: rawStore.includes('mallathalli') ? 'mallathalli' : 'kengeri',
      status: statusMap[rawStatus] ?? 'PENDING',
      invoiceRef: row.staff_note
        ? String(row.staff_note)
        : row.invoice_ref
          ? String(row.invoice_ref)
          : undefined,
      actedByStaffId: row.verified_by_staff
        ? String(row.verified_by_staff)
        : row.acted_by_staff_id
          ? String(row.acted_by_staff_id)
          : undefined,
      createdAt: String(row.created_at ?? new Date().toISOString()),
      updatedAt: String(row.resolved_at ?? row.updated_at ?? row.created_at ?? new Date().toISOString()),
    };
  }

  async getWallet(customerId: string): Promise<CoinWallet> {
    const rows = await this.db.select<Record<string, unknown>>(
      'loyalty_wallets',
      `customer_id=eq.${encodeURIComponent(customerId)}&limit=1`
    );
    const txRows = await this.db.select<Record<string, unknown>>(
      'coin_transactions',
      `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc&limit=50`
    );
    const r = rows[0];
    return {
      customerId,
      balance: Number(r?.balance ?? 0),
      heldCoins: Number(r?.held_coins ?? 0),
      availableBalance: Math.max(0, Number(r?.balance ?? 0) - Number(r?.held_coins ?? 0)),
      totalEarned: Number(r?.total_earned ?? 0),
      totalRedeemed: Number(r?.total_redeemed ?? 0),
      currentStreak: Number(r?.current_streak ?? 0),
      longestStreak: Number(r?.longest_streak ?? 0),
      lastCheckInIstDate: r?.last_check_in_ist_date ? String(r.last_check_in_ist_date) : undefined,
      transactions: txRows.map((t) => ({
        id: String(t.id),
        customerId: String(t.customer_id ?? customerId),
        type: (String(t.transaction_type ?? 'EARNED') as CoinWallet['transactions'][number]['type']),
        delta: Number(t.coins_delta ?? t.delta ?? t.coins ?? 0),
        note: String(t.description ?? t.note ?? t.reason ?? ''),
        createdAt: String(t.created_at ?? new Date().toISOString()),
      })),
    };
  }

  async checkIn(customerId: string): Promise<CoinWallet> {
    await this.db.rpc('loyalty_daily_check_in', { p_customer_id: customerId });
    return this.getWallet(customerId);
  }

  async listRedemptions(customerId?: string): Promise<CoinRedemptionRequest[]> {
    const q = customerId
      ? `customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
      : 'order=created_at.desc';
    const rows = await this.db.select<Record<string, unknown>>('coin_redemption_requests', q);
    return rows.map((r) => this.mapRedemption(r));
  }

  async createRedemption(customerId: string, coins: number, storeId: 'kengeri' | 'mallathalli') {
    const raw = await this.db.rpc<Record<string, unknown>>('create_coin_redemption', {
      p_customer_id: customerId,
      p_coins: coins,
      p_store_id: storeId,
    });
    const wallet = await this.getWallet(customerId);
    return { redemption: this.mapRedemption(raw), wallet };
  }

  async cancelRedemption(customerId: string, redemptionId: string) {
    const raw = await this.db.rpc<Record<string, unknown>>('cancel_coin_redemption', {
      p_customer_id: customerId,
      p_redemption_id: redemptionId,
    });
    const wallet = await this.getWallet(customerId);
    return { redemption: this.mapRedemption(raw), wallet };
  }

  async processRedemption(
    redemptionId: string,
    staffId: string,
    status: 'APPROVED' | 'REJECTED',
    invoiceRef?: string
  ): Promise<CoinRedemptionRequest> {
    const raw = await this.db.rpc<Record<string, unknown>>('process_coin_redemption', {
      p_redemption_id: redemptionId,
      p_staff_id: staffId,
      p_status: status,
      p_invoice_ref: invoiceRef ?? null,
    });
    return this.mapRedemption(raw);
  }

  async getReferrals(customerId: string): Promise<ReferralSummary> {
    const rows = await this.db.select<Record<string, unknown>>(
      'referrals',
      `referrer_customer_id=eq.${encodeURIComponent(customerId)}&order=created_at.desc`
    );
    const statusMap: Record<string, ReferralSummary['referrals'][number]['status']> = {
      pending: 'PENDING',
      registered: 'REGISTERED',
      qualified: 'QUALIFIED',
      rewarded: 'REWARDED',
      rejected: 'REJECTED',
    };
    return {
      customerId,
      referralCode: `SPX-REF-${customerId.slice(-6).toUpperCase()}`,
      referrals: rows.map((r) => ({
        id: String(r.id),
        referredName: String(r.referred_name ?? 'Invited Friend'),
        status: statusMap[String(r.status ?? 'pending').toLowerCase()] ?? 'PENDING',
        createdAt: String(r.created_at ?? new Date().toISOString()),
      })),
    };
  }

  async getBirthdayBenefit(customerId: string): Promise<BirthdayBenefit> {
    const rows = await this.db.select<Record<string, unknown>>(
      'customers',
      `id=eq.${encodeURIComponent(customerId)}&select=birth_month&limit=1`
    );
    const birthMonth = rows[0]?.birth_month ? Number(rows[0].birth_month) : null;
    const currentIstMonth = Number(
      new Intl.DateTimeFormat('en-US', { month: 'numeric', timeZone: 'Asia/Kolkata' }).format(
        new Date()
      )
    );
    const eligible = Boolean(birthMonth && birthMonth === currentIstMonth);
    return {
      customerId,
      eligible,
      claimed: false,
      redeemed: false,
      description: eligible
        ? 'Your birth month studio privilege is active for in-store verification.'
        : 'Add your birth month in your profile to unlock birthday studio privileges.',
    };
  }

  async getChallenges(_customerId: string): Promise<ChallengeRecord[]> {
    return [];
  }

  async joinChallenge(customerId: string, _challengeId: string): Promise<ChallengeRecord[]> {
    return this.getChallenges(customerId);
  }

  async adjustCoins(
    customerId: string,
    delta: number,
    reason: string,
    storeId: string,
    staffId: string
  ): Promise<{ wallet: CoinWallet; transaction: CoinWallet['transactions'][number] }> {
    const raw = await this.db.rpc<Record<string, unknown>>('adjust_loyalty_coins_atomic', {
      p_customer_id: customerId,
      p_delta: delta,
      p_reason: reason,
      p_store_id: storeId,
      p_staff_id: staffId,
    });
    const wallet = await this.getWallet(customerId);
    const transaction: CoinWallet['transactions'][number] = {
      id: String(raw.id),
      delta: Number(raw.coins_delta ?? delta),
      type: 'ADMIN_ADJUSTMENT',
      note: String(raw.description ?? reason),
      createdAt: String(raw.created_at ?? new Date().toISOString()),
    };
    return { wallet, transaction };
  }

  async getRewardConfig(): Promise<Record<string, unknown>> {
    const rows = await this.db.select<Record<string, unknown>>(
      'reward_configurations',
      'id=eq.1&limit=1'
    );
    const row = rows[0] ?? {};
    return {
      dailyCheckinCoins: Number(row.daily_checkin_coins ?? 1),
      coinValueInr: Number(row.coin_value_inr ?? 1),
      maxCoinsPerRedemption: Number(row.max_coins_per_redemption ?? 500),
      referralBonusCoins: Number(row.referral_bonus_coins ?? 50),
      birthdayBonusCoins: Number(row.birthday_bonus_coins ?? 100),
      updatedAt: String(row.updated_at ?? new Date().toISOString()),
    };
  }

  async updateRewardConfig(patch: Record<string, unknown>): Promise<Record<string, unknown>> {
    const updatePayload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof patch.dailyCheckinCoins === 'number') updatePayload.daily_checkin_coins = patch.dailyCheckinCoins;
    if (typeof patch.coinValueInr === 'number') updatePayload.coin_value_inr = patch.coinValueInr;
    if (typeof patch.maxCoinsPerRedemption === 'number') updatePayload.max_coins_per_redemption = patch.maxCoinsPerRedemption;
    if (typeof patch.referralBonusCoins === 'number') updatePayload.referral_bonus_coins = patch.referralBonusCoins;
    if (typeof patch.birthdayBonusCoins === 'number') updatePayload.birthday_bonus_coins = patch.birthdayBonusCoins;
    await this.db.update('reward_configurations', 'id=eq.1', updatePayload);
    return this.getRewardConfig();
  }
}
