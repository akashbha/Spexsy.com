export type CartEyeSelection = 'both' | 'left' | 'right' | 'none';

export interface CartItem {
  id: string;
  productId: string;
  productSlug: string;
  productName: string;
  primaryImageUrl: string;
  variantId: string;
  sku: string;
  variantLabel: string;
  packSize: string;
  productType: string;
  eyeSelection: CartEyeSelection;
  prescriptionSummary?: string;
  quantity: number;
  unitPricePaise: number;
  previousUnitPricePaise?: number;
  priceChanged?: boolean;
  lineSubtotalPaise: number;
  availableQuantity: number;
  isAvailable: boolean;
  unavailableReason?: string;
}

export interface CartSummary {
  customerId: string;
  items: CartItem[];
  totalQuantity: number;
  subtotalPaise: number;
  hasUnavailableItems: boolean;
  hasPriceChanges: boolean;
  updatedAt: string;
}
