import { propertySearch } from '../business-services/propertySearch';
import type {
  PropertySortOption,
  PublicPropertySearchFilters,
  PublicPropertySummary
} from '../data-access/propertyRepository';
import { defaultLLMClient } from '../nlp-llm/geminiProvider';
import { extractJsonFromText, type LLMClient } from '../nlp-llm/llmClient';
import { nluProcessor } from '../nlp-llm/nluProcessor';
import { llmSearchFilterSchema, whitelistSearchFilters } from '../nlp-llm/outputSchemas';
import {
  AI_SEARCH_SYSTEM_INSTRUCTION,
  buildSearchExtractionPrompt
} from '../nlp-llm/promptTemplates';
import { responseGenerator } from '../nlp-llm/responseGenerator';
import type { AiSearchResponse, ExtractedSearchEntities } from '../types/search.types';
import { logger } from '../utils/logger';

export const searchService = {
  async searchProperties(filters: PublicPropertySearchFilters) {
    return propertySearch.searchPublished(filters);
  },

  async getPropertyDetail(propertyId: string) {
    return propertySearch.getPublishedPropertyDetail(propertyId);
  },

  async getFeaturedProperties(limit = 10) {
    return propertySearch.getFeaturedProperties(limit);
  },

  async aiSearch(
    rawQuery: string,
    options: { page: number; limit: number },
    llmClient: LLMClient = defaultLLMClient
  ): Promise<AiSearchResponse<PublicPropertySummary>> {
    // 1. NLU pre-processing: sanitize, detect intent, extract local entities & Indian currency
    const nlu = nluProcessor.process(rawQuery);

    let usedFallback = false;
    let fallbackReason: string | undefined;
    let finalFilters: ExtractedSearchEntities & { q?: string } = {};

    // 2. Call LLM provider to extract/refine structured JSON filters
    try {
      const llmResult = await llmClient.generate({
        systemInstruction: AI_SEARCH_SYSTEM_INSTRUCTION,
        prompt: buildSearchExtractionPrompt(nlu.sanitizedQuery),
        expectJson: true,
        temperature: 0.1
      });

      const parsedJson = extractJsonFromText(llmResult.text);
      const validated = llmSearchFilterSchema.safeParse(parsedJson);

      if (!validated.success) {
        throw new Error('LLM output failed Zod schema validation');
      }

      // Merge LLM output with deterministic local NLU extraction (local INR parser fills missing bounds)
      const merged: Record<string, unknown> = {
        ...nlu.entities,
        ...Object.fromEntries(
          Object.entries(validated.data).filter(([, v]) => v !== undefined)
        )
      };

      // Always keep safe whitelist only
      finalFilters = whitelistSearchFilters(merged);
    } catch (err) {
      usedFallback = true;
      fallbackReason = err instanceof Error ? err.message : 'LLM extraction unavailable';
      logger.warn('AI search falling back to keyword ILIKE search', {
        reason: fallbackReason
      });

      // Fallback uses parameterized ILIKE across title, description, address, city
      const keyword = nluProcessor.extractFallbackKeyword(nlu.sanitizedQuery);
      finalFilters = {
        q: keyword
      };
    }

    const sort: PropertySortOption = finalFilters.sort ?? 'newest';

    // 3. Execute parameterized DB search (PUBLISHED listings + ACTIVE sellers ONLY)
    const searchResult = await propertySearch.searchPublished({
      city: finalFilters.city,
      state: finalFilters.state,
      minPrice: finalFilters.minPrice,
      maxPrice: finalFilters.maxPrice,
      bedrooms: finalFilters.bedrooms,
      bathrooms: finalFilters.bathrooms,
      type: finalFilters.type,
      amenities: finalFilters.amenities,
      q: finalFilters.q,
      sort,
      page: options.page,
      limit: options.limit
    });

    // 4. Generate natural-language summary grounded in actual DB results
    const summary = responseGenerator.buildSearchSummary(
      finalFilters,
      searchResult.pagination.total,
      usedFallback
    );

    return {
      summary,
      filters: finalFilters,
      results: searchResult.items,
      pagination: searchResult.pagination,
      usedFallback,
      ...(fallbackReason ? { fallbackReason } : {})
    };
  }
};
