/**
 * Central application configuration for SPEXSY — Beyond Vision.
 * All public browser-safe overrides use the VITE_ prefix.
 * Private secrets and backend credentials must never be placed in client config.
 */

export const SITE_CONFIG = {
  brandName: 'SPEXSY',
  supportEmail: 'spexsy.support@gmail.com',
  tagline: 'Beyond Vision',
  fullTitle: 'SPEXSY — Beyond Vision',
  appUrl: import.meta.env?.VITE_APP_URL || '',
  apiBaseUrl: import.meta.env?.VITE_API_BASE_URL || '',
  whatsappNumber: (import.meta.env?.VITE_WHATSAPP_NUMBER || '').trim() || null,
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

