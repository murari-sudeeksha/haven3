import { z } from 'zod';
import { INQUIRY_STATUSES } from '../../config/constants';
import { paginationQuerySchema } from './property.validators';

export const inquiryIdParamSchema = z.object({
  inquiryId: z.string().uuid('Invalid inquiry UUID format')
});

export const createInquirySchema = z.object({
  propertyId: z.string().uuid('Invalid property UUID format'),
  message: z
    .string()
    .trim()
    .min(5, 'Inquiry message must be at least 5 characters')
    .max(2000, 'Inquiry message must be at most 2000 characters')
});

export const listInquiriesQuerySchema = paginationQuerySchema.extend({
  status: z.enum(INQUIRY_STATUSES).optional()
});

export const sendMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Message body cannot be empty')
    .max(2000, 'Message body cannot exceed 2000 characters')
});
