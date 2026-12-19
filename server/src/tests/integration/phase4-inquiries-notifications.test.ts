import crypto from 'crypto';
import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadEnv, resetEnvCache } from '../../config/env';
import { inquiryRepository } from '../../data-access/inquiryRepository';
import { notificationsRepository } from '../../data-access/notificationsRepository';
import { propertyRepository } from '../../data-access/propertyRepository';
import { userRepository } from '../../data-access/userRepository';
import { createApp } from '../../gateway/app';
import { notificationSender } from '../../integrations/email-sms/mockNotificationSender';
import type { PublicUser } from '../../types/auth.types';
import type {
  ChatMessageRow,
  InquiryRow,
  ListingRow,
  NotificationRow,
  PropertyRow
} from '../../types/domain.types';
import { signAccessToken } from '../../utils/jwt';

describe('Phase 4: Inquiries, REST Chat & Notifications API (mocked repositories)', () => {
  let app: Express;

  const users = new Map<string, PublicUser>();
  const properties = new Map<string, PropertyRow>();
  const listings = new Map<string, ListingRow>();
  const inquiries = new Map<string, InquiryRow>();
  const messages = new Map<string, ChatMessageRow>();
  const notifications = new Map<string, NotificationRow>();

  let buyerA: PublicUser;
  let buyerB: PublicUser;
  let sellerA: PublicUser;
  let buyerAToken: string;
  let buyerBToken: string;
  let sellerAToken: string;
  let pubProp: PropertyRow;
  let draftProp: PropertyRow;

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

  beforeEach(() => {
    users.clear();
    properties.clear();
    listings.clear();
    inquiries.clear();
    messages.clear();
    notifications.clear();

    buyerA = {
      id: crypto.randomUUID(),
      name: 'Buyer Alice',
      email: 'alice@haven.test',
      role: 'BUYER',
      phone: '+91 9000000010',
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };
    buyerB = {
      id: crypto.randomUUID(),
      name: 'Buyer Bob',
      email: 'bob@haven.test',
      role: 'BUYER',
      phone: null,
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };
    sellerA = {
      id: crypto.randomUUID(),
      name: 'Seller Carol',
      email: 'carol@haven.test',
      role: 'SELLER',
      phone: '+91 9000000020',
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };
    for (const u of [buyerA, buyerB, sellerA]) users.set(u.id, u);

    buyerAToken = signAccessToken(buyerA.id, 'BUYER');
    buyerBToken = signAccessToken(buyerB.id, 'BUYER');
    sellerAToken = signAccessToken(sellerA.id, 'SELLER');

    pubProp = {
      id: crypto.randomUUID(),
      seller_id: sellerA.id,
      title: '3 BHK Kondapur Apartment',
      description: 'Near metro',
      type: 'APARTMENT',
      price: '7800000',
      bedrooms: 3,
      bathrooms: 3,
      area_sqft: 1750,
      address: 'Kondapur Main Rd',
      city: 'Hyderabad',
      state: 'Telangana',
      lat: 17.47,
      lng: 78.36,
      amenities: ['Gym'],
      status: 'AVAILABLE',
      created_at: new Date()
    };
    draftProp = { ...pubProp, id: crypto.randomUUID(), title: 'Draft Flat' };
    properties.set(pubProp.id, pubProp);
    properties.set(draftProp.id, draftProp);
    listings.set(crypto.randomUUID(), {
      id: crypto.randomUUID(),
      property_id: pubProp.id,
      status: 'PUBLISHED',
      published_at: new Date()
    });
    listings.set(crypto.randomUUID(), {
      id: crypto.randomUUID(),
      property_id: draftProp.id,
      status: 'DRAFT',
      published_at: null
    });

    vi.spyOn(userRepository, 'findById').mockImplementation(async (id) => users.get(id) ?? null);
    vi.spyOn(notificationSender, 'send').mockResolvedValue(undefined);

    vi.spyOn(propertyRepository, 'findPublishedDetailById').mockImplementation(async (id) => {
      const p = properties.get(id);
      if (!p) return null;
      const l = [...listings.values()].find((x) => x.property_id === id);
      if (l?.status !== 'PUBLISHED') return null;
      const s = users.get(p.seller_id)!;
      return {
        property: p,
        listing: l,
        seller: { id: s.id, name: s.name, phone: s.phone, avatar: s.avatar }
      };
    });

    vi.spyOn(inquiryRepository, 'create').mockImplementation(async (input) => {
      const row: InquiryRow = {
        id: crypto.randomUUID(),
        property_id: input.propertyId,
        buyer_id: input.buyerId,
        seller_id: input.sellerId,
        message: input.message,
        status: 'OPEN',
        created_at: new Date()
      };
      inquiries.set(row.id, row);
      return row;
    });

    vi.spyOn(inquiryRepository, 'findById').mockImplementation(async (id) => inquiries.get(id) ?? null);

    vi.spyOn(inquiryRepository, 'findDetailById').mockImplementation(async (id) => {
      const inq = inquiries.get(id);
      if (!inq) return null;
      const p = properties.get(inq.property_id)!;
      const b = users.get(inq.buyer_id)!;
      const s = users.get(inq.seller_id)!;
      return {
        inquiry: inq,
        property: {
          id: p.id,
          title: p.title,
          city: p.city,
          state: p.state,
          price: Number(p.price),
          type: p.type,
          address: p.address
        },
        buyer: { id: b.id, name: b.name, email: b.email, phone: b.phone, avatar: b.avatar },
        seller: { id: s.id, name: s.name, email: s.email, phone: s.phone, avatar: s.avatar }
      };
    });

    vi.spyOn(inquiryRepository, 'findForParticipant').mockImplementation(
      async (col, userId, opts) => {
        const list = [...inquiries.values()]
          .filter((i) => i[col] === userId)
          .filter((i) => !opts.status || i.status === opts.status)
          .map((i) => {
            const p = properties.get(i.property_id)!;
            const b = users.get(i.buyer_id)!;
            const s = users.get(i.seller_id)!;
            const msgs = [...messages.values()].filter((m) => m.inquiry_id === i.id);
            return {
              ...i,
              property_title: p.title,
              property_city: p.city,
              property_price: Number(p.price),
              property_type: p.type,
              buyer_name: b.name,
              buyer_email: b.email,
              buyer_avatar: b.avatar,
              seller_name: s.name,
              seller_email: s.email,
              seller_avatar: s.avatar,
              message_count: msgs.length,
              last_message_at: msgs[msgs.length - 1]?.created_at ?? null
            };
          });
        return { items: list, total: list.length };
      }
    );

    vi.spyOn(inquiryRepository, 'updateStatus').mockImplementation(async (id, status) => {
      const inq = inquiries.get(id);
      if (!inq) return null;
      inq.status = status;
      return inq;
    });

    vi.spyOn(inquiryRepository, 'createChatMessage').mockImplementation(async (input) => {
      const row: ChatMessageRow = {
        id: crypto.randomUUID(),
        inquiry_id: input.inquiryId,
        sender_id: input.senderId,
        body: input.body,
        created_at: new Date()
      };
      messages.set(row.id, row);
      return row;
    });

    vi.spyOn(inquiryRepository, 'getChatMessages').mockImplementation(async (inquiryId) => {
      const list = [...messages.values()]
        .filter((m) => m.inquiry_id === inquiryId)
        .sort((a, b) => a.created_at.getTime() - b.created_at.getTime());
      return { items: list, total: list.length };
    });

    vi.spyOn(notificationsRepository, 'create').mockImplementation(async (input) => {
      const row: NotificationRow = {
        id: crypto.randomUUID(),
        user_id: input.userId,
        type: input.type,
        message: input.message,
        channel: input.channel,
        is_read: false,
        created_at: new Date()
      };
      notifications.set(row.id, row);
      return row;
    });

    vi.spyOn(notificationsRepository, 'findById').mockImplementation(
      async (id) => notifications.get(id) ?? null
    );

    vi.spyOn(notificationsRepository, 'findByUser').mockImplementation(async (userId, opts) => {
      const list = [...notifications.values()]
        .filter((n) => n.user_id === userId)
        .filter((n) => opts.isRead === undefined || n.is_read === opts.isRead);
      return { items: list, total: list.length };
    });

    vi.spyOn(notificationsRepository, 'getUnreadCount').mockImplementation(
      async (userId) =>
        [...notifications.values()].filter((n) => n.user_id === userId && !n.is_read).length
    );

    vi.spyOn(notificationsRepository, 'markAsRead').mockImplementation(async (id, userId) => {
      const n = notifications.get(id);
      if (!n || n.user_id !== userId) return null;
      n.is_read = true;
      return n;
    });

    vi.spyOn(notificationsRepository, 'markAllAsRead').mockImplementation(async (userId) => {
      let count = 0;
      for (const n of notifications.values()) {
        if (n.user_id === userId && !n.is_read) {
          n.is_read = true;
          count += 1;
        }
      }
      return count;
    });
  });

  it('creates inquiry, notifies seller via DB + mock adapter, filters lists, enforces access, resolves & manages chat history', async () => {
    // Reject inquiry on DRAFT property
    expect(
      (
        await request(app)
          .post('/api/inquiries')
          .set('Authorization', `Bearer ${buyerAToken}`)
          .send({ propertyId: draftProp.id, message: 'Interested in this draft flat' })
      ).status
    ).toBe(404);

    // Reject SELLER creating buyer inquiry
    expect(
      (
        await request(app)
          .post('/api/inquiries')
          .set('Authorization', `Bearer ${sellerAToken}`)
          .send({ propertyId: pubProp.id, message: 'Testing seller block' })
      ).status
    ).toBe(403);

    // Buyer Alice creates inquiry
    const created = await request(app)
      .post('/api/inquiries')
      .set('Authorization', `Bearer ${buyerAToken}`)
      .send({ propertyId: pubProp.id, message: 'Is this property available for a visit this weekend?' });
    expect(created.status).toBe(201);
    const inquiryId = created.body.data.inquiry.id as string;

    expect(notificationSender.send).toHaveBeenCalledTimes(1);

    // Buyer list
    const buyerList = await request(app)
      .get('/api/buyer/inquiries')
      .set('Authorization', `Bearer ${buyerAToken}`);
    expect(buyerList.status).toBe(200);
    expect(buyerList.body.data.items).toHaveLength(1);

    // Seller list filtered OPEN
    const sellerOpen = await request(app)
      .get('/api/seller/inquiries?status=OPEN')
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(sellerOpen.status).toBe(200);
    expect(sellerOpen.body.data.items).toHaveLength(1);
    expect(sellerOpen.body.data.items[0].buyer_name).toBe('Buyer Alice');

    // Unauthorized Buyer Bob denied detail & messages
    expect(
      (
        await request(app)
          .get(`/api/inquiries/${inquiryId}`)
          .set('Authorization', `Bearer ${buyerBToken}`)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .get(`/api/inquiries/${inquiryId}/messages`)
          .set('Authorization', `Bearer ${buyerBToken}`)
      ).status
    ).toBe(403);

    // Seller replies via REST fallback (persists message & notifies buyer)
    const reply = await request(app)
      .post(`/api/inquiries/${inquiryId}/messages`)
      .set('Authorization', `Bearer ${sellerAToken}`)
      .send({ body: 'Yes, Saturday 11 AM works!' });
    expect(reply.status).toBe(201);
    expect(reply.body.data.message.sender_id).toBe(sellerA.id);

    // Buyer retrieves inquiry detail with chat history
    const detail = await request(app)
      .get(`/api/inquiries/${inquiryId}`)
      .set('Authorization', `Bearer ${buyerAToken}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.messages).toHaveLength(1);
    expect(detail.body.data.seller.name).toBe('Seller Carol');

    // Seller marks inquiry RESOLVED
    const resolved = await request(app)
      .patch(`/api/inquiries/${inquiryId}/resolve`)
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.inquiry.status).toBe('RESOLVED');

    const sellerOpenAfter = await request(app)
      .get('/api/seller/inquiries?status=OPEN')
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(sellerOpenAfter.body.data.items).toHaveLength(0);

    const sellerResolved = await request(app)
      .get('/api/seller/inquiries?status=RESOLVED')
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(sellerResolved.body.data.items).toHaveLength(1);

    // Notifications: Buyer Alice has NEW_CHAT_MESSAGE + PROPERTY_UPDATE (2 unread)
    const buyerUnread = await request(app)
      .get('/api/notifications/unread-count')
      .set('Authorization', `Bearer ${buyerAToken}`);
    expect(buyerUnread.body.data.unreadCount).toBe(2);

    const buyerNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${buyerAToken}`);
    const firstNotifId = buyerNotifs.body.data.items[0].id as string;

    // Cross-user mark-as-read blocked (403)
    expect(
      (
        await request(app)
          .patch(`/api/notifications/${firstNotifId}/read`)
          .set('Authorization', `Bearer ${buyerBToken}`)
      ).status
    ).toBe(403);

    // Mark one read
    const markOne = await request(app)
      .patch(`/api/notifications/${firstNotifId}/read`)
      .set('Authorization', `Bearer ${buyerAToken}`);
    expect(markOne.status).toBe(200);
    expect(markOne.body.data.notification.is_read).toBe(true);

    const afterOne = await request(app)
      .get('/api/notifications/unread-count')
      .set('Authorization', `Bearer ${buyerAToken}`);
    expect(afterOne.body.data.unreadCount).toBe(1);

    // Mark all read
    const markAll = await request(app)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${buyerAToken}`);
    expect(markAll.status).toBe(200);
    expect(markAll.body.data.updatedCount).toBe(1);

    const afterAll = await request(app)
      .get('/api/notifications/unread-count')
      .set('Authorization', `Bearer ${buyerAToken}`);
    expect(afterAll.body.data.unreadCount).toBe(0);
  });

  it('covers generic /api/inquiries, unauthorized message/resolve blocks, and notification isRead filtering', async () => {
    const otherSeller: PublicUser = {
      id: crypto.randomUUID(),
      name: 'Other Seller',
      email: 'other-seller@haven.test',
      role: 'SELLER',
      phone: null,
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };
    users.set(otherSeller.id, otherSeller);
    const otherSellerToken = signAccessToken(otherSeller.id, 'SELLER');

    const created = await request(app)
      .post('/api/inquiries')
      .set('Authorization', `Bearer ${buyerAToken}`)
      .send({ propertyId: pubProp.id, message: 'Checking ownership and filters' });
    const inquiryId = created.body.data.inquiry.id as string;

    // Generic GET /api/inquiries works for both buyer and seller
    const buyerGeneric = await request(app)
      .get('/api/inquiries')
      .set('Authorization', `Bearer ${buyerAToken}`);
    expect(buyerGeneric.status).toBe(200);
    expect(buyerGeneric.body.data.items).toHaveLength(1);

    const sellerGeneric = await request(app)
      .get('/api/inquiries')
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(sellerGeneric.status).toBe(200);
    expect(sellerGeneric.body.data.items).toHaveLength(1);

    // Unauthorized REST reply & empty message body rejected
    expect(
      (
        await request(app)
          .post(`/api/inquiries/${inquiryId}/messages`)
          .set('Authorization', `Bearer ${buyerBToken}`)
          .send({ body: 'Intruding via REST' })
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .post(`/api/inquiries/${inquiryId}/messages`)
          .set('Authorization', `Bearer ${buyerAToken}`)
          .send({ body: '   ' })
      ).status
    ).toBe(400);

    // Resolve denied for BUYER and another SELLER
    expect(
      (
        await request(app)
          .patch(`/api/inquiries/${inquiryId}/resolve`)
          .set('Authorization', `Bearer ${buyerAToken}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .patch(`/api/inquiries/${inquiryId}/resolve`)
          .set('Authorization', `Bearer ${otherSellerToken}`)
      ).status
    ).toBe(403);

    // Notification isRead filter on seller (has 1 unread NEW_INQUIRY)
    const unreadList = await request(app)
      .get('/api/notifications?isRead=false')
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(unreadList.status).toBe(200);
    expect(unreadList.body.data.items).toHaveLength(1);
    expect(unreadList.body.data.items[0].type).toBe('NEW_INQUIRY');

    const readList = await request(app)
      .get('/api/notifications?isRead=true')
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(readList.status).toBe(200);
    expect(readList.body.data.items).toHaveLength(0);
  });
});
