import type { StoreRepository } from '../interfaces/index.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseStoreRepository implements StoreRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  async listStores() {
    return this.db.select('stores', 'order=name.asc') as never;
  }

  async findStoreBySlug(slug: string) {
    const rows = await this.db.select('stores', `slug=eq.${encodeURIComponent(slug)}&limit=1`);
    return (rows[0] ?? null) as never;
  }
}
