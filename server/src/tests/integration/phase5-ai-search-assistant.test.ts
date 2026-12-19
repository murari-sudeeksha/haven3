import crypto from 'crypto';
import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadEnv, resetEnvCache } from '../../config/env';
import {
  propertyRepository,
  type PublicPropertySummary
} from '../../data-access/propertyRepository';
import { createApp } from '../../gateway/app';
import { defaultLLMClient } from '../../nlp-llm/geminiProvider';
import { searchService } from '../../application-services/searchService';
import { assistantService } from '../../application-services/assistantService';
import { LLMClient, type LLMProvider } from '../../nlp-llm/llmClient';

function makeProperty(overrides: Partial<PublicPropertySummary>): PublicPropertySummary {
  return {
    id: crypto.randomUUID(),
    seller_id: crypto.randomUUID(),
    title: '3 BHK Metro Flat',
    description: 'Near metro station with gym',
    type: 'APARTMENT',
    price: '7500000',
    bedrooms: 3,
    bathrooms: 3,
    area_sqft: 1700,
    address: 'Kondapur, Hyderabad',
    city: 'Hyderabad',
    state: 'Telangana',
    lat: 17.47,
    lng: 78.36,
    amenities: ['Gym', 'Parking'],
    status: 'AVAILABLE',
    created_at: new Date(),
    listing_id: crypto.randomUUID(),
    listing_status: 'PUBLISHED',
    published_at: new Date(),
    primary_image_url: '/uploads/properties/sample.png',
    image_count: 1,
    video_count: 0,
    average_rating: 4.5,
    review_count: 2,
    seller_name: 'Active Seller',
    seller_avatar: null,
    ...overrides
  };
}

describe('Phase 5: AI Search & AI Assistant (mocked LLM provider + mocked repository)', () => {
  let app: Express;
  let catalog: PublicPropertySummary[];

  beforeAll(() => {
    resetEnvCache();
    loadEnv({
      NODE_ENV: 'test',
      PORT: '5000',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
      JWT_SECRET: 'test-access-secret-key-at-least-16-chars',
      JWT_REFRESH_SECRET: 'test-refresh-secret-key-at-least-16-chars',
      GEMINI_API_KEY: 'mock-key-for-unit-tests',
      GEMINI_TIMEOUT_MS: '1000',
      CLIENT_URL: 'http://localhost:3000'
    });
    app = createApp();
  });

  beforeEach(() => {
    catalog = [
      makeProperty({
        title: '3 BHK Metro Flat in Kondapur',
        description: 'Spacious flat near metro station with gym',
        city: 'Hyderabad',
        state: 'Telangana',
        type: 'APARTMENT',
        bedrooms: 3,
        price: '7500000',
        amenities: ['Gym', 'Parking']
      }),
      makeProperty({
        title: '4 BHK Luxury Villa in Whitefield',
        description: 'Gated villa with pool',
        address: 'Whitefield Main Road, Bengaluru',
        city: 'Bengaluru',
        state: 'Karnataka',
        type: 'VILLA',
        bedrooms: 4,
        price: '25000000',
        amenities: ['Pool', 'Parking']
      })
    ];

    vi.spyOn(propertyRepository, 'searchPublished').mockImplementation(async (filters) => {
      const items = catalog
        .filter((p) => !filters.city || p.city?.toLowerCase().includes(filters.city.toLowerCase()))
        .filter((p) => filters.minPrice === undefined || Number(p.price) >= filters.minPrice)
        .filter((p) => filters.maxPrice === undefined || Number(p.price) <= filters.maxPrice)
        .filter((p) => filters.bedrooms === undefined || (p.bedrooms ?? 0) >= filters.bedrooms)
        .filter((p) => !filters.type || p.type.toLowerCase() === filters.type.toLowerCase())
        .filter((p) => {
          if (!filters.amenities?.length) return true;
          const set = new Set((p.amenities ?? []).map((a) => a.toLowerCase()));
          return filters.amenities.every((a) => set.has(a.toLowerCase()));
        })
        .filter((p) => {
          if (!filters.q) return true;
          const needle = filters.q.toLowerCase();
          return (
            p.title.toLowerCase().includes(needle) ||
            (p.description ?? '').toLowerCase().includes(needle) ||
            (p.address ?? '').toLowerCase().includes(needle) ||
            (p.city ?? '').toLowerCase().includes(needle)
          );
        });
      return { items, total: items.length };
    });
  });

  it('extracts structured filters via LLM, converts lakhs, whitelists keys, and returns real matching properties', async () => {
    vi.spyOn(defaultLLMClient, 'generate').mockResolvedValue({
      text: JSON.stringify({
        city: 'Hyderabad',
        maxPrice: 8_000_000,
        bedrooms: 3,
        type: 'APARTMENT',
        amenities: ['Gym'],
        nearbyFacilities: ['Metro Station'],
        injectedSqlField: 'DROP TABLE users'
      }),
      provider: 'gemini-mock',
      model: 'mock'
    });

    const res = await request(app).post('/api/search/ai').send({
      query: 'Find a 3 BHK flat in Hyderabad under 80 lakhs near a metro station with a gym.'
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.usedFallback).toBe(false);
    expect(res.body.data.filters.city).toBe('Hyderabad');
    expect(res.body.data.filters.maxPrice).toBe(8_000_000);
    expect(res.body.data.filters.bedrooms).toBe(3);
    expect(res.body.data.filters.injectedSqlField).toBeUndefined();
    expect(res.body.data.results).toHaveLength(1);
    expect(res.body.data.results[0].city).toBe('Hyderabad');
    expect(res.body.data.summary).toMatch(/Found 1 published property/i);
  });

  it('falls back to ILIKE keyword search when LLM returns malformed JSON / fails Zod', async () => {
    vi.spyOn(defaultLLMClient, 'generate').mockResolvedValue({
      text: '{ not valid json',
      provider: 'gemini-mock',
      model: 'mock'
    });

    const res = await request(app).post('/api/search/ai').send({
      query: 'Whitefield'
    });

    expect(res.status).toBe(200);
    expect(res.body.data.usedFallback).toBe(true);
    expect(res.body.data.filters.q).toBe('Whitefield');
    expect(res.body.data.results).toHaveLength(1);
    expect(res.body.data.results[0].city).toBe('Bengaluru');
  });

  it('falls back cleanly when LLM provider fails or times out', async () => {
    const slowProvider: LLMProvider = {
      name: 'slow-mock',
      isConfigured: () => true,
      generate: async () =>
        new Promise((resolve) =>
          setTimeout(() => resolve({ text: '{}', provider: 'slow', model: 'm' }), 300)
        )
    };
    const timeoutClient = new LLMClient(slowProvider);

    await expect(
      timeoutClient.generate({
        systemInstruction: 'sys',
        prompt: 'p',
        timeoutMs: 30
      })
    ).rejects.toThrow(/timed out/i);

    const errSpy = vi
      .spyOn(timeoutClient, 'generate')
      .mockRejectedValue(new Error('LLM request timed out after 30ms'));

    const timedOut = await searchService.aiSearch('Kondapur', { page: 1, limit: 10 }, timeoutClient);
    expect(errSpy).toHaveBeenCalled();
    expect(timedOut.usedFallback).toBe(true);
    expect(timedOut.fallbackReason).toMatch(/timed out/i);
    expect(timedOut.results).toHaveLength(1);
    expect(timedOut.results[0].city).toBe('Hyderabad');

    // API failure via HTTP endpoint
    vi.spyOn(defaultLLMClient, 'generate').mockRejectedValue(new Error('503 Gemini unavailable'));
    const failed = await request(app).post('/api/search/ai').send({ query: 'Hyderabad' });
    expect(failed.status).toBe(200);
    expect(failed.body.data.usedFallback).toBe(true);
    expect(failed.body.data.results).toHaveLength(1);
  });

  it('handles AI assistant conversation context, live DB recommendations, platform help & fallback', async () => {
    vi.spyOn(defaultLLMClient, 'generate').mockResolvedValue({
      text: JSON.stringify({
        reply: 'Based on your interest in Hyderabad, I recommend the 3 BHK Metro Flat in Kondapur for ₹75 lakhs.'
      }),
      provider: 'gemini-mock',
      model: 'mock'
    });

    const res = await request(app)
      .post('/api/assistant/chat')
      .send({
        message: 'Show me options under 80 lakhs',
        history: [{ role: 'user', content: 'I am looking for a 3 BHK apartment in Hyderabad' }]
      });

    expect(res.status).toBe(200);
    expect(res.body.data.usedFallback).toBe(false);
    expect(res.body.data.suggestedProperties).toHaveLength(1);
    expect(res.body.data.suggestedProperties[0].city).toBe('Hyderabad');

    // Fallback platform help response
    const brokenClient = new LLMClient({
      name: 'broken',
      isConfigured: () => false,
      generate: async () => {
        throw new Error('no key');
      }
    });
    const help = await assistantService.chat('How does Haven work?', [], brokenClient);
    expect(help.usedFallback).toBe(true);
    expect(help.intent).toBe('PLATFORM_HELP');
    expect(help.reply).toMatch(/buyers and sellers/i);
  });
});
