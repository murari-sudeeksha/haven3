# Haven — Frontend (React + Vite + TypeScript)

Editorial, responsive React frontend for **Haven — AI-Powered Real Estate Marketplace**, built to connect cleanly to the `../server` Express + PostgreSQL + Socket.IO backend.

## Technology Stack

- **Framework & Build:** React 18, Vite 6, TypeScript 5
- **Styling & Motion:** Tailwind CSS 3 (warm ivory/cream + muted gold + persistent light/dark theme), Framer Motion, Lucide React
- **Routing & State:** React Router 6 (route-level `React.lazy` code splitting), TanStack React Query 5
- **Forms & Validation:** React Hook Form + Zod
- **HTTP & Real-Time:** Axios (single-flight JWT refresh interceptor), Socket.IO Client (automatic REST fallback when offline)
- **Maps & Charts:** React Leaflet + OpenStreetMap, Recharts
- **Notifications:** Sonner toasts

## Setup & Scripts

```bash
cd client
npm install
cp .env.example .env
npm run dev       # http://localhost:3000 (proxies /api, /uploads, /socket.io to http://localhost:5000)
npm run typecheck # TypeScript check (no emit)
npm run build     # Production build -> dist/
npm run preview   # Preview production bundle
```

### Environment Variables (`client/.env`)

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_ASSET_BASE_URL=http://localhost:5000
```

## Implemented Modules

- **Public Website:** Home (hero, AI/traditional search switcher, featured residences, explore by city & category, How Haven AI Works, interactive map preview, genuine DB reviews only, seller CTA), Explore Properties (Grid / List / Map views, AI search, filters, sorting, pagination), Property Details (gallery, videos, fullscreen lightbox, map, reviews CRUD, favorites, inquiry modal, similar properties), About, Contact, Privacy, Terms, 404, ErrorBoundary, and Floating Haven AI Assistant.
- **Authentication & Guards:** Login, Buyer/Seller Register, Logout, silent refresh rotation, session expiration toast, `ProtectedRoute` with role redirects (`/dashboard/buyer`, `/dashboard/seller`, `/dashboard/admin`), Unauthorized (403) page, Forgot/Reset Password notices.
- **Buyer Dashboard (`/dashboard/buyer`):** Overview, Favorites, Inquiries, Real-Time Socket.IO Messages, Reviews notice, Notifications (unread badge + mark read / mark all), Profile (avatar upload + password change), Settings (theme toggle).
- **Seller Studio (`/dashboard/seller`):** Overview, Recharts Analytics, Property CRUD (with mock geocoding), drag-and-drop Media Manager (client validation, local previews, Axios upload progress bar, reorder, delete, publish/unpublish rules), Inquiries (filter + reply + resolve), Real-Time Socket.IO Messages, Reviews & Ratings, Notifications, Profile, Settings.
- **Admin Console (`/dashboard/admin`):** Overview, User Management (search, role/status filters, activate/deactivate, change role, delete), Listings & Properties Management (force unpublish, delete), Moderation Queue (flagged listings & reviews), Review Management, Recharts Reports & Analytics (Pie, Bar, Line charts + in-memory analytics notice), Notifications, Profile, Settings.

## Disclosed Backend API Gaps

- `POST /api/auth/forgot-password` and `POST /api/auth/reset-password` are not exposed by the backend (honest UI notices displayed).
- `GET /api/buyer/reviews` is not exposed by the backend (buyers manage reviews on property detail pages).
- `GET /api/seller/analytics` does not provide view counts or daily time-series (no view-log table in Supabase).
- In-memory popular search terms reset when the backend restarts.
