# Backend Code Audit

**Scope:** NestJS + Prisma + PostgreSQL backend (`backend/`) — standards, security, correctness, and simplification, balancing performance with readability.

**Verdict:** Solid and standards-compliant. Idiomatic NestJS (clear modules/controllers/services/DTOs), validated DTOs, guard-based RBAC, global filter/interceptor via DI, env validation at boot, strict TypeScript, and tests that assert real behaviour. The findings below are refinements, not rescues.

## Clean / confirmed good
- Real JWT (role claim + expiry) + bcrypt; token never returned in the response body (httpOnly cookie only).
- Authorization-as-data-access: `JwtAuthGuard` → `RolesGuard` + `@Roles`; clean 401 (unauthenticated/expired) vs 403 (wrong role).
- No login user-enumeration (uniform `Invalid credentials` for unknown email and wrong password).
- Sort-field whitelist (`@IsIn`) on the patients query prevents arbitrary `orderBy` injection; pagination bounded (`@Min`/`@Max(100)`).
- `findMany` + `count` share one `where` and run in `Promise.all`.
- Env validated and fail-fast at boot (incl. `JWT_SECRET`, `JWT_EXPIRES_IN`); JWT strategy also hard-fails if the secret is missing.
- No secrets/passwords written to logs.

## Findings & resolution

### Applied (before starting the frontend)
| # | Finding | Action | Status |
|---|---|---|---|
| A1 | Scaffold `GET /` returned "Hello World!" — dead, unguarded, off-domain | Replaced with a real `GET /health` endpoint (lightweight DB ping); removed scaffold `AppController`/`AppService` | ✅ Applied |
| A2 | No graceful shutdown — Prisma pool not closed on SIGTERM | Added `app.enableShutdownHooks()` + `OnModuleDestroy` `$disconnect()` in `PrismaService` | ✅ Applied |
| A3 | Exception filter logged only the message | Log the stack/exception for `>= 500`; keep `4xx` at `warn` | ✅ Applied |
| A4 | Cookie `SameSite`/`Secure` hardcoded — wouldn't work cross-domain | Made them **env-driven** (`COOKIE_SAMESITE`, `COOKIE_SECURE`): `lax` for local, `none`+`secure` for cross-domain HTTPS; centralized cookie options in `AuthService.getCookieOptions()` | ✅ Applied |

> Applied together in commit **`feat(backend): health endpoint, graceful shutdown, 5xx stack logging, env-configurable cookie samesite`**. Verified: build/lint clean, 16 unit + 5 e2e passing, `/health` 200, app boot confirmed.

### Deferred (documented, not blocking)
| # | Finding | Decision / rationale |
|---|---|---|
| B1 | No rate-limiting on `/auth/login` (brute-force surface for a PII app) | Recommended (`@nestjs/throttler`); deferred — brief lists rate-limiting as optional. Strong next step. |
| B2 | Minor timing side-channel: unknown email returns before `bcrypt.compare` | Low risk; a dummy compare would equalize timing. Optional. |
| C1 | No Swagger/OpenAPI | Nice DX signal; out of scope for the time spent. |
| C2 | `ValidationPipe` doesn't set `forbidNonWhitelisted` | Unknown fields are stripped (safe); rejecting them with 400 is stricter but optional. |
| C3 | `dob` accepts any ISO date (incl. future) | A "not in the future / sane range" check is reasonable; deferred. |
| C4 | Structured logging / request correlation IDs | Nest `Logger` is adequate; pino/nestjs-pino is an upgrade. |
| D1 | `JWT_EXPIRES_IN` parsed in two places (`signToken` + `getCookieMaxAgeMs`) | Minor duplication; could consolidate. Low value. |

### Deliberately left as-is (YAGNI / correct for this scope)
- **Offset pagination + per-request `count`** — readable and correct at this scale; cursor pagination would be premature.
- **`findOne`-then-`update`/`delete`** (two queries) — explicit and gives a clean 404; the 1-query `catch(P2025)` alternative trades readability for a negligible win.
- **No repository layer** — Prisma's client is already a typed data-access layer; wrapping it for single-entity CRUD would be speculative abstraction (see ADR 0007).
- **`Patient.email` non-unique** — contact info, not identity; the UUID `id` is the key (see ADR 0010).

### Known scaling limit (documented, not fixed)
- Patient **search uses `contains` (ILIKE `%term%`)** — a sequential scan, not index-backed. Fine at this scale; at large volume a trigram index or full-text search would be warranted. The `lastName`/`dob` indexes back **sorting**, not this search.

## Security posture summary
No critical or high issues. JWT/bcrypt/httpOnly cookie, RBAC fail-closed, sort/query injection closed via whitelist, fail-fast env, no secret leakage. The only recommended security add (deferred) is login rate-limiting.
