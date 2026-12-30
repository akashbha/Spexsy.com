import { PromotionalOfferConfig } from '../data/promotionalOffers';
import { Store, stores } from '../data/storesData';

export interface OfferBranchOption {
  storeId: string;
  storeName: string;
  locality: string;
  postalCode: string;
  subtitle: string;
  whatsappDigits: string;
}

const BRANCH_SUBTITLE_OVERRIDES: Record<string, string> = {
  'spexsy-kengeri': 'Kengeri Satellite Town · 560060',
  'spexsy-mallathalli': 'Mallathalli · 560056',
};

function sanitizeWhatsAppDigits(raw: string | undefined): string {
  return (raw ?? '').replace(/\D/g, '');
}

/**
 * Resolves eligible active verified Bengaluru branches directly from `storesData.ts`.
 * Avoids duplicating or hardcoding WhatsApp numbers across components.
 */
export function getEligibleOfferBranches(
  offer?: PromotionalOfferConfig | null,
): OfferBranchOption[] {
  const candidates: Store[] = stores.filter((store) => {
    if (!store.isActive || store.verificationStatus !== 'verified') return false;
    if (!sanitizeWhatsAppDigits(store.whatsapp || store.phone)) return false;
    if (!offer || offer.applicableBranches === 'all') return true;
    return offer.applicableBranches.includes(store.storeId);
  });

  return candidates.map((store) => ({
    storeId: store.storeId,
    storeName: store.storeName,
    locality: store.locality,
    postalCode: store.postalCode,
    subtitle:
      BRANCH_SUBTITLE_OVERRIDES[store.storeId] ?? `${store.locality} · ${store.postalCode}`,
    whatsappDigits: sanitizeWhatsAppDigits(store.whatsapp || store.phone),
  }));
}

export function buildOfferWhatsAppMessage(
  offer: PromotionalOfferConfig,
  branch: OfferBranchOption,
): string {
  const branchLabel = branch.locality || branch.storeName.replace(/^SPEXSY\s+/i, '');
  return offer.whatsappMessageTemplate.replace(/\{branchName\}/g, branchLabel);
}

/**
 * Generates a URL-encoded `https://wa.me/{number}?text={encodedMessage}` link
 * for WhatsApp mobile and WhatsApp Web without auto-sending messages.
 */
export function buildOfferWhatsAppUrl(
  offer: PromotionalOfferConfig,
  branch: OfferBranchOption,
  customMessage?: string,
): string {
  const digits = sanitizeWhatsAppDigits(branch.whatsappDigits);
  const text = (customMessage ?? buildOfferWhatsAppMessage(offer, branch)).trim();
  if (!digits) return '#';
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
