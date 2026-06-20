# Backend Implementation Plan — Patients Management API

This plan builds the NestJS + Prisma + PostgreSQL backend in four ordered phases. Each phase is self-contained and leaves the app in a runnable, testable state. The ordering follows the dependency graph: foundation first, then the data layer and authentication, then the patients API and resilience layer, and finally the full test suite and container build.

Stack: NestJS 10, Prisma 6, PostgreSQL, `@nestjs/jwt` + `passport-jwt` (cookie transport), `bcrypt`, `class-validator`, `@nestjs/config`, Jest. Node 20.

---

## Phase 1 — Foundation

Goal: a NestJS app that boots, validates its environment, and applies the global pipeline.

1. **Scaffold the project.** Initialize the Nest app and add dependencies: `@nestjs/config`, `@nestjs/jwt`, `@nestjs/passport`, `passport`, `passport-jwt`, `@prisma/client`, `prisma`, `bcrypt`, `cookie-parser`, `ms`, `class-validator`, `class-transformer`, plus the corresponding `@types/*` and test tooling.

2. **Environment validation — `src/config/env.validation.ts`.** Define an `EnvVars` class validated with `class-validator` and a `validateEnv(config)` function that throws on missing/invalid values. Required keys: `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CHAOS_ENABLED`, `COOKIE_SECURE`, `COOKIE_SAMESITE` (one of `lax|none|strict`), `CORS_ORIGIN`.

3. **Root module — `src/app.module.ts`.** Import `ConfigModule.forRoot({ isGlobal: true, validate: validateEnv })`. Feature modules and the global interceptor are added in later phases.

4. **Bootstrap — `src/main.ts`.**
   - `app.enableShutdownHooks()` for graceful shutdown.
   - Register `AllExceptionsFilter` globally (added in Phase 3; stub or add the filter here).
   - `app.use(cookieParser())`.
   - `app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))`.
   - `app.enableCors({ origin: CORS_ORIGIN, credentials: true })`.
   - Listen on `PORT` (default `3001`).

5. **Env templates.** Add `.env` / `.env.example` documenting every validated key and the cross-domain cookie note (`COOKIE_SAMESITE=none` + `COOKIE_SECURE=true` over HTTPS).

**Done when:** `npm run start:dev` boots and fails fast with a clear error if any required env var is missing.

---

## Phase 2 — Data layer and authentication

Goal: a real database schema and a working cookie-based JWT login with RBAC primitives in place.

### Data layer

1. **Prisma schema — `prisma/schema.prisma`.**
   - `postgresql` datasource from `DATABASE_URL`; `prisma-client-js` generator.
   - `enum Role { admin user }`.
   - `User { id (uuid PK), email (unique), passwordHash, role (default user), createdAt, updatedAt }`.
   - `Patient { id (uuid PK), firstName, lastName, email (not unique — identity is id), phoneNumber, dob, createdAt, updatedAt }` with `@@index([lastName])` and `@@index([dob])`.

2. **Migration.** Generate the initial migration (`prisma/migrations/`).

3. **Seed — `prisma/seed.ts`.** Upsert `admin@example.com` (admin) and `user@example.com` (user), both with a bcrypt-hashed password, and create ~25 sample patients. Wire the `prisma.seed` script in `package.json`.

4. **Prisma integration — `src/prisma/`.**
   - `prisma.service.ts` — `PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy`, connecting in `onModuleInit` and disconnecting in `onModuleDestroy`.
   - `prisma.module.ts` — `@Global()` module that provides and exports `PrismaService`.
   - Import `PrismaModule` in `AppModule`.

### Authentication and RBAC primitives

5. **Auth service — `src/auth/auth.service.ts`.** Export `ACCESS_TOKEN_COOKIE` and the `AuthedUser` type. Implement:
   - `validateUser(email, password)` — find by email, `bcrypt.compare`, throw `UnauthorizedException('Invalid credentials')` on any failure.
   - `signToken(user)` — sign `{ sub, email, role }` with `JWT_EXPIRES_IN`.
   - `getCookieOptions()` / `getCookieMaxAgeMs()` — centralize `httpOnly` / `sameSite` / `secure` and derive `maxAge` from the token lifetime via `ms`.

6. **JWT strategy — `src/auth/strategies/jwt.strategy.ts`.** Extract the token from the `access_token` cookie, verify against `JWT_SECRET`, map the payload to `AuthedUser`.

7. **Auth guard — `src/auth/guards/jwt-auth.guard.ts`.** `JwtAuthGuard extends AuthGuard('jwt')`.

8. **Login DTO — `src/auth/dto/login.dto.ts`.** `email` (`@IsEmail`), `password` (non-empty string).

9. **Auth controller — `src/auth/auth.controller.ts`.**
   - `POST /auth/login` — validate, sign, set the httpOnly cookie, return `{ user: { email, role } }`.
   - `POST /auth/logout` — clear the cookie, return `{ ok: true }`.
   - `GET /auth/me` — `@UseGuards(JwtAuthGuard)`, return the current user.

10. **Auth module — `src/auth/auth.module.ts`.** `PassportModule` + `JwtModule.registerAsync` (secret from config); provide `AuthService` and `JwtStrategy`; export `AuthService` and `JwtModule`. Import in `AppModule`.

11. **RBAC primitives — `src/common/`.**
    - `decorators/roles.decorator.ts` — `ROLES_KEY` + `@Roles(...roles)`.
    - `decorators/current-user.decorator.ts` — `@CurrentUser()` returning `request.user`.
    - `guards/roles.guard.ts` — read required roles via `Reflector.getAllAndOverride`; allow if none required; otherwise allow only when `request.user.role` is in the set, else throw `ForbiddenException('Insufficient role')`.

**Done when:** logging in returns the user and sets an `HttpOnly` `access_token` cookie, and `GET /auth/me` returns the user for a valid cookie.

---

## Phase 3 — Patients API, error envelope, and resilience

Goal: the full CRUD surface with RBAC, a uniform error envelope, and the fault-injection layer.

### Error envelope

1. **Exception filter — `src/common/filters/all-exceptions.filter.ts`.** `@Catch()` filter that emits `{ statusCode, message, error, timestamp, path }`. Derive fields from `HttpException` (preserving `class-validator` message arrays); map anything else to a generic `500`. Log `5xx` at `error` (with stack) and `4xx` at `warn`. Confirm it is registered globally in `main.ts`.

### Patients module — `src/patients/`

2. **DTOs — `dto/`.**
   - `create-patient.dto.ts` — `firstName`, `lastName` (non-empty), `email` (`@IsEmail`), `phoneNumber` (min length 3), `dob` (`@IsDateString`).
   - `update-patient.dto.ts` — `PartialType(CreatePatientDto)`.
   - `query-patients.dto.ts` — `page` (default 1), `limit` (default 10, max 100), optional `search`, `sortBy` whitelisted to `firstName|lastName|dob|createdAt` (default `lastName`), `sortDir` `asc|desc` (default `asc`), with `@Type(() => Number)` coercion for numeric fields.

3. **Service — `patients.service.ts`.**
   - `findMany(q)` — build a case-insensitive `OR` `contains` filter over `firstName`/`lastName`/`email` when `search` is present; apply `orderBy`, `skip`/`take`; run the page query and `count` in parallel; return `{ data, page, limit, total }`.
   - `findOne(id)` — return or throw `NotFoundException('Patient not found')`.
   - `create(dto)` — persist, parsing `dob` to `Date`.
   - `update(id, dto)` — `findOne` first, then update (parse `dob` only if provided).
   - `remove(id)` — `findOne` first, then delete; return `{ ok: true }`.

4. **Controller — `patients.controller.ts`.** Class-level `@UseGuards(JwtAuthGuard, RolesGuard)`. `GET /patients` and `GET /patients/:id` for any authenticated user; `POST`, `PUT`, `DELETE` carry `@Roles(Role.admin)`.

5. **Module — `patients.module.ts`.** Provide controller + service; import in `AppModule`.

### Resilience and health

6. **Fault injection — `src/common/interceptors/chaos.interceptor.ts`.** Constructor takes `ConfigService` plus injectable RNG and latency functions (for testability). Active only when `CHAOS_ENABLED === 'true'`. Skip when `req.path === '/auth'` or `req.path.startsWith('/auth/')`. Otherwise: with probability `0.15` throw `ServiceUnavailableException` (`503`); else add randomized latency up to `400ms` via `delayWhen(timer(...))`. Register it globally in `AppModule` through `APP_INTERCEPTOR` with a `useFactory` that injects `ConfigService`.

7. **Health — `src/health/`.** `health.controller.ts` exposes `GET /health` that runs `SELECT 1` and returns `{ status: 'ok' }`; `health.module.ts` registers it; import in `AppModule`.

**Done when:** patient CRUD works end to end with reads open to any authenticated user and writes admin-only, every failure returns the envelope, and chaos can be toggled via env without affecting auth.

---

## Phase 4 — Tests and packaging

Goal: automated confidence and a one-command container.

### Unit tests (`*.spec.ts`, colocated)

1. `auth/auth.service.spec.ts` — credential validation and token signing.
2. `common/guards/roles.guard.spec.ts` — no roles required (allow), matching role (allow), wrong role (forbid), absent user (forbid).
3. `common/interceptors/chaos.interceptor.spec.ts` — fails on a low RNG draw, passes through otherwise, skips `/auth`, and does **not** skip `/authorize`.
4. `patients/patients.service.spec.ts` — query building, found, not-found, and delete-not-found.
5. `health/health.controller.spec.ts` — health check behavior.

### End-to-end tests (`test/`)

6. `test/jest-e2e.json` + `test/jest-e2e-setup.ts` — separate Jest config; the setup file forces `CHAOS_ENABLED='false'` before modules load so e2e runs are deterministic.
7. `test/auth.e2e-spec.ts` — `401` for unauthenticated access (asserting the envelope shape), login sets an `HttpOnly` cookie, non-admin create → `403`, admin create → `201`; clean up created records in `afterAll`.
8. `test/app.e2e-spec.ts` — `GET /health` returns `{ status: 'ok' }`.

### Packaging

9. **Dockerfile (multi-stage).** Build stage installs deps, runs `prisma generate`, and `npm run build`; runtime stage is slim Node 20 with `openssl`, copying `node_modules`, `dist`, Prisma assets, and the entrypoint. Expose `3001`.
10. **`docker-entrypoint.sh`.** Run `prisma migrate deploy`, seed only when the database is empty, then start the API.
11. **`.dockerignore`.** Exclude `node_modules`, build artifacts, and local env files.

**Done when:** `npm test` and `npm run test:e2e` pass, and the container builds, migrates, seeds, and serves the API.

---

## Build sequence summary

1. Scaffold → env validation → root module → bootstrap pipeline (Phase 1).
2. Prisma schema → migration → seed → `PrismaService` → auth service/strategy/guard/controller → RBAC decorators and `RolesGuard` (Phase 2).
3. Exception filter → patients DTOs/service/controller → chaos interceptor → health endpoint (Phase 3).
4. Unit tests → e2e tests → Docker build and entrypoint (Phase 4).
