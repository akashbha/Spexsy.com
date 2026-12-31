export type ApiErrorCode =
  | 'SLOT_UNAVAILABLE'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'ROUTE_NOT_FOUND'
  | 'METHOD_NOT_ALLOWED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'RATE_LIMIT_EXCEEDED'
  | 'CONFIGURATION_ERROR'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponseMeta {
  requestId: string;
  pagination?: PaginationMeta;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta: ApiResponseMeta;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: ApiErrorCode;
    message: string;
    fields?: Record<string, string[]>;
  };
  meta: {
    requestId: string;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface HealthData {
  service: string;
  status: 'ok';
  environment: string;
  databaseConnected: boolean;
}

export interface ReadinessData {
  service: string;
  ready: boolean;
  environment: string;
  dataProvider: 'memory' | 'supabase';
  databaseConnected: boolean;
  authConfigured: boolean;
}

export interface PublicStore {
  id: string;
  slug: string;
  name: string;
  locality: string;
  city: string;
  verificationStatus: 'provisional' | 'verified';
  addressText: string;
  hoursText: string;
  phoneText: string;
  directionsNote: string;
  googleMapsUrl: string;
  coordinates: {
    lat: number;
    lng: number;
    provisional: boolean;
  };
  deliveryRadiusKm: number;
  availableServiceIds: string[];
  optometryNote: string;
}

export interface PublicProductVariant {
  id: string;
  name: string;
  hex: string;
  colorFamily: string;
  image: string;
}

/**
 * Approved public eyewear catalog item.
 * Intentionally omits frame pricing per SPEXSY's offline-first studio model.
 */
export interface PublicProduct {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  category: string;
  collections: string[];
  shape: string;
  material: string;
  weightGrams: number;
  dimensions: {
    lensMm: number;
    bridgeMm: number;
    templeMm: number;
  };
  fitSize: string;
  faceShapes: string[];
  styleTags: string[];
  usageTags: string[];
  lensCompatibility: string[];
  description: string;
  careNote: string;
  featured: boolean;
  variants: PublicProductVariant[];
}

export interface PublicCollection {
  slug: string;
  title: string;
  kicker: string;
  description: string;
  image: string;
}

export interface PublicAppointmentService {
  id: string;
  name: string;
  durationMins: number;
  summary: string;
  inStoreOnly: boolean;
}

export interface AvailabilitySlotItem {
  timeSlot: string;
  available: boolean;
  capacity: number;
  remainingCapacity: number;
}

export interface StoreAvailabilityResult {
  storeId: string;
  storeSlug: string;
  serviceId: string | null;
  dateIst: string;
  timezone: 'Asia/Kolkata';
  isDevelopmentFixture: boolean;
  note: string;
  slots: AvailabilitySlotItem[];
}

export interface CreateEnquiryInput {
  name: string;
  mobileNumber: string;
  email?: string;
  category: string;
  message: string;
  preferredStoreSlug?: string;
  consentGiven: boolean;
}

export interface EnquirySubmissionResult {
  referenceCode: string;
  status: 'received_dev_memory';
  isTemporaryMemoryRecord: boolean;
  message: string;
  createdAt: string;
}
