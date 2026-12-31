/**
 * Central application configuration for SPEXSY — Beyond Vision.
 * All public browser-safe overrides use the VITE_ prefix.
 * Private secrets and backend credentials must never be placed in client config.
 */

const metaEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;

export const SITE_CONFIG = {
  privacyUrl: metaEnv?.VITE_PRIVACY_URL?.trim(),
  termsUrl: metaEnv?.VITE_TERMS_URL?.trim(),
  brandName: 'SPEXSY',
  supportEmail: 'spexsy.support@gmail.com',
  tagline: 'Beyond Vision',
  fullTitle: 'SPEXSY — Beyond Vision',
  appUrl: metaEnv?.VITE_APP_URL || '',
  apiBaseUrl: metaEnv?.VITE_API_BASE_URL || '',
  whatsappNumber: (metaEnv?.VITE_WHATSAPP_NUMBER || '').trim() || null,
  city: 'Bengaluru',
  branches: ['Kengeri', 'Mallathalli'] as const,
  palette: {
    ivory: '#F8F6EF',
    ink: '#151515',
    lime: '#D7F542',
    cobalt: '#3448F5',
    lavender: '#DCD2FF',
    tangerine: '#FF794A',
    hairline: '#E4E0D5',
  },
} as const;

