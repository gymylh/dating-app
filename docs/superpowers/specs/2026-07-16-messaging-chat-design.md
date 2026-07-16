# Messaging / Chat — Design Spec

Sub-project 3 of 4 for the dating-app PRD. Covers PRD module 4 (Messaging / Chat) and the "unmatch removes chat access" part of module 5 (Match List already implemented in the Discovery & Matching sub-project). Module 6 (Bonus Features, including push notification simulation) remains a separate future sub-project.

Builds on Foundation (`2026-07-15-foundation-design.md`) and Discovery & Matching (`2026-07-16-discovery-matching-design.md`): same two-repo architecture (`dating-app` Next.js frontend, `dating-app-backend` NestJS backend), same Postgres/Prisma/Fly.io stack, same JWT-in-httpOnly-cookie auth, same `apiFetch` → `{ ok, error }` Server Action pattern.

## Tech Stack

Unchanged from Foundation/Discovery. No new dependencies — message delivery is polling over plain `fetch`, not a WebSocket/SSE library.

## Architecture

- One new NestJS module, controller + service + DTOs, same shape as `MatchesModule`/`DiscoveryModule`:
  - **`MessagesModule`** — list messages for a match (paginated), send a message.
- Access to a conversation is gated by an active `Match` row between the caller and the other user. A `matchId` with no active `Match` involving the caller returns 404 — this single check covers "never matched," "unmatched," and "someone else's match," since unmatching deletes the `Match` row (see Discovery spec).
- No realtime transport. The thread page polls `GET /matches/:matchId/messages` on a timer; sending is a normal request/response. This matches the app's existing synchronous-only approach to freshness (Discovery spec's matches also don't push).

## Data Model

Addition to the existing Prisma schema, PostgreSQL:

| model | fields | notes |
| --- | --- | --- |
| `Message` (new) | `id` (uuid, PK), `matchId` (FK → `Match.id`), `senderId` (FK → `User.id`), `body` (text), `createdAt` | Indexed on `(matchId, createdAt)` for pagination ordering. `onDelete: Cascade` from `Match` — deleting a `Match` row (unmatch, existing behavior) deletes all its `Message` rows. |

No changes to `Match`, `User`, or `Profile`. A conversation is identified by `matchId` alone — no separate `Conversation` model, since it's 1:1 with `Match`.

## API Endpoints (backend)

| Endpoint | Auth | Purpose |
| --- | --- | --- |
| `GET /matches/:matchId/messages?before=&after=` | JWT | Returns up to 20 messages for that match, ordered oldest→newest, each with `id`, `senderId`, `body`, `createdAt`. 404 if `matchId` doesn't exist or the caller isn't part of it. `before=<messageId>` returns the 20 messages immediately preceding that message (for "Load older"). `after=<messageId>` returns any messages newer than that message, up to 20 (for polling). At most one of `before`/`after` is supplied per call; neither supplied returns the most recent 20. |
| `POST /matches/:matchId/messages` `{ body }` | JWT | Sends a message from the caller. 404 if no active match with the caller. 400 if `body` is empty or whitespace-only. Returns the created `Message`. |

`GET /matches` (existing, from Discovery sub-project) gains a `lastMessage` field per match (`{ body, createdAt } | null`), so the inbox can show snippets without an extra call per match.

## Pages (frontend)

| Route | Access | Purpose |
| --- | --- | --- |
| `/messages` | protected | Inbox: one row per match — other user's photo/name, last message snippet, timestamp — sorted by most recent activity (`lastMessage.createdAt ?? matchedAt`) descending. Empty state if no matches. Clicking a row opens `/messages/[matchId]`. |
| `/messages/[matchId]` | protected | Thread: message bubbles (self vs. other, e.g. right/left aligned), text input + send button, "Load older messages" button shown at the top when more history exists, polls for new messages every 3 seconds while the page is open. 404s to a "This conversation is no longer available" message (with a link back to `/messages`) if the match doesn't exist or isn't the caller's — covers unmatched-mid-session. |

Nav links: `/profile`, `/discover`, `/matches` gain a `/messages` link; `/matches` (existing match cards) gain a "Message" link to `/messages/[matchId]`.

## Data Flow

1. `/messages` loads → Server Component fetches `GET /matches` (now including `lastMessage`) → renders the sorted inbox list.
2. Clicking a match → `/messages/[matchId]` → Server Component fetches the first page (`GET /matches/:matchId/messages`, no params → most recent 20) → renders oldest→newest, scrolled to the bottom.
3. Client component takes over from there:
   - Every 3 seconds, calls `GET /matches/:matchId/messages?after=<id of newest message currently shown>` and appends any results.
   - "Load older messages" calls `GET /matches/:matchId/messages?before=<id of oldest message currently shown>` and prepends the results; hidden once a response returns fewer than 20 messages.
   - Sending: text input + Server Action → `POST /matches/:matchId/messages` → on success, appended to the thread immediately (optimistic); on failure, input text is preserved (not cleared) and an inline error is shown.
4. Unmatch (existing flow from `/matches`, `DELETE /matches/:matchId`) cascades to delete the match's `Message` rows. If the other user has `/messages/[matchId]` open, their next poll/action against that `matchId` 404s and the page switches to the "no longer available" state.

## Error Handling

- No active match for the given `matchId` (never matched, unmatched, or belongs to another user) → 404 from both endpoints → thread page shows "This conversation is no longer available," link back to `/messages`.
- Empty/whitespace message body → 400 from the backend; frontend also disables the send button for empty/whitespace-only input as the primary guard.
- Send fails (network error or non-2xx) → Server Action returns `{ error }`; the composed text is preserved in the input (not cleared) and an inline error is shown, so no message is silently lost.
- A poll tick that fails is retried silently on the next tick — no error UI for a background refresh, to avoid flicker.
- All new Server Actions reuse the existing `apiFetch` → `{ ok, error }` pattern.

## Explicit Non-Goals (deferred to later passes)

- Read receipts / unread tracking — inbox shows the last message for every match with no read/unread distinction.
- Typing indicators.
- Message editing or deletion.
- Image/media messages — text only, per PRD module 4.
- WebSocket/SSE or any push transport — polling only.
- Browser push notification simulation for new matches/messages — PRD module 6 (Bonus Features), a separate future sub-project.
- Automated tests — manual QA only, consistent with Foundation and Discovery.

## Testing

Manual checklist, no automated tests for this sub-project:

- [ ] `/messages` lists all current matches, sorted by most recent activity, with correct snippets.
- [ ] `/messages` empty state shown when the caller has no matches.
- [ ] Opening a thread with no messages yet shows an empty thread, ready to send the first message.
- [ ] Sending a message appears immediately in the sender's thread and (within ~3s) in the other user's open thread.
- [ ] Sending an empty/whitespace-only message is blocked client-side.
- [ ] A thread with more than 20 messages shows "Load older messages"; clicking it prepends the next 20 and disappears once history is exhausted.
- [ ] Two browsers/sessions in the same thread: messages sent from each side appear on the other side via polling without a manual refresh.
- [ ] Unmatching from `/matches` deletes the thread; revisiting `/messages/[matchId]` for that match (either party) shows "no longer available."
- [ ] Attempting to load `/messages/[matchId]` for a match that never existed, or belongs to someone else, 404s the same way.
- [ ] Nav links to `/messages` present on `/profile`, `/discover`, `/matches`; "Message" link on each match card in `/matches` opens the right thread.
