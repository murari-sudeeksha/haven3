import type { ReviewStatus } from '../config/constants';
import type { ReviewRow } from '../types/domain.types';
import { query } from './db';

export interface VisibleReviewItem extends ReviewRow {
  reviewer_name: string;
  reviewer_avatar: string | null;
}

export interface SellerReviewItem extends ReviewRow {
  property_title: string;
  property_city: string | null;
  reviewer_name: string;
  reviewer_avatar: string | null;
}

export interface PropertyRatingSummary {
  averageRating: number;
  totalReviews: number;
}

export interface SellerPropertyRating {
  property_id: string;
  property_title: string;
  average_rating: number;
  review_count: number;
}

export const reviewsRepository = {
  async findById(id: string): Promise<ReviewRow | null> {
    const res = await query<ReviewRow>(
      `SELECT id, property_id, user_id, rating, comment, status
       FROM reviews
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  },

  async findByPropertyAndUser(propertyId: string, userId: string): Promise<ReviewRow | null> {
    const res = await query<ReviewRow>(
      `SELECT id, property_id, user_id, rating, comment, status
       FROM reviews
       WHERE property_id = $1 AND user_id = $2
       LIMIT 1`,
      [propertyId, userId]
    );
    return res.rows[0] ?? null;
  },

  async create(input: {
    propertyId: string;
    userId: string;
    rating: number;
    comment: string | null;
  }): Promise<ReviewRow> {
    const res = await query<ReviewRow>(
      `INSERT INTO reviews (property_id, user_id, rating, comment, status)
       VALUES ($1, $2, $3, $4, 'VISIBLE')
       RETURNING id, property_id, user_id, rating, comment, status`,
      [input.propertyId, input.userId, input.rating, input.comment]
    );
    return res.rows[0];
  },

  async update(
    id: string,
    input: { rating?: number; comment?: string | null }
  ): Promise<ReviewRow | null> {
    const setClauses: string[] = [];
    const values: unknown[] = [];

    if (input.rating !== undefined) {
      values.push(input.rating);
      setClauses.push(`rating = $${values.length}`);
    }
    if (input.comment !== undefined) {
      values.push(input.comment);
      setClauses.push(`comment = $${values.length}`);
    }

    if (setClauses.length === 0) {
      return this.findById(id);
    }

    values.push(id);
    const res = await query<ReviewRow>(
      `UPDATE reviews
       SET ${setClauses.join(', ')}
       WHERE id = $${values.length}
       RETURNING id, property_id, user_id, rating, comment, status`,
      values
    );
    return res.rows[0] ?? null;
  },

  async updateStatus(id: string, status: ReviewStatus): Promise<ReviewRow | null> {
    const res = await query<ReviewRow>(
      `UPDATE reviews
       SET status = $1
       WHERE id = $2
       RETURNING id, property_id, user_id, rating, comment, status`,
      [status, id]
    );
    return res.rows[0] ?? null;
  },

  async deleteById(id: string): Promise<boolean> {
    const res = await query(`DELETE FROM reviews WHERE id = $1`, [id]);
    return (res.rowCount ?? 0) > 0;
  },

  async getVisibleByProperty(
    propertyId: string,
    options: { page: number; limit: number }
  ): Promise<{ items: VisibleReviewItem[]; summary: PropertyRatingSummary }> {
    const summaryRes = await query<{ avg_rating: string | null; count: string }>(
      `SELECT ROUND(AVG(rating)::numeric, 2)::text AS avg_rating,
              COUNT(*)::text AS count
       FROM reviews
       WHERE property_id = $1 AND status = 'VISIBLE'`,
      [propertyId]
    );
    const totalReviews = Number(summaryRes.rows[0]?.count ?? '0');
    const averageRating = Number(summaryRes.rows[0]?.avg_rating ?? '0');

    const offset = (options.page - 1) * options.limit;
    const res = await query<VisibleReviewItem>(
      `SELECT r.id, r.property_id, r.user_id, r.rating, r.comment, r.status,
              u.name AS reviewer_name, u.avatar AS reviewer_avatar
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.property_id = $1 AND r.status = 'VISIBLE'
       ORDER BY r.id DESC
       LIMIT $2 OFFSET $3`,
      [propertyId, options.limit, offset]
    );

    return {
      items: res.rows,
      summary: {
        averageRating,
        totalReviews
      }
    };
  },

  async findBySeller(
    sellerId: string,
    options: { propertyId?: string; page: number; limit: number }
  ): Promise<{
    items: SellerReviewItem[];
    total: number;
    propertyRatings: SellerPropertyRating[];
  }> {
    const conditions: string[] = ['p.seller_id = $1', `r.status = 'VISIBLE'`];
    const params: unknown[] = [sellerId];

    if (options.propertyId) {
      params.push(options.propertyId);
      conditions.push(`r.property_id = $${params.length}`);
    }

    const whereClause = conditions.join(' AND ');

    const countRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM reviews r
       JOIN properties p ON p.id = r.property_id
       WHERE ${whereClause}`,
      params
    );
    const total = Number(countRes.rows[0]?.count ?? '0');

    const offset = (options.page - 1) * options.limit;
    const dataParams = [...params, options.limit, offset];
    const res = await query<SellerReviewItem>(
      `SELECT r.id, r.property_id, r.user_id, r.rating, r.comment, r.status,
              p.title AS property_title, p.city AS property_city,
              u.name AS reviewer_name, u.avatar AS reviewer_avatar
       FROM reviews r
       JOIN properties p ON p.id = r.property_id
       JOIN users u ON u.id = r.user_id
       WHERE ${whereClause}
       ORDER BY r.id DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    const ratingsRes = await query<{
      property_id: string;
      property_title: string;
      average_rating: string | null;
      review_count: string;
    }>(
      `SELECT p.id AS property_id,
              p.title AS property_title,
              ROUND(AVG(r.rating)::numeric, 2)::text AS average_rating,
              COUNT(r.id)::text AS review_count
       FROM properties p
       LEFT JOIN reviews r ON r.property_id = p.id AND r.status = 'VISIBLE'
       WHERE p.seller_id = $1
       GROUP BY p.id, p.title
       ORDER BY p.created_at DESC`,
      [sellerId]
    );

    return {
      items: res.rows,
      total,
      propertyRatings: ratingsRes.rows.map((r) => ({
        property_id: r.property_id,
        property_title: r.property_title,
        average_rating: Number(r.average_rating ?? '0'),
        review_count: Number(r.review_count)
      }))
    };
  },

  async findAllAdmin(options: {
    status?: ReviewStatus;
    search?: string;
    page: number;
    limit: number;
  }): Promise<{
    items: Array<
      ReviewRow & {
        property_title: string;
        property_city: string | null;
        reviewer_name: string;
        reviewer_email: string;
      }
    >;
    total: number;
  }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (options.status) {
      params.push(options.status);
      conditions.push(`r.status = $${params.length}`);
    }
    if (options.search) {
      const escaped = options.search.trim().replace(/[\\%_]/g, (c) => `\\${c}`);
      params.push(`%${escaped}%`);
      const idx = params.length;
      conditions.push(
        `(COALESCE(r.comment, '') ILIKE $${idx} ESCAPE '\\'
          OR p.title ILIKE $${idx} ESCAPE '\\'
          OR u.name ILIKE $${idx} ESCAPE '\\'
          OR u.email ILIKE $${idx} ESCAPE '\\')`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM reviews r
       JOIN properties p ON p.id = r.property_id
       JOIN users u ON u.id = r.user_id
       ${whereClause}`,
      params
    );
    const total = Number(countRes.rows[0]?.count ?? '0');

    const offset = (options.page - 1) * options.limit;
    const dataParams = [...params, options.limit, offset];
    const res = await query<
      ReviewRow & {
        property_title: string;
        property_city: string | null;
        reviewer_name: string;
        reviewer_email: string;
      }
    >(
      `SELECT r.id, r.property_id, r.user_id, r.rating, r.comment, r.status,
              p.title AS property_title, p.city AS property_city,
              u.name AS reviewer_name, u.email AS reviewer_email
       FROM reviews r
       JOIN properties p ON p.id = r.property_id
       JOIN users u ON u.id = r.user_id
       ${whereClause}
       ORDER BY r.id DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return { items: res.rows, total };
  }
};
