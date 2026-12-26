# SPEXSY — Consolidated Defect Register (Phase 7.2 Reconciled)

| Issue ID | Severity | Status | Evidence Type | Module | Title | Release Blocker |
| --- | --- | --- | --- | --- | --- | --- |
| SPX-P1-001 | P1 | OPEN | PRODUCTION VERIFIED | Catalog / Prod Data | Production spectacle (`/api/v1/products`) and contact lens (`/api/v1/contact-lenses/products`) catalogs return 0 published items in `spexsy-prod` | YES |
| SPX-P1-002 | P1 | OPEN | PRODUCTION VERIFIED | Auth / UAT | Interactive end-to-end browser UAT for Google OAuth, customer Email OTP, staff Email OTP, and logout on `www.spexsy.in` pending | YES |
| SPX-P1-003 | P1 | RESOLVED (DEV) / PENDING PROD | SOURCE CONFIRMED | Vouchers / Auth | Welcome voucher eligibility updated to allow verified email/Google (`023` applied to `spexsy-dev`; pending `spexsy-prod` approval) | YES (until prod migration) |
| SPX-P1-004 | P1 | RESOLVED (DEV) / PENDING PROD | SOURCE CONFIRMED | Vouchers / DB | `reward_configurations.welcome_voucher_validity_days` aligned to `30` (`022` applied to `spexsy-dev`; pending `spexsy-prod` approval) | YES (until prod migration) |
| SPX-P2-001 | P2 | OPEN | PRODUCTION VERIFIED | Security Headers | `Content-Security-Policy` and `X-Frame-Options` headers absent on `https://www.spexsy.in/` | NO |
| SPX-P2-002 | P2 | OPEN | SOURCE CONFIRMED | Tooling / Lint | `npm run lint` only runs `tsc --noEmit` rather than ESLint | NO |
| SPX-P2-003 | P2 | OPEN | SOURCE CONFIRMED | Catalog / Frontend | `SpexsyContext.tsx:115` initializes `products` with `INITIAL_SAMPLE_PRODUCTS` before/if backend sync | NO |
| SPX-P2-004 | P2 | OPEN | SOURCE CONFIRMED | Health / Readiness | `server/router.ts:81` reports `databaseConnected` from config flags rather than a live DB query | NO |
| SPX-P3-001 | P3 | OPEN | SOURCE CONFIRMED | UI / Copy | `BookAppointmentPage.tsx:493` contains internal comment `Honest Demo Pending State` | NO |
