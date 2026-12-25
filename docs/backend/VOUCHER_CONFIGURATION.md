# SPEXSY — Welcome Voucher Configuration & Analytics (Phase 3.5)

- **Admin Configuration:** `GET / PATCH /api/v1/staff/rewards/config` (requires `system:configure`, admin-only).
- **Snapshot Guarantee:** Issued vouchers snapshot `discountAmountPaise`, `minPurchasePaise`, `eligibleStoreIds`, and `eligibleCategories` at issuance time.
- **Analytics:** `GET /api/v1/staff/vouchers/summary` and `GET /api/v1/staff/vouchers/redemptions` return store-scoped counts, redemption rate, and total discount applied.
