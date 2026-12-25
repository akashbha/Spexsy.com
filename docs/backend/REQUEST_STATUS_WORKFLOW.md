# SPEXSY — Frame Request Status Workflow (Phase 3.8)

- Valid statuses: `RECEIVED` -> `UNDER_REVIEW` -> `AVAILABLE_AT_STORE` -> `CUSTOMER_CONTACTED` -> `COMPLETED` | `UNAVAILABLE` | `CANCELLED`.
- `COMPLETED`, `UNAVAILABLE`, and `CANCELLED` are terminal states.
- Customers may cancel only while `RECEIVED` or `UNDER_REVIEW`.
- Every transition records `previousStatus`, `newStatus`, `actorKind`, `actorId`, `storeId`, and `timestamp`.
