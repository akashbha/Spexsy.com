import { ArrowRight, Gift, X } from 'lucide-react';
import { getActivePromotionalOffers } from '../../data/promotionalOffers';
import { useSpexsy } from '../../context/SpexsyContext';
import { useOffersModal } from '../../hooks/useOffersModal';
import { OfferGraphic } from './OfferGraphic';

/**
 * Customer dashboard (/account) inline Offers section.
 * Rendered immediately below the greeting banner and completely independent from
 * the ₹500 Welcome Voucher & SPEXSY Coins system.
 */
export function DashboardOffers() {
  const { dashboardOffersDismissed, dismissDashboardOffers, restoreDashboardOffers } = useSpexsy();
  const { openOffers } = useOffersModal();
  const offers = getActivePromotionalOffers();

  if (offers.length === 0) return null;

  if (dashboardOffersDismissed) {
    return (
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white border border-[#E4E0D5] text-xs">
        <span className="text-[#52524E] inline-flex items-center gap-2">
          <Gift className="w-3.5 h-3.5 text-[#3448F5]" aria-hidden="true" />
          <span>{offers.length} in-store eyewear offers available across Kengeri &amp; Mallathalli</span>
        </span>
        <button
          type="button"
          onClick={() => {
            restoreDashboardOffers();
          }}
          className="font-bold text-[#3448F5] hover:underline shrink-0 cursor-pointer"
        >
          Show Offers
        </button>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="dashboard-offers-heading"
      data-testid="dashboard-offers"
      className="bg-white border border-[#E4E0D5] rounded-2xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#3448F5] font-bold">
            SPEXSY IN-STORE PROMOTIONS
          </p>
          <h2
            id="dashboard-offers-heading"
            className="font-display text-lg sm:text-xl font-bold text-[#151515]"
          >
            Offers for you
          </h2>
        </div>

        <button
          type="button"
          onClick={dismissDashboardOffers}
          aria-label="Dismiss offers for you section"
          className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#52524E] hover:text-[#151515] hover:bg-[#F8F6EF] transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>Hide</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {offers.map((offer) => (
          <button
            key={offer.offerId}
            type="button"
            data-testid={`dashboard-offer-${offer.offerId}`}
            onClick={() => openOffers(offer.offerId, '/account')}
            className="group p-3 rounded-xl bg-[#F8F6EF] hover:bg-white border border-[#E4E0D5] hover:border-[#3448F5] text-left transition-all flex items-center gap-3.5 cursor-pointer"
          >
            <img
              src={offer.image}
              alt={offer.imageAlt}
              width={160}
              height={120}
              loading="lazy"
              decoding="async"
              className="w-20 h-16 rounded-lg object-cover border border-[#E4E0D5] shrink-0 transition-transform duration-200 group-hover:scale-[1.03]"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-display text-sm font-bold text-[#151515] truncate">
                  {offer.title}
                </span>
                <OfferGraphic
                  kind={offer.graphicKind}
                  accentColor={offer.accentColor}
                  textColor={offer.textColor}
                />
              </div>
              <p className="text-xs text-[#52524E] truncate">{offer.headline}</p>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3448F5]">
                <span>Check offer</span>
                <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
