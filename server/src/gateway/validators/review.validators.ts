import { z } from 'zod';
import { paginationQuerySchema } from './property.validators';

export const createReviewSchema = z.object({
  rating: z.coerce
    .number()
    .int('Rating must be a whole number')
    .min(1, 'Rating must be between 1 and 5')
    .max(5, 'Rating must be between 1 and 5'),
  comment: z.string().trim().min(1).max(2000).nullable().optional().default(null)
});

export const updateReviewSchema = z
  .object({
    rating: z.coerce.number().int().min(1).max(5).optional(),
    comment: z.string().trim().min(1).max(2000).nullable().optional()
  })
  .refine((data) => data.rating !== undefined || data.comment !== undefined, {
    message: 'Provide rating or comment to update'
  });

export const sellerReviewsQuerySchema = paginationQuerySchema.extend({
  propertyId: z.string().uuid('Invalid property UUID format').optional()
});
