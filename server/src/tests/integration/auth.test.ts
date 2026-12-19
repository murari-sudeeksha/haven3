import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import type { Express } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_CONFIG, UPLOAD_CONFIG } from '../../config/constants';
import { loadEnv, resetEnvCache } from '../../config/env';
import { refreshTokenStore } from '../../data-access/refreshTokenStore';
import { userRepository } from '../../data-access/userRepository';
import { createApp } from '../../gateway/app';
import type { PublicUser, UserRecord } from '../../types/auth.types';
import { signAccessToken } from '../../utils/jwt';

const inMemoryUsers = new Map<string, UserRecord>();

function toPublic(u: UserRecord): PublicUser {
  const { password_hash: _ph, ...pub } = u;
  return pub;
}

describe('Auth & Profile API integration (mocked repository)', () => {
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

  beforeEach(async () => {
    inMemoryUsers.clear();
    await refreshTokenStore.clear();

    vi.spyOn(userRepository, 'findByEmail').mockImplementation(async (email) => {
      const normalized = email.trim().toLowerCase();
      for (const user of inMemoryUsers.values()) {
        if (user.email === normalized) return toPublic(user);
      }
      return null;
    });

    vi.spyOn(userRepository, 'findByEmailWithPassword').mockImplementation(async (email) => {
      const normalized = email.trim().toLowerCase();
      for (const user of inMemoryUsers.values()) {
        if (user.email === normalized) return user;
      }
      return null;
    });

    vi.spyOn(userRepository, 'findById').mockImplementation(async (id) => {
      const user = inMemoryUsers.get(id);
      return user ? toPublic(user) : null;
    });

    vi.spyOn(userRepository, 'findByIdWithPassword').mockImplementation(async (id) => {
      return inMemoryUsers.get(id) ?? null;
    });

    vi.spyOn(userRepository, 'create').mockImplementation(async (input) => {
      const id = crypto.randomUUID();
      const record: UserRecord = {
        id,
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        password_hash: input.passwordHash,
        role: input.role,
        phone: input.phone ?? null,
        avatar: input.avatar ?? null,
        status: input.status ?? 'ACTIVE',
        created_at: new Date()
      };
      inMemoryUsers.set(id, record);
      return toPublic(record);
    });

    vi.spyOn(userRepository, 'updateProfile').mockImplementation(async (id, input) => {
      const user = inMemoryUsers.get(id);
      if (!user) return null;
      if (input.name !== undefined) user.name = input.name.trim();
      if (input.phone !== undefined) user.phone = input.phone;
      return toPublic(user);
    });

    vi.spyOn(userRepository, 'updateAvatar').mockImplementation(async (id, avatarUrl) => {
      const user = inMemoryUsers.get(id);
      if (!user) return null;
      user.avatar = avatarUrl;
      return toPublic(user);
    });

    vi.spyOn(userRepository, 'updatePasswordHash').mockImplementation(async (id, passwordHash) => {
      const user = inMemoryUsers.get(id);
      if (!user) return false;
      user.password_hash = passwordHash;
      return true;
    });
  });

  it('registers a BUYER with lowercased email, sets httpOnly cookie, and hides password_hash', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Buyer',
      email: 'Alice@Example.COM',
      password: 'Password123',
      role: 'BUYER',
      phone: '+91 9876543210'
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('alice@example.com');
    expect(res.body.data.user.role).toBe('BUYER');
    expect(res.body.data.user.password_hash).toBeUndefined();
    expect(typeof res.body.data.accessToken).toBe('string');

    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c) => c.startsWith(`${AUTH_CONFIG.REFRESH_COOKIE_NAME}=`) && c.includes('HttpOnly'))).toBe(true);
  });

  it('blocks ADMIN self-registration with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Sneaky Admin',
      email: 'admin@example.com',
      password: 'Password123',
      role: 'ADMIN'
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(Array.isArray(res.body.errors)).toBe(true);
  });

  it('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob Seller',
      email: 'bob@example.com',
      password: 'Password123',
      role: 'SELLER'
    });

    const dup = await request(app).post('/api/auth/register').send({
      name: 'Bob Again',
      email: 'BOB@example.com',
      password: 'Password123',
      role: 'BUYER'
    });

    expect(dup.status).toBe(409);
    expect(dup.body.success).toBe(false);
  });

  it('rejects login for INACTIVE users with 403', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Inactive User',
      email: 'inactive@example.com',
      password: 'Password123',
      role: 'BUYER'
    });
    const record = inMemoryUsers.get(reg.body.data.user.id)!;
    record.status = 'INACTIVE';

    const login = await request(app).post('/api/auth/login').send({
      email: 'inactive@example.com',
      password: 'Password123'
    });

    expect(login.status).toBe(403);
    expect(login.body.success).toBe(false);
  });

  it('supports login, /me, refresh rotation, and logout invalidation', async () => {
    const agent = request.agent(app);

    await agent.post('/api/auth/register').send({
      name: 'Carol Buyer',
      email: 'carol@example.com',
      password: 'Password123',
      role: 'BUYER'
    });

    const login = await agent.post('/api/auth/login').send({
      email: 'carol@example.com',
      password: 'Password123'
    });
    expect(login.status).toBe(200);
    const accessToken = login.body.data.accessToken as string;
    const initialCookies = login.headers['set-cookie'] as unknown as string[];

    const me = await agent.get('/api/auth/me').set('Authorization', `Bearer ${accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('carol@example.com');

    // Refresh rotates cookie
    const refreshed = await agent.post('/api/auth/refresh');
    expect(refreshed.status).toBe(200);
    expect(typeof refreshed.body.data.accessToken).toBe('string');

    // Reusing the old rotated refresh cookie must fail
    const replay = await request(app).post('/api/auth/refresh').set('Cookie', initialCookies);
    expect(replay.status).toBe(401);

    // Logout revokes current refresh cookie
    const logout = await agent.post('/api/auth/logout');
    expect(logout.status).toBe(200);

    const afterLogout = await agent.post('/api/auth/refresh');
    expect(afterLogout.status).toBe(401);
  });

  it('revokes refresh tokens after password change', async () => {
    const agent = request.agent(app);
    const reg = await agent.post('/api/auth/register').send({
      name: 'Dan Seller',
      email: 'dan@example.com',
      password: 'OldPassword123',
      role: 'SELLER'
    });
    const savedCookie = reg.headers['set-cookie'] as unknown as string[];
    const accessToken = reg.body.data.accessToken as string;

    const changed = await agent
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        currentPassword: 'OldPassword123',
        newPassword: 'NewPassword456'
      });
    expect(changed.status).toBe(200);

    const oldRefresh = await request(app).post('/api/auth/refresh').set('Cookie', savedCookie);
    expect(oldRefresh.status).toBe(401);

    const oldLogin = await request(app).post('/api/auth/login').send({
      email: 'dan@example.com',
      password: 'OldPassword123'
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/auth/login').send({
      email: 'dan@example.com',
      password: 'NewPassword456'
    });
    expect(newLogin.status).toBe(200);
  });

  it('enforces BUYER, SELLER, and ADMIN role guards strictly', async () => {
    const buyer = await request(app).post('/api/auth/register').send({
      name: 'Eve Buyer',
      email: 'eve@example.com',
      password: 'Password123',
      role: 'BUYER'
    });
    const buyerToken = buyer.body.data.accessToken as string;

    const seller = await request(app).post('/api/auth/register').send({
      name: 'Sam Seller',
      email: 'sam@example.com',
      password: 'Password123',
      role: 'SELLER'
    });
    const sellerToken = seller.body.data.accessToken as string;

    expect((await request(app).get('/api/buyer/profile')).status).toBe(401);
    expect(
      (await request(app).get('/api/buyer/profile').set('Authorization', `Bearer ${buyerToken}`)).status
    ).toBe(200);
    expect(
      (await request(app).get('/api/seller/profile').set('Authorization', `Bearer ${buyerToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/admin/profile').set('Authorization', `Bearer ${buyerToken}`)).status
    ).toBe(403);

    expect(
      (await request(app).get('/api/seller/profile').set('Authorization', `Bearer ${sellerToken}`)).status
    ).toBe(200);
    expect(
      (await request(app).get('/api/buyer/profile').set('Authorization', `Bearer ${sellerToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/admin/profile').set('Authorization', `Bearer ${sellerToken}`)).status
    ).toBe(403);
  });

  it('rejects incorrect password login and expired tokens with 401', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Grace Buyer',
      email: 'grace@example.com',
      password: 'Password123',
      role: 'BUYER'
    });

    const wrongPw = await request(app).post('/api/auth/login').send({
      email: 'grace@example.com',
      password: 'WrongPassword999'
    });
    expect(wrongPw.status).toBe(401);
    expect(wrongPw.body.success).toBe(false);

    const expiredAccess = jwt.sign(
      { sub: reg.body.data.user.id, role: 'BUYER', type: 'access' },
      'test-access-secret-key-at-least-16-chars',
      { expiresIn: -1 }
    );
    const meExpired = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredAccess}`);
    expect(meExpired.status).toBe(401);
    expect(meExpired.body.message).toMatch(/expired/i);

    const expiredRefresh = jwt.sign(
      { sub: reg.body.data.user.id, role: 'BUYER', jti: crypto.randomUUID(), type: 'refresh' },
      'test-refresh-secret-key-at-least-16-chars',
      { expiresIn: -1 }
    );
    const refreshExpired = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: expiredRefresh });
    expect(refreshExpired.status).toBe(401);
    expect(refreshExpired.body.message).toMatch(/expired/i);
  });

  it('updates profile and uploads avatar safely', async () => {
    const userId = crypto.randomUUID();
    inMemoryUsers.set(userId, {
      id: userId,
      name: 'Frank Buyer',
      email: 'frank@example.com',
      password_hash: 'hashed',
      role: 'BUYER',
      phone: null,
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    });
    const token = signAccessToken(userId, 'BUYER');

    const patch = await request(app)
      .patch('/api/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Frank Updated', phone: '+91 9000011111' });
    expect(patch.status).toBe(200);
    expect(patch.body.data.user.name).toBe('Frank Updated');

    // Minimal valid 1x1 PNG buffer
    const pngBuffer = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    const upload = await request(app)
      .post('/api/profile/avatar')
      .set('Authorization', `Bearer ${token}`)
      .attach('avatar', pngBuffer, { filename: 'avatar.png', contentType: 'image/png' });

    expect(upload.status).toBe(200);
    expect(upload.body.data.avatarUrl).toMatch(/^\/uploads\/avatars\/[0-9a-f-]+\.png$/);

    // Clean up test avatar file
    const fileName = path.basename(upload.body.data.avatarUrl);
    await fs.unlink(path.join(UPLOAD_CONFIG.AVATAR_DIR, fileName)).catch(() => undefined);

    // Disallowed file type must be rejected
    const badUpload = await request(app)
      .post('/api/profile/avatar')
      .set('Authorization', `Bearer ${token}`)
      .attach('avatar', Buffer.from('not an image'), {
        filename: 'malware.exe',
        contentType: 'application/octet-stream'
      });
    expect(badUpload.status).toBe(400);
  });

  it('returns consistent 404 and 400 envelopes for unknown routes and malformed JSON', async () => {
    const missing = await request(app).get('/api/does-not-exist');
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({
      success: false,
      message: 'Route not found: GET /api/does-not-exist',
      errors: []
    });

    const malformed = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": invalid}');
    expect(malformed.status).toBe(400);
    expect(malformed.body.success).toBe(false);
    expect(malformed.body.message).toBe('Malformed JSON payload');
  });
});
