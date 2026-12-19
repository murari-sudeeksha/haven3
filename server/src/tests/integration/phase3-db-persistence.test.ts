import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv, resetEnvCache } from '../../config/env';
import { closePool, verifyDatabaseConnection } from '../../data-access/db';
import { favoritesRepository } from '../../data-access/favoritesRepository';
import { listingsRepository } from '../../data-access/listingsRepository';
import { propertyRepository } from '../../data-access/propertyRepository';
import { reviewsRepository } from '../../data-access/reviewsRepository';
import { userRepository } from '../../data-access/userRepository';
import { hashPassword } from '../../utils/password';

const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.length > 0);

describe.skipIf(!hasDatabaseUrl)('Phase 3 Live Supabase DB persistence', () => {
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    resetEnvCache();
    loadEnv();
    await verifyDatabaseConnection();
  });

  afterAll(async () => {
    for (const uid of createdUserIds) {
      await userRepository.deleteById(uid).catch(() => undefined);
    }
    await closePool();
  });

  it('searches published properties, persists favorites and visible reviews, and computes average rating', async () => {
    const pw = await hashPassword('TestPass123');
    const seller = await userRepository.create({
      name: 'P3 Seller',
      email: `p3-seller-${Date.now()}@haven-test.local`,
      passwordHash: pw,
      role: 'SELLER'
    });
    createdUserIds.push(seller.id);

    const buyer = await userRepository.create({
      name: 'P3 Buyer',
      email: `p3-buyer-${Date.now()}@haven-test.local`,
      passwordHash: pw,
      role: 'BUYER'
    });
    createdUserIds.push(buyer.id);

    const { property, listing } = await propertyRepository.createWithDraftListing({
      sellerId: seller.id,
      title: 'UniqueP3SearchToken Villa',
      description: 'Live discovery test',
      type: 'VILLA',
      price: 9500000,
      bedrooms: 3,
      bathrooms: 3,
      areaSqft: 2200,
      address: 'Jubilee Hills',
      city: 'Hyderabad',
      state: 'Telangana',
      lat: 17.43,
      lng: 78.41,
      amenities: ['Gym', 'Pool']
    });

    // DRAFT must not appear
    const beforePub = await propertyRepository.searchPublished({
      q: 'UniqueP3SearchToken',
      sort: 'newest',
      page: 1,
      limit: 10
    });
    expect(beforePub.total).toBe(0);

    await listingsRepository.updateStatus(listing.id, 'PUBLISHED', true);

    const afterPub = await propertyRepository.searchPublished({
      q: 'UniqueP3SearchToken',
      amenities: ['gym'],
      sort: 'price_asc',
      page: 1,
      limit: 10
    });
    expect(afterPub.total).toBe(1);

    await favoritesRepository.add(buyer.id, property.id);
    const favs = await favoritesRepository.findByUser(buyer.id, { page: 1, limit: 10 });
    expect(favs.total).toBe(1);

    await reviewsRepository.create({
      propertyId: property.id,
      userId: buyer.id,
      rating: 5,
      comment: 'Excellent live test property'
    });
    const revList = await reviewsRepository.getVisibleByProperty(property.id, {
      page: 1,
      limit: 10
    });
    expect(revList.summary.averageRating).toBe(5);
    expect(revList.summary.totalReviews).toBe(1);
  });
});
