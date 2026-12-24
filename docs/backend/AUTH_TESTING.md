# SPEXSY — Authentication & Session Testing Guide (Phase 3.2)

## Automated Vitest Suite
Run the full backend API and authentication test suite:
```bash
npm run test:api
```
Phase 3.2 adds:
- `tests/backend/registration.test.ts`: Registration start/verify, Indian `+91` mobile & email normalization, consent validation, duplicate account rejection (`400`), and non-exposure of OTPs in public responses.
- `tests/backend/auth.test.ts`: Login & recovery OTP flows, non-enumeration on unknown mobile numbers, rejection of hardcoded `482910`, max attempt lockout (`429`), expired challenge rejection (`400`), resend cooldown (`429`), purpose binding (`register` vs `login`), and production guardrails (`AUTH_PROVIDER=development` / `/api/v1/auth/dev/last-otp` blocked when `APP_ENV=production`).
- `tests/backend/session.test.ts`: `HttpOnly` / `SameSite=Lax` cookie issuance, `GET /api/v1/auth/session`, `GET /api/v1/customers/me` (`401` unauthenticated, `401` on spoofed `x-customer-id` header), `POST /api/v1/auth/logout` revocation, and multi-customer session isolation.

## Local Browser Verification
1. Start the API and Vite dev servers in separate terminals:
   ```bash
   npm run dev:api
   npm run dev
   ```
2. Open `http://localhost:3000/account`.
3. Submit registration or sign-in to obtain a `challengeId`.
4. For local QA only, retrieve the generated 6-digit OTP from:
   `http://localhost:3000/api/v1/auth/dev/last-otp?challengeId=<challengeId>`
5. Submit the OTP, verify session persistence across browser reload, and verify `Sign Out`.
