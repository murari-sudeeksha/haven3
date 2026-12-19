import crypto from 'crypto';
import http from 'http';
import type { AddressInfo } from 'net';
import { io as ioClient, type Socket as ClientSocket } from 'socket.io-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadEnv, resetEnvCache } from '../../config/env';
import { inquiryRepository } from '../../data-access/inquiryRepository';
import { notificationsRepository } from '../../data-access/notificationsRepository';
import { userRepository } from '../../data-access/userRepository';
import { notificationSender } from '../../integrations/email-sms/mockNotificationSender';
import { attachSocketServer } from '../../socket/socketServer';
import { setSocketServer } from '../../socket/socketEmitter';
import type { PublicUser } from '../../types/auth.types';
import type { ChatMessageRow, InquiryRow, NotificationRow } from '../../types/domain.types';
import { signAccessToken } from '../../utils/jwt';

function connectClient(url: string, token?: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const client = ioClient(url, {
      transports: ['websocket'],
      auth: token ? { token } : undefined,
      reconnection: false
    });
    const timer = setTimeout(() => {
      client.disconnect();
      reject(new Error('Socket connect timeout'));
    }, 3000);

    client.once('connect', () => {
      clearTimeout(timer);
      resolve(client);
    });
    client.once('connect_error', (err) => {
      clearTimeout(timer);
      client.disconnect();
      reject(err);
    });
  });
}

describe('Phase 4: Socket.IO Real-Time Chat (auth, room guards, persist-before-broadcast)', () => {
  let httpServer: http.Server;
  let ioServer: ReturnType<typeof attachSocketServer>;
  let baseUrl: string;
  const openClients: ClientSocket[] = [];

  const users = new Map<string, PublicUser>();
  const inquiries = new Map<string, InquiryRow>();
  const messages: ChatMessageRow[] = [];
  const notifications: NotificationRow[] = [];

  let buyer: PublicUser;
  let seller: PublicUser;
  let intruder: PublicUser;
  let inactiveUser: PublicUser;
  let inquiry: InquiryRow;

  beforeAll(async () => {
    resetEnvCache();
    loadEnv({
      NODE_ENV: 'test',
      PORT: '5000',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
      JWT_SECRET: 'test-access-secret-key-at-least-16-chars',
      JWT_REFRESH_SECRET: 'test-refresh-secret-key-at-least-16-chars',
      CLIENT_URL: 'http://localhost:3000'
    });

    httpServer = http.createServer();
    ioServer = attachSocketServer(httpServer);

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    for (const c of openClients) c.disconnect();
    ioServer.close();
    setSocketServer(null);
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  });

  beforeEach(() => {
    for (const c of openClients) c.disconnect();
    openClients.length = 0;

    users.clear();
    inquiries.clear();
    messages.length = 0;
    notifications.length = 0;

    buyer = {
      id: crypto.randomUUID(),
      name: 'Socket Buyer',
      email: 'sb@haven.test',
      role: 'BUYER',
      phone: null,
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };
    seller = {
      id: crypto.randomUUID(),
      name: 'Socket Seller',
      email: 'ss@haven.test',
      role: 'SELLER',
      phone: null,
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };
    intruder = {
      id: crypto.randomUUID(),
      name: 'Intruder User',
      email: 'in@haven.test',
      role: 'BUYER',
      phone: null,
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };
    inactiveUser = {
      id: crypto.randomUUID(),
      name: 'Inactive User',
      email: 'off@haven.test',
      role: 'BUYER',
      phone: null,
      avatar: null,
      status: 'INACTIVE',
      created_at: new Date()
    };

    for (const u of [buyer, seller, intruder, inactiveUser]) users.set(u.id, u);

    inquiry = {
      id: crypto.randomUUID(),
      property_id: crypto.randomUUID(),
      buyer_id: buyer.id,
      seller_id: seller.id,
      message: 'Initial inquiry',
      status: 'OPEN',
      created_at: new Date()
    };
    inquiries.set(inquiry.id, inquiry);

    vi.spyOn(userRepository, 'findById').mockImplementation(async (id) => users.get(id) ?? null);
    vi.spyOn(inquiryRepository, 'findById').mockImplementation(async (id) => inquiries.get(id) ?? null);
    vi.spyOn(notificationSender, 'send').mockResolvedValue(undefined);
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
      notifications.push(row);
      return row;
    });
  });

  it('rejects unauthenticated, invalid-token, and INACTIVE user socket handshakes', async () => {
    await expect(connectClient(baseUrl)).rejects.toThrow();
    await expect(connectClient(baseUrl, 'not-a-valid-jwt')).rejects.toThrow();
    await expect(
      connectClient(baseUrl, signAccessToken(inactiveUser.id, 'BUYER'))
    ).rejects.toThrow(/inactive/i);
  });

  it('allows only inquiry participants to join rooms, persists BEFORE broadcasting, ignores spoofed sender_id, and notifies peer', async () => {
    const events: string[] = [];

    vi.spyOn(inquiryRepository, 'createChatMessage').mockImplementation(async (input) => {
      events.push('db_saved');
      const row: ChatMessageRow = {
        id: crypto.randomUUID(),
        inquiry_id: input.inquiryId,
        sender_id: input.senderId,
        body: input.body,
        created_at: new Date()
      };
      messages.push(row);
      return row;
    });

    const buyerSock = await connectClient(baseUrl, signAccessToken(buyer.id, 'BUYER'));
    const sellerSock = await connectClient(baseUrl, signAccessToken(seller.id, 'SELLER'));
    const intruderSock = await connectClient(baseUrl, signAccessToken(intruder.id, 'BUYER'));
    openClients.push(buyerSock, sellerSock, intruderSock);

    // Buyer and seller join successfully
    const buyerJoin = await buyerSock.emitWithAck('inquiry:join', { inquiryId: inquiry.id });
    const sellerJoin = await sellerSock.emitWithAck('inquiry:join', { inquiryId: inquiry.id });
    expect(buyerJoin).toEqual({ ok: true, inquiryId: inquiry.id });
    expect(sellerJoin).toEqual({ ok: true, inquiryId: inquiry.id });

    // Intruder rejected from joining and sending
    const intruderJoin = await intruderSock.emitWithAck('inquiry:join', { inquiryId: inquiry.id });
    expect(intruderJoin.ok).toBe(false);
    expect(intruderJoin.statusCode).toBe(403);

    const intruderSend = await intruderSock.emitWithAck('message:send', {
      inquiryId: inquiry.id,
      body: 'Sneaking into chat'
    });
    expect(intruderSend.ok).toBe(false);
    expect(intruderSend.statusCode).toBe(403);
    expect(messages).toHaveLength(0);

    // Empty message rejected
    const emptySend = await buyerSock.emitWithAck('message:send', {
      inquiryId: inquiry.id,
      body: '   '
    });
    expect(emptySend.ok).toBe(false);
    expect(emptySend.statusCode).toBe(400);

    // Listen for broadcast on seller socket
    const broadcastReceived = new Promise<ChatMessageRow>((resolve) => {
      sellerSock.once('message:new', (payload: ChatMessageRow) => {
        events.push('broadcast_received');
        resolve(payload);
      });
    });

    // Buyer sends message with spoofed sender_id — server MUST ignore it!
    const ack = await buyerSock.emitWithAck('message:send', {
      inquiryId: inquiry.id,
      body: 'Hi! Can we schedule a viewing?',
      sender_id: seller.id
    });
    expect(ack.ok).toBe(true);

    const received = await broadcastReceived;
    expect(events).toEqual(['db_saved', 'broadcast_received']);
    expect(received.sender_id).toBe(buyer.id);
    expect(received.body).toBe('Hi! Can we schedule a viewing?');
    expect(received.created_at).toBeTruthy();

    // Seller notification created
    expect(notifications).toHaveLength(1);
    expect(notifications[0].user_id).toBe(seller.id);
    expect(notifications[0].type).toBe('NEW_CHAT_MESSAGE');
  });

  it('does NOT broadcast if database persistence fails', async () => {
    vi.spyOn(inquiryRepository, 'createChatMessage').mockRejectedValue(
      new Error('Simulated DB write failure')
    );

    const buyerSock = await connectClient(baseUrl, signAccessToken(buyer.id, 'BUYER'));
    const sellerSock = await connectClient(baseUrl, signAccessToken(seller.id, 'SELLER'));
    openClients.push(buyerSock, sellerSock);

    await buyerSock.emitWithAck('inquiry:join', { inquiryId: inquiry.id });
    await sellerSock.emitWithAck('inquiry:join', { inquiryId: inquiry.id });

    let broadcastFired = false;
    sellerSock.once('message:new', () => {
      broadcastFired = true;
    });

    const ack = await buyerSock.emitWithAck('message:send', {
      inquiryId: inquiry.id,
      body: 'Should not broadcast'
    });
    expect(ack.ok).toBe(false);

    await new Promise((r) => setTimeout(r, 150));
    expect(broadcastFired).toBe(false);
    expect(notifications).toHaveLength(0);
  });

  it('rejects joining a non-existent inquiry with 404 and supports inquiry:leave', async () => {
    const buyerSock = await connectClient(baseUrl, signAccessToken(buyer.id, 'BUYER'));
    openClients.push(buyerSock);

    const missingJoin = await buyerSock.emitWithAck('inquiry:join', {
      inquiryId: crypto.randomUUID()
    });
    expect(missingJoin.ok).toBe(false);
    expect(missingJoin.statusCode).toBe(404);

    const joinOk = await buyerSock.emitWithAck('inquiry:join', { inquiryId: inquiry.id });
    expect(joinOk.ok).toBe(true);

    const leaveOk = await buyerSock.emitWithAck('inquiry:leave', { inquiryId: inquiry.id });
    expect(leaveOk).toEqual({ ok: true, inquiryId: inquiry.id });
  });
});
