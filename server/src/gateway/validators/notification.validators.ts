import { z } from 'zod';
import { paginationQuerySchema } from './property.validators';

export const listNotificationsQuerySchema = paginationQuerySchema.extend({
  isRead: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true'))
});
