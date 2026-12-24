# SPEXSY — Data Dictionary

## Identity, Consent & Staff (`001`, `002`)
- **`customers`**: Core customer profile (`id` UUID PK, `auth_user_id` UUID UNIQUE -> `auth.users`, `member_code` UNIQUE, `full_name`, `mobile_number` UNIQUE, `email` UNIQUE, `mobile_verified`, `email_verified`, `preferred_store_id`, `account_status` `active|suspended|deletion_requested|deleted`, `deleted_at`, `last_login_at`).
- **`customer_consents`**: Versioned DPDP Act consent log (`customer_id`, `consent_type`, `policy_version`, `granted`, `granted_at`, `revoked_at`).
- **`account_deletion_requests`**: Erasure workflow (`customer_id`, `status` `requested|under_review|completed|rejected`, `reviewed_by_staff_id`, `resolved_at`).
- **`staff_roles`**: Canonical RBAC roles (`admin`, `store_manager`, `optometrist`, `workshop_specialist`, `store_associate`) with boolean capability flags.
- **`staff_users`**: Staff accounts (`id`, `auth_user_id` UNIQUE -> `auth.users`, `staff_code` UNIQUE, `full_name`, `email` UNIQUE, `role_id` -> `staff_roles`, `is_active`, `is_super_admin`, `deactivated_at`).
- **`staff_store_assignments`**: Many-to-many staff-to-store mapping (`staff_id`, `store_id`, `is_primary`).
- **`staff_activity_logs`**: Immutable staff action log (`staff_id`, `store_id`, `activity_type`, `summary`, `metadata`).

## Stores & Catalog (`001`, `003`)
- **`store_configurations`**: Physical Bengaluru studios (`id` TEXT PK, `slug` UNIQUE, `name`, `locality`, `city`, `state`, `postal_code`, `verification_status`, `latitude`, `longitude`, `delivery_radius_km`, `is_active`).
- **`store_operating_hours`**: Weekly schedule per store (`store_id`, `day_of_week` 0–6, `opens_at`, `closes_at`, `is_closed`).
- **`store_holidays_and_closures`**: Holidays and temporary closures (`store_id`, `closure_date`, `end_date`, `closure_type`, `reason`, `is_active`).
- **`product_categories`**, **`brands`**: Offline eyewear taxonomy (`eyeglasses`, `sunglasses`, `computer`, `kids`).
- **`products`**, **`product_variants`**, **`product_images`**: Frame catalog, colors, dimensions, fit sizes, and media (**no public pricing**).
- **`store_product_availability`**, **`customer_wishlists`**: Per-store availability status and customer saved frames.

## Appointments & Availability (`001`, `004`)
- **`appointment_services`**: Canonical 7 studio services (`eye-checkup`, `eyewear-consultation`, `frame-trial`, `lens-consultation`, `fitting-adjustment`, `eyewear-repair`, `contact-lens-consultation`).
- **`store_slot_configs`**: Configurable slot capacity (`max_capacity >= 1`) per store/day/time.
- **`store_blocked_slots`**: Ad-hoc staff-blocked slots (`store_id`, `blocked_date`, `time_slot`).
- **`appointments`**, **`appointment_status_history`**: Bookings (`pending|confirmed|completed|cancelled|no_show`), `trial_frame_ids`, and immutable status transitions.

## Loyalty, Vouchers & Coins (`001`, `005`)
- **`reward_configurations`**: Singleton (`id = 1`) configurable policy (`welcome_voucher_amount_inr`, `welcome_voucher_min_bill_paise`, `daily_checkin_coins`, `coin_inr_value`, `max_coins_per_visit_paise`, `coin_stackable_with_voucher`, `referral_reward_*`).
- **`welcome_vouchers`**, **`voucher_redemptions`**: Strictly 1 voucher per `customer_id`, opaque `qr_opaque_token`, immutable redemption log.
- **`coin_wallets`**, **`daily_checkins`**, **`coin_transactions`**, **`coin_redemption_requests`**: Wallet balance + pending hold (`pending_redemption_hold <= current_balance`), IST daily uniqueness (`UNIQUE(customer_id, checkin_date_ist)`), immutable ledger, QR redemption holds.
- **`referrals`**, **`verified_purchases`**: Anti-self-referral (`chk_no_self_referral`), global single-attribution (`uq_referral_global_friend_mobile`), and staff-verified purchases.

## Requests, Clinical, Repairs & Engagement (`001`, `006`, `007`, `008`)
- **`frame_requests`**, **`frame_request_status_history`**: Frame trial/sourcing requests + reference image metadata.
- **`contact_lens_categories`**, **`delivery_addresses`**, **`contact_lens_requests`**, **`contact_lens_status_history`**, **`fulfilment_records`**: Contact lens orders with Haversine distance & `delivery_radius_applied_km`.
- **`prescriptions`**, **`eye_examination_records`**, **`prescription_access_logs`**: Private storage bucket references (`storage_bucket`, `storage_path`), optometry exam values, and immutable access logs.
- **`repairs`**, **`repair_stage_history`**: 5-stage workshop tracking (`received`, `inspecting`, `in_repair`, `ready_for_pickup`, `collected`, `cancelled`).
- **`customer_enquiries`**, **`visit_feedback`**, **`eye_care_reminders`**, **`care_tasks`**, **`care_activity_logs`**, **`challenge_participations`**, **`challenge_task_progress`**, **`notification_preferences`**, **`notification_delivery_logs`**, **`audit_logs`**.
