import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useSpexsy } from '../../context/SpexsyContext';
import { usePlatform } from '../../context/PlatformContext';
import { SpexsyCoinBadge } from '../SpexsyCoinVisual';

export function HomeMembership() {
  const { customer, openFrameRequestModal } = useSpexsy();
  const { coinWallet, hasCheckedInTodayIst } = usePlatform();

  return (
    <section className="py-16 lg:py-24 bg-[#111111] text-[#F8F6EF] border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Welcome Voucher Overview */}
        <div className="lg:col-span-7 rounded-2xl bg-[#181B26] border border-[#D7F542]/30 p-7 sm:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#D7F542] text-[#111111] font-mono text-[11px] font-bold uppercase tracking-wider">
              SPEXSY Membership · ₹500 Welcome Voucher
            </span>
            <h2 className="font-display text-[clamp(1.9rem,3.5vw,3.1rem)] font-extrabold tracking-tight leading-[1.04] text-white">
              Join SPEXSY for in-store member privileges.
            </h2>
            <p className="text-sm sm:text-base text-white/80 max-w-xl leading-relaxed">
              {customer.signedIn
                ? 'Your preview member session is active. View your welcome voucher, track daily SPEXSY Coins, and manage store requests from your account.'
                : 'Create an account to learn about our first-time ₹500 welcome voucher for eligible in-store redemption, daily coin check-ins, and referral privileges.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={customer.signedIn ? '/account' : '/account?mode=register'}
              className="inline-flex items-center gap-2 min-h-[44px] px-6 py-3 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#111111] text-xs font-bold transition-colors"
            >
              {customer.signedIn ? 'Open My Account' : 'Join SPEXSY'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => openFrameRequestModal()}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Request a Frame
            </button>
          </div>
        </div>

        {/* SPEXSY Coins & Daily Check-In Overview */}
        <div className="lg:col-span-5 rounded-2xl bg-[#F8F6EF] text-[#151515] border border-[#E4E0D5] p-7 sm:p-9 flex flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#3448F5]">
                SPEXSY Coins &amp; Referrals
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                Check in daily. Redeem in store.
              </h2>
              <p className="text-sm text-[#52524E] leading-relaxed">
                Build your daily check-in streak and share referrals after a
                verified studio visit.
              </p>
            </div>
            <SpexsyCoinBadge size={72} />
          </div>

          <div className="p-4 rounded-xl bg-white border border-[#E4E0D5] flex items-center justify-between gap-3 text-xs">
            <div>
              <p className="font-mono text-[10px] text-[#52524E] uppercase">
                {customer.signedIn ? 'Demo Preview Balance' : 'Member Wallet'}
              </p>
              <p className="font-display text-lg font-bold text-[#151515] tabular-nums">
                {customer.signedIn
                  ? `${coinWallet.balance} Coins (Demo)`
                  : 'Sign in to view your wallet'}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-[#151515] text-[#D7F542] font-mono text-[10px] font-bold shrink-0">
              {customer.signedIn
                ? hasCheckedInTodayIst
                  ? 'Checked In Today'
                  : 'Check-In Ready'
                : 'In-Store Rewards'}
            </span>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to={customer.signedIn ? '/rewards/wallet' : '/account'}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#D7F542] hover:text-white text-xs font-bold transition-colors"
            >
              {customer.signedIn ? 'Open Coins Wallet' : 'Sign In to Account'}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
            <Link
              to="/referrals"
              className="min-h-[44px] inline-flex items-center justify-center px-4 py-3 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-bold transition-colors"
            >
              Referrals
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
