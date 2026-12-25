import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  MapPin,
  ShieldCheck,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { WelcomeVoucher } from '../types/platform';
import { usePlatform } from '../context/PlatformContext';
import { useSpexsy } from '../context/SpexsyContext';
import { SpexsyLogo } from './SpexsyLogo';
import { SpexsyQrCode } from './SpexsyQrCode';

interface WelcomeVoucherCardProps {
  voucher: WelcomeVoucher;
  compact?: boolean;
  onShowStoreInstructions?: () => void;
}

export function WelcomeVoucherCard({
  voucher,
  compact = false,
  onShowStoreInstructions,
}: WelcomeVoucherCardProps) {
  const { showToast } = useSpexsy();
  const [copied, setCopied] = useState(false);
  const [showRedeemGuide, setShowRedeemGuide] = useState(false);

  const isRedeemed = voucher.status === 'Redeemed';
  const isExpired = voucher.status === 'Expired';
  const isAvailable = voucher.status === 'Available';

  const handleCopy = () => {
    navigator.clipboard?.writeText(voucher.voucherCode).catch(() => {});
    setCopied(true);
    showToast(`Copied voucher code ${voucher.voucherCode}`);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className={`relative overflow-hidden rounded-3xl border shadow-xl ${
        isRedeemed || isExpired
          ? 'bg-[#1A1A1A] text-[#F8F6EF]/80 border-[#F8F6EF]/15'
          : 'bg-[#111111] text-[#F8F6EF] border-[#D7F542]/40'
      }`}
    >
      {/* Subtle architectural cobalt & electric lime ambient accents */}
      {isAvailable && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full opacity-25"
            style={{
              background:
                'radial-gradient(circle, rgba(215,245,66,0.75) 0%, rgba(215,245,66,0) 70%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 w-64 h-64 rounded-full opacity-30"
            style={{
              background:
                'radial-gradient(circle, rgba(52,72,245,0.85) 0%, rgba(52,72,245,0) 70%)',
            }}
          />
        </>
      )}

      <div className={`relative z-10 ${compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8'}`}>
        {/* Top Row: Geometric Vision X Logo + Status */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SpexsyLogo variant="full" theme="dark" size="sm" />
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] px-2.5 py-1 rounded bg-[#D7F542]/15 text-[#D7F542] border border-[#D7F542]/30">
              MEMBER WELCOME BENEFIT
            </span>
          </div>
          <span
            className={`px-3 py-1 rounded-md text-[11px] font-mono font-bold uppercase tracking-wider ${
              isRedeemed
                ? 'bg-[#F8F6EF]/15 text-[#F8F6EF]'
                : isExpired
                  ? 'bg-red-500/20 text-red-200'
                  : 'bg-[#D7F542] text-[#111111]'
            }`}
          >
            {voucher.status}
          </span>
        </div>

        {/* Center Editorial Headline + Opaque QR */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#D7F542] font-semibold">
              WELCOME TO SPEXSY
            </p>
            <h3 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              ₹{voucher.amountInr} WELCOME VOUCHER
            </h3>
            <p className="mt-1.5 text-sm text-[#F8F6EF]/75">
              Your next perspective starts here.
            </p>

            {/* Voucher Code Box */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <div className="px-4 py-2.5 rounded-xl bg-white/8 border border-white/15 font-mono text-sm sm:text-base font-bold tracking-[0.14em] text-[#D7F542] select-all">
                {voucher.voucherCode}
              </div>
              {isAvailable && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#D7F542]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Code
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Metadata Dates */}
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1.5 text-[11px] font-mono text-[#F8F6EF]/65">
              <span>Issued: {voucher.issuedAt}</span>
              <span>Valid Until: {voucher.expiresAt}</span>
            </div>
          </div>

          {/* Right: Opaque Scannable QR Code (only when Available) */}
          {voucher.status === 'Available' && (
            <div className="md:col-span-4 flex flex-col items-start md:items-end">
              <div data-testid="welcome-voucher-qr" className="p-3 rounded-2xl bg-white shadow-lg border-2 border-[#D7F542]">
                <SpexsyQrCode
                  opaqueValue={voucher.qrOpaqueToken}
                  size={112}
                  label={`QR verification code for voucher ${voucher.voucherCode}`}
                />
              </div>
            </div>
          )}
        </div>

        {/* Redeemed Verification Receipt OR Action Buttons */}
        {isRedeemed ? (
          <div className="mt-6 p-4 rounded-2xl bg-white/8 border border-white/15 text-xs space-y-1">
            <p className="font-bold text-[#D7F542] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Redeemed &amp; Verified In-Store
            </p>
            <p className="text-[#F8F6EF]/75">
              Store: <strong>{voucher.redeemedStoreName}</strong> · Date:{' '}
              <strong>{voucher.redeemedAt}</strong> · Staff:{' '}
              <strong>{voucher.verifiedByStaff}</strong>
            </p>
          </div>
        ) : isAvailable ? (
          <div className="mt-6 pt-5 border-t border-white/12 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowRedeemGuide((v) => !v);
                  onShowStoreInstructions?.();
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#111111] text-xs font-bold transition-colors cursor-pointer"
              >
                <Store className="w-3.5 h-3.5" />
                Redeem In-Store
              </button>
              <Link
                to="/stores"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3448F5] hover:bg-[#2739d9] text-white text-xs font-bold transition-colors"
              >
                <MapPin className="w-3.5 h-3.5" />
                Find Nearest Store
              </Link>
            </div>
            <span className="text-[11px] font-mono text-[#F8F6EF]/60">
              Staff-verified in store · Single use
            </span>
          </div>
        ) : null}

        {/* Expandable In-Store Redemption Instructions */}
        <AnimatePresence>
          {showRedeemGuide && isAvailable && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-4 p-4 rounded-2xl bg-[#3448F5]/20 border border-[#3448F5]/40 text-xs text-[#F8F6EF]/90 space-y-1.5">
                <p className="font-bold text-[#D7F542]">
                  How In-Store Redemption Works
                </p>
                <p>
                  1. Visit SPEXSY Studio — Kengeri or Mallathalli and show this
                  digital voucher QR or code <strong>{voucher.voucherCode}</strong>{' '}
                  at the desk.
                </p>
                <p>
                  2. Our SPEXSY Kengeri or Mallathalli studio team verifies eligibility at billing before applying the voucher.
                </p>
                <p className="text-[11px] text-[#F8F6EF]/70">
                  Vouchers cannot be self-redeemed online or transferred to
                  another account.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Configurable Terms Disclosure */}
        <p className="mt-4 text-[11px] leading-relaxed text-[#F8F6EF]/55">
          {voucher.termsSummary}
        </p>
      </div>
    </motion.div>
  );
}

/**
 * Global Congratulatory Reveal Modal shown strictly ONCE when a new customer
 * completes eligible first-time registration.
 */
export function WelcomeVoucherRevealModal() {
  const { newlyIssuedVoucherModal, dismissWelcomeVoucherModal } = usePlatform();

  return (
    <AnimatePresence>
      {newlyIssuedVoucherModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="₹500 Welcome Voucher Unlocked"
          onClick={dismissWelcomeVoucherModal}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between text-white">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#D7F542] text-[#111111] text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                Welcome Gift Unlocked
              </div>
              <button
                type="button"
                onClick={dismissWelcomeVoucherModal}
                aria-label="Close welcome voucher modal"
                className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <WelcomeVoucherCard voucher={newlyIssuedVoucherModal} />

            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={dismissWelcomeVoucherModal}
                className="px-5 py-2.5 rounded-xl bg-white text-[#151515] text-xs font-bold hover:bg-[#D7F542] transition-colors cursor-pointer"
              >
                Continue to My Rewards Dashboard
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
