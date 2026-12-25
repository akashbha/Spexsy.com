export type StaffRoleId =
  | 'admin'
  | 'store_manager'
  | 'store_associate'
  | 'optometrist'
  | 'workshop_specialist';

export type StaffPermission =
  | 'contact_lens_catalog:read'
  | 'contact_lens_catalog:manage'
  | 'contact_lens_pricing:manage'
  | 'contact_lens_inventory:read'
  | 'contact_lens_inventory:manage'
  | 'contact_lens_history:read'
  | 'dashboard:access'
  | 'stores:read'
  | 'stores:manage'
  | 'customers:read'
  | 'customers:update'
  | 'appointments:read'
  | 'appointments:manage'
  | 'slots:manage'
  | 'products:read'
  | 'products:manage'
  | 'inventory:manage'
  | 'frame_requests:manage'
  | 'contact_lenses:manage'
  | 'prescriptions:read'
  | 'prescriptions:manage'
  | 'repairs:manage'
  | 'vouchers:redeem'
  | 'coins:approve'
  | 'referrals:manage'
  | 'feedback:manage'
  | 'reminders:manage'
  | 'staff:manage'
  | 'reports:read'
  | 'audit:read'
  | 'system:configure';

export interface PublicStaffProfile {
  staffId: string;
  staffCode: string;
  fullName: string;
  email: string;
  roleId: StaffRoleId;
  roleDisplayName: string;
  assignedStoreIds: string[];
  allStoresAccess: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface StaffSessionData {
  authenticated: boolean;
  staff: PublicStaffProfile | null;
  permissions: StaffPermission[];
  permittedStores: string[];
  authProvider: 'development' | 'supabase';
  environment: 'development' | 'test' | 'production';
  aal?: 'aal1' | 'aal2';
  mfaRequired?: boolean;
}

export interface StaffLoginStartInput {
  email: string;
}

export interface StaffLoginChallengeData {
  challengeId: string;
  maskedEmail: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
  devNotice?: string;
}

export interface StaffLoginVerifyInput {
  challengeId: string;
  otp: string;
}

export interface StaffAuthSuccessData {
  staff: PublicStaffProfile;
  permissions: StaffPermission[];
  permittedStores: string[];
  message: string;
  aal?: 'aal1' | 'aal2';
  mfaRequired?: boolean;
}

export interface CreateStaffUserInput {
  fullName: string;
  email: string;
  roleId: StaffRoleId;
  assignedStoreIds: string[];
  allStoresAccess?: boolean;
}

export interface UpdateStaffUserInput {
  fullName?: string;
  roleId?: StaffRoleId;
}

export interface StaffAuditEvent {
  id: string;
  timestamp: string;
  actorStaffId: string | null;
  actorEmail: string | null;
  action: string;
  targetEntity: string;
  targetId: string | null;
  storeId: string | null;
  requestId: string;
  outcome: 'success' | 'denied' | 'failure';
}

