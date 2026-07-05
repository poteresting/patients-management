# Patients Management System

Full-stack patients management — **NestJS + Prisma + PostgreSQL** backend, **Next.js + TypeScript** frontend with **TanStack Query**, **Tailwind CSS** and **shadcn/ui**.

**RBAC** (admin / read-only roles) · **JWT auth** (httpOnly cookie) · server-side **pagination / search / sort** · **Optimistic UI** (chaos-tested rollback)

<p align="center">
  <img src="docs/img/patients-table.png" alt="Admin view — patients table with search, sortable columns, pagination and CRUD actions" width="47%">
  <img src="docs/img/login.png" alt="Sign-in page" width="51%">
</p>

## Highlights

- **Real auth, done safely** — JWT in an httpOnly cookie (no token ever readable from JS) + bcrypt; session derived from `GET /auth/me`
- **Role-based access control** — `admin` gets full CRUD, `user` is read-only, enforced server-side as NestJS guards
- **Server-side pagination, search and sorting** — the table never over-fetches
- **Chaos-tolerant frontend** — the backend deliberately injects 503s and latency (`CHAOS_ENABLED`); the UI survives via TanStack Query retries and optimistic-update rollback
- **Consistent API error envelope** and a one-command Dockerized stack (Postgres + backend + frontend, migrations + seed included)
- **Documented decisions** — design specs plus 11 ADRs covering every non-obvious tradeoff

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
