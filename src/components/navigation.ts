import { ASSETS, COLLECTIONS } from '../data/catalogData';
import { stores } from '../data/storesData';

export type Destination = [string, string];

export interface NavDestination {
  id: string;
  label: string;
  to: string;
}

export const DESTINATIONS = {
  // Contact lenses (Primary online commercial service)
  contactLenses: {
    id: 'contact-lenses',
    label: 'Shop All Contact Lenses',
    to: '/contact-lenses#catalog-browse',
  },
  lensCategories: {
    id: 'lens-categories',
    label: 'Available Lens Categories',
    to: '/contact-lenses#lens-categories',
  },
  checkDeliveryArea: {
    id: 'check-delivery-area',
    label: 'Check Home Delivery',
    to: '/contact-lenses#delivery-check',
  },
  storePickup: {
    id: 'store-pickup',
    label: 'Store Pickup',
    to: '/contact-lenses?mode=pickup#request-lenses',
  },
  prescriptionAssistance: {
    id: 'prescription-assistance',
    label: 'Prescription Assistance',
    to: '/contact-lenses#prescription-assistance',
  },
  orderTracking: {
    id: 'order-tracking',
    label: 'Order Tracking',
    to: '/account?tab=appointments',
  },
  contactLensCart: {
    id: 'contact-lens-cart',
    label: 'Contact Lens Cart',
    to: '/cart',
  },
  requestLenses: {
    id: 'request-lenses',
    label: 'Request Lenses',
    to: '/contact-lenses#request-lenses',
  },

  // Eyewear showcase & in-store trials
  eyeglasses: { id: 'eyeglasses', label: 'Eyeglasses', to: '/shop?category=Eyeglasses' },
  sunglasses: { id: 'sunglasses', label: 'Sunglasses', to: '/shop?category=Sunglasses' },
  computerGlasses: { id: 'computer-glasses', label: 'Computer Glasses', to: '/shop?category=Computer' },
  kidsEyewear: { id: 'kids-eyewear', label: "Kids' Eyewear", to: '/shop?category=Kids' },
  exploreAllFrames: { id: 'explore-all-frames', label: 'Explore All Frames', to: '/shop' },

  // Discover
  findYourFrame: { id: 'find-your-frame', label: 'Find Your Frame', to: '/frame-finder' },
  findYourShape: { id: 'find-your-shape', label: 'Find Your Shape', to: '/#find-your-shape' },
  visionQuiz: { id: 'vision-quiz', label: 'Vision Profile Quiz', to: '/quiz' },
  lensLab: { id: 'lens-lab', label: 'Lens Lab', to: '/lens-lab' },
  lensFinder: { id: 'lens-finder', label: 'Lens Finder', to: '/lens-finder' },
  eyewearGuides: { id: 'eyewear-guides', label: 'Eyewear Guides', to: '/learn' },
  eyeCare: { id: 'eye-care', label: 'Eye Care', to: '/eye-care' },
  careCompanion: { id: 'care-companion', label: 'Care Companion', to: '/care?tab=companion' },

  // Services
  bookEyeCheckup: {
    id: 'book-eye-checkup',
    label: 'Book Eye Checkup',
    to: '/book?service=eye-checkup',
  },
  frameTrial: { id: 'frame-trial', label: 'Frame Trial', to: '/book?service=frame-trial' },
  lensConsultation: {
    id: 'lens-consultation',
    label: 'Lens Consultation',
    to: '/book?service=lens-consultation',
  },
  frameRepair: { id: 'frame-repair', label: 'Frame Repair', to: '/book?service=eyewear-repair' },
  trackRepair: { id: 'track-repair', label: 'Track Repair', to: '/repairs' },
  submitPrescription: {
    id: 'submit-prescription',
    label: 'Submit Prescription',
    to: '/prescriptions',
  },
  contactUs: { id: 'contact-us', label: 'Contact Us', to: '/contact' },

  // Stores
  stores: { id: 'stores', label: 'View All Stores', to: '/stores' },

  // Account & Membership
  myAccount: { id: 'my-account', label: 'My Account', to: '/account' },
  myProfile: { id: 'my-profile', label: 'My Profile', to: '/account?tab=profile' },
  myRequests: { id: 'my-requests', label: 'My Requests', to: '/account?tab=requests' },
  myAppointments: { id: 'my-appointments', label: 'Orders & Appointments', to: '/account?tab=appointments' },
  savedFrames: { id: 'saved-frames', label: 'Saved Frames', to: '/wishlist' },
  compareFrames: { id: 'compare-frames', label: 'Compare Frames', to: '/wishlist#compare' },
  rewardsWallet: { id: 'rewards-wallet', label: 'Rewards & Coins', to: '/rewards/wallet' },
  referrals: { id: 'referrals', label: 'Refer a Friend', to: '/referrals' },
  reminders: { id: 'reminders', label: 'Reminders', to: '/reminders' },
  challenges: { id: 'challenges', label: 'Challenges', to: '/challenges' },
} as const satisfies Record<string, NavDestination>;

const toPair = (d: NavDestination): Destination => [d.label, d.to];

export type DesktopMenuKey =
  | 'Contact Lenses'
  | 'Eyewear'
  | 'Services'
  | 'Discover'
  | 'Find a Store';

export const DESKTOP_MENU_KEYS: DesktopMenuKey[] = [
  'Contact Lenses',
  'Eyewear',
  'Services',
  'Discover',
  'Find a Store',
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

const CONTACT_LENS_ITEMS: Destination[] = [
  toPair(DESTINATIONS.contactLenses),
  toPair(DESTINATIONS.lensCategories),
  toPair(DESTINATIONS.checkDeliveryArea),
  toPair(DESTINATIONS.storePickup),
  toPair(DESTINATIONS.prescriptionAssistance),
  toPair(DESTINATIONS.orderTracking),
];

const EYEWEAR_SHOP_ITEMS: Destination[] = [
  toPair(DESTINATIONS.eyeglasses),
  toPair(DESTINATIONS.sunglasses),
  toPair(DESTINATIONS.computerGlasses),
  toPair(DESTINATIONS.kidsEyewear),
  toPair(DESTINATIONS.exploreAllFrames),
];

const COLLECTION_ITEMS: Destination[] = COLLECTIONS.map((c) => [
  c.title,
  `/shop?collection=${c.slug}`,
]);

const SERVICES_INSTORE_ITEMS: Destination[] = [
  toPair(DESTINATIONS.frameTrial),
  toPair(DESTINATIONS.lensConsultation),
  toPair(DESTINATIONS.frameRepair),
];

const SERVICES_SUPPORT_ITEMS: Destination[] = [
  toPair(DESTINATIONS.trackRepair),
  toPair(DESTINATIONS.submitPrescription),
  toPair(DESTINATIONS.contactUs),
];

const DISCOVER_STYLE_ITEMS: Destination[] = [
  toPair(DESTINATIONS.findYourFrame),
  toPair(DESTINATIONS.findYourShape),
  toPair(DESTINATIONS.visionQuiz),
];

const DISCOVER_LENS_ITEMS: Destination[] = [
  toPair(DESTINATIONS.lensLab),
  toPair(DESTINATIONS.lensFinder),
  toPair(DESTINATIONS.eyewearGuides),
  toPair(DESTINATIONS.eyeCare),
  toPair(DESTINATIONS.careCompanion),
];

const FEATURED_COLLECTION =
  COLLECTIONS.find((c) => c.slug === 'bold-oversized') || COLLECTIONS[0];

export const DESKTOP_MENUS: Record<DesktopMenuKey, DesktopMenuDefinition> = {
  'Contact Lenses': {
    key: 'Contact Lenses',
    variant: 'compact',
    columns: [{ heading: 'Order & Bengaluru Delivery', items: CONTACT_LENS_ITEMS }],
    featured: {
      eyebrow: 'ONLINE ORDERING · BENGALURU',
      title: 'Check Area & Pickup',
      to: DESTINATIONS.checkDeliveryArea.to,
      image: '/campaigns/contact-lenses/thumbnail.webp',
      alt: 'SPEXSY soft contact lenses for home delivery and Bengaluru studio pickup',
    },
  },
  Eyewear: {
    key: 'Eyewear',
    variant: 'three-col',
    columns: [
      { heading: 'In-Store Eyewear Showcase', items: EYEWEAR_SHOP_ITEMS },
      { heading: 'Curated Collections', items: COLLECTION_ITEMS },
    ],
    featured: {
      eyebrow: 'TRY IN KENGERI & MALLATHALLI',
      title: `Explore ${FEATURED_COLLECTION.title}`,
      to: `/shop?collection=${FEATURED_COLLECTION.slug}`,
      image: '/images/temporary/lifestyle/indian-sunglasses-editorial.webp',
      alt: `${FEATURED_COLLECTION.title} eyewear editorial look`,
    },
  },
  Services: {
    key: 'Services',
    variant: 'two-col',
    columns: [
      { heading: 'In-Store Services', items: SERVICES_INSTORE_ITEMS },
      {
        heading: 'Customer Support',
        items: SERVICES_SUPPORT_ITEMS,
        includesFrameRequest: true,
      },
    ],
  },
  Discover: {
    key: 'Discover',
    variant: 'two-col',
    columns: [
      { heading: 'Find Your Style', items: DISCOVER_STYLE_ITEMS },
      { heading: 'Lenses & Eye Care', items: DISCOVER_LENS_ITEMS },
    ],
  },
  'Find a Store': {
    key: 'Find a Store',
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
    heading: 'My Eyewear & Cart',
    items: [
      toPair(DESTINATIONS.contactLensCart),
      toPair(DESTINATIONS.savedFrames),
      toPair(DESTINATIONS.compareFrames),
    ],
  },
  {
    heading: 'Membership',
    items: [
      toPair(DESTINATIONS.rewardsWallet),
      toPair(DESTINATIONS.referrals),
      toPair(DESTINATIONS.reminders),
      toPair(DESTINATIONS.challenges),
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
    id: 'contact-lenses',
    label: 'Contact Lenses',
    groups: DESKTOP_MENUS['Contact Lenses'].columns,
  },
  {
    id: 'eyewear',
    label: 'Eyewear Showcase',
    groups: DESKTOP_MENUS.Eyewear.columns,
  },
  {
    id: 'services',
    label: 'Services',
    groups: DESKTOP_MENUS.Services.columns,
  },
  {
    id: 'discover',
    label: 'Discover',
    groups: DESKTOP_MENUS.Discover.columns,
  },
  {
    id: 'find-a-store',
    label: 'Find a Store',
    groups: [],
    storesView: true,
  },
  {
    id: 'my-spexsy',
    label: 'My SPEXSY',
    groups: ACCOUNT_MENU_SECTIONS,
    accountView: true,
  },
];

export const shortcuts: Record<string, Destination[]> = {
  'Contact Lenses': [
    toPair(DESTINATIONS.contactLenses),
    toPair(DESTINATIONS.checkDeliveryArea),
    toPair(DESTINATIONS.storePickup),
    toPair(DESTINATIONS.contactLensCart),
  ],
  Cart: [
    toPair(DESTINATIONS.contactLensCart),
    toPair(DESTINATIONS.orderTracking),
    toPair(DESTINATIONS.contactLenses),
  ],
  Saved: [
    toPair(DESTINATIONS.savedFrames),
    toPair(DESTINATIONS.compareFrames),
    toPair(DESTINATIONS.frameTrial),
  ],
  Account: [
    toPair(DESTINATIONS.myProfile),
    toPair(DESTINATIONS.rewardsWallet),
    toPair(DESTINATIONS.myRequests),
    toPair(DESTINATIONS.myAppointments),
  ],
  Book: [
    toPair(DESTINATIONS.bookEyeCheckup),
    toPair(DESTINATIONS.frameTrial),
    toPair(DESTINATIONS.lensConsultation),
  ],
};
