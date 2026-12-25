import { StudioBranch, StudioService } from '../types/spexsy.js';
import { SITE_CONFIG } from '../config/siteConfig.js';
import { ASSETS } from './catalogData.js';

export { formatInr, getUpcomingDates } from '../utils/formatters.js';

/**
 * Configurable verified WhatsApp contact.
 * Populated via VITE_WHATSAPP_NUMBER once SPEXSY configures an official business number.
 */
export const WHATSAPP_CONFIG: {
  phoneNumber: string | null;
  displayLabel: string;
} = {
  phoneNumber: SITE_CONFIG.whatsappNumber,
  displayLabel: SITE_CONFIG.whatsappNumber
    ? `WhatsApp: ${SITE_CONFIG.whatsappNumber}`
    : 'See Find a Store for branch WhatsApp numbers',
};

export const STUDIO_SERVICES: StudioService[] = [
  {
    id: 'eye-checkup',
    name: 'Eye Checkup',
    durationMins: 30,
    summary: 'Comprehensive in-store vision testing and prescription assessment with our optical team.',
    inStoreOnly: true,
    active: true,
  },
  {
    id: 'eyewear-consultation',
    name: 'Eyewear Consultation',
    durationMins: 25,
    summary: 'Guided frame styling matched to your face shape, wardrobe, and daily comfort.',
    inStoreOnly: true,
    active: true,
  },
  {
    id: 'frame-trial',
    name: 'In-Store Frame Trial',
    durationMins: 20,
    summary: 'Try on shortlisted SPEXSY frames side by side in natural studio daylight.',
    inStoreOnly: true,
    active: true,
  },
  {
    id: 'lens-consultation',
    name: 'Lens Consultation',
    durationMins: 20,
    summary:
      'Compare clear, anti-reflective, polarised, tinted, and photochromic lens options with an optician.',
    inStoreOnly: true,
    active: true,
  },
  {
    id: 'fitting-adjustment',
    name: 'Frame Fitting & Adjustment',
    durationMins: 15,
    summary: 'Precision nose-pad tuning, temple balancing, and ultrasonic frame refresh.',
    inStoreOnly: true,
    active: true,
  },
  {
    id: 'eyewear-repair',
    name: 'Eyewear Repair',
    durationMins: 20,
    summary: 'Hinge screw replacement, alignment assessment, and frame care evaluation.',
    inStoreOnly: true,
    active: true,
  },
  {
    id: 'contact-lens-consultation',
    name: 'Contact Lens Consultation',
    durationMins: 25,
    summary:
      'Guided contact lens fitting, material & replacement-schedule advice, and comfort verification.',
    inStoreOnly: true,
    active: true,
  },
];

export const DEFAULT_TIME_SLOTS = [
  '11:00 AM',
  '11:30 AM',
  '12:30 PM',
  '02:30 PM',
  '03:30 PM',
  '04:30 PM',
  '05:30 PM',
  '06:30 PM',
];

export interface Store {
  storeId: string;
  storeName: string;
  slug: string;
  locality: string;
  city: string;
  state: string;
  postalCode: string;
  streetAddress: string;
  latitude: number;
  longitude: number;
  phone: string;
  whatsapp?: string;
  email?: string;
  openingHours?: { day: string; opens: string; closes: string }[];
  googleMapsUrl: string;
  googlePlaceId?: string;
  services: StudioBranch['availableServiceIds'];
  nearbyLandmarks: string[];
  deliveryRadius?: number;
  images: string[];
  verificationStatus: 'verified' | 'provisional';
  isActive: boolean;
  transport?: string;
  parking?: string;
  collections: string[];
  description: string;
  video?: string;
  reviews?: { author: string; text: string; source: string }[];
}

// Only owner-confirmed public records belong here. Distance is in km.
const daily = (opens: string, closes: string) =>
  ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => ({
    day,
    opens,
    closes,
  }));
const shared = {
  deliveryRadius: 5,
  city: 'Bengaluru',
  state: 'Karnataka',
  verificationStatus: 'verified',
  isActive: true,
  services: STUDIO_SERVICES.filter((s) => s.active).map((s) => s.id),
  images: [],
  collections: ['Eyeglasses', 'Sunglasses', 'Computer glasses', 'Kids’ eyewear', 'Contact lenses'],
} as const;
const directory: Store[] = [
  {
    ...shared,
    collections: [...shared.collections],
    images: [],
    storeId: 'spexsy-kengeri',
    storeName: 'SPEXSY Kengeri',
    slug: 'bengaluru-kengeri',
    locality: 'Kengeri',
    streetAddress:
      '23/1, 1st Main Rd, near Hoysala Circle, opposite Paragon Showroom, Valagerahalli, Subash Nagar, Kengeri Satellite Town',
    postalCode: '560060',
    openingHours: daily('11:00', '21:30'),
    whatsapp: '918553336722',
    transport:
      'Coming by metro? Select Kengeri Bus Terminal or Pattanagere on the Purple Line as your starting point in Maps and check onward connections to Hoysala Circle.',
    latitude: 12.925738,
    longitude: 77.4855825,
    phone: '+918553336722',
    googleMapsUrl: 'https://maps.app.goo.gl/nqEu73VuY1JJ6qxd6',
    nearbyLandmarks: ['Giriyas'],
    video: '/assets/aistudio/fly_through_air_28be92c1_1080p_7380f3fb.mp4',
    description:
      'Visit SPEXSY Kengeri next to Giriyas in Kengeri Satellite Town. Explore eyeglasses and sunglasses, request an eye checkup or get directions to the shop.',
  },
  {
    ...shared,
    collections: [...shared.collections],
    images: [],
    storeId: 'spexsy-mallathalli',
    storeName: 'SPEXSY Mallathalli',
    slug: 'bengaluru-mallathalli',
    locality: 'Mallathalli',
    streetAddress:
      'Mallathalli Main Road, Jnananjyothinagar, Kengunte, near Krishna Hardware, NGEF Layout',
    postalCode: '560056',
    openingHours: daily('10:30', '21:00'),
    whatsapp: '917204258824',
    transport:
      'From Jnanabharathi metro or Bangalore University, check current onward transit to Mallathalli Main Road in Maps. Look for Krishna Hardware near the store.',
    latitude: 12.9592207,
    longitude: 77.4920756,
    phone: '+917204258824',
    googleMapsUrl: 'https://maps.app.goo.gl/SemwNX9PxNDSTTdc9',
    nearbyLandmarks: ['Krishna Hardware'],
    video: '/assets/aistudio/fly_through_air_dc1d0b26_1080p_f291e075.mp4',
    description:
      'Find SPEXSY Mallathalli near Krishna Hardware on Mallathalli Main Road, NGEF Layout. Call about spectacles, cooling glasses or an eye test.',
  },
];

export const stores = directory.filter((s) => s.verificationStatus === 'verified' && s.isActive);
export const INITIAL_STUDIOS: StudioBranch[] = stores.length
  ? stores.map((s) => ({
      id: s.storeId,
      name: s.storeName,
      slug: s.slug,
      locality: s.locality,
      city: s.city,
      verificationStatus: s.verificationStatus,
      addressText: [s.streetAddress, s.locality, s.city, s.state, s.postalCode]
        .filter(Boolean)
        .join(', '),
      hoursText:
        s.openingHours?.length === 7 &&
        s.openingHours.every(
          (h) => h.opens === s.openingHours![0].opens && h.closes === s.openingHours![0].closes,
        )
          ? 'Daily ' +
            s.openingHours[0].opens +
            '–' +
            s.openingHours[0].closes +
            ' IST · Holiday hours may vary'
          : s.openingHours?.map((h) => h.day + ' ' + h.opens + '–' + h.closes).join(', ') ||
            'Call to confirm hours',
      phoneText: s.phone,
      directionsNote: s.googleMapsUrl,
      coordinates: { lat: s.latitude, lng: s.longitude, provisional: false },
      deliveryRadiusKm: s.deliveryRadius ?? 0,
      heroImage: s.images[0] || ASSETS.boutiqueStudio,
      galleryImages: s.images,
      tourVideoUrl: s.video,
      tourVideoLabel: 'Studio concept film',
      availableServiceIds: s.services,
      optometryNote: s.description,
    }))
  : [];
