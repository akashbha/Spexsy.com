import { COLLECTIONS } from '../data/catalogData';
import { stores } from '../data/storesData';

export type Destination = [string, string];

export interface NavDestination {
  id: string;
  label: string;
  to: string;
}

export const DESTINATIONS = {
  // Eyewear showcase & in-store trials
  eyeglasses: { id: 'eyeglasses', label: 'Eyeglasses', to: '/eyeglasses' },
  sunglasses: { id: 'sunglasses', label: 'Sunglasses', to: '/sunglasses' },
  computerGlasses: { id: 'computer-glasses', label: 'Computer Glasses', to: '/computer-glasses' },
  kidsEyewear: { id: 'kids-eyewear', label: "Kids' Eyewear", to: '/kids-eyewear' },
  exploreCollections: { id: 'explore-collections', label: 'Explore Collections', to: '/shop' },
  findYourFrame: { id: 'find-your-frame', label: 'Find Your Frame', to: '/frame-finder' },
  visionQuiz: { id: 'vision-quiz', label: 'Vision Profile Quiz', to: '/quiz' },
  savedFrames: { id: 'saved-frames', label: 'Saved Frames', to: '/wishlist' },
  compareFrames: { id: 'compare-frames', label: 'Compare Frames', to: '/wishlist#compare' },

  // Contact lenses (Primary online ordering & local delivery)
  contactLenses: {
    id: 'contact-lenses',
    label: 'Explore Contact Lenses',
    to: '/contact-lenses',
  },
  homeDelivery: {
    id: 'home-delivery',
    label: 'Home Delivery',
    to: '/contact-lenses/home-delivery',
  },
  checkDeliveryArea: {
    id: 'check-delivery-area',
    label: 'Check Delivery Area',
    to: '/contact-lenses/home-delivery#delivery-check',
  },
  storePickup: {
    id: 'store-pickup',
    label: 'Store Pickup',
    to: '/contact-lenses?mode=pickup#request-lenses',
  },
  lensCareSolutions: {
    id: 'lens-care-solutions',
    label: 'Lens Care Solutions',
    to: '/contact-lenses?category=solutions#catalog-browse',
  },
  prescriptionAssistance: {
    id: 'prescription-assistance',
    label: 'Prescription Assistance',
    to: '/contact-lenses#prescription-assistance',
  },
  orderTracking: {
    id: 'order-tracking',
    label: 'Track Orders',
    to: '/account?tab=appointments',
  },
  contactLensCart: {
    id: 'contact-lens-cart',
    label: 'Contact Lens Cart',
    to: '/cart',
  },

  // Optical Services
  allServices: {
    id: 'all-services',
    label: 'All Optical Services',
    to: '/services',
  },
  bookEyeCheckup: {
    id: 'book-eye-checkup',
    label: 'Eye Checkup',
    to: '/book?service=eye-checkup',
  },
  frameTrial: { id: 'frame-trial', label: 'Frame Trial', to: '/book?service=frame-trial' },
  lensConsultation: {
    id: 'lens-consultation',
    label: 'Lens Consultation',
    to: '/book?service=lens-consultation',
  },
  frameFitting: {
    id: 'frame-fitting',
    label: 'Frame Fitting',
    to: '/book?service=fitting-adjustment',
  },
  frameRepair: { id: 'frame-repair', label: 'Frame Repair', to: '/book?service=eyewear-repair' },
  submitPrescription: {
    id: 'submit-prescription',
    label: 'Prescription Assistance',
    to: '/prescriptions',
  },
  trackRepair: { id: 'track-repair', label: 'Track Repair', to: '/repairs' },
  lensLab: { id: 'lens-lab', label: 'SPEXSY Lens Lab', to: '/lens-lab' },
  lensFinder: { id: 'lens-finder', label: 'Lens Finder', to: '/lens-finder' },
  eyewearGuides: { id: 'eyewear-guides', label: 'Eyewear Guides', to: '/learn' },
  eyeCare: { id: 'eye-care', label: 'Eye Care Hub', to: '/eye-care' },
  careCompanion: { id: 'care-companion', label: 'Care Companion', to: '/care?tab=companion' },

  // Stores & Company
  stores: { id: 'stores', label: 'Our Stores', to: '/stores' },
  aboutUs: { id: 'about-us', label: 'About Us', to: '/about' },
  contactUs: { id: 'contact-us', label: 'Contact Us', to: '/contact' },

  // Account & Membership
  myAccount: { id: 'my-account', label: 'My Account', to: '/account' },
  myProfile: { id: 'my-profile', label: 'My Profile', to: '/account?tab=profile' },
  myRequests: { id: 'my-requests', label: 'My Requests', to: '/account?tab=requests' },
  myAppointments: {
    id: 'my-appointments',
    label: 'Orders & Appointments',
    to: '/account?tab=appointments',
  },
  rewardsWallet: { id: 'rewards-wallet', label: 'Rewards & Coins', to: '/rewards/wallet' },
  referrals: { id: 'referrals', label: 'Refer a Friend', to: '/referrals' },
  reminders: { id: 'reminders', label: 'Reminders', to: '/reminders' },
  challenges: { id: 'challenges', label: 'Challenges', to: '/challenges' },
} as const satisfies Record<string, NavDestination>;

const toPair = (d: NavDestination): Destination => [d.label, d.to];

export type DesktopMenuKey = 'Eyewear' | 'Contact Lenses' | 'Services' | 'Our Stores';

export const DESKTOP_MENU_KEYS: DesktopMenuKey[] = [
  'Eyewear',
  'Contact Lenses',
  'Services',
  'Our Stores',
];

export interface MenuColumn {
  heading: string;
  items: Destination[];
  includesFrameRequest?: boolean;
}

export interface FeaturedPreview {
  eyebrow: string;
  title: string;
  to: string;
  image: string;
  alt: string;
}

export interface DesktopMenuDefinition {
  key: DesktopMenuKey;
  variant: 'three-col' | 'compact' | 'two-col' | 'stores';
  columns: MenuColumn[];
  featured?: FeaturedPreview;
}

const EYEWEAR_CATEGORY_ITEMS: Destination[] = [
  toPair(DESTINATIONS.eyeglasses),
  toPair(DESTINATIONS.sunglasses),
  toPair(DESTINATIONS.computerGlasses),
  toPair(DESTINATIONS.kidsEyewear),
  toPair(DESTINATIONS.exploreCollections),
  toPair(DESTINATIONS.findYourFrame),
];

const COLLECTION_ITEMS: Destination[] = COLLECTIONS.map((c) => [
  c.title,
  `/shop?collection=${c.slug}`,
]);

const EYEWEAR_SHORTLIST_ITEMS: Destination[] = [
  ...COLLECTION_ITEMS,
  toPair(DESTINATIONS.savedFrames),
];

const CONTACT_LENS_ORDER_ITEMS: Destination[] = [
  toPair(DESTINATIONS.contactLenses),
  toPair(DESTINATIONS.homeDelivery),
  toPair(DESTINATIONS.checkDeliveryArea),
  toPair(DESTINATIONS.storePickup),
];

const CONTACT_LENS_CARE_ITEMS: Destination[] = [
  toPair(DESTINATIONS.lensCareSolutions),
  toPair(DESTINATIONS.prescriptionAssistance),
  toPair(DESTINATIONS.orderTracking),
];

const SERVICES_CLINICAL_ITEMS: Destination[] = [
  toPair(DESTINATIONS.bookEyeCheckup),
  toPair(DESTINATIONS.frameTrial),
  toPair(DESTINATIONS.lensConsultation),
  toPair(DESTINATIONS.frameFitting),
  toPair(DESTINATIONS.frameRepair),
  toPair(DESTINATIONS.submitPrescription),
];

const SERVICES_GUIDE_ITEMS: Destination[] = [
  toPair(DESTINATIONS.allServices),
  toPair(DESTINATIONS.trackRepair),
  toPair(DESTINATIONS.lensLab),
  toPair(DESTINATIONS.lensFinder),
  toPair(DESTINATIONS.eyewearGuides),
];

const FEATURED_COLLECTION =
  COLLECTIONS.find((c) => c.slug === 'bold-oversized') || COLLECTIONS[0];

export const DESKTOP_MENUS: Record<DesktopMenuKey, DesktopMenuDefinition> = {
  Eyewear: {
    key: 'Eyewear',
    variant: 'three-col',
    columns: [
      { heading: 'Eyewear Discovery', items: EYEWEAR_CATEGORY_ITEMS },
      { heading: 'Curated Collections & Shortlist', items: EYEWEAR_SHORTLIST_ITEMS },
    ],
    featured: {
      eyebrow: 'TRY IN KENGERI & MALLATHALLI',
      title: `Explore ${FEATURED_COLLECTION.title}`,
      to: `/shop?collection=${FEATURED_COLLECTION.slug}`,
      image: '/images/temporary/lifestyle/indian-sunglasses-editorial.webp',
      alt: `${FEATURED_COLLECTION.title} eyewear editorial showcase`,
    },
  },
  'Contact Lenses': {
    key: 'Contact Lenses',
    variant: 'three-col',
    columns: [
      { heading: 'Shop & Local Delivery', items: CONTACT_LENS_ORDER_ITEMS },
      { heading: 'Solutions, Rx & Orders', items: CONTACT_LENS_CARE_ITEMS },
    ],
    featured: {
      eyebrow: 'BENGALURU HOME DELIVERY',
      title: 'Check Area & Local Coverage',
      to: DESTINATIONS.homeDelivery.to,
      image: '/campaigns/contact-lenses/thumbnail.webp',
      alt: 'SPEXSY contact lens home delivery and Bengaluru studio pickup',
    },
  },
  Services: {
    key: 'Services',
    variant: 'two-col',
    columns: [
      { heading: 'Optical Services', items: SERVICES_CLINICAL_ITEMS },
      {
        heading: 'Resources & Support',
        items: SERVICES_GUIDE_ITEMS,
        includesFrameRequest: true,
      },
    ],
  },
  'Our Stores': {
    key: 'Our Stores',
    variant: 'stores',
    columns: [],
  },
};

export const STORE_MENU_BRANCHES = stores.map((s) => ({
  id: s.storeId,
  name: s.storeName,
  locality: s.locality,
  slug: s.slug,
  to: `/stores/${s.slug}`,
  landmark: s.nearbyLandmarks[0]
    ? `Near ${s.nearbyLandmarks[0]}, ${s.locality}`
    : `${s.locality}, ${s.city}`,
  googleMapsUrl: s.googleMapsUrl,
  phone: s.phone,
}));

export const SEARCHABLE_DESTINATIONS: Destination[] = [
  ...Object.values(DESTINATIONS).map(toPair),
  ...COLLECTION_ITEMS,
  ...STORE_MENU_BRANCHES.map((b): Destination => [b.locality + ' Store', b.to]),
];

export const ACCOUNT_MENU_SECTIONS: MenuColumn[] = [
  {
    heading: 'My Account',
    items: [
      toPair(DESTINATIONS.myProfile),
      toPair(DESTINATIONS.myRequests),
      toPair(DESTINATIONS.myAppointments),
    ],
  },
  {
    heading: 'Saved & Orders',
    items: [
      toPair(DESTINATIONS.savedFrames),
      toPair(DESTINATIONS.compareFrames),
      toPair(DESTINATIONS.contactLensCart),
    ],
  },
  {
    heading: 'Membership & Tools',
    items: [
      toPair(DESTINATIONS.rewardsWallet),
      toPair(DESTINATIONS.referrals),
      toPair(DESTINATIONS.reminders),
      toPair(DESTINATIONS.challenges),
      toPair(DESTINATIONS.careCompanion),
    ],
  },
];

export interface MobileAccordionSection {
  id: string;
  label: string;
  groups: MenuColumn[];
  storesView?: boolean;
  accountView?: boolean;
}

export const MOBILE_MENU_SECTIONS: MobileAccordionSection[] = [
  {
    id: 'eyewear',
    label: 'Eyewear',
    groups: DESKTOP_MENUS.Eyewear.columns,
  },
  {
    id: 'contact-lenses',
    label: 'Contact Lenses',
    groups: DESKTOP_MENUS['Contact Lenses'].columns,
  },
  {
    id: 'services',
    label: 'Services',
    groups: DESKTOP_MENUS.Services.columns,
  },
  {
    id: 'our-stores',
    label: 'Our Stores',
    groups: [],
    storesView: true,
  },
  {
    id: 'company',
    label: 'About & Contact',
    groups: [
      {
        heading: 'SPEXSY Bengaluru',
        items: [
          toPair(DESTINATIONS.aboutUs),
          toPair(DESTINATIONS.contactUs),
          toPair(DESTINATIONS.eyeCare),
        ],
      },
    ],
  },
  {
    id: 'my-spexsy',
    label: 'Account',
    groups: ACCOUNT_MENU_SECTIONS,
    accountView: true,
  },
];

export const shortcuts: Record<string, Destination[]> = {
  Eyewear: [
    toPair(DESTINATIONS.eyeglasses),
    toPair(DESTINATIONS.sunglasses),
    toPair(DESTINATIONS.computerGlasses),
    toPair(DESTINATIONS.kidsEyewear),
    toPair(DESTINATIONS.exploreCollections),
  ],
  'Contact Lenses': [
    toPair(DESTINATIONS.contactLenses),
    toPair(DESTINATIONS.homeDelivery),
    toPair(DESTINATIONS.storePickup),
    toPair(DESTINATIONS.contactLensCart),
  ],
  Account: [
    toPair(DESTINATIONS.myProfile),
    toPair(DESTINATIONS.savedFrames),
    toPair(DESTINATIONS.rewardsWallet),
    toPair(DESTINATIONS.myAppointments),
  ],
  Book: [
    toPair(DESTINATIONS.bookEyeCheckup),
    toPair(DESTINATIONS.frameTrial),
    toPair(DESTINATIONS.lensConsultation),
  ],
};
