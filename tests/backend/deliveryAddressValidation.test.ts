import { describe, it, expect } from 'vitest';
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
