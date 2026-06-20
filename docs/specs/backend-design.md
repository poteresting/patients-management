# Backend Design Spec — Patients Management API

## 1. Goals

Build a small, production-shaped REST API for managing patient records, backed by PostgreSQL and written in NestJS. The design optimizes for:

- **Correct, enforced authorization.** Every patient route requires authentication; mutations are restricted to administrators. Authorization is enforced server-side and treated as a data-access concern, not a UI concern.
- **Predictable, machine-readable responses.** Every error returns the same JSON envelope, regardless of where it originates.
- **Operability.** A health endpoint, environment validation on boot, graceful shutdown, and a single-command container build.
- **A realistic client contract.** Server-side pagination, search, and sorting so the API behaves well against larger datasets. An env-toggled fault-injection layer lets the frontend be exercised against latency and intermittent `503`s.
- **Confidence through tests.** Unit tests for the pieces that hold business rules (auth, RBAC, query building, fault injection) and end-to-end tests that prove the auth/RBAC contract over real HTTP.

## 2. Tech stack

| Concern | Choice |
| --- | --- |
| Framework | NestJS 10 |
| ORM | Prisma 6 (`@prisma/client` / `prisma`) |
| Database | PostgreSQL |
| AuthN | JWT via `@nestjs/jwt` + `passport-jwt`, delivered in an httpOnly cookie |
| Password hashing | `bcrypt` |
| Validation | `class-validator` + `class-transformer` via the global `ValidationPipe` |
| Config | `@nestjs/config` with boot-time env validation |
| Runtime | Node 20, packaged with a multi-stage Docker build |

## 3. Architecture

The application is a single NestJS process composed of feature modules plus a set of cross-cutting components. `AppModule` wires everything together.

```
AppModule
├── ConfigModule (global, validated)
├── PrismaModule (global)      → PrismaService
├── AuthModule                 → AuthController, AuthService, JwtStrategy
├── PatientsModule             → PatientsController, PatientsService
├── HealthModule               → HealthController
└── APP_INTERCEPTOR            → ChaosInterceptor (global)
```

Global, applied in `src/main.ts`:

- `AllExceptionsFilter` — uniform error envelope.
- `cookie-parser` — so the JWT can be read from the request cookie.
- `ValidationPipe({ whitelist: true, transform: true })` — strips unknown fields and coerces DTO types.
- CORS with `credentials: true`, origin from `CORS_ORIGIN` — required for cookie-based auth from the browser.
- `enableShutdownHooks()` — lets Nest run `OnModuleDestroy` on `SIGTERM`/`SIGINT`.

### 3.1 Auth module — `src/auth/`

- **`AuthController`** (`auth.controller.ts`)
  - `POST /auth/login` — validates credentials, signs a JWT, sets it as an httpOnly cookie, returns `{ user: { email, role } }`.
  - `POST /auth/logout` — clears the cookie.
  - `GET /auth/me` — guarded by `JwtAuthGuard`, returns the current user from the validated token.
- **`AuthService`** (`auth.service.ts`)
  - `validateUser` — looks up the user by email, compares the password with `bcrypt.compare`, throws `UnauthorizedException('Invalid credentials')` on any mismatch (same message for unknown email and wrong password to avoid user enumeration).
  - `signToken` — signs `{ sub, email, role }` with `JWT_EXPIRES_IN`.
  - `getCookieOptions` / `getCookieMaxAgeMs` — centralize cookie attributes (`httpOnly`, `sameSite`, `secure`) and derive `maxAge` from the token lifetime via `ms`, so login and logout stay consistent.
- **`JwtStrategy`** (`strategies/jwt.strategy.ts`) — extracts the token from the `access_token` cookie (not the `Authorization` header), verifies it against `JWT_SECRET`, and maps the payload to `AuthedUser { id, email, role }`, which Nest attaches to `request.user`.
- **`JwtAuthGuard`** (`guards/jwt-auth.guard.ts`) — thin `AuthGuard('jwt')` wrapper.

`AuthModule` registers `JwtModule` asynchronously so the secret is read from config, and exports `AuthService`/`JwtModule` for reuse.

### 3.2 Patients module — `src/patients/`

- **`PatientsController`** (`patients.controller.ts`) — guarded at the class level by `@UseGuards(JwtAuthGuard, RolesGuard)`. Reads are available to any authenticated user; writes carry `@Roles(Role.admin)`.
- **`PatientsService`** (`patients.service.ts`) — all data access.
  - `findMany` — builds a Prisma `where` from the optional `search` term (case-insensitive `contains` across `firstName`, `lastName`, `email`), applies `orderBy`, `skip`/`take` for pagination, and runs the page query and a `count` in parallel. Returns `{ data, page, limit, total }`.
  - `findOne` — returns the record or throws `NotFoundException`.
  - `create` / `update` / `remove` — `update` and `remove` call `findOne` first so a missing id surfaces as `404` rather than a Prisma error; `dob` is parsed from ISO string to `Date`.
- **DTOs** (`dto/`)
  - `CreatePatientDto` — `firstName`, `lastName` (non-empty), `email` (`@IsEmail`), `phoneNumber` (min length 3), `dob` (`@IsDateString`).
  - `UpdatePatientDto` — `PartialType(CreatePatientDto)`, all fields optional.
  - `QueryPatientsDto` — `page` (default 1), `limit` (default 10, max 100), optional `search`, `sortBy` (whitelisted: `firstName | lastName | dob | createdAt`, default `lastName`), `sortDir` (`asc | desc`, default `asc`). Whitelisting `sortBy` keeps the dynamic `orderBy` key safe.

### 3.3 Prisma module — `src/prisma/`

- **`PrismaService`** extends `PrismaClient` and implements `OnModuleInit` (`$connect`) and `OnModuleDestroy` (`$disconnect`), so the connection lifecycle is tied to the Nest lifecycle and closes cleanly on shutdown.
- **`PrismaModule`** is `@Global()` and exports `PrismaService`, so feature modules inject it without re-importing.

### 3.4 Cross-cutting components — `src/common/`

- **`RolesGuard`** (`guards/roles.guard.ts`) — reads required roles from the `@Roles` metadata via `Reflector.getAllAndOverride` (handler overrides class). No metadata → allow. Otherwise allows only when `request.user` exists and its role is in the required set; throws `ForbiddenException('Insufficient role')` otherwise.
- **`@Roles(...roles)`** (`decorators/roles.decorator.ts`) — sets the `roles` metadata key.
- **`@CurrentUser()`** (`decorators/current-user.decorator.ts`) — param decorator returning `request.user`.
- **`ChaosInterceptor`** (`interceptors/chaos.interceptor.ts`) — fault injection (see §6).
- **`AllExceptionsFilter`** (`filters/all-exceptions.filter.ts`) — error envelope (see §7).

### 3.5 Health module — `src/health/`

- `GET /health` runs `SELECT 1` against PostgreSQL and returns `{ status: 'ok' }`, so a passing check means the process is up *and* the database is reachable.

## 4. Data model

Defined in `prisma/schema.prisma`. Datasource is PostgreSQL; ids are UUIDs.

### Role (enum)

```
enum Role { admin  user }
```

### User

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `String` (uuid) | PK |
| `email` | `String` | unique |
| `passwordHash` | `String` | bcrypt hash; plaintext is never stored |
| `role` | `Role` | default `user` |
| `createdAt` / `updatedAt` | `DateTime` | managed timestamps |

### Patient

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `String` (uuid) | PK |
| `firstName` / `lastName` | `String` | |
| `email` | `String` | **intentionally not unique** — a contact address may belong to multiple patient records; identity is `id` |
| `phoneNumber` | `String` | |
| `dob` | `DateTime` | |
| `createdAt` / `updatedAt` | `DateTime` | managed timestamps |

**Indexes:** `@@index([lastName])` and `@@index([dob])` — the two columns most likely to drive default sorting and lookups.

The schema is applied via a Prisma migration (`prisma/migrations/`); a seed script (`prisma/seed.ts`) creates an `admin@example.com` / `user@example.com` pair and 25 sample patients.

## 5. API contract

All responses use the error envelope from §7 on failure.

### Auth

| Method | Path | Auth | Success | Notes |
| --- | --- | --- | --- | --- |
| POST | `/auth/login` | none | `201` | sets `access_token` httpOnly cookie; returns `{ user: { email, role } }` |
| POST | `/auth/logout` | none | `201` | clears the cookie; returns `{ ok: true }` |
| GET | `/auth/me` | JWT | `200` | returns `{ id, email, role }` |

### Patients (all require a valid JWT)

| Method | Path | Role | Success | Notes |
| --- | --- | --- | --- | --- |
| GET | `/patients` | any authenticated | `200` | paged list `{ data, page, limit, total }`; supports `page`, `limit`, `search`, `sortBy`, `sortDir` |
| GET | `/patients/:id` | any authenticated | `200` | `404` if not found |
| POST | `/patients` | `admin` | `201` | `400` on validation failure |
| PUT | `/patients/:id` | `admin` | `200` | `404` if not found; `400` on validation failure |
| DELETE | `/patients/:id` | `admin` | `200` | `404` if not found; returns `{ ok: true }` |

### Ops

| Method | Path | Auth | Success |
| --- | --- | --- | --- |
| GET | `/health` | none | `200` `{ status: 'ok' }` |

### Status codes

- `200 / 201` — success.
- `400` — DTO validation failure (`ValidationPipe`).
- `401` — missing/invalid/expired token.
- `403` — authenticated but insufficient role.
- `404` — patient id not found.
- `503` — fault injection (when enabled).
- `500` — unexpected server error.

## 6. Resilience — fault injection

`ChaosInterceptor` is registered globally via `APP_INTERCEPTOR` using a factory so it receives `ConfigService`. Its behavior:

- Active only when `CHAOS_ENABLED === 'true'`.
- **Skips all auth routes** — it matches `req.path === '/auth'` or `req.path.startsWith('/auth/')`, so the exact `/auth` prefix is excluded while lookalike paths (e.g. `/authorize`) are *not* exempted. Authentication therefore stays deterministic even with chaos on.
- On other routes: with a `0.15` probability it short-circuits with `ServiceUnavailableException` (`503`); otherwise it adds randomized latency up to `400ms` via `delayWhen(timer(...))`.

The random source and latency function are constructor-injectable, which makes the interceptor deterministic under test. This layer exists to exercise the frontend's retry/error handling against a realistically flaky backend; it is disabled in e2e tests by forcing `CHAOS_ENABLED='false'` before modules load.

## 7. Error handling

`AllExceptionsFilter` (`@Catch()`, registered globally) converts every thrown error into one envelope:

```json
{
  "statusCode": 404,
  "message": "Patient not found",
  "error": "Not Found",
  "timestamp": "2026-06-20T12:00:00.000Z",
  "path": "/patients/abc"
}
```

- For `HttpException`s, `statusCode`, `message`, and `error` are derived from the exception (preserving `class-validator`'s array of messages for `400`s).
- Anything else becomes a `500` with a generic message — internal details are never leaked to the client.
- Logging is severity-aware: `5xx` is logged at `error` (with stack), `4xx` at `warn`.

## 8. Security

- **Credentials** — passwords are stored only as bcrypt hashes; login compares with `bcrypt.compare` and returns an identical error for unknown-user and wrong-password to prevent enumeration.
- **Token transport** — the JWT lives in an **httpOnly** cookie (`access_token`), so it is inaccessible to page JavaScript, mitigating token theft via XSS. `sameSite` and `secure` are env-driven (`COOKIE_SAMESITE`, `COOKIE_SECURE`); the documented production posture is `SameSite=None; Secure` over HTTPS for cross-domain deployments, and `lax`/insecure for local development.
- **Authorization as data access** — authorization is enforced in the request pipeline, not the UI. `JwtAuthGuard` establishes identity; `RolesGuard` + `@Roles(Role.admin)` gate every mutation. A non-admin calling a write endpoint receives `403` and the service is never reached.
- **Input handling** — the global `ValidationPipe` whitelists DTO fields (rejecting unexpected input) and the `sortBy` whitelist prevents arbitrary column ordering.
- **CORS** — locked to `CORS_ORIGIN` with `credentials: true`; cookies are not accepted from arbitrary origins.
- **Config validation** — `validateEnv` (`src/config/env.validation.ts`) fails fast on boot if any required variable is missing or malformed, so the service never starts half-configured. Validated keys: `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CHAOS_ENABLED`, `COOKIE_SECURE`, `COOKIE_SAMESITE` (one of `lax|none|strict`), `CORS_ORIGIN`.

## 9. Testing approach

Two layers, run with Jest.

**Unit tests** target the components that hold logic, with collaborators mocked:

- `auth.service.spec.ts` — credential validation and token signing.
- `roles.guard.spec.ts` — allows when no roles required, allows matching role, forbids wrong role, and forbids when the user is absent.
- `chaos.interceptor.spec.ts` — fails on a low RNG draw, passes through otherwise, skips `/auth`, and crucially does *not* skip `/authorize` (guards against an auth-prefix bypass).
- `patients.service.spec.ts` — query building, found/not-found paths, and delete-not-found.
- `health.controller.spec.ts` — health check behavior.

**End-to-end tests** (`test/`, separate Jest config) drive the assembled app over HTTP with `supertest`, with chaos disabled:

- `auth.e2e-spec.ts` — `401` for unauthenticated access (and asserts the error-envelope shape), successful login sets an `HttpOnly` cookie, a non-admin gets `403` on create, and an admin gets `201`. This is the executable specification of the auth/RBAC contract.
- `app.e2e-spec.ts` — `/health` returns `{ status: 'ok' }`.

## 10. Deployment

A multi-stage `Dockerfile` builds with the full toolchain (including `prisma generate`) and ships a slim Node 20 runtime with only `dist`, `node_modules`, and the Prisma assets. `docker-entrypoint.sh` runs `prisma migrate deploy`, seeds the database only when it is empty, then starts the API. The service listens on `PORT` (default `3001`).

## 11. Key decisions and rationale

- **Prisma 6 over a query builder / raw SQL.** Typed models, a clear migration workflow, and ergonomic filtering/pagination keep the data layer small and safe. The dynamic `orderBy` is made safe by whitelisting `sortBy` in the DTO.
- **Cookie-based JWT over `Authorization: Bearer`.** An httpOnly cookie keeps the token out of reach of page scripts (XSS mitigation) and removes token-storage decisions from the frontend. The cost — CSRF surface and CORS credential handling — is addressed via `SameSite` and a locked CORS origin.
- **RBAC split across two guards.** `JwtAuthGuard` answers "who are you?" and `RolesGuard` answers "are you allowed?". Keeping them separate makes each independently testable and lets reads and writes share one controller while differing only by a `@Roles` decorator.
- **Authorization enforced as data access.** Putting the role check in the pipeline (not the UI) means the service layer can assume an authorized caller, and the security boundary can't be bypassed by calling the API directly.
- **Server-side pagination/search/sort.** Returning a bounded page plus a total keeps responses predictable as the dataset grows and matches what a real table-driven UI needs.
- **Fault injection behind an env flag.** Realistic latency and intermittent `503`s let the frontend's resilience be tested without a flaky real dependency, while being trivially disabled in tests and production.
- **One error envelope.** A single shape for every failure makes the client's error handling uniform and avoids leaking internals on unexpected errors.
- **Fail-fast config + DB-aware health check.** Validating env on boot and probing the database in `/health` make misconfiguration and dependency outages obvious immediately rather than at first request.
