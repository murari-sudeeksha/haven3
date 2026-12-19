import crypto from 'crypto';
import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadEnv, resetEnvCache } from '../../config/env';
import { favoritesRepository } from '../../data-access/favoritesRepository';
import { mediaRepository } from '../../data-access/mediaRepository';
import {
  propertyRepository,
  type PublicPropertySummary
} from '../../data-access/propertyRepository';
import { reviewsRepository } from '../../data-access/reviewsRepository';
import { userRepository } from '../../data-access/userRepository';
import { createApp } from '../../gateway/app';
import { analyticsTracker } from '../../integrations/analytics/inMemoryAnalyticsTracker';
import type { PublicUser } from '../../types/auth.types';
import type {
  FavoriteRow,
  ListingRow,
  MediaRow,
  PropertyRow,
  ReviewRow
} from '../../types/domain.types';
import { signAccessToken } from '../../utils/jwt';

describe('Phase 3: Property Discovery, Favorites & Reviews API (mocked repositories)', () => {
  let app: Express;

  const users = new Map<string, PublicUser>();
  const properties = new Map<string, PropertyRow>();
  const listings = new Map<string, ListingRow>();
  const mediaItems = new Map<string, MediaRow>();
  const favorites = new Map<string, FavoriteRow>();
  const reviews = new Map<string, ReviewRow>();

  let activeSeller: PublicUser;
  let inactiveSeller: PublicUser;
  let buyerA: PublicUser;
  let buyerB: PublicUser;
  let buyerAToken: string;
  let buyerBToken: string;
  let sellerToken: string;

  let pubHyd: PropertyRow;
  let pubBlr: PropertyRow;
  let draftProp: PropertyRow;
  let inactiveSellerProp: PropertyRow;

  function toPublicSummary(p: PropertyRow): PublicPropertySummary {
    const l = [...listings.values()].find((x) => x.property_id === p.id)!;
    const owner = users.get(p.seller_id)!;
    const pm = [...mediaItems.values()].filter((m) => m.property_id === p.id);
    const visReviews = [...reviews.values()].filter(
      (r) => r.property_id === p.id && r.status === 'VISIBLE'
    );
    const avg =
      visReviews.length === 0
        ? 0
        : Number(
            (visReviews.reduce((s, r) => s + r.rating, 0) / visReviews.length).toFixed(2)
          );
    return {
      ...p,
      listing_id: l.id,
      listing_status: l.status,
      published_at: l.published_at,
      primary_image_url: pm.find((m) => m.type === 'IMAGE')?.url ?? null,
      image_count: pm.filter((m) => m.type === 'IMAGE').length,
      video_count: pm.filter((m) => m.type === 'VIDEO').length,
      average_rating: avg,
      review_count: visReviews.length,
      seller_name: owner.name,
      seller_avatar: owner.avatar
    };
  }

  function isPubliclyVisible(propertyId: string): boolean {
    const p = properties.get(propertyId);
    if (!p) return false;
    const l = [...listings.values()].find((x) => x.property_id === propertyId);
    const owner = users.get(p.seller_id);
    return l?.status === 'PUBLISHED' && owner?.status === 'ACTIVE';
  }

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

  beforeEach(() => {
    users.clear();
    properties.clear();
    listings.clear();
    mediaItems.clear();
    favorites.clear();
    reviews.clear();
    analyticsTracker.reset();

    activeSeller = {
      id: crypto.randomUUID(),
      name: 'Active Seller',
      email: 'active-seller@haven.test',
      role: 'SELLER',
      phone: '+91 9000010001',
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };
    inactiveSeller = {
      id: crypto.randomUUID(),
      name: 'Inactive Seller',
      email: 'inactive-seller@haven.test',
      role: 'SELLER',
      phone: null,
      avatar: null,
      status: 'INACTIVE',
      created_at: new Date()
    };
    buyerA = {
      id: crypto.randomUUID(),
      name: 'Buyer Alpha',
      email: 'buyera@haven.test',
      role: 'BUYER',
      phone: null,
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };
    buyerB = {
      id: crypto.randomUUID(),
      name: 'Buyer Beta',
      email: 'buyerb@haven.test',
      role: 'BUYER',
      phone: null,
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };

    for (const u of [activeSeller, inactiveSeller, buyerA, buyerB]) {
      users.set(u.id, u);
    }

    buyerAToken = signAccessToken(buyerA.id, 'BUYER');
    buyerBToken = signAccessToken(buyerB.id, 'BUYER');
    sellerToken = signAccessToken(activeSeller.id, 'SELLER');

    const seedProp = (
      ownerId: string,
      title: string,
      city: string,
      type: string,
      price: number,
      bedrooms: number,
      amenities: string[],
      listingStatus: ListingRow['status'],
      createdOffsetMs: number
    ) => {
      const p: PropertyRow = {
        id: crypto.randomUUID(),
        seller_id: ownerId,
        title,
        description: `${title} description`,
        type,
        price: String(price),
        bedrooms,
        bathrooms: 2,
        area_sqft: 1500,
        address: `Main Road, ${city}`,
        city,
        state: city === 'Hyderabad' ? 'Telangana' : 'Karnataka',
        lat: 17.44,
        lng: 78.35,
        amenities,
        status: 'AVAILABLE',
        created_at: new Date(Date.now() - createdOffsetMs)
      };
      properties.set(p.id, p);
      listings.set(crypto.randomUUID(), {
        id: crypto.randomUUID(),
        property_id: p.id,
        status: listingStatus,
        published_at: listingStatus === 'PUBLISHED' ? new Date() : null
      });
      mediaItems.set(crypto.randomUUID(), {
        id: crypto.randomUUID(),
        property_id: p.id,
        url: `/uploads/properties/${p.id}.png`,
        type: 'IMAGE',
        order: 0
      });
      return p;
    };

    pubHyd = seedProp(
      activeSeller.id,
      '3 BHK Metro Flat',
      'Hyderabad',
      'APARTMENT',
      7500000,
      3,
      ['Gym', 'Parking', 'Pool'],
      'PUBLISHED',
      1000
    );
    pubBlr = seedProp(
      activeSeller.id,
      '2 BHK Garden Home',
      'Bengaluru',
      'VILLA',
      12000000,
      2,
      ['Parking', 'Security'],
      'PUBLISHED',
      5000
    );
    draftProp = seedProp(
      activeSeller.id,
      'Hidden Draft Flat',
      'Hyderabad',
      'APARTMENT',
      6000000,
      2,
      ['Gym'],
      'DRAFT',
      2000
    );
    inactiveSellerProp = seedProp(
      inactiveSeller.id,
      'Ghost Seller Listing',
      'Hyderabad',
      'APARTMENT',
      5000000,
      3,
      ['Gym'],
      'PUBLISHED',
      3000
    );

    vi.spyOn(userRepository, 'findById').mockImplementation(async (id) => users.get(id) ?? null);

    vi.spyOn(propertyRepository, 'searchPublished').mockImplementation(async (filters) => {
      let rows = [...properties.values()]
        .filter((p) => isPubliclyVisible(p.id))
        .filter((p) => !filters.city || p.city?.toLowerCase().includes(filters.city.toLowerCase()))
        .filter((p) => filters.minPrice === undefined || Number(p.price) >= filters.minPrice)
        .filter((p) => filters.maxPrice === undefined || Number(p.price) <= filters.maxPrice)
        .filter((p) => filters.bedrooms === undefined || (p.bedrooms ?? 0) >= filters.bedrooms)
        .filter((p) => !filters.type || p.type.toLowerCase().includes(filters.type.toLowerCase()))
        .filter((p) => {
          if (!filters.amenities || filters.amenities.length === 0) return true;
          const propAmenities = new Set((p.amenities ?? []).map((a) => a.toLowerCase()));
          return filters.amenities.every((a) => propAmenities.has(a.toLowerCase()));
        });

      if (filters.sort === 'price_asc') {
        rows.sort((a, b) => Number(a.price) - Number(b.price));
      } else if (filters.sort === 'price_desc') {
        rows.sort((a, b) => Number(b.price) - Number(a.price));
      } else {
        rows.sort((a, b) => b.created_at.getTime() - a.created_at.getTime());
      }

      const total = rows.length;
      const start = (filters.page - 1) * filters.limit;
      rows = rows.slice(start, start + filters.limit);

      return {
        items: rows.map(toPublicSummary),
        total
      };
    });

    vi.spyOn(propertyRepository, 'findPublishedDetailById').mockImplementation(async (id) => {
      if (!isPubliclyVisible(id)) return null;
      const p = properties.get(id)!;
      const l = [...listings.values()].find((x) => x.property_id === id)!;
      const owner = users.get(p.seller_id)!;
      return {
        property: p,
        listing: l,
        seller: {
          id: owner.id,
          name: owner.name,
          phone: owner.phone,
          avatar: owner.avatar
        }
      };
    });

    vi.spyOn(propertyRepository, 'findFeaturedPublished').mockImplementation(async (limit) =>
      [...properties.values()]
        .filter((p) => isPubliclyVisible(p.id))
        .map(toPublicSummary)
        .sort((a, b) => b.average_rating - a.average_rating)
        .slice(0, limit)
    );

    vi.spyOn(mediaRepository, 'findByPropertyId').mockImplementation(async (propertyId) =>
      [...mediaItems.values()].filter((m) => m.property_id === propertyId)
    );

    vi.spyOn(favoritesRepository, 'findOne').mockImplementation(
      async (userId, propertyId) =>
        [...favorites.values()].find(
          (f) => f.user_id === userId && f.property_id === propertyId
        ) ?? null
    );

    vi.spyOn(favoritesRepository, 'add').mockImplementation(async (userId, propertyId) => {
      const fav: FavoriteRow = { id: crypto.randomUUID(), user_id: userId, property_id: propertyId };
      favorites.set(fav.id, fav);
      return fav;
    });

    vi.spyOn(favoritesRepository, 'remove').mockImplementation(async (userId, propertyId) => {
      for (const [fid, f] of favorites.entries()) {
        if (f.user_id === userId && f.property_id === propertyId) {
          favorites.delete(fid);
          return true;
        }
      }
      return false;
    });

    vi.spyOn(favoritesRepository, 'findByUser').mockImplementation(async (userId) => {
      const items = [...favorites.values()]
        .filter((f) => f.user_id === userId)
        .map((f) => {
          const p = properties.get(f.property_id)!;
          const l = [...listings.values()].find((x) => x.property_id === p.id)!;
          const owner = users.get(p.seller_id)!;
          return {
            favorite_id: f.id,
            user_id: userId,
            property_id: p.id,
            property: p,
            listing_status: l.status,
            seller_status: owner.status,
            primary_image_url: null
          };
        });
      return { items, total: items.length };
    });

    vi.spyOn(favoritesRepository, 'getBuyerDashboardStats').mockImplementation(async (userId) => ({
      totalFavorites: [...favorites.values()].filter((f) => f.user_id === userId).length,
      openInquiries: 0,
      unreadNotifications: 0,
      recentNotifications: []
    }));

    vi.spyOn(reviewsRepository, 'findById').mockImplementation(async (id) => reviews.get(id) ?? null);

    vi.spyOn(reviewsRepository, 'findByPropertyAndUser').mockImplementation(
      async (propertyId, userId) =>
        [...reviews.values()].find(
          (r) => r.property_id === propertyId && r.user_id === userId
        ) ?? null
    );

    vi.spyOn(reviewsRepository, 'create').mockImplementation(async (input) => {
      const r: ReviewRow = {
        id: crypto.randomUUID(),
        property_id: input.propertyId,
        user_id: input.userId,
        rating: input.rating,
        comment: input.comment,
        status: 'VISIBLE'
      };
      reviews.set(r.id, r);
      return r;
    });

    vi.spyOn(reviewsRepository, 'update').mockImplementation(async (id, input) => {
      const r = reviews.get(id);
      if (!r) return null;
      if (input.rating !== undefined) r.rating = input.rating;
      if (input.comment !== undefined) r.comment = input.comment;
      return r;
    });

    vi.spyOn(reviewsRepository, 'deleteById').mockImplementation(async (id) => reviews.delete(id));

    vi.spyOn(reviewsRepository, 'updateStatus').mockImplementation(async (id, status) => {
      const r = reviews.get(id);
      if (!r) return null;
      r.status = status;
      return r;
    });

    vi.spyOn(reviewsRepository, 'getVisibleByProperty').mockImplementation(async (propertyId) => {
      const visible = [...reviews.values()]
        .filter((r) => r.property_id === propertyId && r.status === 'VISIBLE')
        .map((r) => ({
          ...r,
          reviewer_name: users.get(r.user_id)?.name ?? 'User',
          reviewer_avatar: users.get(r.user_id)?.avatar ?? null
        }));
      const avg =
        visible.length === 0
          ? 0
          : Number((visible.reduce((s, r) => s + r.rating, 0) / visible.length).toFixed(2));
      return {
        items: visible,
        summary: { averageRating: avg, totalReviews: visible.length }
      };
    });
  });

  it('returns only PUBLISHED listings from ACTIVE sellers and supports filters, sorting & pagination', async () => {
    const all = await request(app).get('/api/properties');
    expect(all.status).toBe(200);
    expect(all.body.data.items).toHaveLength(2);
    const ids = all.body.data.items.map((p: PropertyRow) => p.id);
    expect(ids).toContain(pubHyd.id);
    expect(ids).toContain(pubBlr.id);
    expect(ids).not.toContain(draftProp.id);
    expect(ids).not.toContain(inactiveSellerProp.id);

    const byCityAndAmenities = await request(app).get(
      '/api/properties?city=Hyderabad&bedrooms=3&amenities=gym,parking&maxPrice=8000000'
    );
    expect(byCityAndAmenities.status).toBe(200);
    expect(byCityAndAmenities.body.data.items).toHaveLength(1);
    expect(byCityAndAmenities.body.data.items[0].id).toBe(pubHyd.id);

    const sortedDesc = await request(app).get('/api/properties?sort=price_desc&page=1&limit=1');
    expect(sortedDesc.status).toBe(200);
    expect(sortedDesc.body.data.items[0].id).toBe(pubBlr.id);
    expect(sortedDesc.body.data.pagination.totalPages).toBe(2);

    const badRange = await request(app).get('/api/properties?minPrice=9000000&maxPrice=5000000');
    expect(badRange.status).toBe(400);
  });

  it('returns full property details for published listings and 404 for draft or inactive seller listings', async () => {
    const detail = await request(app).get(`/api/properties/${pubHyd.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.property.id).toBe(pubHyd.id);
    expect(detail.body.data.seller.name).toBe('Active Seller');
    expect(detail.body.data.images).toHaveLength(1);
    expect(detail.body.data.location.city).toBe('Hyderabad');

    expect((await request(app).get(`/api/properties/${draftProp.id}`)).status).toBe(404);
    expect((await request(app).get(`/api/properties/${inactiveSellerProp.id}`)).status).toBe(404);
    expect(analyticsTracker.getSnapshot().totalPropertyViews).toBe(1);
  });

  it('returns featured properties with explicit schema limitation notice', async () => {
    const res = await request(app).get('/api/properties/featured?limit=5');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.schemaNotice).toMatch(/is_featured/i);
  });

  it('supports buyer favorites CRUD, duplicate 409, and buyer dashboard count', async () => {
    expect(
      (
        await request(app)
          .post('/api/favorites')
          .set('Authorization', `Bearer ${sellerToken}`)
          .send({ propertyId: pubHyd.id })
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .post('/api/favorites')
          .set('Authorization', `Bearer ${buyerAToken}`)
          .send({ propertyId: draftProp.id })
      ).status
    ).toBe(404);

    const added = await request(app)
      .post('/api/favorites')
      .set('Authorization', `Bearer ${buyerAToken}`)
      .send({ propertyId: pubHyd.id });
    expect(added.status).toBe(201);

    const dup = await request(app)
      .post('/api/favorites')
      .set('Authorization', `Bearer ${buyerAToken}`)
      .send({ propertyId: pubHyd.id });
    expect(dup.status).toBe(409);

    const list = await request(app)
      .get('/api/buyer/favorites')
      .set('Authorization', `Bearer ${buyerAToken}`);
    expect(list.status).toBe(200);
    expect(list.body.data.items).toHaveLength(1);

    const dash = await request(app)
      .get('/api/buyer/dashboard')
      .set('Authorization', `Bearer ${buyerAToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.totalFavorites).toBe(1);

    const removed = await request(app)
      .delete(`/api/favorites/${pubHyd.id}`)
      .set('Authorization', `Bearer ${buyerAToken}`);
    expect(removed.status).toBe(200);

    const missing = await request(app)
      .delete(`/api/favorites/${pubHyd.id}`)
      .set('Authorization', `Bearer ${buyerAToken}`);
    expect(missing.status).toBe(404);
  });

  it('handles reviews CRUD, duplicate 409, rating bounds, ownership, and HIDDEN/FLAGGED exclusion', async () => {
    const invalidRating = await request(app)
      .post(`/api/properties/${pubHyd.id}/reviews`)
      .set('Authorization', `Bearer ${buyerAToken}`)
      .send({ rating: 6, comment: 'Too high' });
    expect(invalidRating.status).toBe(400);

    const revA = await request(app)
      .post(`/api/properties/${pubHyd.id}/reviews`)
      .set('Authorization', `Bearer ${buyerAToken}`)
      .send({ rating: 5, comment: 'Great connectivity!' });
    expect(revA.status).toBe(201);
    const revAId = revA.body.data.review.id as string;

    const dup = await request(app)
      .post(`/api/properties/${pubHyd.id}/reviews`)
      .set('Authorization', `Bearer ${buyerAToken}`)
      .send({ rating: 4, comment: 'Duplicate' });
    expect(dup.status).toBe(409);

    const revB = await request(app)
      .post(`/api/properties/${pubHyd.id}/reviews`)
      .set('Authorization', `Bearer ${buyerBToken}`)
      .send({ rating: 3, comment: 'Decent place' });
    const revBId = revB.body.data.review.id as string;

    // Cross-buyer edit/delete blocked
    expect(
      (
        await request(app)
          .patch(`/api/reviews/${revAId}`)
          .set('Authorization', `Bearer ${buyerBToken}`)
          .send({ rating: 1 })
      ).status
    ).toBe(403);

    // Edit own review
    const edited = await request(app)
      .patch(`/api/reviews/${revAId}`)
      .set('Authorization', `Bearer ${buyerAToken}`)
      .send({ rating: 4, comment: 'Updated review' });
    expect(edited.status).toBe(200);
    expect(edited.body.data.review.rating).toBe(4);

    // Mark buyerB's review HIDDEN; average should reflect only buyerA (4.0)
    reviews.get(revBId)!.status = 'HIDDEN';
    const visibleOnly = await request(app).get(`/api/properties/${pubHyd.id}/reviews`);
    expect(visibleOnly.status).toBe(200);
    expect(visibleOnly.body.data.items).toHaveLength(1);
    expect(visibleOnly.body.data.averageRating).toBe(4);

    // Flag buyerA's review; visible list becomes empty
    await request(app)
      .post(`/api/reviews/${revAId}/flag`)
      .set('Authorization', `Bearer ${buyerBToken}`);
    const afterFlag = await request(app).get(`/api/properties/${pubHyd.id}/reviews`);
    expect(afterFlag.body.data.items).toHaveLength(0);
    expect(afterFlag.body.data.averageRating).toBe(0);

    // Delete own review
    const deleted = await request(app)
      .delete(`/api/reviews/${revAId}`)
      .set('Authorization', `Bearer ${buyerAToken}`);
    expect(deleted.status).toBe(200);
  });
});
