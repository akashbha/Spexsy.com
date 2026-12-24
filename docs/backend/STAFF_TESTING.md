# SPEXSY — Staff Auth & RBAC Testing Guide (Phase 3.3)

Run all backend tests (Phase 3.1 + 3.2 + 3.3):
```bash
npm run test:api
```
- `tests/backend/staffAuth.test.ts`: Staff login/verify, session restoration, logout, inactive staff rejection, customer/staff session separation, and production guardrail (`503`).
- `tests/backend/staffRbacAndStores.test.ts`: Kengeri/Mallathalli/multi-store isolation, admin-only staff management, last-active-admin protection, immediate session revocation on deactivation, and audit log events.
