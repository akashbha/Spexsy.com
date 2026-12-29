import type {
  ContactLensProduct,
  ContactLensType,
  ReplacementSchedule,
} from '../../shared/contracts/contactLenses';

export type ImageSourceOrigin =
  | 'owner-original'
  | 'spexsy-studio-library'
  | 'ai-studio-temporary'
  | 'neutral-fallback';

export interface TemporaryImageRecord {
  id: string;
  section:
    | 'hero'
    | 'contact-lenses'
    | 'accessories'
    | 'eyeglasses'
    | 'sunglasses'
    | 'services'
    | 'lifestyle';
  temporaryUrl: string;
  alt: string;
  objectFit: 'contain' | 'cover';
  sourceType: ImageSourceOrigin;
  licence: string;
  awaitingOwnerOriginal: boolean;
}

/**
 * Backend seed image paths that are geometric placeholder SVGs.
 * Any valid owner-uploaded URL (e.g. /api/v1/contact-lenses/uploads/* or Supabase Storage URL)
 * is NOT in this set and always takes Priority 1 over temporary images.
 */
const PLACEHOLDER_SVG_PATHS = new Set<string>([
  '/images/contact-lens-placeholder.svg',
  '/images/contact-lenses/neutral-placeholder.svg',
  '/images/contact-lenses/daily-clear.svg',
  '/images/contact-lenses/monthly-clear.svg',
  '/images/contact-lenses/two-week-clear.svg',
  '/images/contact-lenses/colour-brown.svg',
  '/images/contact-lenses/colour-blue.svg',
  '/images/contact-lenses/colour-grey.svg',
  '/images/contact-lenses/toric.svg',
  '/images/contact-lenses/multifocal.svg',
  '/images/contact-lenses/solution-120.svg',
  '/images/contact-lenses/solution-360.svg',
  '/images/contact-lenses/storage-case.svg',
]);

export const TEMP_CONTACT_LENS_MEDIA = {
  hero: '/images/temporary/contact-lenses/neutral-lens-fallback.webp',
  dailyPack: '/images/temporary/contact-lenses/daily-clear-30-pack.webp',
  twoWeekPack: '/images/temporary/contact-lenses/two-week-clear-6-pack.webp',
  monthlyPack: '/images/temporary/contact-lenses/monthly-clear-pack.webp',
  colourBrown: '/images/temporary/contact-lenses/colour-natural-brown.webp',
  colourBlue: '/images/temporary/contact-lenses/colour-ocean-blue.webp',
  colourGrey: '/images/temporary/contact-lenses/colour-mist-grey.webp',
  colourTrio: '/images/temporary/contact-lenses/coloured-trio-showcase.webp',
  toric: '/images/temporary/contact-lenses/toric-monthly-3-pack.webp',
  multifocal: '/images/temporary/contact-lenses/multifocal-monthly-3-pack.webp',
  solution120: '/images/temporary/accessories/solution-120ml.webp',
  solution360: '/images/temporary/accessories/solution-360ml-kit.webp',
  storageCase: '/images/temporary/accessories/contact-lens-storage-case.webp',
  neutralFallback: '/images/temporary/contact-lenses/neutral-lens-fallback.webp',
} as const;

export const TEMP_EYEWEAR_MEDIA = {
  computerCobaltLime: '/images/temporary/eyeglasses/computer-cobalt-lime.webp',
  squareDuoBicolour: '/images/temporary/eyeglasses/square-duo-bicolour.webp',
  kidsRoundMint: '/images/temporary/eyeglasses/kids-round-lightweight.webp',
  kidsFlexRect: '/images/temporary/eyeglasses/kids-rectangle-flex.webp',
  rimlessTitanium: '/images/temporary/eyeglasses/rimless-titanium-crystal.webp',
  prismCobalt: '/images/temporary/eyeglasses/prism-geometric-cobalt.webp',
  kinetixCoral: '/images/temporary/eyeglasses/kinetix-coral-cateye.webp',
  aeroGold: '/images/temporary/eyeglasses/aero-gold-titanium.webp',
  auraMint: '/images/temporary/eyeglasses/aura-mint-crystal.webp',
  solarisAmberSun: '/images/temporary/sunglasses/solaris-amber-sun.webp',
  duneCatEyeSun: '/images/temporary/sunglasses/dune-cateye-obsidian.webp',
  duneWrapSun: '/images/temporary/sunglasses/dune-wrap-sport.webp',
  aviatorSun: '/images/temporary/sunglasses/aviator-sun.webp',
  retroClubmasterSun: '/images/temporary/sunglasses/retro-clubmaster-sun.webp',
  wayfarerRectSun: '/images/temporary/sunglasses/wayfarer-rectangle-sun.webp',
} as const;

export const TEMP_IMAGE_REGISTRY: Record<string, TemporaryImageRecord> = {
  'daily-clear-30-pack': {
    id: 'daily-clear-30-pack',
    section: 'contact-lenses',
    temporaryUrl: TEMP_CONTACT_LENS_MEDIA.dailyPack,
    alt: 'Daily Clear Contact Lenses sterile blister packs arranged neatly on light studio stone',
    objectFit: 'contain',
    sourceType: 'spexsy-studio-library',
    licence: 'SPEXSY temporary commercial optical asset (replaces placeholder SVG)',
    awaitingOwnerOriginal: true,
  },
  'two-week-clear-6-pack': {
    id: 'two-week-clear-6-pack',
    section: 'contact-lenses',
    temporaryUrl: TEMP_CONTACT_LENS_MEDIA.twoWeekPack,
    alt: 'Two-Week Clear Contact Lenses inside sterile open saline blister trays',
    objectFit: 'contain',
    sourceType: 'ai-studio-temporary',
    licence: 'Generated commercial temporary studio render (zero branding/watermark)',
    awaitingOwnerOriginal: true,
  },
  'monthly-clear-3-pack': {
    id: 'monthly-clear-3-pack',
    section: 'contact-lenses',
    temporaryUrl: TEMP_CONTACT_LENS_MEDIA.monthlyPack,
    alt: 'Monthly Clear Contact Lenses 3-pack with unbranded sterile foil blister',
    objectFit: 'contain',
    sourceType: 'ai-studio-temporary',
    licence: 'Generated commercial temporary studio render (zero branding/watermark)',
    awaitingOwnerOriginal: true,
  },
  'monthly-clear-6-pack': {
    id: 'monthly-clear-6-pack',
    section: 'contact-lenses',
    temporaryUrl: TEMP_CONTACT_LENS_MEDIA.twoWeekPack,
    alt: 'Monthly Clear Contact Lenses 6-pack dual sterile pods on soft sky-blue optical backdrop',
    objectFit: 'contain',
    sourceType: 'ai-studio-temporary',
    licence: 'Generated commercial temporary studio render (zero branding/watermark)',
    awaitingOwnerOriginal: true,
  },
  'natural-brown-colour-2-pack': {
    id: 'natural-brown-colour-2-pack',
    section: 'contact-lenses',
    temporaryUrl: TEMP_CONTACT_LENS_MEDIA.colourBrown,
    alt: 'Natural Brown cosmetic soft contact lens with warm hazel iris pigment',
    objectFit: 'contain',
    sourceType: 'ai-studio-temporary',
    licence: 'Generated commercial temporary studio render (zero branding/watermark)',
    awaitingOwnerOriginal: true,
  },
  'ocean-blue-colour-2-pack': {
    id: 'ocean-blue-colour-2-pack',
    section: 'contact-lenses',
    temporaryUrl: TEMP_CONTACT_LENS_MEDIA.colourBlue,
    alt: 'Ocean Blue coloured soft contact lens on frosted ceramic optical tray',
    objectFit: 'contain',
    sourceType: 'ai-studio-temporary',
    licence: 'Generated commercial temporary studio render (zero branding/watermark)',
    awaitingOwnerOriginal: true,
  },
  'mist-grey-colour-2-pack': {
    id: 'mist-grey-colour-2-pack',
    section: 'contact-lenses',
    temporaryUrl: TEMP_CONTACT_LENS_MEDIA.colourGrey,
    alt: 'Mist Grey soft cosmetic contact lens on frosted glass disc',
    objectFit: 'contain',
    sourceType: 'ai-studio-temporary',
    licence: 'Generated commercial temporary studio render (zero branding/watermark)',
    awaitingOwnerOriginal: true,
  },
  'monthly-toric-3-pack': {
    id: 'monthly-toric-3-pack',
    section: 'contact-lenses',
    temporaryUrl: TEMP_CONTACT_LENS_MEDIA.toric,
    alt: 'Monthly Toric Contact Lenses for astigmatism beside precision optical tray',
    objectFit: 'contain',
    sourceType: 'ai-studio-temporary',
    licence: 'Generated commercial temporary studio render (zero branding/watermark)',
    awaitingOwnerOriginal: true,
  },
  'monthly-multifocal-3-pack': {
    id: 'monthly-multifocal-3-pack',
    section: 'contact-lenses',
    temporaryUrl: TEMP_CONTACT_LENS_MEDIA.multifocal,
    alt: 'Monthly Multifocal Contact Lenses optical zone macro on crystal dome',
    objectFit: 'contain',
    sourceType: 'ai-studio-temporary',
    licence: 'Generated commercial temporary studio render (zero branding/watermark)',
    awaitingOwnerOriginal: true,
  },
  'multipurpose-solution-120ml': {
    id: 'multipurpose-solution-120ml',
    section: 'accessories',
    temporaryUrl: TEMP_CONTACT_LENS_MEDIA.solution120,
    alt: 'Unbranded 120 ml multipurpose contact lens cleaning solution bottle',
    objectFit: 'contain',
    sourceType: 'ai-studio-temporary',
    licence: 'Generated commercial temporary studio render (zero branding/watermark)',
    awaitingOwnerOriginal: true,
  },
  'multipurpose-solution-360ml': {
    id: 'multipurpose-solution-360ml',
    section: 'accessories',
    temporaryUrl: TEMP_CONTACT_LENS_MEDIA.solution360,
    alt: '360 ml sterile contact lens care solution bottle and hygiene kit',
    objectFit: 'contain',
    sourceType: 'spexsy-studio-library',
    licence: 'SPEXSY temporary commercial optical asset',
    awaitingOwnerOriginal: true,
  },
  'contact-lens-storage-case': {
    id: 'contact-lens-storage-case',
    section: 'accessories',
    temporaryUrl: TEMP_CONTACT_LENS_MEDIA.storageCase,
    alt: 'Dual-chamber sterile contact lens storage case with microfibre cloth',
    objectFit: 'contain',
    sourceType: 'ai-studio-temporary',
    licence: 'Generated commercial temporary studio render (zero branding/watermark)',
    awaitingOwnerOriginal: true,
  },
};

const PLACEHOLDER_PATH_MAP: Record<string, string> = {
  '/images/contact-lenses/daily-clear.svg': TEMP_CONTACT_LENS_MEDIA.dailyPack,
  '/images/contact-lenses/two-week-clear.svg': TEMP_CONTACT_LENS_MEDIA.twoWeekPack,
  '/images/contact-lenses/monthly-clear.svg': TEMP_CONTACT_LENS_MEDIA.monthlyPack,
  '/images/contact-lenses/colour-brown.svg': TEMP_CONTACT_LENS_MEDIA.colourBrown,
  '/images/contact-lenses/colour-blue.svg': TEMP_CONTACT_LENS_MEDIA.colourBlue,
  '/images/contact-lenses/colour-grey.svg': TEMP_CONTACT_LENS_MEDIA.colourGrey,
  '/images/contact-lenses/toric.svg': TEMP_CONTACT_LENS_MEDIA.toric,
  '/images/contact-lenses/multifocal.svg': TEMP_CONTACT_LENS_MEDIA.multifocal,
  '/images/contact-lenses/solution-120.svg': TEMP_CONTACT_LENS_MEDIA.solution120,
  '/images/contact-lenses/solution-360.svg': TEMP_CONTACT_LENS_MEDIA.solution360,
  '/images/contact-lenses/storage-case.svg': TEMP_CONTACT_LENS_MEDIA.storageCase,
  '/images/contact-lenses/neutral-placeholder.svg': TEMP_CONTACT_LENS_MEDIA.neutralFallback,
  '/images/contact-lens-placeholder.svg': TEMP_CONTACT_LENS_MEDIA.neutralFallback,
};

const SKU_FALLBACK_MAP: Record<string, string> = {
  'SPX-CL-DLY-30': TEMP_CONTACT_LENS_MEDIA.dailyPack,
  'SPX-CL-2WK-06': TEMP_CONTACT_LENS_MEDIA.twoWeekPack,
  'SPX-CL-MTH-03': TEMP_CONTACT_LENS_MEDIA.monthlyPack,
  'SPX-CL-MTH-06': TEMP_CONTACT_LENS_MEDIA.twoWeekPack,
  'SPX-CL-COL-BRN': TEMP_CONTACT_LENS_MEDIA.colourBrown,
  'SPX-CL-COL-BLU': TEMP_CONTACT_LENS_MEDIA.colourBlue,
  'SPX-CL-COL-GRY': TEMP_CONTACT_LENS_MEDIA.colourGrey,
  'SPX-CL-TOR-03': TEMP_CONTACT_LENS_MEDIA.toric,
  'SPX-CL-MUL-03': TEMP_CONTACT_LENS_MEDIA.multifocal,
  'SPX-CL-SOL-120': TEMP_CONTACT_LENS_MEDIA.solution120,
  'SPX-CL-SOL-360': TEMP_CONTACT_LENS_MEDIA.solution360,
  'SPX-CL-CASE-01': TEMP_CONTACT_LENS_MEDIA.storageCase,
};

function isValidOwnerOrUploadedImage(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_SVG_PATHS.has(trimmed);
}

function resolveCategoryFallback(
  productType?: ContactLensType,
  schedule?: ReplacementSchedule
): string {
  if (productType === 'solution') return TEMP_CONTACT_LENS_MEDIA.solution120;
  if (productType === 'accessory') return TEMP_CONTACT_LENS_MEDIA.storageCase;
  if (productType === 'toric') return TEMP_CONTACT_LENS_MEDIA.toric;
  if (productType === 'multifocal') return TEMP_CONTACT_LENS_MEDIA.multifocal;
  if (productType === 'coloured') return TEMP_CONTACT_LENS_MEDIA.colourTrio;
  if (schedule === 'daily') return TEMP_CONTACT_LENS_MEDIA.dailyPack;
  if (schedule === 'two-week') return TEMP_CONTACT_LENS_MEDIA.twoWeekPack;
  if (schedule === 'monthly') return TEMP_CONTACT_LENS_MEDIA.monthlyPack;
  return TEMP_CONTACT_LENS_MEDIA.neutralFallback;
}

/**
 * Resolves a contact lens URL using strict priority:
 * 1. Valid owner/backend image (non-SVG uploaded URL)
 * 2. Exact temporary registry match (by slug or SKU)
 * 3. Direct replacement map for legacy SVG placeholder paths
 * 4. Representative category image -> neutral optical fallback
 */
export function resolveContactLensImageUrl(
  backendUrl?: string,
  hints?: {
    slug?: string;
    sku?: string;
    productId?: string;
    productType?: ContactLensType;
    replacementSchedule?: ReplacementSchedule;
  }
): string {
  const trimmedUrl = backendUrl?.trim();

  // 1. Priority: Real owner/admin uploaded photo
  if (trimmedUrl && isValidOwnerOrUploadedImage(trimmedUrl)) {
    return trimmedUrl;
  }

  // 2. Temporary curated photo by slug or SKU
  if (hints?.slug && TEMP_IMAGE_REGISTRY[hints.slug]) {
    return TEMP_IMAGE_REGISTRY[hints.slug].temporaryUrl;
  }
  if (hints?.sku && SKU_FALLBACK_MAP[hints.sku]) {
    return SKU_FALLBACK_MAP[hints.sku];
  }

  // 3. Map backend placeholder SVG path directly to matching temporary WebP
  if (trimmedUrl && PLACEHOLDER_PATH_MAP[trimmedUrl]) {
    return PLACEHOLDER_PATH_MAP[trimmedUrl];
  }

  // 4. Category or neutral fallback
  return resolveCategoryFallback(hints?.productType, hints?.replacementSchedule);
}

export function resolveContactLensProductImage(product: ContactLensProduct): {
  url: string;
  alt: string;
} {
  const primary = product.images.find((i) => i.isPrimary) ?? product.images[0];
  const url = resolveContactLensImageUrl(primary?.url, {
    slug: product.slug,
    sku: product.variants[0]?.sku,
    productId: product.id,
    productType: product.productType,
    replacementSchedule: product.replacementSchedule,
  });
  const regEntry = TEMP_IMAGE_REGISTRY[product.slug];
  const alt =
    (isValidOwnerOrUploadedImage(primary?.url) ? primary?.altText : undefined) ||
    regEntry?.alt ||
    primary?.altText ||
    product.name;

  return { url, alt };
}
