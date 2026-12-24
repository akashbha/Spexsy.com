# SPEXSY — Production Database Architecture

## 1. Overview & Design Principles

SPEXSY operates an **offline-first optical retail & vision care platform** across physical Bengaluru studios (**Kengeri** and **Mallathalli**). Frame purchases and clinical services occur in-store; the database supports customer identity, loyalty rewards, studio appointments, frame/contact-lens requests, private prescription storage, repair tracking, and multi-store staff operations.

- **Target Engine:** Supabase PostgreSQL 15+ (`pgcrypto`, `auth.users`, RLS, Private Storage, Realtime).
- **Timestamps & Business Dates:** All event timestamps use `TIMESTAMPTZ` (UTC). Daily check-in calendar uniqueness uses `Asia/Kolkata` (`(NOW() AT TIME ZONE 'Asia/Kolkata')::DATE`).
- **Currency Precision:** Monetary values use integer paise (`amount_paise`, `bill_amount_paise`, `equivalent_paise`) alongside legacy `INR` columns from `001`—avoiding floating-point math.
- **No Custom Password/OTP Tables:** Customer and staff authentication delegates to **Supabase Auth** (`auth.users`). Application tables link via `auth_user_id` and never store plaintext passwords, OTPs, or session tokens.

## 2. Domain Architecture

| Domain | Migration(s) | Core Tables |
| :--- | :--- | :--- |
| **Identity, Consent & Staff RBAC** | `001`, `002` | `customers`, `customer_consents`, `account_deletion_requests`, `staff_roles`, `staff_users`, `staff_store_assignments`, `staff_activity_logs` |
| **Stores & Offline Catalog** | `001`, `003` | `store_configurations`, `store_operating_hours`, `store_holidays_and_closures`, `product_categories`, `brands`, `products`, `product_variants`, `product_images`, `store_product_availability`, `customer_wishlists` |
| **Appointments & Slot Concurrency** | `001`, `004` | `appointment_services`, `store_slot_configs`, `store_blocked_slots`, `appointments`, `appointment_status_history` |
| **Loyalty, Vouchers & Coins** | `001`, `005` | `reward_configurations`, `welcome_vouchers`, `voucher_redemptions`, `coin_wallets`, `daily_checkins`, `coin_transactions`, `coin_redemption_requests`, `referrals`, `verified_purchases` |
| **Frame & Contact Lens Requests** | `001`, `006` | `frame_requests`, `frame_request_status_history`, `contact_lens_categories`, `delivery_addresses`, `contact_lens_requests`, `contact_lens_status_history`, `fulfilment_records` |
| **Prescriptions & Repairs** | `007` | `prescriptions`, `eye_examination_records`, `prescription_access_logs`, `repairs`, `repair_stage_history` |
| **Customer Engagement** | `008` | `customer_enquiries`, `visit_feedback`, `eye_care_reminders`, `care_tasks`, `care_activity_logs`, `challenge_participations`, `challenge_task_progress`, `notification_preferences`, `notification_delivery_logs` |
| **Security & Integrity** | `009`, `010` | Non-recursive RLS policies, least-privilege grants, `set_updated_at()` triggers, `prevent_immutable_row_change()` triggers |

## 3. Concurrency & Transaction Strategy

- **Appointment Booking (`book_appointment_atomic`):** Acquires `pg_advisory_xact_lock(hashtext(store_id || ':' || date || ':' || time_slot))`, checks active store/holiday/blocked-slot status, resolves `store_slot_configs.max_capacity` (supporting multi-chair capacity `> 1`), counts active `pending`/`confirmed` rows, and inserts atomically. Cancellations (`status = 'cancelled'`) immediately free slot capacity.
- **Daily Check-In (`claim_daily_checkin_atomic`):** Locks `coin_wallets` `FOR UPDATE` and inserts into `daily_checkins` with `UNIQUE(customer_id, checkin_date_ist)` in `Asia/Kolkata`.
- **Coin Redemption (`request_coin_redemption_atomic`):** Locks `coin_wallets` `FOR UPDATE`, verifies `current_balance - pending_redemption_hold >= requested`, increments hold, and issues an opaque QR token (`gen_random_bytes`).
- **Welcome Voucher Redemption (`redeem_welcome_voucher_atomic`):** Locks `welcome_vouchers` `FOR UPDATE`, checks `'available'` status, expiry, and optional `min_bill_paise`, marks `'redeemed'`, and inserts immutable `voucher_redemptions`.

## 4. First Administrator Provisioning (Post-Migration)

1. Do **not** seed default admin passwords in SQL migrations.
2. Create the owner's user in Supabase Auth (Dashboard or Admin API) with verified email/MFA.
3. Insert the corresponding row in `staff_users` (`role_id = 'admin'`, `is_super_admin = TRUE`, `is_active = TRUE`) via a one-time `service_role` bootstrap script or SQL Editor, linking `auth_user_id` to `auth.users(id)`.
4. Assign stores in `staff_store_assignments` as needed.

## 5. Frontend-to-Database Mapping

- `SpexsyContext` (`customer`, `appointments`, `enquiries`, `wishlistIds`, `slotAvailability`) maps to `customers`, `appointments`, `customer_enquiries`, `customer_wishlists`, `store_slot_configs`, and `store_blocked_slots`.
- `PlatformContext` maps to `welcome_vouchers`, `coin_wallets`, `daily_checkins`, `coin_transactions`, `coin_redemption_requests`, `frame_requests`, `contact_lens_requests`, `prescriptions`, `repairs`, `referrals`, `verified_purchases`, `visit_feedback`, `eye_care_reminders`, `care_tasks`, `care_activity_logs`, `challenge_participations`, and `audit_logs`.
- `SpexsyPlatformAdapter` will replace in-memory handlers with async Supabase / `/api/*` calls in Phase 1.2+.
