export type PromotionalOfferId =
  | 'buy-one-get-one'
  | 'student-offer'
  | 'frame-exchange';

export type OfferGraphicKind = 'one-plus-one' | 'student-academic' | 'exchange-arrows';

export interface PromotionalOfferConfig {
  offerId: PromotionalOfferId;
  title: string;
  headline: string;
  description: string;
  ctaLabel: string;
  image: string;
  imageAlt: string;
  accentColor: string;
  textColor: string;
  graphicKind: OfferGraphicKind;
  whatsappMessageTemplate: string;
  /** 'all' enables every active verified branch; or specify explicit Store.storeId values. */
  applicableBranches: 'all' | string[];
  active: boolean;
  validFrom?: string;
  validUntil?: string;
  termsNote?: string;
  offerVersion: string;
}

/**
 * Bump this version when genuinely new offers or terms are published so the
 * one-time highlight ring and trigger visibility refresh automatically.
 */
export const PROMOTIONAL_OFFERS_VERSION = '2026.1';

export const DEFAULT_OFFER_TERMS_NOTE =
  'Terms and eligibility apply. Contact your preferred SPEXSY store for details.';

/**
 * Central typed configuration for SPEXSY's in-store promotional offers.
 * Edit, reorder, schedule, or disable entries here without editing UI components.
 */
export const PROMOTIONAL_OFFERS: PromotionalOfferConfig[] = [
  {
    offerId: 'buy-one-get-one',
    title: 'Buy One Get One',
    headline: 'Double the style.',
    description:
      'Explore our Buy One Get One offer and discover your next favourite pair of glasses.',
    ctaLabel: 'Enquire on WhatsApp',
    image: '/images/offers/buy-one-get-one.webp',
    imageAlt:
      'Cobalt-blue geometric acetate and matte black rectangular eyeglass frames on warm ivory studio backdrop',
    accentColor: '#3448F5',
    textColor: '#FFFFFF',
    graphicKind: 'one-plus-one',
    whatsappMessageTemplate:
      "Hi SPEXSY {branchName}! 👋\nI saw your Buy One Get One offer on spexsy.in.\nCould you please share the available frames, offer details and terms? I'm interested in visiting your store.",
    applicableBranches: 'all',
    active: true,
    offerVersion: '2026.1',
  },
  {
    offerId: 'student-offer',
    title: 'Student Offer',
    headline: 'Study smart. See better.',
    description: 'Discover special eyewear offers for students at SPEXSY.',
    ctaLabel: 'Check Student Offer',
    image: '/images/offers/student-offer.webp',
    imageAlt:
      'Lightweight optical spectacles resting cleanly on minimalist study notebook and pen',
    accentColor: '#D7F542',
    textColor: '#151515',
    graphicKind: 'student-academic',
    whatsappMessageTemplate:
      "Hi SPEXSY {branchName}! 👋\nI'm interested in your Student Offer.\nCould you please share the available discounts, eligibility and documents required?",
    applicableBranches: 'all',
    active: true,
    offerVersion: '2026.1',
  },
  {
    offerId: 'frame-exchange',
    title: 'Frame Exchange',
    headline: 'Old frames. New look.',
    description:
      'Ask about exchanging your existing frames and upgrading to a fresh new style.',
    ctaLabel: 'Check Exchange Eligibility',
    image: '/images/offers/frame-exchange.webp',
    imageAlt:
      'Classic round metal eyeglasses alongside a modern navy acetate upgrade on warm neutral studio backdrop',
    accentColor: '#081426',
    textColor: '#FFFFFF',
    graphicKind: 'exchange-arrows',
    whatsappMessageTemplate:
      'Hi SPEXSY {branchName}! 👋\nI would like to exchange my old eyeglass frames for a new pair. Could you please explain the exchange process, eligibility and available benefits?',
    applicableBranches: 'all',
    active: true,
    offerVersion: '2026.1',
  },
];

export function getActivePromotionalOffers(now: Date = new Date()): PromotionalOfferConfig[] {
  const nowMs = now.getTime();
  return PROMOTIONAL_OFFERS.filter((offer) => {
    if (!offer.active) return false;
    if (offer.validFrom && Number.isFinite(Date.parse(offer.validFrom))) {
      if (nowMs < Date.parse(offer.validFrom)) return false;
    }
    if (offer.validUntil && Number.isFinite(Date.parse(offer.validUntil))) {
      if (nowMs > Date.parse(offer.validUntil)) return false;
    }
    return true;
  });
}

export function getPromotionalOfferById(
  id: PromotionalOfferId | string | null | undefined,
): PromotionalOfferConfig | undefined {
  if (!id) return undefined;
  return getActivePromotionalOffers().find((o) => o.offerId === id);
}
