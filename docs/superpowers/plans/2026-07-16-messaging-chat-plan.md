# Messaging / Chat Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let matched users exchange text messages — inbox list (`/messages`) + per-match thread (`/messages/[matchId]`) on the frontend, backed by a new `MessagesModule` on the backend, per `docs/superpowers/specs/2026-07-16-messaging-chat-design.md`.

**Architecture:** New `Message` Prisma model (FK to `Match`, cascade-deleted on unmatch) + a `MessagesModule` (controller/service/DTOs) in the NestJS backend, mirroring the existing `MatchesModule`/`DiscoveryModule` shape. `GET /matches` gains a `lastMessage` field. Frontend adds two routes reusing the existing Server Component + Server Action + `apiFetch` pattern; the thread page's client component polls every 3s for new messages — no WebSocket/SSE, no new dependencies.

**Tech Stack:** Same as Foundation/Discovery — Next.js 14 App Router/TypeScript frontend (`dating-app`), NestJS 10 + Prisma 5 + PostgreSQL backend (`dating-app-backend`, sibling repo at `../dating-app-backend`), JWT-in-httpOnly-cookie auth, no new npm dependencies in either repo.

## Global Constraints

- No new dependencies in either repo — polling uses plain `fetch`/`setInterval`.
- Backend: every protected route uses `@UseGuards(JwtAuthGuard)` at the controller class level; caller id comes from `@Req() req: { user: { id: string } }` → `req.user.id` (no `@CurrentUser()` decorator exists — match this convention).
- Backend: DTOs use `class-validator` decorators only (`@IsString()`, `@IsOptional()`) — no `@IsUUID()`/`@IsNotEmpty()` precedent exists; introduce `@IsNotEmpty()`-equivalent behavior via a manual `.trim()` check in the service instead (whitespace-only strings pass `@IsNotEmpty()`).
- Backend: a `matchId` with no `Match` row involving the caller is a 404 (`NotFoundException`), matching `MatchesService.unmatch`'s existing check style — this single check is what "unmatch removes chat access" means in practice.
- Backend: page size for message pagination is **20** (`PAGE_SIZE` constant), matching `DiscoveryService`'s `QUEUE_BATCH_SIZE` convention.
- Frontend: poll interval is **3000ms**, page size is **20** messages per fetch.
- Frontend: every Server Action reads the token via `getAuthCookie()`, `redirect('/login')` if missing, calls `apiFetch`, and returns a plain `{ ok }`-shaped or `{ data, error }`-shaped result — never throws to a client component.
- No automated tests in either repo — confirmed zero test infrastructure (no jest, no `*.spec.ts`, no test script) in both `dating-app` and `dating-app-backend`. Consistent with Foundation/Discovery, this plan continues manual QA only: each backend task is verified with `curl` against a running dev server, each frontend task with a browser check.
- CSS: reuse existing brand variables from `app/globals.css` (`--color-brand-brown: #a9744f`, `--color-brand-brown-light: #e7d7c9`, `--color-white`, `--color-text`) and existing classes (`.page-nav`, `.empty-state`, `.form-error`) — do not invent new colors.

---

## Task 1: Add `Message` Prisma model + migration

**Repo:** `dating-app-backend`

**Files:**
- Modify: `prisma/schema.prisma`

**Interfaces:**
- Produces: Prisma `Message` model — `{ id: string, matchId: string, senderId: string, body: string, createdAt: Date }`, accessible in later tasks via `this.prisma.message.*`. `Match` gains `messages: Message[]`, `User` gains `messages: Message[]` (unused directly but required by Prisma for the relation).

- [ ] **Step 1: Edit `prisma/schema.prisma`**

Add `messages Message[]` to the existing `User` model (after `matchesAsUser2`):

```prisma
model User {
  id             String   @id @default(uuid())
  email          String   @unique
  passwordHash   String
  createdAt      DateTime @default(now())
  profile        Profile?
  swipesFrom     Swipe[]  @relation("SwipesFrom")
  swipesTo       Swipe[]  @relation("SwipesTo")
  matchesAsUser1 Match[]  @relation("MatchUser1")
  matchesAsUser2 Match[]  @relation("MatchUser2")
  messages       Message[]
}
```

Add `messages Message[]` to the existing `Match` model (after `user2`):

```prisma
model Match {
  id        String   @id @default(uuid())
  user1Id   String
  user2Id   String
  createdAt DateTime @default(now())
  user1     User     @relation("MatchUser1", fields: [user1Id], references: [id], onDelete: Cascade)
  user2     User     @relation("MatchUser2", fields: [user2Id], references: [id], onDelete: Cascade)
  messages  Message[]

  @@unique([user1Id, user2Id])
}
```

Add a new `Message` model at the end of the file:

```prisma
model Message {
  id        String   @id @default(uuid())
  matchId   String
  senderId  String
  body      String
  createdAt DateTime @default(now())
  match     Match    @relation(fields: [matchId], references: [id], onDelete: Cascade)
  sender    User     @relation(fields: [senderId], references: [id], onDelete: Cascade)

  @@index([matchId, createdAt])
}
```

- [ ] **Step 2: Ensure local Postgres is running**

```bash
cd ../dating-app-backend
docker-compose up -d
```
Expected: container already running, or starts cleanly (no error).

- [ ] **Step 3: Run the migration**

```bash
npx prisma migrate dev --name add_messages
```
Expected output ends with: `Your database is now in sync with your schema.` and a new folder created at `prisma/migrations/<timestamp>_add_messages/`.

- [ ] **Step 4: Verify the build compiles**

```bash
npm run build
```
Expected: exits 0, no TypeScript errors (confirms the generated Prisma client picked up the new `Message` model).

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma prisma/migrations
git commit -m "feat: add Message model for chat"
```

---

## Task 2: Implement `MessagesModule` (list + send messages)

**Repo:** `dating-app-backend`

**Files:**
- Create: `src/messages/dto/list-messages-query.dto.ts`
- Create: `src/messages/dto/create-message.dto.ts`
- Create: `src/messages/messages.service.ts`
- Create: `src/messages/messages.controller.ts`
- Create: `src/messages/messages.module.ts`
- Modify: `src/app.module.ts`

**Interfaces:**
- Consumes: `PrismaService` (`src/prisma/prisma.service.ts`, existing, injectable), `JwtAuthGuard` (`src/auth/jwt-auth.guard.ts`, existing).
- Produces: `GET /matches/:matchId/messages?before=&after=` → `Message[]` (oldest→newest). `POST /matches/:matchId/messages` `{ body: string }` → created `Message`. Both 404 via `NotFoundException` if the caller has no active `Match` with `:matchId`.

- [ ] **Step 1: Create the query DTO**

`src/messages/dto/list-messages-query.dto.ts`:
```ts
import { IsOptional, IsString } from 'class-validator'

export class ListMessagesQueryDto {
  @IsOptional()
  @IsString()
  before?: string

  @IsOptional()
  @IsString()
  after?: string
}
```

- [ ] **Step 2: Create the create-message DTO**

`src/messages/dto/create-message.dto.ts`:
```ts
import { IsString } from 'class-validator'

export class CreateMessageDto {
  @IsString()
  body: string
}
```

- [ ] **Step 3: Create the service**

`src/messages/messages.service.ts`:
```ts
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

const PAGE_SIZE = 20

@Injectable()
export class MessagesService {
  constructor(private readonly prisma: PrismaService) {}

  private async getMatchForUser(userId: string, matchId: string) {
    const match = await this.prisma.match.findUnique({ where: { id: matchId } })
    if (!match || (match.user1Id !== userId && match.user2Id !== userId)) {
      throw new NotFoundException('Conversation not found.')
    }
    return match
  }

  async list(userId: string, matchId: string, before?: string, after?: string) {
    await this.getMatchForUser(userId, matchId)

    if (before) {
      const cursor = await this.prisma.message.findUnique({ where: { id: before } })
      if (!cursor || cursor.matchId !== matchId) {
        throw new BadRequestException('Invalid before cursor.')
      }
      const older = await this.prisma.message.findMany({
        where: { matchId, createdAt: { lt: cursor.createdAt } },
        orderBy: { createdAt: 'desc' },
        take: PAGE_SIZE,
      })
      return older.reverse()
    }

    if (after) {
      const cursor = await this.prisma.message.findUnique({ where: { id: after } })
      if (!cursor || cursor.matchId !== matchId) {
        throw new BadRequestException('Invalid after cursor.')
      }
      return this.prisma.message.findMany({
        where: { matchId, createdAt: { gt: cursor.createdAt } },
        orderBy: { createdAt: 'asc' },
        take: PAGE_SIZE,
      })
    }

    const recent = await this.prisma.message.findMany({
      where: { matchId },
      orderBy: { createdAt: 'desc' },
      take: PAGE_SIZE,
    })
    return recent.reverse()
  }

  async send(userId: string, matchId: string, body: string) {
    await this.getMatchForUser(userId, matchId)

    const trimmed = body.trim()
    if (!trimmed) {
      throw new BadRequestException('Message cannot be empty.')
    }

    return this.prisma.message.create({
      data: { matchId, senderId: userId, body: trimmed },
    })
  }
}
```

- [ ] **Step 4: Create the controller**

`src/messages/messages.controller.ts`:
```ts
import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { CreateMessageDto } from './dto/create-message.dto'
import { ListMessagesQueryDto } from './dto/list-messages-query.dto'
import { MessagesService } from './messages.service'

@Controller('matches/:matchId/messages')
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get()
  list(
    @Req() req: { user: { id: string } },
    @Param('matchId') matchId: string,
    @Query() query: ListMessagesQueryDto
  ) {
    return this.messagesService.list(req.user.id, matchId, query.before, query.after)
  }

  @Post()
  send(
    @Req() req: { user: { id: string } },
    @Param('matchId') matchId: string,
    @Body() dto: CreateMessageDto
  ) {
    return this.messagesService.send(req.user.id, matchId, dto.body)
  }
}
```

- [ ] **Step 5: Create the module**

`src/messages/messages.module.ts`:
```ts
import { Module } from '@nestjs/common'
import { MessagesController } from './messages.controller'
import { MessagesService } from './messages.service'

@Module({
  controllers: [MessagesController],
  providers: [MessagesService],
})
export class MessagesModule {}
```

- [ ] **Step 6: Register the module**

Modify `src/app.module.ts` — add the import and register it in the `imports` array, after `MatchesModule`:

```ts
import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { AppController } from './app.controller'
import { AuthModule } from './auth/auth.module'
import { DiscoveryModule } from './discovery/discovery.module'
import { MatchesModule } from './matches/matches.module'
import { MessagesModule } from './messages/messages.module'
import { PrismaModule } from './prisma/prisma.module'
import { ProfilesModule } from './profiles/profiles.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    ProfilesModule,
    DiscoveryModule,
    MatchesModule,
    MessagesModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
```

- [ ] **Step 7: Start the dev server**

```bash
npm run start:dev
```
Expected: starts with no errors, listening on port 3001 (or `$PORT`).

- [ ] **Step 8: Manual verification via browser + curl**

In the browser (existing app, already implemented flows): sign up two accounts (User A, User B) if you don't already have two test accounts, then on `/discover` swipe right on each other from both accounts to form a match.

Then, in a terminal, get a token for each:
```bash
curl -X POST http://localhost:3001/auth/login -H "Content-Type: application/json" -d '{"email":"<userA-email>","password":"<password>"}'
curl -X POST http://localhost:3001/auth/login -H "Content-Type: application/json" -d '{"email":"<userB-email>","password":"<password>"}'
```
Expected: each returns `{ "accessToken": "..." }`. Save as `TOKEN_A` / `TOKEN_B`.

Get the match id:
```bash
curl http://localhost:3001/matches -H "Authorization: Bearer $TOKEN_A"
```
Expected: an array containing one match; note its `matchId`.

Send a message as A:
```bash
curl -X POST http://localhost:3001/matches/<matchId>/messages \
  -H "Authorization: Bearer $TOKEN_A" -H "Content-Type: application/json" \
  -d '{"body":"Hey there"}'
```
Expected: `201`-shaped JSON body `{ "id": "...", "matchId": "...", "senderId": "<userA-id>", "body": "Hey there", "createdAt": "..." }`.

List messages as B:
```bash
curl http://localhost:3001/matches/<matchId>/messages -H "Authorization: Bearer $TOKEN_B"
```
Expected: array containing the message just sent.

Test 404 (random match id):
```bash
curl -i http://localhost:3001/matches/00000000-0000-0000-0000-000000000000/messages -H "Authorization: Bearer $TOKEN_A"
```
Expected: `404`.

Test 400 (empty body):
```bash
curl -i -X POST http://localhost:3001/matches/<matchId>/messages \
  -H "Authorization: Bearer $TOKEN_A" -H "Content-Type: application/json" -d '{"body":"   "}'
```
Expected: `400`.

- [ ] **Step 9: Commit**

```bash
git add src/messages src/app.module.ts
git commit -m "feat: add MessagesModule for chat send/list"
```

---

## Task 3: Add `lastMessage` to `GET /matches`

**Repo:** `dating-app-backend`

**Files:**
- Modify: `src/matches/matches.service.ts`

**Interfaces:**
- Produces: each item returned by `MatchesService.listForUser` gains `lastMessage: { body: string, createdAt: Date } | null`. Existing fields (`matchId`, `matchedAt`, `userId`, `name`, `age`, `photoPath`) and existing ordering (`createdAt desc` on `Match`) are unchanged.

- [ ] **Step 1: Modify `listForUser`**

Replace the full method body in `src/matches/matches.service.ts`:

```ts
async listForUser(userId: string) {
  const matches = await this.prisma.match.findMany({
    where: { OR: [{ user1Id: userId }, { user2Id: userId }] },
    orderBy: { createdAt: 'desc' },
  })

  const matchIds = matches.map((match) => match.id)
  const otherUserIds = matches.map((match) => (match.user1Id === userId ? match.user2Id : match.user1Id))

  const [profiles, lastMessages] = await Promise.all([
    this.prisma.profile.findMany({ where: { id: { in: otherUserIds } } }),
    this.prisma.message.findMany({
      where: { matchId: { in: matchIds } },
      orderBy: [{ matchId: 'asc' }, { createdAt: 'desc' }],
      distinct: ['matchId'],
    }),
  ])

  const profileById = new Map(profiles.map((profile) => [profile.id, profile]))
  const lastMessageByMatchId = new Map(lastMessages.map((message) => [message.matchId, message]))

  return matches.map((match) => {
    const otherUserId = match.user1Id === userId ? match.user2Id : match.user1Id
    const profile = profileById.get(otherUserId)
    const lastMessage = lastMessageByMatchId.get(match.id)
    return {
      matchId: match.id,
      matchedAt: match.createdAt,
      userId: otherUserId,
      name: profile?.name ?? 'Unknown',
      age: profile?.age ?? null,
      photoPath: profile?.photoPath ?? null,
      lastMessage: lastMessage ? { body: lastMessage.body, createdAt: lastMessage.createdAt } : null,
    }
  })
}
```

(`unmatch` method is unchanged — leave as-is.)

- [ ] **Step 2: Verify the build compiles**

```bash
npm run build
```
Expected: exits 0.

- [ ] **Step 3: Manual verification**

With the dev server running (`npm run start:dev`) and the match/message from Task 2 still in place:
```bash
curl http://localhost:3001/matches -H "Authorization: Bearer $TOKEN_A"
```
Expected: the match entry now includes `"lastMessage": { "body": "Hey there", "createdAt": "..." }`.

Unmatch and confirm messages are gone:
```bash
curl -i -X DELETE http://localhost:3001/matches/<matchId> -H "Authorization: Bearer $TOKEN_A"
curl -i http://localhost:3001/matches/<matchId>/messages -H "Authorization: Bearer $TOKEN_A"
```
Expected: `DELETE` returns `200`; the subsequent `GET` on the now-deleted match returns `404` (confirms cascade delete removed the `Message` rows along with the `Match`).

- [ ] **Step 4: Commit**

```bash
git add src/matches/matches.service.ts
git commit -m "feat: include lastMessage in GET /matches"
```

---

## Task 4: Frontend types + protected-route middleware

**Repo:** `dating-app`

**Files:**
- Create: `types/message.ts`
- Modify: `types/match.ts`
- Modify: `middleware.ts`

**Interfaces:**
- Produces: `Message` type — `{ id: string, matchId: string, senderId: string, body: string, createdAt: string }`. `MatchSummary` gains `lastMessage: { body: string, createdAt: string } | null`.

- [ ] **Step 1: Create `types/message.ts`**

```ts
export type Message = {
  id: string
  matchId: string
  senderId: string
  body: string
  createdAt: string
}
```

- [ ] **Step 2: Modify `types/match.ts`**

```ts
export type MatchSummary = {
  matchId: string
  matchedAt: string
  userId: string
  name: string
  age: number | null
  photoPath: string | null
  lastMessage: { body: string; createdAt: string } | null
}
```

- [ ] **Step 3: Modify `middleware.ts`**

Change the `PROTECTED_PREFIXES` line:
```ts
const PROTECTED_PREFIXES = ['/profile', '/discover', '/matches', '/messages']
```

Change the `config.matcher` array:
```ts
export const config = {
  matcher: ['/profile/:path*', '/discover/:path*', '/matches/:path*', '/messages/:path*'],
}
```

- [ ] **Step 4: Verify the build compiles**

```bash
npm run build
```
Expected: exits 0 (no type errors — `MatchSummary.lastMessage` isn't consumed yet, which is fine).

- [ ] **Step 5: Commit**

```bash
git add types/message.ts types/match.ts middleware.ts
git commit -m "feat: add message types, protect /messages routes"
```

---

## Task 5: Inbox page (`/messages`)

**Repo:** `dating-app`

**Files:**
- Create: `app/messages/page.tsx`

**Interfaces:**
- Consumes: `apiFetch` (`lib/api.ts`), `getAuthCookie` (`lib/auth-cookie.ts`), `MatchSummary` (`types/match.ts`, from Task 4).
- Produces: `/messages` route — plain Server Component, no client component needed (no interactivity beyond links).

- [ ] **Step 1: Create `app/messages/page.tsx`**

```tsx
import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { MatchSummary } from '@/types/match'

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
    <main className="messages-page">
      <nav className="page-nav">
        <a href="/profile">My profile</a> · <a href="/discover">Discover</a> · <a href="/matches">Matches</a>
      </nav>
      {sorted.length === 0 ? (
        <p className="empty-state">No matches yet. Go swipe on the Discover page!</p>
      ) : (
        sorted.map((match) => (
          <a className="message-row" href={`/messages/${match.matchId}`} key={match.matchId}>
            {match.photoPath && (
              <img
                src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${match.userId}`}
                alt={`${match.name}'s profile photo`}
              />
            )}
            <div className="message-row-info">
              <h2>{match.name}</h2>
              <p>{match.lastMessage ? match.lastMessage.body : 'Say hello!'}</p>
            </div>
            <span className="message-row-time">
              {new Date(match.lastMessage?.createdAt ?? match.matchedAt).toLocaleDateString()}
            </span>
          </a>
        ))
      )}
    </main>
  )
}
```

Note: the `.messages-page`, `.message-row`, `.message-row-info`, `.message-row-time` classes are added to `app/globals.css` in Task 7 — the page will render unstyled (but functional) until then.

- [ ] **Step 2: Manual verification**

Start the frontend dev server (`npm run dev`) with the backend from Task 2/3 running. Log in as User A (who has a match with an existing `lastMessage` from earlier curl testing) and visit `http://localhost:3000/messages`. Expected: one row showing User B's name and the last message snippet ("Hey there"), clicking it navigates to `/messages/<matchId>` (404s for now — built in Task 6). Log in as a user with no matches and visit `/messages`. Expected: "No matches yet..." empty state.

- [ ] **Step 3: Commit**

```bash
git add app/messages/page.tsx
git commit -m "feat: add messages inbox page"
```

---

## Task 6: Thread page (`/messages/[matchId]`)

**Repo:** `dating-app`

**Files:**
- Create: `app/messages/[matchId]/page.tsx`
- Create: `app/messages/[matchId]/actions.ts`
- Create: `app/messages/[matchId]/ThreadView.tsx`

**Interfaces:**
- Consumes: `apiFetch`, `getAuthCookie`, `MatchSummary` (Task 4), `Message` (Task 4), `Profile` (`types/profile.ts`, existing).
- Produces: `/messages/[matchId]` route. `ThreadView` client component: props `{ matchId: string, ownUserId: string, otherUserId: string, otherUserName: string, otherUserPhotoPath: string | null, initialMessages: Message[] }`. Server Actions `listMessages(matchId: string, cursor?: { before?: string; after?: string }): Promise<Message[]>` and `sendMessage(matchId: string, body: string): Promise<{ message: Message | null; error: string | null }>`.

- [ ] **Step 1: Create the Server Actions**

`app/messages/[matchId]/actions.ts`:
```ts
'use server'

import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { Message } from '@/types/message'

export async function listMessages(
  matchId: string,
  cursor?: { before?: string; after?: string }
): Promise<Message[]> {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const params = new URLSearchParams()
  if (cursor?.before) params.set('before', cursor.before)
  if (cursor?.after) params.set('after', cursor.after)
  const query = params.toString()

  const result = await apiFetch<Message[]>(`/matches/${matchId}/messages${query ? `?${query}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })

  return result.ok ? result.data : []
}

export async function sendMessage(
  matchId: string,
  body: string
): Promise<{ message: Message | null; error: string | null }> {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const result = await apiFetch<Message>(`/matches/${matchId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body }),
  })

  return result.ok ? { message: result.data, error: null } : { message: null, error: result.error }
}
```

- [ ] **Step 2: Create the Server Component page**

`app/messages/[matchId]/page.tsx`:
```tsx
import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { MatchSummary } from '@/types/match'
import type { Message } from '@/types/message'
import type { Profile } from '@/types/profile'
import { ThreadView } from './ThreadView'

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
      <main className="message-thread">
        <p className="empty-state">This conversation is no longer available.</p>
        <a href="/messages">Back to messages</a>
      </main>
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

- [ ] **Step 3: Create the client component**

`app/messages/[matchId]/ThreadView.tsx`:
```tsx
'use client'

import { useEffect, useRef, useState } from 'react'
import type { Message } from '@/types/message'
import { listMessages, sendMessage } from './actions'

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
  const lastIdRef = useRef<string | undefined>(initialMessages[initialMessages.length - 1]?.id)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView()
  }, [])

  useEffect(() => {
    lastIdRef.current = messages[messages.length - 1]?.id
  }, [messages])

  useEffect(() => {
    const interval = setInterval(async () => {
      const newer = await listMessages(matchId, lastIdRef.current ? { after: lastIdRef.current } : undefined)
      if (newer.length > 0) {
        setMessages((current) => [...current, ...newer])
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
      }
    }, POLL_INTERVAL_MS)
    return () => clearInterval(interval)
  }, [matchId])

  async function handleLoadOlder() {
    const firstId = messages[0]?.id
    if (!firstId) return
    setLoadingOlder(true)
    const older = await listMessages(matchId, { before: firstId })
    setMessages((current) => [...older, ...current])
    setHasMoreOlder(older.length === PAGE_SIZE)
    setLoadingOlder(false)
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = input.trim()
    if (!trimmed || sending) return

    setSending(true)
    const result = await sendMessage(matchId, trimmed)
    setSending(false)

    if (!result.message) {
      setError(result.error ?? 'Something went wrong. Please try again.')
      return
    }

    setMessages((current) => [...current, result.message as Message])
    setInput('')
    setError(null)
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <main className="message-thread">
      <nav className="page-nav">
        <a href="/messages">Back to messages</a>
      </nav>
      <div className="thread-header">
        {otherUserPhotoPath && (
          <img
            src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${otherUserId}`}
            alt={`${otherUserName}'s profile photo`}
          />
        )}
        <h1>{otherUserName}</h1>
      </div>

      <div className="message-list">
        {hasMoreOlder && (
          <button onClick={handleLoadOlder} disabled={loadingOlder}>
            {loadingOlder ? 'Loading…' : 'Load older messages'}
          </button>
        )}
        {messages.length === 0 && <p className="empty-state">No messages yet. Say hello!</p>}
        {messages.map((message) => (
          <p
            key={message.id}
            className={message.senderId === ownUserId ? 'message-bubble message-bubble-self' : 'message-bubble'}
          >
            {message.body}
          </p>
        ))}
        <div ref={bottomRef} />
      </div>

      {error && <p className="form-error">{error}</p>}

      <form className="message-composer" onSubmit={handleSend}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message"
        />
        <button type="submit" disabled={sending || !input.trim()}>
          Send
        </button>
      </form>
    </main>
  )
}
```

- [ ] **Step 4: Verify the build compiles**

```bash
npm run build
```
Expected: exits 0.

- [ ] **Step 5: Manual verification (two-session test)**

With both dev servers running, open two browser sessions (e.g. a normal window + an incognito window) logged in as User A and User B respectively, both matched with each other. Both navigate to `/messages/<matchId>`.
- Send a message from A's composer → appears immediately in A's thread, right-aligned/brand-colored (`.message-bubble-self`).
- Within ~3 seconds, the same message appears in B's thread, left-aligned, without B refreshing.
- Send a message from B → same check in reverse.
- Send an empty/whitespace-only message → Send button stays disabled, nothing is sent.
- Manually navigate to `/messages/<random-uuid>` → "This conversation is no longer available." shown with a link back to `/messages`.

- [ ] **Step 6: Commit**

```bash
git add app/messages
git commit -m "feat: add message thread page with polling"
```

---

## Task 7: Nav links + styling

**Repo:** `dating-app`

**Files:**
- Modify: `app/discover/SwipeDeck.tsx`
- Modify: `app/matches/page.tsx`
- Modify: `app/matches/MatchList.tsx`
- Modify: `app/profile/page.tsx`
- Modify: `app/globals.css`

- [ ] **Step 1: Add nav link in `app/discover/SwipeDeck.tsx`**

Change:
```tsx
      <nav className="page-nav">
        <a href="/profile">My profile</a> · <a href="/matches">Matches</a>
      </nav>
```
to:
```tsx
      <nav className="page-nav">
        <a href="/profile">My profile</a> · <a href="/matches">Matches</a> · <a href="/messages">Messages</a>
      </nav>
```

- [ ] **Step 2: Add nav link in `app/matches/page.tsx`**

Change:
```tsx
      <nav className="page-nav">
        <a href="/profile">My profile</a> · <a href="/discover">Discover</a>
      </nav>
```
to:
```tsx
      <nav className="page-nav">
        <a href="/profile">My profile</a> · <a href="/discover">Discover</a> · <a href="/messages">Messages</a>
      </nav>
```

- [ ] **Step 3: Add a "Message" link per match card in `app/matches/MatchList.tsx`**

Change:
```tsx
          <p>Matched {new Date(match.matchedAt).toLocaleDateString()}</p>
          {confirmingId === match.matchId ? (
```
to:
```tsx
          <p>Matched {new Date(match.matchedAt).toLocaleDateString()}</p>
          <a href={`/messages/${match.matchId}`}>Message</a>
          {confirmingId === match.matchId ? (
```

- [ ] **Step 4: Add nav link in `app/profile/page.tsx`**

Change:
```tsx
      <nav className="page-nav">
        <a href="/discover">Discover</a> · <a href="/matches">Matches</a>
      </nav>
```
to:
```tsx
      <nav className="page-nav">
        <a href="/discover">Discover</a> · <a href="/matches">Matches</a> · <a href="/messages">Messages</a>
      </nav>
```

- [ ] **Step 5: Append chat styles to `app/globals.css`**

Add at the end of the file:
```css
.messages-page {
  max-width: 480px;
  margin: 0 auto 3rem;
  padding: 0 1rem;
  display: flex;
  flex-direction: column;
}

.message-row {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem 0;
  border-bottom: 1px solid var(--color-brand-brown-light);
  text-decoration: none;
  color: var(--color-text);
}

.message-row img {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
}

.message-row-info {
  flex: 1;
}

.message-row-info p {
  color: var(--color-brand-brown);
  font-size: 0.9rem;
  margin: 0.25rem 0 0;
}

.message-row-time {
  color: var(--color-brand-brown);
  font-size: 0.8rem;
}

.message-thread {
  max-width: 480px;
  margin: 0 auto 3rem;
  padding: 0 1rem;
  display: flex;
  flex-direction: column;
}

.thread-header {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.thread-header img {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
}

.message-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  max-height: 60vh;
  overflow-y: auto;
  padding: 1rem 0;
}

.message-bubble {
  align-self: flex-start;
  background: var(--color-brand-brown-light);
  border-radius: 1rem;
  padding: 0.5rem 1rem;
  max-width: 75%;
  margin: 0;
}

.message-bubble-self {
  align-self: flex-end;
  background: var(--color-brand-brown);
  color: var(--color-white);
}

.message-composer {
  display: flex;
  gap: 0.5rem;
}

.message-composer input {
  flex: 1;
  padding: 0.5rem;
}
```

- [ ] **Step 6: Verify the build compiles**

```bash
npm run build
```
Expected: exits 0.

- [ ] **Step 7: Manual verification**

Browse to `/profile`, `/discover`, `/matches` — confirm a "Messages" link is present and navigates to `/messages`. On `/matches`, confirm each match card has a "Message" link to the right thread. Confirm the inbox and thread pages now render with the brand-brown chat bubble styling (self-messages right-aligned in brand brown with white text, other messages left-aligned in the light-brown background).

- [ ] **Step 8: Commit**

```bash
git add app/discover/SwipeDeck.tsx app/matches/page.tsx app/matches/MatchList.tsx app/profile/page.tsx app/globals.css
git commit -m "feat: add messages nav links and chat styling"
```

---

## Task 8: Full end-to-end verification

**Repo:** both

No new files — this is the manual checklist from the design spec's Testing section, run once all prior tasks are complete, with both dev servers running (`npm run start:dev` in `dating-app-backend`, `npm run dev` in `dating-app`).

- [ ] **Step 1: Run the full manual checklist**

- [ ] `/messages` lists all current matches, sorted by most recent activity, with correct snippets.
- [ ] `/messages` empty state shown when the caller has no matches.
- [ ] Opening a thread with no messages yet shows an empty thread, ready to send the first message.
- [ ] Sending a message appears immediately in the sender's thread and (within ~3s) in the other user's open thread.
- [ ] Sending an empty/whitespace-only message is blocked client-side.
- [ ] A thread with more than 20 messages shows "Load older messages"; clicking it prepends the next 20 and disappears once history is exhausted. (To generate >20 messages quickly, loop the `POST /matches/:matchId/messages` curl command from Task 2 with different bodies.)
- [ ] Two browsers/sessions in the same thread: messages sent from each side appear on the other side via polling without a manual refresh.
- [ ] Unmatching from `/matches` deletes the thread; revisiting `/messages/[matchId]` for that match (either party) shows "no longer available."
- [ ] Attempting to load `/messages/[matchId]` for a match that never existed, or belongs to someone else, 404s the same way.
- [ ] Nav links to `/messages` present on `/profile`, `/discover`, `/matches`; "Message" link on each match card in `/matches` opens the right thread.

- [ ] **Step 2: Fix any failures found, re-run the checklist**

If any item fails, identify which task's code is responsible, fix it in place, re-run `npm run build` in the affected repo, and re-check the specific failing item (no need to re-run the entire checklist).
