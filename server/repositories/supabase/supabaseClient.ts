import { SlotUnavailableError } from '../../errors/AppError.js';

async function checkSlotConflict(response: Response) {
  const failure = await response.json().catch(() => null) as { code?: string; message?: string } | null;
  if ((failure?.code === '23514' && failure.message === 'Studio slot unavailable') ||
      (failure?.code === 'P0001' && /^(Slot capacity .* reached for |Slot .* is blocked|Store .* is closed on )/.test(failure.message ?? ''))) {
    throw new SlotUnavailableError();
  }
}

/**
 * Server-side Supabase REST/PostgREST client.
 * Never import or expose this in frontend bundles.
 */
export class SupabaseRpcError extends Error {
  constructor(
    public readonly fnName: string,
    public readonly status: number,
    message: string,
    public readonly code?: string,
    public readonly details?: string,
    public readonly hint?: string
  ) {
    super(message);
    this.name = 'SupabaseRpcError';
  }
}

export interface SupabaseServerConfig {
  url: string;
  serviceRoleKey: string;
  publishableKey: string;
}

export function getSupabaseServerConfig(): SupabaseServerConfig {
  const url = process.env.SUPABASE_URL?.trim() || '';
  const serviceRoleKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    '';
  const publishableKey =
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    '';
  if (!url || !serviceRoleKey) {
    throw new Error(
      'SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) are required when DATA_PROVIDER="supabase".'
    );
  }
  return { url, serviceRoleKey, publishableKey };
}

export class SupabaseRestClient {
  private readonly baseUrl: string;
  private readonly headers: Record<string, string>;

  constructor(config = getSupabaseServerConfig()) {
    this.baseUrl = `${config.url.replace(/\/$/, '')}/rest/v1`;
    const isJwt = config.serviceRoleKey.split('.').length === 3;
    this.headers = {
      apikey: config.serviceRoleKey,
      ...(isJwt ? { Authorization: `Bearer ${config.serviceRoleKey}` } : {}),
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    };
  }

  async select<T>(table: string, query = ''): Promise<T[]> {
    const res = await fetch(`${this.baseUrl}/${table}${query ? `?${query}` : ''}`, {
      method: 'GET',
      headers: this.headers,
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      throw new Error(`Supabase SELECT ${table} failed (${res.status})`);
    }
    return (await res.json()) as T[];
  }

  async insert<T>(table: string, payload: unknown, conflictColumns?: string): Promise<T[]> {
    const url = new URL(`${this.baseUrl}/${table}`);
    if (conflictColumns) url.searchParams.set('on_conflict', conflictColumns);
    const res = await fetch(url, {
      method: 'POST',
      headers: conflictColumns
        ? { ...this.headers, Prefer: 'resolution=merge-duplicates,return=representation' }
        : this.headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      throw new Error(`Supabase INSERT ${table} failed (${res.status})`);
    }
    return (await res.json()) as T[];
  }

  async update<T>(table: string, query: string, payload: unknown): Promise<T[]> {
    if (!query.trim()) {
      throw new Error(`Unfiltered UPDATE on ${table} is not permitted.`);
    }
    const res = await fetch(`${this.baseUrl}/${table}?${query}`, {
      method: 'PATCH',
      headers: this.headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      if (table === 'appointments') await checkSlotConflict(res);
      throw new Error(`Supabase UPDATE ${table} failed (${res.status})`);
    }
    return (await res.json()) as T[];
  }

  async delete(table: string, query: string): Promise<void> {
    if (!query.trim()) {
      throw new Error(`Unfiltered DELETE on ${table} is not permitted.`);
    }
    const res = await fetch(`${this.baseUrl}/${table}?${query}`, {
      method: 'DELETE',
      headers: this.headers,
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      throw new Error(`Supabase DELETE ${table} failed (${res.status})`);
    }
  }

  async rpc<T>(fnName: string, params: Record<string, unknown> = {}): Promise<T> {
    const res = await fetch(`${this.baseUrl}/rpc/${fnName}`, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      if (fnName === 'book_appointment_atomic') await checkSlotConflict(res);
      let errBody: { code?: string; message?: string; details?: string; hint?: string } = {};
      try {
        const text = await res.text();
        if (text.trim()) errBody = JSON.parse(text) as typeof errBody;
      } catch {
        // Ignore non-JSON error body
      }
      throw new SupabaseRpcError(
        fnName,
        res.status,
        errBody.message || `Supabase RPC ${fnName} failed (${res.status})`,
        errBody.code,
        errBody.details,
        errBody.hint
      );
    }
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    if (!text.trim()) return undefined as T;
    return JSON.parse(text) as T;
  }
}
