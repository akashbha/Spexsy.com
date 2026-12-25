-- =============================================================================
-- SPEXSY — Migration 012: Final Schema Reconciliation & Security Grants
-- Forward-only migration; preserves 001-011 unchanged.
-- =============================================================================

-- 1. Case-insensitive SKU uniqueness and reserved <= stock_on_hand constraint
CREATE UNIQUE INDEX IF NOT EXISTS idx_cl_variants_sku_lower
  ON contact_lens_variants (lower(sku));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_cl_variants_reserved_le_stock'
  ) THEN
    ALTER TABLE contact_lens_variants
      ADD CONSTRAINT chk_cl_variants_reserved_le_stock
      CHECK (reserved_quantity <= stock_on_hand);
  END IF;
END $$;

-- 2. Contact lens product images JSONB & batches/order history tables
ALTER TABLE contact_lens_products
  ADD COLUMN IF NOT EXISTS images jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS contact_lens_batches (
  id text PRIMARY KEY,
  sku text NOT NULL REFERENCES contact_lens_variants(sku),
  batch_number text NOT NULL,
  expiry_date_ist date NOT NULL,
  quantity integer NOT NULL CHECK (quantity >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contact_lens_order_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id text NOT NULL REFERENCES contact_lens_orders(id) ON DELETE CASCADE,
  status text NOT NULL,
  note text,
  acted_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  key text PRIMARY KEY,
  scope text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE contact_lens_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_lens_order_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_keys ENABLE ROW LEVEL SECURITY;

-- 3. Explicit least-privilege grants for backend service_role
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;
