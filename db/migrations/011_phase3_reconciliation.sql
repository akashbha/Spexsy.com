-- =============================================================================
-- SPEXSY — Migration 011: Phase 3 Reconciliation (Contact Lenses, Cart,
-- Delivery, Orders, Loyalty, Care)
-- Forward-only migration; preserves 001-010 unchanged.
-- =============================================================================

-- 1. Contact Lens Catalog & Centralized SKU Inventory
CREATE TABLE IF NOT EXISTS contact_lens_categories (
  id text PRIMARY KEY,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS contact_lens_products (
  id text PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  category_id text NOT NULL REFERENCES contact_lens_categories(id),
  brand_id text,
  description text NOT NULL,
  product_type text NOT NULL,
  replacement_schedule text NOT NULL,
  pack_size text NOT NULL,
  selling_price_paise integer NOT NULL CHECK (selling_price_paise > 0),
  mrp_paise integer CHECK (mrp_paise IS NULL OR mrp_paise > 0),
  featured boolean NOT NULL DEFAULT false,
  status text NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contact_lens_variants (
  id text PRIMARY KEY,
  product_id text NOT NULL REFERENCES contact_lens_products(id) ON DELETE CASCADE,
  sku text NOT NULL UNIQUE,
  label text NOT NULL,
  pack_size text NOT NULL,
  lens_colour text,
  sphere_power text,
  cylinder_power text,
  axis text,
  add_power text,
  base_curve text,
  diameter text,
  selling_price_paise integer NOT NULL CHECK (selling_price_paise > 0),
  mrp_paise integer CHECK (mrp_paise IS NULL OR mrp_paise > 0),
  active boolean NOT NULL DEFAULT true,
  stock_on_hand integer NOT NULL DEFAULT 0 CHECK (stock_on_hand >= 0),
  reserved_quantity integer NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  low_stock_threshold integer NOT NULL DEFAULT 10 CHECK (low_stock_threshold >= 0),
  manual_unavailable boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contact_lens_inventory_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text NOT NULL REFERENCES contact_lens_variants(sku),
  delta integer NOT NULL,
  reason text NOT NULL,
  note text,
  acted_by_staff_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Customer Shopping Cart
CREATE TABLE IF NOT EXISTS customer_cart_items (
  id text PRIMARY KEY,
  customer_id text NOT NULL,
  product_id text NOT NULL REFERENCES contact_lens_products(id),
  variant_id text NOT NULL REFERENCES contact_lens_variants(id),
  eye_selection text NOT NULL CHECK (eye_selection IN ('both', 'left', 'right', 'none')),
  prescription_summary text,
  quantity integer NOT NULL CHECK (quantity > 0),
  saved_unit_price_paise integer NOT NULL CHECK (saved_unit_price_paise > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Store Delivery Configuration & Special Delivery Requests
CREATE TABLE IF NOT EXISTS store_delivery_configs (
  store_id text PRIMARY KEY CHECK (store_id IN ('kengeri', 'mallathalli')),
  store_name text NOT NULL,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  delivery_enabled boolean NOT NULL DEFAULT true,
  radius_km double precision NOT NULL DEFAULT 4 CHECK (radius_km > 0),
  delivery_charge_paise integer NOT NULL DEFAULT 0 CHECK (delivery_charge_paise >= 0),
  min_order_paise integer NOT NULL DEFAULT 0 CHECK (min_order_paise >= 0),
  pickup_enabled boolean NOT NULL DEFAULT true,
  special_delivery_enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS special_delivery_requests (
  id text PRIMARY KEY,
  reference text NOT NULL UNIQUE,
  customer_id text NOT NULL,
  delivery_address text NOT NULL,
  latitude double precision,
  longitude double precision,
  distance_km double precision,
  preferred_store_id text NOT NULL CHECK (preferred_store_id IN ('kengeri', 'mallathalli')),
  assigned_store_id text CHECK (assigned_store_id IN ('kengeri', 'mallathalli')),
  custom_delivery_charge_paise integer CHECK (custom_delivery_charge_paise >= 0),
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Contact Lens Orders
CREATE TABLE IF NOT EXISTS contact_lens_orders (
  id text PRIMARY KEY,
  reference text NOT NULL UNIQUE,
  customer_id text NOT NULL,
  assigned_store_id text NOT NULL CHECK (assigned_store_id IN ('kengeri', 'mallathalli')),
  fulfilment_method text NOT NULL,
  delivery_address text,
  special_delivery_request_id text REFERENCES special_delivery_requests(id),
  subtotal_paise integer NOT NULL CHECK (subtotal_paise >= 0),
  delivery_charge_paise integer NOT NULL DEFAULT 0 CHECK (delivery_charge_paise >= 0),
  total_payable_paise integer NOT NULL CHECK (total_payable_paise >= 0),
  payment_method text NOT NULL CHECK (payment_method IN ('RAZORPAY', 'COD', 'PAY_AT_STORE')),
  payment_status text NOT NULL,
  order_status text NOT NULL,
  provider_order_id text,
  provider_payment_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contact_lens_order_items (
  id text PRIMARY KEY,
  order_id text NOT NULL REFERENCES contact_lens_orders(id) ON DELETE CASCADE,
  product_id text NOT NULL,
  variant_id text NOT NULL,
  sku text NOT NULL,
  product_name text NOT NULL,
  variant_label text NOT NULL,
  pack_size text NOT NULL,
  eye_selection text NOT NULL,
  prescription_summary text,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price_paise integer NOT NULL CHECK (unit_price_paise > 0),
  line_subtotal_paise integer NOT NULL CHECK (line_subtotal_paise > 0)
);

-- 5. Enable RLS on all new tables
ALTER TABLE contact_lens_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_lens_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_lens_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_lens_inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_delivery_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE special_delivery_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_lens_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_lens_order_items ENABLE ROW LEVEL SECURITY;
