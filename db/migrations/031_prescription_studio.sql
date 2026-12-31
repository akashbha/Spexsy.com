-- A null studio means a legacy record without a confirmed assignment.
ALTER TABLE public.customer_prescriptions
  ADD COLUMN IF NOT EXISTS store_id text REFERENCES public.store_configurations(id);
CREATE INDEX IF NOT EXISTS idx_customer_prescriptions_store_created
  ON public.customer_prescriptions(store_id,created_at DESC);
