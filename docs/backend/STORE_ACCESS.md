# SPEXSY — Multi-Store Access Control (Phase 3.3)

Implemented in `server/authorization/storeAccess.ts`:
- Verified store IDs: `spexsy-kengeri`, `spexsy-mallathalli`.
- Single-store staff (`kengeri.manager@spexsy.local`, `mallathalli.staff@spexsy.local`) receive only their assigned store in `permittedStores`; `DashboardPage.tsx` automatically scopes to that store.
- Multi-store staff (`optom.dev@spexsy.local`) and `admin` (`allStoresAccess: true`) receive both stores and can switch via the branch selector.
- Store assignments are validated server-side via `assertValidStoreIds` and `assertStaffStoreAccess`.
