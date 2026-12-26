import crypto from 'node:crypto';
import type {
  BirthdayBenefit,
  ChallengeRecord,
  CoinRedemptionRequest,
  CoinWallet,
  ReferralSummary,
} from '../../../shared/contracts/loyalty.js';
import { NotFoundError, ValidationError } from '../../errors/AppError.js';
import type { LoyaltyRepository } from '../interfaces/LoyaltyRepository.js';

function getIstDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export class MemoryLoyaltyRepository implements LoyaltyRepository {
  private readonly wallets = new Map<string, CoinWallet>();
  private readonly redemptions = new Map<string, CoinRedemptionRequest>();
  private readonly referrals = new Map<string, ReferralSummary>();
  private readonly birthdays = new Map<string, BirthdayBenefit>();
  private readonly joinedChallenges = new Map<string, Set<string>>();

  private getOrCreateWallet(customerId: string): CoinWallet {
    let w = this.wallets.get(customerId);
    if (!w) {
      w = {
        customerId,
        balance: 0,
        heldCoins: 0,
        availableBalance: 0,
        totalEarned: 0,
        totalRedeemed: 0,
        currentStreak: 0,
        longestStreak: 0,
        transactions: [],
      };
      this.wallets.set(customerId, w);
    }
    return w;
  }

  async getWallet(customerId: string): Promise<CoinWallet> {
    return this.getOrCreateWallet(customerId);
  }

  async checkIn(customerId: string): Promise<CoinWallet> {
    const w = this.getOrCreateWallet(customerId);
    const todayIst = getIstDate(0);
    if (w.lastCheckInIstDate === todayIst) {
      throw new ValidationError('Daily check-in already claimed for today (IST).');
    }
    const yesterdayIst = getIstDate(-1);
    w.currentStreak = w.lastCheckInIstDate === yesterdayIst ? w.currentStreak + 1 : 1;
    w.longestStreak = Math.max(w.longestStreak, w.currentStreak);
    w.balance += 1;
    w.availableBalance = Math.max(0, w.balance - w.heldCoins);
    w.totalEarned += 1;
    w.lastCheckInIstDate = todayIst;
    w.transactions.unshift({
      id: crypto.randomUUID(),
      delta: 1,
      type: 'DAILY_CHECK_IN',
      note: `Daily check-in (${todayIst})`,
      createdAt: new Date().toISOString(),
    });
    return w;
  }

  async listRedemptions(customerId?: string): Promise<CoinRedemptionRequest[]> {
    const all = Array.from(this.redemptions.values());
    return customerId ? all.filter((r) => r.customerId === customerId) : all;
  }

  async createRedemption(
    customerId: string,
    coins: number,
    storeId: 'kengeri' | 'mallathalli'
  ): Promise<{ redemption: CoinRedemptionRequest; wallet: CoinWallet }> {
    if (!Number.isInteger(coins) || coins <= 0) {
      throw new ValidationError('Valid positive coin amount required.');
    }
    const w = this.getOrCreateWallet(customerId);
    if (coins > w.availableBalance) {
      throw new ValidationError('Insufficient available coins.');
    }
    w.heldCoins += coins;
    w.availableBalance = Math.max(0, w.balance - w.heldCoins);
    w.transactions.unshift({
      id: crypto.randomUUID(),
      delta: -coins,
      type: 'REDEMPTION_HOLD',
      note: 'Held for in-store coin redemption',
      createdAt: new Date().toISOString(),
    });
    const now = new Date().toISOString();
    const rec: CoinRedemptionRequest = {
      id: `cr-${crypto.randomUUID().slice(0, 8)}`,
      reference: `SPX-CR-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      customerId,
      coins,
      storeId,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };
    this.redemptions.set(rec.id, rec);
    return { redemption: rec, wallet: w };
  }

  async cancelRedemption(
    customerId: string,
    redemptionId: string
  ): Promise<{ redemption: CoinRedemptionRequest; wallet: CoinWallet }> {
    const rec = this.redemptions.get(redemptionId);
    if (!rec || rec.customerId !== customerId) {
      throw new NotFoundError('Redemption request not found.');
    }
    if (rec.status !== 'PENDING') {
      throw new ValidationError('Only pending redemption requests can be cancelled.');
    }
    const w = this.getOrCreateWallet(customerId);
    w.heldCoins = Math.max(0, w.heldCoins - rec.coins);
    w.availableBalance = Math.max(0, w.balance - w.heldCoins);
    w.transactions.unshift({
      id: crypto.randomUUID(),
      delta: rec.coins,
      type: 'REDEMPTION_RELEASED',
      note: `Cancelled ${rec.reference}`,
      createdAt: new Date().toISOString(),
    });
    rec.status = 'CANCELLED';
    rec.updatedAt = new Date().toISOString();
    return { redemption: rec, wallet: w };
  }

  async processRedemption(
    redemptionId: string,
    staffId: string,
    status: 'APPROVED' | 'REJECTED',
    invoiceRef?: string
  ): Promise<CoinRedemptionRequest> {
    const rec = this.redemptions.get(redemptionId);
    if (!rec) throw new NotFoundError('Redemption request not found.');
    if (rec.status !== 'PENDING') throw new ValidationError('Redemption already processed.');

    const w = this.getOrCreateWallet(rec.customerId);
    w.heldCoins = Math.max(0, w.heldCoins - rec.coins);
    if (status === 'APPROVED') {
      w.balance = Math.max(0, w.balance - rec.coins);
      w.totalRedeemed += rec.coins;
      rec.status = 'APPROVED';
      rec.invoiceRef = invoiceRef;
      w.transactions.unshift({
        id: crypto.randomUUID(),
        delta: 0,
        type: 'REDEMPTION_APPROVED',
        note: `Approved ${rec.reference}${invoiceRef ? ` (${invoiceRef})` : ''}`,
        createdAt: new Date().toISOString(),
      });
    } else {
      rec.status = 'REJECTED';
      w.transactions.unshift({
        id: crypto.randomUUID(),
        delta: rec.coins,
        type: 'REDEMPTION_RELEASED',
        note: `Rejected ${rec.reference}`,
        createdAt: new Date().toISOString(),
      });
    }
    w.availableBalance = Math.max(0, w.balance - w.heldCoins);
    rec.actedByStaffId = staffId;
    rec.updatedAt = new Date().toISOString();
    return rec;
  }

  async getReferrals(customerId: string): Promise<ReferralSummary> {
    let ref = this.referrals.get(customerId);
    if (!ref) {
      ref = {
        customerId,
        referralCode: `SPX-REF-${customerId.slice(-6).toUpperCase()}`,
        referrals: [],
      };
      this.referrals.set(customerId, ref);
    }
    return ref;
  }

  async getBirthdayBenefit(customerId: string): Promise<BirthdayBenefit> {
    let b = this.birthdays.get(customerId);
    if (!b) {
      b = {
        customerId,
        eligible: true,
        claimed: false,
        redeemed: false,
        description: 'SPEXSY Birthday Studio Privilege (configurable)',
      };
      this.birthdays.set(customerId, b);
    }
    return b;
  }

  async getChallenges(customerId: string): Promise<ChallengeRecord[]> {
    const joined = this.joinedChallenges.get(customerId) ?? new Set<string>();
    return [
      {
        id: 'ch-checkup',
        title: 'Annual Vision Checkup',
        description: 'Complete your annual eye checkup at SPEXSY Kengeri or Mallathalli.',
        rewardCoins: 10,
        joined: joined.has('ch-checkup'),
        completed: false,
      },
    ];
  }

  async joinChallenge(customerId: string, challengeId: string): Promise<ChallengeRecord[]> {
    let joined = this.joinedChallenges.get(customerId);
    if (!joined) {
      joined = new Set<string>();
      this.joinedChallenges.set(customerId, joined);
    }
    joined.add(challengeId);
    return this.getChallenges(customerId);
  }

  private rewardConfig: Record<string, unknown> = {
    dailyCheckinCoins: 1,
    coinInrValue: 1,
    minCoinsToRedeem: 1,
    maxCoinsPerVisit: null,
    coinExpiryDays: null,
    coinStackableWithVoucher: false,
    updatedAt: new Date().toISOString(),
  };

  async adjustCoins(
    customerId: string,
    delta: number,
    reason: string,
    _storeId: string,
    _staffId: string,
    idempotencyKey?: string
  ): Promise<{ wallet: CoinWallet; transaction: CoinWallet['transactions'][number] }> {
    const cleanDelta = Math.trunc(delta);
    if (!cleanDelta) throw new ValidationError('Adjustment delta must be non-zero.');
    if (!reason.trim()) throw new ValidationError('Mandatory audit reason is required.');
    const w = this.getOrCreateWallet(customerId);
    const cleanIdem = idempotencyKey?.trim();
    if (cleanIdem) {
      const existing = w.transactions.find((t) => t.referenceCode === cleanIdem);
      if (existing) {
        if (existing.delta !== cleanDelta || existing.note !== reason.trim()) {
          throw new ValidationError('Idempotency key already used with different adjustment details.');
        }
        return { wallet: w, transaction: existing };
      }
    }
    if (w.balance + cleanDelta < 0 || w.balance + cleanDelta < w.heldCoins) {
      throw new ValidationError('Insufficient available coin balance (held_coins protected).');
    }
    w.balance += cleanDelta;
    if (cleanDelta > 0) w.totalEarned += cleanDelta;
    else w.totalRedeemed += Math.abs(cleanDelta);
    w.availableBalance = Math.max(0, w.balance - w.heldCoins);
    const tx: CoinWallet['transactions'][number] = {
      id: crypto.randomUUID(),
      delta: cleanDelta,
      type: 'ADMIN_ADJUSTMENT',
      note: reason.trim(),
      createdAt: new Date().toISOString(),
      balanceAfter: w.balance,
      referenceCode: cleanIdem || `ADJ-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    };
    w.transactions.unshift(tx);
    return { wallet: w, transaction: tx };
  }

  async getRewardConfig(): Promise<Record<string, unknown>> {
    return { ...this.rewardConfig };
  }

  async updateRewardConfig(patch: Record<string, unknown>): Promise<Record<string, unknown>> {
    this.rewardConfig = { ...this.rewardConfig, ...patch, updatedAt: new Date().toISOString() };
    return { ...this.rewardConfig };
  }
}
