# Discovery & Matching Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build swipe-based discovery (with age/distance filters), mutual-like matching, and a match list with unmatch — PRD modules 3 and 5 — across the existing `dating-app` (Next.js) and `dating-app-backend` (NestJS) repos.

**Architecture:** Two new NestJS modules (`DiscoveryModule` for the candidate queue and swipe recording, `MatchesModule` for listing/unmatching) plus a `city` field added to the existing `ProfilesModule`. Distance is computed via haversine between two fixed city coordinates — no geocoding service, no DB table for cities. The frontend adds a `/discover` page (filter form + a drag-or-button swipe card, batch-fetching a queue of 20 candidates and refilling when it runs low) and a `/matches` page (grid of match cards with confirm-then-unmatch).

**Tech Stack:** Same as Foundation — Next.js 14 (App Router) + TypeScript frontend, NestJS 10 + Prisma + PostgreSQL backend. No new dependencies in either repo; the swipe-card drag gesture uses plain pointer events and CSS transforms.

## Global Constraints

- TypeScript only, both repos. Frontend: App Router only, no Pages Router.
- No automated tests in this sub-project, either repo — every task's verification step is manual (curl for the backend, browser for the frontend), per the spec's Testing section.
- Never include Claude as a contributor in any commit, either repo — no `Co-Authored-By` line, per each repo's `AGENTS.md`.
- No new npm dependencies in either repo for this sub-project — the drag gesture is plain pointer events, not an animation library (spec: Tech Stack).
- A swiped profile (like or skip) is permanently excluded from that user's queue — this is enforced purely by the `Swipe` table's rows never being deleted (spec: Explicit Non-Goals).
- Unmatching deletes only the `Match` row, never the underlying `Swipe` rows — an unmatched profile must not resurface in discovery (spec: Data Model).
- The fixed city list (12 Philippine cities with lat/lng) is duplicated verbatim in both repos — `dating-app-backend/src/common/cities.ts` (with coordinates, for distance calc + validation) and `dating-app/lib/cities.ts` (names only, for the profile-edit dropdown). Keep the city name spelling byte-for-byte identical between the two lists and the Prisma `city` column (spec: Architecture).
- `GET /discovery/queue` returns batches of 20 candidates; the frontend refetches when its local stack drops below 5 (spec: Data Flow).
- Auth cookie name (`bambi_token`), `JWT_SECRET` cross-repo match, and fixed local ports (backend `3001`, Postgres `5433`, frontend `3000`) are already established in Foundation — unchanged here.
- Brand: name "Bambi"; colors light brown (`#a9744f` / `#e7d7c9`) and white — reuse existing CSS variables in `app/globals.css`, don't redefine them.

## Prior Context (already done, not part of this plan's tasks)

Both repos have working auth (signup/login/JWT) and profile view/edit (name, age, bio, single photo) from the Foundation sub-project. Relevant existing files this plan builds on:
- Backend: `prisma/schema.prisma` (`User`, `Profile` models), `src/auth/*` (`JwtAuthGuard` at `src/auth/jwt-auth.guard.ts`), `src/profiles/*` (`ProfilesService`, `ProfilesController`, `UpdateProfileDto`), `src/common/all-exceptions.filter.ts`, `src/prisma/prisma.service.ts` (global `PrismaService`).
- Frontend: `lib/api.ts` (`apiFetch<T>`), `lib/auth-cookie.ts` (`getAuthCookie`/`setAuthCookie`/`clearAuthCookie`), `types/profile.ts` (`Profile` type), `middleware.ts` (protects `/profile*`), `app/profile/page.tsx`, `app/profile/edit/{actions.ts,EditProfileForm.tsx,page.tsx}`, `app/globals.css` (brand variables, `.auth-page`, `.profile-page`, `.form-error` classes).

---

### Task 1: Backend — Prisma Schema (city, Swipe, Match) + City/Distance Util

**Files (repo: `dating-app-backend`):**
- Modify: `prisma/schema.prisma`
- Create: `src/common/cities.ts`

**Interfaces:**
- Consumes: `PrismaService` (existing, global).
- Produces: Prisma models `Swipe` (`fromUserId, toUserId, liked, createdAt`, unique on `(fromUserId, toUserId)`) and `Match` (`user1Id, user2Id, createdAt`, unique on `(user1Id, user2Id)`); `Profile.city` (nullable string); `CITY_NAMES: CityName[]`, `isCityName(value: string): value is CityName`, `distanceKm(a: CityName, b: CityName): number` from `../common/cities` — used by Task 2 (validation) and Tasks 3-4 (distance filter).

- [ ] **Step 1: Modify `prisma/schema.prisma`** — add `city` to `Profile`, add `Swipe` and `Match` models

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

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
}

model Profile {
  id        String   @id
  user      User     @relation(fields: [id], references: [id], onDelete: Cascade)
  name      String
  age       Int
  bio       String?
  photoPath String?
  city      String?
  createdAt DateTime @default(now())
}

model Swipe {
  id         String   @id @default(uuid())
  fromUserId String
  toUserId   String
  liked      Boolean
  createdAt  DateTime @default(now())
  from       User     @relation("SwipesFrom", fields: [fromUserId], references: [id], onDelete: Cascade)
  to         User     @relation("SwipesTo", fields: [toUserId], references: [id], onDelete: Cascade)

  @@unique([fromUserId, toUserId])
}

model Match {
  id        String   @id @default(uuid())
  user1Id   String
  user2Id   String
  createdAt DateTime @default(now())
  user1     User     @relation("MatchUser1", fields: [user1Id], references: [id], onDelete: Cascade)
  user2     User     @relation("MatchUser2", fields: [user2Id], references: [id], onDelete: Cascade)

  @@unique([user1Id, user2Id])
}
```

- [ ] **Step 2: Create `src/common/cities.ts`**

```ts
export const CITIES = [
  { name: 'Manila', lat: 14.5995, lng: 120.9842 },
  { name: 'Quezon City', lat: 14.676, lng: 121.0437 },
  { name: 'Makati', lat: 14.5547, lng: 121.0244 },
  { name: 'Cebu City', lat: 10.3157, lng: 123.8854 },
  { name: 'Davao City', lat: 7.1907, lng: 125.4553 },
  { name: 'Zamboanga City', lat: 6.9214, lng: 122.079 },
  { name: 'Cagayan de Oro', lat: 8.4542, lng: 124.6319 },
  { name: 'Iloilo City', lat: 10.7202, lng: 122.5621 },
  { name: 'Baguio', lat: 16.4023, lng: 120.596 },
  { name: 'Antipolo', lat: 14.5878, lng: 121.176 },
  { name: 'General Santos', lat: 6.1164, lng: 125.1716 },
  { name: 'Bacolod', lat: 10.6713, lng: 122.9511 },
] as const

export type CityName = (typeof CITIES)[number]['name']

export const CITY_NAMES = CITIES.map((c) => c.name) as CityName[]

export function isCityName(value: string): value is CityName {
  return (CITY_NAMES as string[]).includes(value)
}

function cityCoords(city: CityName) {
  const found = CITIES.find((c) => c.name === city)
  if (!found) {
    throw new Error(`Unknown city: ${city}`)
  }
  return found
}

export function distanceKm(cityA: CityName, cityB: CityName): number {
  const a = cityCoords(cityA)
  const b = cityCoords(cityB)
  const earthRadiusKm = 6371
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const lat1 = (a.lat * Math.PI) / 180
  const lat2 = (b.lat * Math.PI) / 180
  const sinDLat = Math.sin(dLat / 2)
  const sinDLng = Math.sin(dLng / 2)
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
  return earthRadiusKm * c
}
```

- [ ] **Step 3: Run the migration**

```bash
cd /Users/gymylhlabanero/StudioProjects/dating-app-backend
docker compose up -d
npx prisma migrate dev --name add_discovery_matching
```

Expected: prints "Your database is now in sync with your schema" and creates a new folder under `prisma/migrations/`.

- [ ] **Step 4: Verify the new models are queryable**

```bash
node -e "
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
console.log(typeof prisma.swipe.findMany, typeof prisma.match.findMany);
prisma.\$disconnect();
"
```

Expected output: `function function`

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma prisma/migrations src/common/cities.ts
git commit -m "feat: add city field, Swipe/Match models, and city distance util"
```

---

### Task 2: Backend — Profiles: Add `city`

**Files (repo: `dating-app-backend`):**
- Modify: `src/profiles/dto/update-profile.dto.ts`
- Modify: `src/profiles/profiles.service.ts`

**Interfaces:**
- Consumes: `CITY_NAMES` (Task 1, `../../common/cities`).
- Produces: `PATCH /profiles/me` now accepts an optional `city` field, validated against `CITY_NAMES`; `GET /profiles/me` and `PATCH /profiles/me` responses now include `city` (automatic, since it's a plain Prisma column returned on the existing `Profile` row).

- [ ] **Step 1: Modify `src/profiles/dto/update-profile.dto.ts`**

```ts
import { IsIn, IsOptional, IsString, MinLength } from 'class-validator'
import { CITY_NAMES } from '../../common/cities'

export class UpdateProfileDto {
  @IsString()
  @MinLength(1)
  name: string

  @IsOptional()
  @IsString()
  bio?: string

  @IsOptional()
  @IsIn(CITY_NAMES)
  city?: string
}
```

- [ ] **Step 2: Modify `src/profiles/profiles.service.ts`** — accept `city` in `update`

```ts
import { Injectable, NotFoundException } from '@nestjs/common'
import { savePhoto } from '../common/photo-storage'
import { PrismaService } from '../prisma/prisma.service'
import { UpdateProfileDto } from './dto/update-profile.dto'

@Injectable()
export class ProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async findOwn(userId: string) {
    const profile = await this.prisma.profile.findUnique({ where: { id: userId } })
    if (!profile) {
      throw new NotFoundException('Profile not found.')
    }
    return profile
  }

  async update(userId: string, dto: UpdateProfileDto, photo: Express.Multer.File | undefined) {
    const data: { name: string; bio: string | null; city?: string; photoPath?: string } = {
      name: dto.name,
      bio: dto.bio ?? null,
    }

    if (dto.city) {
      data.city = dto.city
    }

    if (photo) {
      data.photoPath = savePhoto(userId, photo)
    }

    return this.prisma.profile.update({ where: { id: userId }, data })
  }

  async getPhotoPath(userId: string): Promise<string> {
    const profile = await this.prisma.profile.findUnique({ where: { id: userId } })
    if (!profile || !profile.photoPath) {
      throw new NotFoundException('Photo not found.')
    }
    return profile.photoPath
  }
}
```

- [ ] **Step 3: Verify manually with curl**

```bash
cd /Users/gymylhlabanero/StudioProjects/dating-app-backend
npm run start:dev &
DEV_PID=$!
sleep 5

echo "test content" > /tmp/test-photo.jpg

echo "--- signup ---"
SIGNUP_RESPONSE=$(curl -s -X POST http://localhost:3001/auth/signup \
  -F "email=dana@example.com" -F "password=Passw0rd!" \
  -F "name=Dana" -F "age=27" -F "bio=Bio" \
  -F "photo=@/tmp/test-photo.jpg;type=image/jpeg")
TOKEN=$(echo "$SIGNUP_RESPONSE" | node -e "process.stdin.on('data', d => console.log(JSON.parse(d).accessToken))")

echo "--- PATCH /profiles/me with valid city ---"
curl -s -X PATCH http://localhost:3001/profiles/me \
  -H "Authorization: Bearer $TOKEN" \
  -F "name=Dana" -F "bio=Bio" -F "city=Cebu City"

echo ""
echo "--- PATCH /profiles/me with invalid city ---"
curl -s -X PATCH http://localhost:3001/profiles/me \
  -H "Authorization: Bearer $TOKEN" \
  -F "name=Dana" -F "bio=Bio" -F "city=Atlantis"

echo ""
kill $DEV_PID 2>/dev/null
wait 2>/dev/null
```

Expected:
- Valid city: returns the updated profile with `"city":"Cebu City"`.
- Invalid city: `{"statusCode":400,"message":["city must be one of the following values: Manila, Quezon City, ..."]}`

- [ ] **Step 4: Commit**

```bash
git add src/profiles/dto/update-profile.dto.ts src/profiles/profiles.service.ts
git commit -m "feat: allow setting profile city"
```

---

### Task 3: Backend — Discovery Queue (`GET /discovery/queue`)

**Files (repo: `dating-app-backend`):**
- Create: `src/discovery/dto/discovery-queue-query.dto.ts`
- Create: `src/discovery/discovery.service.ts`
- Create: `src/discovery/discovery.controller.ts`
- Create: `src/discovery/discovery.module.ts`
- Modify: `src/app.module.ts` (import `DiscoveryModule`)

**Interfaces:**
- Consumes: `PrismaService` (existing, global), `JwtAuthGuard` (existing, `../auth/jwt-auth.guard`), `CityName`/`isCityName`/`distanceKm` (Task 1, `../common/cities`).
- Produces: `GET /discovery/queue?minAge=&maxAge=&maxDistanceKm=` (JWT-guarded) → up to 20 candidate `Profile` rows, randomly ordered, excluding self and anyone already swiped; `DiscoveryService.getQueue(userId, minAge?, maxAge?, maxDistanceKm?)` (used unchanged by Task 4's controller, which lives in the same service file).

- [ ] **Step 1: Create `src/discovery/dto/discovery-queue-query.dto.ts`**

```ts
import { Type } from 'class-transformer'
import { IsInt, IsOptional, Min } from 'class-validator'

export class DiscoveryQueueQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minAge?: number

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxAge?: number

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxDistanceKm?: number
}
```

- [ ] **Step 2: Create `src/discovery/discovery.service.ts`**

```ts
import { Injectable } from '@nestjs/common'
import { CityName, distanceKm, isCityName } from '../common/cities'
import { PrismaService } from '../prisma/prisma.service'

const QUEUE_BATCH_SIZE = 20

@Injectable()
export class DiscoveryService {
  constructor(private readonly prisma: PrismaService) {}

  async getQueue(userId: string, minAge?: number, maxAge?: number, maxDistanceKm?: number) {
    const ownProfile = await this.prisma.profile.findUnique({ where: { id: userId } })

    const swiped = await this.prisma.swipe.findMany({
      where: { fromUserId: userId },
      select: { toUserId: true },
    })
    const excludedIds = [userId, ...swiped.map((s) => s.toUserId)]

    const candidates = await this.prisma.profile.findMany({
      where: {
        id: { notIn: excludedIds },
        ...(minAge !== undefined || maxAge !== undefined
          ? { age: { gte: minAge ?? 0, lte: maxAge ?? 999 } }
          : {}),
      },
    })

    const withinDistance = candidates.filter((candidate) => {
      if (maxDistanceKm === undefined) {
        return true
      }
      if (!ownProfile?.city || !candidate.city) {
        return false
      }
      if (!isCityName(ownProfile.city) || !isCityName(candidate.city)) {
        return false
      }
      return distanceKm(ownProfile.city as CityName, candidate.city as CityName) <= maxDistanceKm
    })

    return shuffle(withinDistance).slice(0, QUEUE_BATCH_SIZE)
  }
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
```

- [ ] **Step 3: Create `src/discovery/discovery.controller.ts`**

```ts
import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { DiscoveryQueueQueryDto } from './dto/discovery-queue-query.dto'
import { DiscoveryService } from './discovery.service'

@Controller('discovery')
@UseGuards(JwtAuthGuard)
export class DiscoveryController {
  constructor(private readonly discoveryService: DiscoveryService) {}

  @Get('queue')
  getQueue(@Req() req: { user: { id: string } }, @Query() query: DiscoveryQueueQueryDto) {
    return this.discoveryService.getQueue(req.user.id, query.minAge, query.maxAge, query.maxDistanceKm)
  }
}
```

- [ ] **Step 4: Create `src/discovery/discovery.module.ts`**

```ts
import { Module } from '@nestjs/common'
import { DiscoveryController } from './discovery.controller'
import { DiscoveryService } from './discovery.service'

@Module({
  controllers: [DiscoveryController],
  providers: [DiscoveryService],
})
export class DiscoveryModule {}
```

- [ ] **Step 5: Modify `src/app.module.ts`** — import `DiscoveryModule`

```ts
import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { AppController } from './app.controller'
import { AuthModule } from './auth/auth.module'
import { DiscoveryModule } from './discovery/discovery.module'
import { PrismaModule } from './prisma/prisma.module'
import { ProfilesModule } from './profiles/profiles.module'

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, AuthModule, ProfilesModule, DiscoveryModule],
  controllers: [AppController],
})
export class AppModule {}
```

- [ ] **Step 6: Verify manually with curl**

```bash
cd /Users/gymylhlabanero/StudioProjects/dating-app-backend
npm run start:dev &
DEV_PID=$!
sleep 5

echo "test content" > /tmp/test-photo.jpg

echo "--- signup viewer ---"
VIEWER_RESPONSE=$(curl -s -X POST http://localhost:3001/auth/signup \
  -F "email=viewer@example.com" -F "password=Passw0rd!" \
  -F "name=Viewer" -F "age=25" -F "photo=@/tmp/test-photo.jpg;type=image/jpeg")
VIEWER_TOKEN=$(echo "$VIEWER_RESPONSE" | node -e "process.stdin.on('data', d => console.log(JSON.parse(d).accessToken))")

echo "--- signup candidate ---"
curl -s -X POST http://localhost:3001/auth/signup \
  -F "email=candidate@example.com" -F "password=Passw0rd!" \
  -F "name=Candidate" -F "age=26" -F "photo=@/tmp/test-photo.jpg;type=image/jpeg" > /dev/null

echo "--- GET /discovery/queue (no filters) ---"
curl -s http://localhost:3001/discovery/queue -H "Authorization: Bearer $VIEWER_TOKEN"

echo ""
echo "--- GET /discovery/queue (age filter excludes candidate) ---"
curl -s "http://localhost:3001/discovery/queue?minAge=40&maxAge=50" -H "Authorization: Bearer $VIEWER_TOKEN"

echo ""
kill $DEV_PID 2>/dev/null
wait 2>/dev/null
```

Expected:
- No filters: JSON array containing `Candidate`'s profile, not containing `Viewer`'s own profile.
- With `minAge=40&maxAge=50`: `[]` (Candidate is age 26, filtered out).

- [ ] **Step 7: Commit**

```bash
git add src/discovery src/app.module.ts
git commit -m "feat: add discovery queue endpoint with age/distance filters"
```

---

### Task 4: Backend — Swipe Recording + Match Creation (`POST /discovery/swipe`)

**Files (repo: `dating-app-backend`):**
- Create: `src/discovery/dto/swipe.dto.ts`
- Modify: `src/discovery/discovery.service.ts` (add `recordSwipe`)
- Modify: `src/discovery/discovery.controller.ts` (add `POST /discovery/swipe`)

**Interfaces:**
- Consumes: `PrismaService` (existing), `DiscoveryService` (Task 3, same file — this task adds a method to it).
- Produces: `POST /discovery/swipe` `{ targetUserId: string, liked: boolean }` (JWT-guarded) → `{ matched: boolean, matchId?: string }`; 400 on self-swipe, 404 on nonexistent target, 409 on a repeat swipe of the same target. Used by Task 9's frontend swipe action.

- [ ] **Step 1: Create `src/discovery/dto/swipe.dto.ts`**

```ts
import { IsBoolean, IsString } from 'class-validator'

export class SwipeDto {
  @IsString()
  targetUserId: string

  @IsBoolean()
  liked: boolean
}
```

- [ ] **Step 2: Modify `src/discovery/discovery.service.ts`** — add `recordSwipe`

```ts
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { CityName, distanceKm, isCityName } from '../common/cities'
import { PrismaService } from '../prisma/prisma.service'

const QUEUE_BATCH_SIZE = 20

@Injectable()
export class DiscoveryService {
  constructor(private readonly prisma: PrismaService) {}

  async getQueue(userId: string, minAge?: number, maxAge?: number, maxDistanceKm?: number) {
    const ownProfile = await this.prisma.profile.findUnique({ where: { id: userId } })

    const swiped = await this.prisma.swipe.findMany({
      where: { fromUserId: userId },
      select: { toUserId: true },
    })
    const excludedIds = [userId, ...swiped.map((s) => s.toUserId)]

    const candidates = await this.prisma.profile.findMany({
      where: {
        id: { notIn: excludedIds },
        ...(minAge !== undefined || maxAge !== undefined
          ? { age: { gte: minAge ?? 0, lte: maxAge ?? 999 } }
          : {}),
      },
    })

    const withinDistance = candidates.filter((candidate) => {
      if (maxDistanceKm === undefined) {
        return true
      }
      if (!ownProfile?.city || !candidate.city) {
        return false
      }
      if (!isCityName(ownProfile.city) || !isCityName(candidate.city)) {
        return false
      }
      return distanceKm(ownProfile.city as CityName, candidate.city as CityName) <= maxDistanceKm
    })

    return shuffle(withinDistance).slice(0, QUEUE_BATCH_SIZE)
  }

  async recordSwipe(userId: string, targetUserId: string, liked: boolean): Promise<{ matched: boolean; matchId?: string }> {
    if (userId === targetUserId) {
      throw new BadRequestException('You cannot swipe on yourself.')
    }

    const target = await this.prisma.profile.findUnique({ where: { id: targetUserId } })
    if (!target) {
      throw new NotFoundException('Profile not found.')
    }

    const existing = await this.prisma.swipe.findUnique({
      where: { fromUserId_toUserId: { fromUserId: userId, toUserId: targetUserId } },
    })
    if (existing) {
      throw new ConflictException('You already swiped on this profile.')
    }

    await this.prisma.swipe.create({ data: { fromUserId: userId, toUserId: targetUserId, liked } })

    if (!liked) {
      return { matched: false }
    }

    const reciprocal = await this.prisma.swipe.findUnique({
      where: { fromUserId_toUserId: { fromUserId: targetUserId, toUserId: userId } },
    })

    if (!reciprocal || !reciprocal.liked) {
      return { matched: false }
    }

    const [user1Id, user2Id] = [userId, targetUserId].sort()
    const match = await this.prisma.match.create({ data: { user1Id, user2Id } })

    return { matched: true, matchId: match.id }
  }
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
```

- [ ] **Step 3: Modify `src/discovery/discovery.controller.ts`** — add `POST /discovery/swipe`

```ts
import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { DiscoveryQueueQueryDto } from './dto/discovery-queue-query.dto'
import { SwipeDto } from './dto/swipe.dto'
import { DiscoveryService } from './discovery.service'

@Controller('discovery')
@UseGuards(JwtAuthGuard)
export class DiscoveryController {
  constructor(private readonly discoveryService: DiscoveryService) {}

  @Get('queue')
  getQueue(@Req() req: { user: { id: string } }, @Query() query: DiscoveryQueueQueryDto) {
    return this.discoveryService.getQueue(req.user.id, query.minAge, query.maxAge, query.maxDistanceKm)
  }

  @Post('swipe')
  swipe(@Req() req: { user: { id: string } }, @Body() dto: SwipeDto) {
    return this.discoveryService.recordSwipe(req.user.id, dto.targetUserId, dto.liked)
  }
}
```

- [ ] **Step 4: Verify manually with curl**

```bash
cd /Users/gymylhlabanero/StudioProjects/dating-app-backend
npm run start:dev &
DEV_PID=$!
sleep 5

echo "test content" > /tmp/test-photo.jpg

echo "--- signup A ---"
A_RESPONSE=$(curl -s -X POST http://localhost:3001/auth/signup \
  -F "email=matchA@example.com" -F "password=Passw0rd!" \
  -F "name=MatchA" -F "age=25" -F "photo=@/tmp/test-photo.jpg;type=image/jpeg")
A_TOKEN=$(echo "$A_RESPONSE" | node -e "process.stdin.on('data', d => console.log(JSON.parse(d).accessToken))")
A_ID=$(node -e "console.log(JSON.parse(Buffer.from('$A_TOKEN'.split('.')[1], 'base64url').toString()).sub)")

echo "--- signup B ---"
B_RESPONSE=$(curl -s -X POST http://localhost:3001/auth/signup \
  -F "email=matchB@example.com" -F "password=Passw0rd!" \
  -F "name=MatchB" -F "age=26" -F "photo=@/tmp/test-photo.jpg;type=image/jpeg")
B_TOKEN=$(echo "$B_RESPONSE" | node -e "process.stdin.on('data', d => console.log(JSON.parse(d).accessToken))")
B_ID=$(node -e "console.log(JSON.parse(Buffer.from('$B_TOKEN'.split('.')[1], 'base64url').toString()).sub)")

echo "--- A likes B (no match yet) ---"
curl -s -X POST http://localhost:3001/discovery/swipe \
  -H "Authorization: Bearer $A_TOKEN" -H "Content-Type: application/json" \
  -d "{\"targetUserId\":\"$B_ID\",\"liked\":true}"

echo ""
echo "--- B likes A (match!) ---"
curl -s -X POST http://localhost:3001/discovery/swipe \
  -H "Authorization: Bearer $B_TOKEN" -H "Content-Type: application/json" \
  -d "{\"targetUserId\":\"$A_ID\",\"liked\":true}"

echo ""
echo "--- A swipes B again (conflict) ---"
curl -s -X POST http://localhost:3001/discovery/swipe \
  -H "Authorization: Bearer $A_TOKEN" -H "Content-Type: application/json" \
  -d "{\"targetUserId\":\"$B_ID\",\"liked\":false}"

echo ""
echo "--- A swipes self (bad request) ---"
curl -s -X POST http://localhost:3001/discovery/swipe \
  -H "Authorization: Bearer $A_TOKEN" -H "Content-Type: application/json" \
  -d "{\"targetUserId\":\"$A_ID\",\"liked\":true}"

echo ""
kill $DEV_PID 2>/dev/null
wait 2>/dev/null
```

Expected:
- A likes B: `{"matched":false}`
- B likes A: `{"matched":true,"matchId":"..."}`
- A swipes B again: `{"statusCode":409,"message":"You already swiped on this profile."}`
- A swipes self: `{"statusCode":400,"message":"You cannot swipe on yourself."}`

- [ ] **Step 5: Commit**

```bash
git add src/discovery
git commit -m "feat: record swipes and create matches on mutual likes"
```

---

### Task 5: Backend — Matches Module (List + Unmatch)

**Files (repo: `dating-app-backend`):**
- Create: `src/matches/matches.service.ts`
- Create: `src/matches/matches.controller.ts`
- Create: `src/matches/matches.module.ts`
- Modify: `src/app.module.ts` (import `MatchesModule`)

**Interfaces:**
- Consumes: `PrismaService` (existing), `JwtAuthGuard` (existing).
- Produces: `GET /matches` (JWT-guarded) → `{ matchId, matchedAt, userId, name, age, photoPath }[]`; `DELETE /matches/:matchId` (JWT-guarded) → `{ success: true }`, 404 if the match doesn't exist or doesn't involve the caller. Used by Task 10's frontend.

- [ ] **Step 1: Create `src/matches/matches.service.ts`**

```ts
import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class MatchesService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(userId: string) {
    const matches = await this.prisma.match.findMany({
      where: { OR: [{ user1Id: userId }, { user2Id: userId }] },
      orderBy: { createdAt: 'desc' },
    })

    const otherUserIds = matches.map((match) => (match.user1Id === userId ? match.user2Id : match.user1Id))
    const profiles = await this.prisma.profile.findMany({ where: { id: { in: otherUserIds } } })
    const profileById = new Map(profiles.map((profile) => [profile.id, profile]))

    return matches.map((match) => {
      const otherUserId = match.user1Id === userId ? match.user2Id : match.user1Id
      const profile = profileById.get(otherUserId)
      return {
        matchId: match.id,
        matchedAt: match.createdAt,
        userId: otherUserId,
        name: profile?.name ?? 'Unknown',
        age: profile?.age ?? null,
        photoPath: profile?.photoPath ?? null,
      }
    })
  }

  async unmatch(userId: string, matchId: string) {
    const match = await this.prisma.match.findUnique({ where: { id: matchId } })
    if (!match || (match.user1Id !== userId && match.user2Id !== userId)) {
      throw new NotFoundException('Match not found.')
    }
    await this.prisma.match.delete({ where: { id: matchId } })
  }
}
```

- [ ] **Step 2: Create `src/matches/matches.controller.ts`**

```ts
import { Controller, Delete, Get, Param, Req, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { MatchesService } from './matches.service'

@Controller('matches')
@UseGuards(JwtAuthGuard)
export class MatchesController {
  constructor(private readonly matchesService: MatchesService) {}

  @Get()
  list(@Req() req: { user: { id: string } }) {
    return this.matchesService.listForUser(req.user.id)
  }

  @Delete(':matchId')
  async unmatch(@Req() req: { user: { id: string } }, @Param('matchId') matchId: string) {
    await this.matchesService.unmatch(req.user.id, matchId)
    return { success: true }
  }
}
```

- [ ] **Step 3: Create `src/matches/matches.module.ts`**

```ts
import { Module } from '@nestjs/common'
import { MatchesController } from './matches.controller'
import { MatchesService } from './matches.service'

@Module({
  controllers: [MatchesController],
  providers: [MatchesService],
})
export class MatchesModule {}
```

- [ ] **Step 4: Modify `src/app.module.ts`** — import `MatchesModule`

```ts
import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { AppController } from './app.controller'
import { AuthModule } from './auth/auth.module'
import { DiscoveryModule } from './discovery/discovery.module'
import { MatchesModule } from './matches/matches.module'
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
  ],
  controllers: [AppController],
})
export class AppModule {}
```

- [ ] **Step 5: Verify manually with curl**

```bash
cd /Users/gymylhlabanero/StudioProjects/dating-app-backend
npm run start:dev &
DEV_PID=$!
sleep 5

echo "test content" > /tmp/test-photo.jpg

echo "--- signup A ---"
A_RESPONSE=$(curl -s -X POST http://localhost:3001/auth/signup \
  -F "email=listA@example.com" -F "password=Passw0rd!" \
  -F "name=ListA" -F "age=25" -F "photo=@/tmp/test-photo.jpg;type=image/jpeg")
A_TOKEN=$(echo "$A_RESPONSE" | node -e "process.stdin.on('data', d => console.log(JSON.parse(d).accessToken))")
A_ID=$(node -e "console.log(JSON.parse(Buffer.from('$A_TOKEN'.split('.')[1], 'base64url').toString()).sub)")

echo "--- signup B ---"
B_RESPONSE=$(curl -s -X POST http://localhost:3001/auth/signup \
  -F "email=listB@example.com" -F "password=Passw0rd!" \
  -F "name=ListB" -F "age=26" -F "photo=@/tmp/test-photo.jpg;type=image/jpeg")
B_TOKEN=$(echo "$B_RESPONSE" | node -e "process.stdin.on('data', d => console.log(JSON.parse(d).accessToken))")
B_ID=$(node -e "console.log(JSON.parse(Buffer.from('$B_TOKEN'.split('.')[1], 'base64url').toString()).sub)")

echo "--- mutual like to create a match ---"
curl -s -X POST http://localhost:3001/discovery/swipe \
  -H "Authorization: Bearer $A_TOKEN" -H "Content-Type: application/json" \
  -d "{\"targetUserId\":\"$B_ID\",\"liked\":true}" > /dev/null
MATCH_RESPONSE=$(curl -s -X POST http://localhost:3001/discovery/swipe \
  -H "Authorization: Bearer $B_TOKEN" -H "Content-Type: application/json" \
  -d "{\"targetUserId\":\"$A_ID\",\"liked\":true}")
MATCH_ID=$(echo "$MATCH_RESPONSE" | node -e "process.stdin.on('data', d => console.log(JSON.parse(d).matchId))")

echo "--- GET /matches for A ---"
curl -s http://localhost:3001/matches -H "Authorization: Bearer $A_TOKEN"

echo ""
echo "--- DELETE /matches/:matchId (A unmatches) ---"
curl -s -X DELETE http://localhost:3001/matches/$MATCH_ID -H "Authorization: Bearer $A_TOKEN"

echo ""
echo "--- GET /matches for A (now empty) ---"
curl -s http://localhost:3001/matches -H "Authorization: Bearer $A_TOKEN"

echo ""
echo "--- DELETE /matches/:matchId again (404) ---"
curl -s http://localhost:3001/matches/$MATCH_ID -X DELETE -H "Authorization: Bearer $A_TOKEN"

echo ""
kill $DEV_PID 2>/dev/null
wait 2>/dev/null
```

Expected:
- `GET /matches` for A: `[{"matchId":"...","matchedAt":"...","userId":"<B_ID>","name":"ListB","age":26,"photoPath":"..."}]`
- `DELETE /matches/:matchId`: `{"success":true}`
- `GET /matches` after delete: `[]`
- `DELETE` again: `{"statusCode":404,"message":"Match not found."}`

- [ ] **Step 6: Commit**

```bash
git add src/matches src/app.module.ts
git commit -m "feat: add match list and unmatch endpoints"
```

---

### Task 6: Frontend — City Field on Profile (Type, Edit Form, View, Nav Links)

**Files (repo: `dating-app`):**
- Create: `lib/cities.ts`
- Modify: `types/profile.ts`
- Modify: `app/profile/edit/EditProfileForm.tsx`
- Modify: `app/profile/edit/actions.ts`
- Modify: `app/profile/page.tsx`
- Modify: `middleware.ts`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: backend `PATCH /profiles/me` accepting `city` (Task 2), `Profile` type (existing, extended here).
- Produces: `CITY_NAMES: readonly string[]` from `@/lib/cities` (used by Task 7's filter form); `Profile.city: string | null` (used by Task 7); `middleware.ts` now protects `/discover*` and `/matches*` too (used by Tasks 7 and 9, avoiding a second edit to this file); `.page-nav` CSS class (used by Tasks 7 and 9).

- [ ] **Step 1: Create `lib/cities.ts`**

```ts
export const CITY_NAMES = [
  'Manila',
  'Quezon City',
  'Makati',
  'Cebu City',
  'Davao City',
  'Zamboanga City',
  'Cagayan de Oro',
  'Iloilo City',
  'Baguio',
  'Antipolo',
  'General Santos',
  'Bacolod',
] as const

export type CityName = (typeof CITY_NAMES)[number]
```

- [ ] **Step 2: Modify `types/profile.ts`** — add `city`

```ts
export type Profile = {
  id: string
  name: string
  age: number
  bio: string | null
  photoPath: string | null
  city: string | null
  createdAt: string
}
```

- [ ] **Step 3: Modify `app/profile/edit/EditProfileForm.tsx`** — add a city `<select>`

```tsx
'use client'

import { useFormState, useFormStatus } from 'react-dom'
import { CITY_NAMES } from '@/lib/cities'
import type { Profile } from '@/types/profile'
import { updateProfile, type EditProfileState } from './actions'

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
          City
          <select name="city" defaultValue={profile.city ?? ''}>
            <option value="">Not set</option>
            {CITY_NAMES.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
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

- [ ] **Step 4: Modify `app/profile/edit/actions.ts`** — forward `city` when set

```ts
'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'

export type EditProfileState = { error: string | null }

export async function updateProfile(_prevState: EditProfileState, formData: FormData): Promise<EditProfileState> {
  const token = getAuthCookie()

  if (!token) {
    redirect('/login')
  }

  const payload = new FormData()
  payload.set('name', formData.get('name') ?? '')
  payload.set('bio', formData.get('bio') ?? '')

  const city = formData.get('city')
  if (typeof city === 'string' && city.length > 0) {
    payload.set('city', city)
  }

  const photo = formData.get('photo')
  if (photo instanceof File && photo.size > 0) {
    payload.set('photo', photo)
  }

  const result = await apiFetch('/profiles/me', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: payload,
  })

  if (!result.ok) {
    return { error: result.error }
  }

  revalidatePath('/profile')
  redirect('/profile')
}
```

- [ ] **Step 5: Modify `app/profile/page.tsx`** — show city, add nav links to Discover/Matches

```tsx
import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { Profile } from '@/types/profile'
import { logout } from './actions'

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
    <main className="profile-page">
      <nav className="page-nav">
        <a href="/discover">Discover</a> · <a href="/matches">Matches</a>
      </nav>
      <img src={photoUrl} alt={`${profile.name}'s profile photo`} />
      <h1>{profile.name}</h1>
      <p>Age: {profile.age}</p>
      <p>{profile.bio}</p>
      {profile.city && <p>City: {profile.city}</p>}
      <a href="/profile/edit">Edit profile</a>
      <form action={logout}>
        <button type="submit">Log out</button>
      </form>
    </main>
  )
}
```

- [ ] **Step 6: Modify `middleware.ts`** — protect `/discover*` and `/matches*`

```ts
import { jwtVerify } from 'jose'
import { NextResponse, type NextRequest } from 'next/server'

const PROTECTED_PREFIXES = ['/profile', '/discover', '/matches']
const AUTH_COOKIE_NAME = 'bambi_token' // must match lib/auth-cookie.ts
const secret = new TextEncoder().encode(process.env.JWT_SECRET)

export async function middleware(request: NextRequest) {
  const isProtected = PROTECTED_PREFIXES.some((prefix) => request.nextUrl.pathname.startsWith(prefix))

  if (!isProtected) {
    return NextResponse.next()
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value

  if (!token) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  try {
    await jwtVerify(token, secret)
    return NextResponse.next()
  } catch {
    return NextResponse.redirect(new URL('/login', request.url))
  }
}

export const config = {
  matcher: ['/profile/:path*', '/discover/:path*', '/matches/:path*'],
}
```

- [ ] **Step 7: Modify `app/globals.css`** — add `.page-nav`

Append to the end of the file:

```css
.page-nav {
  text-align: center;
  padding: 1rem;
}

.page-nav a {
  color: var(--color-brand-brown);
}
```

- [ ] **Step 8: Verify manually in a browser**

With the backend running (`cd ../dating-app-backend && docker compose up -d && npm run start:dev`) and this app's dev server running (`npm run dev`):
1. Log in, go to `/profile/edit`, select a city, save → redirected to `/profile`, city shown as "City: <chosen city>".
2. Edit again → the city `<select>` is pre-filled with the saved value.
3. Visit `/discover` and `/matches` directly while logged out → both redirect to `/login` (both pages 404 until Tasks 7/9 exist, but the redirect must happen first — check the URL bar, not the page content).
4. From `/profile`, click "Discover" and "Matches" links → confirm they navigate (404 is expected content until later tasks).

Stop both dev servers when done.

- [ ] **Step 9: Commit**

```bash
git add lib/cities.ts types/profile.ts app/profile/edit/EditProfileForm.tsx app/profile/edit/actions.ts app/profile/page.tsx middleware.ts app/globals.css
git commit -m "feat: add city to profile, protect discovery/matches routes"
```

---

### Task 7: Frontend — Discover Page (Filters, Queue, Buttons, Match Modal)

**Files (repo: `dating-app`):**
- Create: `types/discovery.ts`
- Create: `app/discover/actions.ts`
- Create: `app/discover/SwipeDeck.tsx`
- Create: `app/discover/page.tsx`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: `apiFetch` (existing, `@/lib/api`), `getAuthCookie` (existing, `@/lib/auth-cookie`), `Profile` type (Task 6), backend `GET /discovery/queue` and `POST /discovery/swipe` (Tasks 3-4), middleware protection (Task 6).
- Produces: `/discover` route with Like/Skip buttons (drag gesture added in Task 8); `SwipeResult` type from `@/types/discovery`; `fetchQueue`/`swipe` server actions from `./actions` (used by Task 8, same file).

- [ ] **Step 1: Create `types/discovery.ts`**

```ts
export type SwipeResult = { matched: boolean; matchId?: string }

export type QueueFilters = {
  minAge?: number
  maxAge?: number
  maxDistanceKm?: number
}
```

- [ ] **Step 2: Create `app/discover/actions.ts`**

```ts
'use server'

import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { QueueFilters, SwipeResult } from '@/types/discovery'
import type { Profile } from '@/types/profile'

export async function fetchQueue(filters: QueueFilters): Promise<Profile[]> {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const params = new URLSearchParams()
  if (filters.minAge !== undefined) params.set('minAge', String(filters.minAge))
  if (filters.maxAge !== undefined) params.set('maxAge', String(filters.maxAge))
  if (filters.maxDistanceKm !== undefined) params.set('maxDistanceKm', String(filters.maxDistanceKm))

  const result = await apiFetch<Profile[]>(`/discovery/queue?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })

  return result.ok ? result.data : []
}

export async function swipe(targetUserId: string, liked: boolean): Promise<SwipeResult> {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const result = await apiFetch<SwipeResult>('/discovery/swipe', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ targetUserId, liked }),
  })

  return result.ok ? result.data : { matched: false }
}
```

- [ ] **Step 3: Create `app/discover/SwipeDeck.tsx`**

```tsx
'use client'

import { useState } from 'react'
import type { QueueFilters } from '@/types/discovery'
import type { Profile } from '@/types/profile'
import { fetchQueue, swipe } from './actions'

const REFILL_THRESHOLD = 5

export function SwipeDeck({ ownCity, initialQueue }: { ownCity: string | null; initialQueue: Profile[] }) {
  const [queue, setQueue] = useState(initialQueue)
  const [minAge, setMinAge] = useState('')
  const [maxAge, setMaxAge] = useState('')
  const [maxDistanceKm, setMaxDistanceKm] = useState('')
  const [matchName, setMatchName] = useState<string | null>(null)
  const [isApplying, setIsApplying] = useState(false)

  function currentFilters(): QueueFilters {
    return {
      minAge: minAge ? Number(minAge) : undefined,
      maxAge: maxAge ? Number(maxAge) : undefined,
      maxDistanceKm: maxDistanceKm ? Number(maxDistanceKm) : undefined,
    }
  }

  async function applyFilters() {
    setIsApplying(true)
    const next = await fetchQueue(currentFilters())
    setQueue(next)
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
      const more = await fetchQueue(currentFilters())
      setQueue((current) => {
        const currentIds = new Set(current.map((p) => p.id))
        return [...current, ...more.filter((p) => !currentIds.has(p.id))]
      })
    }
  }

  const top = queue[0]

  return (
    <main className="discover-page">
      <nav className="page-nav">
        <a href="/profile">My profile</a> · <a href="/matches">Matches</a>
      </nav>

      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault()
          applyFilters()
        }}
      >
        <label>
          Min age
          <input type="number" min={18} value={minAge} onChange={(e) => setMinAge(e.target.value)} />
        </label>
        <label>
          Max age
          <input type="number" min={18} value={maxAge} onChange={(e) => setMaxAge(e.target.value)} />
        </label>
        <label>
          Max distance (km)
          <input
            type="number"
            min={1}
            value={maxDistanceKm}
            onChange={(e) => setMaxDistanceKm(e.target.value)}
            disabled={!ownCity}
          />
        </label>
        <button type="submit" disabled={isApplying}>
          Apply filters
        </button>
      </form>
      {!ownCity && <p className="filters-hint">Set your city in your profile to filter by distance.</p>}

      {top ? (
        <div className="swipe-card">
          {top.photoPath && (
            <img src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${top.id}`} alt={`${top.name}'s profile photo`} />
          )}
          <h2>
            {top.name}, {top.age}
          </h2>
          <p>{top.bio}</p>
          <div className="swipe-actions">
            <button onClick={() => handleSwipe(top, false)}>Skip</button>
            <button onClick={() => handleSwipe(top, true)}>Like</button>
          </div>
        </div>
      ) : (
        <p className="empty-state">No more profiles. Try loosening your filters.</p>
      )}

      {matchName && (
        <div className="match-modal">
          <div className="match-modal-content">
            <h2>It&apos;s a match!</h2>
            <p>You and {matchName} liked each other.</p>
            <button onClick={() => setMatchName(null)}>Keep swiping</button>
          </div>
        </div>
      )}
    </main>
  )
}
```

- [ ] **Step 4: Create `app/discover/page.tsx`**

```tsx
import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { Profile } from '@/types/profile'
import { fetchQueue } from './actions'
import { SwipeDeck } from './SwipeDeck'

export default async function DiscoverPage() {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const ownResult = await apiFetch<Profile>('/profiles/me', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })
  if (!ownResult.ok) {
    redirect('/login')
  }

  const initialQueue = await fetchQueue({})

  return <SwipeDeck ownCity={ownResult.data.city} initialQueue={initialQueue} />
}
```

- [ ] **Step 5: Modify `app/globals.css`** — append discover-page styles

```css
.discover-page {
  max-width: 480px;
  margin: 0 auto 3rem;
  padding: 0 1rem;
  text-align: center;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  justify-content: center;
  margin-bottom: 1rem;
}

.filters label {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.875rem;
}

.filters-hint {
  color: var(--color-brand-brown);
  font-size: 0.875rem;
  margin-bottom: 1.5rem;
}

.swipe-card {
  border: 1px solid var(--color-brand-brown-light);
  border-radius: 1rem;
  padding: 1.5rem;
  touch-action: none;
  user-select: none;
}

.swipe-card img {
  width: 100%;
  max-height: 320px;
  object-fit: cover;
  border-radius: 0.75rem;
}

.swipe-actions {
  display: flex;
  justify-content: center;
  gap: 1rem;
  margin-top: 1rem;
}

.empty-state {
  color: var(--color-text);
  margin-top: 2rem;
}

.match-modal {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
}

.match-modal-content {
  background: var(--color-white);
  padding: 2rem;
  border-radius: 1rem;
  text-align: center;
}
```

- [ ] **Step 6: Verify manually in a browser**

With the backend running and seeded with two accounts that will mutually like each other (reuse the `matchA@example.com` / `matchB@example.com` accounts from Task 4's curl script, or sign up two fresh ones with the same city set on both via `/profile/edit`):
1. Log in as account A, visit `/discover` → see account B's card with name/age/bio/photo.
2. Click "Like" → no match modal yet (B hasn't liked back through the UI).
3. Log out, log in as account B, visit `/discover` → see account A's card, click "Like" → "It's a match!" modal appears.
4. Log back in as account A, visit `/discover` again → account B no longer appears (already swiped).
5. Keep skipping/liking until the queue is empty → "No more profiles" message shown.
6. With no city set on your profile, the "Max distance" filter input is disabled and the hint text is visible. Set a city, reload `/discover` → the input becomes enabled.

Stop both dev servers when done.

- [ ] **Step 7: Commit**

```bash
git add types/discovery.ts app/discover app/globals.css
git commit -m "feat: add discover page with filters, queue, and match modal"
```

---

### Task 8: Frontend — Drag-to-Swipe Gesture

**Files (repo: `dating-app`):**
- Create: `app/discover/SwipeCard.tsx`
- Modify: `app/discover/SwipeDeck.tsx` (use `SwipeCard` instead of the inline card markup)

**Interfaces:**
- Consumes: `Profile` type (Task 6).
- Produces: `SwipeCard` component (`{ profile: Profile, onSwipe: (liked: boolean) => void }`) rendering a draggable card — dragging past ±100px and releasing calls `onSwipe`; a smaller drag snaps back with no swipe. Buttons inside the card call the same `onSwipe` callback, so both interaction styles produce identical results.

- [ ] **Step 1: Create `app/discover/SwipeCard.tsx`**

```tsx
'use client'

import { useRef, useState } from 'react'
import type { Profile } from '@/types/profile'

const SWIPE_THRESHOLD_PX = 100

export function SwipeCard({ profile, onSwipe }: { profile: Profile; onSwipe: (liked: boolean) => void }) {
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)
  const startX = useRef(0)

  function handlePointerDown(e: React.PointerEvent) {
    setDragging(true)
    startX.current = e.clientX
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (!dragging) return
    setDragX(e.clientX - startX.current)
  }

  function handlePointerUp() {
    if (!dragging) return
    setDragging(false)
    if (dragX > SWIPE_THRESHOLD_PX) {
      onSwipe(true)
    } else if (dragX < -SWIPE_THRESHOLD_PX) {
      onSwipe(false)
    }
    setDragX(0)
  }

  const rotation = dragX / 10

  return (
    <div
      className="swipe-card"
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
        <img src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${profile.id}`} alt={`${profile.name}'s profile photo`} />
      )}
      <h2>
        {profile.name}, {profile.age}
      </h2>
      <p>{profile.bio}</p>
      <div className="swipe-actions">
        <button onClick={() => onSwipe(false)}>Skip</button>
        <button onClick={() => onSwipe(true)}>Like</button>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Modify `app/discover/SwipeDeck.tsx`** — render `SwipeCard` for the top profile

```tsx
'use client'

import { useState } from 'react'
import type { QueueFilters } from '@/types/discovery'
import type { Profile } from '@/types/profile'
import { fetchQueue, swipe } from './actions'
import { SwipeCard } from './SwipeCard'

const REFILL_THRESHOLD = 5

export function SwipeDeck({ ownCity, initialQueue }: { ownCity: string | null; initialQueue: Profile[] }) {
  const [queue, setQueue] = useState(initialQueue)
  const [minAge, setMinAge] = useState('')
  const [maxAge, setMaxAge] = useState('')
  const [maxDistanceKm, setMaxDistanceKm] = useState('')
  const [matchName, setMatchName] = useState<string | null>(null)
  const [isApplying, setIsApplying] = useState(false)

  function currentFilters(): QueueFilters {
    return {
      minAge: minAge ? Number(minAge) : undefined,
      maxAge: maxAge ? Number(maxAge) : undefined,
      maxDistanceKm: maxDistanceKm ? Number(maxDistanceKm) : undefined,
    }
  }

  async function applyFilters() {
    setIsApplying(true)
    const next = await fetchQueue(currentFilters())
    setQueue(next)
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
      const more = await fetchQueue(currentFilters())
      setQueue((current) => {
        const currentIds = new Set(current.map((p) => p.id))
        return [...current, ...more.filter((p) => !currentIds.has(p.id))]
      })
    }
  }

  const top = queue[0]

  return (
    <main className="discover-page">
      <nav className="page-nav">
        <a href="/profile">My profile</a> · <a href="/matches">Matches</a>
      </nav>

      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault()
          applyFilters()
        }}
      >
        <label>
          Min age
          <input type="number" min={18} value={minAge} onChange={(e) => setMinAge(e.target.value)} />
        </label>
        <label>
          Max age
          <input type="number" min={18} value={maxAge} onChange={(e) => setMaxAge(e.target.value)} />
        </label>
        <label>
          Max distance (km)
          <input
            type="number"
            min={1}
            value={maxDistanceKm}
            onChange={(e) => setMaxDistanceKm(e.target.value)}
            disabled={!ownCity}
          />
        </label>
        <button type="submit" disabled={isApplying}>
          Apply filters
        </button>
      </form>
      {!ownCity && <p className="filters-hint">Set your city in your profile to filter by distance.</p>}

      {top ? (
        <SwipeCard profile={top} onSwipe={(liked) => handleSwipe(top, liked)} />
      ) : (
        <p className="empty-state">No more profiles. Try loosening your filters.</p>
      )}

      {matchName && (
        <div className="match-modal">
          <div className="match-modal-content">
            <h2>It&apos;s a match!</h2>
            <p>You and {matchName} liked each other.</p>
            <button onClick={() => setMatchName(null)}>Keep swiping</button>
          </div>
        </div>
      )}
    </main>
  )
}
```

- [ ] **Step 3: Verify manually in a browser**

With the backend running, visit `/discover` as a logged-in user with at least one candidate in the queue:
1. Click-and-drag the card to the right past roughly a third of its width, then release → the card is removed and a "Like" swipe is recorded (confirm by reloading `/discover` — the same profile doesn't reappear).
2. Drag left past the same distance → recorded as a "Skip".
3. Drag only a small amount and release → the card snaps back to center, no swipe recorded (the same profile still appears after reloading).
4. The Like/Skip buttons inside the card still work as a non-drag fallback.

Stop both dev servers when done.

- [ ] **Step 4: Commit**

```bash
git add app/discover/SwipeCard.tsx app/discover/SwipeDeck.tsx
git commit -m "feat: add drag-to-swipe gesture to the discover card"
```

---

### Task 9: Frontend — Matches Page (List + Unmatch)

**Files (repo: `dating-app`):**
- Create: `types/match.ts`
- Create: `app/matches/actions.ts`
- Create: `app/matches/MatchList.tsx`
- Create: `app/matches/page.tsx`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: `apiFetch` (existing), `getAuthCookie` (existing), backend `GET /matches` and `DELETE /matches/:matchId` (Task 5), middleware protection (Task 6).
- Produces: `/matches` route.

- [ ] **Step 1: Create `types/match.ts`**

```ts
export type MatchSummary = {
  matchId: string
  matchedAt: string
  userId: string
  name: string
  age: number | null
  photoPath: string | null
}
```

- [ ] **Step 2: Create `app/matches/actions.ts`**

```ts
'use server'

import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'

export async function unmatch(matchId: string): Promise<{ error: string | null }> {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const result = await apiFetch(`/matches/${matchId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  })

  return result.ok ? { error: null } : { error: result.error }
}
```

- [ ] **Step 3: Create `app/matches/MatchList.tsx`**

```tsx
'use client'

import { useState } from 'react'
import type { MatchSummary } from '@/types/match'
import { unmatch } from './actions'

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
    return <p className="empty-state">No matches yet. Go swipe on the Discover page!</p>
  }

  return (
    <div className="matches-page">
      {error && <p className="form-error">{error}</p>}
      {matches.map((match) => (
        <div className="match-card" key={match.matchId}>
          {match.photoPath && (
            <img
              src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${match.userId}`}
              alt={`${match.name}'s profile photo`}
            />
          )}
          <h2>
            {match.name}
            {match.age !== null ? `, ${match.age}` : ''}
          </h2>
          <p>Matched {new Date(match.matchedAt).toLocaleDateString()}</p>
          {confirmingId === match.matchId ? (
            <div className="unmatch-confirm">
              <p>Unmatch {match.name}?</p>
              <button onClick={() => handleUnmatch(match.matchId)}>Yes, unmatch</button>
              <button onClick={() => setConfirmingId(null)}>Cancel</button>
            </div>
          ) : (
            <button onClick={() => setConfirmingId(match.matchId)}>Unmatch</button>
          )}
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 4: Create `app/matches/page.tsx`**

```tsx
import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { MatchSummary } from '@/types/match'
import { MatchList } from './MatchList'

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
    <main>
      <nav className="page-nav">
        <a href="/profile">My profile</a> · <a href="/discover">Discover</a>
      </nav>
      <MatchList initialMatches={result.ok ? result.data : []} />
    </main>
  )
}
```

- [ ] **Step 5: Modify `app/globals.css`** — append matches-page styles

```css
.matches-page {
  max-width: 640px;
  margin: 0 auto 3rem;
  padding: 0 1rem;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 1.5rem;
}

.match-card {
  border: 1px solid var(--color-brand-brown-light);
  border-radius: 1rem;
  padding: 1rem;
  text-align: center;
}

.match-card img {
  width: 100%;
  height: 180px;
  object-fit: cover;
  border-radius: 0.75rem;
}

.unmatch-confirm {
  margin-top: 0.5rem;
}
```

- [ ] **Step 6: Verify manually in a browser**

With the backend running and two accounts that have mutually liked each other (via `/discover`, Tasks 7-8):
1. Visit `/matches` as either account → the other account's match card is shown with name, age, photo, and matched date.
2. Click "Unmatch" → a confirm prompt appears inline; click "Cancel" → prompt closes, match still listed.
3. Click "Unmatch" again, then "Yes, unmatch" → the card disappears immediately.
4. Reload `/matches` → the match does not reappear.
5. Visit `/discover` as that account → the unmatched profile does not resurface (it's still excluded via the permanent `Swipe` record).
6. Log in as an account with zero matches → "No matches yet. Go swipe on the Discover page!" is shown.

Stop both dev servers when done.

- [ ] **Step 7: Commit**

```bash
git add types/match.ts app/matches app/globals.css
git commit -m "feat: add matches page with unmatch"
```
