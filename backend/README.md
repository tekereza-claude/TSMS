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
| `npm run db:seed` | Load career clusters; create the first super admin if `SEED_SUPER_ADMIN_*` is set |
| `npm run db:seed:demo` | Load demo accounts for every role and sample school data (development only; see below) |
| `npm run db:studio` | Browse the database in the browser |

## Demo accounts

`npm run db:seed:demo` creates a sample school (Kigali Demo Academy) with classes, subjects, students, marks, fees, discipline records and messages, and one sign-in per role. All use the password `Demo@12345` (set `DEMO_PASSWORD` to change it).

| Role | Email | Dashboard |
|---|---|---|
| Super admin | superadmin@tsms.demo | /super-admin |
| School admin | schooladmin@tsms.demo | /school-admin |
| Teacher | teacher@tsms.demo, teacher2@tsms.demo | /teacher |
| Parent | parent@tsms.demo (two children) | /parent |

It also adds a pending school (pending-admin@tsms.demo) and a pending parent (pending-parent@tsms.demo) so the approval queues have something in them; those two cannot sign in until approved. Running the script again resets the demo data. It refuses to run with `NODE_ENV=production`.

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

## Endpoints

All under `/api/v1` except `/health`. Paths are the same as the old Next.js `/api` routes, so moving the frontend is mostly a new base URL plus the `Authorization` header. Errors are always `{ "error": "message" }`, plus `details` for validation errors. Ids are UUIDs; an id that doesn't exist **or belongs to another school** returns 404.

Roles: **SA** super admin, **AD** school admin, **T** teacher, **P** parent, **any** any signed-in user, **public** no token.

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/health` | public | API and database status |
| **Auth** | | | |
| POST | `/auth/login` | public | Sign in, get tokens |
| POST | `/auth/google` | public | Sign in with a Google ID token `{ "credential" }`. Only for existing accounts whose email matches the verified Google email; needs `GOOGLE_CLIENT_ID` (503 otherwise) |
| POST | `/contact` | public | Website contact form `{ name, email, school?, role?, message }`; emailed to `CONTACT_INBOX` with the sender as reply-to (503 if unset). 5 per hour per IP |
| POST | `/auth/refresh` | public | New token pair from a refresh token |
| POST | `/auth/logout` | public | Revoke a refresh token |
| POST | `/auth/apply/school` | public | A school applies (PENDING until a super admin approves) |
| POST | `/auth/apply/parent` | public | A parent applies for one or more children |
| POST | `/auth/forgot-password` | public | Email a reset link |
| POST | `/auth/reset-password` | public | Set a new password with the emailed token |
| GET, PATCH | `/users/me` | any | Own profile; change picture, email or password |
| **Schools** | | | |
| GET | `/schools/public` | public | Approved schools (id, name) for the parent sign-up page |
| GET | `/students/public?schoolId=` | public | A school's students not yet linked to a parent (names, class) |
| GET | `/schools` | SA, AD | SA: all schools. AD: own school. With subscription |
| POST | `/schools` | SA | Add a school |
| GET | `/schools/:id` | SA, AD | One school (AD: own only) |
| PATCH | `/schools/:id` | SA | Edit name, email, address, phone, status. Approving emails the admin (and creates one with a generated password if the school has none) |
| DELETE | `/schools/:id` | SA | Delete a school, its data, and the accounts that only belonged to it |
| GET | `/schools/me` | AD, T, P | Own school's name and current term |
| PATCH | `/schools/me` | AD | Set `currentTerm` (Term 1–3) |
| GET | `/admin/overview` | SA | Dashboard: counts, school table, revenue and growth series |
| GET, POST | `/payments` | SA | List (`?schoolId=`) or record subscription payments |
| **Staff & classes** | | | |
| GET, POST | `/teachers` | AD (GET also SA) | List teachers with their classes; add a teacher account |
| GET, PATCH, DELETE | `/teachers/:id` | AD (GET also SA) | Read, rename / change email, remove. Their marks and discipline records are kept |
| GET, POST | `/classes` | AD, T, SA / AD | List with `studentCount` (T: own classes); create |
| GET, PATCH, DELETE | `/classes/:id` | AD, T / AD | One class with its students; edit; delete (students keep their school) |
| GET, POST | `/subjects` | AD, T, SA / AD | List (T: own subjects); create (code unique per school) |
| PATCH, DELETE | `/subjects/:id` | AD | Edit; delete (refused with 409 while it has marks) |
| GET, POST | `/students` | AD, T, SA / AD | List (T: own classes); create (admission code generated) |
| GET | `/students/:id` | AD, T, P | One student with marks (P: own children, approved marks only) |
| PATCH, DELETE | `/students/:id` | AD | Edit; delete with marks, fees and discipline |
| **Parents** | | | |
| GET, POST | `/parents` | AD | Parents of the school; add an approved parent |
| PATCH | `/parents/:id` | AD | `{ status: "APPROVED" \| "REJECTED" }` — emails and notifies the parent |
| DELETE | `/parents/:id` | AD | Remove the parent's account |
| GET | `/parents/me` | P | Parent portal: children with class, approved marks, discipline, fee account |
| **Marks** | | | |
| GET | `/marks?studentId=&term=&year=` | T, AD, P, SA | Scoped by role; parents must pass `studentId` and see approved marks only |
| POST | `/marks` | T | Upload `{ records: [{ studentId, subjectId, test, exam, term, year }] }`; saved as PENDING |
| GET | `/marks/pending` | AD | Pending marks grouped by class + subject + term + year |
| POST | `/marks/approve` | AD | Approve one batch; notifies parents and the teacher |
| **Fees & discipline** | | | |
| GET | `/fees?studentId=` | AD, P, SA | Fee account(s) with `total` and `balance` (P: own child, `studentId` required) |
| POST | `/fees` | AD | Create or replace a student's fee account |
| GET | `/discipline?studentId=` | T, AD, P, SA | Merit/demerit records, scoped by role |
| POST | `/discipline` | T | Record a merit or demerit for a student in one of the teacher's classes |
| **Messaging** | | | |
| GET | `/conversations` | AD, T, P | AD: all threads. T/P: their one thread with messages (or `null`) |
| POST | `/conversations` | AD, T, P | T/P: message the school. AD: `{ toRole, toIds, message }` to several people |
| GET, POST | `/conversations/:id/messages` | AD, T, P | Read or reply in a thread you're part of |
| PATCH | `/conversations/:id/read` | AD, T, P | Mark a thread read |
| GET | `/notifications` | any | Newest 200 notifications and `unreadCount` |
| PATCH | `/notifications/:id`, `/notifications/mark-all-read` | any | Mark read |
| GET | `/careers` | any | Career clusters for career insights |
| POST | `/chat` | public | AI assistant, streamed as Server-Sent Events (`data: {"text"}` … `data: [DONE]`) |

Request bodies use the same field names as the Next.js routes (`schoolName`, `parentPhone`, `studentIds`, `records`…).

**Rate limits per IP:** sign-in and application endpoints 20 per 15 minutes; `/chat` 15 per minute; everything else 300 per minute.

## Project layout

```
backend/
├── prisma/
│   ├── schema.prisma      database tables (converted from the Mongoose models)
│   ├── migrations/        SQL migrations, applied in order
│   ├── data/              reference data (career clusters)
│   └── seed.ts            loads reference data and the first super admin
├── prisma.config.ts       Prisma CLI configuration (database URL, migrations, seed)
└── src/
    ├── server.ts          starts the HTTP server, graceful shutdown
    ├── app.ts             Express app: security headers, CORS, rate limit, routes
    ├── routes/            URL → middleware → controller
    ├── controllers/       read the request, call a service, send the response
    ├── services/          business rules and database access
    ├── validators/        zod schemas for request bodies and query strings
    ├── middleware/        authenticate, requireRole, validateBody, id check, error handler
    ├── lib/               env, Prisma client, tokens, school scoping, mailer, notifications
    └── generated/prisma/  Prisma client (generated, not committed)
```

Small routers (notifications, careers, conversations, chat) keep their handlers in the route file.

## Changes from the MongoDB version

**Data**
- IDs are UUIDs, and responses use `id` instead of `_id`. Related records are nested objects with their own names (`teacher.user.name`, `student.class`, `parent.children`) instead of populated `teacherId` / `studentIds` fields.
- Subject codes are unique **per school** (MongoDB made them unique across all schools, so two schools couldn't both have `MATH`).
- Money fields are exact decimals in the database and plain numbers in responses. Fee accounts also return `total` and `balance`.
- Discipline `type` is returned as `MERIT` / `DEMERIT`; requests may send `Merit` / `Demerit`. Points must be whole numbers.
- The old `Comment` model is dropped; it was already replaced by conversations and messages.

**Fixes**
- **Every record is scoped to the caller's school.** Several old routes (editing or deleting teachers, classes, subjects, students and parents, reading a class or a school) didn't check the school, so an admin who knew another school's id could change its data.
- `PATCH /schools/:id` only accepts name, email, address, phone and status (the old route saved any field sent).
- Removing a teacher keeps the marks and discipline records they entered. Deleting a subject that has marks is refused. Deleting a school also removes its admin, teacher and parent accounts, which used to stay able to sign in.
- Approving a self-created school whose email already belongs to another account is refused with a clear message, instead of attaching that account as the school's admin.
- Generated admin passwords and admission codes use a cryptographic random generator.
- The chatbot rejects oversized conversations, is rate-limited, stops generating when the visitor leaves, and its model is configurable (`GEMINI_MODEL`), since `gemini-1.5-flash` has been retired.

## Deployment

`docker compose --profile full up -d --build` runs PostgreSQL and the API together. The API container applies pending migrations on start and has a health check on `/health`.

On a hosting platform (Render, Railway, a VPS…) build with the `Dockerfile`, set the variables from `.env.example` (with a strong `JWT_ACCESS_SECRET` and your real `DATABASE_URL`), and set `CORS_ORIGINS` to your frontend's URL.
