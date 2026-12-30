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
  visitGuide?: { heading: string; body: string }[];
  faqs?: [string, string][];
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
    nearbyLandmarks: ['Giriyas', 'Hoysala Circle', 'Paragon Showroom'],
    video: '/assets/aistudio/fly_through_air_28be92c1_1080p_7380f3fb.mp4',
    description:
      'Visit SPEXSY Kengeri next to Giriyas in Kengeri Satellite Town. Explore eyeglasses and sunglasses, request an eye checkup or get directions to the shop.',
    visitGuide: [
      {
        heading: 'Eyewear categories available to explore',
        body: 'Browse prescription eyeglasses, everyday spectacles, sunglasses (cooling glasses), computer glasses for study and desk work, and flexible TR-90 kids’ frames. Shortlist shapes in our lookbook and call +91 85533 36722 to confirm style availability before visiting; frame purchases take place in store.',
      },
      {
        heading: 'Prescription spectacles, frame fitting and eye checkups',
        body: 'Bring your current glasses or prescription for bridge calibration and lens thickness advice, or request an in-store eye checkup and optical consultation. Wait for direct branch confirmation of your appointment slot and any applicable checkup fee before travelling.',
      },
      {
        heading: 'Sunglasses, cooling glasses and contact lens enquiries',
        body: 'Compare outdoor tints and polarised sun lenses in daylight, or ask our Kengeri team about daily, bi-weekly, monthly, toric, and coloured contact lenses. Verified contact lens requests can be collected at the store or checked for local delivery eligibility.',
      },
      {
        heading: 'Landmarks and reaching Kengeri Satellite Town',
        body: 'Find us at 23/1, 1st Main Road near Hoysala Circle, opposite Paragon Showroom and next to Giriyas (PIN 560060). Coming by Namma Metro Purple Line? Use Kengeri Bus Terminal or Pattanagere (near RV College of Engineering) as your starting point in Google Maps for onward routes.',
      },
    ],
    faqs: [
      [
        'Where is SPEXSY Kengeri located near Hoysala Circle?',
        'SPEXSY Kengeri is at 23/1, 1st Main Rd, near Hoysala Circle, opposite Paragon Showroom and next to Giriyas in Kengeri Satellite Town, Bengaluru 560060. Open the Google Maps directions link for exact turn-by-turn navigation.',
      ],
      [
        'Can I book an eye checkup or frame trial in Kengeri?',
        'Yes. Call +91 85533 36722 or message us on WhatsApp to request a slot during daily hours (11:00 AM to 9:30 PM IST). Please wait for branch confirmation and check whether any examination fee applies before travelling.',
      ],
      [
        'Which eyeglasses and cooling glasses can I try at SPEXSY Kengeri?',
        'You can shortlist prescription spectacles, sunglasses (cooling glasses), computer frames, and kids’ eyewear online, then share your list with our Kengeri team to check availability across our collections.',
      ],
      [
        'Does SPEXSY Kengeri support contact lens pickup and repairs?',
        'Yes. Verified contact lens requests can be collected at the Kengeri studio, and our team also inspects loose screws, nose pads, and bent temples for in-store adjustment or repair assessment.',
      ],
    ],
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
    nearbyLandmarks: ['Krishna Hardware', 'NGEF Layout', 'Jnananjyothinagar', 'Kengunte'],
    video: '/assets/aistudio/fly_through_air_dc1d0b26_1080p_f291e075.mp4',
    description:
      'Find SPEXSY Mallathalli near Krishna Hardware on Mallathalli Main Road, NGEF Layout. Call about spectacles, cooling glasses or an eye test.',
    visitGuide: [
      {
        heading: 'Spectacles and desk eyewear for Mallathalli & NGEF Layout',
        body: 'Serving Mallathalli (also searched as Mallathahalli), NGEF Layout, Jnananjyothinagar, Kengunte, and nearby Bangalore University commuters, our Mallathalli studio lets you compare acetate, beta-titanium, and TR-90 frames in person. Bring your monitor distance or current glasses to discuss single-vision, computer, and multifocal lens pairings.',
      },
      {
        heading: 'Optical consultations, eye checkups and frame adjustments',
        body: 'The Mallathalli store opens daily at 10:30 AM IST. Call +91 72042 58824 or message on WhatsApp to request an eye checkup, prescription review, or hinge and nose-pad adjustment. All spectacle orders are completed in person after fitting.',
      },
      {
        heading: 'Cooling glasses, sunglasses and contact lens fulfilment',
        body: 'Explore sunglasses and cooling glasses for daily rides and outdoor walks, or ask our team about daily, bi-weekly, monthly, toric, and coloured contact lenses. Verified lens orders can be picked up along Mallathalli Main Road or checked for local radius delivery.',
      },
      {
        heading: 'Landmarks and transit near Mallathalli Main Road',
        body: 'Look for Krishna Hardware on Mallathalli Main Road in Jnananjyothinagar, Kengunte, NGEF Layout (PIN 560056). If you are coming from Bangalore University, Jnanabharathi metro station, or Nagarbhavi, use the nearby starting points below to check live routes.',
      },
    ],
    faqs: [
      [
        'How do I find SPEXSY Mallathalli in NGEF Layout?',
        'SPEXSY Mallathalli is located on Mallathalli Main Road in Jnananjyothinagar, Kengunte, near Krishna Hardware, NGEF Layout, Bengaluru 560056. Use the Google Maps link on this page for directions to the storefront.',
      ],
      [
        'What are SPEXSY Mallathalli’s opening hours and phone number?',
        'The Mallathalli studio is open daily from 10:30 AM to 9:00 PM IST (holiday hours may vary). Call or WhatsApp +91 72042 58824 to confirm slot timings or frame availability.',
      ],
      [
        'Can I visit Mallathalli for an eye test, spectacles or cooling glasses?',
        'Yes. Contact +91 72042 58824 to schedule an in-store eye checkup or frame fitting. You can explore prescription eyeglasses, sunglasses (cooling glasses), computer frames, and kids’ eyewear in person.',
      ],
      [
        'Are contact lens collection and frame repairs available at Mallathalli?',
        'Yes. Select SPEXSY Mallathalli for store pickup when submitting a verified contact lens request, or bring misaligned frames to the store for a repair and screw-tightening assessment.',
      ],
    ],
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
      whatsapp: s.whatsapp,
      directionsNote: s.googleMapsUrl,
      coordinates: { lat: s.latitude, lng: s.longitude, provisional: false },
      deliveryRadiusKm: s.deliveryRadius ?? 0,
      heroImage: s.images[0] || ASSETS.boutiqueStudio,
      galleryImages: s.images,
      tourVideoUrl: s.video,
      tourVideoLabel: 'Studio concept film',
      availableServiceIds: s.services,
      optometryNote: s.description,
      nearbyLandmarks: s.nearbyLandmarks,
      transportNote: s.transport,
      visitGuide: s.visitGuide,
    }))
  : [];
