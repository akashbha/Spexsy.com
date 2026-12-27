import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import { handleApiRequest } from '../../server/router.js';
import { loadServerConfig } from '../../server/config/env.js';
import { structuredDeliveryAddressSchema } from '../../server/modules/orders/order.schemas.js';

describe('Structured Delivery Address Validation', () => {
  const validAddress = {
    recipientName: 'Aarav Sharma',
    deliveryPhone: '9876543210',
    houseFlat: '42A',
    streetLocality: '2nd Cross, Kengeri',
    landmark: 'Near Metro',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560060',
  };

  it('accepts a valid complete structured delivery address', () => {
    const parsed = structuredDeliveryAddressSchema.safeParse(validAddress);
    expect(parsed.success).toBe(true);
  });

  it('rejects missing recipient name, house number, locality, city, or state', () => {
    expect(structuredDeliveryAddressSchema.safeParse({ ...validAddress, recipientName: 'A' }).success).toBe(false);
    expect(structuredDeliveryAddressSchema.safeParse({ ...validAddress, houseFlat: '' }).success).toBe(false);
    expect(structuredDeliveryAddressSchema.safeParse({ ...validAddress, streetLocality: 'ab' }).success).toBe(false);
    expect(structuredDeliveryAddressSchema.safeParse({ ...validAddress, city: '' }).success).toBe(false);
    expect(structuredDeliveryAddressSchema.safeParse({ ...validAddress, state: '' }).success).toBe(false);
  });

  it('rejects invalid 10-digit phone numbers and 6-digit PIN codes', () => {
    expect(structuredDeliveryAddressSchema.safeParse({ ...validAddress, deliveryPhone: '12345' }).success).toBe(false);
    expect(structuredDeliveryAddressSchema.safeParse({ ...validAddress, pincode: '56006' }).success).toBe(false);
    expect(structuredDeliveryAddressSchema.safeParse({ ...validAddress, pincode: 'ABC123' }).success).toBe(false);
  });
});

describe('Order API Structured Delivery Address Persistence', () => {
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    const config = loadServerConfig();
    server = http.createServer((req, res) => {
      void handleApiRequest(req, res, config);
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (addr && typeof addr === 'object') {
      baseUrl = `http://127.0.0.1:${addr.port}`;
    }
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('persists server-serialized deliveryAddressDetails and ignores untrusted client deliveryAddress', async () => {
    const mobileNumber = `9${String(Date.now()).slice(-9)}`;
    const regStart = await fetch(`${baseUrl}/api/v1/auth/register/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Aarav Sharma',
        email: `order-addr-${Date.now()}@spexsy.in`,
        mobileNumber,
        consentGiven: true,
      }),
    });
    expect(regStart.status).toBe(200);
    const regStartJson = (await regStart.json()) as { data: { challengeId: string } };
    const challengeId = regStartJson.data.challengeId;

    const devOtpRes = await fetch(`${baseUrl}/api/v1/auth/dev/last-otp?challengeId=${encodeURIComponent(challengeId)}`);
    expect(devOtpRes.status).toBe(200);
    const devOtpJson = (await devOtpRes.json()) as { data: { otp: string } };

    const regVerify = await fetch(`${baseUrl}/api/v1/auth/register/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeId, otp: devOtpJson.data.otp }),
    });
    expect(regVerify.status).toBe(201);
    const cookie = regVerify.headers.get('set-cookie')?.split(';')[0] ?? '';
    expect(cookie).toContain('spexsy_');

    // Fetch a published contact lens product
    const prodRes = await fetch(`${baseUrl}/api/v1/contact-lenses/products`);
    expect(prodRes.status).toBe(200);
    const prodJson = (await prodRes.json()) as {
      data: { items?: Array<{ id: string; variants: Array<{ id: string }> }>; products?: Array<{ id: string; variants: Array<{ id: string }> }> };
    };
    const products = prodJson.data.items ?? prodJson.data.products ?? [];
    const product = products[0];
    const variant = product.variants[0];

    // Add to cart
    const cartRes = await fetch(`${baseUrl}/api/v1/customers/me/cart/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        productId: product.id,
        variantId: variant.id,
        eyeSelection: 'left',
        quantity: 1,
        idempotencyKey: `cart-${Date.now()}`,
      }),
    });
    expect(cartRes.status).toBe(201);

    // Place LOCAL_DELIVERY COD order with untrusted deliveryAddress override
    const orderRes = await fetch(`${baseUrl}/api/v1/customers/me/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        fulfilmentMethod: 'LOCAL_DELIVERY',
        assignedStoreId: 'kengeri',
        deliveryAddress: 'UNTRUSTED OVERRIDE',
        deliveryAddressDetails: {
          recipientName: 'Aarav Sharma',
          deliveryPhone: '9876543210',
          houseFlat: '42A',
          streetLocality: '2nd Cross, Kengeri',
          landmark: 'Near Metro',
          city: 'Bengaluru',
          state: 'Karnataka',
          pincode: '560060',
        },
        latitude: 12.9172,
        longitude: 77.4852,
        paymentMethod: 'COD',
        idempotencyKey: `order-${Date.now()}`,
      }),
    });
    expect(orderRes.status).toBe(201);
    const orderJson = (await orderRes.json()) as { data: { order: { deliveryAddress?: string } } };
    expect(orderJson.data.order.deliveryAddress).toBe(
      'Aarav Sharma, 9876543210, 42A, 2nd Cross, Kengeri, Near Metro, Bengaluru, Karnataka, 560060'
    );
  });
});
