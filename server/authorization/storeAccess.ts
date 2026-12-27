import type { PublicStaffProfile } from '../../shared/contracts/staffAuth.js';
import { ForbiddenError, ValidationError } from '../errors/AppError.js';
import { VERIFIED_STORE_IDS } from './permissions.js';

export function resolvePermittedStores(staff: PublicStaffProfile): string[] {
  if (!staff.isActive) return [];
  if (staff.roleId === 'admin' && staff.allStoresAccess) {
    return [...VERIFIED_STORE_IDS];
  }
  return staff.assignedStoreIds.filter((id) =>
    (VERIFIED_STORE_IDS as readonly string[]).includes(id)
  );
}

export function assertValidStoreIds(storeIds: string[]): string[] {
  const unique = Array.from(new Set(storeIds.map((s) => s.trim()).filter(Boolean)));
  if (unique.length === 0) {
    throw new ValidationError('At least one valid store assignment is required.');
  }
  for (const id of unique) {
    if (!(VERIFIED_STORE_IDS as readonly string[]).includes(id)) {
      throw new ValidationError(`Invalid store identifier: ${id}`);
    }
  }
  return unique;
}

export function assertStaffStoreAccess(
  staff: PublicStaffProfile,
  storeId: string
): void {
  const permitted = resolvePermittedStores(staff);
  if (!permitted.includes(storeId)) {
    throw new ForbiddenError(`Access denied for store: ${storeId}`);
  }
}

type CheckoutStore = 'kengeri' | 'mallathalli';

function checkoutStore(id: string): CheckoutStore | undefined {
  if (id === 'spexsy-kengeri' || id === 'kengeri') return 'kengeri';
  if (id === 'spexsy-mallathalli' || id === 'mallathalli') return 'mallathalli';
}

export function checkoutStores(staff: PublicStaffProfile): CheckoutStore[] {
  if (!staff.isActive) return [];
  const ids = staff.roleId === 'admin' && staff.allStoresAccess
    ? VERIFIED_STORE_IDS : staff.assignedStoreIds;
  return [...new Set(ids.map(checkoutStore).filter((id): id is CheckoutStore => !!id))];
}

export function orderStoreFilter(staff: PublicStaffProfile, requested: string | null) {
  const stores = checkoutStores(staff);
  const branch = requested === null ? undefined : checkoutStore(requested);
  if (!stores.length || (requested !== null && (!branch || !stores.includes(branch)))) {
    throw new ForbiddenError('Store assignment required.');
  }
  return branch ?? (stores.length === 1 ? stores[0] : undefined);
}

// Care records without a branch key cannot be scoped to a single studio.
export function assertAllStoreAccess(staff: PublicStaffProfile) {
  const permitted = resolvePermittedStores(staff);
  if (!VERIFIED_STORE_IDS.every(id => permitted.includes(id))) {
    throw new ForbiddenError('All-store access required.');
  }
}
