import { z } from 'zod';
import { ValidationError } from '../errors/AppError.js';

export const productQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    collection: z.string().trim().max(64).optional(),
    category: z.string().trim().max(40).optional(),
    shape: z.string().trim().max(40).optional(),
    material: z.string().trim().max(60).optional(),
    color: z.string().trim().max(40).optional(),
    sort: z.enum(['featured', 'name', 'weight-asc', 'weight-desc']).optional().default('featured'),
    page: z.coerce.number().int().min(1).max(100).optional().default(1),
    limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  })
  .strict();

export const availabilityQuerySchema = z
  .object({
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format.')
      .optional(),
    serviceId: z.string().trim().min(1).max(60).optional(),
  })
  .strict();

export const createEnquirySchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100),
    mobileNumber: z
      .string()
      .trim()
      .regex(/^[+\d\s()-]{8,18}$/, 'Please provide a valid mobile number.'),
    email: z.string().trim().email('Please provide a valid email address.').max(120).optional().or(z.literal('')),
    category: z.enum([
      'Eyewear Styling',
      'Eye Checkup',
      'Contact Lenses',
      'Frame Repair',
      'Kids Eyewear',
      'General',
    ]),
    message: z.string().trim().min(5, 'Message must be at least 5 characters.').max(1000),
    preferredStoreSlug: z.string().trim().max(80).optional(),
    consentGiven: z.literal(true, {
      message: 'Consent is required to submit an enquiry.',
    }),
  })
  .strict();

export function parseWithZod<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const flattened = result.error.flatten();
    const fields: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(flattened.fieldErrors)) {
      if (Array.isArray(v) && v.length > 0) {
        fields[k] = v;
      }
    }
    if (flattened.formErrors.length > 0) {
      fields._form = flattened.formErrors;
    }
    throw new ValidationError('Please check the submitted details.', fields);
  }
  return result.data;
}
