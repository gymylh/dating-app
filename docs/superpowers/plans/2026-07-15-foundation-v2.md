# Foundation Implementation Plan (v2 — NestJS/Postgres/Fly.io)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Supersedes:** `docs/superpowers/plans/2026-07-15-foundation.md` (Supabase-based) — that plan's Tasks 2-8 are obsolete and must not be resumed. Its Task 1 (Next.js scaffold) is still valid and is treated as already-done prior context here (see Global Constraints).

**Goal:** Build the Bambi dating-app foundation — landing page, JWT-based auth, and single-photo profile management — as two apps: a Next.js frontend (this repo) and a new NestJS backend (`../dating-app-backend`) backed by plain PostgreSQL via Prisma.

**Architecture:** Next.js App Router frontend calls a separate NestJS REST API for all mutations and reads. The backend owns Postgres (via Prisma) and issues JWTs (Passport + bcryptjs) on signup/login; the frontend stores the JWT in an httpOnly cookie (never exposed to browser JS) and forwards it as a Bearer token on server-side calls to the backend. `middleware.ts` verifies the JWT's signature directly (via `jose`) to gate `/profile*` without calling the backend. Profile photos are saved to disk on the backend and served through a dedicated route.

**Tech Stack:** Frontend — Next.js 14 (App Router), TypeScript, `jose`. Backend — NestJS 10, TypeScript, Prisma + PostgreSQL, `@nestjs/jwt` + `@nestjs/passport` + `passport-jwt`, `bcryptjs`, `class-validator`/`class-transformer`, Multer (memory storage). Local dev DB via Docker Compose.

## Global Constraints

- TypeScript only, both repos. Frontend: App Router only, no Pages Router.
- No automated tests in this sub-project, either repo — every task's verification step is manual (curl for the backend, browser for the frontend), per the spec's Testing section.
- Never include Claude as a contributor in any commit, either repo — no `Co-Authored-By` line, per `AGENTS.md`. Task 1 of this plan creates a matching `AGENTS.md` in the new backend repo.
- Landing page copy is placeholder text (spec: Explicit Non-Goals) — unchanged from the original Task 1.
- One profile photo per user, no gallery. No email verification, no password-reset flow. No minimum-age validation — age is a plain collected number. (spec: Explicit Non-Goals)
- Fly.io deployment and GitHub remote setup are explicit non-goals for this plan — do not add tasks for them.
- Brand: name "Bambi"; colors light brown (`#a9744f` / `#e7d7c9`) and white — already implemented in `app/globals.css` (Task 1, prior context).
- **Cross-repo secret:** the backend's `JWT_SECRET` (in `dating-app-backend/.env`) and the frontend's `JWT_SECRET` (in `dating-app/.env.local`) MUST be the byte-for-byte identical string — the frontend verifies the JWT's signature independently in `middleware.ts` without calling the backend. A mismatch makes every login look invalid.
- Fixed ports for local dev: backend NestJS app on `3001`, local Postgres (via Docker Compose) on host port `5433`, frontend Next.js dev server on `3000` (Next.js default).
- Auth cookie name is the literal string `bambi_token` — used identically in `lib/auth-cookie.ts` and `middleware.ts` (frontend).

## Prior Context (already done, not part of this plan's tasks)

In this repo (`dating-app`), from the original plan's Task 1: `package.json` (Next.js `^14.2.35`, React/React-DOM `18.3.1`, TypeScript `5.5.4` — no Supabase deps, those were removed), `tsconfig.json` (path alias `@/*`), `next.config.js`, `.gitignore`, `.nvmrc` (pins Node 20), `app/layout.tsx`, `app/globals.css` (full brand stylesheet: `.hero`, `.cta`, `.about`, `.footer`, `.auth-page`, `.form-error`, `.profile-page`), `app/page.tsx` (temporary placeholder, replaced by Task 4 below).

---

### Task 1: Backend Scaffold — NestJS + Docker Compose Postgres + Prisma Schema

**Files (new repo at `/Users/gymylhlabanero/StudioProjects/dating-app-backend`):**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `nest-cli.json`
- Create: `.gitignore`
- Create: `.nvmrc`
- Create: `AGENTS.md`
- Create: `docker-compose.yml`
- Create: `.env.example`
- Create: `prisma/schema.prisma`
- Create: `src/main.ts`
- Create: `src/app.module.ts`
- Create: `src/app.controller.ts`
- Create: `src/prisma/prisma.service.ts`
- Create: `src/prisma/prisma.module.ts`

**Interfaces:**
- Consumes: nothing (first task in this repo).
- Produces: a booting NestJS app on `http://localhost:3001` (`GET /` → `"Bambi API"`); `PrismaService`/`PrismaModule` (global — any later module can inject `PrismaService` without importing `PrismaModule`); Prisma models `User` (`id, email, passwordHash, createdAt`) and `Profile` (`id` — shared with `User.id`, `name, age, bio, photoPath, createdAt`).

- [ ] **Step 1: Create the repo directory and initialize git**

```bash
mkdir -p /Users/gymylhlabanero/StudioProjects/dating-app-backend
cd /Users/gymylhlabanero/StudioProjects/dating-app-backend
git init
```

- [ ] **Step 2: Create `package.json`**

```json
{
  "name": "bambi-backend",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "build": "nest build",
    "start": "nest start",
    "start:dev": "nest start --watch",
    "start:prod": "node dist/main",
    "postinstall": "prisma generate"
  },
  "dependencies": {
    "@nestjs/common": "^10.4.15",
    "@nestjs/config": "^3.3.0",
    "@nestjs/core": "^10.4.15",
    "@nestjs/jwt": "^10.2.0",
    "@nestjs/passport": "^10.0.3",
    "@nestjs/platform-express": "^10.4.15",
    "@prisma/client": "^5.22.0",
    "bcryptjs": "^2.4.3",
    "class-transformer": "^0.5.1",
    "class-validator": "^0.14.1",
    "passport": "^0.7.0",
    "passport-jwt": "^4.0.1",
    "reflect-metadata": "^0.2.2",
    "rxjs": "^7.8.1"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.4.9",
    "@types/bcryptjs": "^2.4.6",
    "@types/express": "^4.17.21",
    "@types/multer": "^1.4.12",
    "@types/node": "^20.14.15",
    "@types/passport-jwt": "^4.0.1",
    "prisma": "^5.22.0",
    "typescript": "^5.5.4"
  }
}
```

- [ ] **Step 3: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "module": "commonjs",
    "declaration": true,
    "removeComments": true,
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "allowSyntheticDefaultImports": true,
    "target": "ES2021",
    "sourceMap": true,
    "outDir": "./dist",
    "baseUrl": "./",
    "incremental": true,
    "skipLibCheck": true,
    "strictNullChecks": true,
    "noImplicitAny": true,
    "strictBindCallApply": false,
    "forceConsistentCasingInFileNames": true,
    "noFallthroughCasesInSwitch": false
  }
}
```

- [ ] **Step 4: Create `nest-cli.json`**

```json
{
  "$schema": "https://json.schemastore.org/nest-cli",
  "collection": "@nestjs/schematics",
  "sourceRoot": "src",
  "compilerOptions": {
    "deleteOutDir": true
  }
}
```

- [ ] **Step 5: Create `.gitignore`**

```
node_modules
dist
.env
uploads
```

- [ ] **Step 6: Create `.nvmrc`**

```
20
```

- [ ] **Step 7: Create `AGENTS.md`**

```markdown
# Agent Rules

## Hard Rules

- Never include Claude as a contributor to the codebase. No `Co-Authored-By: Claude` (or any variant) in commits, PRs, or any other contribution metadata.
```

- [ ] **Step 8: Create `docker-compose.yml`**

```yaml
services:
  postgres:
    image: postgres:16
    restart: unless-stopped
    environment:
      POSTGRES_USER: bambi
      POSTGRES_PASSWORD: bambi
      POSTGRES_DB: bambi
    ports:
      - "5433:5432"
    volumes:
      - bambi_postgres_data:/var/lib/postgresql/data

volumes:
  bambi_postgres_data:
```

- [ ] **Step 9: Create `.env.example`**

```
DATABASE_URL="postgresql://bambi:bambi@localhost:5433/bambi?schema=public"
JWT_SECRET="change-me-to-a-long-random-string"
UPLOADS_DIR="./uploads"
PORT=3001
```

- [ ] **Step 10: Create your local `.env`**

```bash
cp .env.example .env
```

Then edit `.env` and replace `JWT_SECRET` with a real random value:

```bash
openssl rand -hex 32
```

Paste the output as the value of `JWT_SECRET` in `.env`. **Remember this exact value** — it must be copied byte-for-byte into the frontend's `.env.local` as `JWT_SECRET` in a later task (see Global Constraints).

- [ ] **Step 11: Create `prisma/schema.prisma`**

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id           String   @id @default(uuid())
  email        String   @unique
  passwordHash String
  createdAt    DateTime @default(now())
  profile      Profile?
}

model Profile {
  id        String   @id
  user      User     @relation(fields: [id], references: [id], onDelete: Cascade)
  name      String
  age       Int
  bio       String?
  photoPath String?
  createdAt DateTime @default(now())
}
```

- [ ] **Step 12: Create `src/main.ts`**

```ts
import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { ValidationPipe } from '@nestjs/common'
import { AppModule } from './app.module'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    })
  )
  const port = process.env.PORT ? Number(process.env.PORT) : 3001
  await app.listen(port)
}
bootstrap()
```

- [ ] **Step 13: Create `src/app.controller.ts`**

```ts
import { Controller, Get } from '@nestjs/common'

@Controller()
export class AppController {
  @Get()
  getHealth(): string {
    return 'Bambi API'
  }
}
```

- [ ] **Step 14: Create `src/prisma/prisma.service.ts`**

```ts
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { PrismaClient } from '@prisma/client'

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect()
  }

  async onModuleDestroy() {
    await this.$disconnect()
  }
}
```

- [ ] **Step 15: Create `src/prisma/prisma.module.ts`**

```ts
import { Global, Module } from '@nestjs/common'
import { PrismaService } from './prisma.service'

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

- [ ] **Step 16: Create `src/app.module.ts`**

```ts
import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { AppController } from './app.controller'
import { PrismaModule } from './prisma/prisma.module'

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule],
  controllers: [AppController],
})
export class AppModule {}
```

- [ ] **Step 17: Install dependencies**

```bash
export NVM_DIR="$HOME/.nvm" && source "$NVM_DIR/nvm.sh" && nvm use
npm install
```

Expected: completes with no errors.

- [ ] **Step 18: Start local Postgres and run the migration**

```bash
docker compose up -d
npx prisma migrate dev --name init
```

Expected: `docker compose up -d` reports the `postgres` container running; `prisma migrate dev` prints "Your database is now in sync with your schema" and creates `prisma/migrations/`.

- [ ] **Step 19: Verify the app boots**

```bash
npm run start &
DEV_PID=$!
sleep 5
curl -s http://localhost:3000 2>/dev/null
curl -s http://localhost:3001 | grep -o "Bambi API"
kill $DEV_PID 2>/dev/null
wait 2>/dev/null
```

Expected output includes: `Bambi API`

- [ ] **Step 20: Commit**

```bash
git add package.json tsconfig.json nest-cli.json .gitignore .nvmrc AGENTS.md docker-compose.yml .env.example prisma/schema.prisma prisma/migrations src/main.ts src/app.controller.ts src/app.module.ts src/prisma/prisma.service.ts src/prisma/prisma.module.ts package-lock.json
git commit -m "feat: scaffold NestJS backend with Prisma + Postgres"
```

---

### Task 2: Backend Auth — Signup, Login, JWT

**Files:**
- Create: `src/common/photo-storage.ts`
- Create: `src/common/all-exceptions.filter.ts`
- Create: `src/auth/dto/signup.dto.ts`
- Create: `src/auth/dto/login.dto.ts`
- Create: `src/auth/jwt.strategy.ts`
- Create: `src/auth/jwt-auth.guard.ts`
- Create: `src/auth/auth.service.ts`
- Create: `src/auth/auth.controller.ts`
- Create: `src/auth/auth.module.ts`
- Modify: `src/main.ts` (add the global exception filter)
- Modify: `src/app.module.ts` (import `AuthModule`)

**Interfaces:**
- Consumes: `PrismaService` (Task 1, global), `User`/`Profile` Prisma models (Task 1).
- Produces: `POST /auth/signup` (multipart: `email, password, name, age, bio, photo`) → `{ accessToken: string }`; `POST /auth/login` (JSON: `email, password`) → `{ accessToken: string }`; `JwtAuthGuard` (importable from `../auth/jwt-auth.guard`, used by Task 3 to protect routes — attaches `req.user = { id: string }`); `photoUploadOptions` and `savePhoto(userId: string, file: Express.Multer.File): string` from `../common/photo-storage` (used by Task 3 too); all error responses shaped `{ statusCode, message }` via `AllExceptionsFilter`.

- [ ] **Step 1: Create `src/common/photo-storage.ts`**

```ts
import { BadRequestException } from '@nestjs/common'
import { mkdirSync, writeFileSync } from 'fs'
import { memoryStorage } from 'multer'
import { join } from 'path'

export const ALLOWED_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png']
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024

export const photoUploadOptions = {
  storage: memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES },
  fileFilter: (
    _req: unknown,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile: boolean) => void
  ) => {
    if (!ALLOWED_PHOTO_MIME_TYPES.includes(file.mimetype)) {
      callback(new BadRequestException('Photo must be a JPG or PNG file.'), false)
      return
    }
    callback(null, true)
  },
}

export function savePhoto(userId: string, file: Express.Multer.File): string {
  const uploadsDir = process.env.UPLOADS_DIR || './uploads'
  mkdirSync(uploadsDir, { recursive: true })
  const ext = file.mimetype === 'image/png' ? 'png' : 'jpg'
  const relativePath = `${userId}.${ext}`
  writeFileSync(join(uploadsDir, relativePath), file.buffer)
  return relativePath
}
```

- [ ] **Step 2: Create `src/common/all-exceptions.filter.ts`**

```ts
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common'
import type { Response } from 'express'

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp()
    const response = ctx.getResponse<Response>()

    const isHttpException = exception instanceof HttpException
    const statusCode = isHttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR

    const exceptionResponse = isHttpException ? exception.getResponse() : null
    const message =
      isHttpException && typeof exceptionResponse === 'object' && exceptionResponse !== null && 'message' in exceptionResponse
        ? (exceptionResponse as { message: string | string[] }).message
        : isHttpException
          ? exception.message
          : 'Internal server error.'

    response.status(statusCode).json({ statusCode, message })
  }
}
```

- [ ] **Step 3: Create `src/auth/dto/signup.dto.ts`**

```ts
import { Type } from 'class-transformer'
import { IsEmail, IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator'

export class SignupDto {
  @IsEmail()
  email: string

  @IsString()
  @MinLength(8)
  password: string

  @IsString()
  @MinLength(1)
  name: string

  @Type(() => Number)
  @IsInt()
  @Min(1)
  age: number

  @IsOptional()
  @IsString()
  bio?: string
}
```

- [ ] **Step 4: Create `src/auth/dto/login.dto.ts`**

```ts
import { IsEmail, IsString } from 'class-validator'

export class LoginDto {
  @IsEmail()
  email: string

  @IsString()
  password: string
}
```

- [ ] **Step 5: Create `src/auth/jwt.strategy.ts`**

```ts
import { Injectable } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'

type JwtPayload = { sub: string }

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET,
    })
  }

  validate(payload: JwtPayload): { id: string } {
    return { id: payload.sub }
  }
}
```

- [ ] **Step 6: Create `src/auth/jwt-auth.guard.ts`**

```ts
import { Injectable } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
```

- [ ] **Step 7: Create `src/auth/auth.service.ts`**

```ts
import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import * as bcrypt from 'bcryptjs'
import { savePhoto } from '../common/photo-storage'
import { PrismaService } from '../prisma/prisma.service'
import { LoginDto } from './dto/login.dto'
import { SignupDto } from './dto/signup.dto'

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService
  ) {}

  async signup(dto: SignupDto, photo: Express.Multer.File | undefined): Promise<{ accessToken: string }> {
    if (!photo) {
      throw new BadRequestException('Profile photo is required.')
    }

    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } })
    if (existing) {
      throw new ConflictException('Email already registered.')
    }

    const passwordHash = await bcrypt.hash(dto.password, 10)

    const user = await this.prisma.user.create({
      data: { email: dto.email, passwordHash },
    })

    const photoPath = savePhoto(user.id, photo)

    await this.prisma.profile.create({
      data: {
        id: user.id,
        name: dto.name,
        age: dto.age,
        bio: dto.bio ?? null,
        photoPath,
      },
    })

    return { accessToken: this.issueToken(user.id) }
  }

  async login(dto: LoginDto): Promise<{ accessToken: string }> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } })
    if (!user) {
      throw new UnauthorizedException('Invalid email or password.')
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash)
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password.')
    }

    return { accessToken: this.issueToken(user.id) }
  }

  private issueToken(userId: string): string {
    return this.jwtService.sign({ sub: userId })
  }
}
```

- [ ] **Step 8: Create `src/auth/auth.controller.ts`**

```ts
import { Body, Controller, Post, UploadedFile, UseInterceptors } from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { photoUploadOptions } from '../common/photo-storage'
import { AuthService } from './auth.service'
import { LoginDto } from './dto/login.dto'
import { SignupDto } from './dto/signup.dto'

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  @UseInterceptors(FileInterceptor('photo', photoUploadOptions))
  signup(@Body() dto: SignupDto, @UploadedFile() photo: Express.Multer.File | undefined) {
    return this.authService.signup(dto, photo)
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto)
  }
}
```

- [ ] **Step 9: Create `src/auth/auth.module.ts`**

```ts
import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { PassportModule } from '@nestjs/passport'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { JwtStrategy } from './jwt.strategy'

@Module({
  imports: [
    PassportModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: '7d' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [JwtModule],
})
export class AuthModule {}
```

- [ ] **Step 10: Modify `src/main.ts`** — add the global exception filter

```ts
import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { ValidationPipe } from '@nestjs/common'
import { AppModule } from './app.module'
import { AllExceptionsFilter } from './common/all-exceptions.filter'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    })
  )
  app.useGlobalFilters(new AllExceptionsFilter())
  const port = process.env.PORT ? Number(process.env.PORT) : 3001
  await app.listen(port)
}
bootstrap()
```

- [ ] **Step 11: Modify `src/app.module.ts`** — import `AuthModule`

```ts
import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { AppController } from './app.controller'
import { AuthModule } from './auth/auth.module'
import { PrismaModule } from './prisma/prisma.module'

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, AuthModule],
  controllers: [AppController],
})
export class AppModule {}
```

- [ ] **Step 12: Verify manually with curl**

Make sure Postgres is running (`docker compose up -d` from Task 1) and start the app:

```bash
npm run start:dev &
DEV_PID=$!
sleep 5

echo "test content" > /tmp/test-photo.jpg

echo "--- signup (new user) ---"
curl -s -X POST http://localhost:3001/auth/signup \
  -F "email=alice@example.com" -F "password=Passw0rd!" \
  -F "name=Alice" -F "age=25" -F "bio=Hello there" \
  -F "photo=@/tmp/test-photo.jpg;type=image/jpeg"

echo ""
echo "--- signup (duplicate email) ---"
curl -s -X POST http://localhost:3001/auth/signup \
  -F "email=alice@example.com" -F "password=Passw0rd!" \
  -F "name=Alice" -F "age=25" \
  -F "photo=@/tmp/test-photo.jpg;type=image/jpeg"

echo ""
echo "--- signup (oversized photo) ---"
dd if=/dev/zero of=/tmp/big-photo.jpg bs=1M count=6 2>/dev/null
curl -s -X POST http://localhost:3001/auth/signup \
  -F "email=big@example.com" -F "password=Passw0rd!" \
  -F "name=Big" -F "age=30" \
  -F "photo=@/tmp/big-photo.jpg;type=image/jpeg"

echo ""
echo "--- login (correct) ---"
curl -s -X POST http://localhost:3001/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"Passw0rd!"}'

echo ""
echo "--- login (wrong password) ---"
curl -s -X POST http://localhost:3001/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"wrong"}'

echo ""
kill $DEV_PID 2>/dev/null
wait 2>/dev/null
```

Expected:
- Signup (new user): `{"accessToken":"..."}`
- Signup (duplicate email): `{"statusCode":409,"message":"Email already registered."}`
- Signup (oversized photo): `{"statusCode":400,"message":"Photo must be a JPG or PNG file."}` or a Multer file-size error surfaced as 400 (either is acceptable — the file is rejected either way)
- Login (correct): `{"accessToken":"..."}`
- Login (wrong password): `{"statusCode":401,"message":"Invalid email or password."}`

- [ ] **Step 13: Commit**

```bash
git add src/common/photo-storage.ts src/common/all-exceptions.filter.ts src/auth src/main.ts src/app.module.ts
git commit -m "feat: add signup/login with JWT, bcrypt, and global error shape"
```

---

### Task 3: Backend Profiles — View/Edit + Photo Serving

**Files:**
- Create: `src/profiles/dto/update-profile.dto.ts`
- Create: `src/profiles/profiles.service.ts`
- Create: `src/profiles/profiles.controller.ts`
- Create: `src/profiles/profiles.module.ts`
- Modify: `src/app.module.ts` (import `ProfilesModule`)

**Interfaces:**
- Consumes: `PrismaService` (Task 1), `JwtAuthGuard` (Task 2, `../auth/jwt-auth.guard`), `photoUploadOptions`/`savePhoto` (Task 2, `../common/photo-storage`).
- Produces: `GET /profiles/me` (JWT-guarded) → the caller's `Profile` row as JSON; `PATCH /profiles/me` (JWT-guarded, multipart, optional `photo`) → the updated `Profile` row; `GET /photos/:userId` (public, no guard) → the stored photo file.

- [ ] **Step 1: Create `src/profiles/dto/update-profile.dto.ts`**

```ts
import { IsOptional, IsString, MinLength } from 'class-validator'

export class UpdateProfileDto {
  @IsString()
  @MinLength(1)
  name: string

  @IsOptional()
  @IsString()
  bio?: string
}
```

- [ ] **Step 2: Create `src/profiles/profiles.service.ts`**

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
    const data: { name: string; bio: string | null; photoPath?: string } = {
      name: dto.name,
      bio: dto.bio ?? null,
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

- [ ] **Step 3: Create `src/profiles/profiles.controller.ts`**

```ts
import { Body, Controller, Get, Param, Patch, Req, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import type { Response } from 'express'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { photoUploadOptions } from '../common/photo-storage'
import { UpdateProfileDto } from './dto/update-profile.dto'
import { ProfilesService } from './profiles.service'

@Controller()
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @UseGuards(JwtAuthGuard)
  @Get('profiles/me')
  getOwn(@Req() req: { user: { id: string } }) {
    return this.profilesService.findOwn(req.user.id)
  }

  @UseGuards(JwtAuthGuard)
  @Patch('profiles/me')
  @UseInterceptors(FileInterceptor('photo', photoUploadOptions))
  update(
    @Req() req: { user: { id: string } },
    @Body() dto: UpdateProfileDto,
    @UploadedFile() photo: Express.Multer.File | undefined
  ) {
    return this.profilesService.update(req.user.id, dto, photo)
  }

  @Get('photos/:userId')
  async getPhoto(@Param('userId') userId: string, @Res() res: Response) {
    const photoPath = await this.profilesService.getPhotoPath(userId)
    const uploadsDir = process.env.UPLOADS_DIR || './uploads'
    res.sendFile(photoPath, { root: uploadsDir })
  }
}
```

- [ ] **Step 4: Create `src/profiles/profiles.module.ts`**

```ts
import { Module } from '@nestjs/common'
import { ProfilesController } from './profiles.controller'
import { ProfilesService } from './profiles.service'

@Module({
  controllers: [ProfilesController],
  providers: [ProfilesService],
})
export class ProfilesModule {}
```

- [ ] **Step 5: Modify `src/app.module.ts`** — import `ProfilesModule`

```ts
import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { AppController } from './app.controller'
import { AuthModule } from './auth/auth.module'
import { PrismaModule } from './prisma/prisma.module'
import { ProfilesModule } from './profiles/profiles.module'

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, AuthModule, ProfilesModule],
  controllers: [AppController],
})
export class AppModule {}
```

- [ ] **Step 6: Verify manually with curl**

```bash
docker compose up -d
npm run start:dev &
DEV_PID=$!
sleep 5

echo "test content" > /tmp/test-photo.jpg

echo "--- signup ---"
SIGNUP_RESPONSE=$(curl -s -X POST http://localhost:3001/auth/signup \
  -F "email=carol@example.com" -F "password=Passw0rd!" \
  -F "name=Carol" -F "age=28" -F "bio=Bio text" \
  -F "photo=@/tmp/test-photo.jpg;type=image/jpeg")
echo "$SIGNUP_RESPONSE"
TOKEN=$(echo "$SIGNUP_RESPONSE" | node -e "process.stdin.on('data', d => console.log(JSON.parse(d).accessToken))")

echo "--- GET /profiles/me (with token) ---"
curl -s http://localhost:3001/profiles/me -H "Authorization: Bearer $TOKEN"

echo ""
echo "--- GET /profiles/me (no token) ---"
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3001/profiles/me

echo "--- GET /photos/:userId (public) ---"
USER_ID=$(echo "$SIGNUP_RESPONSE" | node -e "const jwt = require('fs').readFileSync(0,'utf8'); console.log(JSON.parse(jwt).accessToken.split('.')[1])" | node -e "process.stdin.on('data', d => console.log(JSON.parse(Buffer.from(d.toString().trim(), 'base64url').toString()).sub))")
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3001/photos/$USER_ID

echo "--- PATCH /profiles/me ---"
curl -s -X PATCH http://localhost:3001/profiles/me \
  -H "Authorization: Bearer $TOKEN" \
  -F "name=Carol Updated" -F "bio=New bio"

echo ""
echo "--- GET /profiles/me (confirm update persisted) ---"
curl -s http://localhost:3001/profiles/me -H "Authorization: Bearer $TOKEN"

echo ""
kill $DEV_PID 2>/dev/null
wait 2>/dev/null
```

Expected:
- Signup: `{"accessToken":"..."}`
- `GET /profiles/me` with token: `{"id":"...","name":"Carol",...}`
- `GET /profiles/me` without token: `401`
- `GET /photos/:userId`: `200`
- `PATCH /profiles/me`: returns updated profile with `"name":"Carol Updated","bio":"New bio"`
- Final `GET /profiles/me`: shows the updated name/bio, confirming persistence

- [ ] **Step 7: Commit**

```bash
git add src/profiles src/app.module.ts
git commit -m "feat: add profile view/edit and photo serving endpoints"
```

---

### Task 4: Frontend Landing Page

**Files (repo: `dating-app`):**
- Create: `components/landing/Hero.tsx`
- Create: `components/landing/About.tsx`
- Create: `components/landing/Footer.tsx`
- Modify (replace entire contents): `app/page.tsx`

**Interfaces:**
- Consumes: `.hero`, `.cta`, `.about`, `.footer` CSS classes from `app/globals.css` (prior context).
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

```bash
npm run dev &
DEV_PID=$!
sleep 3
curl -s http://localhost:3000 | grep -o "About Bambi"
kill $DEV_PID 2>/dev/null
wait 2>/dev/null
```

Expected output: `About Bambi`. Then open `http://localhost:3000` in a browser and confirm the hero banner, about section, and footer render.

- [ ] **Step 6: Commit**

```bash
git add components/landing/Hero.tsx components/landing/About.tsx components/landing/Footer.tsx app/page.tsx
git commit -m "feat: build landing page with hero, about, footer"
```

---

### Task 5: Frontend Signup Flow (+ shared API client, cookie helpers, Profile type)

**Files (repo: `dating-app`):**
- Create: `.env.local.example`
- Create: `lib/api.ts`
- Create: `lib/auth-cookie.ts`
- Create: `types/profile.ts`
- Create: `app/signup/actions.ts`
- Create: `app/signup/page.tsx`
- Modify: `package.json` (add `jose` dependency, used starting Task 6)

**Interfaces:**
- Consumes: `.auth-page`/`.form-error` CSS (prior context); backend `POST /auth/signup` (Task 2).
- Produces: `apiFetch<T>(path: string, init?: RequestInit): Promise<{ ok: true; data: T } | { ok: false; error: string }>` from `@/lib/api` (used by every later frontend task); `setAuthCookie(token: string)`, `getAuthCookie(): string | undefined`, `clearAuthCookie()` from `@/lib/auth-cookie` (used by Tasks 6-8; cookie name is the literal `bambi_token`, see Global Constraints); `Profile` type from `@/types/profile` (used by Tasks 7-8); `/signup` route.

- [ ] **Step 1: Create `.env.local.example`**

```
API_URL=http://localhost:3001
NEXT_PUBLIC_API_URL=http://localhost:3001
JWT_SECRET=must-match-the-backend-exactly
```

- [ ] **Step 2: Create your local `.env.local`**

```bash
cp .env.local.example .env.local
```

Edit `.env.local` and set `JWT_SECRET` to the **exact same value** you generated for the backend's `.env` in Task 1, Step 10. `API_URL` and `NEXT_PUBLIC_API_URL` can stay as `http://localhost:3001` for local development.

- [ ] **Step 3: Add the `jose` dependency**

Edit `package.json`'s `dependencies` block to add `jose`:

```json
  "dependencies": {
    "jose": "^5.9.6",
    "next": "^14.2.35",
    "react": "18.3.1",
    "react-dom": "18.3.1"
  },
```

Then run:

```bash
export NVM_DIR="$HOME/.nvm" && source "$NVM_DIR/nvm.sh" && nvm use
npm install
```

- [ ] **Step 4: Create `lib/api.ts`**

```ts
const API_URL = process.env.API_URL ?? 'http://localhost:3001'

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string }

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  const response = await fetch(`${API_URL}${path}`, init)
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    const message =
      body && typeof body.message === 'string'
        ? body.message
        : Array.isArray(body?.message)
          ? body.message.join(' ')
          : 'Something went wrong. Please try again.'
    return { ok: false, error: message }
  }

  return { ok: true, data: body as T }
}
```

- [ ] **Step 5: Create `lib/auth-cookie.ts`**

```ts
import { cookies } from 'next/headers'

const COOKIE_NAME = 'bambi_token'

export function setAuthCookie(token: string) {
  cookies().set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  })
}

export function getAuthCookie(): string | undefined {
  return cookies().get(COOKIE_NAME)?.value
}

export function clearAuthCookie() {
  cookies().delete(COOKIE_NAME)
}
```

- [ ] **Step 6: Create `types/profile.ts`**

```ts
export type Profile = {
  id: string
  name: string
  age: number
  bio: string | null
  photoPath: string | null
  createdAt: string
}
```

- [ ] **Step 7: Create `app/signup/actions.ts`**

```ts
'use server'

import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { setAuthCookie } from '@/lib/auth-cookie'

export type SignupState = { error: string | null }

export async function signup(_prevState: SignupState, formData: FormData): Promise<SignupState> {
  const result = await apiFetch<{ accessToken: string }>('/auth/signup', {
    method: 'POST',
    body: formData,
  })

  if (!result.ok) {
    return { error: result.error }
  }

  setAuthCookie(result.data.accessToken)
  redirect('/profile')
}
```

- [ ] **Step 8: Create `app/signup/page.tsx`**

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

- [ ] **Step 9: Verify manually in a browser**

Make sure the backend is running (`cd ../dating-app-backend && docker compose up -d && npm run start:dev`), then in this repo:

```bash
npm run dev
```

Open `http://localhost:3000/signup` and check:
1. Sign up with a new email + a `.jpg`/`.png` file → redirected to `/profile` (a 404/blank page there is expected — `/profile` doesn't exist until Task 7 — what matters is the redirect happens with no error shown).
2. Sign up again with the **same** email → inline error "Email already registered."
3. Try uploading a non-image file (e.g. rename a `.txt` to `.gif`) → inline error rejecting it.
4. Try uploading a file over 5MB → inline error rejecting it (the backend already rejects this — Task 2, Step 12 — this just confirms the frontend surfaces that same error instead of crashing).

Stop both dev servers (Ctrl+C) when done.

- [ ] **Step 10: Commit**

```bash
git add .env.local.example package.json package-lock.json lib/api.ts lib/auth-cookie.ts types/profile.ts app/signup
git commit -m "feat: add signup flow with backend API client and JWT cookie helpers"
```

---

### Task 6: Frontend Login Flow + Middleware

**Files (repo: `dating-app`):**
- Create: `app/login/actions.ts`
- Create: `app/login/page.tsx`
- Create: `middleware.ts`

**Interfaces:**
- Consumes: `apiFetch` (Task 5, `@/lib/api`), `setAuthCookie` (Task 5, `@/lib/auth-cookie`), `.auth-page`/`.form-error` CSS (prior context), backend `POST /auth/login` (Task 2), `JWT_SECRET` env var (Task 5's `.env.local`, must match backend).
- Produces: `/login` route; `middleware.ts` redirecting unauthenticated requests to `/profile*` to `/login` (used by Tasks 7-8's protected pages).

- [ ] **Step 1: Create `app/login/actions.ts`**

```ts
'use server'

import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { setAuthCookie } from '@/lib/auth-cookie'

export type LoginState = { error: string | null }

export async function login(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const result = await apiFetch<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })

  if (!result.ok) {
    return { error: result.error }
  }

  setAuthCookie(result.data.accessToken)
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

- [ ] **Step 3: Create `middleware.ts`**

```ts
import { jwtVerify } from 'jose'
import { NextResponse, type NextRequest } from 'next/server'

const PROTECTED_PREFIXES = ['/profile']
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
  matcher: ['/profile/:path*'],
}
```

- [ ] **Step 4: Verify the redirect with curl (no cookie)**

```bash
npm run dev &
DEV_PID=$!
sleep 3
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:3000/profile
kill $DEV_PID 2>/dev/null
wait 2>/dev/null
```

Expected output starts with `307` and the redirect URL ends in `/login`.

- [ ] **Step 5: Verify manually in a browser (with the backend running)**

With the backend running (`cd ../dating-app-backend && docker compose up -d && npm run start:dev`) and this app's dev server running, log in at `http://localhost:3000/login` with the account created in Task 5:
1. Correct email/password → redirected to `/profile` (blank/404 page expected until Task 7 exists — no error should show).
2. Wrong password → inline error "Invalid email or password."

Stop both dev servers when done.

- [ ] **Step 6: Commit**

```bash
git add app/login middleware.ts
git commit -m "feat: add login flow and JWT-verifying middleware"
```

---

### Task 7: Frontend Profile View + Logout

**Files (repo: `dating-app`):**
- Create: `app/profile/actions.ts`
- Create: `app/profile/page.tsx`

**Interfaces:**
- Consumes: `apiFetch` (Task 5), `getAuthCookie`/`clearAuthCookie` (Task 5), `Profile` type (Task 5), `.profile-page` CSS (prior context), backend `GET /profiles/me` and `GET /photos/:userId` (Task 3), middleware protection (Task 6), a logged-in session (Task 5/6).
- Produces: `/profile` route; `logout()` server action in `app/profile/actions.ts`.

- [ ] **Step 1: Create `app/profile/actions.ts`**

```ts
'use server'

import { redirect } from 'next/navigation'
import { clearAuthCookie } from '@/lib/auth-cookie'

export async function logout() {
  clearAuthCookie()
  redirect('/login')
}
```

- [ ] **Step 2: Create `app/profile/page.tsx`**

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
      <img src={photoUrl} alt={`${profile.name}'s profile photo`} />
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

- [ ] **Step 3: Verify manually in a browser**

With the backend running, log in with the Task 5 account at `http://localhost:3000/login`, and confirm:
1. You land on `/profile` and see your name, age, bio, and photo.
2. Clicking "Log out" returns you to `/login`.
3. After logging out, visiting `/profile` directly redirects back to `/login`.

Stop both dev servers when done.

- [ ] **Step 4: Commit**

```bash
git add app/profile/actions.ts app/profile/page.tsx
git commit -m "feat: add profile view and logout"
```

---

### Task 8: Frontend Profile Edit

**Files (repo: `dating-app`):**
- Create: `app/profile/edit/actions.ts`
- Create: `app/profile/edit/EditProfileForm.tsx`
- Create: `app/profile/edit/page.tsx`

**Interfaces:**
- Consumes: `apiFetch` (Task 5), `getAuthCookie` (Task 5), `Profile` type (Task 5), `.auth-page`/`.form-error` CSS (prior context), backend `PATCH /profiles/me` (Task 3), middleware protection (Task 6).
- Produces: `/profile/edit` route.

- [ ] **Step 1: Create `app/profile/edit/actions.ts`**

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

  const result = await apiFetch('/profiles/me', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  })

  if (!result.ok) {
    return { error: result.error }
  }

  revalidatePath('/profile')
  redirect('/profile')
}
```

- [ ] **Step 2: Create `app/profile/edit/EditProfileForm.tsx`**

```tsx
'use client'

import { useFormState, useFormStatus } from 'react-dom'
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
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { Profile } from '@/types/profile'
import { EditProfileForm } from './EditProfileForm'

export default async function EditProfilePage() {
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

  return <EditProfileForm profile={result.data} />
}
```

- [ ] **Step 4: Verify manually in a browser**

With the backend running:
1. Visiting `http://localhost:3000/profile/edit` while logged out redirects to `/login`.
2. Log in, go to `/profile`, click "Edit profile" → form is pre-filled with your current name/bio.
3. Change the name and bio, upload a new photo, save → redirected to `/profile`, and the new name, bio, and photo are visible immediately.
4. Reload `/profile` in the browser → changes persisted (still there after a hard refresh).

Stop both dev servers when done.

- [ ] **Step 5: Commit**

```bash
git add app/profile/edit
git commit -m "feat: add profile edit flow"
```
