# Changelog

## [Unreleased] - feature/phase-3-backend
### Added
- Appointment booking contracts, in-memory repository, Zod schemas, and REST APIs (`SPX-APT-...`, `PENDING` manual approval, store slot/holiday config).
- Customer appointment booking/tracking integration (`BookAppointmentPage`, `AccountPage`) and staff queue/slot management (`StaffAppointmentsModule`, `DashboardPage`).
- Browser-rendered QR pixel decoding E2E test (`voucher-rendered-qr.spec.ts` using `jsQR` + `pngjs`).

### Fixed
- Synchronized `welcomeVoucher` in `PlatformContext` from `/api/v1/customers/me/vouchers/welcome/eligibility`.
- Removed unintended demo coin wallet balances (`14 coins`, `3-day streak`) from `createInitialCoinWallet()`.
- Replaced legacy preview text in `RequestFrameModal` with server-confirmed request details.
- Stabilized Playwright auth helpers (`DEV_STAFF_ACCOUNTS`, non-200 HTTP diagnostics).
