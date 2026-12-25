# SPEXSY — Catalog Integration (Phase 3.5)

- `MemoryProductRepository` reads active, non-archived spectacles from `MemoryCatalogManagementRepository`, so newly created active spectacles appear on `/api/v1/products` and archived spectacles disappear.
- `src/services/catalogApi.ts` provides typed frontend access for staff catalog and inventory operations.
