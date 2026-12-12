import { StudioBranch, StudioService } from '../types/spexsy';
import { ASSETS } from './catalogData';

/**
 * Configurable verified WhatsApp contact.
 * Leave `phoneNumber` as null until SPEXSY supplies an official verified business number.
 */
export const WHATSAPP_CONFIG: {
  phoneNumber: string | null;
  displayLabel: string;
} = {
  phoneNumber: null,
  displayLabel: 'Official WhatsApp contact pending configuration',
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
    summary: 'Compare clear, anti-reflective, polarised, tinted, and photochromic lens options with an optician.',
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
];

export const INITIAL_STUDIOS: StudioBranch[] = [
  {
    id: 'spexsy-kengeri',
    slug: 'bengaluru-kengeri',
    name: 'SPEXSY Studio — Kengeri',
    locality: 'Kengeri',
    city: 'Bengaluru',
    verificationStatus: 'provisional',
    addressText: 'Kengeri, Bengaluru — Exact verified street address pending confirmation',
    hoursText: 'Opening hours pending official branch confirmation',
    phoneText: 'Verified store phone number pending configuration',
    directionsNote: 'Provisional Bengaluru branch location (Kengeri). Verified map pin will be linked once official address is confirmed.',
    heroImage: ASSETS.boutiqueStudio,
    tourVideoUrl: '/assets/aistudio/fly_through_air_28be92c1_1080p_7380f3fb.mp4',
    tourVideoLabel: 'Kengeri Studio Fly-Through',
    galleryImages: [ASSETS.boutiqueStudio, ASSETS.macroAcetate, ASSETS.cobaltGeo],
    availableServiceIds: [
      'eye-checkup',
      'eyewear-consultation',
      'frame-trial',
      'lens-consultation',
      'fitting-adjustment',
      'eyewear-repair',
    ],
    optometryNote:
      'Provisional studio listing prepared for SPEXSY Kengeri. Online requests submitted here operate in preview mode until live branch scheduling is connected.',
  },
  {
    id: 'spexsy-mallathalli',
    slug: 'bengaluru-mallathalli',
    name: 'SPEXSY Studio — Mallathalli',
    locality: 'Mallathalli',
    city: 'Bengaluru',
    verificationStatus: 'provisional',
    addressText: 'Mallathalli, Bengaluru — Exact verified street address pending confirmation',
    hoursText: 'Opening hours pending official branch confirmation',
    phoneText: 'Verified store phone number pending configuration',
    directionsNote: 'Provisional Bengaluru branch location (Mallathalli). Verified map pin will be linked once official address is confirmed.',
    heroImage: ASSETS.boutiqueStudio,
    tourVideoUrl: '/assets/aistudio/fly_through_air_dc1d0b26_1080p_f291e075.mp4',
    tourVideoLabel: 'Mallathalli Studio Fly-Through',
    galleryImages: [ASSETS.boutiqueStudio, ASSETS.amberSun, ASSETS.goldTitanium],
    availableServiceIds: [
      'eye-checkup',
      'eyewear-consultation',
      'frame-trial',
      'lens-consultation',
      'fitting-adjustment',
      'eyewear-repair',
    ],
    optometryNote:
      'Provisional studio listing prepared for SPEXSY Mallathalli. Online requests submitted here operate in preview mode until live branch scheduling is connected.',
  },
];

export const DEFAULT_TIME_SLOTS = [
  '10:30 AM',
  '11:30 AM',
  '12:30 PM',
  '02:30 PM',
  '03:30 PM',
  '04:30 PM',
  '05:30 PM',
  '06:30 PM',
];

export function getUpcomingDates(count = 10): {
  iso: string;
  weekday: string;
  dayNum: string;
  month: string;
  label: string;
}[] {
  const list: {
    iso: string;
    weekday: string;
    dayNum: string;
    month: string;
    label: string;
  }[] = [];
  const today = new Date();
  for (let i = 1; i <= count; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const iso = d.toISOString().split('T')[0];
    const weekday = d.toLocaleDateString('en-IN', { weekday: 'short' });
    const dayNum = String(d.getDate());
    const month = d.toLocaleDateString('en-IN', { month: 'short' });
    list.push({
      iso,
      weekday,
      dayNum,
      month,
      label: `${weekday}, ${dayNum} ${month}`,
    });
  }
  return list;
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}
