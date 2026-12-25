# SPEXSY — Product Management (Phase 3.5)

- **Model A (Spectacles & Eyewear):** Managed via `/api/v1/staff/products*`. Supports create, update, archive/activate, variants, and per-store `available`/`unavailable`/`unknown` status. Public `/api/v1/products*` responses omit `priceInr`.
- **Model B (Contact Lenses):** Managed via `/api/v1/staff/contact-lenses*`. Supports power/cylinder/axis/addition options, pack size, replacement schedule, `prescriptionRequired`, and `sellingPricePaise`.
