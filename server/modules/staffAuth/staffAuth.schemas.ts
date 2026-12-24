import { z } from 'zod';

export const staffRoleIdSchema = z.enum([
  'admin',
  'store_manager',
  'store_associate',
  'optometrist',
  'workshop_specialist',
]);

export const staffLoginStartSchema = z.object({
  email: z.string().trim().email('Please enter a valid staff email address.'),
});

export const staffLoginVerifySchema = z.object({
  challengeId: z.string().trim().min(6, 'Verification challenge ID is required.'),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Verification code must be 6 digits.'),
});

export const createStaffUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Valid staff email is required.'),
  roleId: staffRoleIdSchema,
  assignedStoreIds: z.array(z.string().trim().min(1)).min(1, 'Assign at least one store.'),
  allStoresAccess: z.boolean().optional().default(false),
});

export const updateStaffUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  roleId: staffRoleIdSchema.optional(),
});

export const updateStaffStatusSchema = z.object({
  isActive: z.boolean(),
});

export const updateStaffStoresSchema = z.object({
  assignedStoreIds: z.array(z.string().trim().min(1)).min(1, 'Assign at least one store.'),
  allStoresAccess: z.boolean().optional(),
});
