export type CollectionSlug =
  | 'everyday-eyeglasses'
  | 'statement-sunglasses'
  | 'minimal-frames'
  | 'bold-oversized'
  | 'computer-eyewear'
  | 'kids-eyewear';

export type ProductCategory = 'Eyeglasses' | 'Sunglasses' | 'Computer' | 'Kids';
export type FrameShape = 'Geometric' | 'Round' | 'Cat-Eye' | 'Square' | 'Oversized' | 'Rectangle';
export type FrameMaterial = 'Bio-Acetate' | 'Beta-Titanium' | 'Mixed Acetate & Metal' | 'Flexible TR-90';
export type StylePersonality = 'Minimal' | 'Bold Editorial' | 'Classic Studio' | 'Playful Colour';
export type UsageType = 'Daily Optical' | 'Screen & Study' | 'Outdoor Sun' | 'Kids & Active';

export interface ProductColorVariant {
  id: string;
  name: string;
  hex: string;
  colorFamily: 'Cobalt' | 'Amber' | 'Coral' | 'Mint' | 'Gold' | 'Obsidian';
  image: string;
  tintOverlay?: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  category: ProductCategory;
  collections: CollectionSlug[];
  shape: FrameShape;
  material: FrameMaterial;
  priceInr: number;
  weightGrams: number;
  dimensions: {
    lensMm: number;
    bridgeMm: number;
    templeMm: number;
  };
  fitSize: 'Kids' | 'Narrow' | 'Medium' | 'Wide';
  faceShapes: ('Round' | 'Oval' | 'Square' | 'Heart')[];
  styleTags: StylePersonality[];
  usageTags: UsageType[];
  lensCompatibility: string[];
  description: string;
  careNote: string;
  isSampleProduct: boolean;
  featured?: boolean;
  variants: ProductColorVariant[];
}

export interface CollectionMeta {
  slug: CollectionSlug;
  title: string;
  kicker: string;
  description: string;
  image: string;
  accentBg: string;
  accentText: string;
}

export type ServiceId =
  | 'eye-checkup'
  | 'eyewear-consultation'
  | 'frame-trial'
  | 'lens-consultation'
  | 'fitting-adjustment'
  | 'eyewear-repair'
  | 'contact-lens-consultation';

export interface StudioService {
  id: ServiceId;
  name: string;
  durationMins: number;
  summary: string;
  inStoreOnly: boolean;
  active: boolean;
}

export interface StudioBranch {
  id: string;
  slug: string;
  name: string;
  locality: string;
  city: string;
  verificationStatus: 'provisional' | 'verified';
  addressText: string;
  hoursText: string;
  phoneText: string;
  whatsapp?: string;
  directionsNote: string;
  coordinates: {
    lat: number;
    lng: number;
    provisional: boolean;
  };
  deliveryRadiusKm: number;
  heroImage: string;
  tourVideoUrl?: string;
  tourVideoLabel?: string;
  galleryImages: string[];
  availableServiceIds: ServiceId[];
  optometryNote: string;
  nearbyLandmarks?: string[];
  transportNote?: string;
  visitGuide?: { heading: string; body: string }[];
}

export type AppointmentStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';

export interface AppointmentRequest {
  id: string;
  referenceCode: string;
  isDemoRequest: boolean;
  serviceId: ServiceId;
  serviceName: string;
  storeId: string;
  storeName: string;
  dateIso: string;
  dateLabel: string;
  timeSlot: string;
  customerName: string;
  mobileNumber: string;
  email?: string;
  notes?: string;
  trialFrameIds: string[];
  status: AppointmentStatus;
  createdAt: string;
}

export interface RepairRequest {
  id: string;
  referenceCode: string;
  customerName: string;
  mobileNumber: string;
  storeId: string;
  storeName: string;
  frameModel: string;
  issueDescription: string;
  status: 'Requested' | 'In Review' | 'Ready for Pickup';
  createdAt: string;
}

export interface CustomerEnquiry {
  id: string;
  customerName: string;
  contact: string;
  topic: string;
  message: string;
  status: 'Open' | 'Replied';
  createdAt: string;
}

export interface CustomerProfile {
  customerId: string;
  signedIn: boolean;
  name: string;
  mobileNumber: string;
  email: string;
  mobileVerified: boolean;
  emailVerified: boolean;
  preferredStoreId: string;
  birthMonth?: string;
  registeredAt: string;
  welcomeVoucherIssued: boolean;
  smsUpdates: boolean;
  emailUpdates: boolean;
}

export interface SlotAvailabilityRecord {
  // key format: `${storeId}__${dateIso}__${timeSlot}`
  [key: string]: 'available' | 'booked' | 'disabled';
}

export interface LocalPreferences {
  wishlistIds: string[];
  compareIds: string[];
  recentlyViewedIds: string[];
  recentSearches: string[];
}
