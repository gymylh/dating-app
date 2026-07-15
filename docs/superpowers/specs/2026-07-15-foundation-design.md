# Foundation — Design Spec

Sub-project 1 of 4 for the dating-app PRD. Covers PRD modules 0 (Landing Page), 1 (Registration & Login), 2 (Profile Management). Later sub-projects (not covered here): Discovery & Matching, Chat, Bonus Features.

**Revision note:** this spec originally used Supabase (Auth/Postgres/Storage) with Next.js Server Actions calling Supabase directly, deployed to Vercel. Task 1 (Next.js project scaffold) was implemented and committed under that design and is unaffected by this revision — the scaffold, brand CSS, and page routes carry forward unchanged. Tasks 2 onward are redesigned below to use a separate NestJS backend, plain Postgres, and Fly.io, per updated requirements.

## Tech Stack

| Category | Choice |
| --- | --- |
| Platform | Web app |
| Frontend | Next.js (App Router), TypeScript |
| Backend | NestJS (separate app/repo) |
| Database | PostgreSQL (Fly Postgres in production, Docker Compose locally), Prisma ORM |
| Version Control | Git; GitHub intended as the remote host (not wired up yet — deferred) |
| Deployment | Fly.io — two separate Fly apps (frontend, backend) + a Fly Postgres app |
| Code Quality | Modular (one NestJS module per responsibility), well-documented (setup docs + comments only where non-obvious), with error handling (global exception filter + validation pipe, no silent failures) |

## Architecture

- **Two repositories:**
  - `dating-app` (this repo) — Next.js 14+ App Router, TypeScript frontend. Root-level layout unchanged from Task 1.
  - `dating-app-backend` (new sibling repo, `../dating-app-backend`) — NestJS API.
- **Two Fly.io apps** (one per repo), plus a **Fly Postgres** app attached to the backend app via Fly's internal networking.
- **Local development database:** Docker Compose runs a local Postgres container; Prisma migrates against it. The same Prisma migrations apply to Fly Postgres in production.
- **Auth:** JWT-based. NestJS's `AuthModule` issues JWTs (`@nestjs/jwt` + `@nestjs/passport`), passwords hashed with bcrypt, `User`/`Profile` rows owned by NestJS via Prisma (no Supabase). The Next.js frontend never handles the JWT in client JS: a Server Action calls the backend, receives the token, and sets it as an **httpOnly cookie**. Server Components/Actions read that cookie and forward it as `Authorization: Bearer <token>` on backend calls. `middleware.ts` verifies the cookie's JWT signature with `jose` (Edge-compatible) to gate `/profile*`, redirecting to `/login` when absent or invalid.
- **Photo storage:** a Fly.io volume attached to the backend app; NestJS saves uploaded photos to disk and serves them via a dedicated route.
- **Testing:** manual QA only, both repos — no automated test suite for this sub-project.

## Pages (frontend, unchanged from original design)

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | public | Landing: hero banner, about section, footer. Placeholder copy for this pass. |
| `/signup` | public | Email, password, name, age, bio, photo upload. |
| `/login` | public | Email, password. |
| `/profile` | protected | View own profile. |
| `/profile/edit` | protected | Edit name, bio, photo. |

## Backend — Modules

Each module is a controller + service + DTOs, one clear responsibility:

- **`PrismaModule`** (global) — wraps a single `PrismaService` (one DB client for the app).
- **`AuthModule`** — signup, login, JWT issuance, password hashing (bcrypt), JWT validation guard.
- **`ProfilesModule`** — view/edit own profile, photo upload/serve.
- Root-level: a global exception filter (consistent `{ statusCode, message }` error shape) and a global `ValidationPipe` (rejects malformed request bodies before they reach a service).

## Data Model

Prisma schema, PostgreSQL:

| model | fields | notes |
| --- | --- | --- |
| `User` | `id` (uuid, PK), `email` (unique), `passwordHash`, `createdAt` | one row per account |
| `Profile` | `id` (uuid, PK, FK → `User.id`, 1:1), `name`, `age`, `bio` (nullable), `photoPath` (nullable), `createdAt` | `age` collected, no minimum enforced; `photoPath` is the path on the backend's Fly volume, not a full URL |

## API Endpoints (backend)

| Endpoint | Auth | Purpose |
| --- | --- | --- |
| `POST /auth/signup` | none | multipart: email, password, name, age, bio, photo → creates `User` + `Profile`, saves photo to the volume, returns `{ accessToken }` |
| `POST /auth/login` | none | email, password → `{ accessToken }` |
| `GET /profiles/me` | JWT | returns the caller's own profile |
| `PATCH /profiles/me` | JWT | multipart, optional photo → updates name/bio/photo |
| `GET /photos/:userId` | none (public read) | serves the stored photo file — same openness as the original public Supabase Storage bucket |

## Data Flow

1. **Signup**: form submit → Next.js Server Action → `POST /auth/signup` on the backend (multipart) → backend creates `User` + `Profile`, hashes password, saves photo to the volume, returns `{ accessToken }` → Server Action sets the token as an httpOnly cookie → redirect to `/profile`.
2. **Login**: Server Action → `POST /auth/login` → backend verifies credentials, returns `{ accessToken }` → Server Action sets the cookie → redirect to `/profile`.
3. **View profile**: Server Component reads the JWT cookie → `GET /profiles/me` with `Authorization: Bearer <token>` → renders the response.
4. **Edit profile**: Server Action reads the cookie → `PATCH /profiles/me` (multipart if a new photo) → redirect to `/profile` (fresh Server Component fetch shows the update; no separate cache-revalidation mechanism needed since data comes from the backend, not Next.js's own data cache).
5. **Logout**: Server Action clears the cookie → redirect to `/login`. JWTs are stateless — there is no server-side session to invalidate.

## Error Handling

- Backend: global exception filter returns a consistent `{ statusCode, message }` shape; global `ValidationPipe` rejects malformed bodies (e.g. missing email) with 400 before a service runs.
- Duplicate email at signup → 409 Conflict → frontend shows "Email already registered."
- Invalid photo (wrong type or over size limit; only `jpg`/`png`, max 5MB, validated in NestJS) → 400 → frontend shows the message.
- Wrong login credentials → 401 → frontend shows generic "Invalid email or password" (does not reveal which field is wrong).
- Expired/missing/invalid JWT on a protected backend route → `AuthGuard` returns 401. Independently, Next.js `middleware.ts` redirects page loads to `/login` before the request reaches the backend, using the same JWT check.
- Frontend Server Actions catch non-2xx responses from the backend and return `{ error }` to the calling form. No unhandled crashes/500s reach the user.

## Explicit Non-Goals (deferred to later passes)

- Email verification and password reset — deferred; bare signup/login only for this sub-project.
- Multiple profile photos — single photo only.
- Minimum-age enforcement — age is collected but not validated against a threshold.
- Automated tests — manual QA only for this sub-project, both repos.
- Wiring up GitHub remotes — noted as the intended VCS host; not set up in this pass.

## Testing

Manual checklist, no automated tests for this sub-project:

- [ ] Sign up with a new email → user + profile created on the backend, photo saved, redirected to `/profile`.
- [ ] Sign up with an already-registered email → inline error shown, no duplicate user.
- [ ] Upload a non-image or oversized file at signup → rejected with a message.
- [ ] Log in with correct credentials → redirected to `/profile`.
- [ ] Log in with wrong credentials → generic invalid-credentials message.
- [ ] Visit `/profile` or `/profile/edit` without a session → redirected to `/login`.
- [ ] Edit profile fields and photo → changes persist and display on reload.
- [ ] Landing page (`/`) loads and renders hero/about/footer without auth.
- [ ] Log out → cookie cleared, redirected to `/login`, `/profile` no longer accessible.
