export type HeroCampaignId = 'eyeglasses' | 'sunglasses' | 'contact-lenses';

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

/**
 * Three manually selectable editorial campaigns for the SPEXSY homepage hero:
 * 01. Everyday Eyeglasses (Default optical showcase)
 * 02. Statement Sunglasses (Showroom discovery & trials)
 * 03. Contact Lens Home Delivery (Dedicated local fulfilment & lens shop)
 */
export const HERO_CAMPAIGNS: HeroCampaign[] = [
  {
    id: 'eyeglasses',
    category: 'Everyday Eyeglasses',
    headlineLine1: 'See different.',
    headlineLine2: 'Be different.',
    supportingText:
      'Discover eyewear, expert optical care and personalised service at SPEXSY Bengaluru.',
    ctaLabel: 'Explore Eyewear',
    destination: '/shop',
    secondaryCtaLabel: 'Book Eye Checkup',
    secondaryDestination: '/book?service=eye-checkup',
    desktopPosterAvif: '/campaigns/eyeglasses/poster-desktop.avif',
    desktopPosterWebp: '/campaigns/eyeglasses/poster-desktop.webp',
    mobilePosterAvif: '/campaigns/eyeglasses/poster-mobile.avif',
    mobilePosterWebp: '/campaigns/eyeglasses/poster-mobile.webp',
    thumbnail: '/campaigns/eyeglasses/thumbnail.webp',
    backgroundFallbackColor: '#081426',
    scrimColorRgb: '8, 20, 38',
    focalPositionDesktop: '68% 22%',
    focalPositionMobile: '50% 18%',
    alt: 'Model wearing contemporary cobalt blue SPEXSY prescription eyeglasses against a deep midnight navy backdrop',
  },
  {
    id: 'sunglasses',
    category: 'Statement Sunglasses',
    headlineLine1: 'Crafted for',
    headlineLine2: 'every light.',
    supportingText:
      'Compare sculpted sun silhouettes and polarised lens tints in person at our Kengeri and Mallathalli studios.',
    ctaLabel: 'Explore Eyewear',
    destination: '/sunglasses',
    secondaryCtaLabel: 'Book Eye Checkup',
    secondaryDestination: '/book?service=eye-checkup',
    desktopPosterAvif: '/campaigns/sunglasses/poster-desktop.avif',
    desktopPosterWebp: '/campaigns/sunglasses/poster-desktop.webp',
    mobilePosterAvif: '/campaigns/sunglasses/poster-mobile.avif',
    mobilePosterWebp: '/campaigns/sunglasses/poster-mobile.webp',
    thumbnail: '/campaigns/sunglasses/thumbnail.webp',
    backgroundFallbackColor: '#1E150F',
    scrimColorRgb: '26, 17, 12',
    focalPositionDesktop: '68% 22%',
    focalPositionMobile: '50% 18%',
    alt: 'Model wearing dark tortoiseshell SPEXSY sunglasses in warm golden-hour sunlight',
  },
  {
    id: 'contact-lenses',
    category: 'Contact Lens Home Delivery',
    headlineLine1: 'Your lenses.',
    headlineLine2: 'Delivered to you.',
    supportingText:
      'Local contact lens home delivery near Kengeri and Mallathalli or convenient free pickup at both studios.',
    ctaLabel: 'Check Home Delivery',
    destination: '/contact-lenses/home-delivery',
    secondaryCtaLabel: 'Explore Contact Lenses',
    secondaryDestination: '/contact-lenses',
    desktopPosterAvif: '/campaigns/contact-lenses/poster-desktop.avif',
    desktopPosterWebp: '/campaigns/contact-lenses/poster-desktop.webp',
    mobilePosterAvif: '/campaigns/contact-lenses/poster-mobile.avif',
    mobilePosterWebp: '/campaigns/contact-lenses/poster-mobile.webp',
    thumbnail: '/campaigns/contact-lenses/thumbnail.webp',
    backgroundFallbackColor: '#071E24',
    scrimColorRgb: '7, 30, 36',
    focalPositionDesktop: '72% 45%',
    focalPositionMobile: '50% 24%',
    alt: 'Macro photograph of a soft transparent SPEXSY contact lens in calm coastal studio lighting',
  },
];
