# NestBoard API

REST API for the NestBoard co-living booking platform.

## Tech stack

- Node.js, Express, MongoDB/Mongoose, JWT (access + refresh tokens)

## Setup

```bash
npm install
cp .env.example .env
npm run seed    # requires MongoDB
npm run dev     # http://localhost:4000
npm test        # availability logic tests
```

## Demo accounts (after seed)

| Email | Password | Role |
|-------|----------|------|
| admin@nestboard.com | password123 | ADMIN (vendor) |
| guest@nestboard.com | password123 | USER (tenant) |

## Key endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Login (returns access + refresh tokens) |
| POST | `/api/auth/refresh` | Refresh access token |
| GET | `/api/properties` | List/search (pagination, filters) |
| GET | `/api/properties/:id` | Detail (+ lease-window availability) |
| POST | `/api/bookings` | Create pending booking (holds seat) |
| POST | `/api/bookings/:id/confirm` | Confirm within payment window |
| GET | `/api/bookings/my` | Tenant bookings (nested room→roomType→property) |
| GET/POST/DELETE | `/api/favourites` | Saved properties |
| GET/POST | `/api/reviews` | Reviews (qualifying booking required) |
| GET/PATCH | `/api/notifications` | In-app notifications |
| PATCH/POST | `/api/profile` | Profile + avatar upload |
| GET/POST/PATCH/DELETE | `/api/admin/*` | Admin (owner-scoped) |

## Domain model

- **Property** → has many **RoomType** → has many **Room**
- **Booking** = one seat in a room for a lease window
- Statuses: `PENDING` → `CONFIRMED` / `CANCELLED` / `EXPIRED`
- Seat availability considers confirmed bookings + pending bookings within payment window

## Environment variables

See `.env.example`.

## Deploy on Render

Render sets `NODE_ENV=production`, which makes `npm install` skip devDependencies (TypeScript, `@types/*`). Use this **Build Command**:

```bash
npm install --include=dev && npm run build
```

Or the equivalent script:

```bash
npm run build:render
```

**Start Command:** `npm start`

Required env vars: `MONGODB_URI`, `JWT_SECRET`, and optionally `CORS_ORIGIN`, `PORT`.
