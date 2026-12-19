import fs from 'fs';
import path from 'path';
import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadEnv, resetEnvCache } from '../../config/env';
import { propertyRepository } from '../../data-access/propertyRepository';
import { createApp } from '../../gateway/app';

describe('Phase 7: Swagger, Security Headers, CORS, Rate Limiting & SQLi Safeguards', () => {
  let app: Express;

  beforeAll(() => {
    resetEnvCache();
    loadEnv({
      NODE_ENV: 'test',
      PORT: '5000',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
      JWT_SECRET: 'test-access-secret-key-at-least-16-chars',
      JWT_REFRESH_SECRET: 'test-refresh-secret-key-at-least-16-chars',
      CLIENT_URL: 'http://localhost:3000'
    });
    app = createApp();
  });

  it('serves Swagger UI at /api/docs and valid OpenAPI 3.0 spec at /api/docs.json', async () => {
    const ui = await request(app).get('/api/docs/').redirects(1);
    expect(ui.status).toBe(200);
    expect(ui.headers['content-type']).toMatch(/text\/html/);
    expect(ui.text).toMatch(/Haven API Documentation/i);

    const spec = await request(app).get('/api/docs.json');
    expect(spec.status).toBe(200);
    expect(spec.body.openapi).toBe('3.0.3');
    expect(spec.body.components.securitySchemes.BearerAuth).toBeDefined();

    // Spot-check every major route group is documented
    for (const requiredPath of [
      '/health',
      '/auth/register',
      '/auth/login',
      '/auth/refresh',
      '/properties',
      '/properties/featured',
      '/listings/{id}/publish',
      '/properties/{propertyId}/media',
      '/favorites',
      '/properties/{propertyId}/reviews',
      '/inquiries',
      '/inquiries/{inquiryId}/messages',
      '/notifications',
      '/search/ai',
      '/assistant/chat',
      '/admin/dashboard',
      '/admin/users',
      '/admin/moderation/listings',
      '/admin/analytics/reports',
      '/integrations/geocode',
      '/integrations/payments/featured-listing'
    ]) {
      expect(spec.body.paths[requiredPath]).toBeDefined();
    }
  });

  it('sets Helmet security headers, hides x-powered-by, and enforces CORS CLIENT_URL restriction', async () => {
    const allowed = await request(app)
      .get('/api/health/ping')
      .set('Origin', 'http://localhost:3000');
    expect(allowed.status).toBe(200);
    expect(allowed.headers['x-content-type-options']).toBe('nosniff');
    expect(allowed.headers['x-powered-by']).toBeUndefined();
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');

    const blocked = await request(app)
      .get('/api/health/ping')
      .set('Origin', 'https://evil-attacker.example.com');
    expect(blocked.status).toBe(403);
    expect(blocked.body.success).toBe(false);
    expect(blocked.body.message).toMatch(/CORS/i);
  });

  it('returns 400 for invalid UUIDs and handles SQL-injection payloads safely as parameters', async () => {
    const badUuid = await request(app).get('/api/properties/not-a-valid-uuid');
    expect(badUuid.status).toBe(400);
    expect(badUuid.body.success).toBe(false);

    const searchSpy = vi
      .spyOn(propertyRepository, 'searchPublished')
      .mockResolvedValue({ items: [], total: 0 });

    const sqli = await request(app).get(
      "/api/properties?city=Hyderabad' OR '1'='1; DROP TABLE users;--&sort=price;DROP TABLE users"
    );
    // Invalid sort rejected strictly by Zod whitelist (400)
    expect(sqli.status).toBe(400);

    const sqliQuery = await request(app).get(
      "/api/properties?q=' OR 1=1 --&sort=price_asc"
    );
    expect(sqliQuery.status).toBe(200);
    expect(searchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        q: "' OR 1=1 --",
        sort: 'price_asc'
      })
    );
  });

  it('enforces auth rate limiting returning 429 after threshold', async () => {
    const rateApp = createApp();
    let saw429 = false;
    for (let i = 0; i < 18; i += 1) {
      const res = await request(rateApp)
        .post('/api/auth/login')
        .send({ email: 'invalid' });
      if (res.status === 429) {
        saw429 = true;
        expect(res.body.success).toBe(false);
        break;
      }
    }
    expect(saw429).toBe(true);
  });

  it('ensures .env.example contains all required keys with no secret values', () => {
    const envExamplePath = path.resolve(process.cwd(), '.env.example');
    const content = fs.readFileSync(envExamplePath, 'utf8');
    for (const key of [
      'DATABASE_URL=',
      'JWT_SECRET=',
      'JWT_REFRESH_SECRET=',
      'GEMINI_API_KEY=',
      'PORT=',
      'CLIENT_URL='
    ]) {
      expect(content).toContain(key);
    }
    // Must not contain real Postgres URLs or Gemini keys
    expect(content).not.toMatch(/postgresql:\/\//i);
    expect(content).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
  });
});
