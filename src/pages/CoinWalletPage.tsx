import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Coins,
  Gift,
  Info,
  Lock,
  ShieldCheck,
  Store,
  Users,
  XCircle,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { useSpexsy } from '../context/SpexsyContext';
import {
  DailyCheckInWidget,
  SpexsyCoinBadge,
} from '../components/SpexsyCoinVisual';
import { SpexsyQrCode } from '../components/SpexsyQrCode';

export function CoinWalletPage() {

  const { studios, customer } = useSpexsy();
  const {
    coinWallet,
    rewardConfig,
    pendingHeldCoins,
    availableRedeemableCoins,
    requestCoinRedemption,
    cancelCoinRedemption,
  } = usePlatform();

  const [redeemAmount, setRedeemAmount] = useState('5');
  const [selectedStoreId, setSelectedStoreId] = useState(
    customer.preferredStoreId || studios[0]?.id || 'spexsy-kengeri'
  );
  const [redeemFeedback, setRedeemFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleRequestRedemption = (e: FormEvent) => {
    e.preventDefault();
    const store = studios.find((s) => s.id === selectedStoreId) || studios[0];
    const res = requestCoinRedemption(
      Number(redeemAmount),
      store.id,
      store.name
    );
    setRedeemFeedback({ ok: res.ok, message: res.message });
  };

  if (!customer.signedIn) {
    return (
      <div className="bg-[#F8F6EF] min-h-screen py-14 lg:py-20">
        <div className="max-w-3xl mx-auto px-5 space-y-6">
          <div className="rounded-3xl bg-[#111111] text-[#F8F6EF] p-7 sm:p-10 space-y-5 border border-[#D7F542]/30">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#D7F542]/15 text-[#D7F542] border border-[#D7F542]/30 font-mono text-[11px] uppercase tracking-widest">
                  <Lock className="w-3.5 h-3.5" />
                  Member Rewards Wallet
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
                  SPEXSY Coins Rewards Wallet
                </h1>
                <p className="text-sm text-[#F8F6EF]/80 max-w-xl leading-relaxed">
                  Sign in to view your personal coin balance, daily check-in streak, and in-store redemption codes. Every{' '}
                  <strong className="text-[#D7F542]">1 SPEXSY Coin = ₹{rewardConfig.coinInrValue}</strong>{' '}
                  in eligible in-store value at SPEXSY Kengeri &amp; Mallathalli.
                </p>
              </div>
              <SpexsyCoinBadge size={84} />
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/account?redirect=/rewards/wallet"
                className="inline-flex items-center gap-2 min-h-[46px] px-6 py-3 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#111111] text-xs font-bold transition-colors"
              >
                Sign In to Open Wallet
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/account?mode=register&redirect=/rewards/wallet"
                className="inline-flex items-center gap-2 min-h-[46px] px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-[#F8F6EF] text-xs font-bold transition-colors"
              >
                Create Account (₹500 Voucher)
              </Link>
              <Link
                to="/shop"
                className="inline-flex items-center min-h-[46px] px-4 py-3 rounded-xl border border-white/20 hover:border-white text-[#F8F6EF] text-xs font-semibold transition-colors"
              >
                Explore Eyewear
              </Link>
            </div>
          </div>

          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-2 text-xs text-[#52524E] leading-relaxed">
            <p className="font-bold text-[#151515] inline-flex items-center gap-1.5">
              <Info className="w-4 h-4 text-[#3448F5]" />
              How SPEXSY Rewards Work
            </p>
            <p>
              Coin balances, daily check-in eligibility, and welcome vouchers are issued per verified member account and verified in person by store staff at Kengeri and Mallathalli. No placeholder or guest sample balances are shown when you are signed out.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F6EF] min-h-screen py-10 lg:py-16">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12 space-y-8">
        {/* Editorial Dark Hero Wallet Banner */}
        <section className="rounded-3xl bg-[#111111] text-[#F8F6EF] p-6 sm:p-10 relative overflow-hidden border border-[#D7F542]/25">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 -right-20 w-80 h-80 rounded-full opacity-20"
            style={{
              background:
                'radial-gradient(circle, rgba(215,245,66,0.9) 0%, rgba(215,245,66,0) 70%)',
            }}
          />
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#D7F542]/15 text-[#D7F542] border border-[#D7F542]/30 font-mono text-[11px] uppercase tracking-widest">
                <Coins className="w-3.5 h-3.5" />
                SPEXSY COINS WALLET · MEMBER REWARDS
              </div>
              <h1 className="font-display text-[clamp(2rem,4vw,3.4rem)] font-bold tracking-tight leading-[1.05]">
                GOOD VISION. GREAT REWARDS.
              </h1>
              <p className="text-sm text-[#F8F6EF]/75 max-w-xl leading-relaxed">
                Check in daily to build your streak and earn SPEXSY Coins. Every{' '}
                <strong className="text-[#D7F542]">
                  1 SPEXSY Coin = ₹{rewardConfig.coinInrValue}
                </strong>{' '}
                in eligible in-store redemption value at SPEXSY Kengeri &amp;
                Mallathalli. Non-withdrawable loyalty value — verified in store
                only.
              </p>
            </div>

            {/* Balance Readout */}
            <div className="lg:col-span-5 bg-white/6 border border-white/15 rounded-2xl p-6 flex items-center justify-between gap-5">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#F8F6EF]/65">
                  Current Coin Balance
                </p>
                <p className="mt-1 font-display text-5xl font-bold text-[#D7F542] tabular-nums">
                  {coinWallet.balance}
                </p>
                <p className="mt-1 font-mono text-xs text-[#F8F6EF]/85">
                  Equivalent value: ₹
                  {coinWallet.balance * rewardConfig.coinInrValue} in-store
                </p>
                {pendingHeldCoins > 0 && (
                  <p className="mt-1 font-mono text-[11px] text-[#FF9F7A]">
                    {pendingHeldCoins} held in pending store verification ·{' '}
                    {availableRedeemableCoins} available
                  </p>
                )}
              </div>
              <SpexsyCoinBadge size={92} />
            </div>
          </div>

          {/* 3 Summary Stat Tiles */}
          <div className="relative z-10 mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Coins Earned', val: `${coinWallet.totalEarned}` },
              { label: 'Total Coins Redeemed', val: `${coinWallet.totalRedeemed}` },
              { label: 'Current Check-In Streak', val: `${coinWallet.currentStreak} Days` },
              { label: 'Longest Streak', val: `${coinWallet.longestStreak} Days` },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl bg-white/5 border border-white/10 p-4"
              >
                <p className="font-mono text-xl font-bold text-white tabular-nums">
                  {stat.val}
                </p>
                <p className="text-[11px] text-[#F8F6EF]/65 mt-0.5">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Daily Check-In Calendar & Claim Widget */}
        <DailyCheckInWidget showWalletLink={false} />

        {/* Two-Column: In-Store Redemption + Transaction Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 5 Cols: In-Store Coin Redemption Request */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#E4E0D5] rounded-3xl p-6 space-y-5">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-widest text-[#3448F5] font-semibold">
                  STAFF-VERIFIED IN-STORE REDEMPTION
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#151515]">
                  Redeem Coins at Studio
                </h2>
                <p className="mt-1 text-xs text-[#52524E] leading-relaxed">
                  Generate a one-time redemption reference &amp; opaque QR code
                  to show at the SPEXSY desk. Coins are deducted{' '}
                  <strong>only after authorised store staff approves</strong>{' '}
                  your redemption.
                </p>
              </div>

              <form onSubmit={handleRequestRedemption} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#151515] mb-1.5">
                    Coins to Redeem (Available: {availableRedeemableCoins})
                  </label>
                  <input
                    type="number"
                    min={rewardConfig.minCoinsToRedeem}
                    max={Math.max(rewardConfig.minCoinsToRedeem, availableRedeemableCoins)}
                    value={redeemAmount}
                    onChange={(e) => setRedeemAmount(e.target.value)}
                    disabled={!customer.signedIn || availableRedeemableCoins < rewardConfig.minCoinsToRedeem}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                  />
                  <p className="mt-1 text-[11px] font-mono text-[#52524E]">
                    In-store value: ₹
                    {(Number(redeemAmount) || 0) * rewardConfig.coinInrValue}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#151515] mb-1.5">
                    Select SPEXSY Studio
                  </label>
                  <select
                    value={selectedStoreId}
                    onChange={(e) => setSelectedStoreId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                  >
                    {studios.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                {redeemFeedback && (
                  <p
                    className={`text-xs font-semibold p-3 rounded-xl ${
                      redeemFeedback.ok
                        ? 'bg-[#D7F542]/30 text-[#151515]'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    {redeemFeedback.message}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={!customer.signedIn || availableRedeemableCoins < rewardConfig.minCoinsToRedeem}
                  className="w-full py-3 px-4 rounded-xl bg-[#151515] hover:bg-[#3448F5] disabled:opacity-45 text-[#F8F6EF] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Store className="w-4 h-4 text-[#D7F542]" />
                  Generate Store Redemption Code
                </button>
              </form>

              {/* Active / Past Redemption Requests */}
              {coinWallet.redemptionRequests.length > 0 && (
                <div className="pt-4 border-t border-[#F2EFE7] space-y-3">
                  <p className="text-xs font-bold text-[#151515]">
                    Your Coin Redemption Requests
                  </p>
                  {coinWallet.redemptionRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-mono text-xs font-bold text-[#3448F5]">
                            {req.referenceCode}
                          </p>
                          <p className="text-sm font-bold text-[#151515]">
                            {req.coinsRequested} Coins (₹{req.equivalentInr})
                          </p>
                          <p className="text-[11px] text-[#52524E]">
                            {req.storeName} · {req.createdAt}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded text-[10px] font-mono font-bold ${
                            req.status === 'Approved & Redeemed'
                              ? 'bg-[#151515] text-[#D7F542]'
                              : req.status === 'Pending Store Verification'
                                ? 'bg-[#D7F542] text-[#151515]'
                                : 'bg-gray-200 text-gray-700'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>

                      {req.status === 'Pending Store Verification' && (
                        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E4E0D5]">
                          <div className="p-2 rounded-xl bg-white border border-[#E4E0D5]">
                            <SpexsyQrCode
                              opaqueValue={req.qrOpaqueToken}
                              size={74}
                              label={`Coin redemption QR ${req.referenceCode}`}
                            />
                          </div>
                          <div className="flex-1 text-[11px] text-[#52524E] space-y-2">
                            <p>
                              Show this QR in store at SPEXSY Kengeri or Mallathalli for in-store staff verification.
                            </p>
                            <button
                              type="button"
                              onClick={() => cancelCoinRedemption(req.id)}
                              className="inline-flex items-center gap-1 text-red-700 font-semibold hover:underline cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Cancel Request
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Configurable Loyalty Rules Disclosure */}
            <div className="bg-white border border-[#E4E0D5] rounded-3xl p-6 space-y-3">
              <p className="inline-flex items-center gap-2 text-xs font-bold text-[#151515]">
                <Info className="w-4 h-4 text-[#3448F5]" />
                SPEXSY Coins Policy &amp; Configurable Rules
              </p>
              <ul className="text-xs text-[#52524E] space-y-2 leading-relaxed">
                <li>
                  • <strong>Value:</strong> 1 SPEXSY Coin = ₹
                  {rewardConfig.coinInrValue} in eligible in-store redemption
                  value. Coins are not withdrawable cash, transferable currency,
                  or cryptocurrency.
                </li>
                <li>
                  • <strong>Daily Check-In:</strong> Maximum once per calendar
                  day in India Standard Time (Asia/Kolkata).
                </li>
                <li>
                  • <strong>Per-Visit Cap:</strong>{' '}
                  {rewardConfig.maxCoinsPerVisitLabel}
                </li>
                <li>
                  • <strong>Expiry &amp; Stacking:</strong>{' '}
                  {rewardConfig.coinExpiryPolicyLabel}.{' '}
                  {rewardConfig.stackingPolicyLabel}.
                </li>
              </ul>

              <div className="pt-3 border-t border-[#F2EFE7] flex flex-wrap gap-3">
                <Link
                  to="/account"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#151515] hover:text-[#3448F5]"
                >
                  <Gift className="w-3.5 h-3.5 text-[#3448F5]" />
                  ₹500 Welcome Voucher
                </Link>
                <Link
                  to="/referrals"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#151515] hover:text-[#3448F5]"
                >
                  <Users className="w-3.5 h-3.5 text-[#3448F5]" />
                  Refer a Friend
                </Link>
              </div>
            </div>
          </div>

          {/* Right 7 Cols: Auditable Transaction History Ledger */}
          <div className="lg:col-span-7 bg-white border border-[#E4E0D5] rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F2EFE7]">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-widest text-[#3448F5] font-semibold">
                  AUDITABLE LOYALTY LEDGER
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#151515]">
                  Coin Transaction History
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F6EF] border border-[#E4E0D5] font-mono text-[11px] text-[#52524E]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#3448F5]" />
                Server-Verified Ledger Pattern
              </span>
            </div>

            <div className="space-y-3">
              {coinWallet.transactions.map((tx) => {
                const isCredit = tx.coinsDelta > 0;
                return (
                  <div
                    key={tx.id}
                    className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] flex items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isCredit
                            ? 'bg-[#D7F542] text-[#151515]'
                            : 'bg-[#151515] text-[#F8F6EF]'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#151515] truncate">
                          {tx.type}
                        </p>
                        <p className="text-xs text-[#52524E] mt-0.5">
                          {tx.description}
                        </p>
                        <p className="font-mono text-[10px] text-[#52524E] mt-1">
                          Ref: {tx.referenceCode} · {tx.timestamp}
                          {tx.actedByStaff ? ` · Staff: ${tx.actedByStaff}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-base font-bold tabular-nums ${
                          isCredit ? 'text-[#151515]' : 'text-[#3448F5]'
                        }`}
                      >
                        {isCredit ? `+${tx.coinsDelta}` : tx.coinsDelta}
                      </p>
                      <p className="font-mono text-[10px] text-[#52524E] tabular-nums">
                        Bal: {tx.balanceAfter}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
