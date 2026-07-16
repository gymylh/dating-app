# Discovery & Matching — Design Spec

Sub-project 2 of 4 for the dating-app PRD. Covers PRD modules 3 (User Discovery & Matching) and 5 (Match List) — bundled together since Match List is tightly coupled to match creation. Module 4 (Chat) and module 6 (Bonus Features) remain separate future sub-projects.

Builds on the Foundation sub-project (`2026-07-15-foundation-design.md`): same two-repo architecture (`dating-app` Next.js frontend, `dating-app-backend` NestJS backend), same Postgres/Prisma/Fly.io stack, same JWT-in-httpOnly-cookie auth.

## Tech Stack

Unchanged from Foundation. No new dependencies — swipe drag is implemented with plain pointer events and CSS transforms, not an animation library.

## Architecture

- Two new NestJS modules, each controller + service + DTOs:
  - **`DiscoveryModule`** — candidate queue, swipe recording, match detection.
  - **`MatchesModule`** — list matches, unmatch.
- **`ProfilesModule`** (existing) gains a `city` field on `Profile`, settable via the existing `PATCH /profiles/me`.
- **City → coordinates** is a small hardcoded constant (not a DB table), duplicated in both repos:

  | City | Lat | Lng |
  | --- | --- | --- |
  | Manila | 14.5995 | 120.9842 |
  | Quezon City | 14.6760 | 121.0437 |
  | Makati | 14.5547 | 121.0244 |
  | Cebu City | 10.3157 | 123.8854 |
  | Davao City | 7.1907 | 125.4553 |
  | Zamboanga City | 6.9214 | 122.0790 |
  | Cagayan de Oro | 8.4542 | 124.6319 |
  | Iloilo City | 10.7202 | 122.5621 |
  | Baguio | 16.4023 | 120.5960 |
  | Antipolo | 14.5878 | 121.1760 |
  | General Santos | 6.1164 | 125.1716 |
  | Bacolod | 10.6713 | 122.9511 |

  Distance between two users = haversine distance between their cities' coordinates. Frontend uses the same list to populate the city `<select>` on profile edit.

## Data Model

Additions to the existing Prisma schema, PostgreSQL:

| model | fields | notes |
| --- | --- | --- |
| `Profile` (add) | `city` (nullable string) | validated server-side against the fixed city list; nullable since Foundation signup didn't collect it |
| `Swipe` (new) | `id` (uuid, PK), `fromUserId`, `toUserId` (FK → `User.id`), `liked` (bool), `createdAt` | unique on `(fromUserId, toUserId)`; permanent — a swiped profile is never shown to that user again, regardless of like/skip |
| `Match` (new) | `id` (uuid, PK), `user1Id`, `user2Id` (FK → `User.id`, stored with `user1Id < user2Id` for a stable unique constraint), `createdAt` | unique on `(user1Id, user2Id)`; created when both directions of a `Swipe` exist with `liked = true` |

Unmatching deletes only the `Match` row. The underlying `Swipe` rows are untouched, so an unmatched profile does not resurface in discovery — permanent exclusion is the single source of truth for "don't show this profile again."

If either party in a distance comparison has no `city` set, distance is undefined for that pair.

## API Endpoints (backend)

| Endpoint | Auth | Purpose |
| --- | --- | --- |
| `GET /discovery/queue?minAge=&maxAge=&maxDistanceKm=` | JWT | Returns a batch of 20 candidate profiles: excludes self, excludes anyone already swiped (either direction), applies age filter and (if provided and caller has a `city`) distance filter, random order. Candidates without a `city` are excluded whenever `maxDistanceKm` is provided. |
| `POST /discovery/swipe` `{ targetUserId, liked }` | JWT | Records the swipe. 409 if this pair was already swiped by the caller, 400 if `targetUserId` is self, 404 if `targetUserId` doesn't exist. If `liked` and a reciprocal `liked = true` swipe already exists from the target, creates a `Match`. Returns `{ matched: boolean, matchId?: string }`. |
| `GET /matches` | JWT | Lists the caller's matches: other user's `name`, `age`, `photoPath`, plus `matchedAt`. |
| `DELETE /matches/:matchId` | JWT | Unmatch. 404 if the match doesn't exist or doesn't involve the caller. Deletes the `Match` row. |

`PATCH /profiles/me` (existing) DTO gains optional `city`, validated against the fixed list.

## Pages (frontend)

| Route | Access | Purpose |
| --- | --- | --- |
| `/discover` | protected | Filter controls (age min/max, distance radius or "Any" — distance control disabled if caller's own `city` is unset) + swipeable card stack (drag via pointer events, with Like/Skip buttons as a non-drag alternative) + "It's a match!" modal + "No more profiles" empty state |
| `/matches` | protected | Grid of match cards (photo, name, age, matched date) + Unmatch button behind a confirm dialog |
| `/profile/edit` | protected (existing) | Gains a city `<select>` populated from the fixed city list |

Plain text links added between `/profile`, `/discover`, and `/matches`, matching the existing minimal-nav style (no new shared nav component).

## Data Flow

1. `/discover` loads → Server Component fetches the caller's own profile (for city/filter defaults) and the first `GET /discovery/queue` batch.
2. User drags a card past threshold, or clicks Like/Skip → Server Action → `POST /discovery/swipe`. On `matched: true`, show the match modal. The card is removed from the local stack regardless of match result.
3. When the local stack drops below 5 cards, the client fetches the next batch using the current filters.
4. Changing a filter discards the current stack and refetches from scratch.
5. `/matches` loads → Server Component fetches `GET /matches` and renders the list.
6. Unmatch → confirm dialog → Server Action → `DELETE /matches/:id` → list re-fetches.

## Error Handling

- Duplicate/self/nonexistent swipe target → 400/409 from the backend; frontend silently ignores (defensive only — shouldn't occur from the normal client flow, guards against double-submit or a stale card).
- Unmatch on a match the caller doesn't own → 404; frontend shows a generic error and refetches the list.
- Distance filter requested with no `city` on the caller's own profile → backend ignores the filter; frontend disables the distance control and shows "Set your city in your profile to filter by distance."
- Empty candidate queue → "No more profiles" empty state; if filters are active, suggest loosening them.
- All new Server Actions reuse the existing `apiFetch` → `{ ok: false, error }` pattern; no unhandled crashes reach the user.

## Explicit Non-Goals (deferred to later passes)

- Chat/messaging — separate sub-project. The Match List has no message button, only Unmatch.
- Automated tests — manual QA only, consistent with Foundation.
- Real-time match/like notifications — a match only surfaces synchronously in the swiper's own `POST /discovery/swipe` response. The other party sees it the next time they load `/matches`. No push/poll mechanism.
- Geolocation / geocoding — fixed city list only, no free-text address or browser geolocation.
- Re-surfacing skipped or unmatched profiles — exclusion via `Swipe` rows is permanent, no reset mechanism.

## Testing

Manual checklist, no automated tests for this sub-project:

- [ ] Set city on profile edit → persists, reflected in `/discover`'s distance filter availability.
- [ ] `/discover` with no city set on own profile → distance filter disabled with explanatory hint.
- [ ] Swipe right on a profile that hasn't liked you back → no match, that profile never reappears in the queue.
- [ ] Swipe right on a profile that already liked you → match modal appears, `Match` row created.
- [ ] Apply age filter → queue narrows to matching ages only.
- [ ] Apply distance filter → queue narrows to candidates within radius; candidates with no city excluded.
- [ ] Change a filter mid-session → current stack discarded, fresh queue fetched.
- [ ] Exhaust the queue → "No more profiles" empty state shown.
- [ ] `/matches` shows all current matches with correct profile info and matched date.
- [ ] Unmatch a match → confirm dialog → match disappears from list, does not resurface in `/discover`.
- [ ] Drag gesture and Like/Skip buttons both work and produce identical results.
