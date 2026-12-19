import { z } from 'zod';

export const geocodeBodySchema = z.object({
  address: z.string().trim().min(3, 'Address must be at least 3 characters').max(500),
  city: z.string().trim().min(2).max(100).optional(),
  state: z.string().trim().min(2).max(100).optional()
});

export const featuredPaymentBodySchema = z.object({
  propertyId: z.string().uuid('Invalid property UUID format'),
  plan: z.enum(['STANDARD_7D', 'PREMIUM_30D', 'SPOTLIGHT_90D'])
});
