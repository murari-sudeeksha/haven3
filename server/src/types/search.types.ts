import type { PropertySortOption } from '../data-access/propertyRepository';

export type DetectedIntent =
  | 'PROPERTY_SEARCH'
  | 'PROPERTY_RECOMMENDATION'
  | 'PLATFORM_HELP'
  | 'GENERAL_QUESTION';

export interface ExtractedSearchEntities {
  city?: string;
  state?: string;
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number;
  bathrooms?: number;
  type?: string;
  amenities?: string[];
  nearbyFacilities?: string[];
  sort?: PropertySortOption;
}

export interface AssistantHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiSearchResponse<T = unknown> {
  summary: string;
  filters: ExtractedSearchEntities & { q?: string };
  results: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  usedFallback: boolean;
  fallbackReason?: string;
}

export interface AssistantChatResponse<T = unknown> {
  reply: string;
  intent: DetectedIntent;
  suggestedProperties: T[];
  usedFallback: boolean;
  fallbackReason?: string;
}
