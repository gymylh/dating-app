# Visual Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the entire existing frontend (landing, auth, profile, discover, matches, messages) into a modern dating-app look using Tailwind CSS + hand-authored shadcn/ui-style primitives, with zero changes to data-fetching, Server Actions, or business logic.

**Architecture:** Bottom-up: install Tailwind + fonts/icons (Task 1) → build reusable UI primitives (Task 2) → build app-specific shared components (Task 3) → restyle each page/feature area against those primitives (Tasks 4-9), one self-contained area per task.

**Tech Stack:** Next.js 14 (existing), Tailwind CSS 3, hand-authored shadcn/ui-style components (no CLI — files written directly to avoid the shadcn CLI's Node ≥18 floor colliding with this repo's default Node version), Radix UI primitives (`@radix-ui/react-avatar`, `@radix-ui/react-dialog`) for the two components that need real accessible behavior (avatar image-fallback, modal focus-trap), `class-variance-authority` + `clsx` + `tailwind-merge` for variant styling, `lucide-react` for icons, `next/font/google` (Poppins).

## Global Constraints

- **Node version:** this machine's default Node is v16.20.2, but Tailwind/PostCSS tooling and several packages below require Node ≥18. Before Task 1's install step, run `nvm use 20` (v18.20.8 and v20.20.2 are already installed via nvm on this machine per `nvm ls`). Re-run `nvm use 20` at the start of every task's terminal session — it does not persist across new shells.
- **No logic changes:** no task may modify any `actions.ts`, `lib/*.ts`, `types/*.ts`, or `middleware.ts` file, or change any state variable, effect, fetch call, or polling interval in a component. Only JSX markup, `className` values, and net-new presentational files are in scope.
- **No automated tests:** this repo has no test runner (`package.json` scripts are only `dev`/`build`/`start`/`lint`), consistent with all prior sub-project specs (manual QA only). Every task's verification step is `npm run build` + `npm run lint` (must exit 0) plus a concrete manual check in the dev server — not a placeholder, an exact URL and an exact visual/behavioral thing to confirm.
- **Brand tokens:** gradient from `#FF5864` (coral) to `#FF8A5B` (orange), exposed as Tailwind colors `brand-from`/`brand-to`/`brand` (DEFAULT = `#FF5864`). Font is Poppins via `next/font/google`. Radius skews round (`rounded-xl`/`rounded-2xl`/`rounded-full`). No dark mode, no framer-motion — CSS/Tailwind transitions only.
- **Mobile-first shell:** authenticated pages are wrapped in a shared `AppShell` capped at `max-w-md`, with a fixed `BottomNav` (Discover/Matches/Messages/Profile tabs) except on the message-thread page, which hides the nav.
- **Transient intermediate state is expected:** Task 1 deletes all of `app/globals.css`'s hand-written classes. Pages not yet rewritten by a later task will render unstyled (plain HTML) until their task lands — this is fine and expected mid-plan, not a regression to chase down.

---

### Task 1: Tailwind, PostCSS, and font setup

**Files:**
- Create: `tailwind.config.ts`
- Create: `postcss.config.js`
- Modify: `app/globals.css` (replace entire contents)
- Modify: `app/layout.tsx`
- Modify: `package.json` (new devDependencies)

**Interfaces:**
- Consumes: nothing (first task).
- Produces: Tailwind theme tokens used by every later task — colors `brand`, `brand-from`, `brand-to` (hex `#FF5864`/`#FF5864`/`#FF8A5B`), `boxShadow.soft`, `fontFamily.sans` (Poppins). `app/layout.tsx` applies `font-sans bg-white text-gray-900 antialiased` to `<body>`.

- [ ] **Step 1: Switch to a Node version that supports the new tooling**

Run: `nvm use 20`
Expected: prints `Now using node v20.20.2` (or similar) — confirm with `node -v` showing `v20.x`.

- [ ] **Step 2: Install Tailwind and its plugin**

Run:
```bash
npm install -D tailwindcss postcss autoprefixer tailwindcss-animate
```
Expected: exits 0, `package.json` `devDependencies` gains `tailwindcss`, `postcss`, `autoprefixer`, `tailwindcss-animate`.

- [ ] **Step 3: Create `tailwind.config.ts`**

```ts
import type { Config } from 'tailwindcss'

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#FF5864',
          from: '#FF5864',
          to: '#FF8A5B',
        },
      },
      fontFamily: {
        sans: ['var(--font-poppins)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 30px -10px rgba(255, 88, 100, 0.25)',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
} satisfies Config
```

- [ ] **Step 4: Create `postcss.config.js`**

```js
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
```

- [ ] **Step 5: Replace `app/globals.css`**

Delete every existing rule in the file and replace the entire contents with:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  body {
    @apply bg-white text-gray-900 antialiased;
  }
}
```

- [ ] **Step 6: Add Poppins and apply base typography in `app/layout.tsx`**

Replace the full contents of `app/layout.tsx` with:

```tsx
import type { Metadata } from 'next'
import { Poppins } from 'next/font/google'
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

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={poppins.variable}>
      <body className="font-sans">{children}</body>
    </html>
  )
}
```

- [ ] **Step 7: Verify the build**

Run: `npm run build`
Expected: exits 0, no Tailwind/PostCSS/font errors. (Pages will render unstyled — expected per Global Constraints; this step only confirms the toolchain compiles.)

- [ ] **Step 8: Verify lint**

Run: `npm run lint`
Expected: exits 0, no errors.

- [ ] **Step 9: Commit**

```bash
git add tailwind.config.ts postcss.config.js app/globals.css app/layout.tsx package.json package-lock.json
git commit -m "chore: install Tailwind CSS and Poppins font"
```

---

### Task 2: UI primitives (`components/ui/`)

**Files:**
- Create: `lib/utils.ts`
- Create: `components/ui/button.tsx`
- Create: `components/ui/input.tsx`
- Create: `components/ui/textarea.tsx`
- Create: `components/ui/select.tsx`
- Create: `components/ui/card.tsx`
- Create: `components/ui/avatar.tsx`
- Create: `components/ui/dialog.tsx`
- Modify: `package.json` (new dependencies)

**Interfaces:**
- Consumes: `brand`/`brand-from`/`brand-to` colors and `shadow-soft` from Task 1's `tailwind.config.ts`.
- Produces: `cn(...inputs: ClassValue[]): string` from `lib/utils.ts`; `Button`/`buttonVariants` (variants: `default`/`outline`/`ghost`/`danger`, sizes: `default`/`sm`/`icon`) from `components/ui/button.tsx`; `Input` from `components/ui/input.tsx`; `Textarea` from `components/ui/textarea.tsx`; `Select` from `components/ui/select.tsx` (a styled native `<select>`, not a Radix dropdown — no keyboard/positioning logic needed for a plain city picker); `Card` from `components/ui/card.tsx`; `Avatar`/`AvatarImage`/`AvatarFallback` from `components/ui/avatar.tsx`; `Dialog`/`DialogTrigger`/`DialogContent`/`DialogClose` from `components/ui/dialog.tsx`. All are consumed by Tasks 3, 5, 6, 7, 8, 9.

- [ ] **Step 1: Install primitive dependencies**

Run:
```bash
npm install class-variance-authority clsx tailwind-merge lucide-react @radix-ui/react-avatar @radix-ui/react-dialog
```
Expected: exits 0.

- [ ] **Step 2: Create `lib/utils.ts`**

```ts
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

- [ ] **Step 3: Create `components/ui/button.tsx`**

```tsx
import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
  {
    variants: {
      variant: {
        default: 'bg-gradient-to-r from-brand-from to-brand-to text-white shadow-soft hover:brightness-105',
        outline: 'border border-gray-300 bg-white text-gray-900 hover:bg-gray-50',
        ghost: 'text-gray-700 hover:bg-gray-100',
        danger: 'border border-red-300 text-red-600 hover:bg-red-50',
      },
      size: {
        default: 'h-11 px-6',
        sm: 'h-9 px-4 text-sm',
        icon: 'h-11 w-11',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  )
)
Button.displayName = 'Button'

export { Button, buttonVariants }
```

- [ ] **Step 4: Create `components/ui/input.tsx`**

```tsx
import * as React from 'react'
import { cn } from '@/lib/utils'

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>

const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'flex h-11 w-full rounded-xl border border-gray-300 bg-white px-4 text-sm text-gray-900 placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50',
      className
    )}
    {...props}
  />
))
Input.displayName = 'Input'

export { Input }
```

- [ ] **Step 5: Create `components/ui/textarea.tsx`**

```tsx
import * as React from 'react'
import { cn } from '@/lib/utils'

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'flex min-h-[96px] w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50',
      className
    )}
    {...props}
  />
))
Textarea.displayName = 'Textarea'

export { Textarea }
```

- [ ] **Step 6: Create `components/ui/select.tsx`**

```tsx
import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement>

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(({ className, children, ...props }, ref) => (
  <div className="relative">
    <select
      ref={ref}
      className={cn(
        'flex h-11 w-full appearance-none rounded-xl border border-gray-300 bg-white px-4 pr-10 text-sm text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    >
      {children}
    </select>
    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
  </div>
))
Select.displayName = 'Select'

export { Select }
```

- [ ] **Step 7: Create `components/ui/card.tsx`**

```tsx
import * as React from 'react'
import { cn } from '@/lib/utils'

const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('rounded-2xl border border-gray-100 bg-white shadow-soft', className)} {...props} />
  )
)
Card.displayName = 'Card'

export { Card }
```

- [ ] **Step 8: Create `components/ui/avatar.tsx`**

```tsx
'use client'

import * as React from 'react'
import * as AvatarPrimitive from '@radix-ui/react-avatar'
import { cn } from '@/lib/utils'

const Avatar = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Root
    ref={ref}
    className={cn('relative flex h-16 w-16 shrink-0 overflow-hidden rounded-full bg-gray-100', className)}
    {...props}
  />
))
Avatar.displayName = 'Avatar'

const AvatarImage = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Image>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Image>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Image ref={ref} className={cn('aspect-square h-full w-full object-cover', className)} {...props} />
))
AvatarImage.displayName = 'AvatarImage'

const AvatarFallback = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Fallback>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Fallback>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Fallback
    ref={ref}
    className={cn('flex h-full w-full items-center justify-center bg-gray-100 text-sm font-medium text-gray-500', className)}
    {...props}
  />
))
AvatarFallback.displayName = 'AvatarFallback'

export { Avatar, AvatarImage, AvatarFallback }
```

- [ ] **Step 9: Create `components/ui/dialog.tsx`**

```tsx
'use client'

import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

const Dialog = DialogPrimitive.Root
const DialogTrigger = DialogPrimitive.Trigger
const DialogClose = DialogPrimitive.Close

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0',
      className
    )}
    {...props}
  />
))
DialogOverlay.displayName = 'DialogOverlay'

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        'fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-soft data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
        className
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close className="absolute right-4 top-4 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
))
DialogContent.displayName = 'DialogContent'

export { Dialog, DialogTrigger, DialogContent, DialogClose }
```

- [ ] **Step 10: Verify the build**

Run: `npm run build && npm run lint`
Expected: both exit 0. (These files aren't imported anywhere yet, so this only confirms they compile in isolation via Next's type-check.)

- [ ] **Step 11: Commit**

```bash
git add lib/utils.ts components/ui package.json package-lock.json
git commit -m "feat: add shadcn-style UI primitives (Button, Input, Card, Avatar, Dialog, etc.)"
```

---

### Task 3: Shared app components (`components/shared/`)

**Files:**
- Create: `components/shared/EmptyState.tsx`
- Create: `components/shared/BottomNav.tsx`
- Create: `components/shared/AppShell.tsx`

**Interfaces:**
- Consumes: `cn` from `lib/utils` (Task 2); lucide-react icons (installed Task 2).
- Produces: `EmptyState({ icon, message, action? }: { icon: LucideIcon; message: string; action?: React.ReactNode })`; `BottomNav()` (no props, renders fixed bottom tab bar); `AppShell({ children, withNav = true }: { children: React.ReactNode; withNav?: boolean })`. All three are consumed by Tasks 6, 7, 8, 9 (`AppShell`/`EmptyState`) — `BottomNav` is consumed only by `AppShell` itself, no page imports it directly.

- [ ] **Step 1: Create `components/shared/EmptyState.tsx`**

```tsx
import type { LucideIcon } from 'lucide-react'

export function EmptyState({
  icon: Icon,
  message,
  action,
}: {
  icon: LucideIcon
  message: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center text-gray-500">
      <Icon className="h-10 w-10 text-gray-300" />
      <p className="max-w-xs text-sm">{message}</p>
      {action}
    </div>
  )
}
```

- [ ] **Step 2: Create `components/shared/BottomNav.tsx`**

```tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Flame, Heart, MessageCircle, User } from 'lucide-react'
import { cn } from '@/lib/utils'

const TABS = [
  { href: '/discover', label: 'Discover', icon: Flame },
  { href: '/matches', label: 'Matches', icon: Heart },
  { href: '/messages', label: 'Messages', icon: MessageCircle },
  { href: '/profile', label: 'Profile', icon: User },
]

export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-md items-center justify-between px-6 py-2">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`)
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-xs font-medium transition-colors',
                active ? 'text-brand' : 'text-gray-400 hover:text-gray-600'
              )}
            >
              <Icon className="h-5 w-5" />
              {label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
```

- [ ] **Step 3: Create `components/shared/AppShell.tsx`**

```tsx
import { cn } from '@/lib/utils'
import { BottomNav } from './BottomNav'

export function AppShell({
  children,
  withNav = true,
}: {
  children: React.ReactNode
  withNav?: boolean
}) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <div className={cn('mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-6', withNav ? 'pb-28' : 'pb-6')}>
        {children}
      </div>
      {withNav && <BottomNav />}
    </div>
  )
}
```

- [ ] **Step 4: Verify the build**

Run: `npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 5: Commit**

```bash
git add components/shared
git commit -m "feat: add AppShell, BottomNav, EmptyState shared components"
```

---

### Task 4: Landing page

**Files:**
- Modify: `components/landing/Hero.tsx`
- Modify: `components/landing/About.tsx`
- Modify: `components/landing/Footer.tsx`

**Interfaces:**
- Consumes: `brand`/`brand-from`/`brand-to` colors (Task 1). No shared components needed — landing page has no `BottomNav`.
- Produces: nothing consumed by later tasks (`app/page.tsx` already composes these three and needs no changes).

- [ ] **Step 1: Rewrite `components/landing/Hero.tsx`**

```tsx
export function Hero() {
  return (
    <section className="bg-gradient-to-br from-brand-from to-brand-to px-6 py-24 text-center text-white">
      <h1 className="text-5xl font-bold tracking-tight">Bambi</h1>
      <p className="mt-4 text-lg text-white/90">Find your match, one swipe at a time.</p>
      <a
        href="/signup"
        className="mt-8 inline-block rounded-full bg-white px-8 py-3 font-semibold text-brand shadow-soft transition-transform hover:scale-105"
      >
        Get Started
      </a>
    </section>
  )
}
```

- [ ] **Step 2: Rewrite `components/landing/About.tsx`**

```tsx
export function About() {
  return (
    <section className="mx-auto max-w-xl px-6 py-16 text-center">
      <h2 className="text-2xl font-semibold text-gray-900">About Bambi</h2>
      <p className="mt-4 text-gray-600">
        Bambi helps you meet new people nearby, chat once you match, and find real connections — all from your
        browser.
      </p>
    </section>
  )
}
```

- [ ] **Step 3: Rewrite `components/landing/Footer.tsx`**

```tsx
export function Footer() {
  return (
    <footer className="py-8 text-center text-sm text-gray-400">
      <p>&copy; {new Date().getFullYear()} Bambi</p>
    </footer>
  )
}
```

- [ ] **Step 4: Verify the build**

Run: `npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 5: Manual check**

Run: `nvm use 20 && npm run dev`
Visit `http://localhost:3000/`.
Expected: full-bleed coral-to-orange gradient hero with "Bambi" heading and white pill "Get Started" button that scales slightly on hover; About section centered below; footer at the bottom with the current year.

- [ ] **Step 6: Commit**

```bash
git add components/landing
git commit -m "style: restyle landing page with Tailwind gradient hero"
```

---

### Task 5: Auth pages (login, signup)

**Files:**
- Modify: `app/login/page.tsx`
- Modify: `app/signup/page.tsx`

**Interfaces:**
- Consumes: `Button` from `components/ui/button` (Task 2), `Input`/`Textarea` from `components/ui/input`/`textarea` (Task 2).
- Produces: nothing consumed by later tasks.

- [ ] **Step 1: Rewrite `app/login/page.tsx`**

```tsx
'use client'

import Link from 'next/link'
import { useFormState, useFormStatus } from 'react-dom'
import { login, type LoginState } from './actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'

const initialState: LoginState = { error: null }

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? 'Logging in…' : 'Log in'}
    </Button>
  )
}

export default function LoginPage() {
  const [state, formAction] = useFormState(login, initialState)

  return (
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
          <Link href="/signup" className="font-medium text-brand">
            Sign up
          </Link>
        </p>
      </Card>
    </main>
  )
}
```

- [ ] **Step 2: Rewrite `app/signup/page.tsx`**

```tsx
'use client'

import { useFormState, useFormStatus } from 'react-dom'
import { signup, type SignupState } from './actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card } from '@/components/ui/card'

const initialState: SignupState = { error: null }

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? 'Creating account…' : 'Sign up'}
    </Button>
  )
}

export default function SignupPage() {
  const [state, formAction] = useFormState(signup, initialState)

  return (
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
          <SubmitButton />
        </form>
      </Card>
    </main>
  )
}
```

- [ ] **Step 3: Verify the build**

Run: `npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 4: Manual check**

Run: `nvm use 20 && npm run dev`
Visit `http://localhost:3000/signup`, then `http://localhost:3000/login`.
Expected: both render a centered white card on a faint gradient backdrop, with rounded inputs, a gradient submit button that shows "Creating account…"/"Logging in…" and disables while pending, and a red-tinted banner if you submit invalid credentials on login.

- [ ] **Step 5: Commit**

```bash
git add app/login/page.tsx app/signup/page.tsx
git commit -m "style: restyle login and signup pages with Tailwind cards"
```

---

### Task 6: Profile pages

**Files:**
- Modify: `app/profile/page.tsx`
- Modify: `app/profile/edit/EditProfileForm.tsx`

**Interfaces:**
- Consumes: `AppShell` (Task 3); `Avatar`/`AvatarImage`/`AvatarFallback`, `Card`, `Button`/`buttonVariants`, `Input`, `Textarea`, `Select` (Task 2); `cn` (Task 2).
- Produces: nothing consumed by later tasks.

- [ ] **Step 1: Rewrite `app/profile/page.tsx`**

```tsx
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { Profile } from '@/types/profile'
import { logout } from './actions'
import { AppShell } from '@/components/shared/AppShell'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export default async function ProfilePage() {
  const token = getAuthCookie()

  if (!token) {
    redirect('/login')
  }

  const result = await apiFetch<Profile>('/profiles/me', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })

  if (!result.ok) {
    redirect('/login')
  }

  const profile = result.data
  const photoUrl = `${process.env.NEXT_PUBLIC_API_URL}/photos/${profile.id}`

  return (
    <AppShell>
      <Card className="flex flex-col items-center gap-2 p-8 text-center">
        <Avatar className="h-28 w-28">
          <AvatarImage src={photoUrl} alt={`${profile.name}'s profile photo`} />
          <AvatarFallback>{profile.name.charAt(0)}</AvatarFallback>
        </Avatar>
        <h1 className="mt-2 text-xl font-semibold text-gray-900">{profile.name}</h1>
        <p className="text-sm text-gray-500">Age {profile.age}</p>
        {profile.bio && <p className="text-sm text-gray-600">{profile.bio}</p>}
        {profile.city && <p className="text-sm text-gray-500">{profile.city}</p>}
        <div className="mt-6 flex w-full flex-col gap-2">
          <Link href="/profile/edit" className={cn(buttonVariants({ variant: 'outline' }), 'w-full')}>
            Edit profile
          </Link>
          <form action={logout}>
            <Button type="submit" variant="ghost" className="w-full">
              Log out
            </Button>
          </form>
        </div>
      </Card>
    </AppShell>
  )
}
```

- [ ] **Step 2: Rewrite `app/profile/edit/EditProfileForm.tsx`**

```tsx
'use client'

import { useFormState, useFormStatus } from 'react-dom'
import { CITY_NAMES } from '@/lib/cities'
import type { Profile } from '@/types/profile'
import { updateProfile, type EditProfileState } from './actions'
import { AppShell } from '@/components/shared/AppShell'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'

const initialState: EditProfileState = { error: null }

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? 'Saving…' : 'Save changes'}
    </Button>
  )
}

export function EditProfileForm({ profile }: { profile: Profile }) {
  const [state, formAction] = useFormState(updateProfile, initialState)

  return (
    <AppShell>
      <Card className="p-8">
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
          <SubmitButton />
        </form>
      </Card>
    </AppShell>
  )
}
```

- [ ] **Step 3: Verify the build**

Run: `npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 4: Manual check**

Run: `nvm use 20 && npm run dev`
Log in, visit `http://localhost:3000/profile`, then `http://localhost:3000/profile/edit`.
Expected: profile shows a large circular avatar (or initial-letter fallback if the photo 404s), name/age/bio/city, "Edit profile" outline button, "Log out" ghost button, and the fixed `BottomNav` at the bottom with "Profile" highlighted in brand color. Edit page shows the same form fields in a card, city dropdown has a visible chevron.

- [ ] **Step 5: Commit**

```bash
git add app/profile
git commit -m "style: restyle profile and profile-edit pages with AppShell/Card"
```

---

### Task 7: Discover page (swipe deck)

**Files:**
- Modify: `app/discover/SwipeCard.tsx`
- Modify: `app/discover/SwipeDeck.tsx`

**Interfaces:**
- Consumes: `AppShell`, `EmptyState` (Task 3); `Button`, `Input`, `Dialog`/`DialogContent` (Task 2); `Heart`/`X`/`Search` from `lucide-react`.
- Produces: nothing consumed by later tasks.

- [ ] **Step 1: Rewrite `app/discover/SwipeCard.tsx`**

```tsx
'use client'

import { useRef, useState } from 'react'
import { Heart, X } from 'lucide-react'
import type { Profile } from '@/types/profile'
import { Button } from '@/components/ui/button'

const SWIPE_THRESHOLD_PX = 100

export function SwipeCard({ profile, onSwipe }: { profile: Profile; onSwipe: (liked: boolean) => void }) {
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)
  const startX = useRef(0)

  function handlePointerDown(e: React.PointerEvent) {
    setDragging(true)
    startX.current = e.clientX
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (!dragging) return
    setDragX(e.clientX - startX.current)
  }

  function handlePointerUp(e: React.PointerEvent) {
    if (!dragging) return
    setDragging(false)
    if (dragX > SWIPE_THRESHOLD_PX) {
      onSwipe(true)
    } else if (dragX < -SWIPE_THRESHOLD_PX) {
      onSwipe(false)
    }
    setDragX(0)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const rotation = dragX / 10

  return (
    <div
      className="touch-none select-none overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-soft"
      style={{
        transform: `translateX(${dragX}px) rotate(${rotation}deg)`,
        transition: dragging ? 'none' : 'transform 0.2s',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {profile.photoPath && (
        <img
          src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${profile.id}`}
          alt={`${profile.name}'s profile photo`}
          className="h-80 w-full object-cover"
        />
      )}
      <div className="p-5">
        <h2 className="text-xl font-semibold text-gray-900">
          {profile.name}, {profile.age}
        </h2>
        <p className="mt-2 text-sm text-gray-600">{profile.bio}</p>
        <div className="mt-4 flex justify-center gap-4">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="border-red-300 text-red-500 hover:bg-red-50"
            onClick={() => onSwipe(false)}
            aria-label="Skip"
          >
            <X className="h-5 w-5" />
          </Button>
          <Button type="button" size="icon" onClick={() => onSwipe(true)} aria-label="Like">
            <Heart className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Rewrite `app/discover/SwipeDeck.tsx`**

```tsx
'use client'

import { useRef, useState } from 'react'
import { Search } from 'lucide-react'
import type { QueueFilters } from '@/types/discovery'
import type { Profile } from '@/types/profile'
import { fetchQueue, swipe } from './actions'
import { SwipeCard } from './SwipeCard'
import { AppShell } from '@/components/shared/AppShell'
import { EmptyState } from '@/components/shared/EmptyState'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'

const REFILL_THRESHOLD = 5

export function SwipeDeck({ ownCity, initialQueue }: { ownCity: string | null; initialQueue: Profile[] }) {
  const [queue, setQueue] = useState(initialQueue)
  const [minAge, setMinAge] = useState('')
  const [maxAge, setMaxAge] = useState('')
  const [maxDistanceKm, setMaxDistanceKm] = useState('')
  const [matchName, setMatchName] = useState<string | null>(null)
  const [isApplying, setIsApplying] = useState(false)
  const requestIdRef = useRef(0)

  function currentFilters(): QueueFilters {
    return {
      minAge: minAge ? Number(minAge) : undefined,
      maxAge: maxAge ? Number(maxAge) : undefined,
      maxDistanceKm: maxDistanceKm ? Number(maxDistanceKm) : undefined,
    }
  }

  async function applyFilters() {
    setIsApplying(true)
    const requestId = ++requestIdRef.current
    const next = await fetchQueue(currentFilters())
    if (requestIdRef.current === requestId) {
      setQueue(next)
    }
    setIsApplying(false)
  }

  async function handleSwipe(target: Profile, liked: boolean) {
    const remaining = queue.filter((p) => p.id !== target.id)
    setQueue(remaining)

    const result = await swipe(target.id, liked)
    if (result.matched) {
      setMatchName(target.name)
    }

    if (remaining.length < REFILL_THRESHOLD) {
      const requestId = requestIdRef.current
      const more = await fetchQueue(currentFilters())
      if (requestIdRef.current === requestId) {
        setQueue((current) => {
          const currentIds = new Set(current.map((p) => p.id))
          return [...current, ...more.filter((p) => !currentIds.has(p.id))]
        })
      }
    }
  }

  const top = queue[0]

  return (
    <AppShell>
      <form
        className="flex flex-wrap items-end justify-center gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          applyFilters()
        }}
      >
        <label className="flex flex-col gap-1 text-xs font-medium text-gray-600">
          Min age
          <Input
            type="number"
            min={18}
            value={minAge}
            onChange={(e) => setMinAge(e.target.value)}
            className="h-9 w-20"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-gray-600">
          Max age
          <Input
            type="number"
            min={18}
            value={maxAge}
            onChange={(e) => setMaxAge(e.target.value)}
            className="h-9 w-20"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-gray-600">
          Max distance (km)
          <Input
            type="number"
            min={1}
            value={maxDistanceKm}
            onChange={(e) => setMaxDistanceKm(e.target.value)}
            disabled={!ownCity}
            className="h-9 w-24"
          />
        </label>
        <Button type="submit" size="icon" disabled={isApplying} aria-label="Apply filters">
          <Search className="h-4 w-4" />
        </Button>
      </form>
      {!ownCity && (
        <p className="mt-2 text-center text-xs text-gray-400">Set your city in your profile to filter by distance.</p>
      )}

      <div className="mt-6">
        {top ? (
          <SwipeCard profile={top} onSwipe={(liked) => handleSwipe(top, liked)} />
        ) : (
          <EmptyState icon={Search} message="No more profiles. Try loosening your filters." />
        )}
      </div>

      <Dialog open={matchName !== null} onOpenChange={(open) => !open && setMatchName(null)}>
        <DialogContent>
          <div className="rounded-2xl bg-gradient-to-br from-brand-from to-brand-to p-6 text-center text-white">
            <h2 className="text-2xl font-bold">It&apos;s a match!</h2>
            <p className="mt-2 text-white/90">You and {matchName} liked each other.</p>
          </div>
          <Button className="mt-4 w-full" onClick={() => setMatchName(null)}>
            Keep swiping
          </Button>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}
```

- [ ] **Step 3: Verify the build**

Run: `npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 4: Manual check**

Run: `nvm use 20 && npm run dev`
Visit `http://localhost:3000/discover`.
Expected: filters row with compact age/distance inputs and a circular search-icon submit button; swipe card has a shadow and large rounded corners with circular red-outline "Skip" (X) and gradient "Like" (heart) buttons; dragging the card left/right still rotates and translates it and releasing past the threshold still swipes; liking a profile that likes you back opens a centered modal with a gradient "It's a match!" header and a close (X) button in the corner.

- [ ] **Step 5: Commit**

```bash
git add app/discover
git commit -m "style: restyle discover swipe deck with Tailwind and Dialog match modal"
```

---

### Task 8: Matches page

**Files:**
- Modify: `app/matches/page.tsx`
- Modify: `app/matches/MatchList.tsx`

**Interfaces:**
- Consumes: `AppShell`, `EmptyState` (Task 3); `Card`, `Button` (Task 2); `Heart`/`MessageCircle` from `lucide-react`.
- Produces: nothing consumed by later tasks.

- [ ] **Step 1: Rewrite `app/matches/page.tsx`**

```tsx
import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { MatchSummary } from '@/types/match'
import { MatchList } from './MatchList'
import { AppShell } from '@/components/shared/AppShell'

export default async function MatchesPage() {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const result = await apiFetch<MatchSummary[]>('/matches', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })

  return (
    <AppShell>
      <MatchList initialMatches={result.ok ? result.data : []} />
    </AppShell>
  )
}
```

- [ ] **Step 2: Rewrite `app/matches/MatchList.tsx`**

```tsx
'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Heart, MessageCircle } from 'lucide-react'
import type { MatchSummary } from '@/types/match'
import { unmatch } from './actions'
import { EmptyState } from '@/components/shared/EmptyState'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export function MatchList({ initialMatches }: { initialMatches: MatchSummary[] }) {
  const [matches, setMatches] = useState(initialMatches)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleUnmatch(matchId: string) {
    const result = await unmatch(matchId)
    if (result.error) {
      setError(result.error)
      return
    }
    setMatches((current) => current.filter((m) => m.matchId !== matchId))
    setConfirmingId(null)
  }

  if (matches.length === 0) {
    return <EmptyState icon={Heart} message="No matches yet. Go swipe on the Discover page!" />
  }

  return (
    <div>
      {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600">{error}</p>}
      <div className="grid grid-cols-2 gap-4">
        {matches.map((match) => (
          <Card key={match.matchId} className="flex flex-col items-center gap-2 p-4 text-center">
            {match.photoPath && (
              <img
                src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${match.userId}`}
                alt={`${match.name}'s profile photo`}
                className="h-32 w-full rounded-xl object-cover"
              />
            )}
            <h2 className="text-sm font-semibold text-gray-900">
              {match.name}
              {match.age !== null ? `, ${match.age}` : ''}
            </h2>
            <p className="text-xs text-gray-500">Matched {new Date(match.matchedAt).toLocaleDateString()}</p>
            <div className="mt-2 flex w-full gap-2">
              <Link
                href={`/messages/${match.matchId}`}
                className="flex flex-1 items-center justify-center gap-1 rounded-full bg-gray-100 py-2 text-xs font-medium text-gray-700 hover:bg-gray-200"
              >
                <MessageCircle className="h-4 w-4" /> Message
              </Link>
              {confirmingId === match.matchId ? (
                <div className="flex flex-1 flex-col gap-1">
                  <p className="text-xs text-gray-500">Unmatch {match.name}?</p>
                  <div className="flex gap-1">
                    <Button size="sm" variant="danger" className="flex-1" onClick={() => handleUnmatch(match.matchId)}>
                      Yes
                    </Button>
                    <Button size="sm" variant="ghost" className="flex-1" onClick={() => setConfirmingId(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setConfirmingId(match.matchId)}
                >
                  Unmatch
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Verify the build**

Run: `npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 4: Manual check**

Run: `nvm use 20 && npm run dev`
Visit `http://localhost:3000/matches`.
Expected: a 2-column grid of cards, each with a photo, name/age, matched date, a pill "Message" link, and an "Unmatch" button that swaps to "Yes"/"Cancel" when clicked; empty state (no matches) shows a centered heart icon and message instead of the grid.

- [ ] **Step 5: Commit**

```bash
git add app/matches
git commit -m "style: restyle matches page with Tailwind card grid"
```

---

### Task 9: Messages pages (inbox, thread)

**Files:**
- Modify: `app/messages/page.tsx`
- Modify: `app/messages/[matchId]/page.tsx`
- Modify: `app/messages/[matchId]/ThreadView.tsx`

**Interfaces:**
- Consumes: `AppShell`, `EmptyState` (Task 3); `Avatar`/`AvatarImage`/`AvatarFallback`, `Input`, `Button`, `cn` (Task 2); `MessageCircle`/`ArrowLeft`/`Send` from `lucide-react`.
- Produces: nothing (final task).

- [ ] **Step 1: Rewrite `app/messages/page.tsx`**

```tsx
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { MessageCircle } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { MatchSummary } from '@/types/match'
import { AppShell } from '@/components/shared/AppShell'
import { EmptyState } from '@/components/shared/EmptyState'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'

export default async function MessagesPage() {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const result = await apiFetch<MatchSummary[]>('/matches', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })

  const matches = result.ok ? result.data : []
  const sorted = [...matches].sort((a, b) => {
    const aTime = new Date(a.lastMessage?.createdAt ?? a.matchedAt).getTime()
    const bTime = new Date(b.lastMessage?.createdAt ?? b.matchedAt).getTime()
    return bTime - aTime
  })

  return (
    <AppShell>
      {sorted.length === 0 ? (
        <EmptyState icon={MessageCircle} message="No matches yet. Go swipe on the Discover page!" />
      ) : (
        <div className="flex flex-col divide-y divide-gray-100">
          {sorted.map((match) => (
            <Link
              key={match.matchId}
              href={`/messages/${match.matchId}`}
              className="flex items-center gap-3 py-3 transition-colors hover:bg-gray-50"
            >
              <Avatar className="h-12 w-12">
                <AvatarImage
                  src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${match.userId}`}
                  alt={`${match.name}'s profile photo`}
                />
                <AvatarFallback>{match.name.charAt(0)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-semibold text-gray-900">{match.name}</h2>
                <p className="truncate text-sm text-gray-500">
                  {match.lastMessage ? match.lastMessage.body : 'Say hello!'}
                </p>
              </div>
              <span className="shrink-0 text-xs text-gray-400">
                {new Date(match.lastMessage?.createdAt ?? match.matchedAt).toLocaleDateString()}
              </span>
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  )
}
```

- [ ] **Step 2: Rewrite `app/messages/[matchId]/page.tsx`**

```tsx
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { MessageCircle } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { MatchSummary } from '@/types/match'
import type { Message } from '@/types/message'
import type { Profile } from '@/types/profile'
import { ThreadView } from './ThreadView'
import { AppShell } from '@/components/shared/AppShell'
import { EmptyState } from '@/components/shared/EmptyState'

export default async function ThreadPage({ params }: { params: { matchId: string } }) {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const [matchesResult, messagesResult, ownResult] = await Promise.all([
    apiFetch<MatchSummary[]>('/matches', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }),
    apiFetch<Message[]>(`/matches/${params.matchId}/messages`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }),
    apiFetch<Profile>('/profiles/me', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }),
  ])

  const match = matchesResult.ok ? matchesResult.data.find((m) => m.matchId === params.matchId) : undefined

  if (!match || !messagesResult.ok || !ownResult.ok) {
    return (
      <AppShell withNav={false}>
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
    <ThreadView
      matchId={params.matchId}
      ownUserId={ownResult.data.id}
      otherUserId={match.userId}
      otherUserName={match.name}
      otherUserPhotoPath={match.photoPath}
      initialMessages={messagesResult.data}
    />
  )
}
```

- [ ] **Step 3: Rewrite `app/messages/[matchId]/ThreadView.tsx`**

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
      <AppShell withNav={false}>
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
    <AppShell withNav={false}>
      <div className="flex items-center gap-3 border-b border-gray-100 pb-3">
        <Link href="/messages" aria-label="Back to messages" className="text-gray-400 hover:text-gray-600">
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
        <h1 className="text-base font-semibold text-gray-900">{otherUserName}</h1>
      </div>

      <div className="flex flex-1 flex-col gap-2 overflow-y-auto py-4">
        {hasMoreOlder && (
          <Button variant="ghost" size="sm" onClick={handleLoadOlder} disabled={loadingOlder} className="mx-auto">
            {loadingOlder ? 'Loading…' : 'Load older messages'}
          </Button>
        )}
        {messages.length === 0 && (
          <p className="py-8 text-center text-sm text-gray-400">No messages yet. Say hello!</p>
        )}
        {messages.map((message) => (
          <p
            key={message.id}
            className={cn(
              'max-w-[75%] rounded-2xl px-4 py-2 text-sm',
              message.senderId === ownUserId
                ? 'self-end rounded-br-md bg-gradient-to-r from-brand-from to-brand-to text-white'
                : 'self-start rounded-bl-md bg-gray-100 text-gray-900'
            )}
          >
            {message.body}
          </p>
        ))}
        <div ref={bottomRef} />
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600">{error}</p>}

      <form onSubmit={handleSend} className="flex gap-2 border-t border-gray-100 pt-3">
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

Run: `npm run build && npm run lint`
Expected: both exit 0.

- [ ] **Step 5: Manual check**

Run: `nvm use 20 && npm run dev`
Visit `http://localhost:3000/messages`, then open a thread.
Expected: inbox rows show a circular avatar (or initial fallback), truncated last-message preview, right-aligned date, subtle gray hover background; thread page has a back-arrow + avatar + name header (no `BottomNav`), own messages as gradient-filled right-aligned bubbles, other messages as gray left-aligned bubbles, composer pinned at the bottom with a circular send button that's disabled when the input is empty; sending a message appends it immediately.

- [ ] **Step 6: Full click-through at mobile width**

In the browser dev tools, set viewport width to 375px. Click through every route in order: `/` → `/signup` → `/login` → `/discover` (swipe once) → `/matches` → `/messages` → a thread → `/profile` → `/profile/edit`.
Expected: no horizontal scrollbar on any page, no console errors, `BottomNav` present and correctly highlighting the active tab on `/discover`, `/matches`, `/messages`, `/profile` (absent on `/`, `/login`, `/signup`, and the thread page).

- [ ] **Step 7: Commit**

```bash
git add app/messages
git commit -m "style: restyle messages inbox and thread with Tailwind"
```
