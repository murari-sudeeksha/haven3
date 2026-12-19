import { z } from 'zod';
import { LISTING_STATUSES } from '../../config/constants';

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid UUID format')
});

export const propertyIdParamSchema = z.object({
  propertyId: z.string().uuid('Invalid property UUID format')
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export const sellerPropertiesQuerySchema = paginationQuerySchema.extend({
  listingStatus: z.enum(LISTING_STATUSES).optional()
});

export const createPropertySchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(180),
  description: z.string().trim().max(5000).nullable().optional(),
  type: z.string().trim().min(2, 'Property type is required').max(60),
  price: z.coerce.number().positive('Price must be greater than 0').max(1_000_000_000_000),
  bedrooms: z.coerce.number().int().min(0).max(100).nullable().optional(),
  bathrooms: z.coerce.number().min(0).max(100).nullable().optional(),
  area_sqft: z.coerce.number().positive('Area must be greater than 0').max(10_000_000).nullable().optional(),
  address: z.string().trim().min(3).max(500).nullable().optional(),
  city: z.string().trim().min(2).max(100).nullable().optional(),
  state: z.string().trim().min(2).max(100).nullable().optional(),
  lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  lng: z.coerce.number().min(-180).max(180).nullable().optional(),
  amenities: z.array(z.string().trim().min(1).max(80)).max(50).optional().default([])
});

export const updatePropertySchema = z
  .object({
    title: z.string().trim().min(3).max(180).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    type: z.string().trim().min(2).max(60).optional(),
    price: z.coerce.number().positive().max(1_000_000_000_000).optional(),
    bedrooms: z.coerce.number().int().min(0).max(100).nullable().optional(),
    bathrooms: z.coerce.number().min(0).max(100).nullable().optional(),
    area_sqft: z.coerce.number().positive().max(10_000_000).nullable().optional(),
    address: z.string().trim().min(3).max(500).nullable().optional(),
    city: z.string().trim().min(2).max(100).nullable().optional(),
    state: z.string().trim().min(2).max(100).nullable().optional(),
    lat: z.coerce.number().min(-90).max(90).nullable().optional(),
    lng: z.coerce.number().min(-180).max(180).nullable().optional(),
    amenities: z.array(z.string().trim().min(1).max(80)).max(50).optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one property field to update'
  });
