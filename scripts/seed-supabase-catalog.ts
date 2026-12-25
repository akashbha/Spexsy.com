import fs from 'node:fs';
import path from 'node:path';
import { MemoryCatalogManagementRepository } from '../server/repositories/memory/MemoryCatalogManagementRepository.js';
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

  // 1. Seed default SPEXSY brand & spectacle categories
  const existingBrands = await db.select<Record<string, unknown>>('brands', 'select=id');
  if (!existingBrands.some((b) => String(b.id) === 'spexsy')) {
    await db.insert('brands', {
      id: 'spexsy',
      slug: 'spexsy',
      name: 'SPEXSY',
      is_active: true,
    });
    console.log('Seeded brand: spexsy');
  }

  const memCatalog = new MemoryCatalogManagementRepository();
  const spectacles = await memCatalog.listSpectacles(true);
  const existingCategories = await db.select<Record<string, unknown>>('product_categories', 'select=id');
  const existingCatIds = new Set(existingCategories.map((c) => String(c.id)));

  for (const spec of spectacles) {
    const catId = (spec.category || 'eyeglasses').toLowerCase();
    if (!existingCatIds.has(catId)) {
      await db.insert('product_categories', {
        id: catId,
        slug: catId.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        name: catId,
        description: `${catId} eyewear collection`,
        sort_order: existingCatIds.size + 1,
      });
      existingCatIds.add(catId);
    }
  }

  // 2. Seed spectacle products, variants & images idempotently
  const existingProducts = await db.select<Record<string, unknown>>('products', 'select=id');
  const existingProductIds = new Set(existingProducts.map((p) => String(p.id)));
  for (const spec of spectacles) {
    if (existingProductIds.has(spec.id)) continue;
    await db.insert('products', {
      id: spec.id,
      slug: spec.slug,
      name: spec.name,
      subtitle: spec.subtitle,
      category_id: (spec.category || 'eyeglasses').toLowerCase(),
      brand_id: 'spexsy',
      collections: spec.collections,
      shape: spec.shape,
      material: spec.material,
      weight_grams: spec.weightGrams,
      lens_mm: spec.dimensions.lensMm,
      bridge_mm: spec.dimensions.bridgeMm,
      temple_mm: spec.dimensions.templeMm,
      fit_size: spec.fitSize,
      face_shapes: spec.faceShapes,
      style_tags: spec.styleTags,
      usage_tags: spec.usageTags,
      lens_compatibility: spec.lensCompatibility,
      description: spec.description,
      care_note: spec.careNote,
      is_sample_product: true,
      is_featured: spec.featured,
      is_active: spec.publicationStatus === 'published',
    });

    for (let i = 0; i < spec.variants.length; i += 1) {
      const v = spec.variants[i];
      await db.insert('product_variants', {
        id: v.id,
        product_id: spec.id,
        color_name: v.name,
        color_hex: v.hex,
        color_family: v.colorFamily,
        sort_order: i,
        is_active: true,
      });
      if (v.image) {
        await db.insert('product_images', {
          product_id: spec.id,
          variant_id: v.id,
          image_url: v.image,
          alt_text: `${spec.name} - ${v.name}`,
          is_primary: i === 0,
          sort_order: i,
        });
      }
    }
    console.log(`Seeded spectacle: ${spec.slug}`);
  }

  // 3. Seed generic contact lens demonstration products & variants idempotently
  const memCl = new MemoryContactLensRepository();
  const clProducts = await memCl.listProducts({ includeUnpublished: true });
  const existingCl = await db.select<Record<string, unknown>>('contact_lens_products', 'select=id');
  const existingClIds = new Set(existingCl.map((p) => String(p.id)));
  for (const cl of clProducts) {
    if (existingClIds.has(cl.id)) continue;
    await db.insert('contact_lens_products', {
      id: cl.id,
      slug: cl.slug,
      name: cl.name,
      category_id: cl.categoryId,
      brand_id: cl.brandId ?? null,
      description: cl.description,
      product_type: cl.productType,
      replacement_schedule: cl.replacementSchedule,
      pack_size: cl.packSize,
      selling_price_paise: cl.sellingPricePaise,
      mrp_paise: cl.mrpPaise ?? null,
      featured: cl.featured,
      status: cl.status,
    });
    for (const v of cl.variants) {
      await db.insert('contact_lens_variants', {
        id: v.id,
        product_id: cl.id,
        sku: v.sku,
        label: v.label,
        pack_size: v.packSize,
        selling_price_paise: v.sellingPricePaise,
        mrp_paise: v.mrpPaise ?? null,
        active: v.active,
        stock_on_hand: 0,
        reserved_quantity: 0,
      });
    }
    console.log(`Seeded contact lens demo product: ${cl.slug}`);
  }

  console.log('Catalog initialization complete.');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
