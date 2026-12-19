import type { PropertyRow } from '../types/domain.types';
import { query } from './db';

export interface FavoritePropertyItem {
  favorite_id: string;
  user_id: string;
  property_id: string;
  property: PropertyRow;
  listing_status: string;
  seller_status: string;
  primary_image_url: string | null;
}

export interface BuyerDashboardStats {
  totalFavorites: number;
  openInquiries: number;
  unreadNotifications: number;
  recentNotifications: Array<{
    id: string;
    type: string;
    message: string;
    channel: string;
    is_read: boolean;
    created_at: Date;
  }>;
}

export const favoritesRepository = {
  async findOne(userId: string, propertyId: string): Promise<{ id: string; user_id: string; property_id: string } | null> {
    const res = await query<{ id: string; user_id: string; property_id: string }>(
      `SELECT id, user_id, property_id
       FROM favorites
       WHERE user_id = $1 AND property_id = $2
       LIMIT 1`,
      [userId, propertyId]
    );
    return res.rows[0] ?? null;
  },

  async add(
    userId: string,
    propertyId: string
  ): Promise<{ id: string; user_id: string; property_id: string }> {
    const res = await query<{ id: string; user_id: string; property_id: string }>(
      `INSERT INTO favorites (user_id, property_id)
       VALUES ($1, $2)
       RETURNING id, user_id, property_id`,
      [userId, propertyId]
    );
    return res.rows[0];
  },

  async remove(userId: string, propertyId: string): Promise<boolean> {
    const res = await query(
      `DELETE FROM favorites
       WHERE user_id = $1 AND property_id = $2`,
      [userId, propertyId]
    );
    return (res.rowCount ?? 0) > 0;
  },

  async findByUser(
    userId: string,
    options: { page: number; limit: number }
  ): Promise<{ items: FavoritePropertyItem[]; total: number }> {
    const countRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM favorites
       WHERE user_id = $1`,
      [userId]
    );
    const total = Number(countRes.rows[0]?.count ?? '0');

    const offset = (options.page - 1) * options.limit;
    const res = await query<
      PropertyRow & {
        favorite_id: string;
        fav_user_id: string;
        listing_status: string;
        seller_status: string;
        primary_image_url: string | null;
      }
    >(
      `SELECT f.id AS favorite_id, f.user_id AS fav_user_id,
              p.id, p.seller_id, p.title, p.description, p.type, p.price, p.bedrooms,
              p.bathrooms, p.area_sqft, p.address, p.city, p.state, p.lat, p.lng,
              p.amenities, p.status, p.created_at,
              l.status AS listing_status,
              u.status AS seller_status,
              (
                SELECT m.url
                FROM media m
                WHERE m.property_id = p.id AND m.type = 'IMAGE'
                ORDER BY m."order" ASC, m.id ASC
                LIMIT 1
              ) AS primary_image_url
       FROM favorites f
       JOIN properties p ON p.id = f.property_id
       JOIN listings l ON l.property_id = p.id
       JOIN users u ON u.id = p.seller_id
       WHERE f.user_id = $1
       ORDER BY p.created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, options.limit, offset]
    );

    return {
      items: res.rows.map((row) => {
        const {
          favorite_id,
          fav_user_id,
          listing_status,
          seller_status,
          primary_image_url,
          ...property
        } = row;
        return {
          favorite_id,
          user_id: fav_user_id,
          property_id: property.id,
          property,
          listing_status,
          seller_status,
          primary_image_url
        };
      }),
      total
    };
  },

  async getBuyerDashboardStats(userId: string): Promise<BuyerDashboardStats> {
    const countsRes = await query<{
      total_favorites: string;
      open_inquiries: string;
      unread_notifications: string;
    }>(
      `SELECT
         (SELECT COUNT(*)::text FROM favorites WHERE user_id = $1) AS total_favorites,
         (SELECT COUNT(*)::text FROM inquiries WHERE buyer_id = $1 AND status = 'OPEN') AS open_inquiries,
         (SELECT COUNT(*)::text FROM notifications WHERE user_id = $1 AND is_read = false) AS unread_notifications`,
      [userId]
    );

    const recentRes = await query<{
      id: string;
      type: string;
      message: string;
      channel: string;
      is_read: boolean;
      created_at: Date;
    }>(
      `SELECT id, type, message, channel, is_read, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 10`,
      [userId]
    );

    const counts = countsRes.rows[0];
    return {
      totalFavorites: Number(counts?.total_favorites ?? '0'),
      openInquiries: Number(counts?.open_inquiries ?? '0'),
      unreadNotifications: Number(counts?.unread_notifications ?? '0'),
      recentNotifications: recentRes.rows
    };
  }
};
