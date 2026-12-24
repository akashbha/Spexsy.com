-- =============================================================================
-- SPEXSY — Beyond Vision
-- Migration: 003_stores_and_catalog.sql
-- Purpose: Store Hours, Holidays/Closures, Offline-First Product Catalog,
--          Variants, Images, Store Availability, and Customer Wishlists.
-- Note: Preserves offline-first eyewear model (no public frame pricing/cart).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Extend store_configurations for Verified Store Metadata & Configurable Radius
--    Note: 001 sets delivery_radius_km DEFAULT 3.00; frontend storesData.ts
--    currently uses 5 km. Keep per-store configurable pending client sign-off.
-- -----------------------------------------------------------------------------
ALTER TABLE store_configurations
  ADD COLUMN IF NOT EXISTS state TEXT NOT NULL DEFAULT 'Karnataka',
  ADD COLUMN IF NOT EXISTS postal_code TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_number TEXT,
  ADD COLUMN IF NOT EXISTS google_maps_url TEXT,
  ADD COLUMN IF NOT EXISTS google_place_id TEXT,
  ADD COLUMN IF NOT EXISTS parking_info TEXT,
  ADD COLUMN IF NOT EXISTS transport_info TEXT,
  ADD COLUMN IF NOT EXISTS tour_video_url TEXT,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS store_operating_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id TEXT NOT NULL REFERENCES store_configurations(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sun..6=Sat
  opens_at TIME,
  closes_at TIME,
  is_closed BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT uq_store_operating_hours UNIQUE (store_id, day_of_week),
  CONSTRAINT chk_store_hours_valid CHECK (
    is_closed = TRUE OR (opens_at IS NOT NULL AND closes_at IS NOT NULL AND closes_at > opens_at)
  )
);

CREATE TABLE IF NOT EXISTS store_holidays_and_closures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id TEXT NOT NULL REFERENCES store_configurations(id) ON DELETE CASCADE,
  closure_date DATE NOT NULL,
  end_date DATE,
  closure_type TEXT NOT NULL DEFAULT 'holiday'
    CHECK (closure_type IN ('holiday', 'temporary_closure', 'maintenance')),
  reason TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_closure_dates CHECK (end_date IS NULL OR end_date >= closure_date)
);

CREATE INDEX IF NOT EXISTS idx_store_closures_lookup ON store_holidays_and_closures(store_id, closure_date) WHERE is_active = TRUE;

-- -----------------------------------------------------------------------------
-- 2. Product Catalog (Offline Discovery — No Public Frame Pricing/Checkout)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS product_categories (
  id TEXT PRIMARY KEY CHECK (id IN ('eyeglasses', 'sunglasses', 'computer', 'kids')),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO product_categories (id, slug, name, sort_order) VALUES
  ('eyeglasses', 'eyeglasses', 'Eyeglasses', 1),
  ('sunglasses', 'sunglasses', 'Sunglasses', 2),
  ('computer', 'computer-glasses', 'Computer', 3),
  ('kids', 'kids-eyewear', 'Kids', 4)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS brands (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO brands (id, slug, name) VALUES
  ('spexsy', 'spexsy', 'SPEXSY')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES product_categories(id),
  brand_id TEXT NOT NULL DEFAULT 'spexsy' REFERENCES brands(id),
  collections TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  shape TEXT NOT NULL CHECK (shape IN ('Geometric', 'Round', 'Cat-Eye', 'Square', 'Oversized', 'Rectangle')),
  material TEXT NOT NULL CHECK (material IN ('Bio-Acetate', 'Beta-Titanium', 'Mixed Acetate & Metal', 'Flexible TR-90')),
  weight_grams SMALLINT CHECK (weight_grams > 0),
  lens_mm SMALLINT CHECK (lens_mm > 0),
  bridge_mm SMALLINT CHECK (bridge_mm > 0),
  temple_mm SMALLINT CHECK (temple_mm > 0),
  fit_size TEXT NOT NULL CHECK (fit_size IN ('Kids', 'Narrow', 'Medium', 'Wide')),
  face_shapes TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  style_tags TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  usage_tags TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  lens_compatibility TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  description TEXT NOT NULL,
  care_note TEXT NOT NULL,
  is_sample_product BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_active_cat ON products(category_id, is_featured) WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  color_name TEXT NOT NULL,
  color_hex TEXT NOT NULL,
  color_family TEXT NOT NULL CHECK (color_family IN ('Cobalt', 'Amber', 'Coral', 'Mint', 'Gold', 'Obsidian')),
  tint_overlay TEXT,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_product_variants_product ON product_variants(product_id) WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id TEXT REFERENCES product_variants(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  alt_text TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order SMALLINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_product_images_product ON product_images(product_id, sort_order);

CREATE TABLE IF NOT EXISTS store_product_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id TEXT NOT NULL REFERENCES store_configurations(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id TEXT REFERENCES product_variants(id) ON DELETE CASCADE,
  availability_status TEXT NOT NULL DEFAULT 'in_store'
    CHECK (availability_status IN ('in_store', 'request_only', 'out_of_stock')),
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_store_product_avail UNIQUE NULLS NOT DISTINCT (store_id, product_id, variant_id)
);

CREATE TABLE IF NOT EXISTS customer_wishlists (
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (customer_id, product_id)
);

-- Enable RLS immediately
ALTER TABLE store_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_operating_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_holidays_and_closures ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_product_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_wishlists ENABLE ROW LEVEL SECURITY;
