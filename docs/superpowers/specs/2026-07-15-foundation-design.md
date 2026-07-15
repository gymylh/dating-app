# Foundation — Design Spec

Sub-project 1 of 4 for the dating-app PRD. Covers PRD modules 0 (Landing Page), 1 (Registration & Login), 2 (Profile Management). Later sub-projects (not covered here): Discovery & Matching, Chat, Bonus Features.

## Tech Stack

| Category | Choice |
| --- | --- |
| Platform | Web app |
| Frontend | Next.js (App Router), TypeScript |
| Backend | Next.js Server Actions (no separate API layer) |
| Database/Auth/Storage | Supabase (Postgres, Auth, Storage) |
| Version Control | Git |
| Deployment | Vercel |

## Architecture

- Next.js 14+ App Router, TypeScript, deployed on Vercel.
- Supabase project provides: Auth (email/password), Postgres (`profiles` table), Storage (`profile-photos` bucket).
- `@supabase/ssr` manages session via cookies across server components and middleware.
- `middleware.ts` guards `/profile*` routes — no session redirects to `/login`.
- Server Actions handle all mutations (signup, login, logout, profile update) directly against Supabase. No custom `/api` routes.
- Row Level Security (RLS) on `profiles`: a user may only read/write the row where `id = auth.uid()`.

## Pages

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | public | Landing: hero banner, about section, footer. Placeholder copy for this pass. |
| `/signup` | public | Email, password, name, age, bio, photo upload. |
| `/login` | public | Email, password. |
| `/profile` | protected | View own profile. |
| `/profile/edit` | protected | Edit name, bio, photo. |

## Data Model

`profiles` table (Postgres):

| column | type | notes |
| --- | --- | --- |
| id | uuid | PK, FK → `auth.users.id` |
| name | text | required |
| age | int | required, no minimum enforced |
| bio | text | optional |
| photo_url | text | Supabase Storage public URL |
| created_at | timestamptz | default `now()` |

Storage: `profile-photos` bucket, one photo per user at path `profile-photos/{user.id}`.

## Data Flow

1. **Signup**: form submit → Server Action → `supabase.auth.signUp()` → insert `profiles` row → upload photo to `profile-photos/{user.id}` → save `photo_url` on the row → redirect to `/profile`.
2. **Login**: Server Action → `supabase.auth.signInWithPassword()` → session cookie set → redirect to `/profile`.
3. **View profile**: Server Component reads the caller's own row via a session-aware Supabase client.
4. **Edit profile**: Server Action updates the row (and replaces photo if a new one is uploaded) → `revalidatePath('/profile')`.

## Error Handling

- Duplicate email at signup → inline message: "Email already registered."
- Invalid photo (wrong type or over size limit) → validated client-side and server-side; only `jpg`/`png`, max 5MB; rejected with an inline message.
- Wrong login credentials → generic "Invalid email or password" (does not reveal which field is wrong).
- Missing/expired session on a protected route → middleware redirects to `/login`.
- Server Action failures return `{ error }`; the calling form displays it. No unhandled crashes/500s reach the user.

## Explicit Non-Goals (deferred to later passes)

- Email verification and password reset — deferred; bare signup/login only for this sub-project.
- Multiple profile photos — single photo only.
- Minimum-age enforcement — age is collected but not validated against a threshold.
- Automated tests — manual QA only for this sub-project (see Testing below).

## Testing

Manual checklist, no automated tests for this sub-project:

- [ ] Sign up with a new email → profile row created, photo uploaded, redirected to `/profile`.
- [ ] Sign up with an already-registered email → inline error shown, no duplicate row.
- [ ] Upload a non-image or oversized file at signup → rejected with a message.
- [ ] Log in with correct credentials → redirected to `/profile`.
- [ ] Log in with wrong credentials → generic invalid-credentials message.
- [ ] Visit `/profile` or `/profile/edit` without a session → redirected to `/login`.
- [ ] Edit profile fields and photo → changes persist and display on reload.
- [ ] Landing page (`/`) loads and renders hero/about/footer without auth.
