-- Phase 4.5: Supabase Cloud Storage Buckets & RLS Policies
-- Forward-only migration for spexsy-dev

-- 1. Public product-images bucket (spectacles & contact lenses)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Private prescriptions bucket (PDF, JPG, PNG, WebP)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'prescriptions',
  'prescriptions',
  false,
  10485760,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3. Storage RLS Policies
-- product-images: public read, service_role write/update/delete
DROP POLICY IF EXISTS "Public read product-images" ON storage.objects;
CREATE POLICY "Public read product-images"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Service role manage product-images" ON storage.objects;
CREATE POLICY "Service role manage product-images"
ON storage.objects FOR ALL
TO service_role
USING (bucket_id = 'product-images')
WITH CHECK (bucket_id = 'product-images');

-- prescriptions: strictly private, service_role only (backend issues short-lived signed URLs)
DROP POLICY IF EXISTS "Service role manage prescriptions" ON storage.objects;
CREATE POLICY "Service role manage prescriptions"
ON storage.objects FOR ALL
TO service_role
USING (bucket_id = 'prescriptions')
WITH CHECK (bucket_id = 'prescriptions');
