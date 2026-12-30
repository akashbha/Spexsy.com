import { useMemo } from 'react';
import {
  DEFAULT_OFFER_TERMS_NOTE,
  PromotionalOfferConfig,
  getActivePromotionalOffers,
  getPromotionalOfferById,
} from '../../data/promotionalOffers';
import { useSpexsy } from '../../context/SpexsyContext';
import { useOffersModal } from '../../hooks/useOffersModal';
import { track } from '../../seo/analytics';
import { Panel } from '../Panel';
import { SpexsyXMark } from '../SpexsyXMark';
import { OfferBranchSelector } from './OfferBranchSelector';
import { OfferCard } from './OfferCard';

/**
 * Shared accessible Offers dialog.
 * Desktop (`>= 1024px`): Centered 920px modal with 3 aligned optical-ticket offer columns.
 * Mobile/Tablet (`< 1024px`): Native swipeable bottom sheet with Android back support via `Panel`.
 */
export function OffersModal() {
  const { selectedOfferId, setSelectedOfferId, offersSourcePage } = useSpexsy();
  const { closeOffers } = useOffersModal();

  const offers = useMemo(() => getActivePromotionalOffers(), []);
  const selectedOffer = useMemo(
    () => getPromotionalOfferById(selectedOfferId),
    [selectedOfferId],
  );

  const handleSelectOffer = (offer: PromotionalOfferConfig) => {
    setSelectedOfferId(offer.offerId);
    track('offer_selected', {
      offer_id: offer.offerId,
      source_page: offersSourcePage || '/',
    });
  };

  return (
    <Panel
      title="SPEXSY Exclusives"
      kind="offers"
      close={closeOffers}
      brand={
        <div className="flex items-start gap-3 min-w-0 pr-2">
          <span className="mt-0.5 shrink-0">
            <SpexsyXMark size={30} />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#3448F5] font-bold">
              SPEXSY EXCLUSIVES
            </p>
            <h2 className="font-display text-lg sm:text-2xl font-bold text-[#151515] leading-tight">
              A little extra for your eyes.
            </h2>
            <p className="text-xs text-[#52524E] mt-0.5">
              Discover our latest in-store eyewear offers.
            </p>
          </div>
        </div>
      }
    >
      {selectedOffer ? (
        <OfferBranchSelector
          offer={selectedOffer}
          sourcePage={offersSourcePage || '/'}
          onBackToAll={() => setSelectedOfferId(null)}
        />
      ) : (
        <div className="space-y-4">
          {offers.length === 0 ? (
            <p className="p-6 rounded-2xl bg-white border border-[#E4E0D5] text-sm text-[#52524E] text-center">
              No active seasonal eyewear offers are published at this moment. Visit our Kengeri or Mallathalli studio for current availability.
            </p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 sm:gap-4 items-stretch">
              {offers.map((offer, idx) => (
                <OfferCard
                  key={offer.offerId}
                  offer={offer}
                  index={idx}
                  selected={selectedOfferId === offer.offerId}
                  onSelect={handleSelectOffer}
                />
              ))}
            </div>
          )}

          <p className="text-[11px] text-[#52524E] leading-relaxed pt-1 border-t border-[#E4E0D5]">
            {DEFAULT_OFFER_TERMS_NOTE}
          </p>
        </div>
      )}
    </Panel>
  );
}
