# ADR 0005 — Token storage: httpOnly cookie

**Status:** Accepted

## Context

The backend issues a JWT (ADR 0001) that the frontend must hold and attach to requests. Where the
token lives determines its exposure to XSS vs. CSRF and how much wiring auth requires.

## Options

1. `httpOnly` + `Secure` + `SameSite` cookie set by the backend — unreadable by JavaScript, so immune
   to XSS token theft. Requires CORS `credentials: true` and `SameSite` CSRF consideration.
2. `localStorage` + `Authorization: Bearer` — simplest wiring, but readable by any injected script.
3. In-memory only — strong XSS resistance but poor UX without a refresh-token flow.

## Decision

`httpOnly`, `Secure`, `SameSite=Lax` cookie.

## Rationale

- Closes the XSS token-theft vector, the main risk for browser-held credentials.
- `SameSite=Lax` covers the bulk of CSRF for this app's flows.
- Modest, well-understood cost: CORS credentials plus cookie flags.

## Tradeoffs

- Extra setup over localStorage (CORS credentials, cookie flags, `SameSite` awareness) and care with
  cookie flags over `http://localhost` in development.
