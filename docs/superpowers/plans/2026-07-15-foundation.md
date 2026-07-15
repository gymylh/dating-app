# Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Bambi dating-app foundation: landing page, email/password auth, and single-photo profile management, on Next.js + Supabase.

**Architecture:** Next.js App Router (TypeScript) with Server Actions doing all mutations directly against Supabase — no separate API layer. Supabase provides Auth (email/password), Postgres (`profiles` table with RLS), and Storage (`profile-photos` bucket). `@supabase/ssr` manages the session cookie across Server Components and `middleware.ts`, which gates `/profile*` routes.

**Tech Stack:** Next.js 14 (App Router), TypeScript, React 18, `@supabase/supabase-js`, `@supabase/ssr`, Supabase (Postgres/Auth/Storage), Vercel (deploy target, not covered by this plan).

## Global Constraints

- TypeScript only, App Router only — no Pages Router, no plain JS files.
- No automated tests in this sub-project. Every task's verification step is a manual check (build/dev-server/browser), per the spec's Testing section — do not add a test runner or test files.
- Landing page copy is placeholder text for this pass (spec: Explicit Non-Goals).
- One profile photo per user, no gallery (spec: Explicit Non-Goals).
- No email verification, no password-reset flow (spec: Explicit Non-Goals). Supabase "Confirm email" must be OFF or signup won't return an active session.
- No minimum-age validation on signup — age is collected as a plain number (spec: Explicit Non-Goals).
- Brand: name "Bambi"; colors light brown (`#a9744f` / `#e7d7c9`) and white (PRD.md Brand section).
- Never include Claude as a contributor in any commit — no `Co-Authored-By` line, per `AGENTS.md`.

---

### Task 1: Project Scaffold

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.js`
- Create: `.gitignore`
- Create: `app/layout.tsx`
- Create: `app/globals.css`
- Create: `app/page.tsx`

**Interfaces:**
- Consumes: nothing (first task).
- Produces: a booting Next.js app at `http://localhost:3000`; root layout (`app/layout.tsx`) wrapping every page; global CSS classes available to all later pages: `.hero`, `.cta`, `.about`, `.footer`, `.auth-page`, `.form-error`, `.profile-page`.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "bambi",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint"
  },
  "dependencies": {
    "next": "14.2.5",
    "react": "18.3.1",
    "react-dom": "18.3.1",
    "@supabase/supabase-js": "2.45.4",
    "@supabase/ssr": "0.5.1"
  },
  "devDependencies": {
    "typescript": "5.5.4",
    "@types/node": "20.14.15",
    "@types/react": "18.3.3",
    "@types/react-dom": "18.3.0"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Create `next.config.js`**

```js
/** @type {import('next').NextConfig} */
const nextConfig = {}

module.exports = nextConfig
```

- [ ] **Step 4: Create `.gitignore`**

```
node_modules
.next
.env.local
```

- [ ] **Step 5: Install dependencies**

Run: `npm install`
Expected: completes with no errors, creates `node_modules/` and `package-lock.json`.

- [ ] **Step 6: Create `app/layout.tsx`**

```tsx
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Bambi',
  description: 'Find your match, one swipe at a time.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
```

- [ ] **Step 7: Create `app/globals.css`**

```css
:root {
  --color-brand-brown: #a9744f;
  --color-brand-brown-light: #e7d7c9;
  --color-white: #ffffff;
  --color-text: #3a2c22;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: system-ui, sans-serif;
  background: var(--color-white);
  color: var(--color-text);
}

.hero {
  background: var(--color-brand-brown-light);
  padding: 4rem 2rem;
  text-align: center;
}

.hero h1 {
  color: var(--color-brand-brown);
  font-size: 3rem;
  margin: 0;
}

.cta {
  display: inline-block;
  margin-top: 1.5rem;
  padding: 0.75rem 2rem;
  background: var(--color-brand-brown);
  color: var(--color-white);
  border-radius: 999px;
  text-decoration: none;
}

.about {
  padding: 3rem 2rem;
  max-width: 640px;
  margin: 0 auto;
  text-align: center;
}

.footer {
  padding: 2rem;
  text-align: center;
  color: var(--color-brand-brown);
}

.auth-page {
  max-width: 400px;
  margin: 4rem auto;
  padding: 0 1rem;
}

.auth-page form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.auth-page label {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.form-error {
  color: #b3261e;
}

.profile-page {
  max-width: 480px;
  margin: 3rem auto;
  padding: 0 1rem;
  text-align: center;
}

.profile-page img {
  width: 200px;
  height: 200px;
  border-radius: 50%;
  object-fit: cover;
}
```

- [ ] **Step 8: Create temporary `app/page.tsx`**

This is a placeholder to prove the app boots. Task 4 replaces it entirely.

```tsx
export default function LandingPage() {
  return (
    <main>
      <h1>Hello, Bambi</h1>
    </main>
  )
}
```

- [ ] **Step 9: Verify the app boots**

Run:
```bash
npm run dev &
DEV_PID=$!
sleep 3
curl -s http://localhost:3000 | grep -o "Hello, Bambi"
kill $DEV_PID
```
Expected output: `Hello, Bambi`

- [ ] **Step 10: Commit**

```bash
git add package.json tsconfig.json next.config.js .gitignore app/layout.tsx app/globals.css app/page.tsx package-lock.json
git commit -m "feat: scaffold Next.js + TypeScript app"
```

---

### Task 2: Supabase Client Helpers

**Files:**
- Create: `.env.local.example`
- Create: `lib/supabase/server.ts`
- Create: `lib/supabase/client.ts`
- Create: `types/profile.ts`
- Create: `lib/validation.ts`

**Interfaces:**
- Consumes: `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` env vars (from a Supabase project, provisioned in this task).
- Produces: `createClient()` from `@/lib/supabase/server` (cookie-aware, for use in Server Components/Actions/middleware); `createClient()` from `@/lib/supabase/client` (browser); `Profile` type from `@/types/profile`; `validatePhoto(file: File): string | null` and `ALLOWED_PHOTO_TYPES` / `MAX_PHOTO_BYTES` from `@/lib/validation`.

- [ ] **Step 1: Create a Supabase project**

In the [Supabase dashboard](https://supabase.com/dashboard), create a new project (any name/region). Once provisioned:
1. Go to **Project Settings → API**. Copy the **Project URL** and the **anon public** key.
2. Go to **Authentication → Providers → Email** and turn **OFF** "Confirm email" (this sub-project has no email-verification flow — signup must return an active session immediately).

- [ ] **Step 2: Create `.env.local.example`**

```
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

- [ ] **Step 3: Create your local `.env.local`**

Run: `cp .env.local.example .env.local`
Then edit `.env.local` and paste in the real Project URL and anon key from Step 1. This file is gitignored (Task 1's `.gitignore`) — never commit it.

- [ ] **Step 4: Create `lib/supabase/server.ts`**

```ts
import { cookies } from 'next/headers'
import { createServerClient, type CookieOptions } from '@supabase/ssr'

export function createClient() {
  const cookieStore = cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value
        },
        set(name: string, value: string, options: CookieOptions) {
          cookieStore.set({ name, value, ...options })
        },
        remove(name: string, options: CookieOptions) {
          cookieStore.set({ name, value: '', ...options })
        },
      },
    }
  )
}
```

- [ ] **Step 5: Create `lib/supabase/client.ts`**

```ts
import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
```

- [ ] **Step 6: Create `types/profile.ts`**

```ts
export type Profile = {
  id: string
  name: string
  age: number
  bio: string | null
  photo_url: string | null
  created_at: string
}
```

- [ ] **Step 7: Create `lib/validation.ts`**

```ts
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png']

export function validatePhoto(file: File): string | null {
  if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
    return 'Photo must be a JPG or PNG file.'
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return 'Photo must be smaller than 5MB.'
  }
  return null
}
```

- [ ] **Step 8: Verify the build compiles**

Run: `npm run build`
Expected: build completes with no TypeScript errors (exit code 0). Then run `rm -rf .next` to discard the build output before committing.

- [ ] **Step 9: Commit**

```bash
git add .env.local.example lib/supabase/server.ts lib/supabase/client.ts types/profile.ts lib/validation.ts
git commit -m "feat: add Supabase client helpers, profile type, photo validation"
```

---

### Task 3: Database Schema, RLS & Storage Bucket

**Files:**
- Create: `supabase/migrations/0001_foundation.sql`

**Interfaces:**
- Consumes: the Supabase project created in Task 2.
- Produces: `public.profiles` table (`id, name, age, bio, photo_url, created_at`) with RLS restricting each row to its owner; `profile-photos` public storage bucket with per-user-folder write policies (object path `{user_id}/photo.{ext}`).

- [ ] **Step 1: Create `supabase/migrations/0001_foundation.sql`**

```sql
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  age int not null,
  bio text,
  photo_url text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are viewable by owner"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Profiles are insertable by owner"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Profiles are updatable by owner"
  on public.profiles for update
  using (auth.uid() = id);

insert into storage.buckets (id, name, public)
values ('profile-photos', 'profile-photos', true)
on conflict (id) do nothing;

create policy "Profile photos are publicly readable"
  on storage.objects for select
  using (bucket_id = 'profile-photos');

create policy "Users can upload their own profile photo"
  on storage.objects for insert
  with check (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can update their own profile photo"
  on storage.objects for update
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
```

- [ ] **Step 2: Apply the migration**

In the Supabase dashboard, go to **SQL Editor → New query**, paste the full contents of `supabase/migrations/0001_foundation.sql`, and run it.
Expected: query succeeds with no errors.

- [ ] **Step 3: Verify in the dashboard**

- **Table Editor**: a `profiles` table exists with columns `id, name, age, bio, photo_url, created_at`, and a shield/lock icon indicating RLS is enabled.
- **Storage**: a `profile-photos` bucket exists and is marked public.
- **Authentication → Policies** (or Table Editor → profiles → RLS Policies): three policies listed (`Profiles are viewable by owner`, `Profiles are insertable by owner`, `Profiles are updatable by owner`).

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/0001_foundation.sql
git commit -m "feat: add profiles table, RLS policies, and profile-photos bucket"
```

---

### Task 4: Landing Page

**Files:**
- Create: `components/landing/Hero.tsx`
- Create: `components/landing/About.tsx`
- Create: `components/landing/Footer.tsx`
- Modify (replace entire contents): `app/page.tsx`

**Interfaces:**
- Consumes: `.hero`, `.cta`, `.about`, `.footer` CSS classes from Task 1's `app/globals.css`.
- Produces: `/` renders Hero + About + Footer, publicly, no auth required.

- [ ] **Step 1: Create `components/landing/Hero.tsx`**

```tsx
export function Hero() {
  return (
    <section className="hero">
      <h1>Bambi</h1>
      <p>Find your match, one swipe at a time.</p>
      <a className="cta" href="/signup">Get Started</a>
    </section>
  )
}
```

- [ ] **Step 2: Create `components/landing/About.tsx`**

```tsx
export function About() {
  return (
    <section className="about">
      <h2>About Bambi</h2>
      <p>
        Bambi helps you meet new people nearby, chat once you match, and
        find real connections — all from your browser.
      </p>
    </section>
  )
}
```

- [ ] **Step 3: Create `components/landing/Footer.tsx`**

```tsx
export function Footer() {
  return (
    <footer className="footer">
      <p>&copy; {new Date().getFullYear()} Bambi</p>
    </footer>
  )
}
```

- [ ] **Step 4: Replace `app/page.tsx` entirely**

```tsx
import { Hero } from '@/components/landing/Hero'
import { About } from '@/components/landing/About'
import { Footer } from '@/components/landing/Footer'

export default function LandingPage() {
  return (
    <main>
      <Hero />
      <About />
      <Footer />
    </main>
  )
}
```

- [ ] **Step 5: Verify manually**

Run:
```bash
npm run dev &
DEV_PID=$!
sleep 3
curl -s http://localhost:3000 | grep -o "About Bambi"
kill $DEV_PID
```
Expected output: `About Bambi`

Then open `http://localhost:3000` in a browser and confirm the hero banner, about section, and footer render (spec checklist: "Landing page (`/`) loads and renders hero/about/footer without auth").

- [ ] **Step 6: Commit**

```bash
git add components/landing/Hero.tsx components/landing/About.tsx components/landing/Footer.tsx app/page.tsx
git commit -m "feat: build landing page with hero, about, footer"
```

---

### Task 5: Signup Flow

**Files:**
- Create: `app/signup/actions.ts`
- Create: `app/signup/page.tsx`

**Interfaces:**
- Consumes: `createClient` from `@/lib/supabase/server` (Task 2), `validatePhoto` from `@/lib/validation` (Task 2), `profiles` table + `profile-photos` bucket (Task 3), `.auth-page`/`.form-error` CSS (Task 1).
- Produces: `/signup` route. On success: creates a Supabase auth user, uploads the photo to `profile-photos/{userId}/photo.{ext}`, inserts a `profiles` row, redirects to `/profile`.

- [ ] **Step 1: Create `app/signup/actions.ts`**

```ts
'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { validatePhoto } from '@/lib/validation'

export type SignupState = { error: string | null }

export async function signup(
  _prevState: SignupState,
  formData: FormData
): Promise<SignupState> {
  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const name = formData.get('name') as string
  const age = Number(formData.get('age'))
  const bio = (formData.get('bio') as string) || null
  const photo = formData.get('photo') as File

  if (!photo || photo.size === 0) {
    return { error: 'Profile photo is required.' }
  }

  const photoError = validatePhoto(photo)
  if (photoError) {
    return { error: photoError }
  }

  const supabase = createClient()

  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email,
    password,
  })

  if (signUpError) {
    if (signUpError.message.toLowerCase().includes('already registered')) {
      return { error: 'Email already registered.' }
    }
    return { error: signUpError.message }
  }

  const userId = signUpData.user?.id
  if (!userId) {
    return { error: 'Signup failed. Please try again.' }
  }

  const ext = photo.type === 'image/png' ? 'png' : 'jpg'
  const photoPath = `${userId}/photo.${ext}`

  const { error: uploadError } = await supabase.storage
    .from('profile-photos')
    .upload(photoPath, photo, { upsert: true })

  if (uploadError) {
    return { error: 'Photo upload failed. Please try again.' }
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from('profile-photos').getPublicUrl(photoPath)

  const { error: profileError } = await supabase.from('profiles').insert({
    id: userId,
    name,
    age,
    bio,
    photo_url: publicUrl,
  })

  if (profileError) {
    return { error: 'Could not save profile. Please try again.' }
  }

  redirect('/profile')
}
```

- [ ] **Step 2: Create `app/signup/page.tsx`**

```tsx
'use client'

import { useFormState, useFormStatus } from 'react-dom'
import { signup, type SignupState } from './actions'

const initialState: SignupState = { error: null }

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending}>
      {pending ? 'Creating account…' : 'Sign up'}
    </button>
  )
}

export default function SignupPage() {
  const [state, formAction] = useFormState(signup, initialState)

  return (
    <main className="auth-page">
      <h1>Create your Bambi account</h1>
      <form action={formAction}>
        <label>
          Email
          <input type="email" name="email" required />
        </label>
        <label>
          Password
          <input type="password" name="password" required minLength={8} />
        </label>
        <label>
          Name
          <input type="text" name="name" required />
        </label>
        <label>
          Age
          <input type="number" name="age" required min={1} />
        </label>
        <label>
          Bio
          <textarea name="bio" />
        </label>
        <label>
          Profile photo
          <input type="file" name="photo" accept="image/jpeg,image/png" required />
        </label>
        {state.error && <p className="form-error">{state.error}</p>}
        <SubmitButton />
      </form>
    </main>
  )
}
```

- [ ] **Step 3: Verify manually in a browser**

Run `npm run dev`, open `http://localhost:3000/signup`, and check each spec checklist item:
1. Sign up with a new email + a valid JPG/PNG under 5MB → redirected to `/profile` (a bare 404/blank page is fine here — `/profile` doesn't exist until Task 7 — what matters is the redirect happens and no error is shown).
2. Sign up again with the **same** email → inline error "Email already registered."
3. Try uploading a `.gif` or a file over 5MB → inline error rejecting it, no redirect.

Stop the dev server (Ctrl+C) when done.

- [ ] **Step 4: Commit**

```bash
git add app/signup/actions.ts app/signup/page.tsx
git commit -m "feat: add signup flow"
```

---

### Task 6: Login Flow

**Files:**
- Create: `app/login/actions.ts`
- Create: `app/login/page.tsx`

**Interfaces:**
- Consumes: `createClient` from `@/lib/supabase/server` (Task 2), `.auth-page`/`.form-error` CSS (Task 1), an existing account (from Task 5's manual test).
- Produces: `/login` route. On success: Supabase sets the session cookie, redirects to `/profile`.

- [ ] **Step 1: Create `app/login/actions.ts`**

```ts
'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export type LoginState = { error: string | null }

export async function login(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const supabase = createClient()

  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    return { error: 'Invalid email or password.' }
  }

  redirect('/profile')
}
```

- [ ] **Step 2: Create `app/login/page.tsx`**

```tsx
'use client'

import { useFormState, useFormStatus } from 'react-dom'
import { login, type LoginState } from './actions'

const initialState: LoginState = { error: null }

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending}>
      {pending ? 'Logging in…' : 'Log in'}
    </button>
  )
}

export default function LoginPage() {
  const [state, formAction] = useFormState(login, initialState)

  return (
    <main className="auth-page">
      <h1>Log in to Bambi</h1>
      <form action={formAction}>
        <label>
          Email
          <input type="email" name="email" required />
        </label>
        <label>
          Password
          <input type="password" name="password" required />
        </label>
        {state.error && <p className="form-error">{state.error}</p>}
        <SubmitButton />
      </form>
    </main>
  )
}
```

- [ ] **Step 3: Verify manually in a browser**

Run `npm run dev`, open `http://localhost:3000/login`, and check:
1. Log in with the account created in Task 5 (correct email/password) → redirected to `/profile`.
2. Log in with the wrong password → inline error "Invalid email or password."

Stop the dev server when done.

- [ ] **Step 4: Commit**

```bash
git add app/login/actions.ts app/login/page.tsx
git commit -m "feat: add login flow"
```

---

### Task 7: Middleware (Route Protection) + Profile View + Logout

**Files:**
- Create: `middleware.ts`
- Create: `app/profile/actions.ts`
- Create: `app/profile/page.tsx`

**Interfaces:**
- Consumes: `createClient` from `@/lib/supabase/server` (Task 2), `profiles` table (Task 3), `.profile-page` CSS (Task 1), a logged-in session (Task 5/6).
- Produces: `middleware.ts` redirects unauthenticated requests to `/profile*` to `/login`; `/profile` shows the caller's own name/age/bio/photo with an "Edit profile" link and a logout button; `logout()` server action in `app/profile/actions.ts`.

- [ ] **Step 1: Create `middleware.ts`**

```ts
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const PROTECTED_PREFIXES = ['/profile']

export async function middleware(request: NextRequest) {
  const response = NextResponse.next({ request: { headers: request.headers } })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value
        },
        set(name: string, value: string, options: CookieOptions) {
          response.cookies.set({ name, value, ...options })
        },
        remove(name: string, options: CookieOptions) {
          response.cookies.set({ name, value: '', ...options })
        },
      },
    }
  )

  const {
    data: { session },
  } = await supabase.auth.getSession()

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    request.nextUrl.pathname.startsWith(prefix)
  )

  if (isProtected && !session) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return response
}

export const config = {
  matcher: ['/profile/:path*'],
}
```

- [ ] **Step 2: Create `app/profile/actions.ts`**

```ts
'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export async function logout() {
  const supabase = createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
```

- [ ] **Step 3: Create `app/profile/page.tsx`**

```tsx
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { logout } from './actions'
import type { Profile } from '@/types/profile'

export default async function ProfilePage() {
  const supabase = createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single<Profile>()

  if (!profile) {
    redirect('/login')
  }

  return (
    <main className="profile-page">
      <img src={profile.photo_url ?? ''} alt={`${profile.name}'s profile photo`} />
      <h1>{profile.name}</h1>
      <p>Age: {profile.age}</p>
      <p>{profile.bio}</p>
      <a href="/profile/edit">Edit profile</a>
      <form action={logout}>
        <button type="submit">Log out</button>
      </form>
    </main>
  )
}
```

- [ ] **Step 4: Verify the redirect with curl (no session)**

```bash
npm run dev &
DEV_PID=$!
sleep 3
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:3000/profile
kill $DEV_PID
```
Expected output starts with `307` and the redirect URL ends in `/login`.

- [ ] **Step 5: Verify manually in a browser (with session)**

Run `npm run dev`, log in with the Task 5 account at `http://localhost:3000/login`, and confirm:
1. You land on `/profile` and see your name, age, bio, and photo.
2. Clicking "Log out" returns you to `/login`.
3. After logging out, visiting `/profile` directly redirects back to `/login`.

Stop the dev server when done.

- [ ] **Step 6: Commit**

```bash
git add middleware.ts app/profile/actions.ts app/profile/page.tsx
git commit -m "feat: add route protection, profile view, and logout"
```

---

### Task 8: Profile Edit

**Files:**
- Create: `app/profile/edit/actions.ts`
- Create: `app/profile/edit/EditProfileForm.tsx`
- Create: `app/profile/edit/page.tsx`

**Interfaces:**
- Consumes: `createClient` from `@/lib/supabase/server` (Task 2), `validatePhoto` from `@/lib/validation` (Task 2), `Profile` type (Task 2), `profiles` table + `profile-photos` bucket (Task 3), middleware protection (Task 7), `.auth-page`/`.form-error` CSS (Task 1).
- Produces: `/profile/edit` route. On success: updates the caller's `profiles` row (name, bio, optionally a new photo), revalidates `/profile`, redirects there.

- [ ] **Step 1: Create `app/profile/edit/actions.ts`**

```ts
'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { validatePhoto } from '@/lib/validation'

export type EditProfileState = { error: string | null }

export async function updateProfile(
  _prevState: EditProfileState,
  formData: FormData
): Promise<EditProfileState> {
  const supabase = createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const name = formData.get('name') as string
  const bio = (formData.get('bio') as string) || null
  const photo = formData.get('photo') as File | null

  let photoUrl: string | undefined

  if (photo && photo.size > 0) {
    const photoError = validatePhoto(photo)
    if (photoError) {
      return { error: photoError }
    }

    const ext = photo.type === 'image/png' ? 'png' : 'jpg'
    const photoPath = `${user.id}/photo.${ext}`

    const { error: uploadError } = await supabase.storage
      .from('profile-photos')
      .upload(photoPath, photo, { upsert: true })

    if (uploadError) {
      return { error: 'Photo upload failed. Please try again.' }
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from('profile-photos').getPublicUrl(photoPath)

    photoUrl = publicUrl
  }

  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      name,
      bio,
      ...(photoUrl ? { photo_url: photoUrl } : {}),
    })
    .eq('id', user.id)

  if (updateError) {
    return { error: 'Could not save changes. Please try again.' }
  }

  revalidatePath('/profile')
  redirect('/profile')
}
```

- [ ] **Step 2: Create `app/profile/edit/EditProfileForm.tsx`**

```tsx
'use client'

import { useFormState, useFormStatus } from 'react-dom'
import { updateProfile, type EditProfileState } from './actions'
import type { Profile } from '@/types/profile'

const initialState: EditProfileState = { error: null }

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending}>
      {pending ? 'Saving…' : 'Save changes'}
    </button>
  )
}

export function EditProfileForm({ profile }: { profile: Profile }) {
  const [state, formAction] = useFormState(updateProfile, initialState)

  return (
    <main className="auth-page">
      <h1>Edit your profile</h1>
      <form action={formAction}>
        <label>
          Name
          <input type="text" name="name" defaultValue={profile.name} required />
        </label>
        <label>
          Bio
          <textarea name="bio" defaultValue={profile.bio ?? ''} />
        </label>
        <label>
          Replace profile photo
          <input type="file" name="photo" accept="image/jpeg,image/png" />
        </label>
        {state.error && <p className="form-error">{state.error}</p>}
        <SubmitButton />
      </form>
    </main>
  )
}
```

- [ ] **Step 3: Create `app/profile/edit/page.tsx`**

```tsx
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { EditProfileForm } from './EditProfileForm'
import type { Profile } from '@/types/profile'

export default async function EditProfilePage() {
  const supabase = createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single<Profile>()

  if (!profile) {
    redirect('/login')
  }

  return <EditProfileForm profile={profile} />
}
```

- [ ] **Step 4: Verify manually in a browser**

Run `npm run dev`, and check:
1. Visiting `http://localhost:3000/profile/edit` while logged out redirects to `/login` (confirms the middleware matcher also covers this nested route).
2. Log in, go to `/profile`, click "Edit profile" → form is pre-filled with your current name/bio.
3. Change the name and bio, upload a new photo, save → redirected to `/profile`, and the new name, bio, and photo are visible immediately (no manual refresh needed).
4. Reload `/profile` in the browser → changes persisted (still there after a hard refresh).

Stop the dev server when done.

- [ ] **Step 5: Commit**

```bash
git add app/profile/edit/actions.ts app/profile/edit/EditProfileForm.tsx app/profile/edit/page.tsx
git commit -m "feat: add profile edit flow"
```
