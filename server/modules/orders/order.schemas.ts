import { z } from 'zod';

export const structuredDeliveryAddressSchema = z.object({
  recipientName: z.string().trim().min(2, 'Recipient name is required.'),
  deliveryPhone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Valid 10-digit Indian mobile number is required.'),
  houseFlat: z.string().trim().min(1, 'House / flat / building number is required.'),
  streetLocality: z.string().trim().min(3, 'Street and locality are required.'),
  landmark: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2, 'City is required.'),
  state: z.string().trim().min(2, 'State is required.'),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Valid 6-digit PIN code is required.'),
  instructions: z.string().trim().max(200).optional(),
});

export const createOrderSchema = z.object({
  fulfilmentMethod: z.enum(['LOCAL_DELIVERY', 'STORE_PICKUP', 'SPECIAL_DELIVERY']),
  assignedStoreId: z.enum(['kengeri', 'mallathalli']),
  deliveryAddress: z.string().max(400).optional(),
  deliveryAddressDetails: structuredDeliveryAddressSchema.optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  specialDeliveryRequestId: z.string().max(80).optional(),
  paymentMethod: z.enum(['RAZORPAY', 'COD', 'PAY_AT_STORE']),
  idempotencyKey: z.string().max(100).optional(),
});

export const verifyRazorpayPaymentSchema = z.object({
  providerOrderId: z.string().min(1),
  providerPaymentId: z.string().min(1),
  signature: z.string().min(1),
});

export const updateOrderStatusSchema = z.object({
  orderStatus: z
    .enum([
      'PENDING_PAYMENT',
      'PENDING_REVIEW',
      'CONFIRMED',
      'PREPARING',
      'READY_FOR_PICKUP',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'COLLECTED',
      'CANCELLED',
    ])
    .optional(),
  paymentStatus: z
    .enum(['PENDING', 'PAID', 'FAILED', 'COD_PENDING', 'REFUND_PENDING', 'REFUNDED'])
    .optional(),
  note: z.string().max(300).optional(),
});
