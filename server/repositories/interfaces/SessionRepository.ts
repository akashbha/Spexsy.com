export interface StoredSession {
  token: string;
  customerId: string;
  createdAtMs: number;
  expiresAtMs: number;
}

export interface SessionRepository {
  createSession(customerId: string, ttlSeconds: number): Promise<StoredSession>;
  findValidSession(token: string, nowMs?: number): Promise<StoredSession | null>;
  rotateSession(oldToken: string, customerId: string, ttlSeconds: number): Promise<StoredSession>;
  deleteSession(token: string): Promise<void>;
}
