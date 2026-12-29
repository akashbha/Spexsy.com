export type HeroCampaignId = 'contact-lenses' | 'eyeglasses' | 'sunglasses';

export interface HeroCampaignVideo {
  desktopWebm?: string;
  desktopMp4?: string;
  mobileWebm?: string;
  mobileMp4?: string;
}

export interface HeroCampaign {
  id: HeroCampaignId;
  category: string;
  headlineLine1: string;
  headlineLine2: string;
  supportingText: string;
  ctaLabel: string;
  destination: string;
  secondaryCtaLabel?: string;
  secondaryDestination?: string;
  desktopPosterAvif: string;
  desktopPosterWebp: string;
  mobilePosterAvif: string;
  mobilePosterWebp: string;
  thumbnail: string;
  backgroundFallbackColor: string;
  scrimColorRgb: string;
  focalPositionDesktop: string;
  focalPositionMobile: string;
  alt: string;
  video?: HeroCampaignVideo;
}

export const HERO_CAMPAIGN_DURATION_MS = 8500;

/**
 * Central campaign configuration for SPEXSY homepage showcase:
 * 01. Contact Lenses (default commercial online service)
 * 02. Eyeglasses (showroom discovery, trials & enquiries)
 * 03. Sunglasses (showroom discovery, trials & enquiries)
 */
export const HERO_CAMPAIGNS: HeroCampaign[] = [
  {
    id: 'contact-lenses',
    category: 'Contact Lenses',
    headlineLine1: 'Your lenses.',
    headlineLine2: 'Delivered to you.',
    supportingText:
      'Explore contact lenses with local home delivery in eligible Bengaluru locations or convenient pickup from our Kengeri and Mallathalli stores.',
    ctaLabel: 'Shop Contact Lenses',
    destination: '/contact-lenses',
    secondaryCtaLabel: 'Check Delivery Area',
    secondaryDestination: '/contact-lenses#delivery-check',
    desktopPosterAvif: '/campaigns/contact-lenses/poster-desktop.avif',
    desktopPosterWebp: '/campaigns/contact-lenses/poster-desktop.webp',
    mobilePosterAvif: '/campaigns/contact-lenses/poster-mobile.avif',
    mobilePosterWebp: '/campaigns/contact-lenses/poster-mobile.webp',
    thumbnail: '/campaigns/contact-lenses/thumbnail.webp',
    backgroundFallbackColor: '#071E24',
    scrimColorRgb: '7, 30, 36',
    focalPositionDesktop: '72% 45%',
    focalPositionMobile: '50% 24%',
    alt: 'Macro view of a transparent soft contact lens balanced beside a natural eye in calm studio lighting',
  },
  {
    id: 'eyeglasses',
    category: 'Eyeglasses',
    headlineLine1: 'See different.',
    headlineLine2: 'Be different.',
    supportingText:
      'Architectural prescription spectacles crafted for all-day balance. Shortlist styles online and try them at SPEXSY Kengeri or Mallathalli.',
    ctaLabel: 'Explore Eyeglasses',
    destination: '/shop?category=Eyeglasses',
    secondaryCtaLabel: 'Book Eye Checkup',
    secondaryDestination: '/book?service=eye-checkup',
    desktopPosterAvif: '/campaigns/eyeglasses/poster-desktop.avif',
    desktopPosterWebp: '/campaigns/eyeglasses/poster-desktop.webp',
    mobilePosterAvif: '/campaigns/eyeglasses/poster-mobile.avif',
    mobilePosterWebp: '/campaigns/eyeglasses/poster-mobile.webp',
    thumbnail: '/campaigns/eyeglasses/thumbnail.webp',
    backgroundFallbackColor: '#071328',
    scrimColorRgb: '7, 19, 40',
    focalPositionDesktop: '68% 22%',
    focalPositionMobile: '50% 18%',
    alt: 'Model wearing contemporary cobalt blue SPEXSY prescription eyeglasses against a deep midnight navy backdrop',
  },
  {
    id: 'sunglasses',
    category: 'Sunglasses',
    headlineLine1: 'Made for',
    headlineLine2: 'the sun.',
    supportingText:
      'Sculptural sun silhouettes and polarised lens pairings ready to compare and try in person at our Bengaluru optical studios.',
    ctaLabel: 'Explore Sunglasses',
    destination: '/shop?category=Sunglasses',
    secondaryCtaLabel: 'Try In-Store',
    secondaryDestination: '/book?service=frame-trial',
    desktopPosterAvif: '/campaigns/sunglasses/poster-desktop.avif',
    desktopPosterWebp: '/campaigns/sunglasses/poster-desktop.webp',
    mobilePosterAvif: '/campaigns/sunglasses/poster-mobile.avif',
    mobilePosterWebp: '/campaigns/sunglasses/poster-mobile.webp',
    thumbnail: '/campaigns/sunglasses/thumbnail.webp',
    backgroundFallbackColor: '#1E150F',
    scrimColorRgb: '26, 17, 12',
    focalPositionDesktop: '68% 22%',
    focalPositionMobile: '50% 18%',
    alt: 'Model wearing dark tortoiseshell SPEXSY sunglasses in warm golden-hour sunlight and a sand-toned blazer',
  },
];
