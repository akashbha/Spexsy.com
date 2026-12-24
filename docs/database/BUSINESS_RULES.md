# SPEXSY — Database Business Rules & Pending Client Decisions

## 1. Confirmed Architectural Rules (Implemented in Schema)

- **Offline-First Eyewear Model:** No public frame pricing, shopping carts, or online payment gateways in `products` or `frame_requests`.
- **Welcome Voucher Uniqueness:** `welcome_vouchers` enforces `UNIQUE(customer_id)` (1 per customer).
- **Daily Check-In Uniqueness:** `daily_checkins` enforces `UNIQUE(customer_id, checkin_date_ist)` anchored to `Asia/Kolkata` (`1 Coin = ₹1` default).
- **Coin Hold Integrity:** `coin_wallets` enforces `pending_redemption_hold <= current_balance` and `current_balance >= 0`.
- **Referral Anti-Abuse:** `chk_no_self_referral` + `uq_referral_global_friend_mobile` prevent self-referrals and duplicate/multi-referrer claims on the same friend mobile hash.
- **Multi-Chair Appointment Concurrency:** `book_appointment_atomic` uses `pg_advisory_xact_lock` + `store_slot_configs.max_capacity` (supports `>= 1` concurrent bookings per slot).

## 2. Documented Business Rule Conflict (Pending Client Confirmation)

- **Contact Lens Local Delivery Radius (3 km vs. 5 km):**
  - `db/migrations/001_spexsy_loyalty_and_requests.sql` defines `delivery_radius_km DEFAULT 3.00`.
  - Current verified frontend `src/data/storesData.ts` (GitHub `main`) defines `deliveryRadius: 5` (5 km).
  - **Resolution in `003`/`006`:** `store_configurations.delivery_radius_km` remains per-store configurable, and `contact_lens_requests.delivery_radius_applied_km` records the exact radius used at request time. Neither value is hardcoded permanently until the client confirms.

## 3. Pending Client Confirmations (Stored Configurable in `reward_configurations` / `store_configurations`)

1. **Welcome Voucher Minimum Bill:** `welcome_voucher_min_bill_paise` (`NULL` = no minimum until confirmed).
2. **Welcome Voucher Validity:** `welcome_voucher_validity_days` (currently `90`).
3. **Max Coins Per Visit:** `max_coins_per_visit` / `max_coins_per_visit_paise` (`NULL` = no cap until confirmed).
4. **Coin Expiry Policy:** `coin_expiry_days` (`NULL` = no expiry until confirmed).
5. **Coin + Voucher Stacking:** `coin_stackable_with_voucher` (currently `FALSE`).
6. **Referral Reward Amount:** `referral_reward_coins` / `referral_reward_voucher_paise` (`NULL` until confirmed).
7. **Store Slot Capacity:** `store_slot_configs.max_capacity` (default `1`; confirm number of optometrists/chairs per studio).
8. **DPDP Retention Windows:** Retention period for inactive accounts, enquiries, and expired prescriptions.
