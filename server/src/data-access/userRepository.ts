import { PUBLIC_USER_COLUMNS, type UserRole, type UserStatus } from '../config/constants';
import type { PublicUser, UserRecord } from '../types/auth.types';
import { query } from './db';

const PUBLIC_COLS = PUBLIC_USER_COLUMNS.join(', ');

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  phone?: string | null;
  avatar?: string | null;
  status?: UserStatus;
}

export interface UpdateProfileInput {
  name?: string;
  phone?: string | null;
}

export const userRepository = {
  async findByEmailWithPassword(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    const res = await query<UserRecord>(
      `SELECT ${PUBLIC_COLS}, password_hash
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [normalized]
    );
    return res.rows[0] ?? null;
  },

  async findByIdWithPassword(id: string): Promise<UserRecord | null> {
    const res = await query<UserRecord>(
      `SELECT ${PUBLIC_COLS}, password_hash
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  },

  async findById(id: string): Promise<PublicUser | null> {
    const res = await query<PublicUser>(
      `SELECT ${PUBLIC_COLS}
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  },

  async findByEmail(email: string): Promise<PublicUser | null> {
    const normalized = email.trim().toLowerCase();
    const res = await query<PublicUser>(
      `SELECT ${PUBLIC_COLS}
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [normalized]
    );
    return res.rows[0] ?? null;
  },

  async create(input: CreateUserInput): Promise<PublicUser> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const res = await query<PublicUser>(
      `INSERT INTO users (name, email, password_hash, role, phone, avatar, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${PUBLIC_COLS}`,
      [
        input.name.trim(),
        normalizedEmail,
        input.passwordHash,
        input.role,
        input.phone ?? null,
        input.avatar ?? null,
        input.status ?? 'ACTIVE'
      ]
    );
    return res.rows[0];
  },

  async updateProfile(id: string, input: UpdateProfileInput): Promise<PublicUser | null> {
    const setClauses: string[] = [];
    const values: unknown[] = [];

    if (input.name !== undefined) {
      values.push(input.name.trim());
      setClauses.push(`name = $${values.length}`);
    }
    if (input.phone !== undefined) {
      values.push(input.phone === null ? null : input.phone.trim());
      setClauses.push(`phone = $${values.length}`);
    }

    if (setClauses.length === 0) {
      return this.findById(id);
    }

    values.push(id);
    const res = await query<PublicUser>(
      `UPDATE users
       SET ${setClauses.join(', ')}
       WHERE id = $${values.length}
       RETURNING ${PUBLIC_COLS}`,
      values
    );
    return res.rows[0] ?? null;
  },

  async updateAvatar(id: string, avatarUrl: string): Promise<PublicUser | null> {
    const res = await query<PublicUser>(
      `UPDATE users
       SET avatar = $1
       WHERE id = $2
       RETURNING ${PUBLIC_COLS}`,
      [avatarUrl, id]
    );
    return res.rows[0] ?? null;
  },

  async updatePasswordHash(id: string, passwordHash: string): Promise<boolean> {
    const res = await query(
      `UPDATE users
       SET password_hash = $1
       WHERE id = $2`,
      [passwordHash, id]
    );
    return (res.rowCount ?? 0) > 0;
  },

  async deleteById(id: string): Promise<boolean> {
    const res = await query(`DELETE FROM users WHERE id = $1`, [id]);
    return (res.rowCount ?? 0) > 0;
  },

  async findAllAdmin(options: {
    search?: string;
    role?: UserRole;
    status?: UserStatus;
    page: number;
    limit: number;
  }): Promise<{ items: PublicUser[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (options.search) {
      const escaped = options.search.trim().replace(/[\\%_]/g, (c) => `\\${c}`);
      params.push(`%${escaped}%`);
      conditions.push(`(name ILIKE $${params.length} ESCAPE '\\' OR email ILIKE $${params.length} ESCAPE '\\')`);
    }
    if (options.role) {
      params.push(options.role);
      conditions.push(`role = $${params.length}`);
    }
    if (options.status) {
      params.push(options.status);
      conditions.push(`status = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM users ${whereClause}`,
      params
    );
    const total = Number(countRes.rows[0]?.count ?? '0');

    const offset = (options.page - 1) * options.limit;
    const dataParams = [...params, options.limit, offset];
    const res = await query<PublicUser>(
      `SELECT ${PUBLIC_COLS}
       FROM users
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return { items: res.rows, total };
  },

  async updateStatus(id: string, status: UserStatus): Promise<PublicUser | null> {
    const res = await query<PublicUser>(
      `UPDATE users
       SET status = $1
       WHERE id = $2
       RETURNING ${PUBLIC_COLS}`,
      [status, id]
    );
    return res.rows[0] ?? null;
  },

  async updateRole(id: string, role: UserRole): Promise<PublicUser | null> {
    const res = await query<PublicUser>(
      `UPDATE users
       SET role = $1
       WHERE id = $2
       RETURNING ${PUBLIC_COLS}`,
      [role, id]
    );
    return res.rows[0] ?? null;
  }
};
