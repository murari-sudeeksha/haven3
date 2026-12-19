import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv, resetEnvCache } from '../../config/env';
import { closePool, verifyDatabaseConnection } from '../../data-access/db';
import { inquiryRepository } from '../../data-access/inquiryRepository';
import { listingsRepository } from '../../data-access/listingsRepository';
import { notificationsRepository } from '../../data-access/notificationsRepository';
import { propertyRepository } from '../../data-access/propertyRepository';
import { userRepository } from '../../data-access/userRepository';
import { hashPassword } from '../../utils/password';

const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.length > 0);

describe.skipIf(!hasDatabaseUrl)('Phase 4 Live Supabase DB persistence', () => {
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

  it('persists inquiries, chat_messages, and notifications with read status updates', async () => {
    const pw = await hashPassword('TestPass123');
    const seller = await userRepository.create({
      name: 'P4 Seller',
      email: `p4-seller-${Date.now()}@haven-test.local`,
      passwordHash: pw,
      role: 'SELLER'
    });
    const buyer = await userRepository.create({
      name: 'P4 Buyer',
      email: `p4-buyer-${Date.now()}@haven-test.local`,
      passwordHash: pw,
      role: 'BUYER'
    });
    createdUserIds.push(seller.id, buyer.id);

    const { property, listing } = await propertyRepository.createWithDraftListing({
      sellerId: seller.id,
      title: 'P4 Chat Property',
      description: 'Testing chat persistence',
      type: 'APARTMENT',
      price: 6500000,
      bedrooms: 2,
      bathrooms: 2,
      areaSqft: 1100,
      address: 'Madhapur',
      city: 'Hyderabad',
      state: 'Telangana',
      lat: 17.44,
      lng: 78.39,
      amenities: ['Parking']
    });
    await listingsRepository.updateStatus(listing.id, 'PUBLISHED', true);

    const inquiry = await inquiryRepository.create({
      propertyId: property.id,
      buyerId: buyer.id,
      sellerId: seller.id,
      message: 'Is parking covered?'
    });
    expect(inquiry.status).toBe('OPEN');

    const msg = await inquiryRepository.createChatMessage({
      inquiryId: inquiry.id,
      senderId: seller.id,
      body: 'Yes, covered basement parking!'
    });
    expect(msg.created_at).toBeTruthy();

    const history = await inquiryRepository.getChatMessages(inquiry.id, { page: 1, limit: 20 });
    expect(history.total).toBe(1);

    const notif = await notificationsRepository.create({
      userId: buyer.id,
      type: 'NEW_CHAT_MESSAGE',
      message: 'Seller replied to your inquiry',
      channel: 'EMAIL_AND_IN_APP'
    });
    expect(await notificationsRepository.getUnreadCount(buyer.id)).toBe(1);

    await notificationsRepository.markAsRead(notif.id, buyer.id);
    expect(await notificationsRepository.getUnreadCount(buyer.id)).toBe(0);
  });
});
