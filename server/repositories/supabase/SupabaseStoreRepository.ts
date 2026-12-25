import type { PublicStore } from '../../../shared/contracts/api.js';
import type { StoreRepository } from '../interfaces/index.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseStoreRepository implements StoreRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  private map(row: Record<string, unknown>): PublicStore {
    const lat = Number(row.latitude ?? 12.9177);
    const lng = Number(row.longitude ?? 77.4833);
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
      googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
      coordinates: {
        lat,
        lng,
        provisional: row.verification_status !== 'verified',
      },
      deliveryRadiusKm: Number(row.delivery_radius_km ?? 4),
      availableServiceIds: [],
      optometryNote: '',
    };
  }

  async listStores(): Promise<PublicStore[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'store_configurations',
      'order=name.asc'
    );
    return rows.map((r) => this.map(r));
  }

  async findStoreBySlug(slug: string): Promise<PublicStore | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'store_configurations',
      `slug=eq.${encodeURIComponent(slug)}&limit=1`
    );
    return rows[0] ? this.map(rows[0]) : null;
  }
}
