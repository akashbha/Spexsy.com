# Search and measurement activation

## Search engines

1. Verify the spexsy.in domain in [Search Console](https://search.google.com/search-console) via the owner's DNS TXT record. For the www URL-prefix property, VITE_GOOGLE_SITE_VERIFICATION accepts the verification meta content only. Set the public token in Vercel and rebuild. Keep server secrets out of VITE variables.
2. Check live HTTPS responses for /, /shop, /book, /contact-lenses, /stores, both branches, /learn/frame-size and an unknown path. Confirm one www canonical and a genuine missing-page response. Inspect initial HTML without JavaScript and the rendered page. Confirm the production host has no preview noindex header.
3. Submit [the production sitemap](https://www.spexsy.in/sitemap.xml) after deployment. Run URL Inspection on the priority pages and request indexing once when appropriate. Track submitted versus indexed pages, unexpected soft 404s, redirects and Google-selected canonicals.
4. Verify [Bing Webmaster Tools](https://www.bing.com/webmasters/) by Search Console import or VITE_BING_VERIFICATION with the msvalidate.01 content. Rebuild, verify and submit the same sitemap.
5. Review queries weekly by page, brand, locality, device and language. Monitor crawl errors, indexing, Core Web Vitals and manual actions. Use a 28-day field window for p75 LCP, INP and CLS when traffic supports it.

## GA4 and GTM

Tracking defaults to off. Enable only after a privacy review and implementing any required visitor consent controls. The build flag alone is not a consent manager. Set VITE_ANALYTICS_ENABLED=true and choose one of VITE_GA_ID (G-…) or VITE_GTM_ID (GTM-…). GTM wins if both are set. Respect Do Not Track. Test via a separate test property.

Disable automatic page views, Enhanced Measurement for history, searches, forms, downloads and outbound links, automatic user-provided data and advertising integrations. In GTM configure a single GA4 destination with send_page_view false and an allowlisted custom-event trigger. Set page_location from the canonical host and safe page_path. Never forward raw browser URLs, page referrers, data layer dumps, clicked URLs, form values, precise coordinates, medical details, names, email addresses, phone numbers or file names. Avoid session recording. Inspect network payloads before enabling a production tag.

| Events | Interpretation |
| --- | --- |
| page_view | Public registry path only, no search parameters or fragments |
| store_locator_open, store_selected | Locator entry and branch selection or detail view |
| get_directions_click, phone_call_click, whatsapp_click | Intent to use the action. No confirmation of a call, trip or message |
| eye_checkup_started | First step continued for a checkup |
| eye_checkup_requested, frame_trial_requested | Explicit WhatsApp request handoff. Visitors must send the message |
| contact_lens_enquiry, delivery_area_check | Contact lens WhatsApp click or manual/GPS eligibility check |
| product_view, wishlist_add | Product page visit or save action |
| preview_* | Demo submission only. Exclude from key events and revenue reports |

Use one conversion per business goal. A WhatsApp click and its specific request event represent the same interaction. Test direct loads, back navigation, filters and repeated clicks in Tag Assistant and GA4 DebugView. Confirm only one tag loader is active, forms generate no automatic events and no payload includes the clicked telephone or WhatsApp URL. Business Profile performance requires separate account access. No third-party accounts were configured.
