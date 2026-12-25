export interface WhatsAppFrameEnquiryParams {
  whatsappNumber?: string | null;
  productName: string;
  variantName: string;
  storeName: string;
  requestReference: string;
}

/**
 * Builds a customer-initiated `https://wa.me/...` URL with a prefilled message.
 * Never includes OTPs, session tokens, prescriptions, or unnecessary personal data.
 * Returns `null` if the store's WhatsApp Business number is unconfigured.
 */
export function buildFrameRequestWhatsAppUrl(
  params: WhatsAppFrameEnquiryParams
): string | null {
  const digits = (params.whatsappNumber || '').replace(/\D/g, '');
  if (digits.length < 10) return null;

  const message = [
    'Hello SPEXSY!',
    '',
    'I am interested in trying the following frame.',
    '',
    `Frame: ${params.productName}`,
    `Colour: ${params.variantName}`,
    `Preferred Store: ${params.storeName}`,
    `Request ID: ${params.requestReference}`,
    '',
    'Please confirm whether this design is available for an in-store trial.',
    '',
    'Thank you!',
  ].join('\n');

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
