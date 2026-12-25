# SPEXSY — In-Store Voucher Redemption Workflow (Phase 3.5)

1. Customer presents `SPX500-...` display code or opaque QR token (`spxv1_...`).
2. Authorized staff (`vouchers:redeem`) validates via `POST /api/v1/staff/vouchers/validate`.
3. Staff submits `POST /api/v1/staff/vouchers/redeem` with `storeId`, `purchaseCategory` (`Spectacles` / `Eyeglasses` / `Sunglasses` / `Blue-Cut` / `Kids`), `eligibleBillPaise` (`>= 200000`), and `invoiceReference`.
4. Backend enforces store access, minimum bill, category eligibility, and single-use redemption, then records a `VoucherRedemptionRecord` and `StaffAuditEvent`.
