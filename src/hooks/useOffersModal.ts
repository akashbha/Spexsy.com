import { useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { PromotionalOfferId } from '../data/promotionalOffers';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { usePanel } from '../components/Panel';
import { track } from '../seo/analytics';

/**
 * Shared coordinator hook for SPEXSY's promotional Offers popup.
 * Handles route source tracking, mutual exclusion with WelcomeVoucherRevealModal,
 * Android back navigation via `usePanel()`, and analytics without personal data.
 */
export function useOffersModal() {
  const { pathname } = useLocation();
  const { panel, open, close } = usePanel();
  const { newlyIssuedVoucherModal } = usePlatform();
  const {
    setSelectedOfferId,
    setOffersSourcePage,
    markOffersHighlightSeen,
    setQuickPreviewProduct,
    closeFrameRequestModal,
  } = useSpexsy();

  const isOffersOpen = panel === 'offers' && !newlyIssuedVoucherModal;

  const openOffers = useCallback(
    (offerId: PromotionalOfferId | null = null, sourceOverride?: string) => {
      // Never open simultaneously if the Welcome Voucher congratulatory modal is active.
      if (newlyIssuedVoucherModal) return;

      const sourcePage = sourceOverride || pathname || '/';
      setQuickPreviewProduct(null);
      closeFrameRequestModal();
      setOffersSourcePage(sourcePage);
      setSelectedOfferId(offerId);
      markOffersHighlightSeen();

      track('offers_opened', {
        source_page: sourcePage,
        ...(offerId ? { offer_id: offerId } : {}),
      });
      if (offerId) {
        track('offer_selected', {
          offer_id: offerId,
          source_page: sourcePage,
        });
      }

      open('offers');
    },
    [
      closeFrameRequestModal,
      markOffersHighlightSeen,
      newlyIssuedVoucherModal,
      open,
      pathname,
      setOffersSourcePage,
      setQuickPreviewProduct,
      setSelectedOfferId,
    ],
  );

  const closeOffers = useCallback(() => {
    setSelectedOfferId(null);
    close();
  }, [close, setSelectedOfferId]);

  return {
    isOffersOpen,
    openOffers,
    closeOffers,
  };
}
