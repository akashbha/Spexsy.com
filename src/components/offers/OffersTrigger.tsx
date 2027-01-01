import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Gift, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { getActivePromotionalOffers } from '../../data/promotionalOffers';
import { useSpexsy } from '../../context/SpexsyContext';
import { usePlatform } from '../../context/PlatformContext';
import { useOffersModal } from '../../hooks/useOffersModal';
import { usePanel } from '../Panel';
import { track } from '../../seo/analytics';

const HIDDEN_ROUTE_PREFIXES = [
  '/dashboard',
  '/admin',
  '/cart',
  '/checkout',
  '/book',
  '/prescriptions',
  '/auth',
];

/**
 * Lightweight fixed promotional Offers trigger.
 * - Desktop: Left viewport edge (~58% top), cobalt `#3448F5`, expands gently on hover (`<=200ms`)
 *   to reveal "Explore 3 Offers", with lime SPEXSY diamond motif and count badge.
 * - Mobile/Tablet: Compact floating left pill above bottom `.sx-dock` never colliding with
 *   right-side `AssistanceWidget`, with explicit minimize control & versioned persistence.
 */
export function OffersTrigger() {
  const { pathname } = useLocation();
  const prefersReduced = useReducedMotion();
  const { panel } = usePanel();
  const { newlyIssuedVoucherModal } = usePlatform();
  const {
    quickPreviewProduct,
    frameRequestModalPrefill,
    offersTriggerMinimised,
    minimiseOffersTrigger,
    offersHighlightPending,
    markOffersHighlightSeen,
  } = useSpexsy();
  const { openOffers } = useOffersModal();

  const [formInputFocused, setFormInputFocused] = useState(false);

  const activeOffers = useMemo(() => getActivePromotionalOffers(), []);
  const offerCount = activeOffers.length;

  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const insideMain = Boolean(target.closest('main'));
      const isField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      setFormInputFocused(insideMain && isField);
    };
    const onFocusOut = () => {
      window.setTimeout(() => {
        const active = document.activeElement as HTMLElement | null;
        if (!active || !['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName)) {
          setFormInputFocused(false);
        }
      }, 40);
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  const routeHidden =
    HIDDEN_ROUTE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + '/')) ||
    pathname === '/account';

  const nonOfferOverlayHidden =
    (Boolean(panel) && panel !== 'offers') ||
    Boolean(quickPreviewProduct) ||
    Boolean(frameRequestModalPrefill) ||
    Boolean(newlyIssuedVoucherModal);

  // Keep DOM node mounted while panel==='offers' so CSS :has(dialog[open]) hides it
  // visually during open modal and native el.close() restores keyboard focus cleanly.
  const shouldHide =
    offerCount === 0 ||
    offersTriggerMinimised ||
    routeHidden ||
    nonOfferOverlayHidden ||
    formInputFocused;

  useEffect(() => {
    if (!shouldHide && panel !== 'offers' && offersHighlightPending && !prefersReduced) {
      const timer = window.setTimeout(() => {
        markOffersHighlightSeen();
      }, 1700);
      return () => window.clearTimeout(timer);
    }
  }, [markOffersHighlightSeen, offersHighlightPending, panel, prefersReduced, shouldHide]);

  if (shouldHide) return null;

  const handleMinimise = () => {
    minimiseOffersTrigger();
    track('offers_minimised', { source_page: pathname || '/' });
  };

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={prefersReduced ? { duration: 0 } : { duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      data-testid="offers-trigger"
      className="sx-offers-trigger fixed z-40 left-3 sm:left-4 bottom-[calc(88px+env(safe-area-inset-bottom,0px))] lg:bottom-auto lg:left-0 lg:top-[58%] lg:-translate-y-1/2"
    >
      {/* Desktop Left-Edge Vertical/Pill Tab */}
      <div
        className={`hidden lg:inline-flex items-center rounded-r-2xl bg-[#3448F5] text-white shadow-[0_12px_30px_-10px_rgba(21,21,21,0.38)] border border-l-0 border-white/15 group ${
          offersHighlightPending ? 'sx-offers-halo' : ''
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.focus({ preventScroll: true });
            openOffers(null, pathname);
          }}
          aria-label={`Explore ${offerCount} in-store offers`}
          className="flex items-center gap-2 pl-3 pr-2.5 py-2.5 min-h-[44px] cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded-r-xl"
        >
          <span className="relative flex items-center justify-center shrink-0">
            <Gift className="w-4 h-4 text-white" aria-hidden="true" />
            <svg
              aria-hidden="true"
              viewBox="0 0 10 10"
              className="w-2.5 h-2.5 -mt-3 -ml-0.5 shrink-0"
            >
              <path d="M5 0.5 L9.5 5 L5 9.5 L0.5 5 Z" fill="#D7F542" />
            </svg>
          </span>

          <span className="font-display text-xs font-bold tracking-tight whitespace-nowrap">
            Offers
          </span>

          <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#D7F542] text-[#151515] font-mono text-[10px] font-bold">
            {offerCount}
          </span>

          <span className="max-w-0 opacity-0 overflow-hidden whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.08em] text-[#D7F542] group-hover:max-w-[130px] group-hover:opacity-100 group-focus-within:max-w-[130px] group-focus-within:opacity-100 transition-all duration-200">
            Explore {offerCount} Offers
          </span>
        </button>

        <button
          type="button"
          onClick={handleMinimise}
          aria-label="Minimise offers button"
          title="Minimise offers"
          className="mr-1.5 w-7 h-7 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Mobile & Tablet Bottom-Left Pill Above Dock Navigation */}
      <div
        className={`flex lg:hidden items-center rounded-full bg-[#3448F5] text-white shadow-[0_12px_28px_-10px_rgba(21,21,21,0.42)] border border-white/15 ${
          offersHighlightPending ? 'sx-offers-halo' : ''
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.focus({ preventScroll: true });
            openOffers(null, pathname);
          }}
          aria-label={`Offers (${offerCount} available)`}
          className="flex items-center gap-1.5 pl-3 pr-2 py-2 min-h-[44px] cursor-pointer rounded-l-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542]"
        >
          <Gift className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
          <svg
            aria-hidden="true"
            viewBox="0 0 10 10"
            className="w-2 h-2 shrink-0"
          >
            <path d="M5 0.5 L9.5 5 L5 9.5 L0.5 5 Z" fill="#D7F542" />
          </svg>
          <span className="font-display text-xs font-bold tracking-tight whitespace-nowrap">
            Offers
          </span>
          <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#D7F542] text-[#151515] font-mono text-[10px] font-bold">
            {offerCount}
          </span>
        </button>

        <button
          type="button"
          onClick={handleMinimise}
          aria-label="Hide offers trigger"
          className="pr-2.5 pl-1 py-2 min-h-[44px] min-w-[34px] flex items-center justify-center text-white/80 hover:text-white rounded-r-full cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </motion.div>
  );
}
