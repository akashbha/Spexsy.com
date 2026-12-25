# SPEXSY — Privacy-Conscious Analytics & Conversions

Implemented in `src/seo/analytics.ts`:
- Respects `navigator.doNotTrack === '1'` and stays disabled unless `VITE_ANALYTICS_ENABLED=true` with a valid `VITE_GA_ID` or `VITE_GTM_ID`.
- Strips query parameters, fragments, and referrers (`page_location: 'https://www.spexsy.in' + path`).
- Disables `allow_google_signals` and `allow_ad_personalization_signals`.
- Supports acquisition events (`welcome_offer_viewed`, `welcome_offer_dismissed`, `voucher_claim_started`, `registration_completed`, `voucher_claim_completed`, `voucher_redeemed`, `appointment_requested`, `frame_request_submitted`, `delivery_eligibility_checked`) without ever transmitting PII, OTPs, or voucher codes.
