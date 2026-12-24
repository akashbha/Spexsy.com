# SPEXSY — Row Level Security (RLS) Matrix

| Table | `anon` | Authenticated Customer | Store-Assigned Active Staff | Admin (`is_staff_admin()`) |
| :--- | :--- | :--- | :--- | :--- |
| `store_configurations`, `store_operating_hours`, `store_holidays_and_closures` | `SELECT` (active) | `SELECT` (active) | `SELECT` + `INSERT/UPDATE` (assigned store) | Full |
| `product_categories`, `brands`, `products`, `product_variants`, `product_images`, `store_product_availability`, `appointment_services`, `store_slot_configs`, `contact_lens_categories`, `reward_configurations` | `SELECT` (active) | `SELECT` (active) | `SELECT` (+ `store_product_availability`, `store_slot_configs` write) | Full (`reward_configurations` update) |
| `customers` | **Denied** | `SELECT/UPDATE` own (`auth_user_id = auth.uid()`) | `SELECT` (store-scoped) | `SELECT` all |
| `customer_consents`, `customer_wishlists`, `delivery_addresses`, `eye_care_reminders`, `care_tasks`, `care_activity_logs`, `challenge_*`, `notification_preferences` | **Denied** | `ALL` own (`customer_id = current_customer_id()`) | **Denied** (privacy-minimized) | Admin/service_role only |
| `account_deletion_requests` | **Denied** | `SELECT/INSERT` own | **Denied** | `ALL` |
| `welcome_vouchers`, `voucher_redemptions`, `coin_wallets`, `daily_checkins`, `coin_transactions`, `coin_redemption_requests`, `verified_purchases` | **Denied** | `SELECT` own only (mutations via atomic RPC / `service_role`) | `SELECT` (store-scoped; mutations via atomic RPC) | `SELECT` all |
| `referrals` | **Denied** | `SELECT` own (`referrer_customer_id`) | `ALL` (store-scoped) | `ALL` |
| `appointments`, `appointment_status_history` | **Denied** | `SELECT` own (booking via `book_appointment_atomic`) | `ALL` (assigned store) | `ALL` |
| `frame_requests`, `contact_lens_requests`, `fulfilment_records` | **Denied** | `SELECT/INSERT` own | `ALL` (assigned store) | `ALL` |
| `prescriptions`, `eye_examination_records` | **Denied** | `SELECT` own (`INSERT` `submitted` for `prescriptions`) | `SELECT/UPDATE` (assigned store) | `ALL` |
| `prescription_access_logs` | **Denied** | **Denied** | `INSERT` own + `SELECT` own | `SELECT` all |
| `repairs`, `repair_stage_history` | **Denied** | `SELECT` own (`INSERT` `received`) | `ALL` (assigned store) | `ALL` |
| `customer_enquiries` | `INSERT` (`status='open'`) | `SELECT` own / `INSERT` | `ALL` (assigned store) | `ALL` |
| `visit_feedback` | **Denied** | `SELECT/INSERT` own | `ALL` (assigned store) | `ALL` |
| `staff_roles`, `staff_users`, `staff_store_assignments`, `staff_activity_logs`, `audit_logs` | **Denied** | **Denied** | `SELECT` own assignments/logs; `INSERT` audit | `ALL` (`audit_logs` immutable) |

> **Inactive Staff:** All staff helper functions (`current_staff_id()`, `is_active_staff()`, `is_staff_admin()`, `staff_has_store_access()`) require `is_active = TRUE`. Deactivating a staff user immediately revokes all RLS access.
