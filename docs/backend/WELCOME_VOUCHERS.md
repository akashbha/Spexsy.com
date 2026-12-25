# SPEXSY — ₹500 Welcome Voucher System (Phase 3.5)

- **Amount:** ₹500 (`50000` paise) off eligible in-store spectacle purchases of ₹2,000 (`200000` paise) or more.
- **Validity:** 30 days from issuance, one lifetime welcome voucher per verified mobile number.
- **Popup:** `WelcomeOfferPopup.tsx` delays 2.5s on public pages, supports 24h dismissal (`spexsy_welcome_dismissed_at`), and never blocks SEO or shows to staff/ineligible/claimed accounts.
- **Endpoints:** `GET /api/v1/vouchers/welcome/config`, `GET /api/v1/customers/me/vouchers*`, `POST /api/v1/customers/me/vouchers/welcome/claim`.
