import type { PublicPropertySummary } from '../data-access/propertyRepository';
import type { DetectedIntent, ExtractedSearchEntities } from '../types/search.types';
import { formatIndianPrice } from '../utils/priceParser';

export const responseGenerator = {
  buildSearchSummary(
    filters: ExtractedSearchEntities & { q?: string },
    totalResults: number,
    usedFallback: boolean
  ): string {
    const parts: string[] = [];

    if (filters.bedrooms !== undefined) {
      parts.push(`${filters.bedrooms}+ BHK`);
    }
    if (filters.type) {
      parts.push(filters.type.toLowerCase());
    }
    if (filters.city) {
      parts.push(`in ${filters.city}`);
    }
    if (filters.minPrice !== undefined && filters.maxPrice !== undefined) {
      parts.push(
        `between ${formatIndianPrice(filters.minPrice)} and ${formatIndianPrice(filters.maxPrice)}`
      );
    } else if (filters.maxPrice !== undefined) {
      parts.push(`under ${formatIndianPrice(filters.maxPrice)}`);
    } else if (filters.minPrice !== undefined) {
      parts.push(`above ${formatIndianPrice(filters.minPrice)}`);
    }
    if (filters.amenities && filters.amenities.length > 0) {
      parts.push(`with ${filters.amenities.join(', ')}`);
    }
    if (filters.nearbyFacilities && filters.nearbyFacilities.length > 0) {
      parts.push(`near ${filters.nearbyFacilities.join(', ')}`);
    }
    if (filters.q) {
      parts.push(`matching "${filters.q}"`);
    }

    const filterPhrase = parts.length > 0 ? ` ${parts.join(' ')}` : '';
    const modeNote = usedFallback ? ' (using keyword fallback search)' : '';

    if (totalResults === 0) {
      return `No published properties found${filterPhrase}${modeNote}. Try broadening your budget, city, or amenities.`;
    }

    const noun = totalResults === 1 ? 'property' : 'properties';
    return `Found ${totalResults} published ${noun}${filterPhrase}${modeNote}.`;
  },

  buildFallbackAssistantReply(
    intent: DetectedIntent,
    properties: PublicPropertySummary[]
  ): string {
    if (intent === 'PLATFORM_HELP') {
      return (
        'Haven connects property buyers and sellers across major Indian cities. ' +
        'Buyers can search using filters or AI natural language (e.g., "3 BHK flat in Hyderabad under 80 lakhs"), ' +
        'save favorites, read/post 1–5 star reviews, send inquiries, and chat with sellers in real time. ' +
        'Sellers can create properties (saved as DRAFT), upload photos/videos, publish listings (at least 1 image is required), ' +
        'manage inquiries, and view analytics.'
      );
    }

    if (properties.length === 0) {
      return (
        "I couldn't find matching published listings for that request right now. " +
        'Try asking with a city, property type, or budget (for example: "2 BHK apartment in Bengaluru under 90 lakhs").'
      );
    }

    const highlights = properties
      .slice(0, 3)
      .map(
        (p) =>
          `• ${p.title}${p.city ? ` (${p.city})` : ''} — ${formatIndianPrice(Number(p.price))}`
      )
      .join('\n');

    return `Here are ${properties.length} published ${
      properties.length === 1 ? 'listing' : 'listings'
    } from Haven that match your request:\n${highlights}`;
  }
};
