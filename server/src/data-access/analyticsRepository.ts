import { query } from './db';

export interface AdminOverviewDbMetrics {
  totalUsers: number;
  totalBuyers: number;
  totalSellers: number;
  totalAdmins: number;
  activeUsers: number;
  inactiveUsers: number;
  totalProperties: number;
  totalInquiries: number;
  listingsByStatus: {
    DRAFT: number;
    PUBLISHED: number;
    UNPUBLISHED: number;
    FLAGGED: number;
  };
  flaggedReviews: number;
}

export interface AdminReportsDbMetrics {
  listingsByCity: Array<{ city: string; count: number }>;
  publishedVsUnpublished: {
    published: number;
    unpublished: number;
    draft: number;
    flagged: number;
  };
  inquiriesOverTime: Array<{ date: string; count: number }>;
  topPropertiesByFavorites: Array<{
    property_id: string;
    title: string;
    city: string | null;
    price: number;
    favorite_count: number;
  }>;
  topPropertiesByInquiries: Array<{
    property_id: string;
    title: string;
    city: string | null;
    price: number;
    inquiry_count: number;
  }>;
}

export const analyticsRepository = {
  async getAdminOverviewMetrics(): Promise<AdminOverviewDbMetrics> {
    const res = await query<{
      total_users: string;
      total_buyers: string;
      total_sellers: string;
      total_admins: string;
      active_users: string;
      inactive_users: string;
      total_properties: string;
      total_inquiries: string;
      draft_listings: string;
      published_listings: string;
      unpublished_listings: string;
      flagged_listings: string;
      flagged_reviews: string;
    }>(
      `SELECT
         (SELECT COUNT(*)::text FROM users) AS total_users,
         (SELECT COUNT(*)::text FROM users WHERE role = 'BUYER') AS total_buyers,
         (SELECT COUNT(*)::text FROM users WHERE role = 'SELLER') AS total_sellers,
         (SELECT COUNT(*)::text FROM users WHERE role = 'ADMIN') AS total_admins,
         (SELECT COUNT(*)::text FROM users WHERE status = 'ACTIVE') AS active_users,
         (SELECT COUNT(*)::text FROM users WHERE status = 'INACTIVE') AS inactive_users,
         (SELECT COUNT(*)::text FROM properties) AS total_properties,
         (SELECT COUNT(*)::text FROM inquiries) AS total_inquiries,
         (SELECT COUNT(*)::text FROM listings WHERE status = 'DRAFT') AS draft_listings,
         (SELECT COUNT(*)::text FROM listings WHERE status = 'PUBLISHED') AS published_listings,
         (SELECT COUNT(*)::text FROM listings WHERE status = 'UNPUBLISHED') AS unpublished_listings,
         (SELECT COUNT(*)::text FROM listings WHERE status = 'FLAGGED') AS flagged_listings,
         (SELECT COUNT(*)::text FROM reviews WHERE status = 'FLAGGED') AS flagged_reviews`
    );

    const row = res.rows[0];
    return {
      totalUsers: Number(row?.total_users ?? '0'),
      totalBuyers: Number(row?.total_buyers ?? '0'),
      totalSellers: Number(row?.total_sellers ?? '0'),
      totalAdmins: Number(row?.total_admins ?? '0'),
      activeUsers: Number(row?.active_users ?? '0'),
      inactiveUsers: Number(row?.inactive_users ?? '0'),
      totalProperties: Number(row?.total_properties ?? '0'),
      totalInquiries: Number(row?.total_inquiries ?? '0'),
      listingsByStatus: {
        DRAFT: Number(row?.draft_listings ?? '0'),
        PUBLISHED: Number(row?.published_listings ?? '0'),
        UNPUBLISHED: Number(row?.unpublished_listings ?? '0'),
        FLAGGED: Number(row?.flagged_listings ?? '0')
      },
      flaggedReviews: Number(row?.flagged_reviews ?? '0')
    };
  },

  async getAdminReportsMetrics(days = 30): Promise<AdminReportsDbMetrics> {
    const safeDays = Math.min(Math.max(Math.floor(days), 1), 365);

    const [cityRes, statusRes, inquiriesRes, topFavRes, topInqRes] = await Promise.all([
      query<{ city: string; count: string }>(
        `SELECT COALESCE(NULLIF(TRIM(p.city), ''), 'Unspecified') AS city,
                COUNT(l.id)::text AS count
         FROM properties p
         JOIN listings l ON l.property_id = p.id
         GROUP BY COALESCE(NULLIF(TRIM(p.city), ''), 'Unspecified')
         ORDER BY COUNT(l.id) DESC, city ASC`
      ),
      query<{ status: string; count: string }>(
        `SELECT status, COUNT(*)::text AS count
         FROM listings
         GROUP BY status`
      ),
      query<{ date: string; count: string }>(
        `SELECT TO_CHAR(DATE_TRUNC('day', created_at), 'YYYY-MM-DD') AS date,
                COUNT(*)::text AS count
         FROM inquiries
         WHERE created_at >= NOW() - ($1::int * INTERVAL '1 day')
         GROUP BY DATE_TRUNC('day', created_at)
         ORDER BY DATE_TRUNC('day', created_at) ASC`,
        [safeDays]
      ),
      query<{
        property_id: string;
        title: string;
        city: string | null;
        price: string;
        favorite_count: string;
      }>(
        `SELECT p.id AS property_id, p.title, p.city, p.price,
                COUNT(f.id)::text AS favorite_count
         FROM properties p
         LEFT JOIN favorites f ON f.property_id = p.id
         GROUP BY p.id, p.title, p.city, p.price
         HAVING COUNT(f.id) > 0
         ORDER BY COUNT(f.id) DESC, p.created_at DESC
         LIMIT 10`
      ),
      query<{
        property_id: string;
        title: string;
        city: string | null;
        price: string;
        inquiry_count: string;
      }>(
        `SELECT p.id AS property_id, p.title, p.city, p.price,
                COUNT(i.id)::text AS inquiry_count
         FROM properties p
         LEFT JOIN inquiries i ON i.property_id = p.id
         GROUP BY p.id, p.title, p.city, p.price
         HAVING COUNT(i.id) > 0
         ORDER BY COUNT(i.id) DESC, p.created_at DESC
         LIMIT 10`
      )
    ]);

    const statusCounts: Record<string, number> = {
      PUBLISHED: 0,
      UNPUBLISHED: 0,
      DRAFT: 0,
      FLAGGED: 0
    };
    for (const r of statusRes.rows) {
      statusCounts[r.status] = Number(r.count);
    }

    return {
      listingsByCity: cityRes.rows.map((r) => ({ city: r.city, count: Number(r.count) })),
      publishedVsUnpublished: {
        published: statusCounts.PUBLISHED,
        unpublished: statusCounts.UNPUBLISHED,
        draft: statusCounts.DRAFT,
        flagged: statusCounts.FLAGGED
      },
      inquiriesOverTime: inquiriesRes.rows.map((r) => ({
        date: r.date,
        count: Number(r.count)
      })),
      topPropertiesByFavorites: topFavRes.rows.map((r) => ({
        property_id: r.property_id,
        title: r.title,
        city: r.city,
        price: Number(r.price),
        favorite_count: Number(r.favorite_count)
      })),
      topPropertiesByInquiries: topInqRes.rows.map((r) => ({
        property_id: r.property_id,
        title: r.title,
        city: r.city,
        price: Number(r.price),
        inquiry_count: Number(r.inquiry_count)
      }))
    };
  }
};
