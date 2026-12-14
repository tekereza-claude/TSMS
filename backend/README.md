# TSMS API

REST API for the Teleparenting School Management System: **Node.js + Express 5 + PostgreSQL (Prisma 7)**, with JWT authentication. It is designed to be called from the Next.js web app, a mobile app, Postman or any other HTTP client.

## Quick start

Requirements: Node.js 22+, and Docker (for the local database) or any PostgreSQL 16+.

```bash
cd backend
cp .env.example .env          # then set JWT_ACCESS_SECRET (see the comment in the file)
npm install
docker compose up -d db       # PostgreSQL on localhost:5432
npm run db:migrate            # create the tables
SEED_SUPER_ADMIN_EMAIL=admin@example.com SEED_SUPER_ADMIN_PASSWORD='change-me-123' npm run db:seed
npm run dev                   # http://localhost:4000
```

Check it's running: `curl http://localhost:4000/health` should return `{"status":"ok","database":"ok"}`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start with auto-reload |
| `npm run build` / `npm start` | Compile to `dist/` and run the compiled server |
| `npm run typecheck` | Type-check without building |
| `npm run db:migrate` | Create a migration from `prisma/schema.prisma` changes and apply it (development) |
| `npm run db:deploy` | Apply existing migrations (production) |
| `npm run db:seed` | Create the first super admin from `SEED_SUPER_ADMIN_*` |
| `npm run db:studio` | Browse the database in the browser |

## Authentication

1. `POST /api/v1/auth/login` with `{ "email", "password" }` returns:

   ```json
   {
     "accessToken": "eyJ…",
     "refreshToken": "9f2c…",
     "tokenType": "Bearer",
     "accessTokenExpiresIn": "15m",
     "user": { "id": "…", "name": "…", "email": "…", "role": "SCHOOL_ADMIN", "schoolId": "…" }
   }
   ```

2. Send the access token on every protected request: `Authorization: Bearer <accessToken>`.
3. When it expires (401), call `POST /api/v1/auth/refresh` with `{ "refreshToken" }`. You get a **new pair**; the old refresh token stops working. Store the new one.
4. `POST /api/v1/auth/logout` with `{ "refreshToken" }` ends that session.

Using a refresh token that was already exchanged signs the user out everywhere (it suggests the token was stolen). Resetting or changing a password also signs out every device.

A school admin can't sign in until their school is approved, and a parent until the school approves them. These checks also run on every refresh, so suspending a school takes effect within one access-token lifetime (15 minutes by default).

## Endpoints (Phase 1)

All under `/api/v1`. Errors are always `{ "error": "message" }`, plus `details` for validation errors.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` (no prefix) | none | API and database status |
| POST | `/auth/login` | none | Sign in |
| POST | `/auth/refresh` | none | New tokens from a refresh token |
| POST | `/auth/logout` | none | Revoke a refresh token |
| POST | `/auth/apply/school` | none | A school applies to join (status PENDING) |
| POST | `/auth/apply/parent` | none | A parent applies, linked to one or more children |
| POST | `/auth/forgot-password` | none | Email a reset link |
| POST | `/auth/reset-password` | none | Set a new password with the emailed token |
| GET | `/users/me` | any role | Own profile |
| PATCH | `/users/me` | any role | Change picture, email or password |

Request bodies use the same field names as the existing Next.js routes (`schoolName`, `adminEmail`, `parentPhone`, `studentIds`…), so the frontend forms don't need to change.

Sign-in and application endpoints allow 20 attempts per 15 minutes per IP; the whole API allows 300 requests per minute per IP.

## Project layout

```
backend/
├── prisma/
│   ├── schema.prisma      database tables (converted from the Mongoose models)
│   └── seed.ts            creates the first super admin
├── prisma.config.ts       Prisma CLI configuration (database URL, migrations, seed)
└── src/
    ├── server.ts          starts the HTTP server, graceful shutdown
    ├── app.ts             Express app: security headers, CORS, rate limit, routes
    ├── routes/            URL → middleware → controller
    ├── controllers/       read the request, call a service, send the response
    ├── services/          business rules and database access
    ├── validators/        zod schemas for request bodies
    ├── middleware/        authenticate, requireRole, validateBody, error handler
    ├── lib/               env config, Prisma client, tokens, passwords, mailer
    └── generated/prisma/  Prisma client (generated, not committed)
```

## Changes from the MongoDB version

- IDs are UUIDs instead of Mongo ObjectIds, and responses use `id` instead of `_id`.
- Subject codes are unique **per school** (MongoDB made them unique across all schools, so two schools couldn't both have `MATH`).
- A parent's children are a proper many-to-many link instead of an array of IDs.
- Fee line items have their own table; money fields use exact decimals instead of floating point.
- Discipline `type` is `MERIT` / `DEMERIT` (was `Merit` / `Demerit`).
- The old `Comment` model is dropped; it was already replaced by conversations and messages.

## Deployment

`docker compose --profile full up -d --build` runs PostgreSQL and the API together. The API container applies pending migrations on start and has a health check on `/health`.

On a hosting platform (Render, Railway, a VPS…) build with the `Dockerfile`, set the variables from `.env.example` (with a strong `JWT_ACCESS_SECRET` and your real `DATABASE_URL`), and set `CORS_ORIGINS` to your frontend's URL.
