import { randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { PublicStaffProfile, StaffAuditEvent, StaffRoleId } from '../../../shared/contracts/staffAuth.js';
import { ROLE_DISPLAY_NAMES } from '../../authorization/rolePermissions.js';
import type { StaffRecord, StaffRepository, StaffSessionRecord } from '../interfaces/StaffRepository.js';

function createSyntheticSeedStaff(): StaffRecord[] {
  const now = new Date().toISOString();
  const records: StaffRecord[] = [
    {
      id: 'staff-admin-01',
      staffCode: 'SPX-ADM-001',
      fullName: 'Arjun Mehta (Dev Admin)',
      email: 'admin.dev@spexsy.local',
      roleId: 'admin',
      assignedStoreIds: ['spexsy-kengeri', 'spexsy-mallathalli'],
      allStoresAccess: true,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'staff-mgr-kengeri-01',
      staffCode: 'SPX-MGR-001',
      fullName: 'Priya Sharma (Kengeri Manager)',
      email: 'kengeri.manager@spexsy.local',
      roleId: 'store_manager',
      assignedStoreIds: ['spexsy-kengeri'],
      allStoresAccess: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'staff-emp-mallathalli-01',
      staffCode: 'SPX-EMP-002',
      fullName: 'Rohan Rao (Mallathalli Employee)',
      email: 'mallathalli.staff@spexsy.local',
      roleId: 'store_associate',
      assignedStoreIds: ['spexsy-mallathalli'],
      allStoresAccess: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'staff-optom-multi-01',
      staffCode: 'SPX-OPT-003',
      fullName: 'Dr. Kavya Iyer (Optometrist)',
      email: 'optom.dev@spexsy.local',
      roleId: 'optometrist',
      assignedStoreIds: ['spexsy-kengeri', 'spexsy-mallathalli'],
      allStoresAccess: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'staff-workshop-01',
      staffCode: 'SPX-WRK-005',
      fullName: 'Karthik Gowda (Workshop Specialist)',
      email: 'workshop.dev@spexsy.local',
      roleId: 'workshop_specialist',
      assignedStoreIds: ['spexsy-kengeri'],
      allStoresAccess: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'staff-inactive-01',
      staffCode: 'SPX-INA-004',
      fullName: 'Inactive Staff (Test)',
      email: 'inactive.dev@spexsy.local',
      roleId: 'store_associate',
      assignedStoreIds: ['spexsy-kengeri'],
      allStoresAccess: false,
      isActive: false,
      createdAt: now,
      updatedAt: now,
      deactivatedAt: now,
    },
  ];

  if (
    process.env.APP_ENV !== 'production' &&
    process.env.APP_ENV !== 'test' &&
    process.env.NODE_ENV !== 'test'
  ) {
    try {
      const devAdminPath = path.resolve(process.cwd(), '.local-dev-admin.json');
      if (fs.existsSync(devAdminPath)) {
        const parsed = JSON.parse(fs.readFileSync(devAdminPath, 'utf8')) as {
          email?: string;
          authUserId?: string;
          fullName?: string;
          assignedStoreIds?: string[];
        };
        if (parsed.email && parsed.authUserId) {
          records.push({
            id: 'staff-dev-provisioned-admin',
            authUserId: parsed.authUserId,
            staffCode: 'SPX-ADM-DEV',
            fullName: parsed.fullName || 'SPEXSY Dev Administrator',
            email: parsed.email.toLowerCase(),
            roleId: 'admin',
            assignedStoreIds: parsed.assignedStoreIds || ['spexsy-kengeri', 'spexsy-mallathalli'],
            allStoresAccess: true,
            isActive: true,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    } catch {
      // Ignore malformed optional dev admin file
    }
  }

  return records;
}

export class MemoryStaffRepository implements StaffRepository {
  private readonly records = new Map<string, StaffRecord>();
  private readonly sessions = new Map<string, StaffSessionRecord>();
  private readonly auditEvents: StaffAuditEvent[] = [];
  private seq = 10;

  constructor() {
    for (const seed of createSyntheticSeedStaff()) {
      this.records.set(seed.id, seed);
    }
  }

  async findById(id: string): Promise<StaffRecord | null> {
    return this.records.get(id) ?? null;
  }

  async findByAuthUserId(authUserId: string): Promise<StaffRecord | null> {
    for (const rec of this.records.values()) {
      if (rec.authUserId === authUserId) return rec;
    }
    return null;
  }

  async findByEmail(email: string): Promise<StaffRecord | null> {
    const norm = email.trim().toLowerCase();
    for (const rec of this.records.values()) {
      if (rec.email.toLowerCase() === norm) return rec;
    }
    return null;
  }

  async listAll(): Promise<StaffRecord[]> {
    return Array.from(this.records.values());
  }

  async countActiveAdmins(): Promise<number> {
    let count = 0;
    for (const rec of this.records.values()) {
      if (rec.roleId === 'admin' && rec.isActive) count += 1;
    }
    return count;
  }

  async create(input: {
    fullName: string;
    email: string;
    roleId: StaffRoleId;
    assignedStoreIds: string[];
    allStoresAccess: boolean;
  }): Promise<StaffRecord> {
    const now = new Date().toISOString();
    this.seq += 1;
    const rec: StaffRecord = {
      id: `staff-${randomUUID()}`,
      staffCode: `SPX-DEV-${String(this.seq).padStart(3, '0')}`,
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      roleId: input.roleId,
      assignedStoreIds: [...input.assignedStoreIds],
      allStoresAccess: input.allStoresAccess,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    this.records.set(rec.id, rec);
    return rec;
  }

  async update(
    id: string,
    patch: Partial<
      Pick<
        StaffRecord,
        'fullName' | 'roleId' | 'assignedStoreIds' | 'allStoresAccess' | 'isActive' | 'deactivatedAt'
      >
    >
  ): Promise<StaffRecord | null> {
    const existing = this.records.get(id);
    if (!existing) return null;
    const updated: StaffRecord = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.records.set(id, updated);
    return updated;
  }

  async createSession(
    staffId: string,
    ttlSeconds: number,
    options?: { aal?: 'aal1' | 'aal2'; authUserId?: string }
  ): Promise<StaffSessionRecord> {
    const now = Date.now();
    const session: StaffSessionRecord = {
      token: randomBytes(32).toString('hex'),
      staffId,
      authUserId: options?.authUserId,
      aal: options?.aal ?? 'aal1',
      createdAtMs: now,
      expiresAtMs: now + ttlSeconds * 1000,
      revoked: false,
    };
    this.sessions.set(session.token, session);
    return session;
  }

  async findActiveSession(token: string): Promise<StaffSessionRecord | null> {
    const session = this.sessions.get(token);
    if (!session || session.revoked) return null;
    if (Date.now() > session.expiresAtMs) {
      session.revoked = true;
      return null;
    }
    return session;
  }

  async upgradeSessionAal(token: string, aal: 'aal1' | 'aal2'): Promise<void> {
    const session = this.sessions.get(token);
    if (session && !session.revoked) {
      session.aal = aal;
    }
  }

  async revokeSession(token: string): Promise<void> {
    const session = this.sessions.get(token);
    if (session) session.revoked = true;
  }

  async revokeAllSessionsForStaff(staffId: string): Promise<void> {
    for (const session of this.sessions.values()) {
      if (session.staffId === staffId) {
        session.revoked = true;
      }
    }
  }

  async appendAuditEvent(
    event: Omit<StaffAuditEvent, 'id' | 'timestamp'>
  ): Promise<StaffAuditEvent> {
    const full: StaffAuditEvent = {
      id: `aud-${randomUUID()}`,
      timestamp: new Date().toISOString(),
      ...event,
    };
    this.auditEvents.unshift(full);
    if (this.auditEvents.length > 200) {
      this.auditEvents.length = 200;
    }
    return full;
  }

  async listAuditEvents(limit = 50): Promise<StaffAuditEvent[]> {
    return this.auditEvents.slice(0, limit);
  }

  toPublicProfile(record: StaffRecord): PublicStaffProfile {
    return {
      staffId: record.id,
      staffCode: record.staffCode,
      fullName: record.fullName,
      email: record.email,
      roleId: record.roleId,
      roleDisplayName: ROLE_DISPLAY_NAMES[record.roleId],
      assignedStoreIds: [...record.assignedStoreIds],
      allStoresAccess: record.allStoresAccess,
      isActive: record.isActive,
      createdAt: record.createdAt,
    };
  }
}
