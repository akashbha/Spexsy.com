import type { ProductRepository } from '../interfaces/index.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseProductRepository implements ProductRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  async queryProducts(_query: unknown) {
    const items = await this.db.select('products', 'status=eq.PUBLISHED&order=created_at.desc');
    return { items, total: items.length, page: 1, limit: items.length || 20 } as never;
  }

  async findProductBySlug(slug: string) {
    const rows = await this.db.select(
      'products',
      `slug=eq.${encodeURIComponent(slug)}&status=eq.PUBLISHED&limit=1`
    );
    return (rows[0] ?? null) as never;
  }

  async findRelatedProducts(slug: string, limit = 4) {
    return this.db.select(
      'products',
      `slug=neq.${encodeURIComponent(slug)}&status=eq.PUBLISHED&limit=${limit}`
    ) as never;
  }

  async listCollections() {
    return this.db.select('spectacle_categories', 'order=sort_order.asc') as never;
  }
}
