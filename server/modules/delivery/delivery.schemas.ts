import { z } from 'zod';

export const updateStoreDeliveryConfigSchema = z.object({
  deliveryEnabled: z.boolean().optional(),
  radiusKm: z
    .number()
    .min(0.5)
    .max(4, 'Standard delivery radius cannot exceed the owner-approved 4 km limit.')
    .optional(),
  deliveryChargePaise: z.number().int().min(0).optional(),
  minOrderPaise: z.number().int().min(0).optional(),
  pickupEnabled: z.boolean().optional(),
  specialDeliveryEnabled: z.boolean().optional(),
});

export const checkDeliveryEligibilitySchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  subtotalPaise: z.number().int().min(0).optional(),
});

export const createSpecialDeliveryRequestSchema = z.object({
  deliveryAddress: z.string().min(5).max(400),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  preferredStoreId: z.enum(['kengeri', 'mallathalli']),
  notes: z.string().max(400).optional(),
});

export const updateSpecialDeliveryStatusSchema = z.object({
  status: z.enum([
    'REQUESTED',
    'UNDER_REVIEW',
    'APPROVED',
    'DECLINED',
    'CUSTOMER_CONTACTED',
    'CANCELLED',
  ]),
  assignedStoreId: z.enum(['kengeri', 'mallathalli']).optional(),
  customDeliveryChargePaise: z.number().int().min(0).optional(),
});
