import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, ChevronDown, Coins, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import { ASSETS } from '../data/catalogData';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { ResilientImage } from './ResilientImage';
import { SpexsyLogo } from './SpexsyLogo';
import { SpexsyCoinBadge } from './SpexsyCoinVisual';

/**
 * Editorial Membership Card for the ₹500 Welcome Voucher.
 * Designed to avoid banner blindness through editorial layout, calm contrast,
 * transparent eligibility, and real eyewear photography.
 */
export function EditorialOffer() {
  const { customer } = useSpexsy();
  const { welcomeVoucher, coinWallet, rewardConfig } = usePlatform();
  const [termsOpen, setTermsOpen] = useState(false);

  const hasActiveVoucher = customer.signedIn && welcomeVoucher?.status === 'Available';

  return (
    <div className="rounded-2xl bg-white border border-[#E4E0D5] overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left: Editorial Membership Typography & Clear Action */}
        <div className="lg:col-span-7 p-7 sm:p-10 lg:p-12 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#F8F6EF] border border-[#E4E0D5] font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#3448F5]">
                SPEXSY Membership Privilege
              </span>
              <span className="font-mono text-xs text-[#52524E]">
                First-time registration · In-store verified
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
              <span className="font-display text-[clamp(3rem,5.5vw,4.75rem)] font-extrabold tracking-[-0.04em] leading-none text-[#151515] tabular-nums">
                ₹500
              </span>
              <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#52524E]">
                Welcome Voucher
              </span>
            </div>

            <h2 className="font-display text-[clamp(1.65rem,3vw,2.5rem)] font-bold tracking-tight leading-[1.08] text-[#151515] text-balance max-w-xl">
              Your first frame deserves a little extra.
            </h2>

            <p className="text-base text-[#52524E] leading-relaxed max-w-xl">
              Unlock your ₹500 welcome voucher on eligible in-store purchases when you create your SPEXSY member profile. Issued once per verified customer account and redeemed in person at Kengeri or Mallathalli.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={hasActiveVoucher ? '/account?tab=rewards' : '/account?mode=register'}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-sm font-bold transition-colors group"
              >
                <span>{hasActiveVoucher ? 'View Your Welcome Voucher' : 'Explore Welcome Offer'}</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1" />
              </Link>

              <Link
                to={customer.signedIn ? '/rewards/wallet' : '/account?redirect=/rewards/wallet'}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-3 rounded-xl bg-[#F8F6EF] border border-[#151515]/20 hover:border-[#151515] text-[#151515] text-sm font-bold transition-colors"
              >
                <Coins className="w-4 h-4 text-[#3448F5]" />
                <span>
                  {customer.signedIn
                    ? `Rewards (${coinWallet.balance} Coins · ₹${coinWallet.balance * rewardConfig.coinInrValue})`
                    : 'SPEXSY Rewards Wallet'}
                </span>
              </Link>

              <Link
                to="/stores"
                className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 py-3 text-sm font-bold text-[#151515] hover:text-[#3448F5] underline underline-offset-4 transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#3448F5]" />
                <span>Find a Store</span>
              </Link>
            </div>

            <div className="pt-2 border-t border-[#F2EFE7]">
              <button
                type="button"
                aria-expanded={termsOpen}
                onClick={() => setTermsOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-semibold text-[#52524E] hover:text-[#151515] cursor-pointer rounded-lg"
              >
                <ShieldCheck className="w-4 h-4 text-[#3448F5]" aria-hidden="true" />
                <span>Eligibility &amp; in-store terms</span>
                <ChevronDown
                  aria-hidden="true"
                  className={`w-4 h-4 transition-transform duration-200 ${termsOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {termsOpen && (
                <p className="mt-2 text-xs text-[#52524E] leading-relaxed max-w-xl">
                  Valid once per first-time verified registration. Redeemable strictly in store by SPEXSY Bengaluru staff on eligible optical orders; non-transferable and not exchangeable for cash.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right: Editorial Photography + Subtle Geometric Artwork + Signature Detail */}
        <div className="lg:col-span-5 relative min-h-[300px] lg:min-h-full bg-[#151515] overflow-hidden group">
          <ResilientImage
            src="/images/temporary/lifestyle/indian-sunlight-frames.webp"
            alt="SPEXSY editorial eyewear portrait in warm sunlit studio light"
            fallbackTitle="SPEXSY Welcome Privilege"
            width={896}
            height={1200}
            className="w-full h-full object-cover object-[50%_20%] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#151515]/85 via-[#151515]/20 to-transparent" />

          {/* Subtle SPEXSY geometric diamond frame detail */}
          <svg
            aria-hidden="true"
            viewBox="0 0 120 40"
            className="pointer-events-none absolute top-5 right-5 w-24 opacity-80"
          >
            <rect
              x="4"
              y="6"
              width="44"
              height="28"
              rx="8"
              fill="none"
              stroke="#F8F6EF"
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
            <rect
              x="72"
              y="6"
              width="44"
              height="28"
              rx="8"
              fill="none"
              stroke="#F8F6EF"
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
            <path d="M 60 12 L 67 20 L 60 28 L 53 20 Z" fill="#D7F542" />
          </svg>

          <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-3 text-[#F8F6EF]">
            <div className="space-y-1">
              <SpexsyLogo variant="full" theme="dark" size="xs" />
              <p className="font-mono text-[11px] text-white/75">
                Redeemable at Kengeri &amp; Mallathalli
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-[#D7F542] text-[#151515] font-mono text-[11px] font-bold shrink-0">
              IN-STORE PASS
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Integrated SPEXSY Rewards summary (Banner Blindness Principle B).
 * Truthful balance only when signed in; zero fabricated numbers.
 */
export function RewardsSummary() {
  const { customer } = useSpexsy();
  const { coinWallet, rewardConfig, hasCheckedInTodayIst } = usePlatform();

  return (
    <div className="rounded-2xl bg-white border border-[#E4E0D5] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
      <div className="lg:col-span-7 space-y-4">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3448F5]">
          SPEXSY Rewards · 1 Coin = ₹{rewardConfig.coinInrValue} In-Store
        </p>
        <h2 className="font-display text-[clamp(1.65rem,3vw,2.6rem)] font-bold tracking-tight leading-[1.06] text-[#151515]">
          Good vision. Great rewards.
        </h2>
        <p className="text-base text-[#52524E] leading-relaxed max-w-xl">
          Check in daily to build your streak, earn SPEXSY Coins, and redeem eligible value with a store team member in Kengeri or Mallathalli.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs text-[#52524E]">
          <div className="p-3.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]">
            <p className="font-bold text-[#151515]">How you earn</p>
            <p className="mt-1 leading-relaxed">
              +{rewardConfig.dailyCheckInCoins} SPEXSY Coin per IST daily check-in while signed in.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]">
            <p className="font-bold text-[#151515]">Transparent redemption</p>
            <p className="mt-1 leading-relaxed">
              Minimum {rewardConfig.minCoinsToRedeem} Coins · Staff-verified QR at store billing only.
            </p>
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 bg-[#F8F6EF] border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#52524E]">
              {customer.signedIn ? 'Member Coin Balance' : 'Member Rewards Wallet'}
            </p>
            {customer.signedIn ? (
              <p className="mt-1 font-display text-3xl font-bold text-[#151515] tabular-nums">
                {coinWallet.balance} Coins{' '}
                <span className="text-base font-normal text-[#52524E]">
                  (₹{coinWallet.balance * rewardConfig.coinInrValue})
                </span>
              </p>
            ) : (
              <p className="mt-1 font-display text-xl font-bold text-[#151515]">
                Sign in to view your balance
              </p>
            )}
          </div>
          <SpexsyCoinBadge size={68} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E4E0D5]">
          <Link
            to={customer.signedIn ? '/rewards/wallet' : '/account?redirect=/rewards/wallet'}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-xs sm:text-sm font-bold transition-colors group"
          >
            <Coins className="w-4 h-4" />
            <span>
              {customer.signedIn
                ? hasCheckedInTodayIst
                  ? 'Open Coins Wallet'
                  : 'Claim Daily Coin'
                : 'Explore Rewards Wallet'}
            </span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>

          <Link
            to="/rewards/wallet"
            className="text-xs font-bold text-[#151515] hover:text-[#3448F5] underline underline-offset-4"
          >
            Redemption rules
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * Contextual optical service prompt placed naturally after discovery / education.
 */
export function ContextualCTA({
  context,
  productName,
  productId,
  productShape,
  className = '',
}: {
  context: 'computer' | 'kids' | 'sunglasses' | 'eyeglasses' | 'product' | 'discovery';
  productName?: string;
  productId?: string;
  productShape?: string;
  className?: string;
}) {
  const navigate = useNavigate();
  const { setBookingPrefill } = useSpexsy();

  const copy = {
    computer: {
      eyebrow: 'SCREEN COMFORT · IN-STORE OPTOMETRY',
      title: 'Spending long hours on screens?',
      desc: 'Compare anti-reflective and zero-power screen lens coatings in person, and check bridge comfort for all-day desk posture.',
      primary: 'Arrange a Frame Trial',
      serviceId: 'frame-trial' as const,
    },
    kids: {
      eyebrow: 'JUNIOR FIT & GROWTH ADJUSTMENTS',
      title: 'Looking for comfortable kids’ frames?',
      desc: 'Flexible TR-90 frames are sized in store for nose-bridge stability and ear comfort, with complimentary growth adjustments as children grow.',
      primary: 'Book Kids’ Frame Trial',
      serviceId: 'frame-trial' as const,
    },
    sunglasses: {
      eyebrow: 'OUTDOOR & PRESCRIPTION SUN OPTICS',
      title: 'Try polarised and tinted sun lenses outdoors.',
      desc: 'Test glare reduction and temple wrap fit in natural Bengaluru daylight before selecting prescription or plano sun tints.',
      primary: 'Arrange a Sun Frame Trial',
      serviceId: 'frame-trial' as const,
    },
    eyeglasses: {
      eyebrow: 'PRESCRIPTION & BRIDGE CALIBRATION',
      title: 'Found your style? Let’s perfect the fit.',
      desc: 'Try shortlisted optical frames in store and review your prescription or lens thickness options with our optometry team.',
      primary: 'Arrange a Frame Trial',
      serviceId: 'frame-trial' as const,
    },
    product: {
      eyebrow: 'TRY IN PERSON · BENGALURU STUDIOS',
      title: 'Found your style? Let’s perfect the fit.',
      desc: `Bring ${productName || 'this silhouette'} into your nearest SPEXSY studio in Kengeri or Mallathalli for side-by-side comparison and temple adjustment.`,
      primary: 'Arrange a Frame Trial',
      serviceId: 'frame-trial' as const,
    },
    discovery: {
      eyebrow: 'IN-STORE FRAME TRIAL & EYE CHECKUP',
      title: 'Found your style? Let’s perfect the fit.',
      desc: 'Shortlist frames online, then test bridge balance and lens coatings face-to-face at Kengeri or Mallathalli.',
      primary: 'Arrange a Frame Trial',
      serviceId: 'frame-trial' as const,
    },
  }[context];

  return (
    <div
      className={`rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 ${className}`}
    >
      <div className="space-y-2 max-w-2xl">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#3448F5] inline-flex items-center gap-1.5">
          <Sparkles className="w-4 h-4" />
          {copy.eyebrow}
        </p>
        <h3 className="font-display text-xl sm:text-2xl font-bold text-[#151515]">
          {copy.title}
        </h3>
        <p className="text-sm text-[#52524E] leading-relaxed">{copy.desc}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            setBookingPrefill({
              serviceId: copy.serviceId,
              trialFrameIds: productId ? [productId] : undefined,
              preferredShape: productShape,
            });
            navigate('/book');
          }}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer group"
        >
          <Calendar className="w-4 h-4" />
          <span>{copy.primary}</span>
          <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
        </button>

        <Link
          to="/stores"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#151515]/20 hover:border-[#151515] text-[#151515] text-xs sm:text-sm font-bold transition-colors"
        >
          <MapPin className="w-4 h-4 text-[#3448F5]" />
          <span>Find Your Nearest Store</span>
        </Link>
      </div>
    </div>
  );
}
