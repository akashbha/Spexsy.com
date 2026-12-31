-- Only the server may exchange a confirmed Auth identity for an application profile.
CREATE OR REPLACE FUNCTION public.resolve_verified_customer(p_user uuid, p_email text, p_name text)
RETURNS SETOF public.customers
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  normalized text := lower(btrim(p_email));
  profile public.customers%ROWTYPE;
  candidate uuid;
  verified_phone text;
BEGIN
  IF normalized IS NULL OR normalized = '' OR NOT EXISTS (
    SELECT 1 FROM auth.users WHERE id = p_user AND lower(btrim(email)) = normalized
      AND email_confirmed_at IS NOT NULL AND deleted_at IS NULL
  ) THEN RETURN; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(normalized, 29));
  -- Reject conflicting records, including case variants and inactive accounts.
  FOR profile IN SELECT * FROM public.customers
    WHERE auth_user_id = p_user OR lower(btrim(email)) = normalized
    ORDER BY id FOR UPDATE
  LOOP
    IF candidate IS NOT NULL OR profile.deleted_at IS NOT NULL
       OR profile.account_status IS DISTINCT FROM 'active'
       OR (profile.auth_user_id IS NOT NULL AND profile.auth_user_id <> p_user)
       OR lower(btrim(profile.email)) IS DISTINCT FROM normalized THEN RETURN; END IF;
    candidate := profile.id;
  END LOOP;
  IF candidate IS NULL THEN
    SELECT nullif(phone,'') INTO verified_phone FROM auth.users
      WHERE id=p_user AND phone_confirmed_at IS NOT NULL;
    INSERT INTO public.customers(auth_user_id,member_code,full_name,email,email_verified,mobile_number,mobile_verified,preferred_store_id)
    VALUES(p_user,'SPX-' || upper(left(replace(gen_random_uuid()::text,'-',''),8)),
      coalesce(nullif(left(btrim(p_name),120),''),split_part(normalized,'@',1)),
      normalized,true,verified_phone,verified_phone IS NOT NULL,'spexsy-kengeri') RETURNING id INTO candidate;
  ELSE
    UPDATE public.customers SET auth_user_id=p_user,email_verified=true,updated_at=now()
      WHERE id=candidate AND (auth_user_id IS NULL OR email_verified IS NOT TRUE);
  END IF;
  RETURN QUERY SELECT * FROM public.customers WHERE id=candidate AND auth_user_id=p_user;
END;
$$;
REVOKE ALL ON FUNCTION public.resolve_verified_customer(uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_verified_customer(uuid,text,text) TO service_role;
