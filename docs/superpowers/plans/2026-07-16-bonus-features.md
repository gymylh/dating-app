# Bonus Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement PRD Module 6 (Bonus Features): a light/dark mode toggle applied across the entire app, and an in-app toast simulation of push notifications for new matches/messages.

**Architecture:** Bottom-up, same shape as the prior visual-redesign plan. Theme + toast provider infrastructure lands first (Task 1), then dark-mode `dark:` variants are applied area-by-area re-using that infrastructure (Tasks 2-7), then the notification data layer and watcher land last (Task 8), wired into the already-dark-mode-aware `AppShell`/`ThreadView`.

**Tech Stack:** Next.js 14 (existing), Tailwind CSS `darkMode: 'class'` (no new dependency), React Context for theme/toast state (no new dependency), `localStorage` for theme + notification "seen" persistence, existing `GET /matches` and `GET /profiles/me` endpoints (no backend changes).

## Global Constraints

- **Node version:** this machine's default Node is v16.20.2; `.nvmrc` pins v20 and the existing Tailwind/Next tooling needs it. Run `nvm use 20` before every task's terminal commands (build/lint/dev) — it does not persist across new shells.
- **No backend changes:** every task works only with the existing `GET /matches` (`MatchSummary[]`) and `GET /profiles/me` (`Profile`) responses via the existing `apiFetch` helper. Do not add fields to `types/match.ts` or invent new backend endpoints.
- **No automated tests:** this repo has no test runner (`package.json` scripts are only `dev`/`build`/`start`/`lint`). Every task's verification is `npm run build && npm run lint` (must exit 0) plus a concrete manual dev-server check.
- **No `Co-Authored-By: Claude` (or any variant) in any commit** — this is a hard rule in this repo's `AGENTS.md`, overriding the default commit footer. Every commit step below must be a plain, single-line (or short) message with no co-author trailer.
- **Storage keys (exact, reuse these across tasks):** theme preference is `localStorage['bambi-theme']` (`'light' | 'dark'`); notification "seen" snapshot is `localStorage['bambi_notif_seen:' + ownUserId]`; the self-sent-message marker is `localStorage['bambi_notif_sent:' + matchId]`.
- **Timing constants (exact, reuse these across tasks):** toast auto-dismiss is 4000ms; the global notification poll interval is 5000ms (distinct from `ThreadView`'s existing 3000ms in-thread poll — do not change that existing constant).
- **Dark color pairings (use these consistently — do not invent new shades):** page background `bg-white` → `dark:bg-gray-950`; card/input/surface background `bg-white` → `dark:bg-gray-900`; borders `border-gray-100`/`border-gray-300` → `dark:border-gray-800`/`dark:border-gray-700`; primary text `text-gray-900` → `dark:text-gray-100`; secondary text `text-gray-600`/`text-gray-700` → `dark:text-gray-400`/`dark:text-gray-300`; muted text `text-gray-400`/`text-gray-500` → `dark:text-gray-500`/`dark:text-gray-600`; hover surfaces `hover:bg-gray-50`/`hover:bg-gray-100`/`hover:bg-gray-200` → `dark:hover:bg-gray-800`/`dark:hover:bg-gray-900`/`dark:hover:bg-gray-700`; error banners `bg-red-50 text-red-600` → `dark:bg-red-950/40 dark:text-red-400`; danger button `border-red-300 text-red-500` → `dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950`.

---

### Task 1: Theme + toast provider infrastructure

**Files:**
- Modify: `tailwind.config.ts`
- Modify: `app/globals.css`
- Modify: `app/layout.tsx`
- Modify: `components/shared/AppShell.tsx`
- Modify: `app/messages/[matchId]/ThreadView.tsx` (prop-only change, both `AppShell` call sites)
- Modify: `app/messages/[matchId]/page.tsx` (prop-only change, its own `AppShell` call site)
- Create: `components/shared/ThemeProvider.tsx`
- Create: `components/shared/ThemeToggle.tsx`
- Create: `components/shared/ToastProvider.tsx`
- Create: `components/shared/Toast.tsx`

**Interfaces:**
- Produces: `ThemeProvider`/`useTheme(): { theme: 'light' | 'dark'; toggle: () => void }` from `components/shared/ThemeProvider.tsx`; `ThemeToggle()` from `components/shared/ThemeToggle.tsx`; `ToastProvider`/`useToast(): { push: (toast: { icon: LucideIcon; title: string; description?: string; href?: string }) => void }` from `components/shared/ToastProvider.tsx`; `Toast` (presentational, used only internally by `ToastProvider`) from `components/shared/Toast.tsx`. `AppShell` gains a `withHeader?: boolean` prop (default `true`). All of this is consumed by every later task.
- Consumes: nothing new (first task).

- [ ] **Step 1: Add `darkMode: 'class'` to `tailwind.config.ts`**

Change the file from:
```ts
export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
```
to:
```ts
export default {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
```

- [ ] **Step 2: Add dark base styles to `app/globals.css`**

Change:
```css
@layer base {
  body {
    @apply bg-white text-gray-900 antialiased;
  }
}
```
to:
```css
@layer base {
  body {
    @apply bg-white text-gray-900 antialiased dark:bg-gray-950 dark:text-gray-100;
  }
}
```

- [ ] **Step 3: Create `components/shared/ThemeProvider.tsx`**

```tsx
'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'

type Theme = 'light' | 'dark'
type ThemeContextValue = { theme: Theme; toggle: () => void }

const STORAGE_KEY = 'bambi-theme'
const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('light')
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'dark') {
      setTheme('dark')
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme, hydrated])

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next: Theme = current === 'dark' ? 'light' : 'dark'
      localStorage.setItem(STORAGE_KEY, next)
      return next
    })
  }, [])

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}
```

The `hydrated` guard matters: without it, the `[theme]` effect would fire once on mount with the SSR-safe `'light'` default and strip the `dark` class the blocking init script (Step 6) already applied, causing a flash of the wrong theme.

- [ ] **Step 4: Create `components/shared/ThemeToggle.tsx`**

```tsx
'use client'

import { Moon, Sun } from 'lucide-react'
import { useTheme } from './ThemeProvider'

export function ThemeToggle() {
  const { theme, toggle } = useTheme()

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
    >
      {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  )
}
```

- [ ] **Step 5: Create `components/shared/Toast.tsx`**

```tsx
import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'

export function Toast({
  icon: Icon,
  title,
  description,
  href,
}: {
  icon: LucideIcon
  title: string
  description?: string
  href?: string
}) {
  const content = (
    <div className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-soft dark:border-gray-800 dark:bg-gray-900">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
      <div className="min-w-0 flex-1 text-left">
        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{title}</p>
        {description && <p className="truncate text-sm text-gray-500 dark:text-gray-400">{description}</p>}
      </div>
    </div>
  )

  if (href) {
    return (
      <Link href={href} className="block w-full max-w-sm">
        {content}
      </Link>
    )
  }

  return content
}
```

- [ ] **Step 6: Create `components/shared/ToastProvider.tsx`**

```tsx
'use client'

import { createContext, useCallback, useContext, useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Toast } from './Toast'

const AUTO_DISMISS_MS = 4000

type ToastInput = { icon: LucideIcon; title: string; description?: string; href?: string }
type ToastItem = ToastInput & { id: number }
type ToastContextValue = { push: (toast: ToastInput) => void }

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const idRef = useRef(0)

  const push = useCallback((toast: ToastInput) => {
    const id = ++idRef.current
    setToasts((current) => [...current, { ...toast, id }])
    setTimeout(() => {
      setToasts((current) => current.filter((t) => t.id !== id))
    }, AUTO_DISMISS_MS)
  }, [])

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <Toast key={t.id} icon={t.icon} title={t.title} description={t.description} href={t.href} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
```

- [ ] **Step 7: Wire both providers and the blocking theme-init script into `app/layout.tsx`**

Replace the full contents of `app/layout.tsx` with:

```tsx
import type { Metadata } from 'next'
import { Poppins } from 'next/font/google'
import Script from 'next/script'
import { ThemeProvider } from '@/components/shared/ThemeProvider'
import { ToastProvider } from '@/components/shared/ToastProvider'
import './globals.css'

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-poppins',
})

export const metadata: Metadata = {
  title: 'Bambi',
  description: 'Find your match, one swipe at a time.',
}

const THEME_INIT_SCRIPT = `
(function () {
  try {
    if (localStorage.getItem('bambi-theme') === 'dark') {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {}
})();
`

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={poppins.variable}>
      <body className="font-sans">
        <Script id="theme-init" strategy="beforeInteractive">
          {THEME_INIT_SCRIPT}
        </Script>
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
```

`strategy="beforeInteractive"` makes Next.js hoist this script into `<head>` and run it before hydration, regardless of where the `<Script>` component is placed in the root layout body — this is what prevents the flash-of-wrong-theme.

- [ ] **Step 8: Add a header (with the toggle) and a `withHeader` prop to `components/shared/AppShell.tsx`**

Replace the full contents of `components/shared/AppShell.tsx` with:

```tsx
import { cn } from '@/lib/utils'
import { BottomNav } from './BottomNav'
import { ThemeToggle } from './ThemeToggle'

export function AppShell({
  children,
  withNav = true,
  withHeader = true,
}: {
  children: React.ReactNode
  withNav?: boolean
  withHeader?: boolean
}) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white dark:bg-gray-950">
      <div className={cn('mx-auto flex w-full max-w-md flex-1 flex-col overflow-y-auto px-4 pt-6', withNav ? 'pb-28' : 'pb-6')}>
        {withHeader && (
          <div className="mb-4 flex items-center justify-between">
            <span className="text-lg font-semibold text-gray-900 dark:text-gray-100">Bambi</span>
            <ThemeToggle />
          </div>
        )}
        {children}
      </div>
      {withNav && <BottomNav />}
    </div>
  )
}
```

(This step does not yet add `NotificationWatcher` — that's Task 8, once the watcher exists.)

- [ ] **Step 9: Suppress the duplicate header on the thread page — `app/messages/[matchId]/ThreadView.tsx`**

`ThreadView` renders its own back-arrow/avatar/name header inside `AppShell`'s children, so it must opt out of the new shell header. Change both of its `<AppShell withNav={false}>` occurrences (the `isGone` early return, and the main return) to:

```tsx
<AppShell withNav={false} withHeader={false}>
```

- [ ] **Step 10: Suppress the duplicate header on the thread page's own empty-state fallback — `app/messages/[matchId]/page.tsx`**

Change its one `<AppShell withNav={false}>` occurrence (in the `!match || !messagesResult.ok || !ownResult.ok` branch) to:

```tsx
<AppShell withNav={false} withHeader={false}>
```

- [ ] **Step 11: Verify the build**

Run: `nvm use 20 && npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 12: Manual check**

Run: `nvm use 20 && npm run dev`
Log in, visit `http://localhost:3000/profile`.
Expected: a "Bambi" wordmark and a moon icon button appear at the top of the page, above the (still light-styled) profile card. Click the toggle — the page background turns near-black, the moon icon swaps to a sun icon, and reloading the page keeps it dark (no flash of white before it turns dark). Then visit `http://localhost:3000/messages/<any-thread>` (or the "conversation no longer available" state if you don't have one) — confirm there is exactly one header (the thread's own back-arrow/avatar/name row), not a second "Bambi" row above it.

- [ ] **Step 13: Commit**

```bash
git add tailwind.config.ts app/globals.css app/layout.tsx components/shared/AppShell.tsx components/shared/ThemeProvider.tsx components/shared/ThemeToggle.tsx components/shared/ToastProvider.tsx components/shared/Toast.tsx app/messages
git commit -m "feat: add dark mode toggle and toast provider infrastructure"
```

---

### Task 2: UI primitive dark styling

**Files:**
- Modify: `components/ui/button.tsx`
- Modify: `components/ui/input.tsx`
- Modify: `components/ui/textarea.tsx`
- Modify: `components/ui/select.tsx`
- Modify: `components/ui/card.tsx`
- Modify: `components/ui/avatar.tsx`
- Modify: `components/ui/dialog.tsx`

**Interfaces:**
- Consumes: `darkMode: 'class'` (Task 1). No new exports — same component APIs, only `className` strings change.
- Produces: nothing new consumed by later tasks (later tasks already import these).

- [ ] **Step 1: `components/ui/button.tsx` — add dark variants**

In the `buttonVariants` `variant` map, change:
```ts
        outline: 'border border-gray-300 bg-white text-gray-900 hover:bg-gray-50',
        ghost: 'text-gray-700 hover:bg-gray-100',
        danger: 'border border-red-300 text-red-600 hover:bg-red-50',
```
to:
```ts
        outline: 'border border-gray-300 bg-white text-gray-900 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:hover:bg-gray-800',
        ghost: 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800',
        danger: 'border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950',
```
(`default` is a brand gradient with white text — already theme-agnostic, leave unchanged.)

- [ ] **Step 2: `components/ui/input.tsx` — add dark variants**

Change:
```ts
      'flex h-11 w-full rounded-xl border border-gray-300 bg-white px-4 text-sm text-gray-900 placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50',
```
to:
```ts
      'flex h-11 w-full rounded-xl border border-gray-300 bg-white px-4 text-sm text-gray-900 placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:placeholder:text-gray-500',
```

- [ ] **Step 3: `components/ui/textarea.tsx` — add dark variants**

Change:
```ts
      'flex min-h-[96px] w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50',
```
to:
```ts
      'flex min-h-[96px] w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:placeholder:text-gray-500',
```

- [ ] **Step 4: `components/ui/select.tsx` — add dark variants**

Change:
```ts
        'flex h-11 w-full appearance-none rounded-xl border border-gray-300 bg-white px-4 pr-10 text-sm text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50',
```
to:
```ts
        'flex h-11 w-full appearance-none rounded-xl border border-gray-300 bg-white px-4 pr-10 text-sm text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100',
```
and change:
```tsx
    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
```
to:
```tsx
    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
```

- [ ] **Step 5: `components/ui/card.tsx` — add dark variants**

Change:
```ts
    <div ref={ref} className={cn('rounded-2xl border border-gray-100 bg-white shadow-soft', className)} {...props} />
```
to:
```ts
    <div ref={ref} className={cn('rounded-2xl border border-gray-100 bg-white shadow-soft dark:border-gray-800 dark:bg-gray-900', className)} {...props} />
```

- [ ] **Step 6: `components/ui/avatar.tsx` — add dark variants**

Change:
```ts
    className={cn('relative flex h-16 w-16 shrink-0 overflow-hidden rounded-full bg-gray-100', className)}
```
to:
```ts
    className={cn('relative flex h-16 w-16 shrink-0 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800', className)}
```
and change:
```ts
    className={cn('flex h-full w-full items-center justify-center bg-gray-100 text-sm font-medium text-gray-500', className)}
```
to:
```ts
    className={cn('flex h-full w-full items-center justify-center bg-gray-100 text-sm font-medium text-gray-500 dark:bg-gray-800 dark:text-gray-400', className)}
```

- [ ] **Step 7: `components/ui/dialog.tsx` — add dark variants**

Change:
```ts
        'fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-soft data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
```
to:
```ts
        'fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-soft data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 dark:bg-gray-900',
```
and change:
```tsx
      <DialogPrimitive.Close className="absolute right-4 top-4 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
```
to:
```tsx
      <DialogPrimitive.Close className="absolute right-4 top-4 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand dark:text-gray-500 dark:hover:bg-gray-800 dark:hover:text-gray-300">
```

- [ ] **Step 8: Verify the build**

Run: `nvm use 20 && npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 9: Manual check**

Run: `nvm use 20 && npm run dev`
Log in, visit `http://localhost:3000/login`, toggle dark mode via a page that has the header (e.g. open `/profile` in another tab first to toggle, since `/login` has no toggle) — or simplest: on `/profile`, click the toggle, then navigate to `/login`.
Expected: the login card is now a dark gray surface with light text, the inputs are dark with light placeholder text, and the submit button's gradient still reads clearly.

- [ ] **Step 10: Commit**

```bash
git add components/ui
git commit -m "style: add dark mode variants to UI primitives"
```

---

### Task 3: Shared component dark styling

**Files:**
- Modify: `components/shared/BottomNav.tsx`
- Modify: `components/shared/EmptyState.tsx`
- Modify: `components/shared/ProfilePhoto.tsx`

**Interfaces:**
- Consumes: `darkMode: 'class'` (Task 1). No new exports.
- Produces: nothing new consumed by later tasks.

- [ ] **Step 1: `components/shared/BottomNav.tsx` — add dark variants**

Change:
```tsx
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-100 bg-white/95 backdrop-blur">
```
to:
```tsx
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-100 bg-white/95 backdrop-blur dark:border-gray-800 dark:bg-gray-950/95">
```
and change:
```tsx
                active ? 'text-brand' : 'text-gray-400 hover:text-gray-600'
```
to:
```tsx
                active ? 'text-brand' : 'text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300'
```

- [ ] **Step 2: `components/shared/EmptyState.tsx` — add dark variants**

Change:
```tsx
    <div className="flex flex-col items-center gap-3 py-16 text-center text-gray-500">
      <Icon className="h-10 w-10 text-gray-300" />
```
to:
```tsx
    <div className="flex flex-col items-center gap-3 py-16 text-center text-gray-500 dark:text-gray-400">
      <Icon className="h-10 w-10 text-gray-300 dark:text-gray-700" />
```

- [ ] **Step 3: `components/shared/ProfilePhoto.tsx` — add dark variants**

Change:
```tsx
      <div className={cn('flex items-center justify-center bg-gray-100 text-gray-300', className)}>
```
to:
```tsx
      <div className={cn('flex items-center justify-center bg-gray-100 text-gray-300 dark:bg-gray-800 dark:text-gray-600', className)}>
```

- [ ] **Step 4: Verify the build**

Run: `nvm use 20 && npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 5: Manual check**

Run: `nvm use 20 && npm run dev`
Log in, toggle dark mode, visit `http://localhost:3000/matches` (or any page with `BottomNav`).
Expected: the bottom nav bar is a dark surface with a subtle top border, inactive tab icons/labels are muted gray (not stark white), the active tab is still brand-colored; if there are no matches, the empty-state heart icon and message are legible muted gray on the dark background.

- [ ] **Step 6: Commit**

```bash
git add components/shared/BottomNav.tsx components/shared/EmptyState.tsx components/shared/ProfilePhoto.tsx
git commit -m "style: add dark mode variants to shared components"
```

---

### Task 4: Public + auth pages dark styling

**Files:**
- Modify: `components/landing/About.tsx`
- Modify: `components/landing/Footer.tsx`
- Modify: `app/login/page.tsx`
- Modify: `app/signup/page.tsx`

**Interfaces:**
- Consumes: `darkMode: 'class'` (Task 1); dark-aware `Button`/`Input`/`Textarea`/`Card` (Task 2).
- Produces: nothing new consumed by later tasks.

`components/landing/Hero.tsx` is intentionally **not** modified — it's a solid brand gradient with white text, already theme-agnostic; adding `dark:` classes there would be a no-op.

- [ ] **Step 1: `components/landing/About.tsx` — add dark variants**

Change:
```tsx
      <h2 className="text-2xl font-semibold text-gray-900">About Bambi</h2>
      <p className="mt-4 text-gray-600">
```
to:
```tsx
      <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">About Bambi</h2>
      <p className="mt-4 text-gray-600 dark:text-gray-400">
```

- [ ] **Step 2: `components/landing/Footer.tsx` — add dark variant**

Change:
```tsx
    <footer className="py-8 text-center text-sm text-gray-400">
```
to:
```tsx
    <footer className="py-8 text-center text-sm text-gray-400 dark:text-gray-600">
```

- [ ] **Step 3: `app/login/page.tsx` — add dark variants**

Change:
```tsx
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-from/10 to-brand-to/10 px-4">
      <Card className="w-full max-w-sm p-8">
        <h1 className="text-center text-2xl font-semibold text-gray-900">Log in to Bambi</h1>
        <form action={formAction} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Email
            <Input type="email" name="email" required />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Password
            <Input type="password" name="password" required />
          </label>
          {state.error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600">{state.error}</p>}
          <SubmitButton />
        </form>
        <p className="mt-6 text-center text-sm text-gray-500">
          No account?{' '}
```
to:
```tsx
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-from/10 to-brand-to/10 px-4 dark:from-brand-from/5 dark:to-brand-to/5">
      <Card className="w-full max-w-sm p-8">
        <h1 className="text-center text-2xl font-semibold text-gray-900 dark:text-gray-100">Log in to Bambi</h1>
        <form action={formAction} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Email
            <Input type="email" name="email" required />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Password
            <Input type="password" name="password" required />
          </label>
          {state.error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-400">{state.error}</p>}
          <SubmitButton />
        </form>
        <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
          No account?{' '}
```

- [ ] **Step 4: `app/signup/page.tsx` — add dark variants**

Change:
```tsx
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-from/10 to-brand-to/10 px-4 py-12">
      <Card className="w-full max-w-sm p-8">
        <h1 className="text-center text-2xl font-semibold text-gray-900">Create your Bambi account</h1>
        <form action={formAction} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Email
            <Input type="email" name="email" required />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Password
            <Input type="password" name="password" required minLength={8} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Name
            <Input type="text" name="name" required />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Age
            <Input type="number" name="age" required min={1} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Bio
            <Textarea name="bio" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Profile photo
            <input
              type="file"
              name="photo"
              accept="image/jpeg,image/png"
              required
              className="text-sm text-gray-600 file:mr-4 file:rounded-full file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200"
            />
          </label>
          {state.error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600">{state.error}</p>}
```
to:
```tsx
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-from/10 to-brand-to/10 px-4 py-12 dark:from-brand-from/5 dark:to-brand-to/5">
      <Card className="w-full max-w-sm p-8">
        <h1 className="text-center text-2xl font-semibold text-gray-900 dark:text-gray-100">Create your Bambi account</h1>
        <form action={formAction} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Email
            <Input type="email" name="email" required />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Password
            <Input type="password" name="password" required minLength={8} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Name
            <Input type="text" name="name" required />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Age
            <Input type="number" name="age" required min={1} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Bio
            <Textarea name="bio" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Profile photo
            <input
              type="file"
              name="photo"
              accept="image/jpeg,image/png"
              required
              className="text-sm text-gray-600 file:mr-4 file:rounded-full file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200 dark:text-gray-400 dark:file:bg-gray-800 dark:file:text-gray-300 dark:hover:file:bg-gray-700"
            />
          </label>
          {state.error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-400">{state.error}</p>}
```

- [ ] **Step 5: Verify the build**

Run: `nvm use 20 && npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 6: Manual check**

Run: `nvm use 20 && npm run dev`
Toggle dark mode on an authed page, then visit `http://localhost:3000/`, `http://localhost:3000/login`, `http://localhost:3000/signup`.
Expected: landing hero unchanged (still coral/orange gradient); About/Footer text readable on the dark body background; login/signup cards and all labels/inputs/file-picker button legible in dark mode; submitting an invalid login shows a dark-tinted red error banner.

- [ ] **Step 7: Commit**

```bash
git add components/landing/About.tsx components/landing/Footer.tsx app/login/page.tsx app/signup/page.tsx
git commit -m "style: add dark mode variants to landing and auth pages"
```

---

### Task 5: Profile pages dark styling

**Files:**
- Modify: `app/profile/page.tsx`
- Modify: `app/profile/edit/EditProfileForm.tsx`

**Interfaces:**
- Consumes: `darkMode: 'class'` (Task 1); dark-aware `Avatar`/`Card`/`Button`/`Input`/`Textarea`/`Select` (Task 2).
- Produces: nothing new consumed by later tasks.

- [ ] **Step 1: `app/profile/page.tsx` — add dark variants**

Change:
```tsx
        <h1 className="mt-2 text-xl font-semibold text-gray-900">{profile.name}</h1>
        <p className="text-sm text-gray-500">Age {profile.age}</p>
        {profile.bio && <p className="text-sm text-gray-600">{profile.bio}</p>}
        {profile.city && <p className="text-sm text-gray-500">{profile.city}</p>}
```
to:
```tsx
        <h1 className="mt-2 text-xl font-semibold text-gray-900 dark:text-gray-100">{profile.name}</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Age {profile.age}</p>
        {profile.bio && <p className="text-sm text-gray-600 dark:text-gray-400">{profile.bio}</p>}
        {profile.city && <p className="text-sm text-gray-500 dark:text-gray-400">{profile.city}</p>}
```

- [ ] **Step 2: `app/profile/edit/EditProfileForm.tsx` — add dark variants**

Change:
```tsx
        <h1 className="text-center text-2xl font-semibold text-gray-900">Edit your profile</h1>
        <form action={formAction} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Name
            <Input type="text" name="name" defaultValue={profile.name} required />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Bio
            <Textarea name="bio" defaultValue={profile.bio ?? ''} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            City
            <Select name="city" defaultValue={profile.city ?? ''}>
              <option value="">Not set</option>
              {CITY_NAMES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Replace profile photo
            <input
              type="file"
              name="photo"
              accept="image/jpeg,image/png"
              className="text-sm text-gray-600 file:mr-4 file:rounded-full file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200"
            />
          </label>
          {state.error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600">{state.error}</p>}
```
to:
```tsx
        <h1 className="text-center text-2xl font-semibold text-gray-900 dark:text-gray-100">Edit your profile</h1>
        <form action={formAction} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Name
            <Input type="text" name="name" defaultValue={profile.name} required />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Bio
            <Textarea name="bio" defaultValue={profile.bio ?? ''} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            City
            <Select name="city" defaultValue={profile.city ?? ''}>
              <option value="">Not set</option>
              {CITY_NAMES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300">
            Replace profile photo
            <input
              type="file"
              name="photo"
              accept="image/jpeg,image/png"
              className="text-sm text-gray-600 file:mr-4 file:rounded-full file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200 dark:text-gray-400 dark:file:bg-gray-800 dark:file:text-gray-300 dark:hover:file:bg-gray-700"
            />
          </label>
          {state.error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-400">{state.error}</p>}
```

- [ ] **Step 3: Verify the build**

Run: `nvm use 20 && npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 4: Manual check**

Run: `nvm use 20 && npm run dev`
Toggle dark mode, visit `http://localhost:3000/profile`, then `http://localhost:3000/profile/edit`.
Expected: name/age/bio/city all legible light-gray-on-dark; edit form's labels, inputs, city dropdown, and file-picker button all legible in dark mode.

- [ ] **Step 5: Commit**

```bash
git add app/profile
git commit -m "style: add dark mode variants to profile pages"
```

---

### Task 6: Discover page dark styling

**Files:**
- Modify: `app/discover/SwipeCard.tsx`
- Modify: `app/discover/SwipeDeck.tsx`

**Interfaces:**
- Consumes: `darkMode: 'class'` (Task 1); dark-aware `Button`/`Input`/`Dialog` (Task 2), `EmptyState` (Task 3).
- Produces: nothing new consumed by later tasks.

- [ ] **Step 1: `app/discover/SwipeCard.tsx` — add dark variants**

Change:
```tsx
      className="touch-none select-none overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-soft"
```
to:
```tsx
      className="touch-none select-none overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-soft dark:border-gray-800 dark:bg-gray-900"
```
and change:
```tsx
        <h2 className="text-xl font-semibold text-gray-900">
          {profile.name}, {profile.age}
        </h2>
        <p className="mt-2 text-sm text-gray-600">{profile.bio}</p>
```
to:
```tsx
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
          {profile.name}, {profile.age}
        </h2>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{profile.bio}</p>
```
and change:
```tsx
            className="border-red-300 text-red-500 hover:bg-red-50"
```
to:
```tsx
            className="border-red-300 text-red-500 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
```

- [ ] **Step 2: `app/discover/SwipeDeck.tsx` — add dark variants**

Change:
```tsx
        <label className="flex flex-col gap-1 text-xs font-medium text-gray-600">
          Min age
```
to:
```tsx
        <label className="flex flex-col gap-1 text-xs font-medium text-gray-600 dark:text-gray-400">
          Min age
```
and the same for the "Max age" and "Max distance (km)" labels immediately below it (three occurrences total of `text-xs font-medium text-gray-600` → `text-xs font-medium text-gray-600 dark:text-gray-400`).

Change:
```tsx
        <p className="mt-2 text-center text-xs text-gray-400">Set your city in your profile to filter by distance.</p>
```
to:
```tsx
        <p className="mt-2 text-center text-xs text-gray-400 dark:text-gray-600">Set your city in your profile to filter by distance.</p>
```

The match-modal content (`bg-gradient-to-br from-brand-from to-brand-to ... text-white`) is a solid brand gradient like `Hero` — leave it unchanged; `DialogContent`'s own background is already dark-aware from Task 2.

- [ ] **Step 3: Verify the build**

Run: `nvm use 20 && npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 4: Manual check**

Run: `nvm use 20 && npm run dev`
Toggle dark mode, visit `http://localhost:3000/discover`.
Expected: filter labels and the "set your city" hint are legible muted gray; the swipe card is a dark surface with legible name/age/bio and correctly tinted skip button; swiping/dragging still works; a resulting match modal still shows the gradient banner clearly against the dark dialog surface.

- [ ] **Step 5: Commit**

```bash
git add app/discover
git commit -m "style: add dark mode variants to discover page"
```

---

### Task 7: Matches + Messages dark styling

**Files:**
- Modify: `app/matches/MatchList.tsx`
- Modify: `app/messages/page.tsx`
- Modify: `app/messages/[matchId]/ThreadView.tsx`

**Interfaces:**
- Consumes: `darkMode: 'class'` (Task 1); dark-aware `Card`/`Button`/`Avatar`/`Input` (Task 2), `EmptyState`/`ProfilePhoto` (Task 3). Builds on Task 1's `withHeader={false}` edit to `ThreadView.tsx` — this task's `ThreadView.tsx` rewrite includes that prop already set.
- Produces: nothing new consumed by later tasks.

- [ ] **Step 1: `app/matches/MatchList.tsx` — add dark variants**

Change:
```tsx
      {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600">{error}</p>}
```
to:
```tsx
      {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-400">{error}</p>}
```
Change:
```tsx
            <h2 className="text-sm font-semibold text-gray-900">
              {match.name}
              {match.age !== null ? `, ${match.age}` : ''}
            </h2>
            <p className="text-xs text-gray-500">Matched {new Date(match.matchedAt).toLocaleDateString()}</p>
```
to:
```tsx
            <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              {match.name}
              {match.age !== null ? `, ${match.age}` : ''}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">Matched {new Date(match.matchedAt).toLocaleDateString()}</p>
```
Change:
```tsx
                className="flex flex-1 items-center justify-center gap-1 rounded-full bg-gray-100 py-2 text-xs font-medium text-gray-700 hover:bg-gray-200"
```
to:
```tsx
                className="flex flex-1 items-center justify-center gap-1 rounded-full bg-gray-100 py-2 text-xs font-medium text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
```
Change:
```tsx
                  <p className="text-xs text-gray-500">Unmatch {match.name}?</p>
```
to:
```tsx
                  <p className="text-xs text-gray-500 dark:text-gray-400">Unmatch {match.name}?</p>
```

- [ ] **Step 2: `app/messages/page.tsx` — add dark variants**

Change:
```tsx
        <div className="flex flex-col divide-y divide-gray-100">
```
to:
```tsx
        <div className="flex flex-col divide-y divide-gray-100 dark:divide-gray-800">
```
Change:
```tsx
              className="flex items-center gap-3 py-3 transition-colors hover:bg-gray-50"
```
to:
```tsx
              className="flex items-center gap-3 py-3 transition-colors hover:bg-gray-50 dark:hover:bg-gray-900"
```
Change:
```tsx
                <h2 className="truncate text-sm font-semibold text-gray-900">{match.name}</h2>
                <p className="truncate text-sm text-gray-500">
                  {match.lastMessage ? match.lastMessage.body : 'Say hello!'}
                </p>
              </div>
              <span className="shrink-0 text-xs text-gray-400">
```
to:
```tsx
                <h2 className="truncate text-sm font-semibold text-gray-900 dark:text-gray-100">{match.name}</h2>
                <p className="truncate text-sm text-gray-500 dark:text-gray-400">
                  {match.lastMessage ? match.lastMessage.body : 'Say hello!'}
                </p>
              </div>
              <span className="shrink-0 text-xs text-gray-400 dark:text-gray-600">
```

- [ ] **Step 3: `app/messages/[matchId]/ThreadView.tsx` — rewrite with dark variants**

Replace the full contents of `app/messages/[matchId]/ThreadView.tsx` with:

```tsx
'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, MessageCircle, Send } from 'lucide-react'
import type { Message } from '@/types/message'
import { listMessages, sendMessage } from './actions'
import { AppShell } from '@/components/shared/AppShell'
import { EmptyState } from '@/components/shared/EmptyState'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const POLL_INTERVAL_MS = 3000
const PAGE_SIZE = 20

export function ThreadView({
  matchId,
  ownUserId,
  otherUserId,
  otherUserName,
  otherUserPhotoPath,
  initialMessages,
}: {
  matchId: string
  ownUserId: string
  otherUserId: string
  otherUserName: string
  otherUserPhotoPath: string | null
  initialMessages: Message[]
}) {
  const [messages, setMessages] = useState(initialMessages)
  const [hasMoreOlder, setHasMoreOlder] = useState(initialMessages.length === PAGE_SIZE)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isGone, setIsGone] = useState(false)
  const lastIdRef = useRef<string | undefined>(initialMessages[initialMessages.length - 1]?.id)
  const bottomRef = useRef<HTMLDivElement>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval>>()

  useEffect(() => {
    bottomRef.current?.scrollIntoView()
  }, [])

  useEffect(() => {
    lastIdRef.current = messages[messages.length - 1]?.id
  }, [messages])

  useEffect(() => {
    intervalRef.current = setInterval(async () => {
      const result = await listMessages(matchId, lastIdRef.current ? { after: lastIdRef.current } : undefined)
      if (result.gone) {
        setIsGone(true)
        clearInterval(intervalRef.current)
        return
      }
      if (result.messages.length > 0) {
        setMessages((current) => [...current, ...result.messages])
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
      }
    }, POLL_INTERVAL_MS)
    return () => clearInterval(intervalRef.current)
  }, [matchId])

  async function handleLoadOlder() {
    const firstId = messages[0]?.id
    if (!firstId) return
    setLoadingOlder(true)
    const result = await listMessages(matchId, { before: firstId })
    if (result.gone) {
      setIsGone(true)
      setLoadingOlder(false)
      return
    }
    setMessages((current) => [...result.messages, ...current])
    setHasMoreOlder(result.messages.length === PAGE_SIZE)
    setLoadingOlder(false)
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = input.trim()
    if (!trimmed || sending) return

    setSending(true)
    const result = await sendMessage(matchId, trimmed)
    setSending(false)

    if (result.gone) {
      setIsGone(true)
      return
    }

    if (!result.message) {
      setError(result.error ?? 'Something went wrong. Please try again.')
      return
    }

    setMessages((current) => [...current, result.message as Message])
    setInput('')
    setError(null)
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  if (isGone) {
    return (
      <AppShell withNav={false} withHeader={false}>
        <EmptyState
          icon={MessageCircle}
          message="This conversation is no longer available."
          action={
            <Link href="/messages" className="text-sm font-medium text-brand">
              Back to messages
            </Link>
          }
        />
      </AppShell>
    )
  }

  return (
    <AppShell withNav={false} withHeader={false}>
      <div className="flex items-center gap-3 border-b border-gray-100 pb-3 dark:border-gray-800">
        <Link href="/messages" aria-label="Back to messages" className="text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <Avatar className="h-10 w-10">
          {otherUserPhotoPath && (
            <AvatarImage
              src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${otherUserId}`}
              alt={`${otherUserName}'s profile photo`}
            />
          )}
          <AvatarFallback>{otherUserName.charAt(0)}</AvatarFallback>
        </Avatar>
        <h1 className="text-base font-semibold text-gray-900 dark:text-gray-100">{otherUserName}</h1>
      </div>

      <div className="flex flex-1 flex-col gap-2 overflow-y-auto py-4">
        {hasMoreOlder && (
          <Button variant="ghost" size="sm" onClick={handleLoadOlder} disabled={loadingOlder} className="mx-auto">
            {loadingOlder ? 'Loading…' : 'Load older messages'}
          </Button>
        )}
        {messages.length === 0 && (
          <p className="py-8 text-center text-sm text-gray-400 dark:text-gray-600">No messages yet. Say hello!</p>
        )}
        {messages.map((message) => (
          <p
            key={message.id}
            className={cn(
              'max-w-[75%] rounded-2xl px-4 py-2 text-sm',
              message.senderId === ownUserId
                ? 'self-end rounded-br-md bg-gradient-to-r from-brand-from to-brand-to text-white'
                : 'self-start rounded-bl-md bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-100'
            )}
          >
            {message.body}
          </p>
        ))}
        <div ref={bottomRef} />
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-400">{error}</p>}

      <form onSubmit={handleSend} className="flex gap-2 border-t border-gray-100 pt-3 dark:border-gray-800">
        <Input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message"
          className="flex-1"
        />
        <Button type="submit" size="icon" disabled={sending || !input.trim()} aria-label="Send">
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </AppShell>
  )
}
```

- [ ] **Step 4: Verify the build**

Run: `nvm use 20 && npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 5: Manual check**

Run: `nvm use 20 && npm run dev`
Toggle dark mode, visit `http://localhost:3000/matches`, `http://localhost:3000/messages`, and a thread.
Expected: match cards, inbox rows, and the thread's header/bubbles/composer are all legible on dark backgrounds; the other user's message bubbles are dark gray with light text, your own gradient bubbles are unchanged.

- [ ] **Step 6: Commit**

```bash
git add app/matches app/messages
git commit -m "style: add dark mode variants to matches and messages pages"
```

---

### Task 8: Notification simulation

**Files:**
- Create: `lib/notifications.ts`
- Create: `lib/notification-actions.ts`
- Create: `components/shared/NotificationWatcher.tsx`
- Modify: `components/shared/AppShell.tsx` (mount the watcher)
- Modify: `app/messages/[matchId]/ThreadView.tsx` (mark self-sent messages)

**Interfaces:**
- Consumes: `MatchSummary` type (`types/match.ts`, unmodified); `apiFetch`/`getAuthCookie` (`lib/api.ts`/`lib/auth-cookie.ts`, unmodified); `useToast` (Task 1); `AppShell` (Task 1, this task's second edit).
- Produces: nothing consumed by later tasks (final task).

- [ ] **Step 1: Create `lib/notifications.ts`**

Pure `localStorage`-backed helpers — no `'use server'`, only ever called from client components.

```ts
import type { MatchSummary } from '@/types/match'

export type NotifSnapshot = {
  matchIds: string[]
  lastMessageAt: Record<string, string>
}

const SENT_MARKER_TTL_MS = 10_000

function snapshotKey(ownUserId: string) {
  return `bambi_notif_seen:${ownUserId}`
}

function sentKey(matchId: string) {
  return `bambi_notif_sent:${matchId}`
}

export function readSnapshot(ownUserId: string): NotifSnapshot | null {
  const raw = localStorage.getItem(snapshotKey(ownUserId))
  if (!raw) return null
  try {
    return JSON.parse(raw) as NotifSnapshot
  } catch {
    return null
  }
}

export function writeSnapshot(ownUserId: string, snapshot: NotifSnapshot) {
  localStorage.setItem(snapshotKey(ownUserId), JSON.stringify(snapshot))
}

export function snapshotFromMatches(matches: MatchSummary[]): NotifSnapshot {
  return {
    matchIds: matches.map((m) => m.matchId),
    lastMessageAt: Object.fromEntries(
      matches.filter((m) => m.lastMessage).map((m) => [m.matchId, m.lastMessage!.createdAt])
    ),
  }
}

export function diffMatches(prev: NotifSnapshot, matches: MatchSummary[]) {
  const newMatches = matches.filter((m) => !prev.matchIds.includes(m.matchId))

  const newMessages = matches.filter((m) => {
    if (!m.lastMessage) return false
    if (!prev.matchIds.includes(m.matchId)) return false
    const storedAt = prev.lastMessageAt[m.matchId]
    return !storedAt || new Date(m.lastMessage.createdAt).getTime() > new Date(storedAt).getTime()
  })

  return { newMatches, newMessages }
}

export function markSentByMe(matchId: string, body: string, createdAt: string) {
  localStorage.setItem(sentKey(matchId), JSON.stringify({ body, createdAt }))
}

export function wasSentByMe(matchId: string, body: string, createdAt: string): boolean {
  const raw = localStorage.getItem(sentKey(matchId))
  if (!raw) return false
  try {
    const marker = JSON.parse(raw) as { body: string; createdAt: string }
    if (marker.body !== body) return false
    return Math.abs(new Date(marker.createdAt).getTime() - new Date(createdAt).getTime()) < SENT_MARKER_TTL_MS
  } catch {
    return false
  }
}
```

- [ ] **Step 2: Create `lib/notification-actions.ts`**

```ts
'use server'

import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { MatchSummary } from '@/types/match'

export async function getNotificationFeed(): Promise<{ ownUserId: string; matches: MatchSummary[] } | null> {
  const token = getAuthCookie()
  if (!token) return null

  const [matchesResult, ownResult] = await Promise.all([
    apiFetch<MatchSummary[]>('/matches', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }),
    apiFetch<{ id: string }>('/profiles/me', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }),
  ])

  if (!matchesResult.ok || !ownResult.ok) return null

  return { ownUserId: ownResult.data.id, matches: matchesResult.data }
}
```

This intentionally returns `null` (instead of redirecting) on any auth/fetch failure — it's called from a background poll, and redirecting the user away from whatever page they're reading would be a bad surprise. `middleware.ts` already guards page access; a `null` here just means "skip this tick."

- [ ] **Step 3: Create `components/shared/NotificationWatcher.tsx`**

```tsx
'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { Heart, MessageCircle } from 'lucide-react'
import { getNotificationFeed } from '@/lib/notification-actions'
import { readSnapshot, writeSnapshot, snapshotFromMatches, diffMatches, wasSentByMe } from '@/lib/notifications'
import { useToast } from './ToastProvider'

const POLL_INTERVAL_MS = 5000

export function NotificationWatcher() {
  const pathname = usePathname()
  const pathnameRef = useRef(pathname)
  const { push } = useToast()

  useEffect(() => {
    pathnameRef.current = pathname
  }, [pathname])

  useEffect(() => {
    const interval = setInterval(async () => {
      const feed = await getNotificationFeed()
      if (!feed) return

      const prev = readSnapshot(feed.ownUserId)
      if (!prev) {
        writeSnapshot(feed.ownUserId, snapshotFromMatches(feed.matches))
        return
      }

      const { newMatches, newMessages } = diffMatches(prev, feed.matches)

      newMatches.forEach((match) => {
        push({
          icon: Heart,
          title: `You matched with ${match.name}!`,
          href: '/matches',
        })
      })

      newMessages
        .filter((match) => pathnameRef.current !== `/messages/${match.matchId}`)
        .filter((match) => !wasSentByMe(match.matchId, match.lastMessage!.body, match.lastMessage!.createdAt))
        .forEach((match) => {
          push({
            icon: MessageCircle,
            title: match.name,
            description: match.lastMessage!.body,
            href: `/messages/${match.matchId}`,
          })
        })

      writeSnapshot(feed.ownUserId, snapshotFromMatches(feed.matches))
    }, POLL_INTERVAL_MS)

    return () => clearInterval(interval)
  }, [])

  return null
}
```

The very first tick for a given `ownUserId` (no stored snapshot yet) only establishes the baseline and never toasts — otherwise every existing match/message would toast the moment the app first loads in a fresh browser.

- [ ] **Step 4: Mount the watcher in `components/shared/AppShell.tsx`**

Add the import:
```tsx
import { NotificationWatcher } from './NotificationWatcher'
```
and render it unconditionally (regardless of `withHeader`/`withNav`) right before the scrollable content `<div>`:
```tsx
    <div className="flex h-dvh flex-col overflow-hidden bg-white dark:bg-gray-950">
      <NotificationWatcher />
      <div className={cn('mx-auto flex w-full max-w-md flex-1 flex-col overflow-y-auto px-4 pt-6', withNav ? 'pb-28' : 'pb-6')}>
```

- [ ] **Step 5: Mark self-sent messages in `app/messages/[matchId]/ThreadView.tsx`**

Add the import:
```tsx
import { markSentByMe } from '@/lib/notifications'
```
and in `handleSend`, right after a successful send (after `setMessages((current) => [...current, result.message as Message])`), add:
```tsx
    markSentByMe(matchId, result.message.body, result.message.createdAt)
```
so the full success branch reads:
```tsx
    setMessages((current) => [...current, result.message as Message])
    markSentByMe(matchId, result.message.body, result.message.createdAt)
    setInput('')
    setError(null)
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
```

- [ ] **Step 6: Verify the build**

Run: `nvm use 20 && npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 7: Manual check — notification flow**

Run: `nvm use 20 && npm run dev`. Open two browser sessions (e.g. one normal window, one private/incognito) logged in as two different accounts that don't already have a match.
1. In session A, swipe right on session B's profile on `/discover`; then in session B, swipe right on session A's profile.
2. Within 5s, whichever session is *not* currently on `/discover` (e.g. sitting on `/profile`) should show a "You matched with {name}!" toast that navigates to `/matches` on click.
3. Open the new thread from session A and send a message. Session A should **not** see a toast for its own message (check by staying on `/profile` in session A after sending — no toast should appear for that outgoing message).
4. Session B, sitting on `/messages` (not the thread itself), should see a "{name}: {message body}" toast within 5s that navigates to the thread on click.
5. Open the same thread in session B (so `pathname` matches `/messages/<matchId>`) and have session A send another message — session B should see the message arrive via the existing in-thread poll but **no** toast should fire while the thread is open.

- [ ] **Step 8: Manual check — full dark-mode click-through**

With dark mode toggled on, at a 375px viewport width in dev tools, click through every route in order: `/` → `/signup` → `/login` → `/discover` (swipe once) → `/matches` → `/messages` → a thread → `/profile` → `/profile/edit`.
Expected: no horizontal scrollbar on any page, no console errors, no unstyled (white-on-white or black-on-black) text anywhere, `BottomNav` present and correctly highlighting the active tab on `/discover`/`/matches`/`/messages`/`/profile` (absent on `/`, `/login`, `/signup`, and the thread page), and the header/toggle present on every `AppShell` page except the thread.

- [ ] **Step 9: Commit**

```bash
git add lib/notifications.ts lib/notification-actions.ts components/shared/NotificationWatcher.tsx components/shared/AppShell.tsx app/messages/[matchId]/ThreadView.tsx
git commit -m "feat: add toast simulation for new matches and messages"
```
