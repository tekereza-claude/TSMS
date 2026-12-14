# TSMS — Teleparenting School Management System

A multi-school platform that connects schools, teachers and parents: school onboarding and approval, classes and subjects, marks uploaded by teachers and approved by the school before parents see them, fees, discipline records, messaging, notifications, career insights and an AI assistant.

The project has two parts:

| Folder | What | Stack |
|---|---|---|
| `/` (this folder) | Web app: public site and the four portals | Next.js 16, React 19, Tailwind CSS 4 |
| [`backend/`](backend/README.md) | REST API used by the web app (and any other client) | Node.js, Express 5, PostgreSQL, Prisma 7, JWT |

Roles: **super admin** (approves schools, platform overview, payments), **school admin** (teachers, classes, subjects, students, parents, fees, marks approval, messages), **teacher** (marks upload, discipline), **parent** (children's approved marks, discipline, fees, career insights, messages).

## Run it locally

Requirements: Node.js 22+ and Docker.

**1. API** (see [backend/README.md](backend/README.md) for details):

```bash
cd backend
cp .env.example .env            # set JWT_ACCESS_SECRET
npm install
docker compose up -d db         # PostgreSQL on localhost:5440
npm run db:migrate
SEED_SUPER_ADMIN_EMAIL=admin@example.com SEED_SUPER_ADMIN_PASSWORD='change-me-123' npm run db:seed
npm run dev                     # http://localhost:4000
```

**2. Web app**, in another terminal from this folder:

```bash
cp .env.example .env.local      # NEXT_PUBLIC_API_URL=http://localhost:4000
npm install
npm run dev                     # http://localhost:3001
```

Sign in at http://localhost:3001/auth/signin with the super admin you seeded.

## How the web app talks to the API

- All requests go through [`src/lib/api.ts`](src/lib/api.ts): `apiFetch("/schools")` calls `${NEXT_PUBLIC_API_URL}/api/v1/schools` with the user's access token, and refreshes the token automatically when it expires.
- [`src/lib/auth-context.tsx`](src/lib/auth-context.tsx) keeps the signed-in user; pages read it with `useSession()`.
- Tokens are kept in the browser's `localStorage`. Signing out revokes the refresh token on the API.

### Sign in with Google (optional)

1. In Google Cloud Console, create an OAuth client ID of type **Web application** and add your site's address (for example `http://localhost:3000`) under **Authorised JavaScript origins**.
2. Put the client ID in `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (frontend `.env.local`, or the Docker build argument) and in `GOOGLE_CLIENT_ID` (`backend/.env`).
3. Google sign-in only works for people who already have a TSMS account with the same email address: accounts still come from school applications, parent applications and school admins.

Without a client ID the button stays visible but explains that Google sign-in isn't set up.

## Deployment

- **API:** build `backend/Dockerfile`; it applies database migrations on start. See [backend/README.md](backend/README.md#deployment).
- **Web app:** build the root `Dockerfile` with the API's public URL, which is baked into the bundle at build time:

  ```bash
  docker build --build-arg NEXT_PUBLIC_API_URL=https://api.example.com -t tsms-web .
  docker run -p 3000:3000 tsms-web
  ```

  Add the web app's URL to the API's `CORS_ORIGINS`.
