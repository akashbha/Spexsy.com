import { randomBytes } from 'node:crypto';
import type { SessionRepository, StoredSession } from '../interfaces/SessionRepository.js';

export class MemorySessionRepository implements SessionRepository {
  private readonly sessions = new Map<string, StoredSession>();

  async createSession(customerId: string, ttlSeconds: number): Promise<StoredSession> {
    const now = Date.now();
    const token = randomBytes(32).toString('base64url');
    const session: StoredSession = {
      token,
      customerId,
      createdAtMs: now,
      expiresAtMs: now + ttlSeconds * 1000,
    };
    this.sessions.set(token, session);
    return session;
  }

  async findValidSession(token: string, nowMs: number = Date.now()): Promise<StoredSession | null> {
    if (!token) return null;
    const session = this.sessions.get(token);
    if (!session) return null;
    if (nowMs >= session.expiresAtMs) {
      this.sessions.delete(token);
      return null;
    }
    return session;
  }

  async rotateSession(
    oldToken: string,
    customerId: string,
    ttlSeconds: number
  ): Promise<StoredSession> {
    if (oldToken) {
      this.sessions.delete(oldToken);
    }
    return this.createSession(customerId, ttlSeconds);
  }

  async deleteSession(token: string): Promise<void> {
    if (token) {
      this.sessions.delete(token);
    }
  }
}
