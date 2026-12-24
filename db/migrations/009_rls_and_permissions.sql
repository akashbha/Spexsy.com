-- =============================================================================
-- SPEXSY — Beyond Vision
-- Migration: 009_rls_and_permissions.sql
-- Purpose: Least-Privilege Grants and Non-Recursive RLS Policies for
--          Anonymous Visitors, Authenticated Customers, Store-Scoped Staff,
--          and Administrators across ALL Tables (001 through 008).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Least-Privilege Schema & Table Grants
-- -----------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- Public catalog & store read-only grants for anon + authenticated
GRANT SELECT ON
  store_configurations,
  store_operating_hours,
  store_holidays_and_closures,
  product_categories,
  brands,
  products,
  product_variants,
  product_images,
  store_product_availability,
  appointment_services,
  store_slot_configs,
  contact_lens_categories,
  reward_configurations
TO anon, authenticated;

-- Public lead submission (only via controlled columns/RLS or backend service_role)
GRANT INSERT ON customer_enquiries TO anon, authenticated;

-- Authenticated customer + staff table grants (strictly gated by RLS policies below)
GRANT SELECT, INSERT, UPDATE ON
  customers,
  customer_consents,
  account_deletion_requests,
  customer_wishlists,
  delivery_addresses,
  frame_requests,
  contact_lens_requests,
  prescriptions,
  repairs,
  visit_feedback,
  eye_care_reminders,
  care_tasks,
  care_activity_logs,
  challenge_participations,
  challenge_task_progress,
  notification_preferences
TO authenticated;

GRANT DELETE ON customer_wishlists, care_tasks TO authenticated;

GRANT SELECT ON
  welcome_vouchers,
  voucher_redemptions,
  coin_wallets,
  daily_checkins,
  coin_transactions,
  coin_redemption_requests,
  referrals,
  verified_purchases,
  appointments,
  appointment_status_history,
  store_blocked_slots,
  frame_request_status_history,
  contact_lens_status_history,
  fulfilment_records,
  eye_examination_records,
  repair_stage_history,
  notification_delivery_logs,
  staff_roles,
  staff_users,
  staff_store_assignments,
  staff_activity_logs,
  prescription_access_logs,
  audit_logs
TO authenticated;

-- Staff operational write grants (still gated by is_active_staff() & store assignment RLS)
GRANT INSERT, UPDATE ON
  store_configurations,
  store_operating_hours,
  store_holidays_and_closures,
  store_slot_configs,
  store_blocked_slots,
  store_product_availability,
  appointments,
  appointment_status_history,
  frame_request_status_history,
  contact_lens_status_history,
  fulfilment_records,
  eye_examination_records,
  repair_stage_history,
  customer_enquiries
TO authenticated;

GRANT INSERT ON
  prescription_access_logs,
  staff_activity_logs,
  audit_logs,
  verified_purchases,
  voucher_redemptions
TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Public Read-Only Policies (Approved Store, Catalog, Services, Lenses)
-- -----------------------------------------------------------------------------
CREATE POLICY pub_read_stores ON store_configurations FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);
CREATE POLICY pub_read_store_hours ON store_operating_hours FOR SELECT TO anon, authenticated
  USING (TRUE);
CREATE POLICY pub_read_store_closures ON store_holidays_and_closures FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);
CREATE POLICY pub_read_categories ON product_categories FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);
CREATE POLICY pub_read_brands ON brands FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);
CREATE POLICY pub_read_products ON products FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);
CREATE POLICY pub_read_variants ON product_variants FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);
CREATE POLICY pub_read_images ON product_images FOR SELECT TO anon, authenticated
  USING (TRUE);
CREATE POLICY pub_read_store_avail ON store_product_availability FOR SELECT TO anon, authenticated
  USING (TRUE);
CREATE POLICY pub_read_services ON appointment_services FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);
CREATE POLICY pub_read_slot_configs ON store_slot_configs FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);
CREATE POLICY pub_read_cl_categories ON contact_lens_categories FOR SELECT TO anon, authenticated
  USING (enabled = TRUE);
CREATE POLICY pub_read_reward_config ON reward_configurations FOR SELECT TO anon, authenticated
  USING (TRUE);

-- -----------------------------------------------------------------------------
-- 3. Customer Own-Record Isolation & Staff Store-Scoped Policies
-- -----------------------------------------------------------------------------
-- customers
CREATE POLICY cust_select_own ON customers FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() AND account_status <> 'deleted');
CREATE POLICY cust_update_own ON customers FOR UPDATE TO authenticated
  USING (auth_user_id = auth.uid() AND account_status = 'active')
  WITH CHECK (auth_user_id = auth.uid() AND account_status IN ('active', 'deletion_requested'));
CREATE POLICY staff_select_customers ON customers FOR SELECT TO authenticated
  USING (public.is_active_staff() AND (preferred_store_id IS NULL OR public.staff_has_store_access(preferred_store_id) OR public.is_staff_admin()));

-- customer_consents & account_deletion_requests
CREATE POLICY cust_consents_own ON customer_consents FOR ALL TO authenticated
  USING (customer_id = public.current_customer_id())
  WITH CHECK (customer_id = public.current_customer_id());
CREATE POLICY cust_deletion_own ON account_deletion_requests FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY cust_deletion_insert ON account_deletion_requests FOR INSERT TO authenticated
  WITH CHECK (customer_id = public.current_customer_id());
CREATE POLICY staff_deletion_admin ON account_deletion_requests FOR ALL TO authenticated
  USING (public.is_staff_admin()) WITH CHECK (public.is_staff_admin());

-- customer_wishlists
CREATE POLICY cust_wishlists_own ON customer_wishlists FOR ALL TO authenticated
  USING (customer_id = public.current_customer_id())
  WITH CHECK (customer_id = public.current_customer_id());

-- Loyalty (Customers READ-ONLY on own records; never self-modify balances/vouchers)
CREATE POLICY cust_read_voucher ON welcome_vouchers FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY staff_read_voucher ON welcome_vouchers FOR SELECT TO authenticated
  USING (public.is_active_staff());

CREATE POLICY cust_read_voucher_redemptions ON voucher_redemptions FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY staff_voucher_redemptions ON voucher_redemptions FOR SELECT TO authenticated
  USING (public.staff_has_store_access(store_id));

CREATE POLICY cust_read_wallet ON coin_wallets FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY staff_read_wallet ON coin_wallets FOR SELECT TO authenticated
  USING (public.is_active_staff());

CREATE POLICY cust_read_checkins ON daily_checkins FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY cust_read_coin_tx ON coin_transactions FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY staff_read_coin_tx ON coin_transactions FOR SELECT TO authenticated
  USING (public.is_active_staff() AND (store_id IS NULL OR public.staff_has_store_access(store_id)));

CREATE POLICY cust_read_coin_redemptions ON coin_redemption_requests FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY staff_read_coin_redemptions ON coin_redemption_requests FOR SELECT TO authenticated
  USING (public.staff_has_store_access(store_id));

CREATE POLICY cust_read_referrals ON referrals FOR SELECT TO authenticated
  USING (referrer_customer_id = public.current_customer_id());
CREATE POLICY staff_manage_referrals ON referrals FOR ALL TO authenticated
  USING (public.is_active_staff() AND (store_id IS NULL OR public.staff_has_store_access(store_id)))
  WITH CHECK (public.is_active_staff() AND (store_id IS NULL OR public.staff_has_store_access(store_id)));

CREATE POLICY cust_read_purchases ON verified_purchases FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY staff_manage_purchases ON verified_purchases FOR ALL TO authenticated
  USING (public.staff_has_store_access(store_id))
  WITH CHECK (public.staff_has_store_access(store_id));

-- Appointments & Store Slots
CREATE POLICY cust_read_appointments ON appointments FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY staff_manage_appointments ON appointments FOR ALL TO authenticated
  USING (public.staff_has_store_access(store_id))
  WITH CHECK (public.staff_has_store_access(store_id));

CREATE POLICY cust_read_apt_history ON appointment_status_history FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM appointments a WHERE a.id = appointment_id AND a.customer_id = public.current_customer_id()));
CREATE POLICY staff_manage_apt_history ON appointment_status_history FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM appointments a WHERE a.id = appointment_id AND public.staff_has_store_access(a.store_id)));

CREATE POLICY staff_manage_blocked_slots ON store_blocked_slots FOR ALL TO authenticated
  USING (public.staff_has_store_access(store_id))
  WITH CHECK (public.staff_has_store_access(store_id));
CREATE POLICY pub_read_blocked_slots ON store_blocked_slots FOR SELECT TO anon, authenticated
  USING (TRUE);

-- Frame Requests & Contact Lens Requests
CREATE POLICY cust_frame_requests_own ON frame_requests FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY cust_frame_requests_insert ON frame_requests FOR INSERT TO authenticated
  WITH CHECK (customer_id = public.current_customer_id());
CREATE POLICY staff_frame_requests ON frame_requests FOR ALL TO authenticated
  USING (public.staff_has_store_access(preferred_store_id))
  WITH CHECK (public.staff_has_store_access(preferred_store_id));

CREATE POLICY cust_delivery_addr_own ON delivery_addresses FOR ALL TO authenticated
  USING (customer_id = public.current_customer_id())
  WITH CHECK (customer_id = public.current_customer_id());

CREATE POLICY cust_cl_requests_own ON contact_lens_requests FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY cust_cl_requests_insert ON contact_lens_requests FOR INSERT TO authenticated
  WITH CHECK (customer_id = public.current_customer_id());
CREATE POLICY staff_cl_requests ON contact_lens_requests FOR ALL TO authenticated
  USING (public.staff_has_store_access(store_id))
  WITH CHECK (public.staff_has_store_access(store_id));

CREATE POLICY cust_read_fulfilment ON fulfilment_records FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM contact_lens_requests c WHERE c.id = contact_lens_request_id AND c.customer_id = public.current_customer_id()));
CREATE POLICY staff_manage_fulfilment ON fulfilment_records FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM contact_lens_requests c WHERE c.id = contact_lens_request_id AND public.staff_has_store_access(c.store_id)));

-- Prescriptions & Clinical Records (Strictly Owner + Authorized Store Staff)
CREATE POLICY cust_rx_own_select ON prescriptions FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY cust_rx_own_insert ON prescriptions FOR INSERT TO authenticated
  WITH CHECK (customer_id = public.current_customer_id() AND status = 'submitted');
CREATE POLICY staff_rx_store_select ON prescriptions FOR SELECT TO authenticated
  USING (public.staff_has_store_access(store_id));
CREATE POLICY staff_rx_store_update ON prescriptions FOR UPDATE TO authenticated
  USING (public.staff_has_store_access(store_id))
  WITH CHECK (public.staff_has_store_access(store_id));

CREATE POLICY cust_exam_own ON eye_examination_records FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY staff_exam_store ON eye_examination_records FOR ALL TO authenticated
  USING (public.staff_has_store_access(store_id))
  WITH CHECK (public.staff_has_store_access(store_id));

CREATE POLICY staff_rx_access_logs ON prescription_access_logs FOR SELECT TO authenticated
  USING (public.is_staff_admin() OR accessed_by_staff_id = public.current_staff_id());
CREATE POLICY staff_rx_access_insert ON prescription_access_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_active_staff() AND accessed_by_staff_id = public.current_staff_id());

-- Repairs
CREATE POLICY cust_repairs_own ON repairs FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY cust_repairs_insert ON repairs FOR INSERT TO authenticated
  WITH CHECK (customer_id = public.current_customer_id() AND status = 'received');
CREATE POLICY staff_repairs_store ON repairs FOR ALL TO authenticated
  USING (public.staff_has_store_access(store_id))
  WITH CHECK (public.staff_has_store_access(store_id));

CREATE POLICY cust_repair_history ON repair_stage_history FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM repairs r WHERE r.id = repair_id AND r.customer_id = public.current_customer_id()));
CREATE POLICY staff_repair_history ON repair_stage_history FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM repairs r WHERE r.id = repair_id AND public.staff_has_store_access(r.store_id)));

-- Customer Engagement (Enquiries, Feedback, Reminders, Care, Challenges, Notifications)
CREATE POLICY pub_insert_enquiry ON customer_enquiries FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'open');
CREATE POLICY cust_read_enquiry ON customer_enquiries FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY staff_manage_enquiry ON customer_enquiries FOR ALL TO authenticated
  USING (public.is_active_staff() AND (store_id IS NULL OR public.staff_has_store_access(store_id)));

CREATE POLICY cust_feedback_own ON visit_feedback FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());
CREATE POLICY cust_feedback_insert ON visit_feedback FOR INSERT TO authenticated
  WITH CHECK (customer_id = public.current_customer_id());
CREATE POLICY staff_feedback_store ON visit_feedback FOR ALL TO authenticated
  USING (public.staff_has_store_access(store_id))
  WITH CHECK (public.staff_has_store_access(store_id));

CREATE POLICY cust_reminders_own ON eye_care_reminders FOR ALL TO authenticated
  USING (customer_id = public.current_customer_id())
  WITH CHECK (customer_id = public.current_customer_id());
CREATE POLICY cust_care_tasks_own ON care_tasks FOR ALL TO authenticated
  USING (customer_id = public.current_customer_id())
  WITH CHECK (customer_id = public.current_customer_id());
CREATE POLICY cust_care_logs_own ON care_activity_logs FOR ALL TO authenticated
  USING (customer_id = public.current_customer_id())
  WITH CHECK (customer_id = public.current_customer_id());
CREATE POLICY cust_challenge_own ON challenge_participations FOR ALL TO authenticated
  USING (customer_id = public.current_customer_id())
  WITH CHECK (customer_id = public.current_customer_id());
CREATE POLICY cust_challenge_tasks_own ON challenge_task_progress FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM challenge_participations cp WHERE cp.id = participation_id AND cp.customer_id = public.current_customer_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM challenge_participations cp WHERE cp.id = participation_id AND cp.customer_id = public.current_customer_id()));
CREATE POLICY cust_notif_prefs_own ON notification_preferences FOR ALL TO authenticated
  USING (customer_id = public.current_customer_id())
  WITH CHECK (customer_id = public.current_customer_id());
CREATE POLICY cust_notif_logs_own ON notification_delivery_logs FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());

-- Staff Governance & Audit Logs (Customers strictly denied; staff cannot escalate self)
CREATE POLICY staff_read_roles ON staff_roles FOR SELECT TO authenticated
  USING (public.is_active_staff());
CREATE POLICY staff_read_self_or_admin ON staff_users FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_staff_admin());
CREATE POLICY admin_manage_staff ON staff_users FOR ALL TO authenticated
  USING (public.is_staff_admin()) WITH CHECK (public.is_staff_admin());

CREATE POLICY staff_read_own_assignments ON staff_store_assignments FOR SELECT TO authenticated
  USING (staff_id = public.current_staff_id() OR public.is_staff_admin());
CREATE POLICY admin_manage_assignments ON staff_store_assignments FOR ALL TO authenticated
  USING (public.is_staff_admin()) WITH CHECK (public.is_staff_admin());

CREATE POLICY staff_activity_read ON staff_activity_logs FOR SELECT TO authenticated
  USING (staff_id = public.current_staff_id() OR public.is_staff_admin());
CREATE POLICY staff_activity_insert ON staff_activity_logs FOR INSERT TO authenticated
  WITH CHECK (staff_id = public.current_staff_id());

CREATE POLICY admin_read_audit_logs ON audit_logs FOR SELECT TO authenticated
  USING (public.is_staff_admin() OR (store_id IS NOT NULL AND public.staff_has_store_access(store_id)));
CREATE POLICY staff_insert_audit_logs ON audit_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_active_staff());
CREATE POLICY admin_manage_reward_config ON reward_configurations FOR UPDATE TO authenticated
  USING (public.is_staff_admin()) WITH CHECK (public.is_staff_admin());
