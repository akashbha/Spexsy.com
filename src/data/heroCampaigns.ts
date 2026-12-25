export type HeroCampaignId = 'eyeglasses' | 'contact-lenses' | 'sunglasses';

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
  ctaLabel: string;
  destination: string;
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

export const HERO_CAMPAIGN_DURATION_MS = 8000;

/**
 * Central campaign configuration for the SPEXSY homepage cinematic showcase.
 * Order matches reference bottom-left navigation:
 * 01. Eyeglasses (default) · 02. Contact Lenses · 03. Sunglasses
 *
 * Note: Video URLs (`desktopWebm`/`desktopMp4`/`mobileWebm`/`mobileMp4`) are left
 * unset until dedicated MP4/WebM loops are encoded and placed under `/public/campaigns/`.
 * `CampaignMedia` renders optimised AVIF/WebP photography with subtle motion and
 * automatically upgrades to streaming `<video>` once paths are configured.
 */
export const HERO_CAMPAIGNS: HeroCampaign[] = [
  {
    id: 'eyeglasses',
    category: 'Eyeglasses',
    headlineLine1: 'See different.',
    headlineLine2: 'Be different.',
    ctaLabel: 'Explore eyeglasses',
    destination: '/eyeglasses',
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
    id: 'contact-lenses',
    category: 'Contact Lenses',
    headlineLine1: 'A world',
    headlineLine2: 'without frames.',
    ctaLabel: 'Explore contact lenses',
    destination: '/contact-lenses',
    desktopPosterAvif: '/campaigns/contact-lenses/poster-desktop.avif',
    desktopPosterWebp: '/campaigns/contact-lenses/poster-desktop.webp',
    mobilePosterAvif: '/campaigns/contact-lenses/poster-mobile.avif',
    mobilePosterWebp: '/campaigns/contact-lenses/poster-mobile.webp',
    thumbnail: '/campaigns/contact-lenses/thumbnail.webp',
    backgroundFallbackColor: '#071E24',
    scrimColorRgb: '7, 30, 36',
    focalPositionDesktop: '72% 45%',
    focalPositionMobile: '50% 24%',
    alt: 'Macro view of a clear soft contact lens balanced on a fingertip beside a natural eye in deep teal studio light',
  },
  {
    id: 'sunglasses',
    category: 'Sunglasses',
    headlineLine1: 'Made for',
    headlineLine2: 'the sun.',
    ctaLabel: 'Explore sunglasses',
    destination: '/sunglasses',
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
