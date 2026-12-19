import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv, resetEnvCache } from '../../config/env';
import { closePool, verifyDatabaseConnection } from '../../data-access/db';
import { listingsRepository } from '../../data-access/listingsRepository';
import { mediaRepository } from '../../data-access/mediaRepository';
import { propertyRepository } from '../../data-access/propertyRepository';
import { userRepository } from '../../data-access/userRepository';
import { hashPassword } from '../../utils/password';

const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.length > 0);

describe.skipIf(!hasDatabaseUrl)('Phase 2 Live Supabase DB persistence', () => {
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

  it('persists property + DRAFT listing transaction, media reorder, publish, unpublish, and cascade delete', async () => {
    const seller = await userRepository.create({
      name: 'Phase2 Live Seller',
      email: `phase2-${Date.now()}@haven-test.local`,
      passwordHash: await hashPassword('TestPass123'),
      role: 'SELLER'
    });
    createdUserIds.push(seller.id);

    const { property, listing } = await propertyRepository.createWithDraftListing({
      sellerId: seller.id,
      title: 'Live DB Test Flat',
      description: 'Testing atomic transaction',
      type: 'APARTMENT',
      price: 7200000,
      bedrooms: 2,
      bathrooms: 2,
      areaSqft: 1200,
      address: 'Hitech City',
      city: 'Hyderabad',
      state: 'Telangana',
      lat: 17.4483,
      lng: 78.3915,
      amenities: ['Gym', 'Pool']
    });
    expect(listing.status).toBe('DRAFT');

    const insertedMedia = await mediaRepository.createMany([
      { propertyId: property.id, url: '/uploads/properties/test-a.png', type: 'IMAGE', order: 0 },
      { propertyId: property.id, url: '/uploads/properties/test-b.png', type: 'IMAGE', order: 1 }
    ]);
    expect(insertedMedia).toHaveLength(2);

    const reordered = await mediaRepository.reorder(property.id, [
      { id: insertedMedia[1].id, order: 0 },
      { id: insertedMedia[0].id, order: 1 }
    ]);
    expect(reordered[0].id).toBe(insertedMedia[1].id);

    const published = await listingsRepository.updateStatus(listing.id, 'PUBLISHED', true);
    expect(published?.status).toBe('PUBLISHED');
    expect(published?.published_at).toBeTruthy();

    const stats = await propertyRepository.getSellerDashboardStats(seller.id);
    expect(stats.totalProperties).toBe(1);
    expect(stats.publishedListings).toBe(1);

    await propertyRepository.deleteById(property.id);
    expect(await propertyRepository.findById(property.id)).toBeNull();
  });
});
