import { z } from 'zod';
import type { ExtractedSearchEntities } from '../types/search.types';

export const ALLOWED_SEARCH_FILTER_KEYS = new Set<keyof ExtractedSearchEntities>([
  'city',
  'state',
  'minPrice',
  'maxPrice',
  'bedrooms',
  'bathrooms',
  'type',
  'amenities',
  'nearbyFacilities',
  'sort'
]);

const optionalPositiveNumber = z
  .number()
  .finite()
  .positive()
  .max(1_000_000_000_000)
  .nullable()
  .optional()
  .transform((v) => (v === null ? undefined : v));

const optionalNonNegativeInt = z
  .number()
  .int()
  .min(0)
  .max(50)
  .nullable()
  .optional()
  .transform((v) => (v === null ? undefined : v));

const optionalCleanString = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .nullable()
  .optional()
  .transform((v) => (v === null ? undefined : v));

export const llmSearchFilterSchema = z.object({
  city: optionalCleanString,
  state: optionalCleanString,
  minPrice: optionalPositiveNumber,
  maxPrice: optionalPositiveNumber,
  bedrooms: optionalNonNegativeInt,
  bathrooms: optionalNonNegativeInt,
  type: optionalCleanString,
  amenities: z
    .array(z.string().trim().min(1).max(60))
    .max(15)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  nearbyFacilities: z
    .array(z.string().trim().min(1).max(60))
    .max(10)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  sort: z
    .enum(['price_asc', 'price_desc', 'newest'])
    .nullable()
    .optional()
    .transform((v) => (v === null ? undefined : v))
});

export const llmAssistantReplySchema = z.object({
  reply: z.string().trim().min(1).max(2000),
  suggestedFilters: llmSearchFilterSchema.optional()
});

/**
 * Explicitly strips any key not in ALLOWED_SEARCH_FILTER_KEYS and prevents
 * unsafe values (SQL fragments, inverted price ranges) from reaching SQL queries.
 */
export function whitelistSearchFilters(
  raw: Record<string, unknown>
): ExtractedSearchEntities {
  const safe: ExtractedSearchEntities = {};

  for (const key of Object.keys(raw)) {
    if (!ALLOWED_SEARCH_FILTER_KEYS.has(key as keyof ExtractedSearchEntities)) {
      continue;
    }
    const typedKey = key as keyof ExtractedSearchEntities;
    const value = raw[key];
    if (value === undefined || value === null) {
      continue;
    }
    (safe as Record<string, unknown>)[typedKey] = value;
  }

  // Strip suspicious SQL/control tokens from free-text filter fields.
  const sanitizeText = (val: string | undefined): string | undefined => {
    if (!val) return undefined;
    const cleaned = val.replace(/[;'"`\\]/g, '').replace(/--/g, '').trim();
    if (!cleaned || /\b(DROP|DELETE|INSERT|UPDATE|UNION|SELECT|ALTER|TRUNCATE)\b/i.test(cleaned)) {
      return undefined;
    }
    return cleaned;
  };

  safe.city = sanitizeText(safe.city);
  safe.state = sanitizeText(safe.state);
  safe.type = sanitizeText(safe.type);

  if (safe.amenities) {
    safe.amenities = safe.amenities
      .map((a) => sanitizeText(a))
      .filter((a): a is string => Boolean(a));
    if (safe.amenities.length === 0) delete safe.amenities;
  }
  if (safe.nearbyFacilities) {
    safe.nearbyFacilities = safe.nearbyFacilities
      .map((f) => sanitizeText(f))
      .filter((f): f is string => Boolean(f));
    if (safe.nearbyFacilities.length === 0) delete safe.nearbyFacilities;
  }

  if (
    safe.minPrice !== undefined &&
    safe.maxPrice !== undefined &&
    safe.minPrice > safe.maxPrice
  ) {
    const tmp = safe.minPrice;
    safe.minPrice = safe.maxPrice;
    safe.maxPrice = tmp;
  }

  // Remove undefined keys cleanly
  return Object.fromEntries(
    Object.entries(safe).filter(([, v]) => v !== undefined)
  ) as ExtractedSearchEntities;
}
