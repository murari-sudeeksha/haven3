/**
 * Idempotent development seed script for Haven PostgreSQL database.
 *
 * IMPORTANT:
 * - ZERO DDL: Does NOT create, alter, or drop any tables.
 * - Confirm all 9 existing Supabase tables exist before running `npm run seed`.
 * - Safe to re-run: checks existing records by email / title+seller before inserting.
 * - Demo credentials are for local/testing use only — never use in production.
 */
import { loadEnv } from '../config/env';
import { closePool, query, verifyDatabaseConnection } from '../data-access/db';
import { hashPassword } from '../utils/password';

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'HavenDemo@123';

interface CitySpec {
  city: string;
  state: string;
  lat: number;
  lng: number;
  areas: string[];
}

const CITIES: CitySpec[] = [
  {
    city: 'Hyderabad',
    state: 'Telangana',
    lat: 17.4401,
    lng: 78.3489,
    areas: ['Gachibowli', 'Kondapur', 'Madhapur', 'Jubilee Hills', 'Banjara Hills', 'Hitech City', 'Manikonda', 'Kokapet']
  },
  {
    city: 'Bengaluru',
    state: 'Karnataka',
    lat: 12.9716,
    lng: 77.5946,
    areas: ['Whitefield', 'Indiranagar', 'Koramangala', 'HSR Layout', 'Electronic City', 'Hebbal', 'Sarjapur Road', 'Jayanagar']
  },
  {
    city: 'Mumbai',
    state: 'Maharashtra',
    lat: 19.076,
    lng: 72.8777,
    areas: ['Bandra West', 'Powai', 'Andheri West', 'Worli', 'Thane West', 'Lower Parel', 'Malad West', 'Chembur']
  },
  {
    city: 'Delhi',
    state: 'Delhi',
    lat: 28.6139,
    lng: 77.209,
    areas: ['Saket', 'Vasant Kunj', 'Dwarka', 'Greater Kailash', 'Hauz Khas', 'Rohini', 'Lajpat Nagar', 'Mayur Vihar']
  },
  {
    city: 'Pune',
    state: 'Maharashtra',
    lat: 18.5204,
    lng: 73.8567,
    areas: ['Baner', 'Hinjewadi', 'Koregaon Park', 'Wakad', 'Kharadi', 'Viman Nagar', 'Aundh', 'Hadapsar']
  }
];

const PROPERTY_TYPES = ['APARTMENT', 'VILLA', 'HOUSE', 'PENTHOUSE', 'APARTMENT', 'APARTMENT', 'VILLA', 'PLOT'];
const AMENITY_SETS = [
  ['Gym', 'Parking', 'Security', 'Lift'],
  ['Pool', 'Gym', 'Clubhouse', 'Parking'],
  ['Parking', 'Power Backup', 'CCTV', 'Garden'],
  ['Gym', 'Balcony', 'Wifi', 'Security']
];

const SAMPLE_IMAGES = [
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80'
];

async function upsertUser(
  name: string,
  email: string,
  role: 'ADMIN' | 'SELLER' | 'BUYER',
  phone: string,
  passwordHash: string
): Promise<string> {
  const existing = await query<{ id: string }>('SELECT id FROM users WHERE email = $1 LIMIT 1', [
    email.toLowerCase()
  ]);
  if (existing.rows[0]) {
    return existing.rows[0].id;
  }
  const inserted = await query<{ id: string }>(
    `INSERT INTO users (name, email, password_hash, role, phone, status)
     VALUES ($1, $2, $3, $4, $5, 'ACTIVE')
     RETURNING id`,
    [name, email.toLowerCase(), passwordHash, role, phone]
  );
  return inserted.rows[0].id;
}

async function main(): Promise<void> {
  loadEnv();
  await verifyDatabaseConnection();

  const passwordHash = await hashPassword(DEMO_PASSWORD);

  // 1 Admin
  const adminId = await upsertUser('Haven Admin', 'admin@haven.demo', 'ADMIN', '+91 9000000000', passwordHash);

  // 3 Sellers
  const sellerIds = await Promise.all([
    upsertUser('Arjun Mehta', 'seller1@haven.demo', 'SELLER', '+91 9000000001', passwordHash),
    upsertUser('Kavita Reddy', 'seller2@haven.demo', 'SELLER', '+91 9000000002', passwordHash),
    upsertUser('Rohan Nair', 'seller3@haven.demo', 'SELLER', '+91 9000000003', passwordHash)
  ]);

  // 5 Buyers
  const buyerIds = await Promise.all([
    upsertUser('Priya Sharma', 'buyer1@haven.demo', 'BUYER', '+91 9000000011', passwordHash),
    upsertUser('Vikram Patel', 'buyer2@haven.demo', 'BUYER', '+91 9000000012', passwordHash),
    upsertUser('Ananya Iyer', 'buyer3@haven.demo', 'BUYER', '+91 9000000013', passwordHash),
    upsertUser('Siddharth Verma', 'buyer4@haven.demo', 'BUYER', '+91 9000000014', passwordHash),
    upsertUser('Neha Kulkarni', 'buyer5@haven.demo', 'BUYER', '+91 9000000015', passwordHash)
  ]);

  // 40 realistic properties (8 per city across 5 cities)
  const seededPropertyIds: Array<{ id: string; sellerId: string; title: string; status: string }> = [];
  let idx = 0;

  for (const citySpec of CITIES) {
    for (let i = 0; i < 8; i += 1) {
      const sellerId = sellerIds[idx % sellerIds.length];
      const area = citySpec.areas[i];
      const type = PROPERTY_TYPES[i];
      const bedrooms = type === 'PLOT' ? 0 : (i % 3) + 2;
      const bathrooms = type === 'PLOT' ? 0 : Math.max(2, bedrooms - 1);
      const areaSqft = type === 'VILLA' ? 2800 + i * 120 : type === 'PENTHOUSE' ? 3200 : 1150 + i * 140;
      const price =
        type === 'PENTHOUSE'
          ? 24_000_000 + idx * 300_000
          : type === 'VILLA'
            ? 14_500_000 + idx * 250_000
            : 5_200_000 + (i + 1) * 750_000;
      const title =
        type === 'PLOT'
          ? `Residential Plot in ${area}, ${citySpec.city}`
          : `${bedrooms} BHK ${type[0] + type.slice(1).toLowerCase()} in ${area}, ${citySpec.city}`;
      const description = `Well-maintained ${title.toLowerCase()} with easy access to metro station, schools, IT parks, and shopping centers.`;
      const amenities = AMENITY_SETS[idx % AMENITY_SETS.length];

      // Mostly PUBLISHED (34), plus 2 DRAFT, 2 UNPUBLISHED, 2 FLAGGED
      const listingStatus =
        idx === 34 || idx === 35
          ? 'DRAFT'
          : idx === 36 || idx === 37
            ? 'UNPUBLISHED'
            : idx === 38 || idx === 39
              ? 'FLAGGED'
              : 'PUBLISHED';

      const existingProp = await query<{ id: string }>(
        'SELECT id FROM properties WHERE seller_id = $1 AND title = $2 LIMIT 1',
        [sellerId, title]
      );

      let propertyId: string;
      if (existingProp.rows[0]) {
        propertyId = existingProp.rows[0].id;
      } else {
        const insertedProp = await query<{ id: string }>(
          `INSERT INTO properties (
             seller_id, title, description, type, price, bedrooms, bathrooms,
             area_sqft, address, city, state, lat, lng, amenities, status
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'AVAILABLE')
           RETURNING id`,
          [
            sellerId,
            title,
            description,
            type,
            price,
            bedrooms,
            bathrooms,
            areaSqft,
            `${area} Main Road, ${citySpec.city}`,
            citySpec.city,
            citySpec.state,
            Number((citySpec.lat + (i - 4) * 0.012).toFixed(5)),
            Number((citySpec.lng + (i - 4) * 0.012).toFixed(5)),
            amenities
          ]
        );
        propertyId = insertedProp.rows[0].id;

        await query(
          `INSERT INTO listings (property_id, status, published_at)
           VALUES ($1, $2, $3)
           ON CONFLICT (property_id) DO NOTHING`,
          [propertyId, listingStatus, listingStatus === 'PUBLISHED' ? new Date() : null]
        );

        await query(
          `INSERT INTO media (property_id, url, type, "order")
           VALUES ($1, $2, 'IMAGE', 0), ($1, $3, 'IMAGE', 1)`,
          [
            propertyId,
            SAMPLE_IMAGES[idx % SAMPLE_IMAGES.length],
            SAMPLE_IMAGES[(idx + 1) % SAMPLE_IMAGES.length]
          ]
        );
      }

      seededPropertyIds.push({ id: propertyId, sellerId, title, status: listingStatus });
      idx += 1;
    }
  }

  const publishedProps = seededPropertyIds.filter((p) => p.status === 'PUBLISHED');

  // Favorites (idempotent via ON CONFLICT DO NOTHING)
  for (let i = 0; i < 12; i += 1) {
    const buyerId = buyerIds[i % buyerIds.length];
    const prop = publishedProps[i % publishedProps.length];
    await query(
      `INSERT INTO favorites (user_id, property_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, property_id) DO NOTHING`,
      [buyerId, prop.id]
    );
  }

  // Reviews (mostly VISIBLE, plus 1 FLAGGED and 1 HIDDEN)
  for (let i = 0; i < 12; i += 1) {
    const buyerId = buyerIds[i % buyerIds.length];
    const prop = publishedProps[(i * 2) % publishedProps.length];
    const status = i === 10 ? 'FLAGGED' : i === 11 ? 'HIDDEN' : 'VISIBLE';
    const rating = (i % 3) + 3; // 3, 4, or 5
    await query(
      `INSERT INTO reviews (property_id, user_id, rating, comment, status)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (property_id, user_id) DO NOTHING`,
      [prop.id, buyerId, rating, `Great location and build quality at ${prop.title}.`, status]
    );
  }

  // Inquiries + Chat Messages (idempotent check)
  for (let i = 0; i < 6; i += 1) {
    const buyerId = buyerIds[i % buyerIds.length];
    const prop = publishedProps[i];
    const status = i % 3 === 0 ? 'RESOLVED' : 'OPEN';
    const existingInq = await query<{ id: string }>(
      `SELECT id FROM inquiries WHERE property_id = $1 AND buyer_id = $2 LIMIT 1`,
      [prop.id, buyerId]
    );
    let inquiryId: string;
    if (existingInq.rows[0]) {
      inquiryId = existingInq.rows[0].id;
    } else {
      const insertedInq = await query<{ id: string }>(
        `INSERT INTO inquiries (property_id, buyer_id, seller_id, message, status)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [
          prop.id,
          buyerId,
          prop.sellerId,
          `Hi, I am interested in ${prop.title}. Is it available for a site visit this weekend?`,
          status
        ]
      );
      inquiryId = insertedInq.rows[0].id;

      await query(
        `INSERT INTO chat_messages (inquiry_id, sender_id, body)
         VALUES ($1, $2, $3), ($1, $4, $5)`,
        [
          inquiryId,
          buyerId,
          'Hello! Could you share the exact floor plan and maintenance charges?',
          prop.sellerId,
          'Sure! Maintenance is ₹4,500/month and Saturday 11 AM works for a visit.'
        ]
      );
    }
  }

  // Notifications (idempotent check per user+type)
  const sampleNotifications: Array<{ userId: string; type: string; message: string }> = [
    { userId: adminId, type: 'PLATFORM_UPDATE', message: 'Haven demo seed completed successfully.' },
    { userId: sellerIds[0], type: 'LISTING_PUBLISHED', message: 'Your properties are now live on Haven.' },
    { userId: sellerIds[1], type: 'NEW_INQUIRY', message: 'You have new buyer inquiries waiting for review.' },
    { userId: buyerIds[0], type: 'NEW_CHAT_MESSAGE', message: 'A seller replied to your property inquiry.' },
    { userId: buyerIds[1], type: 'PLATFORM_UPDATE', message: 'Try AI natural-language search at POST /api/search/ai!' }
  ];
  for (const n of sampleNotifications) {
    const exists = await query(
      `SELECT 1 FROM notifications WHERE user_id = $1 AND type = $2 AND message = $3 LIMIT 1`,
      [n.userId, n.type, n.message]
    );
    if (exists.rowCount === 0) {
      await query(
        `INSERT INTO notifications (user_id, type, message, channel, is_read)
         VALUES ($1, $2, $3, 'IN_APP', false)`,
        [n.userId, n.type, n.message]
      );
    }
  }

  console.info(
    `Seed complete: 1 admin, ${sellerIds.length} sellers, ${buyerIds.length} buyers, ${seededPropertyIds.length} properties (${publishedProps.length} PUBLISHED).`
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
