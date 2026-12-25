import type { StaffPermission, StaffRoleId } from '../../shared/contracts/staffAuth.js';

export const ROLE_DISPLAY_NAMES: Record<StaffRoleId, string> = {
  admin: 'Administrator',
  store_manager: 'Store Manager',
  store_associate: 'Store Employee',
  optometrist: 'Optometrist',
  workshop_specialist: 'Workshop Specialist',
};

/**
 * Centralized role-to-permission matrix (default-deny).
 * Note: Sensitive prescription access (`prescriptions:read` / `prescriptions:manage`)
 * is explicitly granted only to clinical/authorized roles and requires explicit
 * authorization checks even for administrative roles.
 */
export const ROLE_PERMISSIONS: Record<StaffRoleId, readonly StaffPermission[]> = {
  admin: [
    'dashboard:access',
    'stores:read',
    'stores:manage',
    'customers:read',
    'customers:update',
    'appointments:read',
    'appointments:manage',
    'slots:manage',
    'products:read',
    'products:manage',
    'contact_lens_catalog:read',
    'contact_lens_catalog:manage',
    'contact_lens_pricing:manage',
    'contact_lens_inventory:read',
    'contact_lens_inventory:manage',
    'contact_lens_history:read',
    'inventory:manage',
    'frame_requests:manage',
    'contact_lenses:manage',
    'prescriptions:read',
    'repairs:manage',
    'vouchers:redeem',
    'coins:approve',
    'referrals:manage',
    'feedback:manage',
    'reminders:manage',
    'staff:manage',
    'reports:read',
    'audit:read',
    'system:configure',
  ],
  store_manager: [
    'dashboard:access',
    'stores:read',
    'customers:read',
    'customers:update',
    'appointments:read',
    'appointments:manage',
    'slots:manage',
    'products:read',
    'products:manage',
    'contact_lens_catalog:read',
    'contact_lens_catalog:manage',
    'contact_lens_pricing:manage',
    'contact_lens_inventory:read',
    'contact_lens_inventory:manage',
    'contact_lens_history:read',
    'inventory:manage',
    'frame_requests:manage',
    'contact_lenses:manage',
    'prescriptions:read',
    'repairs:manage',
    'vouchers:redeem',
    'coins:approve',
    'referrals:manage',
    'feedback:manage',
    'reminders:manage',
    'reports:read',
    'audit:read',
  ],
  store_associate: [
    'dashboard:access',
    'stores:read',
    'customers:read',
    'appointments:read',
    'appointments:manage',
    'products:read',
    'frame_requests:manage',
    'contact_lenses:manage',
    'vouchers:redeem',
    'feedback:manage',
    'reminders:manage',
  ],
  optometrist: [
    'dashboard:access',
    'stores:read',
    'customers:read',
    'appointments:read',
    'appointments:manage',
    'prescriptions:read',
    'prescriptions:manage',
    'contact_lenses:manage',
  ],
  workshop_specialist: [
    'dashboard:access',
    'stores:read',
    'products:read',
    'repairs:manage',
  ],
};

export function getPermissionsForRole(roleId: StaffRoleId): StaffPermission[] {
  return [...(ROLE_PERMISSIONS[roleId] ?? [])];
}

