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
      transactions: txRows.map((t) => {
        const rawType = String(t.transaction_type ?? 'daily_checkin');
        const typeMap: Record<string, CoinWallet['transactions'][number]['type']> = {
          daily_checkin: 'DAILY_CHECK_IN',
          in_store_redemption: 'REDEMPTION_APPROVED',
          staff_credit_adjustment: 'ADMIN_ADJUSTMENT',
          staff_debit_adjustment: 'ADMIN_ADJUSTMENT',
          referral_reward: 'REFERRAL_REWARD',
        };
        return {
          id: String(t.id),
          type: typeMap[rawType] ?? 'DAILY_CHECK_IN',
          delta: Number(t.coins_delta ?? t.delta ?? t.coins ?? 0),
          note: String(t.description ?? t.note ?? t.reason ?? ''),
          createdAt: String(t.created_at ?? new Date().toISOString()),
          balanceAfter: t.balance_after !== undefined ? Number(t.balance_after) : undefined,
          referenceCode: t.reference_code ? String(t.reference_code) : undefined,
          storeId: t.store_id ? String(t.store_id) : undefined,
          actedByStaff: t.acted_by_staff ? String(t.acted_by_staff) : undefined,
        };
      }),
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
    const [members,purchases] = await Promise.all([
      this.db.select<{member_code:string; created_at:string}>('customers',
        'select=member_code,created_at&id=eq.' + encodeURIComponent(customerId) + '&limit=1'),
      this.db.select('verified_purchases','select=id&customer_id=eq.' + encodeURIComponent(customerId) + '&limit=1'),
    ]);
    const statusMap: Record<string, ReferralSummary['referrals'][number]['status']> = {
      invited: 'PENDING', visited_studio: 'REGISTERED', verified: 'QUALIFIED', rejected_abuse: 'REJECTED',
      pending: 'PENDING',
      registered: 'REGISTERED',
      qualified: 'QUALIFIED',
      rewarded: 'REWARDED',
      rejected: 'REJECTED',
    };
    return {
      customerId,
      membership: members[0] && {memberCode: members[0].member_code, joinedAt: members[0].created_at,
        hasVerifiedPurchase: purchases.length > 0},
      referralCode: String(
        rows[0]?.referral_code ||
          (members[0]?.member_code ? `SPX-REF-${members[0].member_code.replace(/^SPX-/, '')}` : '')
      ),
      referrals: rows.map((r) => ({
        id: String(r.id),
        referredName: String(r.friend_name ?? 'Invited Friend'),
        status: statusMap[String(r.status ?? 'pending').toLowerCase()] ?? 'PENDING',
        createdAt: String(r.created_at ?? new Date().toISOString()),
      })),
    };
  }

  async getBirthdayBenefit(customerId: string): Promise<BirthdayBenefit> {
    const year = new Date().getUTCFullYear();
    const [custRows, privRows] = await Promise.all([
      this.db.select<Record<string, unknown>>(
        'customers',
        `id=eq.${encodeURIComponent(customerId)}&select=birth_month&limit=1`
      ),
      this.db.select<Record<string, unknown>>(
        'birthday_privileges',
        `customer_id=eq.${encodeURIComponent(customerId)}&benefit_year=eq.${year}&limit=1`
      ),
    ]);
    const savedBirthMonth = custRows[0]?.birth_month;
    const priv = privRows[0];
    const status = priv ? String(priv.status) : 'eligible';
    return {
      customerId,
      eligible: Boolean(savedBirthMonth),
      claimed: status === 'claimed' || status === 'redeemed',
      redeemed: status === 'redeemed',
      reference: priv?.reference_code ? String(priv.reference_code) : undefined,
      description: savedBirthMonth
        ? String(priv?.benefit_description || 'SPEXSY Birthday Studio Privilege (verified at studio).')
        : 'Add your birth month in Profile to record birthday privilege eligibility.',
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
    staffId: string,
    idempotencyKey?: string
  ): Promise<{ wallet: CoinWallet; transaction: CoinWallet['transactions'][number] }> {
    const raw = await this.db.rpc<Record<string, unknown>>('adjust_loyalty_coins_atomic', {
      p_customer_id: customerId,
      p_delta: delta,
      p_reason: reason,
      p_store_id: storeId,
      p_staff_id: staffId,
      p_idempotency_key: idempotencyKey ?? null,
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
      coinInrValue: Number(row.coin_inr_value ?? 1),
      minCoinsToRedeem: Number(row.min_coins_to_redeem ?? 1),
      maxCoinsPerVisit: row.max_coins_per_visit !== null && row.max_coins_per_visit !== undefined ? Number(row.max_coins_per_visit) : null,
      coinExpiryDays: row.coin_expiry_days !== null && row.coin_expiry_days !== undefined ? Number(row.coin_expiry_days) : null,
      coinStackableWithVoucher: Boolean(row.coin_stackable_with_voucher ?? false),
      referralRewardSummary: String(row.referral_reward_summary ?? ''),
      updatedBy: row.updated_by ? String(row.updated_by) : null,
      updatedAt: String(row.updated_at ?? new Date().toISOString()),
    };
  }

  async updateRewardConfig(patch: Record<string, unknown>, staffId?: string): Promise<Record<string, unknown>> {
    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
      ...(staffId ? { updated_by: staffId } : {}),
    };
    if (typeof patch.dailyCheckinCoins === 'number' && patch.dailyCheckinCoins >= 1) {
      updatePayload.daily_checkin_coins = Math.trunc(patch.dailyCheckinCoins);
    }
    if (typeof patch.coinInrValue === 'number' && patch.coinInrValue > 0) {
      updatePayload.coin_inr_value = patch.coinInrValue;
    }
    if (typeof patch.minCoinsToRedeem === 'number' && patch.minCoinsToRedeem >= 1) {
      updatePayload.min_coins_to_redeem = Math.trunc(patch.minCoinsToRedeem);
    }
    if (patch.maxCoinsPerVisit === null || (typeof patch.maxCoinsPerVisit === 'number' && patch.maxCoinsPerVisit >= 1)) {
      updatePayload.max_coins_per_visit = patch.maxCoinsPerVisit === null ? null : Math.trunc(patch.maxCoinsPerVisit);
    }
    if (patch.coinExpiryDays === null || (typeof patch.coinExpiryDays === 'number' && patch.coinExpiryDays >= 1)) {
      updatePayload.coin_expiry_days = patch.coinExpiryDays === null ? null : Math.trunc(patch.coinExpiryDays);
    }
    if (typeof patch.coinStackableWithVoucher === 'boolean') {
      updatePayload.coin_stackable_with_voucher = patch.coinStackableWithVoucher;
    }
    if (typeof patch.referralRewardSummary === 'string' && patch.referralRewardSummary.trim()) {
      updatePayload.referral_reward_summary = patch.referralRewardSummary.trim();
    }
    await this.db.update('reward_configurations', 'id=eq.1', updatePayload);
    if (staffId) {
      await this.db.insert('staff_activity_logs', {
        staff_id: staffId,
        activity_type: 'UPDATE_REWARD_CONFIG',
        summary: 'Updated reward_configurations singleton',
        metadata: updatePayload,
      });
    }
    return this.getRewardConfig();
  }
}
