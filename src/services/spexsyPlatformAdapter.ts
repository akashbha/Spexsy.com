import {
  PrescriptionSubmission,
  RepairStage,
  TrackedRepair,
  VisitFeedback,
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
      isDemoRecord: true,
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
    return `${origin}/book?ref=${encodeURIComponent(code)}`;
  },
};
