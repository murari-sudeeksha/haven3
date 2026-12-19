# Haven — AI-Powered Real Estate Marketplace Backend

Backend-only REST API and Socket.IO service for **Haven**, connecting property **Buyers**, **Sellers**, and **Admins** across major Indian cities.

> No frontend code, UI, or ORM is included. Database access uses parameterized SQL via `pg` against existing Supabase PostgreSQL tables (zero DDL / zero migrations).

---

## Technology Stack

- **Runtime & Framework:** Node.js (`>=20`), Express.js, TypeScript
- **Real-Time:** Socket.IO (JWT-authenticated, inquiry-scoped rooms)
- **Database:** PostgreSQL hosted on Supabase via `pg` (`Pool`, SSL enabled)
- **Auth & Security:** Custom HS256 JWT access & refresh tokens, `bcrypt`, `zod`, `helmet`, `express-rate-limit`, `cors`, `multer`, `cookie-parser`
- **AI / NLP:** Google Gemini (`@google/genai`) behind a provider-independent `LLMProvider` interface, with deterministic NLU and `ILIKE` keyword fallback
- **Docs & Testing:** Swagger/OpenAPI 3.0 (`/api/docs`), Vitest 3, Supertest, `socket.io-client`

---

## Architecture

```text
Client (REST / Socket.IO)
  → API Gateway / Dispatcher (server/src/gateway, server/src/socket)
      (Helmet, CORS, Rate Limiters, Logger, JWT Auth, RBAC Guards, Zod Validation, Error Handler)
  → Application Services (orchestration & use cases)
  ↔ Business Services (domain rules, ownership, visibility)
  ↔ NLP & LLM Layer (NLU Processor, LLMClient, GeminiProvider, Prompts, Zod Output Schemas)
  → Data Access / Repositories (ONLY layer importing `pg`, parameterized SQL, transactions)
  → Existing Supabase PostgreSQL Database
```

**Public Visibility Rule:** Every public property query enforces `listings.status = 'PUBLISHED' AND users.status = 'ACTIVE'` (seller). `properties.status` is never used for public visibility.

---

## Folder Structure

```text
server/
├── package.json
├── tsconfig.json
├── vitest.config.mts
├── .env.example
├── README.md
├── uploads/
│   ├── avatars/
│   └── properties/
└── src/
    ├── server.ts
    ├── config/          # env.ts, constants.ts, swagger.ts
    ├── types/           # api, auth, domain, search, express.d.ts
    ├── utils/           # appError, response, asyncHandler, jwt, password, priceParser, logger, fileValidation, pagination
    ├── gateway/         # app.ts, router.ts, middleware/, validators/, routes/
    ├── socket/          # socketServer.ts, chatHandlers.ts, socketEmitter.ts
    ├── application-services/
    │   ├── authService.ts
    │   ├── userService.ts
    │   ├── propertyService.ts
    │   ├── searchService.ts
    │   ├── inquiryChatService.ts
    │   ├── notificationService.ts
    │   ├── assistantService.ts
    │   └── adminService.ts
    ├── business-services/
    │   ├── userManagement.ts
    │   ├── propertyManagement.ts
    │   ├── propertySearch.ts
    │   ├── mediaManagement.ts
    │   ├── listingManagement.ts
    │   ├── favoriteManagement.ts
    │   ├── reviewRatingManagement.ts
    │   ├── inquiryManagement.ts
    │   ├── moderationManagement.ts
    │   └── analyticsManagement.ts
    ├── nlp-llm/         # nluProcessor, llmClient, geminiProvider, promptTemplates, outputSchemas, responseGenerator
    ├── data-access/     # db.ts, refreshTokenStore.ts, *Repository.ts
    ├── integrations/    # email-sms/, map-location/, payment/, analytics/, storage/
    ├── docs/            # openapi.paths.ts
    ├── scripts/         # seed.ts
    └── tests/           # unit/, integration/, socket/
```

---

## Prerequisites & Installation

1. Node.js `>= 20` and npm
2. Existing Supabase PostgreSQL database with all 9 tables:
   `users`, `properties`, `listings`, `media`, `inquiries`, `chat_messages`, `favorites`, `reviews`, `notifications`

```bash
cd server
npm install
cp .env.example .env
```

---

## Environment Configuration

Configure `server/.env` (never commit real secrets):

```env
DATABASE_URL=postgresql://postgres:<password>@<host>:5432/postgres
JWT_SECRET=<random-secret-at-least-16-chars>
JWT_REFRESH_SECRET=<different-random-secret-at-least-16-chars>
GEMINI_API_KEY=<optional-google-gemini-api-key>
PORT=5000
CLIENT_URL=http://localhost:3000
NODE_ENV=development
```

Optional overrides:
- `GEMINI_MODEL` (default: `gemini-2.5-flash`)
- `GEMINI_TIMEOUT_MS` (default: `8000`)
- `DB_SSL_REJECT_UNAUTHORIZED` (`true` | `false`, default: `false`)
- `SEED_DEMO_PASSWORD` (overrides default demo password used by `npm run seed`)

### Supabase Connection Notes
- Uses a single shared `pg.Pool` (`max: 10`, SSL enabled) initialized in `src/data-access/db.ts`.
- Fails fast on startup if `DATABASE_URL`, `JWT_SECRET`, or `JWT_REFRESH_SECRET` is missing/invalid, or if `SELECT 1` fails.
- Never prints secrets or connection strings in logs or error messages.

---

## Scripts

```bash
npm run dev        # Start development server with tsx watch
npm run typecheck  # TypeScript type-check (no emit)
npm run build      # Compile TypeScript to dist/
npm run start      # Run compiled production server (node dist/server.js)
npm run test       # Run Vitest unit, API integration & Socket.IO tests
npm run seed       # Run idempotent sample data seed (confirm all 9 tables exist first!)
```

---

## Database Seeding & Demo Credentials

> Only run `npm run seed` after confirming all 9 existing tables are created in Supabase. The script executes **zero DDL** and is safe to re-run without duplicates.

Seeds: **1 admin**, **3 sellers**, **5 buyers**, **40 properties** (Hyderabad, Bengaluru, Mumbai, Delhi, Pune — 34 `PUBLISHED`, 2 `DRAFT`, 2 `UNPUBLISHED`, 2 `FLAGGED`), images, favorites, reviews (`VISIBLE`/`FLAGGED`/`HIDDEN`), inquiries (`OPEN`/`RESOLVED`), chat messages, and notifications.

| Role | Email | Default Demo Password |
| --- | --- | --- |
| `ADMIN` | `admin@haven.demo` | `HavenDemo@123` |
| `SELLER` | `seller1@haven.demo`, `seller2@haven.demo`, `seller3@haven.demo` | `HavenDemo@123` |
| `BUYER` | `buyer1@haven.demo` … `buyer5@haven.demo` | `HavenDemo@123` |

*(Change via `SEED_DEMO_PASSWORD` or do not seed production databases.)*

---

## API Documentation (Swagger/OpenAPI)

- Interactive UI: `http://localhost:5000/api/docs`
- Raw OpenAPI 3.0 JSON: `http://localhost:5000/api/docs.json`

### Complete API Endpoint Summary

- **Health:** `GET /api/health`, `GET /api/health/ping`
- **Auth:** `POST /api/auth/register` (`BUYER`/`SELLER` only), `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`, `PUT /api/auth/change-password`
- **Profile:** `GET/PATCH /api/profile`, `POST /api/profile/avatar`, `PUT /api/profile/password` (+ `/api/buyer/profile`, `/api/seller/profile`, `/api/admin/profile`)
- **Buyer:** `GET /api/buyer/dashboard`, `GET /api/buyer/favorites`, `GET /api/buyer/inquiries`
- **Seller:** `GET /api/seller/properties`, `GET /api/seller/properties/:id`, `GET /api/seller/listings`, `GET /api/seller/inquiries`, `GET /api/seller/reviews`, `GET /api/seller/dashboard`, `GET /api/seller/analytics`
- **Properties:** `GET /api/properties`, `GET /api/properties/featured`, `GET /api/properties/:id`, `POST /api/properties`, `PATCH /api/properties/:id`, `DELETE /api/properties/:id`
- **Listings:** `GET /api/listings`, `GET /api/listings/:id`, `PATCH /api/listings/:id/publish` (≥1 `IMAGE` required), `PATCH /api/listings/:id/unpublish`, `POST /api/listings/:id/flag`
- **Media:** `GET /api/properties/:propertyId/media`, `POST /api/properties/:propertyId/media`, `PATCH /api/properties/:propertyId/media/reorder`, `DELETE /api/media/:id`
- **Favorites:** `GET /api/favorites`, `POST /api/favorites`, `DELETE /api/favorites/:propertyId`
- **Reviews:** `GET /api/properties/:propertyId/reviews`, `POST /api/properties/:propertyId/reviews`, `PATCH /api/reviews/:id`, `DELETE /api/reviews/:id`, `POST /api/reviews/:id/flag`
- **Inquiries & Chat:** `POST /api/inquiries`, `GET /api/inquiries`, `GET /api/inquiries/:id`, `PATCH /api/inquiries/:id/resolve`, `GET /api/inquiries/:inquiryId/messages`, `POST /api/inquiries/:inquiryId/messages`
- **Notifications:** `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/read-all`, `PATCH /api/notifications/:id/read`
- **AI Search & Assistant:** `POST /api/search/ai`, `POST /api/assistant/chat`
- **Admin:** `GET /api/admin/dashboard`, `GET /api/admin/analytics/overview`, `GET /api/admin/analytics/reports`, `GET/GET:id/PATCH:status/PATCH:role/DELETE /api/admin/users`, `GET /api/admin/properties`, `DELETE /api/admin/properties/:id`, `GET /api/admin/listings`, `GET /api/admin/listings/:id`, `PATCH /api/admin/listings/:id/unpublish`, `PATCH /api/admin/listings/:id/status`, `GET /api/admin/moderation/listings`, `PATCH /api/admin/moderation/listings/:id/approve`, `GET /api/admin/moderation/reviews`, `GET /api/admin/reviews`, `PATCH /api/admin/reviews/:id/status`, `DELETE /api/admin/reviews/:id`
- **Integrations:** `POST /api/integrations/geocode`, `POST /api/integrations/payments/featured-listing`

### Socket.IO Events

Authenticate handshake with `auth: { token: '<access_jwt>' }` or `Authorization: Bearer <access_jwt>`.
- Client → Server: `inquiry:join`, `inquiry:leave`, `message:send`, `typing:start`, `typing:stop`
- Server → Client: `inquiry:joined`, `message:new` (persisted to `chat_messages` **before** broadcast), `error:event`

---

## File Storage

- Stored locally via Multer in `server/uploads/avatars/` and `server/uploads/properties/`.
- Exposed via `/uploads/*` with Helmet `nosniff`.
- Dual MIME + extension validation, randomized UUID filenames, size caps (`5 MB` images: JPEG/PNG/WebP; `50 MB` videos: MP4/WebM).
- Replaceable behind `StorageAdapter` (`src/integrations/storage/`).

---

## AI Configuration & Fallback

- Uses Google Gemini via `GEMINI_API_KEY` inside `src/nlp-llm/geminiProvider.ts`.
- Provider-independent `LLMProvider` interface makes swapping to OpenAI or Llama straightforward.
- Converts Indian currency expressions (`80 lakhs` → `8000000`, `1.2 crore` → `12000000`).
- Protects system instructions with `<user_query>` tagging, strips injection/SQL tokens, validates structured JSON via Zod, and enforces an explicit filter whitelist.
- On missing API key, timeout, error, or invalid JSON, `POST /api/search/ai` falls back cleanly to parameterized `ILIKE` search across `title`, `description`, `address`, and `city`.

---

## Mock Integrations

All adapters work with zero external API keys:
- **Email/SMS:** Console logger (`src/integrations/email-sms/mockNotificationSender.ts`)
- **Map/Location:** Deterministic Indian city geocoder (`src/integrations/map-location/mockGeocoder.ts`)
- **Payment:** Mock featured-listing checkout (`src/integrations/payment/mockPaymentGateway.ts`)
- **Analytics:** In-memory tracker for searches, property views, favorites, inquiries, and popular search terms (`src/integrations/analytics/inMemoryAnalyticsTracker.ts`)
- **Storage:** Local disk storage under `/uploads` (`src/integrations/storage/localStorageAdapter.ts`)

---

## Known Limitations

1. **In-memory analytics & popular search terms:** Reset when the server process restarts (no `search_logs` table exists in Supabase).
2. **In-memory refresh token revocation:** Uses `InMemoryRefreshTokenStore` (resets on restart) because no `refresh_tokens` table exists.
3. **No `is_featured` / `featured_payments` schema:** `GET /api/properties/featured` ranks published listings by real rating/favorites/recency and returns a `schemaNotice`; mock payments are not persisted in PostgreSQL.
4. **Local `/uploads` storage:** Single-node disk storage; swap to cloud object storage via `StorageAdapter` for multi-instance production.
5. **Socket.IO scaling:** Single-node by default; add a Redis adapter + sticky sessions for horizontal scaling.
