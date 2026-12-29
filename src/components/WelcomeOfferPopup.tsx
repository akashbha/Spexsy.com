import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Gift, X } from 'lucide-react';
import { useSpexsy } from '../context/SpexsyContext';
import { voucherApi } from '../services/voucherApi';
import { SpexsyLogo } from './SpexsyLogo';

const DISMISS_KEY = 'spexsy_welcome_dismissed_at';
const EXCLUDED_PREFIXES = ['/dashboard', '/account', '/prescriptions', '/rewards', '/auth'];

export function WelcomeOfferPopup() {
  const { customer, showToast } = useSpexsy();
  const location = useLocation();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [dismissedPill, setDismissedPill] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [eligible, setEligible] = useState(true);

  const isExcludedRoute = EXCLUDED_PREFIXES.some((p) =>
    location.pathname.startsWith(p)
  );

  useEffect(() => {
    if (typeof window === 'undefined' || isExcludedRoute) {
      setOpen(false);
      return;
    }

    let cancelled = false;

    const checkAndSchedule = async () => {
      try {
        const cfgRes = await voucherApi.getPublicConfig();
        if (!cfgRes.config.enabled || !cfgRes.config.popupEnabled) {
          if (!cancelled) setEligible(false);
          return;
        }

        if (customer.signedIn) {
          const elig = await voucherApi.getWelcomeEligibility();
          if (!elig.eligible) {
            if (!cancelled) {
              setEligible(false);
              setOpen(false);
              setDismissedPill(false);
            }
            return;
          }
        }

        const rawDismissed = window.localStorage.getItem(DISMISS_KEY);
        const dismissalMs = cfgRes.config.popupDismissalHours * 3600 * 1000;
        if (rawDismissed && Date.now() - Number(rawDismissed) < dismissalMs) {
          if (!cancelled) setDismissedPill(true);
          return;
        }

        const timer = window.setTimeout(() => {
          if (!cancelled) setOpen(true);
        }, 2500);

        return () => window.clearTimeout(timer);
      } catch {
        // Ignore if API unavailable during static preview
      }
    };

    void checkAndSchedule();
    return () => {
      cancelled = true;
    };
  }, [customer.signedIn, isExcludedRoute]);

  if (isExcludedRoute || !eligible) return null;

  const handleDismiss = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    }
    setOpen(false);
    setDismissedPill(true);
  };

  const handleClaim = async () => {
    if (!customer.signedIn) {
      setOpen(false);
      navigate('/account?mode=register&redirect=/account?tab=rewards');
      return;
    }

    setClaiming(true);
    try {
      await voucherApi.claimWelcomeVoucher();
      showToast('₹500 Welcome Voucher claimed and saved to your account!');
      setOpen(false);
      setEligible(false);
      navigate('/account?tab=rewards');
    } catch {
      showToast('Could not claim voucher right now. Please check your account.');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-offer-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-[#151515]/60"
        >
          <div className="relative w-full max-w-md rounded-2xl bg-[#111111] text-[#F8F6EF] border border-[#D7F542]/40 p-6 sm:p-7 shadow-[0_18px_48px_-24px_rgba(21,21,21,0.32)] space-y-4">
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close welcome offer"
              className="absolute top-3 right-3 w-11 h-11 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer inline-flex items-center justify-center"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>

            <SpexsyLogo variant="full" theme="dark" size="xs" />

            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-widest text-[#D7F542] inline-flex items-center gap-1.5">
                <Gift className="w-4 h-4" aria-hidden="true" />
                WELCOME TO SPEXSY
              </p>
              <h2
                id="welcome-offer-title"
                className="font-display text-2xl sm:text-3xl font-bold leading-tight"
              >
                GET ₹500 OFF
              </h2>
              <p className="text-xs text-white/80 leading-relaxed">
                Verify your email or Google account and claim your exclusive ₹500 welcome voucher for eligible in-store spectacle purchases of ₹2,000 or more (30-day validity).
              </p>
              <p className="font-mono text-[11px] text-[#D7F542]">
                Valid for 30 days · Kengeri & Mallathalli
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                disabled={claiming}
                onClick={() => void handleClaim()}
                className="flex-1 py-3 px-4 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {claiming ? 'Claiming...' : 'Claim My ₹500 Voucher'}
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                className="py-3 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
              >
                Maybe Later
              </button>
            </div>
          </div>
        </div>
      )}

      {!open && dismissedPill && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] sm:bottom-5 left-4 sm:left-5 z-40 inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#151515] text-[#D7F542] border border-[#D7F542]/40 text-xs font-bold cursor-pointer hover:bg-[#3448F5] hover:text-white transition-colors"
        >
          <Gift className="w-4 h-4" aria-hidden="true" />
          Claim ₹500 Offer
        </button>
      )}
    </>
  );
}
