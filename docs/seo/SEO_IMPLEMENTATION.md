# SPEXSY — SEO Implementation Summary (Phase 3.6)

- **Canonical & Domain:** All indexable routes emit canonical URLs under `https://www.spexsy.in`.
- **Structured Data:** `Organization`, `WebSite`, `LocalBusiness` (`Optician`), `BreadcrumbList`, `Product` (without fabricated prices/reviews), and `FAQPage` where applicable.
- **Welcome Offer Popup:** `WelcomeOfferPopup.tsx` delays 2.5s, never blocks initial prerendered HTML or crawlers, and hides on `/dashboard`, `/account`, `/prescriptions`, and `/rewards`.
- **Contact Lens Local SEO:** Aligned with the confirmed 4 km default delivery radius per store (administrator-configurable) and staff-approved beyond-radius requests.
