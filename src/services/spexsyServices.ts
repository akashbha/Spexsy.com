import {
  AppointmentRequest,
  CustomerEnquiry,
  LocalPreferences,
  RepairRequest,
  SlotAvailabilityRecord,
} from '../types/spexsy';
import { getUpcomingDates } from '../data/storesData';

const PREFS_KEY = 'spexsy_non_sensitive_prefs_v2';

export const DEFAULT_PREFS: LocalPreferences = {
  wishlistIds: [],
  compareIds: [],
  recentlyViewedIds: [],
  recentSearches: [],
};

/**
 * Privacy-first local preference storage.
 * STRICTLY stores non-sensitive UI preferences, wishlist product IDs,
 * compare IDs, recently viewed IDs, and recent search queries.
 * NEVER stores prescriptions, credentials, or personal contact data.
 */
export const preferencesService = {
  load(): LocalPreferences {
    try {
      if(typeof window==="undefined")return DEFAULT_PREFS;
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return DEFAULT_PREFS;
      const parsed = JSON.parse(raw) as Partial<LocalPreferences>;
      return {
        wishlistIds: Array.isArray(parsed.wishlistIds) ? parsed.wishlistIds : DEFAULT_PREFS.wishlistIds,
        compareIds: Array.isArray(parsed.compareIds) ? parsed.compareIds : [],
        recentlyViewedIds: Array.isArray(parsed.recentlyViewedIds) ? parsed.recentlyViewedIds : [],
        recentSearches: Array.isArray(parsed.recentSearches)
          ? parsed.recentSearches
          : DEFAULT_PREFS.recentSearches,
      };
    } catch {
      return DEFAULT_PREFS;
    }
  },

  save(prefs: LocalPreferences): void {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota restrictions
    }
  },
};

export function createInitialSlotAvailability(): SlotAvailabilityRecord {
  const dates = getUpcomingDates(10);
  const map: SlotAvailabilityRecord = {};
  if (dates[0]) {
    map[`spexsy-kengeri__${dates[0].iso}__11:30 AM`] = 'booked';
    map[`spexsy-kengeri__${dates[0].iso}__04:30 PM`] = 'disabled';
    map[`spexsy-mallathalli__${dates[0].iso}__12:30 PM`] = 'booked';
  }
  if (dates[1]) {
    map[`spexsy-mallathalli__${dates[1].iso}__05:30 PM`] = 'disabled';
  }
  return map;
}

export function createInitialDemoAppointments(): AppointmentRequest[] {
  const dates = getUpcomingDates(5);
  return [
    {
      id: 'demo-apt-1',
      referenceCode: 'DEMO-SPX-1042',
      isDemoRequest: true,
      serviceId: 'eye-checkup',
      serviceName: 'Eye Checkup',
      storeId: 'spexsy-kengeri',
      storeName: 'SPEXSY Studio — Kengeri',
      dateIso: dates[1]?.iso ?? '2026-12-15',
      dateLabel: dates[1]?.label ?? 'Tue, 15 Dec',
      timeSlot: '11:30 AM',
      customerName: 'Aarav Demo Guest',
      mobileNumber: '98XXX-XXXXX (Demo)',
      email: 'guest@example.com',
      notes: 'Sample preview appointment for staff and account demo.',
      trialFrameIds: ['spx-prism-01', 'spx-aero-titanium'],
      status: 'Pending',
      createdAt: 'Demo Seed',
    },
    {
      id: 'demo-apt-2',
      referenceCode: 'DEMO-SPX-1038',
      isDemoRequest: true,
      serviceId: 'frame-trial',
      serviceName: 'In-Store Frame Trial',
      storeId: 'spexsy-mallathalli',
      storeName: 'SPEXSY Studio — Mallathalli',
      dateIso: dates[2]?.iso ?? '2026-12-16',
      dateLabel: dates[2]?.label ?? 'Wed, 16 Dec',
      timeSlot: '03:30 PM',
      customerName: 'Meera Demo Guest',
      mobileNumber: '97XXX-XXXXX (Demo)',
      notes: 'Interested in trying Solaris 04 and Kinetix Coral Cat.',
      trialFrameIds: ['spx-solaris-04', 'spx-kinetix-cat'],
      status: 'Confirmed',
      createdAt: 'Demo Seed',
    },
  ];
}

export function createInitialDemoRepairs(): RepairRequest[] {
  return [
    {
      id: 'rep-1',
      referenceCode: 'DEMO-REP-208',
      customerName: 'Aarav Demo Guest',
      mobileNumber: '98XXX-XXXXX (Demo)',
      storeId: 'spexsy-kengeri',
      storeName: 'SPEXSY Studio — Kengeri',
      frameModel: 'Aero 02 Titanium',
      issueDescription: 'Left nose pad alignment check and screw tightening.',
      status: 'In Review',
      createdAt: 'Demo Seed',
    },
  ];
}

export function createInitialDemoEnquiries(): CustomerEnquiry[] {
  return [
    {
      id: 'enq-1',
      customerName: 'Rohan Demo Visitor',
      contact: 'rohan@example.com',
      topic: 'Kids Eyewear Sizing',
      message: 'Would like to check availability of Spark Junior Flex in Kengeri.',
      status: 'Open',
      createdAt: 'Demo Seed',
    },
  ];
}
