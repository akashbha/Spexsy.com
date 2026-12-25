# SPEXSY — Product Image Storage Architecture (Phase 3.7)

- Development catalog uses existing verified product imagery (`/src/assets/images/...`) associated per product and per variant.
- Future cloud storage will use a replaceable `ProductImageStorageProvider` backed by Supabase Storage without storing base64 images in `localStorage` or tracked source assets.
