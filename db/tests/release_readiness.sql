-- Run only on a development database. Fixtures roll back on success.
BEGIN;
DO $$
DECLARE
  uid uuid := gen_random_uuid();
  addr text := uid::text || '@example.invalid';
  cid uuid;
  k text := 'spexsy-kengeri';
  d date := current_date + 31;
BEGIN
  INSERT INTO auth.users(id,email,email_confirmed_at) VALUES(uid,addr,now());
  INSERT INTO customers(member_code,email,full_name,preferred_store_id)
    VALUES('QA-' || uid::text,upper(addr),'Original',k) RETURNING id INTO cid;
  IF NOT EXISTS(SELECT FROM resolve_verified_customer(uid,addr,'Change') WHERE id=cid AND full_name='Original' AND auth_user_id=uid)
    OR NOT EXISTS(SELECT FROM resolve_verified_customer(uid,addr,'Change') WHERE id=cid) THEN RAISE EXCEPTION 'Identity mismatch'; END IF;
  IF EXISTS(SELECT FROM resolve_verified_customer(uid,'other@example.invalid','Wrong')) THEN RAISE EXCEPTION 'Conflict accepted'; END IF;
  INSERT INTO customers(member_code,email,full_name,preferred_store_id)
    VALUES('QA2-' || uid::text,addr,'Ambiguous',k);
  IF EXISTS (SELECT FROM resolve_verified_customer(uid,addr,'Wrong')) THEN RAISE EXCEPTION 'Ambiguous login allowed'; END IF;
  INSERT INTO customer_prescriptions(id,customer_id,store_id,status) VALUES(uid::text,cid::text,k,'SUBMITTED');
  IF EXISTS(SELECT FROM customer_prescriptions WHERE customer_id=cid::text AND store_id='spexsy-mallathalli')
    OR NOT EXISTS(SELECT FROM customer_prescriptions WHERE customer_id=cid::text AND store_id=k) THEN RAISE EXCEPTION 'Studio assignment'; END IF;
  INSERT INTO customer_saved_addresses(customer_id,recipient_name,contact_number,address_line,locality,pin_code,is_default)
    VALUES(cid,'QA','0000000000','Test','Kengeri','560060',true);
  INSERT INTO birthday_privileges(customer_id,benefit_year,birth_month,reference_code,status,store_id)
    VALUES(cid,2027,1,uid::text,'claimed',k);
  UPDATE birthday_privileges SET status='redeemed',redeemed_store_id=k WHERE customer_id=cid AND status='claimed';
  IF NOT FOUND THEN RAISE EXCEPTION 'Redemption missing'; END IF;
  IF EXISTS(SELECT FROM branch_slots(k,d) WHERE label='10:30 AM') OR NOT EXISTS(
    SELECT FROM branch_slots('spexsy-mallathalli',d) WHERE label='10:30 AM' AND remaining=1) THEN RAISE EXCEPTION 'Opening hours'; END IF;
  PERFORM book_appointment_atomic(cid,'eye-checkup',k,d,'11:00 AM','QA','0000000000');
  IF EXISTS(SELECT FROM branch_slots(k,d) WHERE label='11:00 AM' AND remaining<>0) THEN RAISE EXCEPTION 'Capacity'; END IF;
  BEGIN
    PERFORM book_appointment_atomic(cid,'eye-checkup',k,d,'11:00 AM','QA','0000000000');
    RAISE EXCEPTION 'Duplicate booking accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Slot capacity%' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM book_appointment_atomic(cid,'eye-checkup',k,d,'10:30 AM','QA','0000000000');
    RAISE EXCEPTION 'Early booking allowed';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO store_holidays_and_closures(store_id,closure_date,closure_type,reason) VALUES(k,d+1,'holiday','QA');
  IF EXISTS(SELECT FROM branch_slots(k,d+1) WHERE remaining>0) THEN RAISE EXCEPTION 'Holiday'; END IF;
  BEGIN
    UPDATE store_delivery_configs SET radius_km=6 WHERE store_id='kengeri';
    RAISE EXCEPTION 'Radius not protected';
  EXCEPTION WHEN check_violation THEN NULL; END;
  PERFORM set_config('request.jwt.claim.sub',uid::text,true);
  SET LOCAL ROLE authenticated;
  IF (SELECT count(*) FROM customer_saved_addresses)<>1 OR (SELECT count(*) FROM birthday_privileges)<>1 THEN RAISE EXCEPTION 'Owner visibility'; END IF;
  PERFORM set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  IF EXISTS(SELECT FROM customer_saved_addresses) OR EXISTS(SELECT FROM birthday_privileges) THEN RAISE EXCEPTION 'Cross-account visibility'; END IF;
  RESET ROLE;
END $$;
SELECT 'ok' AS development_test;
ROLLBACK;
BEGIN;
DO $$
DECLARE
 u uuid := gen_random_uuid();
 cid uuid;
 mail text := u::text || '@example.invalid';
BEGIN
 INSERT INTO auth.users(id,email,email_confirmed_at) VALUES(u,mail,now());
 SELECT id INTO STRICT cid FROM resolve_verified_customer(u,mail,'Development Member');
 IF NOT EXISTS(SELECT FROM resolve_verified_customer(u,mail,'Different') WHERE id=cid AND full_name='Development Member') THEN RAISE EXCEPTION 'Repeat session'; END IF;
 IF has_function_privilege('anon','public.resolve_verified_customer(uuid,text,text)','execute') OR
 has_function_privilege('authenticated','public.resolve_verified_customer(uuid,text,text)','execute') OR
 has_table_privilege('authenticated','public.birthday_privileges','update') THEN RAISE EXCEPTION 'Unexpected grant'; END IF;
 IF (SELECT count(*) FROM customers WHERE auth_user_id=u)<>1 THEN RAISE EXCEPTION 'Duplicate'; END IF;
 IF NOT EXISTS(SELECT FROM pg_policies WHERE tablename='customer_saved_addresses' AND policyname='cust_saved_addr_own') THEN RAISE EXCEPTION 'Missing policy'; END IF;
END $$;
SELECT 'ok' AS new_registration;
ROLLBACK;
