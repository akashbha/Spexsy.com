import crypto from 'node:crypto';
import type { SessionRepository, StoredSession } from '../interfaces/SessionRepository.js';
import type { SupabaseRestClient } from './supabaseClient.js';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export class SupabaseSessionRepository implements SessionRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  async createSession(customerId: string, ttlSeconds: number): Promise<StoredSession> {
    const token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
    const nowMs = Date.now();
    const expiresAtMs = nowMs + ttlSeconds * 1000;
    await this.db.insert('auth_sessions', {
      id: crypto.randomUUID(),
      subject_type: 'customer',
      subject_id: customerId,
      token_hash: hashToken(token),
      expires_at: new Date(expiresAtMs).toISOString(),
      revoked: false,
    });
    return { token, customerId, createdAtMs: nowMs, expiresAtMs };
  }

  async findValidSession(token: string, nowMs = Date.now()): Promise<StoredSession | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'auth_sessions',
      `token_hash=eq.${encodeURIComponent(hashToken(token))}&subject_type=eq.customer&revoked=eq.false&limit=1`
    );
    const r = rows[0];
    if (!r) return null;
    const expiresAtMs = new Date(String(r.expires_at)).getTime();
    if (expiresAtMs <= nowMs) return null;
    return {
      token: String(r.token_hash),
      customerId: String(r.subject_id),
      createdAtMs: new Date(String(r.created_at ?? Date.now())).getTime(),
      expiresAtMs,
    };
  }

  async rotateSession(oldToken: string, customerId: string, ttlSeconds: number): Promise<StoredSession> {
    await this.deleteSession(oldToken);
    return this.createSession(customerId, ttlSeconds);
  }

  async deleteSession(token: string): Promise<void> {
    await this.db.update(
      'auth_sessions',
      `token_hash=eq.${encodeURIComponent(hashToken(token))}&subject_type=eq.customer`,
      { revoked: true }
    );
  }
}
