import { z } from 'zod';

export const reorderMediaSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().uuid('Invalid media UUID format'),
        order: z.coerce.number().int().min(0).max(10000)
      })
    )
    .min(1, 'Provide at least one media item to reorder')
    .max(100)
});
