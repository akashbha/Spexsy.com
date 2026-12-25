# SPEXSY — Spectacle Variant Management (Phase 3.7)

- Each spectacle design supports multiple color variants (`id`, `name`, `hex`, `colorFamily`, `image`).
- Staff endpoints: `POST /api/v1/staff/products/:id/variants` and `PATCH /api/v1/staff/products/:id/variants/:variantId` (`products:manage`).
- Newly added variants default to `'unknown'` availability at both stores until configured.
