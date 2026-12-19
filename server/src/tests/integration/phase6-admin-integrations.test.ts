import crypto from 'crypto';
import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadEnv, resetEnvCache } from '../../config/env';
import { analyticsRepository } from '../../data-access/analyticsRepository';
import { listingsRepository } from '../../data-access/listingsRepository';
import { notificationsRepository } from '../../data-access/notificationsRepository';
import { propertyRepository } from '../../data-access/propertyRepository';
import { refreshTokenStore } from '../../data-access/refreshTokenStore';
import { reviewsRepository } from '../../data-access/reviewsRepository';
import { userRepository } from '../../data-access/userRepository';
import { createApp } from '../../gateway/app';
import { analyticsTracker } from '../../integrations/analytics/inMemoryAnalyticsTracker';
import { notificationSender } from '../../integrations/email-sms/mockNotificationSender';
import { geocoderAdapter } from '../../integrations/map-location/mockGeocoder';
import { paymentGatewayAdapter } from '../../integrations/payment/mockPaymentGateway';
import { storageAdapter } from '../../integrations/storage/localStorageAdapter';
import type { PublicUser } from '../../types/auth.types';
import type { ListingRow, PropertyRow, ReviewRow } from '../../types/domain.types';
import { signAccessToken } from '../../utils/jwt';

describe('Phase 6: Admin APIs, Moderation, Analytics & Integrations (mocked repositories)', () => {
  let app: Express;

  const users = new Map<string, PublicUser>();
  const properties = new Map<string, PropertyRow>();
  const listings = new Map<string, ListingRow>();
  const reviews = new Map<string, ReviewRow>();

  let admin: PublicUser;
  let seller: PublicUser;
  let buyer: PublicUser;
  let adminToken: string;
  let sellerToken: string;
  let buyerToken: string;
  let prop: PropertyRow;
  let listing: ListingRow;
  let review: ReviewRow;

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

  beforeEach(async () => {
    users.clear();
    properties.clear();
    listings.clear();
    reviews.clear();
    analyticsTracker.reset();
    await refreshTokenStore.clear();

    admin = {
      id: crypto.randomUUID(),
      name: 'Haven Admin',
      email: 'admin@haven.test',
      role: 'ADMIN',
      phone: null,
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };
    seller = {
      id: crypto.randomUUID(),
      name: 'Ravi Seller',
      email: 'ravi@haven.test',
      role: 'SELLER',
      phone: '+91 9000012345',
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };
    buyer = {
      id: crypto.randomUUID(),
      name: 'Priya Buyer',
      email: 'priya@haven.test',
      role: 'BUYER',
      phone: null,
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };

    for (const u of [admin, seller, buyer]) users.set(u.id, u);
    adminToken = signAccessToken(admin.id, 'ADMIN');
    sellerToken = signAccessToken(seller.id, 'SELLER');
    buyerToken = signAccessToken(buyer.id, 'BUYER');

    prop = {
      id: crypto.randomUUID(),
      seller_id: seller.id,
      title: 'Skyline Residency 3 BHK',
      description: 'Modern flat',
      type: 'APARTMENT',
      price: '8500000',
      bedrooms: 3,
      bathrooms: 3,
      area_sqft: 1800,
      address: 'Gachibowli',
      city: 'Hyderabad',
      state: 'Telangana',
      lat: 17.44,
      lng: 78.35,
      amenities: ['Gym'],
      status: 'AVAILABLE',
      created_at: new Date()
    };
    properties.set(prop.id, prop);

    listing = {
      id: crypto.randomUUID(),
      property_id: prop.id,
      status: 'FLAGGED',
      published_at: null
    };
    listings.set(listing.id, listing);

    review = {
      id: crypto.randomUUID(),
      property_id: prop.id,
      user_id: buyer.id,
      rating: 2,
      comment: 'Spammy review link',
      status: 'FLAGGED'
    };
    reviews.set(review.id, review);

    vi.spyOn(userRepository, 'findById').mockImplementation(async (id) => users.get(id) ?? null);
    vi.spyOn(userRepository, 'findAllAdmin').mockImplementation(async (opts) => {
      const items = [...users.values()]
        .filter(
          (u) =>
            !opts.search ||
            u.name.toLowerCase().includes(opts.search.toLowerCase()) ||
            u.email.toLowerCase().includes(opts.search.toLowerCase())
        )
        .filter((u) => !opts.role || u.role === opts.role)
        .filter((u) => !opts.status || u.status === opts.status);
      return { items, total: items.length };
    });
    vi.spyOn(userRepository, 'updateStatus').mockImplementation(async (id, status) => {
      const u = users.get(id);
      if (!u) return null;
      u.status = status;
      return u;
    });
    vi.spyOn(userRepository, 'updateRole').mockImplementation(async (id, role) => {
      const u = users.get(id);
      if (!u) return null;
      u.role = role;
      return u;
    });
    vi.spyOn(userRepository, 'deleteById').mockImplementation(async (id) => users.delete(id));

    vi.spyOn(propertyRepository, 'findById').mockImplementation(
      async (id) => properties.get(id) ?? null
    );
    vi.spyOn(propertyRepository, 'deleteById').mockImplementation(async (id) => {
      properties.delete(id);
      return [];
    });

    vi.spyOn(listingsRepository, 'findAllAdmin').mockImplementation(async (opts) => {
      const items = [...listings.values()]
        .filter((l) => !opts.status || l.status === opts.status)
        .map((l) => {
          const p = properties.get(l.property_id)!;
          const owner = users.get(p.seller_id)!;
          return {
            ...l,
            seller_id: p.seller_id,
            seller_status: owner.status,
            seller_name: owner.name,
            seller_email: owner.email,
            property_title: p.title,
            property_city: p.city,
            property_address: p.address,
            property_price: Number(p.price),
            property_type: p.type,
            image_count: 1,
            video_count: 0
          };
        })
        .filter(
          (i) =>
            !opts.search ||
            i.property_title.toLowerCase().includes(opts.search.toLowerCase()) ||
            i.seller_name.toLowerCase().includes(opts.search.toLowerCase())
        );
      return { items, total: items.length };
    });

    vi.spyOn(listingsRepository, 'findByIdWithProperty').mockImplementation(async (id) => {
      const l = listings.get(id);
      if (!l) return null;
      const p = properties.get(l.property_id)!;
      const owner = users.get(p.seller_id)!;
      return {
        ...l,
        seller_id: p.seller_id,
        seller_status: owner.status,
        property_title: p.title,
        property_city: p.city,
        property_price: Number(p.price),
        property_type: p.type,
        image_count: 1,
        video_count: 0
      };
    });

    vi.spyOn(listingsRepository, 'updateStatus').mockImplementation(
      async (id, status, setPublishedAtNow) => {
        const l = listings.get(id);
        if (!l) return null;
        l.status = status;
        if (setPublishedAtNow) l.published_at = new Date();
        return l;
      }
    );

    vi.spyOn(reviewsRepository, 'findById').mockImplementation(async (id) => reviews.get(id) ?? null);
    vi.spyOn(reviewsRepository, 'findAllAdmin').mockImplementation(async (opts) => {
      const items = [...reviews.values()]
        .filter((r) => !opts.status || r.status === opts.status)
        .map((r) => {
          const p = properties.get(r.property_id)!;
          const u = users.get(r.user_id)!;
          return {
            ...r,
            property_title: p.title,
            property_city: p.city,
            reviewer_name: u.name,
            reviewer_email: u.email
          };
        })
        .filter(
          (i) =>
            !opts.search ||
            (i.comment ?? '').toLowerCase().includes(opts.search.toLowerCase())
        );
      return { items, total: items.length };
    });
    vi.spyOn(reviewsRepository, 'updateStatus').mockImplementation(async (id, status) => {
      const r = reviews.get(id);
      if (!r) return null;
      r.status = status;
      return r;
    });
    vi.spyOn(reviewsRepository, 'deleteById').mockImplementation(async (id) => reviews.delete(id));

    vi.spyOn(notificationsRepository, 'create').mockImplementation(async (input) => ({
      id: crypto.randomUUID(),
      user_id: input.userId,
      type: input.type,
      message: input.message,
      channel: input.channel,
      is_read: false,
      created_at: new Date()
    }));
    vi.spyOn(notificationSender, 'send').mockResolvedValue(undefined);

    vi.spyOn(analyticsRepository, 'getAdminOverviewMetrics').mockResolvedValue({
      totalUsers: 3,
      totalBuyers: 1,
      totalSellers: 1,
      totalAdmins: 1,
      activeUsers: 3,
      inactiveUsers: 0,
      totalProperties: 1,
      totalInquiries: 4,
      listingsByStatus: { DRAFT: 0, PUBLISHED: 0, UNPUBLISHED: 0, FLAGGED: 1 },
      flaggedReviews: 1
    });

    vi.spyOn(analyticsRepository, 'getAdminReportsMetrics').mockResolvedValue({
      listingsByCity: [{ city: 'Hyderabad', count: 1 }],
      publishedVsUnpublished: { published: 0, unpublished: 0, draft: 0, flagged: 1 },
      inquiriesOverTime: [{ date: '2026-12-19', count: 4 }],
      topPropertiesByFavorites: [
        { property_id: prop.id, title: prop.title, city: prop.city, price: 8500000, favorite_count: 5 }
      ],
      topPropertiesByInquiries: [
        { property_id: prop.id, title: prop.title, city: prop.city, price: 8500000, inquiry_count: 4 }
      ]
    });
  });

  it('strictly restricts admin endpoints to ADMIN role', async () => {
    expect((await request(app).get('/api/admin/dashboard')).status).toBe(401);
    expect(
      (await request(app).get('/api/admin/dashboard').set('Authorization', `Bearer ${buyerToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/admin/users').set('Authorization', `Bearer ${sellerToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).get('/api/admin/analytics/reports').set('Authorization', `Bearer ${buyerToken}`)).status
    ).toBe(403);
  });

  it('supports user search, filtering, activation/deactivation, role change, deletion & self-protection', async () => {
    const search = await request(app)
      .get('/api/admin/users?search=ravi&role=SELLER&status=ACTIVE')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(search.status).toBe(200);
    expect(search.body.data.items).toHaveLength(1);
    expect(search.body.data.items[0].email).toBe('ravi@haven.test');

    // Admin cannot deactivate or delete self
    expect(
      (
        await request(app)
          .patch(`/api/admin/users/${admin.id}/status`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ status: 'INACTIVE' })
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .delete(`/api/admin/users/${admin.id}`)
          .set('Authorization', `Bearer ${adminToken}`)
      ).status
    ).toBe(400);

    // Deactivate & reactivate buyer
    const deact = await request(app)
      .patch(`/api/admin/users/${buyer.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INACTIVE' });
    expect(deact.status).toBe(200);
    expect(deact.body.data.user.status).toBe('INACTIVE');

    const react = await request(app)
      .patch(`/api/admin/users/${buyer.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' });
    expect(react.status).toBe(200);
    expect(react.body.data.user.status).toBe('ACTIVE');

    // Change role
    const roleRes = await request(app)
      .patch(`/api/admin/users/${buyer.id}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'SELLER' });
    expect(roleRes.status).toBe(200);
    expect(roleRes.body.data.user.role).toBe('SELLER');

    // Delete user
    const delRes = await request(app)
      .delete(`/api/admin/users/${buyer.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(users.has(buyer.id)).toBe(false);
  });

  it('handles listing moderation, force unpublish, review moderation, and content removal', async () => {
    const flaggedListings = await request(app)
      .get('/api/admin/moderation/listings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(flaggedListings.status).toBe(200);
    expect(flaggedListings.body.data.items).toHaveLength(1);

    const approve = await request(app)
      .patch(`/api/admin/moderation/listings/${listing.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(approve.status).toBe(200);
    expect(approve.body.data.listing.status).toBe('PUBLISHED');

    const unpub = await request(app)
      .patch(`/api/admin/listings/${listing.id}/unpublish`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(unpub.status).toBe(200);
    expect(unpub.body.data.listing.status).toBe('UNPUBLISHED');

    // Review moderation
    const flaggedReviews = await request(app)
      .get('/api/admin/moderation/reviews')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(flaggedReviews.status).toBe(200);
    expect(flaggedReviews.body.data.items).toHaveLength(1);

    const hideReview = await request(app)
      .patch(`/api/admin/reviews/${review.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'HIDDEN' });
    expect(hideReview.status).toBe(200);
    expect(hideReview.body.data.review.status).toBe('HIDDEN');

    const searchReviews = await request(app)
      .get('/api/admin/reviews?search=spammy&status=HIDDEN')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(searchReviews.status).toBe(200);
    expect(searchReviews.body.data.items).toHaveLength(1);

    const delReview = await request(app)
      .delete(`/api/admin/reviews/${review.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delReview.status).toBe(200);

    const delProp = await request(app)
      .delete(`/api/admin/properties/${prop.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delProp.status).toBe(200);
  });

  it('returns overview and reports combining PostgreSQL aggregates and in-memory analytics adapter', async () => {
    analyticsTracker.recordSearch('3 bhk hyderabad');
    analyticsTracker.recordSearch('3 bhk hyderabad');
    analyticsTracker.recordPropertyView(prop.id);
    analyticsTracker.recordFavoriteAdded(prop.id);
    analyticsTracker.recordInquiryCreated(prop.id);

    const overview = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overview.status).toBe(200);
    expect(overview.body.data.users.total).toBe(3);
    expect(overview.body.data.platformActivity.totalSearches).toBe(2);
    expect(overview.body.data.analyticsNotice).toMatch(/reset/i);

    const reports = await request(app)
      .get('/api/admin/analytics/reports?days=30')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reports.status).toBe(200);
    expect(reports.body.data.listingsByCity[0].city).toBe('Hyderabad');
    expect(reports.body.data.popularSearchTerms[0]).toEqual({
      term: '3 bhk hyderabad',
      count: 2
    });
    expect(reports.body.data.topPropertiesByFavorites[0].favorite_count).toBe(5);
    expect(reports.body.data.topPropertiesByInquiries[0].inquiry_count).toBe(4);
    expect(reports.body.data.platformActivity.isPersistent).toBe(false);
  });

  it('serves mock geocoding, mock payment checkout, and verifies adapter interfaces', async () => {
    const geo = await request(app)
      .post('/api/integrations/geocode')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ address: 'Financial District Road', city: 'Hyderabad', state: 'Telangana' });
    expect(geo.status).toBe(200);
    expect(geo.body.data.provider).toBe('mock');
    expect(typeof geo.body.data.lat).toBe('number');
    expect(typeof geo.body.data.lng).toBe('number');

    const buyerGeoDenied = await request(app)
      .post('/api/integrations/geocode')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ address: 'Banjara Hills', city: 'Hyderabad' });
    expect(buyerGeoDenied.status).toBe(403);

    const payment = await request(app)
      .post('/api/integrations/payments/featured-listing')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ propertyId: prop.id, plan: 'PREMIUM_30D' });
    expect(payment.status).toBe(200);
    expect(payment.body.data.provider).toBe('mock');
    expect(payment.body.data.status).toBe('SUCCEEDED');
    expect(payment.body.data.amount).toBe(1499);
    expect(payment.body.data.isMock).toBe(true);
    expect(payment.body.data.schemaNotice).toMatch(/featured_payments/i);

    // Direct adapter smoke checks
    const geoDirect = await geocoderAdapter.geocode({ address: 'Indiranagar', city: 'Bengaluru' });
    expect(geoDirect.provider).toBe('mock');
    const payDirect = await paymentGatewayAdapter.createFeaturedListingPayment({
      propertyId: prop.id,
      sellerId: seller.id,
      plan: 'STANDARD_7D'
    });
    expect(payDirect.amount).toBe(499);
    expect(storageAdapter.buildPublicUrl('properties', 'photo.png')).toBe(
      '/uploads/properties/photo.png'
    );
  });
});
