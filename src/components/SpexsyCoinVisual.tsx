import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  Flame,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { usePlatform } from '../context/PlatformContext';
import { useSpexsy } from '../context/SpexsyContext';
import { useMotionQuality } from '../hooks/useMotionQuality';
import {
  formatShortIstDate,
  getNextIstMidnightCountdown,
  getOffsetIstDateKey,
} from '../services/spexsyPlatformAdapter';

interface SpexsyCoinBadgeProps {
  size?: number;
  flipTrigger?: number;
  className?: string;
}

/**
 * Custom Geometric Vision X SPEXSY Coin SVG (Electric Lime, Metallic Gold,
 * Ink Black & Cobalt Blue) with GPU-only rotateY flip animation.
 */
export function SpexsyCoinBadge({
  size = 84,
  flipTrigger = 0,
  className = '',
}: SpexsyCoinBadgeProps) {
  const { isReduced: reducedMotion } = useMotionQuality();

  return (
    <motion.div
      key={flipTrigger}
      initial={reducedMotion || flipTrigger === 0 ? false : { rotateY: 0, scale: 0.92 }}
      animate={
        reducedMotion || flipTrigger === 0
          ? { rotateY: 0, scale: 1 }
          : { rotateY: [0, 180, 360], scale: [0.94, 1.08, 1] }
      }
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      style={{ perspective: 700, width: size, height: size }}
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        role="img"
        aria-label="SPEXSY Loyalty Coin featuring the Geometric Vision X emblem"
      >
        <defs>
          <linearGradient id="spxCoinRim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F8E27D" />
            <stop offset="45%" stopColor="#D7F542" />
            <stop offset="100%" stopColor="#B88A1E" />
          </linearGradient>
          <linearGradient id="spxCoinFace" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1C1F2B" />
            <stop offset="55%" stopColor="#111111" />
            <stop offset="100%" stopColor="#1A266A" />
          </linearGradient>
          <linearGradient id="spxCoinSymbol" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#D7F542" />
            <stop offset="50%" stopColor="#F5DE7A" />
            <stop offset="100%" stopColor="#D7F542" />
          </linearGradient>
        </defs>
        {/* Outer metallic bevel */}
        <circle cx="60" cy="60" r="57" fill="url(#spxCoinRim)" />
        {/* Inner milled cobalt accent ring */}
        <circle
          cx="60"
          cy="60"
          r="50"
          fill="url(#spxCoinFace)"
          stroke="#3448F5"
          strokeWidth="2.2"
        />
        {/* Subtle dashed inner track */}
        <circle
          cx="60"
          cy="60"
          r="43"
          fill="none"
          stroke="#D7F542"
          strokeOpacity="0.32"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
        {/* Official Geometric SPEXSY Eyewear Emblem */}
        <g transform="translate(21, 44) scale(0.283)">
          <path
            d="M 14 0 L 84 0 L 98 14.5 L 17 14.5 L 43 64.5 L 99 64.5 L 122.4 41.4 L 122.4 60.2 L 103 79 L 36 79 L 0 16 Z M 93 0 L 112 0 L 122.4 10.4 L 122.4 29.4 Z M 262 0 L 192 0 L 178 14.5 L 259 14.5 L 233 64.5 L 177 64.5 L 153.6 41.4 L 153.6 60.2 L 173 79 L 240 79 L 276 16 Z M 183 0 L 164 0 L 153.6 10.4 L 153.6 29.4 Z M 121.8 9.8 L 121.8 28.8 L 154.2 61.2 L 154.2 42.2 Z M 154.2 9.8 L 154.2 28.8 L 121.8 61.2 L 121.8 42.2 Z"
            fill="#3448F5"
          />
          <path
            d="M 138 26.5 L 147 35.5 L 138 44.5 L 129 35.5 Z"
            fill="#D7F542"
          />
        </g>
        <text
          x="60"
          y="93"
          textAnchor="middle"
          fill="#D7F542"
          fontSize="10"
          fontWeight="800"
          letterSpacing="2.4"
          fontFamily="monospace"
        >
          SPEXSY
        </text>
      </svg>
    </motion.div>
  );
}

interface DailyCheckInWidgetProps {
  compact?: boolean;
  showWalletLink?: boolean;
}

export function DailyCheckInWidget({
  compact = false,
  showWalletLink = true,
}: DailyCheckInWidgetProps) {
  const { customer } = useSpexsy();
  const {
    coinWallet,
    rewardConfig,
    hasCheckedInTodayIst,
    claimDailyCoin,
  } = usePlatform();

  const [flipCount, setFlipCount] = useState(0);
  const [justClaimedMessage, setJustClaimedMessage] = useState<string | null>(null);

  const last7Days = useMemo(() => {
    const claimedSet = new Set(coinWallet.checkInHistory.map((h) => h.dateIst));
    return Array.from({ length: 7 }, (_, i) => {
      const daysAgo = 6 - i;
      const key = getOffsetIstDateKey(daysAgo);
      return {
        key,
        label: daysAgo === 0 ? 'Today' : formatShortIstDate(key),
        claimed: claimedSet.has(key),
        isToday: daysAgo === 0,
      };
    });
  }, [coinWallet.checkInHistory]);

  const countdownIst = getNextIstMidnightCountdown();

  const handleClaim = () => {
    const res = claimDailyCoin();
    if (res.ok) {
      setFlipCount((c) => c + 1);
      setJustClaimedMessage('You earned 1 SPEXSY Coin today!');
    }
  };

  return (
    <div
      className={`rounded-3xl bg-white border border-[#E4E0D5] shadow-sm ${
        compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <SpexsyCoinBadge size={compact ? 68 : 82} flipTrigger={flipCount} />
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#3448F5] font-semibold">
              DAILY CHECK-IN · ASIA/KOLKATA (IST)
            </p>
            <h3 className="mt-0.5 font-display text-xl sm:text-2xl font-bold text-[#151515]">
              {hasCheckedInTodayIst
                ? 'Checked In for Today'
                : `Claim Your Daily SPEXSY Coin`}
            </h3>
            <p className="mt-1 text-xs text-[#52524E]">
              1 SPEXSY Coin = ₹{rewardConfig.coinInrValue} in eligible in-store value ·{' '}
              <strong className="text-[#151515]">
                Balance: {coinWallet.balance} Coins (₹
                {coinWallet.balance * rewardConfig.coinInrValue})
              </strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="px-3.5 py-2 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-center">
            <p className="inline-flex items-center gap-1 font-mono text-sm font-bold text-[#151515] tabular-nums">
              <Flame className="w-4 h-4 text-[#FF5A36]" />
              {coinWallet.currentStreak}d
            </p>
            <p className="text-[10px] font-mono text-[#52524E]">Streak</p>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-center">
            <p className="font-mono text-sm font-bold text-[#3448F5] tabular-nums">
              {coinWallet.longestStreak}d
            </p>
            <p className="text-[10px] font-mono text-[#52524E]">Best</p>
          </div>
        </div>
      </div>

      {/* 7-Day Visual Check-In Strip */}
      <div className="mt-5 grid grid-cols-7 gap-2">
        {last7Days.map((day) => (
          <div
            key={day.key}
            className={`rounded-xl p-2 text-center border transition-colors ${
              day.claimed
                ? 'bg-[#151515] text-[#D7F542] border-[#151515]'
                : day.isToday
                  ? 'bg-[#D7F542]/20 text-[#151515] border-[#151515] border-dashed'
                  : 'bg-[#F8F6EF] text-[#52524E] border-[#E4E0D5]'
            }`}
          >
            <div className="mx-auto w-6 h-6 rounded-full flex items-center justify-center mb-1">
              {day.claimed ? (
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              ) : (
                <CalendarDays className="w-3.5 h-3.5 opacity-55" />
              )}
            </div>
            <p className="font-mono text-[10px] font-semibold truncate">
              {day.label}
            </p>
          </div>
        ))}
      </div>

      {/* Claim Action / Claimed Confirmation */}
      <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[#F2EFE7]">
        {!customer.signedIn ? (
          <Link
            to="/account?mode=register"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#F8F6EF] text-xs font-bold transition-colors"
          >
            Sign In to Claim Daily Coin
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        ) : hasCheckedInTodayIst ? (
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#151515] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#3448F5]" />
              {justClaimedMessage || 'You earned 1 SPEXSY Coin today!'}
            </p>
            <p className="text-xs text-[#52524E] inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Come back tomorrow to keep your streak going. Next check-in opens in{' '}
              <strong className="text-[#151515]">{countdownIst}</strong>.
            </p>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleClaim}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs font-bold shadow-sm transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Claim +{rewardConfig.dailyCheckInCoins} SPEXSY Coin Today
          </button>
        )}

        {showWalletLink && (
          <Link
            to="/rewards/wallet"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3448F5] hover:text-[#151515]"
          >
            Open Coins Wallet
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
