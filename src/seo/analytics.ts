type EventName =
  | 'page_view'
  | 'store_locator_open'
  | 'store_selected'
  | 'store_view'
  | 'get_directions_click'
  | 'phone_call_click'
  | 'call_store_click'
  | 'whatsapp_click'
  | 'eye_checkup_started'
  | 'eye_checkup_requested'
  | 'appointment_started'
  | 'appointment_requested'
  | 'frame_trial_requested'
  | 'frame_request_started'
  | 'frame_request_submitted'
  | 'contact_lens_enquiry'
  | 'contact_lens_view'
  | 'product_view'
  | 'product_search'
  | 'collection_view'
  | 'wishlist_add'
  | 'delivery_area_check'
  | 'delivery_eligibility_checked'
  | 'welcome_offer_viewed'
  | 'welcome_offer_dismissed'
  | 'voucher_claim_started'
  | 'registration_completed'
  | 'voucher_claim_completed'
  | 'voucher_redeemed'
  | 'offers_opened'
  | 'offer_selected'
  | 'offer_branch_selected'
  | 'offer_whatsapp_clicked'
  | 'offers_minimised';

export interface TrackEventParams {
  offer_id?: string;
  branch_id?: string;
  source_page?: string;
}
declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}
let started = false;
const ga = import.meta.env.VITE_GA_ID;
const gtm = import.meta.env.VITE_GTM_ID;
function gtag(..._args: unknown[]) {
  window.dataLayer?.push(arguments);
}
export function startAnalytics() {
  if (navigator.doNotTrack === '1' || started || import.meta.env.VITE_ANALYTICS_ENABLED !== 'true')
    return;
  if (gtm ? !/^GTM-[A-Z0-9]+$/.test(gtm) : !/^G-[A-Z0-9]+$/.test(ga)) return;
  started = true;
  window.dataLayer ??= [];
  const s = document.createElement('script');
  s.async = true;
  if (gtm) {
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + gtm;
  } else {
    gtag('js', new Date());
    gtag('config', ga, {
      send_page_view: false,
      page_location: 'https://www.spexsy.in/',
      page_referrer: '',
      page_title: 'SPEXSY',
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ga;
  }
  document.head.append(s);
}
export function pageView(path: string) {
  if (!started) return;
  // Call only with registry paths. Never forward query strings, fragments or referrers.
  if (gtm) window.dataLayer?.push({ event: 'page_view', page_path: path });
  else
    gtag('event', 'page_view', {
      page_location: 'https://www.spexsy.in' + path,
      page_referrer: '',
      page_title: 'SPEXSY',
    });
}
export function track(
  name: EventName,
  previewOrParams: boolean | TrackEventParams = false,
  params?: TrackEventParams,
) {
  if (!started) return;
  const preview = typeof previewOrParams === 'boolean' ? previewOrParams : false;
  const payload = typeof previewOrParams === 'object' ? previewOrParams : params;
  const event = preview ? 'preview_' + name : name;
  // Never forward message contents or personal details to analytics.
  const safePayload = payload
    ? {
        ...(payload.offer_id ? { offer_id: payload.offer_id } : {}),
        ...(payload.branch_id ? { branch_id: payload.branch_id } : {}),
        ...(payload.source_page ? { source_page: payload.source_page } : {}),
      }
    : undefined;
  if (gtm) window.dataLayer?.push({ event, ...(safePayload || {}) });
  else if (safePayload && Object.keys(safePayload).length > 0) gtag('event', event, safePayload);
  else gtag('event', event);
}
