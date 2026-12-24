# SPEXSY — Backend Testing Guide

Automated tests live in `tests/backend/` and run against a real local `node:http` server on an ephemeral port (`127.0.0.1:0`):

- **`tests/backend/api.test.ts`:** Tests `/api/health`, `/api/v1/health/ready`, `/api/v1/stores*`, `/api/v1/products*`, `/api/v1/collections`, `/api/v1/appointment-services`, `/api/v1/stores/:slug/availability`, `POST /api/v1/enquiries`, 400/404/405/415 error envelopes, request IDs, and `spexsyApi` client integration.
- **`tests/backend/auth_and_prod.test.ts`:** Tests production memory-provider guard (`503 CONFIGURATION_ERROR`), untrusted header rejection, and `requireAuth` / `requireStaffRole` RBAC enforcement.

## Commands
```bash
npm run typecheck:api
npm run test:api
```
