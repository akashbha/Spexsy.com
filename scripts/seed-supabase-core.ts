import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { INITIAL_STUDIOS } from '../src/data/storesData.js';
import { MemoryContactLensRepository } from '../server/repositories/memory/MemoryContactLensRepository.js';
import { SupabaseRestClient } from '../server/repositories/supabase/supabaseClient.js';

function loadEnvLocal() {
  const filePath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvLocal();

async function main() {
  const db = new SupabaseRestClient();

  // 1. Seed store_configurations (Kengeri & Mallathalli)
  const existingStores = await db.select<Record<string, unknown>>('store_configurations', 'select=id');
  const existingStoreIds = new Set(existingStores.map((s) => String(s.id)));
  for (const studio of INITIAL_STUDIOS) {
    if (existingStoreIds.has(studio.id)) continue;
    await db.insert('store_configurations', {
      id: studio.id,
      slug: studio.slug,
      name: studio.name,
      locality: studio.locality,
      city: studio.city,
      verification_status: studio.verificationStatus,
      address_text: studio.addressText,
      hours_text: studio.hoursText,
      phone_text: studio.phoneText,
      latitude: studio.coordinates.lat,
      longitude: studio.coordinates.lng,
      delivery_radius_km: 4.0,
      local_delivery_enabled: true,
      store_pickup_enabled: true,
    });
    console.log(`Seeded store_configurations: ${studio.id}`);
  }

  // 2. Seed authorized dev admin into staff_users ONLY in non-production spexsy-dev
  const isDevProject = (process.env.SUPABASE_URL || '').includes('ggqfviueficjugfatora');
  const devAdminPath = path.resolve(process.cwd(), '.local-dev-admin.json');
  if (process.env.APP_ENV !== 'production' && isDevProject && fs.existsSync(devAdminPath)) {
    const devAdmin = JSON.parse(fs.readFileSync(devAdminPath, 'utf8')) as {
      email?: string;
      authUserId?: string;
      fullName?: string;
    };
    if (devAdmin.email && devAdmin.authUserId) {
      const existingStaff = await db.select<Record<string, unknown>>(
        'staff_users',
        `email=eq.${encodeURIComponent(devAdmin.email.toLowerCase())}&limit=1`
      );
      if (existingStaff.length === 0) {
        await db.insert('staff_users', {
          id: crypto.randomUUID(),
          auth_user_id: devAdmin.authUserId,
          staff_code: 'SPX-ADM-001',
          full_name: devAdmin.fullName || 'SPEXSY Administrator',
          email: devAdmin.email.toLowerCase(),
          role_id: 'admin',
          is_active: true,
          is_super_admin: true,
        });
        console.log(`Seeded staff_users admin: ${devAdmin.email}`);
      }
    }
  }

  // 3. Seed contact_lens_categories
  const memCl = new MemoryContactLensRepository();
  const categories = await memCl.listCategories(true);
  const existingCats = await db.select<Record<string, unknown>>('contact_lens_categories', 'select=id');
  const existingCatIds = new Set(existingCats.map((c) => String(c.id)));
  for (const cat of categories) {
    if (existingCatIds.has(cat.id)) continue;
    await db.insert('contact_lens_categories', {
      id: cat.id,
      slug: cat.slug,
      name: cat.name,
      replacement_schedule: cat.slug.replace(/-/g, '_'),
      summary: cat.description || cat.name,
      care_guidance: 'Follow optometrist guidance and lens hygiene instructions.',
      enabled: cat.active,
      sort_order: cat.sortOrder,
    });
    console.log(`Seeded contact_lens_categories: ${cat.id}`);
  }

  // 4. Seed store_delivery_configs (4 km default radius)
  const existingDelivery = await db.select<Record<string, unknown>>(
    'store_delivery_configs',
    'select=store_id'
  );
  const existingDeliveryIds = new Set(existingDelivery.map((d) => String(d.store_id)));
  for (const studio of INITIAL_STUDIOS) {
    const shortStoreId = studio.id === 'spexsy-kengeri' ? 'kengeri' : 'mallathalli';
    if (existingDeliveryIds.has(shortStoreId)) continue;
    await db.insert('store_delivery_configs', {
      store_id: shortStoreId,
      store_name: studio.name,
      latitude: studio.coordinates.lat,
      longitude: studio.coordinates.lng,
      delivery_enabled: true,
      radius_km: 4.0,
      delivery_charge_paise: 0,
      min_order_paise: 0,
      pickup_enabled: true,
      special_delivery_enabled: true,
    });
    console.log(`Seeded store_delivery_configs: ${shortStoreId}`);
  }

  console.log('Core Supabase initialization complete.');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
