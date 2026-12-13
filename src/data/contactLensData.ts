import { ContactLensCategory } from '../types/platform';

import clHeroImg from '../assets/images/contact_lens_hero_1797138077478.jpg';
import clDailyImg from '../assets/images/contact_lens_daily_pack_1797138078681.jpg';
import clColourImg from '../assets/images/contact_lens_colour_macro_1797138078152.jpg';
import clSolutionImg from '../assets/images/contact_lens_solution_kit_1797138078704.jpg';

export const CONTACT_LENS_MEDIA = {
  hero: clHeroImg,
  dailyPack: clDailyImg,
  colourMacro: clColourImg,
  solutionKit: clSolutionImg,
};

export const CONTACT_LENS_CATEGORIES: ContactLensCategory[] = [
  {
    id: 'cl-daily',
    slug: 'daily-disposable',
    name: 'Daily Disposable',
    shortTag: 'FRESH PAIR EVERY DAY',
    replacementSchedule: 'Single-day wear · Discard after removal',
    summary:
      'Ultra-thin single-use soft lenses designed for effortless hygiene with no overnight storage or cleaning bottles needed.',
    idealFor: 'Travel, occasional sports, events, or sensitive eyes preferring fresh lenses daily.',
    careGuidance: [
      'Wash and dry hands thoroughly with lint-free towel before handling.',
      'Open a fresh sterile blister pack each wear day and discard after removal.',
      'Never rinse or reuse single-day lenses overnight.',
    ],
    options: [
      'Hydro-Comfort Daily Clear (30-Lens Pack — Studio Verified)',
      'Breathable Silicone-Hydrogel Daily (30-Lens Pack — Studio Verified)',
      'Daily Clear Trial Pack (Subject to in-store consultation)',
    ],
    image: clDailyImg,
    enabled: true,
  },
  {
    id: 'cl-biweekly',
    slug: 'bi-weekly',
    name: 'Bi-Weekly Replacement',
    shortTag: '14-DAY CYCLE',
    replacementSchedule: 'Replace every 14 days · Daily disinfecting soak',
    summary:
      'Balanced moisture-retention lenses engineered for regular weekday wearers who prefer a fresh two-week replacement rhythm.',
    idealFor: 'Consistent office and campus wearers balancing comfort and routine care.',
    careGuidance: [
      'Clean and store in fresh multipurpose disinfecting solution every evening.',
      'Replace lenses on Day 14 from opening regardless of total days worn.',
      'Keep a clean lens case and refresh it regularly.',
    ],
    options: [
      'Moisture-Lock Bi-Weekly Clear (6-Lens Box — Studio Verified)',
      'High-Oxygen Silicone Bi-Weekly (6-Lens Box — Studio Verified)',
    ],
    image: clHeroImg,
    enabled: true,
  },
  {
    id: 'cl-monthly',
    slug: 'monthly',
    name: 'Monthly Disposable',
    shortTag: '30-DAY EVERYDAY WEAR',
    replacementSchedule: 'Replace every 30 days · Daily cleaning ritual',
    summary:
      'Durable, breathable soft contact lenses crafted for full-time everyday wearers seeking reliable comfort from morning to night.',
    idealFor: 'Daily full-time lens wearers comfortable with a nightly cleaning routine.',
    careGuidance: [
      'Rub and rinse each lens gently with approved lens solution before soaking overnight.',
      'Never top off old solution—always empty, rinse with solution, and refill the case.',
      'Never use tap water or saliva on contact lenses or storage cases.',
    ],
    options: [
      'All-Day Silicone-Hydrogel Monthly (3-Lens / 6-Lens Box)',
      'Balanced Comfort Hydrogel Monthly (6-Lens Box)',
    ],
    image: clHeroImg,
    enabled: true,
  },
  {
    id: 'cl-coloured',
    slug: 'coloured',
    name: 'Coloured Contact Lenses',
    shortTag: 'NATURAL & EXPRESSIVE TINTS',
    replacementSchedule: 'Daily or Monthly options · Powered or Plano',
    summary:
      'Subtle hazel, mist-grey, warm honey, and sapphire-accented tints designed to enhance natural iris depth with breathable optical comfort.',
    idealFor: 'Fashion styling, celebrations, and everyday expressive wear with or without power.',
    careGuidance: [
      'Even zero-power (plano) coloured lenses require proper fit verification by an optometrist.',
      'Never share coloured contact lenses with anyone else.',
      'Insert lenses before applying eye makeup and remove them before removing makeup.',
    ],
    options: [
      'Natural Hazel Enhancement (Daily / Monthly — Studio Verified)',
      'Mist Grey & Cool Slate (Monthly — Studio Verified)',
      'Warm Honey & Deep Sapphire (Monthly — Studio Verified)',
    ],
    image: clColourImg,
    enabled: true,
  },
  {
    id: 'cl-spherical',
    slug: 'spherical',
    name: 'Spherical Lenses',
    shortTag: 'MYOPIA & HYPEROPIA',
    replacementSchedule: 'Daily, Bi-Weekly, or Monthly',
    summary:
      'Precision single-power optical geometry for straightforward nearsightedness or farsightedness with smooth edge profiles.',
    idealFor: 'Standard spherical prescriptions verified during a recent eye checkup.',
    careGuidance: [
      'Note that contact lens power can differ slightly from spectacle lens power—always verify before ordering.',
      'Follow your optometrist’s recommended daily wear-time limit.',
    ],
    options: [
      'Spherical Daily Disposable (Studio Verified)',
      'Spherical Monthly Silicone-Hydrogel (Studio Verified)',
    ],
    image: clDailyImg,
    enabled: true,
  },
  {
    id: 'cl-toric',
    slug: 'toric',
    name: 'Toric Lenses (Astigmatism)',
    shortTag: 'STABILISED AXIS FIT',
    replacementSchedule: 'Daily or Monthly · Axis-stabilised design',
    summary:
      'Stabilisation-zone contact lenses engineered to stay aligned on the eye so astigmatism prescriptions stay crisp when blinking or moving.',
    idealFor: 'Cylindrical & axis prescriptions requiring rotational stability.',
    careGuidance: [
      'Toric prescriptions include Sphere, Cylinder, and Axis values—upload your latest prescription for studio verification.',
      'Allow a brief settling period when trying a new toric fit during an in-store consultation.',
    ],
    options: [
      'Toric Daily Disposable (Astigmatism — Studio Verified)',
      'Toric Monthly Silicone-Hydrogel (Astigmatism — Studio Verified)',
    ],
    image: clHeroImg,
    enabled: true,
  },
  {
    id: 'cl-multifocal',
    slug: 'multifocal',
    name: 'Multifocal Contact Lenses',
    shortTag: 'DISTANCE + NEAR CLARITY',
    replacementSchedule: 'Daily or Monthly · Concentric optical zones',
    summary:
      'Smooth optical transitions crafted for wearers who need clear near reading, mid-range screens, and distance focus without switching pairs.',
    idealFor: 'Presbyopia wearers seeking glasses-free flexibility across daily distances.',
    careGuidance: [
      'Multifocal contact lenses benefit greatly from an in-store fitting trial with our optometrist.',
      'Keep regular checkups to refine near-add comfort as visual needs evolve.',
    ],
    options: [
      'Multifocal Daily Disposable (Studio Verified)',
      'Multifocal Monthly Silicone-Hydrogel (Studio Verified)',
    ],
    image: clDailyImg,
    enabled: true,
  },
  {
    id: 'cl-solutions',
    slug: 'solutions-accessories',
    name: 'Lens Solutions & Accessories',
    shortTag: 'HYGIENE ESSENTIALS',
    replacementSchedule: 'Replace case every 1–3 months · Check bottle expiry',
    summary:
      'Multipurpose disinfecting care solutions, sterile travel kits, ergonomic lens cases, and silicone-tip handling accessories.',
    idealFor: 'All reusable bi-weekly and monthly contact lens wearers.',
    careGuidance: [
      'Use only the solution type recommended for your specific contact lens material.',
      'Keep the bottle nozzle tip away from fingers or surfaces to avoid contamination.',
      'Air-dry lens cases face-down on a clean tissue after emptying morning solution.',
    ],
    options: [
      'Multipurpose Disinfecting Solution (120 ml / 360 ml)',
      'Travel-Size Care Solution + Mirror Case Kit',
      'Antimicrobial Dual Lens Storage Case Pack',
    ],
    image: clSolutionImg,
    enabled: true,
  },
];

/**
 * Sample Bengaluru landmarks around Kengeri & Mallathalli for interactive
 * 3 km delivery radius testing in preview mode.
 * Clearly labelled as provisional reference points around SPEXSY studios.
 */
export interface BengaluruLocalityPreset {
  id: string;
  label: string;
  area: string;
  pincode: string;
  lat: number;
  lng: number;
  xPct: number;
  yPct: number;
}

export const BENGALURU_LOCALITY_PRESETS: BengaluruLocalityPreset[] = [
  {
    id: 'loc-kengeri-satellite',
    label: 'Kengeri Satellite Town',
    area: 'Kengeri, Bengaluru',
    pincode: '560060',
    lat: 12.9154,
    lng: 77.4846,
    xPct: 26,
    yPct: 62,
  },
  {
    id: 'loc-rr-nagar-arch',
    label: 'Rajarajeshwari Nagar (South)',
    area: 'RR Nagar, Bengaluru',
    pincode: '560098',
    lat: 12.9195,
    lng: 77.5082,
    xPct: 44,
    yPct: 60,
  },
  {
    id: 'loc-mallathalli-lake',
    label: 'Mallathalli / Nagarbhavi 2nd Stage',
    area: 'Mallathalli, Bengaluru',
    pincode: '560056',
    lat: 12.9565,
    lng: 77.5104,
    xPct: 56,
    yPct: 40,
  },
  {
    id: 'loc-ullal-upnagar',
    label: 'Ullal Upanagara',
    area: 'Ullal, Bengaluru',
    pincode: '560110',
    lat: 12.9502,
    lng: 77.4868,
    xPct: 35,
    yPct: 43,
  },
  {
    id: 'loc-vijayanagar',
    label: 'Vijayanagar Metro',
    area: 'Vijayanagar, Bengaluru',
    pincode: '560040',
    lat: 12.9708,
    lng: 77.5371,
    xPct: 74,
    yPct: 30,
  },
  {
    id: 'loc-indiranagar',
    label: 'Indiranagar 100 Feet Road',
    area: 'Indiranagar, Bengaluru',
    pincode: '560038',
    lat: 12.9784,
    lng: 77.6408,
    xPct: 88,
    yPct: 22,
  },
];
