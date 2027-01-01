import { ROLE_DISPLAY_NAMES } from '../../authorization/rolePermissions.js';
import crypto from 'node:crypto';
import type {
  PublicStaffProfile,
  StaffAuditEvent,
  StaffRoleId,
} from '../../../shared/contracts/staffAuth.js';
import type { StaffRecord, StaffRepository, StaffSessionRecord } from '../interfaces/StaffRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export class SupabaseStaffRepository implements StaffRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  private map(row: Record<string, unknown>, assignedStoreIds?: string[]): StaffRecord {
    const isSuperAdmin = Boolean(row.is_super_admin ?? false);
    const resolvedStores =
      assignedStoreIds && assignedStoreIds.length > 0
        ? assignedStoreIds
        : isSuperAdmin
          ? ['spexsy-kengeri', 'spexsy-mallathalli']
          : [];
    return {
      id: String(row.id),
      authUserId: row.auth_user_id ? String(row.auth_user_id) : undefined,
      staffCode: String(row.staff_code ?? ''),
      fullName: String(row.full_name ?? ''),
      email: String(row.email ?? ''),
      roleId: (row.role_id as StaffRoleId) ?? 'store_associate',
      assignedStoreIds: resolvedStores,
      allStoresAccess: isSuperAdmin || resolvedStores.length >= 2,
      isActive: Boolean(row.is_active ?? true),
      createdAt: String(row.created_at ?? new Date().toISOString()),
      updatedAt: String(row.updated_at ?? new Date().toISOString()),
      deactivatedAt: row.deactivated_at ? String(row.deactivated_at) : undefined,
    };
  }

  private async hydrateMany(rows: Record<string, unknown>[]): Promise<StaffRecord[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => encodeURIComponent(String(r.id))).join(',');
    const assignments = await this.db.select<{ staff_id: string; store_id: string }>(
      'staff_store_assignments',
      `staff_id=in.(${ids})`
    );
    const byStaff = new Map<string, string[]>();
    for (const a of assignments) {
      const list = byStaff.get(String(a.staff_id)) ?? [];
      list.push(String(a.store_id));
      byStaff.set(String(a.staff_id), list);
    }
    return rows.map((r) => this.map(r, byStaff.get(String(r.id)) ?? []));
  }

  private async syncStoreAssignments(staffId: string, storeIds: string[]): Promise<void> {
    await this.db.delete('staff_store_assignments', `staff_id=eq.${encodeURIComponent(staffId)}`);
    const unique = Array.from(new Set(storeIds.filter(Boolean)));
    if (unique.length > 0) {
      await this.db.insert(
        'staff_store_assignments',
        unique.map((storeId) => ({ staff_id: staffId, store_id: storeId }))
      );
    }
  }

  async findById(id: string): Promise<StaffRecord | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'staff_users',
      `id=eq.${encodeURIComponent(id)}&limit=1`
    );
    const hydrated = await this.hydrateMany(rows);
    return hydrated[0] ?? null;
  }

  async findByAuthUserId(authUserId: string): Promise<StaffRecord | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'staff_users',
      `auth_user_id=eq.${encodeURIComponent(authUserId)}&limit=1`
    );
    const hydrated = await this.hydrateMany(rows);
    return hydrated[0] ?? null;
  }

  async findByEmail(email: string): Promise<StaffRecord | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'staff_users',
      `email=eq.${encodeURIComponent(email.toLowerCase())}&limit=1`
    );
    const hydrated = await this.hydrateMany(rows);
    return hydrated[0] ?? null;
  }

  async listAll(): Promise<StaffRecord[]> {
    const rows = await this.db.select<Record<string, unknown>>('staff_users', 'order=created_at.asc');
    return this.hydrateMany(rows);
  }

  async countActiveAdmins(): Promise<number> {
    const rows = await this.db.select<Record<string, unknown>>(
      'staff_users',
      'role_id=eq.admin&is_active=eq.true'
    );
    return rows.length;
  }

  async create(input: {
    fullName: string;
    email: string;
    roleId: StaffRoleId;
    assignedStoreIds: string[];
    allStoresAccess: boolean;
  }): Promise<StaffRecord> {
    const id = crypto.randomUUID();
    const staffCode = `SPX-STF-${crypto.randomUUID().slice(0, 5).toUpperCase()}`;
    const stores = input.allStoresAccess
      ? ['spexsy-kengeri', 'spexsy-mallathalli']
      : input.assignedStoreIds;
    const rows = await this.db.insert<Record<string, unknown>>('staff_users', {
      id,
      staff_code: staffCode,
      full_name: input.fullName,
      email: input.email.toLowerCase(),
      role_id: input.roleId,
      is_super_admin: Boolean(input.allStoresAccess && input.roleId === 'admin'),
      is_active: true,
    });
    await this.syncStoreAssignments(id, stores);
    return this.map(rows[0], stores);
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
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.fullName !== undefined) payload.full_name = patch.fullName;
    if (patch.roleId !== undefined) {
      payload.role_id = patch.roleId;
      if (patch.roleId !== 'admin') {
        payload.is_super_admin = false;
      }
    }
    if (patch.allStoresAccess !== undefined && (patch.roleId === 'admin' || patch.roleId === undefined)) {
      if (!patch.allStoresAccess) {
        payload.is_super_admin = false;
      }
    }
    if (patch.isActive !== undefined) payload.is_active = patch.isActive;
    if (patch.deactivatedAt !== undefined) payload.deactivated_at = patch.deactivatedAt;
    const rows = await this.db.update<Record<string, unknown>>(
      'staff_users',
      `id=eq.${encodeURIComponent(id)}`,
      payload
    );
    if (!rows[0]) return null;
    if (patch.assignedStoreIds !== undefined || patch.allStoresAccess !== undefined) {
      const stores = patch.allStoresAccess
        ? ['spexsy-kengeri', 'spexsy-mallathalli']
        : (patch.assignedStoreIds ?? []);
      await this.syncStoreAssignments(id, stores);
    }
    const hydrated = await this.hydrateMany(rows);
    return hydrated[0] ?? null;
  }

  async createSession(
    staffId: string,
    ttlSeconds: number,
    options?: { aal?: 'aal1' | 'aal2'; authUserId?: string }
  ): Promise<StaffSessionRecord> {
    const token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
    const nowMs = Date.now();
    const expiresAtMs = nowMs + ttlSeconds * 1000;
    const aal = options?.aal ?? 'aal1';
    await this.db.insert('auth_sessions', {
      id: crypto.randomUUID(),
      subject_type: 'staff',
      subject_id: staffId,
      auth_user_id: options?.authUserId ?? null,
      aal,
      token_hash: hashToken(token),
      expires_at: new Date(expiresAtMs).toISOString(),
      revoked: false,
    });
    return {
      token,
      staffId,
      authUserId: options?.authUserId,
      aal,
      createdAtMs: nowMs,
      expiresAtMs,
      revoked: false,
    };
  }

  async findActiveSession(token: string): Promise<StaffSessionRecord | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'auth_sessions',
      `token_hash=eq.${encodeURIComponent(hashToken(token))}&subject_type=eq.staff&revoked=eq.false&limit=1`
    );
    const r = rows[0];
    if (!r) return null;
    const expiresAtMs = new Date(String(r.expires_at)).getTime();
    if (expiresAtMs <= Date.now()) return null;
    return {
      token: String(r.token_hash),
      staffId: String(r.subject_id),
      authUserId: r.auth_user_id ? String(r.auth_user_id) : undefined,
      aal: r.aal === 'aal2' ? 'aal2' : 'aal1',
      createdAtMs: new Date(String(r.created_at ?? Date.now())).getTime(),
      expiresAtMs,
      revoked: false,
    };
  }

  async upgradeSessionAal(token: string, aal: 'aal1' | 'aal2'): Promise<void> {
    await this.db.update(
      'auth_sessions',
      `token_hash=eq.${encodeURIComponent(hashToken(token))}&subject_type=eq.staff&revoked=eq.false`,
      { aal }
    );
  }

  async revokeSession(token: string): Promise<void> {
    await this.db.update('auth_sessions', `token_hash=eq.${encodeURIComponent(hashToken(token))}`, {
      revoked: true,
    });
  }

  async revokeAllSessionsForStaff(staffId: string): Promise<void> {
    await this.db.update(
      'auth_sessions',
      `subject_type=eq.staff&subject_id=eq.${encodeURIComponent(staffId)}`,
      { revoked: true }
    );
  }

  async appendAuditEvent(event: Omit<StaffAuditEvent, 'id' | 'timestamp'>): Promise<StaffAuditEvent> {
    const id = crypto.randomUUID();
    const timestamp = new Date().toISOString();
    await this.db.insert('staff_activity_logs', {
      id,
      staff_id: event.actorStaffId,
      store_id: event.storeId ?? null,
      activity_type: event.action,
      summary: `${event.action} (${event.targetEntity}:${event.targetId})`,
      metadata: {
        actorEmail: event.actorEmail,
        targetEntity: event.targetEntity,
        targetId: event.targetId,
        requestId: event.requestId,
        outcome: event.outcome,
      },
      created_at: timestamp,
    });
    return { id, timestamp, ...event };
  }

  async listAuditEvents(limit = 50): Promise<StaffAuditEvent[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'staff_activity_logs',
      `order=created_at.desc&limit=${limit}`
    );
    return rows.map((row) => {
      const meta = (row.metadata as Record<string, unknown> | null) ?? {};
      return {
        id: String(row.id),
        timestamp: String(row.created_at ?? new Date().toISOString()),
        actorStaffId: String(row.staff_id ?? ''),
        actorEmail: String(meta.actorEmail ?? ''),
        action: String(row.activity_type ?? ''),
        targetEntity: String(meta.targetEntity ?? ''),
        targetId: String(meta.targetId ?? ''),
        storeId: row.store_id ? String(row.store_id) : null,
        outcome: (meta.outcome as StaffAuditEvent['outcome']) ?? 'success',
        requestId: String(meta.requestId ?? ''),
      };
    });
  }

  toPublicProfile(record: StaffRecord): PublicStaffProfile {
    return {
      staffId: record.id,
      staffCode: record.staffCode,
      fullName: record.fullName,
      email: record.email,
      roleId: record.roleId,
      roleDisplayName: ROLE_DISPLAY_NAMES[record.roleId],
      assignedStoreIds: record.assignedStoreIds,
      allStoresAccess: record.allStoresAccess,
      isActive: record.isActive,
      createdAt: record.createdAt,
    };
  }
}
