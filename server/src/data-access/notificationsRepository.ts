import type { NotificationRow } from '../types/domain.types';
import { query } from './db';

export const notificationsRepository = {
  async create(input: {
    userId: string;
    type: string;
    message: string;
    channel: string;
  }): Promise<NotificationRow> {
    const res = await query<NotificationRow>(
      `INSERT INTO notifications (user_id, type, message, channel, is_read)
       VALUES ($1, $2, $3, $4, false)
       RETURNING id, user_id, type, message, channel, is_read, created_at`,
      [input.userId, input.type, input.message, input.channel]
    );
    return res.rows[0];
  },

  async findById(id: string): Promise<NotificationRow | null> {
    const res = await query<NotificationRow>(
      `SELECT id, user_id, type, message, channel, is_read, created_at
       FROM notifications
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  },

  async findByUser(
    userId: string,
    options: { isRead?: boolean; page: number; limit: number }
  ): Promise<{ items: NotificationRow[]; total: number }> {
    const conditions: string[] = ['user_id = $1'];
    const params: unknown[] = [userId];

    if (options.isRead !== undefined) {
      params.push(options.isRead);
      conditions.push(`is_read = $${params.length}`);
    }

    const whereClause = conditions.join(' AND ');

    const countRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM notifications
       WHERE ${whereClause}`,
      params
    );
    const total = Number(countRes.rows[0]?.count ?? '0');

    const offset = (options.page - 1) * options.limit;
    const dataParams = [...params, options.limit, offset];
    const res = await query<NotificationRow>(
      `SELECT id, user_id, type, message, channel, is_read, created_at
       FROM notifications
       WHERE ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return { items: res.rows, total };
  },

  async getUnreadCount(userId: string): Promise<number> {
    const res = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM notifications
       WHERE user_id = $1 AND is_read = false`,
      [userId]
    );
    return Number(res.rows[0]?.count ?? '0');
  },

  async markAsRead(id: string, userId: string): Promise<NotificationRow | null> {
    const res = await query<NotificationRow>(
      `UPDATE notifications
       SET is_read = true
       WHERE id = $1 AND user_id = $2
       RETURNING id, user_id, type, message, channel, is_read, created_at`,
      [id, userId]
    );
    return res.rows[0] ?? null;
  },

  async markAllAsRead(userId: string): Promise<number> {
    const res = await query(
      `UPDATE notifications
       SET is_read = true
       WHERE user_id = $1 AND is_read = false`,
      [userId]
    );
    return res.rowCount ?? 0;
  }
};
