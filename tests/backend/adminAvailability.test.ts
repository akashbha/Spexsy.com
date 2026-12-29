import { afterEach, expect, it, vi } from 'vitest';
import { SupabaseCatalogManagementRepository } from '../../server/repositories/supabase/SupabaseCatalogManagementRepository.js';
import { SupabaseRestClient } from '../../server/repositories/supabase/supabaseClient.js';

afterEach(() => { vi.unstubAllGlobals(); });

it('writes the selected variant and branch and reads the stored status back', async () => {
  const db = new SupabaseRestClient({ url: 'https://example.invalid', serviceRoleKey: 'test', publishableKey: 'test' });
  const repo = new SupabaseCatalogManagementRepository(db);
  const tables: Record<string, unknown[]> = {
    products: [{ id: 'frame', is_active: true }],
    product_variants: [{ product_id: 'frame', id: 'a' }, { product_id: 'frame', id: 'b' }],
    product_images: [],
    store_product_availability: [],
  };
  const writes: unknown[] = [];
  vi.stubGlobal('fetch', async (url: string | URL, init: RequestInit) => {
    const target = new URL(url);
    const table = target.pathname.split('/').pop()!;
    if (init.method === 'POST') {
      expect(table).toBe('store_product_availability');
      expect(target.searchParams.get('on_conflict')).toBe('store_id,product_id,variant_id');
      expect(new Headers(init.headers).get('Prefer')).toContain('resolution=merge-duplicates');
      const row = JSON.parse(String(init.body));
      writes.push(row);
      tables[table] = [row];
    }
    return Response.json(tables[table]);
  });
  const store = 'spexsy-mallathalli';
  expect(await repo.setSpectacleAvailability('frame', store, 'missing', 'available')).toBeNull();
  for (const status of ['available', 'unavailable'] as const) {
    await repo.setSpectacleAvailability('frame', store, 'b', status);
    expect((await repo.listSpectacles())[0].storeAvailability[store]).toEqual({ b: status });
  }
  expect(writes).toEqual(['in_store', 'out_of_stock'].map(availability_status =>
    expect.objectContaining({ store_id: store, product_id: 'frame', variant_id: 'b', availability_status })
  ));
});
