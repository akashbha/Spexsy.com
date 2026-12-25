import { ServiceId } from '../types/spexsy';

const JOURNEY_KEY = 'spexsy_journey_progress_v1';
const STALE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const DISMISS_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface BookingProgressState {
  step: number; // 1..4 (never 0, cleared at 5/submitted)
  serviceId: ServiceId;
  storeId: string;
  dateIso: string;
  timeSlot: string;
  trialFrameIds: string[];
  preferredShape: string;
  updatedAt: number;
  dismissedAt?: number;
}

export interface FrameQuizProgressState {
  step: number; // 1..4
  answers: {
    faceShape: 'Round' | 'Oval' | 'Square' | 'Heart';
    style: 'Minimal' | 'Bold Editorial' | 'Classic Studio' | 'Playful Colour';
    color: 'Cobalt' | 'Amber' | 'Coral' | 'Mint' | 'Gold';
    usage: 'Daily Optical' | 'Screen & Study' | 'Outdoor Sun' | 'Kids & Active';
    weightFeel: 'featherlight' | 'balanced' | 'sculptural' | 'any';
  };
  updatedAt: number;
  dismissedAt?: number;
}

export interface VisionQuizProgressState {
  stepIdx: number;
  answers: Record<string, string>;
  updatedAt: number;
  dismissedAt?: number;
}

export interface JourneyProgressStore {
  booking?: BookingProgressState;
  frameQuiz?: FrameQuizProgressState;
  visionQuiz?: VisionQuizProgressState;
  dismissals: {
    savedFrames?: number;
    compare?: number;
    profile?: number;
  };
}

const EMPTY_STORE: JourneyProgressStore = { dismissals: {} };

const isFresh = (ts?: number, maxAge = STALE_MS) =>
  typeof ts === 'number' && Date.now() - ts < maxAge;

const isDismissed = (ts?: number) =>
  typeof ts === 'number' && Date.now() - ts < DISMISS_MS;

function notifyChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('spexsy:journey-updated'));
  }
}

/**
 * Privacy-first Zeigarnik task progress store.
 * STRICTLY stores non-sensitive step indices, frame/style preferences, and timestamps.
 * NEVER stores names, mobile numbers, emails, notes, addresses, or medical/Rx data.
 */
export const journeyService = {
  load(): JourneyProgressStore {
    if (typeof window === 'undefined') return EMPTY_STORE;
    try {
      const raw = localStorage.getItem(JOURNEY_KEY);
      if (!raw) return EMPTY_STORE;
      const parsed = JSON.parse(raw) as Partial<JourneyProgressStore>;
      const next: JourneyProgressStore = {
        dismissals: parsed.dismissals && typeof parsed.dismissals === 'object' ? parsed.dismissals : {},
      };

      if (parsed.booking && isFresh(parsed.booking.updatedAt) && parsed.booking.step >= 1 && parsed.booking.step <= 4) {
        next.booking = {
          step: parsed.booking.step,
          serviceId: parsed.booking.serviceId,
          storeId: parsed.booking.storeId,
          dateIso: parsed.booking.dateIso,
          timeSlot: parsed.booking.timeSlot,
          trialFrameIds: Array.isArray(parsed.booking.trialFrameIds) ? parsed.booking.trialFrameIds : [],
          preferredShape: typeof parsed.booking.preferredShape === 'string' ? parsed.booking.preferredShape : '',
          updatedAt: parsed.booking.updatedAt,
          dismissedAt: parsed.booking.dismissedAt,
        };
      }

      if (
        parsed.frameQuiz &&
        isFresh(parsed.frameQuiz.updatedAt) &&
        parsed.frameQuiz.step >= 1 &&
        parsed.frameQuiz.step < 5 &&
        parsed.frameQuiz.answers
      ) {
        next.frameQuiz = parsed.frameQuiz;
      }

      if (
        parsed.visionQuiz &&
        isFresh(parsed.visionQuiz.updatedAt) &&
        parsed.visionQuiz.answers &&
        Object.keys(parsed.visionQuiz.answers).length > 0
      ) {
        next.visionQuiz = parsed.visionQuiz;
      }

      return next;
    } catch {
      return EMPTY_STORE;
    }
  },

  save(store: JourneyProgressStore): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(JOURNEY_KEY, JSON.stringify(store));
      notifyChange();
    } catch {
      // Ignore storage quota errors
    }
  },

  saveBooking(booking: Omit<BookingProgressState, 'updatedAt'>): void {
    const store = this.load();
    if (booking.step < 1 || booking.step > 4) {
      delete store.booking;
    } else {
      store.booking = { ...booking, updatedAt: Date.now() };
    }
    this.save(store);
  },

  clearBooking(): void {
    const store = this.load();
    delete store.booking;
    this.save(store);
  },

  dismissBooking(): void {
    const store = this.load();
    if (store.booking) {
      store.booking.dismissedAt = Date.now();
      this.save(store);
    }
  },

  saveFrameQuiz(quiz: Omit<FrameQuizProgressState, 'updatedAt'>): void {
    const store = this.load();
    if (quiz.step < 1 || quiz.step >= 5) {
      delete store.frameQuiz;
    } else {
      store.frameQuiz = { ...quiz, updatedAt: Date.now() };
    }
    this.save(store);
  },

  clearFrameQuiz(): void {
    const store = this.load();
    delete store.frameQuiz;
    this.save(store);
  },

  dismissFrameQuiz(): void {
    const store = this.load();
    if (store.frameQuiz) {
      store.frameQuiz.dismissedAt = Date.now();
      this.save(store);
    }
  },

  saveVisionQuiz(quiz: Omit<VisionQuizProgressState, 'updatedAt'>): void {
    const store = this.load();
    if (!Object.keys(quiz.answers).length) {
      delete store.visionQuiz;
    } else {
      store.visionQuiz = { ...quiz, updatedAt: Date.now() };
    }
    this.save(store);
  },

  clearVisionQuiz(): void {
    const store = this.load();
    delete store.visionQuiz;
    this.save(store);
  },

  dismissVisionQuiz(): void {
    const store = this.load();
    if (store.visionQuiz) {
      store.visionQuiz.dismissedAt = Date.now();
      this.save(store);
    }
  },

  dismissArea(area: 'savedFrames' | 'compare' | 'profile'): void {
    const store = this.load();
    store.dismissals = { ...store.dismissals, [area]: Date.now() };
    this.save(store);
  },

  isBookingActive(store: JourneyProgressStore): boolean {
    return Boolean(store.booking && !isDismissed(store.booking.dismissedAt));
  },

  isFrameQuizActive(store: JourneyProgressStore): boolean {
    return Boolean(store.frameQuiz && !isDismissed(store.frameQuiz.dismissedAt));
  },

  isVisionQuizActive(store: JourneyProgressStore): boolean {
    return Boolean(store.visionQuiz && !isDismissed(store.visionQuiz.dismissedAt));
  },

  isAreaDismissed(store: JourneyProgressStore, area: 'savedFrames' | 'compare' | 'profile'): boolean {
    return isDismissed(store.dismissals?.[area]);
  },

  clearSessionOnLogout(): void {
    const store = this.load();
    // Preserve anonymous browsing/quiz if desired, or clear member/booking reminders cleanly
    delete store.booking;
    if (store.dismissals) {
      delete store.dismissals.profile;
    }
    this.save(store);
  },
};
