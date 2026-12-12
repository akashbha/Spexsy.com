import { ASSETS } from './catalogData';

export interface DepthCarouselItem {
  id: string;
  number: string;
  category: string;
  title: string;
  description: string;
  ctaLabel: string;
  route: string;
  image: string;
  imageAlt: string;
  /** Primary campaign accent hex (cobalt, electric lime, lavender, peach, sky blue) */
  accentHex: string;
  /** High-contrast text hex when rendered on top of accentHex */
  accentInkHex: string;
  /** Subtle ambient section background tint when this card is centred */
  sectionBgHex: string;
  /** Soft radial floor halo tint beneath the 3D rail */
  haloHex: string;
}

export const SPEXSY_PERSPECTIVE_ITEMS: DepthCarouselItem[] = [
  {
    id: 'smart-store-locator',
    number: '01',
    category: 'Discover · Bengaluru',
    title: 'Smart Store Locator',
    description:
      'Explore our Kengeri and Mallathalli optical studios with interactive directions, repair desks, and instant visit scheduling.',
    ctaLabel: 'Locate a Studio',
    route: '/stores',
    image: ASSETS.boutiqueStudio,
    imageAlt: 'Sunlit minimalist SPEXSY Bengaluru optical boutique studio interior',
    accentHex: '#3448F5',
    accentInkHex: '#F8F6EF',
    sectionBgHex: '#EEF1FD',
    haloHex: 'rgba(52, 72, 245, 0.22)',
  },
  {
    id: 'vision-profile-quiz',
    number: '02',
    category: 'Personalise',
    title: 'Vision Profile Quiz',
    description:
      'Answer quick lifestyle and screen-habit prompts to generate your tailored lens and silhouette readiness brief.',
    ctaLabel: 'Start Vision Quiz',
    route: '/quiz',
    image: '/src/assets/images/carousel_vision_quiz_1797097170250.jpg',
    imageAlt: 'Three sculptural eyeglasses arranged on a lavender studio plinth beside a geometric mirror',
    accentHex: '#B8A4FF',
    accentInkHex: '#151515',
    sectionBgHex: '#F2EEFB',
    haloHex: 'rgba(184, 164, 255, 0.3)',
  },
  {
    id: 'book-eye-checkup',
    number: '03',
    category: 'In-Store Optometry',
    title: 'Book an Eye Checkup',
    description:
      'Reserve a dedicated face-to-face eye test, bridge fitting, or shortlisted frame trial at your nearest SPEXSY studio.',
    ctaLabel: 'Book Appointment',
    route: '/book',
    image: '/src/assets/images/carousel_eye_checkup_1797097171532.jpg',
    imageAlt: 'Minimalist optometry consultation table with precision trial lens case in warm daylight',
    accentHex: '#D7F542',
    accentInkHex: '#151515',
    sectionBgHex: '#F4F7E6',
    haloHex: 'rgba(215, 245, 66, 0.34)',
  },
  {
    id: 'spexsy-vision-lab',
    number: '04',
    category: 'Interactive Optics',
    title: 'SPEXSY Vision Lab',
    description:
      'Compare polarised glare control, night-driving reflections, and indoor screen coatings through interactive optical simulators.',
    ctaLabel: 'Launch Vision Lab',
    route: '/care?tab=simulators',
    image: ASSETS.lensOutdoor,
    imageAlt: 'Bright sunlit roadway vista demonstrating polarised contrast and glare control',
    accentHex: '#38BDF8',
    accentInkHex: '#151515',
    sectionBgHex: '#ECF6FD',
    haloHex: 'rgba(56, 189, 248, 0.24)',
  },
  {
    id: 'whats-my-lens',
    number: '05',
    category: 'Lens Matcher',
    title: "What's My Lens?",
    description:
      'Compare lens thickness profiles, coatings, and photochromic transitions to match your daily prescription comfort.',
    ctaLabel: 'Match Your Lens',
    route: '/lens-finder',
    image: '/src/assets/images/carousel_lens_optics_1797097171996.jpg',
    imageAlt: 'Macro study of cobalt anti-reflective, amber tinted, and clear precision optical lenses',
    accentHex: '#3448F5',
    accentInkHex: '#F8F6EF',
    sectionBgHex: '#EDF2FE',
    haloHex: 'rgba(52, 72, 245, 0.24)',
  },
  {
    id: 'spexsy-membership',
    number: '06',
    category: 'Rewards & Visits',
    title: 'SPEXSY Membership',
    description:
      'Access your unified digital member card, verified studio visit history, welcome privileges, and birthday perks.',
    ctaLabel: 'Open Membership',
    route: '/account',
    image: '/src/assets/images/carousel_membership_card_1797097172711.jpg',
    imageAlt: 'Matte charcoal and electric lime SPEXSY eyewear case with microfibre cloth on warm peach stone',
    accentHex: '#FF794A',
    accentInkHex: '#151515',
    sectionBgHex: '#FDF1EB',
    haloHex: 'rgba(255, 121, 74, 0.24)',
  },
  {
    id: 'eye-break-timer',
    number: '07',
    category: 'Daily Eye Care',
    title: '20-20-20 Eye Break Timer',
    description:
      'Build effortless visual rest into work and study marathons with gentle guided 20-second distant-focus intervals.',
    ctaLabel: 'Open Focus Timer',
    route: '/care?tab=timer',
    image: ASSETS.lensIndoor,
    imageAlt: 'Calm sunlit studio workspace overlooking greenery for 20-20-20 eye relaxation breaks',
    accentHex: '#38BDF8',
    accentInkHex: '#151515',
    sectionBgHex: '#EDF7FC',
    haloHex: 'rgba(56, 189, 248, 0.24)',
  },
  {
    id: 'repair-status-checker',
    number: '08',
    category: 'Workshop Care',
    title: 'Repair Status Checker',
    description:
      'Track hinge tightening, ultrasonic cleaning, nose-pad fitting, and ready-for-pickup milestones with your ticket code.',
    ctaLabel: 'Track Repair Status',
    route: '/repairs',
    image: ASSETS.macroAcetate,
    imageAlt: 'Close-up artisan eyewear hinge and precision bevelled acetate frame craftsmanship',
    accentHex: '#D7F542',
    accentInkHex: '#151515',
    sectionBgHex: '#F5F6E9',
    haloHex: 'rgba(215, 245, 66, 0.3)',
  },
];
