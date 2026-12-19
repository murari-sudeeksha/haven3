import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closePool, query, verifyDatabaseConnection } from '../../data-access/db';
import { userRepository } from '../../data-access/userRepository';
import { loadEnv, resetEnvCache } from '../../config/env';
import { hashPassword } from '../../utils/password';

const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.length > 0);

describe.skipIf(!hasDatabaseUrl)('Live Supabase DB schema check & user persistence', () => {
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    resetEnvCache();
    loadEnv();
    await verifyDatabaseConnection();
  });

  afterAll(async () => {
    for (const id of createdUserIds) {
      await userRepository.deleteById(id).catch(() => undefined);
    }
    await closePool();
  });

  it('verifies expected existing tables exist (read-only)', async () => {
    const res = await query<{ table_name: string }>(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
       ORDER BY table_name`
    );
    const tables = res.rows.map((r) => r.table_name);
    for (const required of [
      'users',
      'properties',
      'listings',
      'media',
      'inquiries',
      'chat_messages',
      'favorites',
      'reviews',
      'notifications'
    ]) {
      expect(tables).toContain(required);
    }
  });

  it('persists, reads, updates, and cleans up a user row in PostgreSQL', async () => {
    const email = `haven-test-${Date.now()}@haven-test.local`;
    const passwordHash = await hashPassword('TestPass123');

    const created = await userRepository.create({
      name: 'Haven Phase1 Test',
      email,
      passwordHash,
      role: 'BUYER',
      phone: '+91 9999900000'
    });
    createdUserIds.push(created.id);

    const fetched = await userRepository.findByEmail(email);
    expect(fetched).not.toBeNull();
    expect(fetched?.id).toBe(created.id);
    expect(fetched?.status).toBe('ACTIVE');

    const updated = await userRepository.updateProfile(created.id, {
      name: 'Haven Phase1 Updated'
    });
    expect(updated?.name).toBe('Haven Phase1 Updated');

    const deleted = await userRepository.deleteById(created.id);
    expect(deleted).toBe(true);
    createdUserIds.length = 0;
  });
});
