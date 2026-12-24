import { z } from 'zod';
import { ValidationError } from '../../errors/AppError.js';

export function normalizeIndianMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  let local10 = digits;
  if (digits.length === 12 && digits.startsWith('91')) {
    local10 = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    local10 = digits.slice(1);
  }
  if (!/^[6-9]\d{9}$/.test(local10)) {
    throw new ValidationError('Please enter a valid 10-digit Indian mobile number.', {
      mobileNumber: ['Enter a valid 10-digit Indian mobile number starting with 6–9.'],
    });
  }
  return `+91${local10}`;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export const registerStartSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
    mobileNumber: z.string().trim().min(8).max(20),
    email: z.string().trim().email('Please enter a valid email address.').max(120),
    preferredStoreId: z.string().trim().max(60).optional(),
    birthMonth: z.string().trim().max(20).optional(),
    consentGiven: z.literal(true, {
      message: 'Please accept the SPEXSY terms and privacy notice to continue.',
    }),
  })
  .strict();

export const loginStartSchema = z
  .object({
    mobileNumber: z.string().trim().min(8).max(20),
  })
  .strict();

export const otpVerifySchema = z
  .object({
    challengeId: z.string().trim().min(6).max(120),
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Verification code must be 6 digits.'),
  })
  .strict();

export const otpResendSchema = z
  .object({
    challengeId: z.string().trim().min(6).max(120),
  })
  .strict();
