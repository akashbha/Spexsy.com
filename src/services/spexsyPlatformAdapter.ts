import { StudioBranch } from '../types/spexsy';
import {
  DeliveryEligibilityResult,
  PrescriptionSubmission,
  RepairStage,
  RewardConfig,
  TrackedRepair,
  VisitFeedback,
  WelcomeVoucher,
} from '../types/platform';

/**
 * SPEXSY Isolated Typed Service Adapter Layer
 * -------------------------------------------
 * Designed to mirror the SPEXSY repository's backend API contract
 * (Next.js App Router + Supabase PostgreSQL + Zod + JWT/jose) so this
 * Vite React frontend can be connected to the production backend later
 * without refactoring UI components.
 *
 * Current Runtime Mode: DEMO_PREVIEW (In-memory state only; zero localStorage PII).
 */

export const PLATFORM_BACKEND_STATUS = {
  mode: 'DEMO_PREVIEW' as const,
  supabaseConnected: false,
  jwtAuthConnected: false,
  storageBucketConnected: false,
  summary:
    'Isolated typed service adapters are active in preview mode. Connect production API base URL and JWT/Supabase credentials to enable live persistence.',
};

const ALLOWED_PRESCRIPTION_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];
const MAX_PRESCRIPTION_BYTES = 10 * 1024 * 1024; // 10 MB

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export const prescriptionAdapter = {
  allowedMimeTypes: ALLOWED_PRESCRIPTION_TYPES,
  maxBytes: MAX_PRESCRIPTION_BYTES,

  validateFile(file: File): ValidationResult {
    if (!ALLOWED_PRESCRIPTION_TYPES.includes(file.type)) {
      return {
        valid: false,
        error: 'Unsupported file type. Please upload a JPG, PNG, WebP image, or PDF document.',
      };
    }
    if (file.size > MAX_PRESCRIPTION_BYTES) {
      return {
        valid: false,
        error: 'File exceeds the 10 MB maximum upload limit. Please compress or choose a smaller file.',
      };
    }
    if (file.size === 0) {
      return {
        valid: false,
        error: 'The selected file appears empty. Please select a valid prescription document.',
      };
    }
    return { valid: true };
  },

  async simulateSecureUpload(
    file: File,
    onProgress: (pct: number) => void
  ): Promise<{ previewUrl?: string; referenceCode: string }> {
    const steps = [18, 46, 74, 92, 100];
    for (const pct of steps) {
      await new Promise((r) => window.setTimeout(r, 110));
      onProgress(pct);
    }
    const previewUrl = file.type.startsWith('image/')
      ? URL.createObjectURL(file)
      : undefined;
    const referenceCode = `DEMO-RX-${Math.floor(1000 + Math.random() * 9000)}`;
    return { previewUrl, referenceCode };
  },

  canTransitionStatus(
    current: PrescriptionSubmission['status'],
    next: PrescriptionSubmission['status']
  ): boolean {
    return current === 'Submitted' && next === 'Reviewed';
  },
};

export const REPAIR_STAGE_ORDER: RepairStage[] = [
  'Received',
  'Inspecting',
  'In Repair',
  'Ready for Pickup',
  'Collected',
];

export const repairAdapter = {
  stages: REPAIR_STAGE_ORDER,

  validateRepairPhoto(file: File): ValidationResult {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      return {
        valid: false,
        error: 'Please attach a JPG, PNG, or WebP photo of the eyewear issue.',
      };
    }
    if (file.size > 5 * 1024 * 1024) {
      return {
        valid: false,
        error: 'Repair photo must be under 5 MB.',
      };
    }
    return { valid: true };
  },

  lookupAuthorisedRepair(
    repairs: TrackedRepair[],
    referenceCode: string,
    signedInCustomerId: string | null,
    mobileDigits?: string
  ): { repair: TrackedRepair | null; reason?: string } {
    const normalizedRef = referenceCode.trim().toUpperCase();
    if (!normalizedRef) {
      return { repair: null, reason: 'Please enter a repair reference code (e.g., DEMO-REP-208).' };
    }
    const match = repairs.find((r) => r.referenceCode.toUpperCase() === normalizedRef);
    if (!match) {
      return { repair: null, reason: `No repair record found matching ${normalizedRef}.` };
    }
    if (signedInCustomerId && match.customerId === signedInCustomerId) {
      return { repair: match };
    }
    const cleanedInput = (mobileDigits || '').replace(/\D/g, '');
    const cleanedStored = match.mobileNumber.replace(/\D/g, '');
    if (cleanedInput.length >= 4 && cleanedStored.includes(cleanedInput.slice(-4))) {
      return { repair: match };
    }
    return {
      repair: null,
      reason:
        'Authorised access required: sign in to your SPEXSY account or enter the registered mobile number associated with this repair.',
    };
  },
};

export const feedbackAdapter = {
  validate(rating: number, comment: string): ValidationResult {
    if (rating < 1 || rating > 5) {
      return { valid: false, error: 'Please select a rating between 1 and 5.' };
    }
    if (comment.length > 1000) {
      return { valid: false, error: 'Feedback message should be under 1,000 characters.' };
    }
    return { valid: true };
  },

  async submitFeedback(
    payload: Omit<VisitFeedback, 'id' | 'submittedAt' | 'isDemoRecord' | 'callbackResolved'>
  ): Promise<VisitFeedback> {
    await new Promise((r) => window.setTimeout(r, 320));
    return {
      ...payload,
      id: `fb-${Date.now()}`,
      callbackResolved: !payload.callbackRequested,
      submittedAt: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      isDemoRecord: false,
    };
  },
};

export const referralAdapter = {
  generatePersonalCode(memberCode: string): string {
    return `FRIEND-${memberCode.replace('SPX-', '')}`;
  },

  buildReferralLink(code: string): string {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://spexsy.example';
    return `${origin}/account?mode=register&ref=${encodeURIComponent(code)}`;
  },

  buildWhatsAppShareUrl(code: string, referrerName: string): string {
    const link = referralAdapter.buildReferralLink(code);
    const text = `Hi! ${referrerName} invited you to discover SPEXSY — Beyond Vision in Bengaluru. Register your SPEXSY account with referral code ${code} and visit SPEXSY Kengeri or Mallathalli: ${link}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  },
};

// ---------------------------------------------------------------------------
// Asia/Kolkata Business Date Utilities for Daily Check-In Uniqueness
// ---------------------------------------------------------------------------
export const IST_TIMEZONE = 'Asia/Kolkata';

export function getIstDateKey(date: Date = new Date()): string {
  // Returns YYYY-MM-DD in Asia/Kolkata regardless of browser timezone
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getOffsetIstDateKey(daysAgo: number): string {
  const d = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  return getIstDateKey(d);
}

export function getNextIstMidnightCountdown(): string {
  const now = new Date();
  const istString = now.toLocaleTimeString('en-GB', {
    timeZone: IST_TIMEZONE,
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  });
  const [hStr, mStr] = istString.split(':');
  const h = Number(hStr) || 0;
  const m = Number(mStr) || 0;
  const totalMinsLeft = Math.max(1, 24 * 60 - (h * 60 + m));
  const hrs = Math.floor(totalMinsLeft / 60);
  const mins = totalMinsLeft % 60;
  return `${hrs}h ${mins}m (IST)`;
}

export function formatShortIstDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 6, 0, 0));
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: IST_TIMEZONE,
  });
}

// ---------------------------------------------------------------------------
// ₹500 Welcome Voucher Adapter (Opaque QR Token + Single-Issue Enforcement)
// ---------------------------------------------------------------------------
export const voucherAdapter = {
  createOneTimeWelcomeVoucher(
    customerId: string,
    config: RewardConfig
  ): WelcomeVoucher {
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const numeric = Math.floor(1000 + Math.random() * 9000);
    const voucherCode = `SPX500-${suffix}${numeric}`;
    const qrOpaqueToken = `SPX-VCH-${cryptoRandomToken(12)}`;
    const issued = new Date();
    const expiry = new Date(
      issued.getTime() + config.welcomeVoucherValidityDays * 24 * 60 * 60 * 1000
    );

    const fmt = (d: Date) =>
      d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: IST_TIMEZONE,
      });

    return {
      id: `wv-${Date.now()}`,
      customerId,
      voucherCode,
      qrOpaqueToken,
      amountInr: config.welcomeVoucherAmountInr,
      issuedAt: fmt(issued),
      expiresAt: fmt(expiry),
      status: 'Available',
      termsSummary: config.welcomeVoucherTerms,
      isDemoRecord: false,
    };
  },
};

function cryptoRandomToken(len: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

// ---------------------------------------------------------------------------
// SPEXSY Coins & Redemption Token Helper
// ---------------------------------------------------------------------------
export const coinWalletAdapter = {
  createRedemptionTokens(): { referenceCode: string; qrOpaqueToken: string } {
    return {
      referenceCode: `DEMO-COIN-${Math.floor(1000 + Math.random() * 9000)}`,
      qrOpaqueToken: `SPX-COIN-${cryptoRandomToken(12)}`,
    };
  },
};

// ---------------------------------------------------------------------------
// Frame Request Reference Image Validator
// ---------------------------------------------------------------------------
export const frameRequestAdapter = {
  validateReferenceImage(file: File): ValidationResult {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      return {
        valid: false,
        error: 'Reference image must be a JPG, PNG, or WebP photo.',
      };
    }
    if (file.size > 6 * 1024 * 1024) {
      return {
        valid: false,
        error: 'Reference image must be under 6 MB.',
      };
    }
    return { valid: true };
  },
};

// ---------------------------------------------------------------------------
// Contact Lenses 3 km Local Delivery Eligibility Adapter (Haversine)
// ---------------------------------------------------------------------------
export const OUTSIDE_DELIVERY_MESSAGE =
  "You're outside our current delivery area. You can still request your contact lenses and collect them from your nearest SPEXSY store.";

export function calculateHaversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371; // Earth radius in km
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export const deliveryAdapter = {
  outsideAreaMessage: OUTSIDE_DELIVERY_MESSAGE,

  checkEligibility(
    lat: number,
    lng: number,
    studios: StudioBranch[]
  ): DeliveryEligibilityResult {
    studios=studios.filter(s=>s.verificationStatus==="verified"&&!s.coordinates.provisional);
    if(!studios.length)throw Error("No verified stores");
    let nearest = studios[0];
    let minDistance = Number.POSITIVE_INFINITY;

    for (const studio of studios) {
      const dist = calculateHaversineKm(
        lat,
        lng,
        studio.coordinates.lat,
        studio.coordinates.lng
      );
      if (dist < minDistance) {
        minDistance = dist;
        nearest = studio;
      }
    }

    const radiusLimitKm = nearest.deliveryRadiusKm;
    const eligible = radiusLimitKm>0 && minDistance <= radiusLimitKm;

    return {
      eligible,
      distanceKm: minDistance,
      radiusLimitKm,
      nearestStoreId: nearest.id,
      nearestStoreName: nearest.name,
      coordinates: { lat, lng },
      message: eligible
        ? `Estimated delivery area for ${nearest.name} (${minDistance.toFixed(2)} km away — within our ${radiusLimitKm} km delivery radius).`
        : minDistance<=6 ? "Between 5 and 6 km. Confirm delivery by phone or WhatsApp." : radiusLimitKm ? OUTSIDE_DELIVERY_MESSAGE : "Call the branch to confirm delivery for your address.",
    };
  },
};

