import type { PublicStore } from '../../../shared/contracts/api.js';
import type { StoreRepository } from '../interfaces/index.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseStoreRepository implements StoreRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  private map(row: Record<string, unknown>, availableServiceIds: string[]): PublicStore {
    const lat = Number(row.latitude ?? 12.9177);
    const lng = Number(row.longitude ?? 77.4833);
    const defaultMapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    return {
      id: String(row.id),
      slug: String(row.slug ?? row.id),
      name: String(row.name ?? ''),
      locality: String(row.locality ?? ''),
      city: String(row.city ?? 'Bengaluru'),
      verificationStatus:
        row.verification_status === 'verified' ? 'verified' : 'provisional',
      addressText: String(row.address_text ?? ''),
      hoursText: String(row.hours_text ?? ''),
      phoneText: String(row.phone_text ?? ''),
      directionsNote: '',
      googleMapsUrl: row.google_maps_url ? String(row.google_maps_url) : defaultMapsUrl,
      coordinates: {
        lat,
        lng,
        provisional: row.verification_status !== 'verified',
      },
      deliveryRadiusKm: Number(row.delivery_radius_km ?? 4),
      availableServiceIds,
      optometryNote: '',
    };
  }

  private async listActiveServiceIds(): Promise<string[]> {
    const rows = await this.db.select<{ id?: string }>(
      'appointment_services',
      'select=id&is_active=eq.true&order=sort_order.asc'
    );
    return rows.map((r) => String(r.id ?? '')).filter(Boolean);
  }

  async listStores(): Promise<PublicStore[]> {
    const [rows, serviceIds] = await Promise.all([
      this.db.select<Record<string, unknown>>('store_configurations', 'order=name.asc'),
      this.listActiveServiceIds(),
    ]);
    return rows.map((r) => this.map(r, serviceIds));
  }

  async findStoreBySlug(slug: string): Promise<PublicStore | null> {
    const [rows, serviceIds] = await Promise.all([
      this.db.select<Record<string, unknown>>(
        'store_configurations',
        `slug=eq.${encodeURIComponent(slug)}&limit=1`
      ),
      this.listActiveServiceIds(),
    ]);
    return rows[0] ? this.map(rows[0], serviceIds) : null;
  }
}
