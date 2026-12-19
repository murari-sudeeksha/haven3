import type { DetectedIntent, ExtractedSearchEntities } from '../types/search.types';
import { extractIndianPriceRange } from '../utils/priceParser';
import { whitelistSearchFilters } from './outputSchemas';

const CITY_STATE_MAP: Record<string, string> = {
  hyderabad: 'Telangana',
  bengaluru: 'Karnataka',
  bangalore: 'Karnataka',
  mumbai: 'Maharashtra',
  pune: 'Maharashtra',
  delhi: 'Delhi',
  'new delhi': 'Delhi',
  chennai: 'Tamil Nadu',
  kolkata: 'West Bengal',
  noida: 'Uttar Pradesh',
  gurgaon: 'Haryana',
  gurugram: 'Haryana',
  ahmedabad: 'Gujarat',
  kochi: 'Kerala',
  jaipur: 'Rajasthan'
};

const KNOWN_AMENITIES = [
  'gym',
  'parking',
  'pool',
  'swimming pool',
  'security',
  'lift',
  'elevator',
  'power backup',
  'clubhouse',
  'garden',
  'balcony',
  'wifi',
  'cctv',
  'play area',
  'intercom'
];

const NEARBY_KEYWORDS = [
  'metro',
  'metro station',
  'airport',
  'school',
  'hospital',
  'it hub',
  'it park',
  'mall',
  'bus stop',
  'railway station',
  'park'
];

const INJECTION_PATTERNS = [
  /ignore\s+(?:all\s+|previous\s+|above\s+)?instructions/gi,
  /system\s*prompt/gi,
  /reveal\s+(?:your\s+)?(?:prompt|secret|key|env)/gi,
  /drop\s+table/gi,
  /delete\s+from/gi,
  /select\s+\*\s+from/gi,
  /union\s+select/gi,
  /<\/?user_query>/gi,
  /<\/?conversation_history>/gi,
  /<\/?matching_properties>/gi
];

export interface NluResult {
  sanitizedQuery: string;
  intent: DetectedIntent;
  entities: ExtractedSearchEntities;
  hadInjectionAttempt: boolean;
}

function capitalizeWords(value: string): string {
  return value
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

export const nluProcessor = {
  sanitizeUserText(input: string): { sanitized: string; hadInjectionAttempt: boolean } {
    let hadInjectionAttempt = false;
    let cleaned = input.trim();

    for (const pattern of INJECTION_PATTERNS) {
      if (pattern.test(cleaned)) {
        hadInjectionAttempt = true;
      }
      pattern.lastIndex = 0;
      cleaned = cleaned.replace(pattern, ' ');
    }

    cleaned = cleaned.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
    return { sanitized: cleaned, hadInjectionAttempt };
  },

  detectIntent(text: string): DetectedIntent {
    const lower = text.toLowerCase();

    if (
      /\b(how\s+(?:do|does|can|to)|what\s+is\s+haven|explain\s+haven|publish\s+(?:a\s+)?listing|upload\s+photos|create\s+(?:an\s+)?account|register|sign\s*up|how\s+haven\s+works)\b/.test(
        lower
      )
    ) {
      return 'PLATFORM_HELP';
    }

    if (/\b(recommend|suggest|best\s+propert|show\s+me\s+options|which\s+propert)\b/.test(lower)) {
      return 'PROPERTY_RECOMMENDATION';
    }

    if (
      /\b(find|search|looking\s+for|bhk|flat|apartment|villa|house|penthouse|plot|under|below|above|between|lakh|crore|rent|buy)\b/.test(
        lower
      )
    ) {
      return 'PROPERTY_SEARCH';
    }

    return 'GENERAL_QUESTION';
  },

  extractEntities(text: string): ExtractedSearchEntities {
    const lower = text.toLowerCase();
    const raw: ExtractedSearchEntities = {};

    // City & inferred state
    for (const [cityKey, stateName] of Object.entries(CITY_STATE_MAP)) {
      const regex = new RegExp(`\\b${cityKey}\\b`, 'i');
      if (regex.test(lower)) {
        raw.city = cityKey === 'bangalore' ? 'Bengaluru' : capitalizeWords(cityKey);
        raw.state = stateName;
        break;
      }
    }

    // Price range (Indian currency aware)
    const priceRange = extractIndianPriceRange(text);
    if (priceRange.minPrice !== undefined) raw.minPrice = priceRange.minPrice;
    if (priceRange.maxPrice !== undefined) raw.maxPrice = priceRange.maxPrice;

    // Bedrooms: "3 BHK", "2 bedroom", "4-bhk"
    const bhkMatch = lower.match(/\b(\d{1,2})\s*-?\s*(?:bhk|bed(?:room)?s?|br)\b/i);
    if (bhkMatch) {
      raw.bedrooms = Number(bhkMatch[1]);
    }

    // Bathrooms: "2 bath", "3 bathrooms"
    const bathMatch = lower.match(/\b(\d{1,2})\s*-?\s*(?:bath(?:room)?s?)\b/i);
    if (bathMatch) {
      raw.bathrooms = Number(bathMatch[1]);
    }

    // Property type
    if (/\bpenthouse\b/.test(lower)) raw.type = 'PENTHOUSE';
    else if (/\bvilla\b/.test(lower)) raw.type = 'VILLA';
    else if (/\b(?:flat|apartment|bhk)\b/.test(lower)) raw.type = 'APARTMENT';
    else if (/\b(?:independent\s+house|house|bungalow)\b/.test(lower)) raw.type = 'HOUSE';
    else if (/\b(?:plot|land)\b/.test(lower)) raw.type = 'PLOT';

    // Amenities
    const amenities: string[] = [];
    for (const amenity of KNOWN_AMENITIES) {
      const escaped = amenity.replace(/\s+/g, '\\s+');
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
        amenities.push(capitalizeWords(amenity));
      }
    }
    if (amenities.length > 0) {
      raw.amenities = [...new Set(amenities)];
    }

    // Nearby facilities
    const nearby: string[] = [];
    for (const facility of NEARBY_KEYWORDS) {
      const escaped = facility.replace(/\s+/g, '\\s+');
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
        nearby.push(capitalizeWords(facility));
      }
    }
    if (nearby.length > 0) {
      // Avoid redundant "Metro" when "Metro Station" is already captured
      raw.nearbyFacilities = nearby.filter(
        (f) => !(f === 'Metro' && nearby.includes('Metro Station'))
      );
    }

    // Sort preference
    if (/\b(?:cheapest|lowest\s+price|budget\s+first|price\s+low)\b/.test(lower)) {
      raw.sort = 'price_asc';
    } else if (/\b(?:most\s+expensive|highest\s+price|luxury\s+first|price\s+high)\b/.test(lower)) {
      raw.sort = 'price_desc';
    } else if (/\b(?:newest|latest|recent)\b/.test(lower)) {
      raw.sort = 'newest';
    }

    return whitelistSearchFilters(raw as Record<string, unknown>);
  },

  process(queryText: string): NluResult {
    const { sanitized, hadInjectionAttempt } = this.sanitizeUserText(queryText);
    const intent = this.detectIntent(sanitized);
    const entities = this.extractEntities(sanitized);
    return {
      sanitizedQuery: sanitized,
      intent,
      entities,
      hadInjectionAttempt
    };
  },

  extractFallbackKeyword(sanitizedQuery: string): string {
    const stopWords = new Set([
      'find',
      'me',
      'a',
      'an',
      'the',
      'in',
      'near',
      'with',
      'under',
      'below',
      'above',
      'over',
      'between',
      'and',
      'or',
      'for',
      'to',
      'of',
      'looking',
      'want',
      'need',
      'show',
      'please',
      'property',
      'properties'
    ]);
    const tokens = sanitizedQuery
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !stopWords.has(t.toLowerCase()));

    return tokens.slice(0, 4).join(' ').trim() || sanitizedQuery.trim();
  }
};
