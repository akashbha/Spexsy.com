import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type {
  BirthdayBenefit,
  ChallengeRecord,
  CoinRedemptionRequest,
  CoinWallet,
  ReferralSummary,
} from '../../../shared/contracts/loyalty.js';
import { assertStaffPermission } from '../../authorization/authorize.js';
import type { ServerConfig } from '../../config/env.js';
import { assertSameOriginCsrf, readJsonBody, sendSuccess } from '../../core/http.js';
import {
  MethodNotAllowedError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../errors/AppError.js';
import { resolveAuthContext, resolveStaffAuthContext } from '../../middleware/auth.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';

function getIstDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

const wallets = new Map<string, CoinWallet>();
const redemptions = new Map<string, CoinRedemptionRequest>();
const referrals = new Map<string, ReferralSummary>();
const birthdays = new Map<string, BirthdayBenefit>();
const joinedChallenges = new Map<string, Set<string>>();

function getOrCreateWallet(customerId: string): CoinWallet {
  let w = wallets.get(customerId);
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
    wallets.set(customerId, w);
  }
  return w;
}

export async function handleLoyaltyRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  method: string,
  repos: RepositoryRegistry,
  config: ServerConfig,
  requestId = 'req'
): Promise<boolean> {
  const path = url.pathname;

  if (path === '/api/v1/customers/me/loyalty/wallet') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    sendSuccess(res, 200, { wallet: getOrCreateWallet(ctx.identity.customerId) }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/loyalty/check-in') {
    if (method !== 'POST') throw new MethodNotAllowedError(['POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    assertSameOriginCsrf(req, config);

    const w = getOrCreateWallet(ctx.identity.customerId);
    const todayIst = getIstDate();
    if (w.lastCheckInIstDate === todayIst) {
      throw new ValidationError('Daily check-in already claimed for today (IST).');
    }
    w.balance += 1;
    w.availableBalance = Math.max(0, w.balance - w.heldCoins);
    w.totalEarned += 1;
    w.currentStreak += 1;
    w.longestStreak = Math.max(w.longestStreak, w.currentStreak);
    w.lastCheckInIstDate = todayIst;
    w.transactions.unshift({
      id: crypto.randomUUID(),
      delta: 1,
      type: 'DAILY_CHECK_IN',
      note: `Daily check-in (${todayIst})`,
      createdAt: new Date().toISOString(),
    });
    sendSuccess(res, 200, { wallet: w }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/loyalty/redemptions') {
    if (method !== 'GET' && method !== 'POST') throw new MethodNotAllowedError(['GET', 'POST']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    if (method === 'GET') {
      const customerId = ctx.identity.customerId;
      const items = Array.from(redemptions.values()).filter((r) => r.customerId === customerId);
      sendSuccess(res, 200, { redemptions: items }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, 4096)) as {
      coins?: number;
      storeId?: 'kengeri' | 'mallathalli';
    };
    const coins = Number(body.coins);
    if (!Number.isInteger(coins) || coins <= 0) {
      throw new ValidationError('Valid positive coin amount required.');
    }
    const w = getOrCreateWallet(ctx.identity.customerId);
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
      customerId: ctx.identity.customerId,
      coins,
      storeId: body.storeId === 'mallathalli' ? 'mallathalli' : 'kengeri',
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };
    redemptions.set(rec.id, rec);
    sendSuccess(res, 201, { redemption: rec, wallet: w }, requestId);
    return true;
  }

  const staffRedeemMatch = path.match(/^\/api\/v1\/staff\/loyalty\/redemptions\/([^/]+)$/);
  if (staffRedeemMatch) {
    if (method !== 'PATCH') throw new MethodNotAllowedError(['PATCH']);
    const ctx = await resolveStaffAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
      throw new UnauthorizedError('Staff authentication required.');
    }
    const staffRec = await repos.staff.findById(ctx.identity.staffId);
    if (!staffRec || !staffRec.isActive) throw new UnauthorizedError('Staff inactive.');
    assertStaffPermission(repos.staff.toPublicProfile(staffRec), 'coins:approve');
    assertSameOriginCsrf(req, config);

    const rec = redemptions.get(staffRedeemMatch[1]);
    if (!rec) throw new NotFoundError('Redemption request not found.');
    if (rec.status !== 'PENDING') throw new ValidationError('Redemption already processed.');

    const body = (await readJsonBody(req, 4096)) as {
      status?: 'APPROVED' | 'REJECTED';
      invoiceRef?: string;
    };
    const w = getOrCreateWallet(rec.customerId);
    w.heldCoins = Math.max(0, w.heldCoins - rec.coins);
    if (body.status === 'APPROVED') {
      w.balance = Math.max(0, w.balance - rec.coins);
      w.totalRedeemed += rec.coins;
      rec.status = 'APPROVED';
      rec.invoiceRef = body.invoiceRef;
    } else {
      rec.status = 'REJECTED';
    }
    w.availableBalance = Math.max(0, w.balance - w.heldCoins);
    rec.actedByStaffId = staffRec.id;
    rec.updatedAt = new Date().toISOString();
    sendSuccess(res, 200, { redemption: rec }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/referrals') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    let ref = referrals.get(ctx.identity.customerId);
    if (!ref) {
      ref = {
        customerId: ctx.identity.customerId,
        referralCode: `SPX-REF-${ctx.identity.customerId.slice(-6).toUpperCase()}`,
        referrals: [],
      };
      referrals.set(ctx.identity.customerId, ref);
    }
    sendSuccess(res, 200, { referral: ref }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/birthday-benefit') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    let b = birthdays.get(ctx.identity.customerId);
    if (!b) {
      b = {
        customerId: ctx.identity.customerId,
        eligible: true,
        claimed: false,
        redeemed: false,
        description: 'SPEXSY Birthday Studio Privilege (configurable)',
      };
      birthdays.set(ctx.identity.customerId, b);
    }
    sendSuccess(res, 200, { birthdayBenefit: b }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/challenges') {
    if (method !== 'GET') throw new MethodNotAllowedError(['GET']);
    const ctx = await resolveAuthContext(req, config, repos);
    if (ctx.identity.kind !== 'customer') throw new UnauthorizedError('Customer auth required.');
    const joined = joinedChallenges.get(ctx.identity.customerId) ?? new Set<string>();
    const list: ChallengeRecord[] = [
      {
        id: 'ch-checkup',
        title: 'Annual Vision Checkup',
        description: 'Complete your annual eye checkup at SPEXSY Kengeri or Mallathalli.',
        rewardCoins: 10,
        joined: joined.has('ch-checkup'),
        completed: false,
      },
    ];
    sendSuccess(res, 200, { challenges: list }, requestId);
    return true;
  }

  return false;
}
