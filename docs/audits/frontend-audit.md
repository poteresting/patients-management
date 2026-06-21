# Frontend Code Audit

**Scope:** Next.js 14 (App Router) + TypeScript + Tailwind/shadcn + TanStack Query frontend (`frontend/`) — standards, security, vulnerabilities, and bugs.

**Verdict:** Clean and standards-compliant. The optimistic-mutation, auth/session, and route-guard logic are correct; types flow end-to-end. Findings below are refinements.

## Clean / confirmed good
- **No XSS vectors:** no `dangerouslySetInnerHTML`, `innerHTML`, or `eval`; React escapes server error messages rendered as text.
- **No token in JavaScript:** auth is an httpOnly cookie; session derived from `GET /auth/me`; API client sends `credentials: 'include'`.
- **No `any` types; no stray `console.*`** in `src/`.
- Optimistic create/update/delete: `cancelQueries` → snapshot all `['patients']` caches → optimistic write → rollback on error → invalidate on settle; pure, tested reducers; correct across multiple cached pages.
- Client route guard renders a loading state then redirects, with no flash of protected content.
- Role gating flows from one source (`role === 'admin'`) to both the toolbar and every row action.

## Findings & resolution

### Applied (before final polish)
| # | Finding | Action | Status |
|---|---|---|---|
| A1 | No React/Next error boundary — a render throw would white-screen the app | Added `app/error.tsx` (with reset) and `app/not-found.tsx` | ✅ Applied |
| A2 | Dead code: `usePatient` hook exported but unused (details dialog uses the loaded row) | Removed the hook (YAGNI) | ✅ Applied |
| A3 | `npm audit` flags advisories whose only fix is `next@16` (breaking major) | Stay on Next 14 (latest 14.2 patch); **documented** each advisory as not-applicable — see below and ADR 0011 | ✅ Applied |

> Applied in commits **`chore(frontend): add error/not-found boundaries, drop dead usePatient hook`** and **`docs: record frontend dependency-advisory decision (ADR 0011) + README security note`**. Verified: typecheck/lint/build clean, tests passing.

**npm audit analysis (A3):** none of the flagged advisories affect this app's shipped runtime —
- Next Image Optimizer `remotePatterns` DoS — N/A (no `next/image`).
- Next rewrites request-smuggling — N/A (no rewrites).
- Next `next/image` cache growth — N/A (no `next/image`).
- Next RSC request-deserialization DoS — low (app is client-rendered; data via the separate NestJS API).
- `glob` CLI command injection — dev-only (ESLint plugin transitive dep).
- `postcss` `</style>` XSS — build-only.

Fixes are gated behind `next@16`, the bleeding-edge major we deliberately avoided (same reasoning as pinning Prisma to 6 and shadcn to v2). Trigger to revisit recorded in ADR 0011.

### Deferred (optional hardening)
| # | Finding | Decision / rationale |
|---|---|---|
| B1 | `next.config.mjs` sets no security headers (CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy) | Good production hygiene; optional for a take-home. |
| B2 | A non-401 error on `/auth/me` (e.g. transient 500) logs the user out | Acceptable degradation; a small `retry: 1` on the `me` query would avoid logout on a blip. |
| B3 | `NEXT_PUBLIC_API_URL` falls back to `http://localhost:3001` if unset | Fine for dev; for a real deploy it should be required. |

### Minor / leave-as-is
- Pagination buttons lack `aria-label`/`aria-current` (text labels are clear).
- Table error `<p role="alert">` is conditionally rendered (most screen readers still announce it).
- Per-page `<title>` not set (client pages can't export metadata; root title only).
- An edited row keeps its optimistic position until the refetch if the sort field changed.

## Aisel brand theming (part of the frontend build)
The UI is themed to the Aisel brand as part of the frontend build (not an audit finding — recorded here for completeness):
- Sans-serif UI throughout (Aisel's product UI is sans); headings use DM Sans in brand navy.
- Primary button uses the exact brand blue `#2562E8` with a darker hover; base font set to 17px.
- `next/font` uses `display: optional` to avoid a font-swap layout shift.
- Toasts pinned to `theme="light"` (the shadcn default `system` followed the OS dark mode and rendered dark).

## Security posture summary
No critical or high issues affecting the shipped client. httpOnly cookie session (no JS-readable token), no XSS sinks, clean types. The flagged npm advisories are dev/build-time or depend on unused Next features (documented in ADR 0011). Recommended-but-deferred: security headers and a small `/auth/me` retry.
