import type { PoolClient } from 'pg';
import type { ListingStatus } from '../config/constants';
import type { ListingRow, MediaRow, PropertyRow } from '../types/domain.types';
import { query, withTransaction } from './db';

export interface CreatePropertyData {
  sellerId: string;
  title: string;
  description: string | null;
  type: string;
  price: number;
  bedrooms: number | null;
  bathrooms: number | null;
  areaSqft: number | null;
  address: string | null;
  city: string | null;
  state: string | null;
  lat: number | null;
  lng: number | null;
  amenities: string[];
  status?: string;
}

export interface UpdatePropertyData {
  title?: string;
  description?: string | null;
  type?: string;
  price?: number;
  bedrooms?: number | null;
  bathrooms?: number | null;
  areaSqft?: number | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  lat?: number | null;
  lng?: number | null;
  amenities?: string[];
}

export interface SellerPropertySummary extends PropertyRow {
  listing_id: string;
  listing_status: ListingStatus;
  published_at: Date | null;
  primary_image_url: string | null;
  media_count: number;
}

export interface PropertyWithListing {
  property: PropertyRow;
  listing: ListingRow | null;
}

export type PropertySortOption = 'price_asc' | 'price_desc' | 'newest';

const SORT_SQL_MAP: Record<PropertySortOption, string> = {
  price_asc: 'p.price ASC, p.created_at DESC',
  price_desc: 'p.price DESC, p.created_at DESC',
  newest: 'p.created_at DESC'
};

function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export interface PublicPropertySearchFilters {
  city?: string;
  state?: string;
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number;
  bathrooms?: number;
  type?: string;
  amenities?: string[];
  q?: string;
  sort: PropertySortOption;
  page: number;
  limit: number;
}

export interface PublicPropertySummary extends PropertyRow {
  listing_id: string;
  listing_status: ListingStatus;
  published_at: Date | null;
  primary_image_url: string | null;
  image_count: number;
  video_count: number;
  average_rating: number;
  review_count: number;
  seller_name: string;
  seller_avatar: string | null;
}

export interface PublicPropertyDetailRecord {
  property: PropertyRow;
  listing: ListingRow;
  seller: {
    id: string;
    name: string;
    phone: string | null;
    avatar: string | null;
  };
}

export interface SellerDashboardStats {
  totalProperties: number;
  publishedListings: number;
  totalInquiries: number;
  totalFavorites: number;
  recentInquiries: Array<{
    id: string;
    property_id: string;
    property_title: string;
    buyer_id: string;
    buyer_name: string;
    buyer_email: string;
    message: string;
    status: string;
    created_at: Date;
  }>;
  propertyPerformance: Array<{
    id: string;
    title: string;
    city: string | null;
    price: number;
    listing_id: string;
    listing_status: ListingStatus;
    published_at: Date | null;
    inquiry_count: number;
    favorite_count: number;
    image_count: number;
    video_count: number;
  }>;
}

export const propertyRepository = {
  async createWithDraftListing(
    data: CreatePropertyData
  ): Promise<{ property: PropertyRow; listing: ListingRow }> {
    return withTransaction(async (client: PoolClient) => {
      const propRes = await client.query<PropertyRow>(
        `INSERT INTO properties (
           seller_id, title, description, type, price, bedrooms, bathrooms,
           area_sqft, address, city, state, lat, lng, amenities, status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
         RETURNING id, seller_id, title, description, type, price, bedrooms, bathrooms,
                   area_sqft, address, city, state, lat, lng, amenities, status, created_at`,
        [
          data.sellerId,
          data.title,
          data.description,
          data.type,
          data.price,
          data.bedrooms,
          data.bathrooms,
          data.areaSqft,
          data.address,
          data.city,
          data.state,
          data.lat,
          data.lng,
          data.amenities,
          data.status ?? 'AVAILABLE'
        ]
      );
      const property = propRes.rows[0];

      const listingRes = await client.query<ListingRow>(
        `INSERT INTO listings (property_id, status, published_at)
         VALUES ($1, 'DRAFT', NULL)
         RETURNING id, property_id, status, published_at`,
        [property.id]
      );

      return {
        property,
        listing: listingRes.rows[0]
      };
    });
  },

  async findById(id: string): Promise<PropertyRow | null> {
    const res = await query<PropertyRow>(
      `SELECT id, seller_id, title, description, type, price, bedrooms, bathrooms,
              area_sqft, address, city, state, lat, lng, amenities, status, created_at
       FROM properties
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  },

  async findByIdWithListing(id: string): Promise<PropertyWithListing | null> {
    const res = await query<
      PropertyRow & {
        listing_id: string | null;
        listing_status: ListingStatus | null;
        published_at: Date | null;
      }
    >(
      `SELECT p.id, p.seller_id, p.title, p.description, p.type, p.price, p.bedrooms,
              p.bathrooms, p.area_sqft, p.address, p.city, p.state, p.lat, p.lng,
              p.amenities, p.status, p.created_at,
              l.id AS listing_id, l.status AS listing_status, l.published_at
       FROM properties p
       LEFT JOIN listings l ON l.property_id = p.id
       WHERE p.id = $1
       LIMIT 1`,
      [id]
    );

    const row = res.rows[0];
    if (!row) {
      return null;
    }

    const { listing_id, listing_status, published_at, ...property } = row;
    return {
      property,
      listing:
        listing_id && listing_status
          ? {
              id: listing_id,
              property_id: property.id,
              status: listing_status,
              published_at
            }
          : null
    };
  },

  async findBySeller(
    sellerId: string,
    options: { listingStatus?: ListingStatus; page: number; limit: number }
  ): Promise<{ items: SellerPropertySummary[]; total: number }> {
    const conditions: string[] = ['p.seller_id = $1'];
    const params: unknown[] = [sellerId];

    if (options.listingStatus) {
      params.push(options.listingStatus);
      conditions.push(`l.status = $${params.length}`);
    }

    const whereClause = conditions.join(' AND ');

    const countRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM properties p
       LEFT JOIN listings l ON l.property_id = p.id
       WHERE ${whereClause}`,
      params
    );
    const total = Number(countRes.rows[0]?.count ?? '0');

    const offset = (options.page - 1) * options.limit;
    const dataParams = [...params, options.limit, offset];
    const res = await query<SellerPropertySummary & { media_count: string }>(
      `SELECT p.id, p.seller_id, p.title, p.description, p.type, p.price, p.bedrooms,
              p.bathrooms, p.area_sqft, p.address, p.city, p.state, p.lat, p.lng,
              p.amenities, p.status, p.created_at,
              l.id AS listing_id,
              l.status AS listing_status,
              l.published_at,
              (
                SELECT m.url
                FROM media m
                WHERE m.property_id = p.id AND m.type = 'IMAGE'
                ORDER BY m."order" ASC, m.id ASC
                LIMIT 1
              ) AS primary_image_url,
              (
                SELECT COUNT(*)::text
                FROM media m
                WHERE m.property_id = p.id
              ) AS media_count
       FROM properties p
       LEFT JOIN listings l ON l.property_id = p.id
       WHERE ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return {
      items: res.rows.map((r) => ({
        ...r,
        media_count: Number(r.media_count)
      })),
      total
    };
  },

  async update(id: string, data: UpdatePropertyData): Promise<PropertyRow | null> {
    const fieldMap: Array<[keyof UpdatePropertyData, string]> = [
      ['title', 'title'],
      ['description', 'description'],
      ['type', 'type'],
      ['price', 'price'],
      ['bedrooms', 'bedrooms'],
      ['bathrooms', 'bathrooms'],
      ['areaSqft', 'area_sqft'],
      ['address', 'address'],
      ['city', 'city'],
      ['state', 'state'],
      ['lat', 'lat'],
      ['lng', 'lng'],
      ['amenities', 'amenities']
    ];

    const setClauses: string[] = [];
    const values: unknown[] = [];

    for (const [key, column] of fieldMap) {
      if (data[key] !== undefined) {
        values.push(data[key]);
        setClauses.push(`${column} = $${values.length}`);
      }
    }

    if (setClauses.length === 0) {
      return this.findById(id);
    }

    values.push(id);
    const res = await query<PropertyRow>(
      `UPDATE properties
       SET ${setClauses.join(', ')}
       WHERE id = $${values.length}
       RETURNING id, seller_id, title, description, type, price, bedrooms, bathrooms,
                 area_sqft, address, city, state, lat, lng, amenities, status, created_at`,
      values
    );
    return res.rows[0] ?? null;
  },

  async deleteById(id: string): Promise<MediaRow[]> {
    return withTransaction(async (client: PoolClient) => {
      const mediaRes = await client.query<MediaRow>(
        `SELECT id, property_id, url, type, "order"
         FROM media
         WHERE property_id = $1`,
        [id]
      );
      await client.query(`DELETE FROM properties WHERE id = $1`, [id]);
      return mediaRes.rows;
    });
  },

  async searchPublished(
    filters: PublicPropertySearchFilters
  ): Promise<{ items: PublicPropertySummary[]; total: number }> {
    // Public discovery visibility rule: ALWAYS require PUBLISHED listing + ACTIVE seller.
    const conditions: string[] = [`l.status = 'PUBLISHED'`, `u.status = 'ACTIVE'`];
    const params: unknown[] = [];

    if (filters.city) {
      params.push(`%${escapeLikePattern(filters.city.trim())}%`);
      conditions.push(`p.city ILIKE $${params.length} ESCAPE '\\'`);
    }
    if (filters.state) {
      params.push(`%${escapeLikePattern(filters.state.trim())}%`);
      conditions.push(`p.state ILIKE $${params.length} ESCAPE '\\'`);
    }
    if (filters.minPrice !== undefined) {
      params.push(filters.minPrice);
      conditions.push(`p.price >= $${params.length}`);
    }
    if (filters.maxPrice !== undefined) {
      params.push(filters.maxPrice);
      conditions.push(`p.price <= $${params.length}`);
    }
    if (filters.bedrooms !== undefined) {
      params.push(filters.bedrooms);
      conditions.push(`p.bedrooms >= $${params.length}`);
    }
    if (filters.bathrooms !== undefined) {
      params.push(filters.bathrooms);
      conditions.push(`p.bathrooms >= $${params.length}`);
    }
    if (filters.type) {
      params.push(`%${escapeLikePattern(filters.type.trim())}%`);
      conditions.push(`p.type ILIKE $${params.length} ESCAPE '\\'`);
    }
    if (filters.amenities && filters.amenities.length > 0) {
      for (const amenity of filters.amenities) {
        const cleaned = amenity.trim().toLowerCase();
        if (!cleaned) continue;
        params.push(cleaned);
        conditions.push(
          `EXISTS (
             SELECT 1
             FROM unnest(COALESCE(p.amenities, ARRAY[]::text[])) AS a(val)
             WHERE LOWER(a.val) = $${params.length}
           )`
        );
      }
    }
    if (filters.q) {
      params.push(`%${escapeLikePattern(filters.q.trim())}%`);
      const pIdx = params.length;
      conditions.push(
        `(p.title ILIKE $${pIdx} ESCAPE '\\'
          OR COALESCE(p.description, '') ILIKE $${pIdx} ESCAPE '\\'
          OR COALESCE(p.address, '') ILIKE $${pIdx} ESCAPE '\\'
          OR COALESCE(p.city, '') ILIKE $${pIdx} ESCAPE '\\')`
      );
    }

    const whereClause = conditions.join(' AND ');
    const orderBySql = SORT_SQL_MAP[filters.sort] ?? SORT_SQL_MAP.newest;

    const countRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM properties p
       JOIN listings l ON l.property_id = p.id
       JOIN users u ON u.id = p.seller_id
       WHERE ${whereClause}`,
      params
    );
    const total = Number(countRes.rows[0]?.count ?? '0');

    const offset = (filters.page - 1) * filters.limit;
    const dataParams = [...params, filters.limit, offset];
    const res = await query<
      PropertyRow & {
        listing_id: string;
        listing_status: ListingStatus;
        published_at: Date | null;
        primary_image_url: string | null;
        image_count: string;
        video_count: string;
        average_rating: string | null;
        review_count: string;
        seller_name: string;
        seller_avatar: string | null;
      }
    >(
      `SELECT p.id, p.seller_id, p.title, p.description, p.type, p.price, p.bedrooms,
              p.bathrooms, p.area_sqft, p.address, p.city, p.state, p.lat, p.lng,
              p.amenities, p.status, p.created_at,
              l.id AS listing_id, l.status AS listing_status, l.published_at,
              u.name AS seller_name, u.avatar AS seller_avatar,
              (
                SELECT m.url
                FROM media m
                WHERE m.property_id = p.id AND m.type = 'IMAGE'
                ORDER BY m."order" ASC, m.id ASC
                LIMIT 1
              ) AS primary_image_url,
              (
                SELECT COUNT(*)::text FROM media m WHERE m.property_id = p.id AND m.type = 'IMAGE'
              ) AS image_count,
              (
                SELECT COUNT(*)::text FROM media m WHERE m.property_id = p.id AND m.type = 'VIDEO'
              ) AS video_count,
              (
                SELECT ROUND(AVG(r.rating)::numeric, 2)::text
                FROM reviews r
                WHERE r.property_id = p.id AND r.status = 'VISIBLE'
              ) AS average_rating,
              (
                SELECT COUNT(*)::text
                FROM reviews r
                WHERE r.property_id = p.id AND r.status = 'VISIBLE'
              ) AS review_count
       FROM properties p
       JOIN listings l ON l.property_id = p.id
       JOIN users u ON u.id = p.seller_id
       WHERE ${whereClause}
       ORDER BY ${orderBySql}
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return {
      items: res.rows.map((r) => ({
        ...r,
        image_count: Number(r.image_count),
        video_count: Number(r.video_count),
        average_rating: Number(r.average_rating ?? '0'),
        review_count: Number(r.review_count)
      })),
      total
    };
  },

  async findPublishedDetailById(id: string): Promise<PublicPropertyDetailRecord | null> {
    const res = await query<
      PropertyRow & {
        listing_id: string;
        listing_status: ListingStatus;
        published_at: Date | null;
        seller_name: string;
        seller_phone: string | null;
        seller_avatar: string | null;
      }
    >(
      `SELECT p.id, p.seller_id, p.title, p.description, p.type, p.price, p.bedrooms,
              p.bathrooms, p.area_sqft, p.address, p.city, p.state, p.lat, p.lng,
              p.amenities, p.status, p.created_at,
              l.id AS listing_id, l.status AS listing_status, l.published_at,
              u.name AS seller_name, u.phone AS seller_phone, u.avatar AS seller_avatar
       FROM properties p
       JOIN listings l ON l.property_id = p.id
       JOIN users u ON u.id = p.seller_id
       WHERE p.id = $1 AND l.status = 'PUBLISHED' AND u.status = 'ACTIVE'
       LIMIT 1`,
      [id]
    );

    const row = res.rows[0];
    if (!row) {
      return null;
    }

    const {
      listing_id,
      listing_status,
      published_at,
      seller_name,
      seller_phone,
      seller_avatar,
      ...property
    } = row;

    return {
      property,
      listing: {
        id: listing_id,
        property_id: property.id,
        status: listing_status,
        published_at
      },
      seller: {
        id: property.seller_id,
        name: seller_name,
        phone: seller_phone,
        avatar: seller_avatar
      }
    };
  },

  async findFeaturedPublished(limit: number): Promise<PublicPropertySummary[]> {
    // Ranks PUBLISHED listings from ACTIVE sellers by real engagement signals
    // (visible rating average, favorites count, recency) since no `is_featured` column exists.
    const res = await query<
      PropertyRow & {
        listing_id: string;
        listing_status: ListingStatus;
        published_at: Date | null;
        primary_image_url: string | null;
        image_count: string;
        video_count: string;
        average_rating: string | null;
        review_count: string;
        favorite_count: string;
        seller_name: string;
        seller_avatar: string | null;
      }
    >(
      `SELECT p.id, p.seller_id, p.title, p.description, p.type, p.price, p.bedrooms,
              p.bathrooms, p.area_sqft, p.address, p.city, p.state, p.lat, p.lng,
              p.amenities, p.status, p.created_at,
              l.id AS listing_id, l.status AS listing_status, l.published_at,
              u.name AS seller_name, u.avatar AS seller_avatar,
              (
                SELECT m.url
                FROM media m
                WHERE m.property_id = p.id AND m.type = 'IMAGE'
                ORDER BY m."order" ASC, m.id ASC
                LIMIT 1
              ) AS primary_image_url,
              (
                SELECT COUNT(*)::text FROM media m WHERE m.property_id = p.id AND m.type = 'IMAGE'
              ) AS image_count,
              (
                SELECT COUNT(*)::text FROM media m WHERE m.property_id = p.id AND m.type = 'VIDEO'
              ) AS video_count,
              (
                SELECT ROUND(AVG(r.rating)::numeric, 2)::text
                FROM reviews r
                WHERE r.property_id = p.id AND r.status = 'VISIBLE'
              ) AS average_rating,
              (
                SELECT COUNT(*)::text
                FROM reviews r
                WHERE r.property_id = p.id AND r.status = 'VISIBLE'
              ) AS review_count,
              (
                SELECT COUNT(*)::text
                FROM favorites f
                WHERE f.property_id = p.id
              ) AS favorite_count
       FROM properties p
       JOIN listings l ON l.property_id = p.id
       JOIN users u ON u.id = p.seller_id
       WHERE l.status = 'PUBLISHED' AND u.status = 'ACTIVE'
       ORDER BY COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.property_id = p.id AND r.status = 'VISIBLE'), 0) DESC,
                (SELECT COUNT(*) FROM favorites f WHERE f.property_id = p.id) DESC,
                l.published_at DESC NULLS LAST,
                p.created_at DESC
       LIMIT $1`,
      [limit]
    );

    return res.rows.map((r) => ({
      ...r,
      image_count: Number(r.image_count),
      video_count: Number(r.video_count),
      average_rating: Number(r.average_rating ?? '0'),
      review_count: Number(r.review_count)
    }));
  },

  async getSellerDashboardStats(sellerId: string): Promise<SellerDashboardStats> {
    const totalsRes = await query<{
      total_properties: string;
      published_listings: string;
      total_inquiries: string;
      total_favorites: string;
    }>(
      `SELECT
         (SELECT COUNT(*)::text FROM properties WHERE seller_id = $1) AS total_properties,
         (
           SELECT COUNT(*)::text
           FROM listings l
           JOIN properties p ON p.id = l.property_id
           WHERE p.seller_id = $1 AND l.status = 'PUBLISHED'
         ) AS published_listings,
         (
           SELECT COUNT(*)::text
           FROM inquiries i
           WHERE i.seller_id = $1
         ) AS total_inquiries,
         (
           SELECT COUNT(*)::text
           FROM favorites f
           JOIN properties p ON p.id = f.property_id
           WHERE p.seller_id = $1
         ) AS total_favorites`,
      [sellerId]
    );

    const recentInquiriesRes = await query<{
      id: string;
      property_id: string;
      property_title: string;
      buyer_id: string;
      buyer_name: string;
      buyer_email: string;
      message: string;
      status: string;
      created_at: Date;
    }>(
      `SELECT i.id, i.property_id, p.title AS property_title,
              i.buyer_id, u.name AS buyer_name, u.email AS buyer_email,
              i.message, i.status, i.created_at
       FROM inquiries i
       JOIN properties p ON p.id = i.property_id
       JOIN users u ON u.id = i.buyer_id
       WHERE i.seller_id = $1
       ORDER BY i.created_at DESC
       LIMIT 10`,
      [sellerId]
    );

    const performanceRes = await query<{
      id: string;
      title: string;
      city: string | null;
      price: string;
      listing_id: string;
      listing_status: ListingStatus;
      published_at: Date | null;
      inquiry_count: string;
      favorite_count: string;
      image_count: string;
      video_count: string;
    }>(
      `SELECT p.id, p.title, p.city, p.price,
              l.id AS listing_id, l.status AS listing_status, l.published_at,
              (SELECT COUNT(*)::text FROM inquiries i WHERE i.property_id = p.id) AS inquiry_count,
              (SELECT COUNT(*)::text FROM favorites f WHERE f.property_id = p.id) AS favorite_count,
              (SELECT COUNT(*)::text FROM media m WHERE m.property_id = p.id AND m.type = 'IMAGE') AS image_count,
              (SELECT COUNT(*)::text FROM media m WHERE m.property_id = p.id AND m.type = 'VIDEO') AS video_count
       FROM properties p
       JOIN listings l ON l.property_id = p.id
       WHERE p.seller_id = $1
       ORDER BY p.created_at DESC`,
      [sellerId]
    );

    const totals = totalsRes.rows[0];
    return {
      totalProperties: Number(totals?.total_properties ?? '0'),
      publishedListings: Number(totals?.published_listings ?? '0'),
      totalInquiries: Number(totals?.total_inquiries ?? '0'),
      totalFavorites: Number(totals?.total_favorites ?? '0'),
      recentInquiries: recentInquiriesRes.rows,
      propertyPerformance: performanceRes.rows.map((r) => ({
        id: r.id,
        title: r.title,
        city: r.city,
        price: Number(r.price),
        listing_id: r.listing_id,
        listing_status: r.listing_status,
        published_at: r.published_at,
        inquiry_count: Number(r.inquiry_count),
        favorite_count: Number(r.favorite_count),
        image_count: Number(r.image_count),
        video_count: Number(r.video_count)
      }))
    };
  }
};
