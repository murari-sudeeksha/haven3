import { z } from 'zod';
import { LISTING_STATUSES } from '../../config/constants';
import { paginationQuerySchema } from './property.validators';

export const listingsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(LISTING_STATUSES).optional()
});

export const flagListingSchema = z
  .object({
    reason: z.string().trim().min(3).max(500).optional()
  })
  .optional();
