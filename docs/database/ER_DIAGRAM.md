# SPEXSY — Entity Relationship Diagram

```mermaid
erDiagram
    store_configurations ||--o{ store_operating_hours : has
    store_configurations ||--o{ store_holidays_and_closures : has
    store_configurations ||--o{ store_slot_configs : configures
    store_configurations ||--o{ store_blocked_slots : blocks
    store_configurations ||--o{ staff_store_assignments : assigns

    staff_roles ||--o{ staff_users : classifies
    staff_users ||--o{ staff_store_assignments : works_at
    staff_users ||--o{ staff_activity_logs : logs

    customers ||--o{ customer_consents : grants
    customers ||--o{ account_deletion_requests : requests
    customers ||--o{ customer_wishlists : saves
    customers ||--|| welcome_vouchers : receives_one
    welcome_vouchers ||--o| voucher_redemptions : redeemed_in
    customers ||--|| coin_wallets : owns
    customers ||--o{ daily_checkins : claims
    customers ||--o{ coin_transactions : records
    customers ||--o{ coin_redemption_requests : requests
    customers ||--o{ referrals : refers
    customers ||--o{ verified_purchases : completes

    products ||--o{ product_variants : has
    products ||--o{ product_images : displays
    products ||--o{ store_product_availability : stocked_at
    products ||--o{ customer_wishlists : wishlisted_in

    appointment_services ||--o{ appointments : books
    store_configurations ||--o{ appointments : hosts
    customers ||--o{ appointments : schedules
    appointments ||--o{ appointment_status_history : tracks

    customers ||--o{ frame_requests : submits
    frame_requests ||--o{ frame_request_status_history : tracks
    contact_lens_categories ||--o{ contact_lens_requests : categorizes
    delivery_addresses ||--o{ contact_lens_requests : delivers_to
    contact_lens_requests ||--o{ contact_lens_status_history : tracks
    contact_lens_requests ||--o{ fulfilment_records : fulfils

    customers ||--o{ prescriptions : uploads
    prescriptions ||--o{ prescription_access_logs : audited_by
    customers ||--o{ eye_examination_records : receives
    customers ||--o{ repairs : requests
    repairs ||--o{ repair_stage_history : progresses

    customers ||--o{ visit_feedback : submits
    customers ||--o{ eye_care_reminders : schedules
    customers ||--o{ care_tasks : tracks
    customers ||--o{ challenge_participations : joins
    challenge_participations ||--o{ challenge_task_progress : completes
```
