import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, ExternalLink, MapPin, MessageCircle } from 'lucide-react';
import {
  DEFAULT_OFFER_TERMS_NOTE,
  PromotionalOfferConfig,
} from '../../data/promotionalOffers';
import {
  OfferBranchOption,
  buildOfferWhatsAppMessage,
  buildOfferWhatsAppUrl,
  getEligibleOfferBranches,
} from '../../utils/offerWhatsApp';
import { OfferGraphic } from './OfferGraphic';
import { track } from '../../seo/analytics';

interface OfferBranchSelectorProps {
  offer: PromotionalOfferConfig;
  sourcePage: string;
  onBackToAll: () => void;
}

/**
 * Interactive store branch picker & editable prefilled WhatsApp enquiry composer.
 * Reads official store numbers cleanly from `storesData.ts` via `getEligibleOfferBranches`.
 */
export function OfferBranchSelector({
  offer,
  sourcePage,
  onBackToAll,
}: OfferBranchSelectorProps) {
  const branches = useMemo(() => getEligibleOfferBranches(offer), [offer]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [draftMessage, setDraftMessage] = useState<string>('');

  const selectedBranch: OfferBranchOption | undefined = useMemo(
    () => branches.find((b) => b.storeId === selectedStoreId),
    [branches, selectedStoreId],
  );

  // Reset branch & draft message when switching offers
  useEffect(() => {
    setSelectedStoreId('');
    setDraftMessage('');
  }, [offer.offerId]);

  const handleSelectBranch = (branch: OfferBranchOption) => {
    setSelectedStoreId(branch.storeId);
    setDraftMessage(buildOfferWhatsAppMessage(offer, branch));
    track('offer_branch_selected', {
      offer_id: offer.offerId,
      branch_id: branch.storeId,
      source_page: sourcePage,
    });
  };

  const whatsappHref = selectedBranch
    ? buildOfferWhatsAppUrl(offer, selectedBranch, draftMessage)
    : '#';

  return (
    <div className="space-y-5" data-testid="offer-branch-selector">
      {/* Compact Selected Offer Banner + Back Link */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E4E0D5]">
        <button
          type="button"
          onClick={onBackToAll}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-white border border-[#E4E0D5] hover:border-[#151515] text-xs font-bold text-[#151515] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All 3 Offers</span>
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={offer.image}
            alt={offer.imageAlt}
            width={80}
            height={60}
            className="w-12 h-9 rounded-lg object-cover border border-[#E4E0D5] shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#3448F5] truncate">
                {offer.title}
              </span>
              <OfferGraphic
                kind={offer.graphicKind}
                accentColor={offer.accentColor}
                textColor={offer.textColor}
              />
            </div>
            <p className="font-display text-sm font-bold text-[#151515] truncate">
              {offer.headline}
            </p>
          </div>
        </div>
      </div>

      {/* Store Selection */}
      <div className="space-y-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#3448F5] font-bold">
            STEP 2 · WHATSAPP ENQUIRY
          </p>
          <h3 className="font-display text-xl sm:text-2xl font-bold text-[#151515] mt-0.5">
            Choose your nearest SPEXSY store
          </h3>
        </div>

        {branches.length === 0 ? (
          <p className="p-4 rounded-xl bg-white border border-[#E4E0D5] text-xs text-[#52524E]">
            Branch WhatsApp numbers are currently unavailable. Please visit Our Stores for live branch contact options.
          </p>
        ) : (
          <div
            role="radiogroup"
            aria-label="Choose your nearest SPEXSY store"
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            {branches.map((branch) => {
              const isSelected = branch.storeId === selectedStoreId;
              return (
                <button
                  key={branch.storeId}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  data-testid={`offer-branch-${branch.storeId}`}
                  onClick={() => handleSelectBranch(branch)}
                  className={`p-4 rounded-2xl border text-left transition-all duration-150 flex items-start justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-white border-[#3448F5] ring-2 ring-[#3448F5]/20 shadow-sm'
                      : 'bg-white/85 border-[#E4E0D5] hover:border-[#151515]/50'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <p className="font-display text-sm sm:text-base font-bold text-[#151515] inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#3448F5] shrink-0" aria-hidden="true" />
                      <span>{branch.storeName}</span>
                    </p>
                    <p className="text-xs text-[#52524E]">{branch.subtitle}</p>
                  </div>

                  <span
                    aria-hidden="true"
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all duration-150 ${
                      isSelected
                        ? 'bg-[#3448F5] text-white scale-100'
                        : 'bg-[#F8F6EF] border border-[#D8D3C5] text-transparent scale-95'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Editable Prefilled Message & WhatsApp Action */}
      {selectedBranch && (
        <div className="p-4 rounded-2xl bg-white border border-[#E4E0D5] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="offer-whatsapp-message"
              className="text-xs font-bold text-[#151515]"
            >
              Message to {selectedBranch.storeName} (editable before sending)
            </label>
            <button
              type="button"
              onClick={() => setDraftMessage(buildOfferWhatsAppMessage(offer, selectedBranch))}
              className="text-[11px] font-semibold text-[#3448F5] hover:underline cursor-pointer"
            >
              Reset message
            </button>
          </div>

          <textarea
            id="offer-whatsapp-message"
            rows={4}
            value={draftMessage}
            onChange={(e) => setDraftMessage(e.target.value)}
            className="spexsy-input w-full px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed"
          />

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="offer-continue-whatsapp"
            onClick={() => {
              track('offer_whatsapp_clicked', {
                offer_id: offer.offerId,
                branch_id: selectedBranch.storeId,
                source_page: sourcePage,
              });
            }}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all duration-150 active:scale-[0.985]"
          >
            <MessageCircle className="w-4 h-4 text-[#D7F542] shrink-0" aria-hidden="true" />
            <span>Continue on WhatsApp · {selectedBranch.storeName}</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" aria-hidden="true" />
          </a>
        </div>
      )}

      <p className="text-[11px] text-[#52524E] leading-relaxed">
        {offer.termsNote || DEFAULT_OFFER_TERMS_NOTE}
      </p>
    </div>
  );
}
