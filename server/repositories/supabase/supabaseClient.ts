/**
 * Server-side Supabase REST/PostgREST client.
 * Never import or expose this in frontend bundles.
 */
export interface SupabaseServerConfig {
  url: string;
  serviceRoleKey: string;
}

export function getSupabaseServerConfig(): SupabaseServerConfig {
  const url = process.env.SUPABASE_URL?.trim() || '';
  const serviceRoleKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    '';
  if (!url || !serviceRoleKey) {
    throw new Error(
      'SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) are required when DATA_PROVIDER="supabase".'
    );
  }
  return { url, serviceRoleKey };
}

export class SupabaseRestClient {
  private readonly baseUrl: string;
  private readonly headers: Record<string, string>;

  constructor(config = getSupabaseServerConfig()) {
    this.baseUrl = `${config.url.replace(/\/$/, '')}/rest/v1`;
    this.headers = {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    };
  }

  async select<T>(table: string, query = ''): Promise<T[]> {
    const res = await fetch(`${this.baseUrl}/${table}${query ? `?${query}` : ''}`, {
      method: 'GET',
      headers: this.headers,
    });
    if (!res.ok) {
      throw new Error(`Supabase SELECT ${table} failed (${res.status}): ${await res.text()}`);
    }
    return (await res.json()) as T[];
  }

  async insert<T>(table: string, payload: unknown): Promise<T[]> {
    const res = await fetch(`${this.baseUrl}/${table}`, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(`Supabase INSERT ${table} failed (${res.status}): ${await res.text()}`);
    }
    return (await res.json()) as T[];
  }

  async update<T>(table: string, query: string, payload: unknown): Promise<T[]> {
    const res = await fetch(`${this.baseUrl}/${table}?${query}`, {
      method: 'PATCH',
      headers: this.headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(`Supabase UPDATE ${table} failed (${res.status}): ${await res.text()}`);
    }
    return (await res.json()) as T[];
  }

  async delete(table: string, query: string): Promise<void> {
    const res = await fetch(`${this.baseUrl}/${table}?${query}`, {
      method: 'DELETE',
      headers: this.headers,
    });
    if (!res.ok) {
      throw new Error(`Supabase DELETE ${table} failed (${res.status}): ${await res.text()}`);
    }
  }

  async rpc<T>(fnName: string, params: Record<string, unknown> = {}): Promise<T> {
    const res = await fetch(`${this.baseUrl}/rpc/${fnName}`, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      throw new Error(`Supabase RPC ${fnName} failed (${res.status}): ${await res.text()}`);
    }
    return (await res.json()) as T;
  }
}
