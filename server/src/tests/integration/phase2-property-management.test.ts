import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import type { Express } from 'express';
import request from 'supertest';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { UPLOAD_CONFIG, type ListingStatus } from '../../config/constants';
import { loadEnv, resetEnvCache } from '../../config/env';
import { listingsRepository, type ListingWithProperty } from '../../data-access/listingsRepository';
import { mediaRepository } from '../../data-access/mediaRepository';
import { propertyRepository } from '../../data-access/propertyRepository';
import { userRepository } from '../../data-access/userRepository';
import { createApp } from '../../gateway/app';
import type { PublicUser } from '../../types/auth.types';
import type { ListingRow, MediaRow, PropertyRow } from '../../types/domain.types';
import { signAccessToken } from '../../utils/jwt';

const PNG_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);
const FAKE_MP4_BYTES = Buffer.from('00000018667479706d703432000000006d70343269736f6d', 'hex');

describe('Phase 2: Property, Media & Listing Management API (mocked repositories)', () => {
  let app: Express;

  const users = new Map<string, PublicUser>();
  const properties = new Map<string, PropertyRow>();
  const listings = new Map<string, ListingRow>();
  const mediaItems = new Map<string, MediaRow>();
  const createdFiles = new Set<string>();

  let sellerA: PublicUser;
  let sellerB: PublicUser;
  let buyer: PublicUser;
  let sellerAToken: string;
  let sellerBToken: string;
  let buyerToken: string;

  function buildListingWithProperty(l: ListingRow): ListingWithProperty {
    const prop = properties.get(l.property_id)!;
    const owner = users.get(prop.seller_id)!;
    const propMedia = [...mediaItems.values()].filter((m) => m.property_id === prop.id);
    return {
      ...l,
      seller_id: prop.seller_id,
      seller_status: owner.status,
      property_title: prop.title,
      property_city: prop.city,
      property_price: Number(prop.price),
      property_type: prop.type,
      image_count: propMedia.filter((m) => m.type === 'IMAGE').length,
      video_count: propMedia.filter((m) => m.type === 'VIDEO').length
    };
  }

  function trackFile(url: string) {
    if (url.startsWith('/uploads/properties/')) {
      createdFiles.add(path.join(UPLOAD_CONFIG.PROPERTY_DIR, path.basename(url)));
    }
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

    sellerA = {
      id: crypto.randomUUID(),
      name: 'Seller One',
      email: 'seller1@haven.test',
      role: 'SELLER',
      phone: '+91 9000000001',
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };
    sellerB = {
      id: crypto.randomUUID(),
      name: 'Seller Two',
      email: 'seller2@haven.test',
      role: 'SELLER',
      phone: '+91 9000000002',
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };
    buyer = {
      id: crypto.randomUUID(),
      name: 'Buyer One',
      email: 'buyer1@haven.test',
      role: 'BUYER',
      phone: null,
      avatar: null,
      status: 'ACTIVE',
      created_at: new Date()
    };

    users.set(sellerA.id, sellerA);
    users.set(sellerB.id, sellerB);
    users.set(buyer.id, buyer);

    sellerAToken = signAccessToken(sellerA.id, 'SELLER');
    sellerBToken = signAccessToken(sellerB.id, 'SELLER');
    buyerToken = signAccessToken(buyer.id, 'BUYER');

    vi.spyOn(userRepository, 'findById').mockImplementation(async (id) => users.get(id) ?? null);

    vi.spyOn(propertyRepository, 'createWithDraftListing').mockImplementation(async (data) => {
      const property: PropertyRow = {
        id: crypto.randomUUID(),
        seller_id: data.sellerId,
        title: data.title,
        description: data.description,
        type: data.type,
        price: String(data.price),
        bedrooms: data.bedrooms,
        bathrooms: data.bathrooms,
        area_sqft: data.areaSqft,
        address: data.address,
        city: data.city,
        state: data.state,
        lat: data.lat,
        lng: data.lng,
        amenities: data.amenities,
        status: data.status ?? 'AVAILABLE',
        created_at: new Date()
      };
      properties.set(property.id, property);

      const listing: ListingRow = {
        id: crypto.randomUUID(),
        property_id: property.id,
        status: 'DRAFT',
        published_at: null
      };
      listings.set(listing.id, listing);

      return { property, listing };
    });

    vi.spyOn(propertyRepository, 'findById').mockImplementation(
      async (id) => properties.get(id) ?? null
    );

    vi.spyOn(propertyRepository, 'findByIdWithListing').mockImplementation(async (id) => {
      const property = properties.get(id);
      if (!property) return null;
      const listing = [...listings.values()].find((l) => l.property_id === id) ?? null;
      return { property, listing };
    });

    vi.spyOn(propertyRepository, 'findBySeller').mockImplementation(async (sellerId, opts) => {
      const matching = [...properties.values()]
        .filter((p) => p.seller_id === sellerId)
        .map((p) => {
          const listing = [...listings.values()].find((l) => l.property_id === p.id)!;
          const propMedia = [...mediaItems.values()]
            .filter((m) => m.property_id === p.id)
            .sort((a, b) => a.order - b.order);
          const firstImage = propMedia.find((m) => m.type === 'IMAGE') ?? null;
          return {
            ...p,
            listing_id: listing.id,
            listing_status: listing.status,
            published_at: listing.published_at,
            primary_image_url: firstImage?.url ?? null,
            media_count: propMedia.length
          };
        })
        .filter((item) => !opts.listingStatus || item.listing_status === opts.listingStatus);

      return { items: matching, total: matching.length };
    });

    vi.spyOn(propertyRepository, 'update').mockImplementation(async (id, data) => {
      const existing = properties.get(id);
      if (!existing) return null;
      if (data.title !== undefined) existing.title = data.title;
      if (data.price !== undefined) existing.price = String(data.price);
      if (data.city !== undefined) existing.city = data.city;
      if (data.bedrooms !== undefined) existing.bedrooms = data.bedrooms;
      if (data.areaSqft !== undefined) existing.area_sqft = data.areaSqft;
      if (data.amenities !== undefined) existing.amenities = data.amenities;
      return existing;
    });

    vi.spyOn(propertyRepository, 'deleteById').mockImplementation(async (id) => {
      const removedMedia = [...mediaItems.values()].filter((m) => m.property_id === id);
      for (const m of removedMedia) mediaItems.delete(m.id);
      for (const [lid, l] of listings.entries()) {
        if (l.property_id === id) listings.delete(lid);
      }
      properties.delete(id);
      return removedMedia;
    });

    vi.spyOn(propertyRepository, 'getSellerDashboardStats').mockImplementation(async (sellerId) => {
      const ownProps = [...properties.values()].filter((p) => p.seller_id === sellerId);
      const publishedCount = ownProps.filter(
        (p) => [...listings.values()].find((l) => l.property_id === p.id)?.status === 'PUBLISHED'
      ).length;
      return {
        totalProperties: ownProps.length,
        publishedListings: publishedCount,
        totalInquiries: 2,
        totalFavorites: 5,
        recentInquiries: [],
        propertyPerformance: ownProps.map((p) => {
          const listing = [...listings.values()].find((l) => l.property_id === p.id)!;
          const pm = [...mediaItems.values()].filter((m) => m.property_id === p.id);
          return {
            id: p.id,
            title: p.title,
            city: p.city,
            price: Number(p.price),
            listing_id: listing.id,
            listing_status: listing.status,
            published_at: listing.published_at,
            inquiry_count: 1,
            favorite_count: 2,
            image_count: pm.filter((m) => m.type === 'IMAGE').length,
            video_count: pm.filter((m) => m.type === 'VIDEO').length
          };
        })
      };
    });

    vi.spyOn(listingsRepository, 'findByIdWithProperty').mockImplementation(async (id) => {
      const listing = listings.get(id);
      return listing ? buildListingWithProperty(listing) : null;
    });

    vi.spyOn(listingsRepository, 'findBySeller').mockImplementation(async (sellerId, opts) => {
      const items = [...listings.values()]
        .map(buildListingWithProperty)
        .filter((l) => l.seller_id === sellerId)
        .filter((l) => !opts.status || l.status === opts.status);
      return { items, total: items.length };
    });

    vi.spyOn(listingsRepository, 'updateStatus').mockImplementation(
      async (id, status: ListingStatus, setPublishedAtNow) => {
        const listing = listings.get(id);
        if (!listing) return null;
        listing.status = status;
        if (setPublishedAtNow) listing.published_at = new Date();
        return listing;
      }
    );

    vi.spyOn(mediaRepository, 'findByPropertyId').mockImplementation(async (propertyId) =>
      [...mediaItems.values()]
        .filter((m) => m.property_id === propertyId)
        .sort((a, b) => a.order - b.order)
    );

    vi.spyOn(mediaRepository, 'findByIdWithOwner').mockImplementation(async (id) => {
      const m = mediaItems.get(id);
      if (!m) return null;
      const p = properties.get(m.property_id);
      if (!p) return null;
      return { ...m, seller_id: p.seller_id };
    });

    vi.spyOn(mediaRepository, 'getNextOrder').mockImplementation(async (propertyId) => {
      const existing = [...mediaItems.values()].filter((m) => m.property_id === propertyId);
      if (existing.length === 0) return 0;
      return Math.max(...existing.map((m) => m.order)) + 1;
    });

    vi.spyOn(mediaRepository, 'countImagesByPropertyId').mockImplementation(
      async (propertyId) =>
        [...mediaItems.values()].filter((m) => m.property_id === propertyId && m.type === 'IMAGE')
          .length
    );

    vi.spyOn(mediaRepository, 'createMany').mockImplementation(async (items) => {
      const created: MediaRow[] = [];
      for (const item of items) {
        const row: MediaRow = {
          id: crypto.randomUUID(),
          property_id: item.propertyId,
          url: item.url,
          type: item.type,
          order: item.order
        };
        mediaItems.set(row.id, row);
        created.push(row);
      }
      return created;
    });

    vi.spyOn(mediaRepository, 'reorder').mockImplementation(async (propertyId, updates) => {
      for (const u of updates) {
        const row = mediaItems.get(u.id);
        if (row && row.property_id === propertyId) {
          row.order = u.order;
        }
      }
      return [...mediaItems.values()]
        .filter((m) => m.property_id === propertyId)
        .sort((a, b) => a.order - b.order);
    });

    vi.spyOn(mediaRepository, 'deleteById').mockImplementation(async (id) => {
      return mediaItems.delete(id);
    });
  });

  afterEach(async () => {
    for (const filePath of createdFiles) {
      await fs.unlink(filePath).catch(() => undefined);
    }
    createdFiles.clear();
  });

  it('creates a property with an automatic DRAFT listing and restricts buyers', async () => {
    const buyerAttempt = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        title: 'Unauthorized Flat',
        type: 'APARTMENT',
        price: 5000000
      });
    expect(buyerAttempt.status).toBe(403);

    const create = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${sellerAToken}`)
      .send({
        title: '3 BHK Sky Apartment in Gachibowli',
        description: 'Spacious modern flat near IT hub',
        type: 'APARTMENT',
        price: 8500000,
        bedrooms: 3,
        bathrooms: 3,
        area_sqft: 1850,
        address: 'Financial District Road',
        city: 'Hyderabad',
        state: 'Telangana',
        lat: 17.4401,
        lng: 78.3489,
        amenities: ['Gym', 'Parking', 'Security']
      });

    expect(create.status).toBe(201);
    expect(create.body.success).toBe(true);
    expect(create.body.data.property.title).toBe('3 BHK Sky Apartment in Gachibowli');
    expect(create.body.data.listing.status).toBe('DRAFT');
    expect(create.body.data.listing.property_id).toBe(create.body.data.property.id);
  });

  it('enforces seller ownership on view, update, delete, media, and listings', async () => {
    const create = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${sellerAToken}`)
      .send({
        title: 'Seller A Villa',
        type: 'VILLA',
        price: 25000000,
        city: 'Bengaluru'
      });
    const propertyId = create.body.data.property.id as string;
    const listingId = create.body.data.listing.id as string;

    expect(
      (
        await request(app)
          .get(`/api/seller/properties/${propertyId}`)
          .set('Authorization', `Bearer ${sellerBToken}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .patch(`/api/properties/${propertyId}`)
          .set('Authorization', `Bearer ${sellerBToken}`)
          .send({ price: 1000 })
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .delete(`/api/properties/${propertyId}`)
          .set('Authorization', `Bearer ${sellerBToken}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .patch(`/api/listings/${listingId}/publish`)
          .set('Authorization', `Bearer ${sellerBToken}`)
      ).status
    ).toBe(403);

    const badUpload = await request(app)
      .post(`/api/properties/${propertyId}/media`)
      .set('Authorization', `Bearer ${sellerBToken}`)
      .attach('files', PNG_BYTES, { filename: 'steal.png', contentType: 'image/png' });
    expect(badUpload.status).toBe(403);
  });

  it('handles multi-image + video uploads, invalid files, reorder, publish rules, unpublish, and deletion', async () => {
    const create = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${sellerAToken}`)
      .send({
        title: 'Luxury Penthouse in Bandra',
        type: 'PENTHOUSE',
        price: 45000000,
        bedrooms: 4,
        bathrooms: 4,
        area_sqft: 3200,
        city: 'Mumbai',
        state: 'Maharashtra'
      });
    const propertyId = create.body.data.property.id as string;
    const listingId = create.body.data.listing.id as string;

    // 1. Publishing without any media must fail (400)
    const pubEmpty = await request(app)
      .patch(`/api/listings/${listingId}/publish`)
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(pubEmpty.status).toBe(400);

    // 2. Public cannot view media of a DRAFT listing
    expect((await request(app).get(`/api/properties/${propertyId}/media`)).status).toBe(404);

    // 3. Reject invalid file type
    const invalidFile = await request(app)
      .post(`/api/properties/${propertyId}/media`)
      .set('Authorization', `Bearer ${sellerAToken}`)
      .attach('files', Buffer.from('binary'), {
        filename: 'payload.exe',
        contentType: 'application/octet-stream'
      });
    expect(invalidFile.status).toBe(400);

    // 4. Upload video only — publishing must STILL fail (requires >= 1 IMAGE)
    const videoUpload = await request(app)
      .post(`/api/properties/${propertyId}/media`)
      .set('Authorization', `Bearer ${sellerAToken}`)
      .attach('files', FAKE_MP4_BYTES, { filename: 'tour.mp4', contentType: 'video/mp4' });
    expect(videoUpload.status).toBe(201);
    expect(videoUpload.body.data.media[0].type).toBe('VIDEO');
    trackFile(videoUpload.body.data.media[0].url);

    const pubVideoOnly = await request(app)
      .patch(`/api/listings/${listingId}/publish`)
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(pubVideoOnly.status).toBe(400);

    // 5. Upload 2 images in one request
    const imgUpload = await request(app)
      .post(`/api/properties/${propertyId}/media`)
      .set('Authorization', `Bearer ${sellerAToken}`)
      .attach('files', PNG_BYTES, { filename: 'front.png', contentType: 'image/png' })
      .attach('files', PNG_BYTES, { filename: 'living.png', contentType: 'image/png' });
    expect(imgUpload.status).toBe(201);
    expect(imgUpload.body.data.media).toHaveLength(2);
    const img1 = imgUpload.body.data.media[0] as MediaRow;
    const img2 = imgUpload.body.data.media[1] as MediaRow;
    trackFile(img1.url);
    trackFile(img2.url);

    // 6. Reorder media (reject foreign ID, accept valid reorder)
    const badReorder = await request(app)
      .patch(`/api/properties/${propertyId}/media/reorder`)
      .set('Authorization', `Bearer ${sellerAToken}`)
      .send({ items: [{ id: crypto.randomUUID(), order: 0 }] });
    expect(badReorder.status).toBe(400);

    const reorder = await request(app)
      .patch(`/api/properties/${propertyId}/media/reorder`)
      .set('Authorization', `Bearer ${sellerAToken}`)
      .send({
        items: [
          { id: img2.id, order: 0 },
          { id: img1.id, order: 1 },
          { id: videoUpload.body.data.media[0].id, order: 2 }
        ]
      });
    expect(reorder.status).toBe(200);
    expect(reorder.body.data.media[0].id).toBe(img2.id);

    // 7. Publish succeeds now that >= 1 IMAGE exists
    const pubOk = await request(app)
      .patch(`/api/listings/${listingId}/publish`)
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(pubOk.status).toBe(200);
    expect(pubOk.body.data.listing.status).toBe('PUBLISHED');
    expect(pubOk.body.data.listing.published_at).toBeTruthy();

    // 8. Public can now fetch media for PUBLISHED listing owned by ACTIVE seller
    const publicMedia = await request(app).get(`/api/properties/${propertyId}/media`);
    expect(publicMedia.status).toBe(200);
    expect(publicMedia.body.data.media).toHaveLength(3);

    // 9. Dashboard stats reflect real state
    const dash = await request(app)
      .get('/api/seller/dashboard')
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.totalProperties).toBe(1);
    expect(dash.body.data.publishedListings).toBe(1);
    expect(dash.body.data.propertyPerformance[0].image_count).toBe(2);
    expect(dash.body.data.propertyPerformance[0].video_count).toBe(1);

    // 10. Listing filter by status
    const filtered = await request(app)
      .get('/api/listings?status=PUBLISHED')
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.items).toHaveLength(1);

    // 11. Unpublish listing
    const unpub = await request(app)
      .patch(`/api/listings/${listingId}/unpublish`)
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(unpub.status).toBe(200);
    expect(unpub.body.data.listing.status).toBe('UNPUBLISHED');

    // 12. Delete one media item and verify disk file removed
    const delMedia = await request(app)
      .delete(`/api/media/${img1.id}`)
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(delMedia.status).toBe(200);

    const img1Path = path.join(UPLOAD_CONFIG.PROPERTY_DIR, path.basename(img1.url));
    await expect(fs.access(img1Path)).rejects.toThrow();

    // 13. Update and delete property (cascades & cleans remaining disk files)
    const updated = await request(app)
      .patch(`/api/properties/${propertyId}`)
      .set('Authorization', `Bearer ${sellerAToken}`)
      .send({ price: 47000000, title: 'Luxury Penthouse Updated' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.property.title).toBe('Luxury Penthouse Updated');

    const delProp = await request(app)
      .delete(`/api/properties/${propertyId}`)
      .set('Authorization', `Bearer ${sellerAToken}`);
    expect(delProp.status).toBe(200);

    const img2Path = path.join(UPLOAD_CONFIG.PROPERTY_DIR, path.basename(img2.url));
    await expect(fs.access(img2Path)).rejects.toThrow();
  });

  it('rejects oversized IMAGE files (>5 MB) with 413', async () => {
    const create = await request(app)
      .post('/api/properties')
      .set('Authorization', `Bearer ${sellerAToken}`)
      .send({
        title: 'Big Photo Test Property',
        type: 'APARTMENT',
        price: 6000000
      });
    const propertyId = create.body.data.property.id as string;
    const bigPng = Buffer.alloc(UPLOAD_CONFIG.MAX_IMAGE_BYTES + 1024, 0x41);

    const res = await request(app)
      .post(`/api/properties/${propertyId}/media`)
      .set('Authorization', `Bearer ${sellerAToken}`)
      .attach('files', bigPng, { filename: 'huge.png', contentType: 'image/png' });
    expect(res.status).toBe(413);
  });
});
