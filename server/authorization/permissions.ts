import type { StaffPermission } from '../../shared/contracts/staffAuth.js';

export const STAFF_PERMISSIONS: readonly StaffPermission[] = [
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
  'inventory:manage',
  'frame_requests:manage',
  'contact_lenses:manage',
  'prescriptions:read',
  'prescriptions:manage',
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
] as const;

export const VERIFIED_STORE_IDS = ['spexsy-kengeri', 'spexsy-mallathalli'] as const;
