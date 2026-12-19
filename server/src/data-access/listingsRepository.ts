import type { ListingStatus } from '../config/constants';
import type { ListingRow } from '../types/domain.types';
import { query } from './db';

export interface ListingWithProperty extends ListingRow {
  seller_id: string;
  seller_status: string;
  property_title: string;
  property_city: string | null;
  property_price: number;
  property_type: string;
  image_count: number;
  video_count: number;
}

export const listingsRepository = {
  async findByIdWithProperty(id: string): Promise<ListingWithProperty | null> {
    const res = await query<
      ListingRow & {
        seller_id: string;
        seller_status: string;
        property_title: string;
        property_city: string | null;
        property_price: string;
        property_type: string;
        image_count: string;
        video_count: string;
      }
    >(
      `SELECT l.id, l.property_id, l.status, l.published_at,
              p.seller_id, u.status AS seller_status,
              p.title AS property_title, p.city AS property_city,
              p.price AS property_price, p.type AS property_type,
              (SELECT COUNT(*)::text FROM media m WHERE m.property_id = p.id AND m.type = 'IMAGE') AS image_count,
              (SELECT COUNT(*)::text FROM media m WHERE m.property_id = p.id AND m.type = 'VIDEO') AS video_count
       FROM listings l
       JOIN properties p ON p.id = l.property_id
       JOIN users u ON u.id = p.seller_id
       WHERE l.id = $1
       LIMIT 1`,
      [id]
    );

    const row = res.rows[0];
    if (!row) {
      return null;
    }

    return {
      ...row,
      property_price: Number(row.property_price),
      image_count: Number(row.image_count),
      video_count: Number(row.video_count)
    };
  },

  async findBySeller(
    sellerId: string,
    options: { status?: ListingStatus; page: number; limit: number }
  ): Promise<{ items: ListingWithProperty[]; total: number }> {
    const conditions: string[] = ['p.seller_id = $1'];
    const params: unknown[] = [sellerId];

    if (options.status) {
      params.push(options.status);
      conditions.push(`l.status = $${params.length}`);
    }

    const whereClause = conditions.join(' AND ');

    const countRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM listings l
       JOIN properties p ON p.id = l.property_id
       WHERE ${whereClause}`,
      params
    );
    const total = Number(countRes.rows[0]?.count ?? '0');

    const offset = (options.page - 1) * options.limit;
    const dataParams = [...params, options.limit, offset];
    const res = await query<
      ListingRow & {
        seller_id: string;
        seller_status: string;
        property_title: string;
        property_city: string | null;
        property_price: string;
        property_type: string;
        image_count: string;
        video_count: string;
      }
    >(
      `SELECT l.id, l.property_id, l.status, l.published_at,
              p.seller_id, u.status AS seller_status,
              p.title AS property_title, p.city AS property_city,
              p.price AS property_price, p.type AS property_type,
              (SELECT COUNT(*)::text FROM media m WHERE m.property_id = p.id AND m.type = 'IMAGE') AS image_count,
              (SELECT COUNT(*)::text FROM media m WHERE m.property_id = p.id AND m.type = 'VIDEO') AS video_count
       FROM listings l
       JOIN properties p ON p.id = l.property_id
       JOIN users u ON u.id = p.seller_id
       WHERE ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return {
      items: res.rows.map((r) => ({
        ...r,
        property_price: Number(r.property_price),
        image_count: Number(r.image_count),
        video_count: Number(r.video_count)
      })),
      total
    };
  },

  async updateStatus(
    id: string,
    status: ListingStatus,
    setPublishedAtNow: boolean
  ): Promise<ListingRow | null> {
    const res = await query<ListingRow>(
      setPublishedAtNow
        ? `UPDATE listings
           SET status = $1, published_at = NOW()
           WHERE id = $2
           RETURNING id, property_id, status, published_at`
        : `UPDATE listings
           SET status = $1
           WHERE id = $2
           RETURNING id, property_id, status, published_at`,
      [status, id]
    );
    return res.rows[0] ?? null;
  },

  async findByPropertyId(propertyId: string): Promise<ListingRow | null> {
    const res = await query<ListingRow>(
      `SELECT id, property_id, status, published_at
       FROM listings
       WHERE property_id = $1
       LIMIT 1`,
      [propertyId]
    );
    return res.rows[0] ?? null;
  },

  async findAllAdmin(options: {
    status?: ListingStatus;
    search?: string;
    page: number;
    limit: number;
  }): Promise<{
    items: Array<
      ListingWithProperty & {
        seller_name: string;
        seller_email: string;
        property_address: string | null;
      }
    >;
    total: number;
  }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (options.status) {
      params.push(options.status);
      conditions.push(`l.status = $${params.length}`);
    }
    if (options.search) {
      const escaped = options.search.trim().replace(/[\\%_]/g, (c) => `\\${c}`);
      params.push(`%${escaped}%`);
      const idx = params.length;
      conditions.push(
        `(p.title ILIKE $${idx} ESCAPE '\\'
          OR COALESCE(p.city, '') ILIKE $${idx} ESCAPE '\\'
          OR COALESCE(p.address, '') ILIKE $${idx} ESCAPE '\\'
          OR u.name ILIKE $${idx} ESCAPE '\\'
          OR u.email ILIKE $${idx} ESCAPE '\\')`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM listings l
       JOIN properties p ON p.id = l.property_id
       JOIN users u ON u.id = p.seller_id
       ${whereClause}`,
      params
    );
    const total = Number(countRes.rows[0]?.count ?? '0');

    const offset = (options.page - 1) * options.limit;
    const dataParams = [...params, options.limit, offset];
    const res = await query<
      ListingRow & {
        seller_id: string;
        seller_status: string;
        seller_name: string;
        seller_email: string;
        property_title: string;
        property_city: string | null;
        property_address: string | null;
        property_price: string;
        property_type: string;
        image_count: string;
        video_count: string;
      }
    >(
      `SELECT l.id, l.property_id, l.status, l.published_at,
              p.seller_id, u.status AS seller_status,
              u.name AS seller_name, u.email AS seller_email,
              p.title AS property_title, p.city AS property_city,
              p.address AS property_address,
              p.price AS property_price, p.type AS property_type,
              (SELECT COUNT(*)::text FROM media m WHERE m.property_id = p.id AND m.type = 'IMAGE') AS image_count,
              (SELECT COUNT(*)::text FROM media m WHERE m.property_id = p.id AND m.type = 'VIDEO') AS video_count
       FROM listings l
       JOIN properties p ON p.id = l.property_id
       JOIN users u ON u.id = p.seller_id
       ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return {
      items: res.rows.map((r) => ({
        ...r,
        property_price: Number(r.property_price),
        image_count: Number(r.image_count),
        video_count: Number(r.video_count)
      })),
      total
    };
  }
};
