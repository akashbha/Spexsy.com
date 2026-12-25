# SPEXSY — Contact Lens Inventory Management (Phase 3.5)

- Exact per-store, per-variant inventory is tracked exclusively for Contact Lenses (`Model B`) via `/api/v1/staff/inventory*`.
- `availableQuantity = quantityOnHand - reservedQuantity`.
- Enforces non-negative stock, `reservedQuantity <= quantityOnHand`, idempotency keys (`409` on duplicate), optimistic `expectedVersion` checks, and store-level RBAC (`assertStaffStoreAccess`).
