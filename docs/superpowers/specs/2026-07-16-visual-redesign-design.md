# Visual Redesign — Design Spec

Presentational redesign of the existing frontend (Foundation, Discovery & Matching, Messaging/Chat sub-projects) into a modern dating-app look using Tailwind CSS and shadcn/ui. No backend, data-fetching, Server Action, or business-logic changes — every route, endpoint, and state machine described in the prior specs (`2026-07-15-foundation-design.md`, `2026-07-16-discovery-matching-design.md`, `2026-07-16-messaging-chat-design.md`) stays as-is. This spec covers markup and styling only.

## Tech Stack

New dependencies, all frontend-only:

- `tailwindcss`, `postcss`, `autoprefixer` — replaces `app/globals.css` hand-written classes entirely.
- shadcn/ui (CLI-generated component files under `components/ui/`, not an npm runtime dependency) — pulls in `class-variance-authority`, `clsx`, `tailwind-merge`, `tailwindcss-animate`, and Radix primitives per component used (`@radix-ui/react-dialog`, `@radix-ui/react-avatar`, `@radix-ui/react-select`).
- `lucide-react` — icon set (heart, X, chat bubble, back arrow, flame, user).
- `next/font/google` — Poppins, loaded via Next's built-in font optimization (no separate package).

No animation library (framer-motion) — all motion (card drag/rotate, modal fade, hover/press states) stays CSS/Tailwind transitions, consistent with the existing drag-transform logic already in `SwipeCard.tsx`.

## Design Tokens

Tailwind theme extension (`tailwind.config.ts`):

- **Color**: primary gradient from coral `#FF5864` to orange `#FF8A5B` (distinct from, but in the same family as, Tinder/Bumble accent colors), neutral gray scale for text/borders/backgrounds, semantic `danger` (skip/error, red) and `success` (like, green-adjacent within the gradient) tones.
- **Font**: Poppins for headings/UI chrome, system-ui fallback stack for body copy where density matters (message bubbles, bios).
- **Radius**: skewed rounder than Tailwind defaults — cards/modals at `rounded-2xl`, buttons/pills/avatars at `rounded-full` or `rounded-xl`.
- **Shadow**: soft, warm-tinted shadows (not pure black) on cards and the floating swipe card, for depth without harshness.

`app/globals.css` is reduced to Tailwind's `@tailwind base/components/utilities` directives plus `@layer base` font/color resets — all current hand-written classes (`.hero`, `.swipe-card`, `.message-bubble`, etc.) are deleted and replaced by Tailwind utility classes directly in JSX.

## Shared Components

New, under `components/ui/` (shadcn-generated) and `components/shared/` (app-specific):

| Component | Purpose |
| --- | --- |
| `Button`, `Input`, `Textarea`, `Select`, `Card`, `Avatar`, `Dialog` (shadcn) | Primitive building blocks reused across every page instead of raw `<button>`/`<input>`/`<div>`. |
| `BottomNav` (shared) | Fixed bottom tab bar — Discover, Matches, Messages, Profile, each with a lucide icon + label, active-tab highlight. Replaces every inline `<nav className="page-nav">` currently duplicated across `/profile`, `/discover`, `/matches`, `/messages`. Shown only on authenticated pages. |
| `AppShell` (shared) | Mobile-first centered column (`max-w-md mx-auto`, horizontal padding, bottom padding reserved for `BottomNav`'s height) wrapping every authenticated page's content. |
| `EmptyState` (shared) | Centered icon + message, replaces the repeated `.empty-state` paragraph pattern ("no matches yet," "no more profiles," "conversation no longer available"). |

Landing (`/`) and auth pages (`/login`, `/signup`) do not use `BottomNav` (pre-authentication).

## Page-by-Page Treatment

- **Landing** (`Hero`/`About`/`Footer`): full-bleed gradient hero section, large bold wordmark, tagline, rounded pill CTA button with hover scale transition. About as a centered feature blurb below the fold. Minimal footer.
- **Login / Signup**: centered `Card` on a soft neutral/gradient-tinted backdrop; shadcn `Input`/`Textarea`/`Select` with floating or top-aligned labels; full-width gradient `Button` for submit; errors shown as a red-50-background banner with red-600 text (was bare `<p class="form-error">`).
- **Profile**: `Card`-based layout inside `AppShell` — large circular `Avatar`, name/age/bio/city stacked centrally, "Edit profile" and "Log out" as secondary/outline buttons, `BottomNav` visible.
- **Profile edit**: same form treatment as auth pages (`Card` + shadcn form primitives).
- **Discover**: swipe card gains soft shadow, larger corner radius, and clearer visual hierarchy (photo dominant, name/age/bio below); Skip/Like become circular icon buttons (X in a red-outline circle, heart in a gradient-filled circle) replacing plain text buttons; existing drag/rotate logic in `SwipeCard.tsx` untouched, just restyled; age/distance filters collapse into a compact pill-toggle row above the deck; match modal becomes a shadcn `Dialog` with a gradient celebratory header instead of the current fixed-position custom overlay.
- **Matches**: responsive grid (`grid-cols-2` on mobile, more columns at wider breakpoints) of `Card`s — photo top, name/age, matched date, "Message" and "Unmatch" as icon buttons; unmatch confirmation becomes an inline two-button row within the card (no layout change, just styling).
- **Messages inbox**: list rows — `Avatar`, name, truncated last-message preview, right-aligned relative timestamp, subtle hover/active background tint.
- **Message thread**: sticky header with back arrow + `Avatar` + name; bubbles use the gradient fill for the current user's messages and neutral gray for the other party's, both `rounded-2xl` with a tail-side corner flattened; composer pinned above the safe area (no `BottomNav` on this page — it's a focused thread view).

No changes to any Server Action, `fetch` call, polling interval, or state variable in `SwipeDeck.tsx`, `SwipeCard.tsx`, `MatchList.tsx`, `ThreadView.tsx`, or any `actions.ts` file.

## Error Handling

No behavioral change from the existing specs — only presentation:

- Form errors (`state.error` from `useFormState`) render as a red-50 banner with red-600 text instead of bare colored text.
- Action errors (`result.error` from Server Actions, e.g. unmatch/send failures) render the same way.
- Empty and terminal states ("no matches yet," "no more profiles," "conversation no longer available") use the shared `EmptyState` component everywhere they currently use `<p className="empty-state">`.
- Pending/loading states (`useFormStatus().pending`, `isApplying`, `sending`, `loadingOlder`) keep their existing disabled-button + "…" text pattern; visually this becomes a `Button` in a disabled/reduced-opacity state rather than a change in logic.

## Explicit Non-Goals

- No new features, routes, or data-fetching changes — pure restyle of existing markup.
- No animation library (framer-motion) — CSS/Tailwind transitions only.
- No dark mode — out of scope for this pass (vibrant gradient/light theme only).
- No automated visual regression tests — consistent with this repo's existing manual-QA-only convention.
- No changes to `middleware.ts`, `lib/`, `types/`, or any backend code.

## Testing

No automated test suite exists in this repo (`package.json` has only `dev`/`build`/`start`/`lint`) — verification is manual, consistent with prior sub-projects:

- [ ] `npm run build` and `npm run lint` complete with no errors.
- [ ] Landing page renders gradient hero, CTA links to `/signup`.
- [ ] Signup and login forms render with shadcn inputs, submit disabled state shows during pending, error banner shows on failure.
- [ ] `BottomNav` renders on `/profile`, `/discover`, `/matches`, `/messages`, `/messages/[matchId]` is excluded per design; active tab highlights correctly per route.
- [ ] Discover: swipe drag/rotate still works, Like/Skip icon buttons trigger the same `handleSwipe` behavior, filters row applies filters, match modal (`Dialog`) opens on a mutual like and closes via "Keep swiping."
- [ ] Matches grid renders responsively (2 columns at mobile width), unmatch confirm/cancel flow unchanged.
- [ ] Messages inbox lists matches sorted by recent activity with correct snippets; empty state shows via `EmptyState` when no matches.
- [ ] Thread view: bubbles align/color correctly by sender, send/poll/load-older behavior unchanged, "conversation no longer available" state renders via `EmptyState`.
- [ ] Full click-through at mobile viewport width (~375px) with no horizontal scroll and no console errors.
