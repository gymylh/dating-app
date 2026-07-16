# Bonus Features Design — Dark Mode + Notification Simulation

Date: 2026-07-16
Status: Approved

## Overview

PRD Module 6 (Bonus Features) requires two independent additions:

1. Browser-based push notification simulation for new matches/messages.
2. Light/dark mode UI toggle.

Both are frontend-only. No backend (`dating-app-backend`) changes are in scope — the design reuses existing endpoints (`GET /matches`, `GET /profiles/me`).

## Part 1 — Dark Mode

### Architecture

- `tailwind.config.ts`: add `darkMode: 'class'`.
- `components/shared/ThemeProvider.tsx` (client): React context holding `theme: 'light' | 'dark'` and `toggle()`. On mount, reads `localStorage['bambi-theme']`; defaults to `'light'` if unset (no system-preference detection). Applies/removes the `dark` class on `<html>` and writes back to `localStorage` on toggle.
- `app/layout.tsx`: inline blocking script in `<head>` that reads `localStorage['bambi-theme']` and sets the `dark` class on `<html>` before hydration, to prevent a flash of the wrong theme. `RootLayout` wraps `children` in `ThemeProvider`.
- `components/shared/ThemeToggle.tsx`: icon button (lucide `Sun`/`Moon`) calling `toggle()`.
- `components/shared/AppShell.tsx`: gains a header row (new — AppShell currently has none) containing the app name and `ThemeToggle`. Present on all authenticated pages (discover, matches, messages, profile).

Public pages (landing, login, signup) don't render `AppShell` and get no toggle button, but the theme class lives on `<html>` globally, so a preference set while logged in also applies there.

### Scope — full pass

No `dark:` Tailwind variant exists anywhere in the codebase today. This adds paired `dark:` utilities (reusing the existing gray/brand palette, no new color tokens) to:

- `components/ui/*`: button, input, card, avatar, dialog, select, textarea
- `components/shared/*`: AppShell (new header), BottomNav, EmptyState, ProfilePhoto
- Every page: landing (`Hero`, `About`, `Footer`), login, signup, profile + profile/edit, discover (`SwipeCard`, `SwipeDeck`), matches (`MatchList`), messages (inbox + `ThreadView`)

## Part 2 — Notification Simulation

### Data flow

- `components/shared/NotificationWatcher.tsx` (client), mounted inside `AppShell` — runs only on authenticated pages. (Mounting at the root layout would run its auth-gated server action on public pages too and misbehave.)
- New server action `getMatchesSnapshot()` wrapping `GET /matches` (same shape as `MatchSummary[]`), polled every 5s via `setInterval` (separate cadence from `ThreadView`'s existing 3s in-thread poll).
- Own user id fetched once on mount via existing `/profiles/me` action, used to namespace the `localStorage` snapshot key (avoids state bleed if multiple accounts share a browser).
- Each poll diffs the new snapshot against the persisted one:
  - **New match**: `matchId` not present in stored `knownMatchIds` → toast "You matched with {name}!" (heart icon), click navigates to `/matches`.
  - **New message**: a known match's `lastMessage.createdAt` is newer than the stored value for that match → toast "{name}: {body}" (chat icon), click navigates to `/messages/{matchId}`.
- Diff results are persisted back to `localStorage` immediately so a page refresh doesn't replay old toasts.
- Suppressed entirely when `usePathname()` equals the thread route for that match (`/messages/{matchId}`) — no toast for a thread the user is currently viewing.

### Self-message heuristic (known limitation)

`MatchSummary.lastMessage` has no `senderId`, so the watcher cannot directly distinguish "message I just sent" from "reply from the other user" using `/matches` alone. To avoid toasting the user's own just-sent message:

- `ThreadView`'s send handler writes `lastSentByMe: {matchId, body, createdAt}` to `localStorage` on successful send.
- `NotificationWatcher` skips the "new message" toast if the diffed `lastMessage` matches that marker (same `matchId`, `body`, and a close `createdAt`).

Edge case not caught: two near-simultaneous identical-text messages from both sides in the same match. Acceptable for a simulation-tier bonus feature; a proper fix would require a backend field and is out of scope.

### Toast UI

- `components/shared/ToastProvider.tsx` + `components/shared/Toast.tsx`: hand-rolled context + stack (matches the existing hand-rolled shadcn-style primitives; no new dependency).
- Fixed position, top-center within the app's `max-w-md` column, auto-dismiss after ~4s, stacks when multiple fire, dark-mode aware.

### Error handling

Poll failures (network blip, transient 401) are swallowed silently and retried on the next tick, matching `ThreadView`'s existing polling pattern. No error UI for a background poller.

## Testing

No automated test suite exists in this repo to extend. Verification is manual:

- Two browser sessions as two different users: swipe to match, send messages back and forth, confirm match/message toasts fire, confirm suppression while viewing the active thread, confirm no self-toast on send.
- Toggle dark mode from the AppShell header; visually check every page (landing, login, signup, profile, profile/edit, discover, matches, messages, thread) in both themes.
