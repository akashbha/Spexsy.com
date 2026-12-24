import type { PublicStaffProfile, StaffPermission } from '../../shared/contracts/staffAuth.js';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError.js';
import { getPermissionsForRole } from './rolePermissions.js';

export function hasStaffPermission(
  staff: PublicStaffProfile | null,
  permission: StaffPermission
): boolean {
  if (!staff || !staff.isActive) return false;
  return getPermissionsForRole(staff.roleId).includes(permission);
}

export function assertStaffPermission(
  staff: PublicStaffProfile | null,
  permission: StaffPermission
): PublicStaffProfile {
  if (!staff) {
    throw new UnauthorizedError('Staff authentication is required.');
  }
  if (!staff.isActive) {
    throw new ForbiddenError('This staff account is deactivated.');
  }
  if (!hasStaffPermission(staff, permission)) {
    throw new ForbiddenError(`Missing required staff permission: ${permission}`);
  }
  return staff;
}
