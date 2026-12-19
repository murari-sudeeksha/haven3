import { z } from 'zod';
import {
  LISTING_STATUSES,
  REVIEW_STATUSES,
  USER_ROLES,
  USER_STATUSES
} from '../../config/constants';
import { paginationQuerySchema } from './property.validators';

export const adminUsersQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().min(1).max(120).optional(),
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(USER_STATUSES).optional()
});

export const adminUpdateUserStatusSchema = z.object({
  status: z.enum(USER_STATUSES)
});

export const adminUpdateUserRoleSchema = z.object({
  role: z.enum(USER_ROLES)
});

export const adminListingsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().min(1).max(120).optional(),
  status: z.enum(LISTING_STATUSES).optional()
});

export const adminUpdateListingStatusSchema = z.object({
  status: z.enum(LISTING_STATUSES)
});

export const adminReviewsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().min(1).max(120).optional(),
  status: z.enum(REVIEW_STATUSES).optional()
});

export const adminUpdateReviewStatusSchema = z.object({
  status: z.enum(REVIEW_STATUSES)
});

export const adminReportsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30)
});
