# SPEXSY — Local Backend Setup

## Prerequisites
- Node.js `>= 20.x` (verified on `v24.21.0`)
- npm `>= 10.x`

## Commands
- **Start Backend API only (`http://127.0.0.1:3001`):**
  ```bash
  npm run dev:api
  ```
- **Start Frontend (`:3000`) + Backend (`:3001`) together (with Vite `/api` proxy):**
  ```bash
  npm run dev:full
  ```
- **Run Backend TypeScript check:**
  ```bash
  npm run typecheck:api
  ```
- **Run Backend HTTP Integration Tests:**
  ```bash
  npm run test:api
  ```

## Notes
- No Docker or cloud Supabase connection is required for Phase 3.1 (`DATA_PROVIDER=memory`).
- Temporary memory records (e.g., `POST /api/v1/enquiries`) do not persist across server restarts.
