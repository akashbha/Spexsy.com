import type {
  PublicStaffProfile,
  StaffAuditEvent,
  StaffRoleId,
} from '../../../shared/contracts/staffAuth.js';

export interface StaffRecord {
  id: string;
  authUserId?: string;
  staffCode: string;
  fullName: string;
  email: string;
  roleId: StaffRoleId;
  assignedStoreIds: string[];
  allStoresAccess: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  deactivatedAt?: string;
}

export interface StaffSessionRecord {
  token: string;
  staffId: string;
  authUserId?: string;
  aal?: 'aal1' | 'aal2';
  createdAtMs: number;
  expiresAtMs: number;
  revoked: boolean;
}

export interface StaffRepository {
  findById(id: string): Promise<StaffRecord | null>;
  findByAuthUserId(authUserId: string): Promise<StaffRecord | null>;
  findByEmail(email: string): Promise<StaffRecord | null>;
  listAll(): Promise<StaffRecord[]>;
  countActiveAdmins(): Promise<number>;
  create(input: {
    fullName: string;
    email: string;
    roleId: StaffRoleId;
    assignedStoreIds: string[];
    allStoresAccess: boolean;
  }): Promise<StaffRecord>;
  update(
    id: string,
    patch: Partial<
      Pick<
        StaffRecord,
        'fullName' | 'roleId' | 'assignedStoreIds' | 'allStoresAccess' | 'isActive' | 'deactivatedAt'
      >
    >
  ): Promise<StaffRecord | null>;

  // Staff sessions (separate from customer sessions)
  createSession(
    staffId: string,
    ttlSeconds: number,
    options?: { aal?: 'aal1' | 'aal2'; authUserId?: string }
  ): Promise<StaffSessionRecord>;
  findActiveSession(token: string): Promise<StaffSessionRecord | null>;
  upgradeSessionAal(token: string, aal: 'aal1' | 'aal2'): Promise<void>;
  revokeSession(token: string): Promise<void>;
  revokeAllSessionsForStaff(staffId: string): Promise<void>;

  // Development audit log
  appendAuditEvent(event: Omit<StaffAuditEvent, 'id' | 'timestamp'>): Promise<StaffAuditEvent>;
  listAuditEvents(limit?: number): Promise<StaffAuditEvent[]>;

  toPublicProfile(record: StaffRecord): PublicStaffProfile;
}
