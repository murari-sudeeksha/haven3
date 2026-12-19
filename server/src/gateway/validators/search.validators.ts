import { z } from 'zod';
import { paginationQuerySchema } from './property.validators';

export const propertySearchQuerySchema = paginationQuerySchema.extend({
  city: z.string().trim().min(1).max(100).optional(),
  state: z.string().trim().min(1).max(100).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().positive().optional(),
  bedrooms: z.coerce.number().int().min(0).max(100).optional(),
  bathrooms: z.coerce.number().min(0).max(100).optional(),
  type: z.string().trim().min(1).max(60).optional(),
  amenities: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined;
      const list = Array.isArray(val) ? val : val.split(',');
      const cleaned = list.map((s) => s.trim()).filter((s) => s.length > 0);
      return cleaned.length > 0 ? cleaned : undefined;
    }),
  q: z.string().trim().min(1).max(200).optional(),
  sort: z
    .enum(['price_asc', 'price_desc', 'newest', 'price'])
    .optional()
    .default('newest')
    .transform((val) => (val === 'price' ? 'price_asc' : val))
});

export const featuredQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10)
});
