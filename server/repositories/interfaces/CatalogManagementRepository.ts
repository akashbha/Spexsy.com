import type { PublicCollection, PublicProduct, PublicProductVariant } from '../../../shared/contracts/api.js';
import type {
  ContactLensInventoryRecord,
  ContactLensProduct,
  CreateContactLensInput,
  CreateSpectacleProductInput,
  SpectacleAvailabilityStatus,
  SpectaclePublicationStatus,
  StaffSpectacleProduct,
  StockAdjustmentInput,
  StockMovementRecord,
  UpdateContactLensInput,
  UpdateSpectacleProductInput,
} from '../../../shared/contracts/catalogManagement.js';

export interface CatalogManagementRepository {
  // Spectacles (Model A)
  listSpectacles(includeArchived?: boolean): Promise<StaffSpectacleProduct[]>;
  findSpectacleById(idOrSlug: string): Promise<StaffSpectacleProduct | null>;
  createSpectacle(input: CreateSpectacleProductInput): Promise<StaffSpectacleProduct>;
  updateSpectacle(
    idOrSlug: string,
    input: UpdateSpectacleProductInput
  ): Promise<StaffSpectacleProduct | null>;
  setSpectacleStatus(
    idOrSlug: string,
    patch: { isActive?: boolean; isArchived?: boolean; publicationStatus?: SpectaclePublicationStatus }
  ): Promise<StaffSpectacleProduct | null>;
  setSpectacleFeatured(idOrSlug: string, featured: boolean): Promise<StaffSpectacleProduct | null>;
  addSpectacleVariant(
    idOrSlug: string,
    variant: PublicProductVariant
  ): Promise<StaffSpectacleProduct | null>;
  updateSpectacleVariant(
    idOrSlug: string,
    variantId: string,
    patch: Partial<PublicProductVariant>
  ): Promise<StaffSpectacleProduct | null>;
  setSpectacleAvailability(
    idOrSlug: string,
    storeId: string,
    variantId: string,
    status: 'available' | 'unavailable'
  ): Promise<StaffSpectacleProduct | null>;
  getPublicSpectacles(): PublicProduct[];
  listCategories(): Promise<string[]>;
  createCategory(name: string): Promise<string[]>;
  listCollections(): Promise<PublicCollection[]>;
  createCollection(input: PublicCollection): Promise<PublicCollection[]>;

  // Contact Lenses (Model B)
  listContactLenses(includeArchived?: boolean): Promise<ContactLensProduct[]>;
  findContactLensById(idOrSlug: string): Promise<ContactLensProduct | null>;
  createContactLens(input: CreateContactLensInput): Promise<ContactLensProduct>;
  updateContactLens(
    idOrSlug: string,
    input: UpdateContactLensInput
  ): Promise<ContactLensProduct | null>;

  // Contact Lens Inventory (Model B)
  listInventory(filters?: {
    storeId?: string;
    productId?: string;
  }): Promise<ContactLensInventoryRecord[]>;
  listLowStockInventory(storeId?: string): Promise<ContactLensInventoryRecord[]>;
  adjustInventory(
    input: StockAdjustmentInput,
    actorStaffId: string
  ): Promise<{ record: ContactLensInventoryRecord; movement: StockMovementRecord }>;
  listStockMovements(filters?: {
    storeId?: string;
    productId?: string;
    limit?: number;
  }): Promise<StockMovementRecord[]>;
}
