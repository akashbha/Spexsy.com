export type ReplacementSchedule = 'daily' | 'two-week' | 'monthly' | 'solution-accessory';

export type ContactLensType =
  | 'clear'
  | 'coloured'
  | 'toric'
  | 'multifocal'
  | 'solution'
  | 'accessory';

export type ContactLensProductStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type ContactLensAvailability =
  | 'IN_STOCK'
  | 'LOW_STOCK'
  | 'OUT_OF_STOCK'
  | 'TEMPORARILY_UNAVAILABLE'
  | 'ARCHIVED';

export interface ContactLensCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  active: boolean;
  sortOrder: number;
}

export interface ContactLensBrand {
  id: string;
  name: string;
  slug: string;
  active: boolean;
}

export interface ContactLensImage {
  id: string;
  url: string;
  altText: string;
  isPrimary: boolean;
}

export interface ContactLensInventory {
  sku: string;
  stockOnHand: number;
  reservedQuantity: number;
  availableQuantity: number;
  lowStockThreshold: number;
  manualUnavailable: boolean;
  availability: ContactLensAvailability;
  updatedAt: string;
}

export interface ContactLensBatch {
  id: string;
  sku: string;
  batchNumber: string;
  expiryDateIst: string; // YYYY-MM-DD
  quantity: number;
  isExpired: boolean;
  createdAt: string;
}

export interface ContactLensInventoryMovement {
  id: string;
  sku: string;
  delta: number;
  reason: 'INITIAL_SEED' | 'STOCK_ADD' | 'STOCK_REDUCE' | 'STOCK_CORRECTION' | 'RESERVATION' | 'RELEASE' | 'ORDER_FULFILLED';
  note?: string;
  actedByStaffId: string;
  createdAt: string;
}

export interface ContactLensVariant {
  id: string;
  productId: string;
  sku: string;
  label: string;
  packSize: string;
  lensColour?: string;
  spherePower?: string;
  cylinderPower?: string;
  axis?: string;
  addPower?: string;
  baseCurve?: string;
  diameter?: string;
  supportedPowers?: string[];
  sellingPricePaise: number;
  mrpPaise?: number;
  active?: boolean;
  inventory: ContactLensInventory;
  isDemoRecord: boolean;
}

export interface ContactLensProduct {
  id: string;
  slug: string;
  name: string;
  categoryId: string;
  categoryIds: string[];
  brandId?: string;
  description: string;
  productType: ContactLensType;
  replacementSchedule: ReplacementSchedule;
  packSize: string;
  material?: string;
  sellingPricePaise: number;
  mrpPaise?: number;
  images: ContactLensImage[];
  variants: ContactLensVariant[];
  featured: boolean;
  status: ContactLensProductStatus;
  isDemoRecord: boolean;
  createdAt: string;
  updatedAt: string;
}
