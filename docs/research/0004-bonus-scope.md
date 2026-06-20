# ADR 0004 — Containerization and scope of extras

**Status:** Accepted

## Context

Several optional extras are possible: containerization, cloud hosting, and broad test coverage. Each
adds surface area; cloud hosting in particular carries real deployment/debugging variance.

## Decision

Provide **Docker / docker-compose**. Defer cloud hosting and broad test coverage. A small, focused
set of tests over the auth/RBAC and flaky surfaces is in core scope (distinct from broad coverage).

## Rationale

- Docker shares cost with the Postgres setup and demonstrates reproducible local operation for
  almost no extra effort.
- Cloud hosting is the highest-variance extra and adds little to a code walkthrough; `docker compose
  up` is the reproducible alternative.
- A few high-signal tests beat blanket coverage of low-signal paths.

## Tradeoffs

- No live public URL (local compose instead); no high coverage numbers (targeted tests instead).
