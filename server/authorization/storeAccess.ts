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
