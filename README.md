# Patients Management System

Full-stack patients management — NestJS + Prisma + PostgreSQL backend, Next.js + TypeScript frontend.

## Run with Docker (one command)

```bash
docker compose up --build      # starts Postgres + backend (:3001) + frontend (:3000), runs migrations + seed
# open http://localhost:3000  — admin@example.com / user@example.com — password123
```

## Prerequisites (for local dev)
- Node 20+ and npm
- Docker (for PostgreSQL via `docker compose up -d db`)

## Quick start (local dev)

### 1. Backend
```bash
docker compose up -d db   # start Postgres (run from repo root)
cd backend
cp .env.example .env
npm install
npx prisma migrate deploy        # apply migrations
npm run db:seed                  # admin@example.com / user@example.com — password123
npm run start:dev                # http://localhost:3001
```

### 2. Frontend
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev                      # http://localhost:3000
```

Log in with **admin@example.com** (full CRUD) or **user@example.com** (read-only), password **password123**.

## Tests
- Backend: `cd backend && npm test` (unit) and `npm run test:e2e` (auth + RBAC).
- Frontend: `cd frontend && npm test` (pure-logic units: api errors, schema, optimistic reducers).

## Architecture
See the design specs in [`docs/specs/`](docs/specs/) — [backend](docs/specs/backend-design.md), [frontend](docs/specs/frontend-design.md) — and the decision records (ADRs) in [`docs/research/`](docs/research/).

Highlights: real JWT (httpOnly cookie) + bcrypt; RBAC enforced as guards (authorization-as-data-access); server-side pagination/search/sort; a simulated flaky dependency (latency + 503s) the frontend survives via TanStack Query retries and optimistic-update rollback; consistent error envelope; Dockerized Postgres.

## Security notes

- The frontend holds no token in JavaScript — auth is an httpOnly cookie; session state is derived from `GET /auth/me`.
- **Deliberate deviation from the literal API contract:** the spec lists `POST /auth/login` → `{ token, user }`, but the token is delivered as an httpOnly cookie rather than in the response body — the body returns `{ user: { email, role } }` only. This trades strict contract-conformance for XSS-safe token storage (JS can't read the token), and the client recovers session via `GET /auth/me`. A conscious security choice, not an oversight — see [ADR 0005](docs/research/0005-token-storage.md).
- `npm audit` reports advisories whose only fixes require `next@16` (a breaking major). We stay on Next 14 deliberately; each advisory is dev/build-time only or depends on a Next feature this app doesn't use (no `next/image`, no rewrites, client-rendered). See [ADR 0011](docs/research/0011-frontend-dependency-advisories.md).

## What I cut and why
- **Cloud hosting** — `docker compose up --build` runs the full stack locally (Postgres + backend + frontend); deploying adds variance without strengthening a code walkthrough.
- **Dark mode** — light theme only. shadcn's default `.dark` palette + `darkMode: class` are kept as groundwork, not wired (no `ThemeProvider`; toaster pinned light). Finishing it means porting the custom brand/semantic tokens into `.dark` and adding a `next-themes` provider + toggle.
- **Infinite scroll** — chose classic pagination (server already returns `total`); simpler to reason about.
- **Broad test coverage** — focused, high-signal tests over auth/RBAC, the flaky surface, and pure frontend logic, rather than blanket coverage.
- **Refresh tokens / login rate-limiting / Swagger** — noted as next steps (see decision records); out of scope for the time spent.
- **Patient email uniqueness** — intentionally non-unique (contact info, not identity); see ADR 0010.
