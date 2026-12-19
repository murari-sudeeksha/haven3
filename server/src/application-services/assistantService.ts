import { propertySearch } from '../business-services/propertySearch';
import type { PublicPropertySummary } from '../data-access/propertyRepository';
import { defaultLLMClient } from '../nlp-llm/geminiProvider';
import { extractJsonFromText, type LLMClient } from '../nlp-llm/llmClient';
import { nluProcessor } from '../nlp-llm/nluProcessor';
import { llmAssistantReplySchema, whitelistSearchFilters } from '../nlp-llm/outputSchemas';
import {
  AI_ASSISTANT_SYSTEM_INSTRUCTION,
  buildAssistantPrompt
} from '../nlp-llm/promptTemplates';
import { responseGenerator } from '../nlp-llm/responseGenerator';
import type {
  AssistantChatResponse,
  AssistantHistoryMessage,
  ExtractedSearchEntities
} from '../types/search.types';
import { logger } from '../utils/logger';

export const assistantService = {
  async chat(
    message: string,
    history: AssistantHistoryMessage[] = [],
    llmClient: LLMClient = defaultLLMClient
  ): Promise<AssistantChatResponse<PublicPropertySummary>> {
    // 1. NLU pre-processing using current message + recent user history for context
    const sanitizedHistory: AssistantHistoryMessage[] = history.slice(-8).map((m) => ({
      role: m.role,
      content: nluProcessor.sanitizeUserText(m.content).sanitized
    }));

    const nlu = nluProcessor.process(message);
    let contextFilters: ExtractedSearchEntities = { ...nlu.entities };

    // Carry forward city/type/budget from recent user message if current message is a follow-up
    if (
      contextFilters.city === undefined &&
      contextFilters.type === undefined &&
      contextFilters.bedrooms === undefined
    ) {
      for (let i = sanitizedHistory.length - 1; i >= 0; i -= 1) {
        if (sanitizedHistory[i].role === 'user') {
          const prevEntities = nluProcessor.extractEntities(sanitizedHistory[i].content);
          if (Object.keys(prevEntities).length > 0) {
            contextFilters = whitelistSearchFilters({
              ...prevEntities,
              ...contextFilters
            });
            break;
          }
        }
      }
    }

    // 2. Retrieve matching real PUBLISHED properties from PostgreSQL (never fabricate)
    let suggestedProperties: PublicPropertySummary[] = [];
    if (nlu.intent !== 'PLATFORM_HELP') {
      const searchRes = await propertySearch.searchPublished({
        city: contextFilters.city,
        state: contextFilters.state,
        minPrice: contextFilters.minPrice,
        maxPrice: contextFilters.maxPrice,
        bedrooms: contextFilters.bedrooms,
        bathrooms: contextFilters.bathrooms,
        type: contextFilters.type,
        amenities: contextFilters.amenities,
        sort: contextFilters.sort ?? 'newest',
        page: 1,
        limit: 5
      });
      suggestedProperties = searchRes.items;
    }

    const propertiesContext = suggestedProperties.map((p) => ({
      id: p.id,
      title: p.title,
      city: p.city,
      type: p.type,
      price: Number(p.price),
      bedrooms: p.bedrooms,
      amenities: p.amenities
    }));

    // 3. Generate reply via LLM client (falls back deterministically on failure/timeout/missing key)
    try {
      const llmResult = await llmClient.generate({
        systemInstruction: AI_ASSISTANT_SYSTEM_INSTRUCTION,
        prompt: buildAssistantPrompt({
          message: nlu.sanitizedQuery,
          history: sanitizedHistory,
          propertiesContext
        }),
        expectJson: true,
        temperature: 0.3
      });

      const parsedJson = extractJsonFromText(llmResult.text);
      const validated = llmAssistantReplySchema.safeParse(parsedJson);
      if (!validated.success) {
        throw new Error('Assistant LLM output failed Zod schema validation');
      }

      return {
        reply: validated.data.reply,
        intent: nlu.intent,
        suggestedProperties,
        usedFallback: false
      };
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Assistant LLM unavailable';
      logger.warn('AI assistant falling back to deterministic response', { reason });

      return {
        reply: responseGenerator.buildFallbackAssistantReply(nlu.intent, suggestedProperties),
        intent: nlu.intent,
        suggestedProperties,
        usedFallback: true,
        fallbackReason: reason
      };
    }
  }
};
