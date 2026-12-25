# SPEXSY — Customer-Initiated WhatsApp Integration (Phase 3.8)

- Implemented in `src/utils/whatsapp.ts` (`buildFrameRequestWhatsAppUrl`).
- Generates `https://wa.me/<digits>?text=<encoded>` only when a store's WhatsApp number is configured; otherwise returns `null` so the UI falls back to calling the store.
- Never includes OTPs, session tokens, prescriptions, or unnecessary personal data.
