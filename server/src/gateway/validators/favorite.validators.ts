import { z } from 'zod';

export const addFavoriteSchema = z.object({
  propertyId: z.string().uuid('Invalid property UUID format')
});
