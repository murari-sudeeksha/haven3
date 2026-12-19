import type { PoolClient } from 'pg';
import type { MediaType } from '../config/constants';
import type { MediaRow } from '../types/domain.types';
import { query, withTransaction } from './db';

export interface CreateMediaInput {
  propertyId: string;
  url: string;
  type: MediaType;
  order: number;
}

export interface MediaWithOwner extends MediaRow {
  seller_id: string;
}

export const mediaRepository = {
  async findByPropertyId(propertyId: string): Promise<MediaRow[]> {
    const res = await query<MediaRow>(
      `SELECT id, property_id, url, type, "order"
       FROM media
       WHERE property_id = $1
       ORDER BY "order" ASC, id ASC`,
      [propertyId]
    );
    return res.rows;
  },

  async findByIdWithOwner(id: string): Promise<MediaWithOwner | null> {
    const res = await query<MediaWithOwner>(
      `SELECT m.id, m.property_id, m.url, m.type, m."order", p.seller_id
       FROM media m
       JOIN properties p ON p.id = m.property_id
       WHERE m.id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  },

  async getNextOrder(propertyId: string): Promise<number> {
    const res = await query<{ max_order: number | null }>(
      `SELECT MAX("order") AS max_order
       FROM media
       WHERE property_id = $1`,
      [propertyId]
    );
    const maxOrder = res.rows[0]?.max_order;
    return maxOrder === null || maxOrder === undefined ? 0 : Number(maxOrder) + 1;
  },

  async countImagesByPropertyId(propertyId: string): Promise<number> {
    const res = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM media
       WHERE property_id = $1 AND type = 'IMAGE'`,
      [propertyId]
    );
    return Number(res.rows[0]?.count ?? '0');
  },

  async createMany(items: CreateMediaInput[]): Promise<MediaRow[]> {
    if (items.length === 0) {
      return [];
    }

    return withTransaction(async (client: PoolClient) => {
      const inserted: MediaRow[] = [];
      for (const item of items) {
        const res = await client.query<MediaRow>(
          `INSERT INTO media (property_id, url, type, "order")
           VALUES ($1, $2, $3, $4)
           RETURNING id, property_id, url, type, "order"`,
          [item.propertyId, item.url, item.type, item.order]
        );
        inserted.push(res.rows[0]);
      }
      return inserted;
    });
  },

  async reorder(
    propertyId: string,
    items: Array<{ id: string; order: number }>
  ): Promise<MediaRow[]> {
    return withTransaction(async (client: PoolClient) => {
      for (const item of items) {
        await client.query(
          `UPDATE media
           SET "order" = $1
           WHERE id = $2 AND property_id = $3`,
          [item.order, item.id, propertyId]
        );
      }

      const res = await client.query<MediaRow>(
        `SELECT id, property_id, url, type, "order"
         FROM media
         WHERE property_id = $1
         ORDER BY "order" ASC, id ASC`,
        [propertyId]
      );
      return res.rows;
    });
  },

  async deleteById(id: string): Promise<boolean> {
    const res = await query(`DELETE FROM media WHERE id = $1`, [id]);
    return (res.rowCount ?? 0) > 0;
  }
};
