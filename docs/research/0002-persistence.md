# ADR 0002 — Persistence: Prisma + PostgreSQL via docker-compose

**Status:** Accepted

## Context

The system needs a relational database with clean models, constraints, and migrations, plus
type-safe queries.

## Options

1. Prisma + PostgreSQL via docker-compose (real Postgres, migrations, seed).
2. Prisma + SQLite (same client code, file DB, no infra).
3. In-memory repository (no database).

## Decision

Prisma + PostgreSQL, run via docker-compose.

## Rationale

- Production-realistic: real migrations and constraints.
- Prisma's generated types flow into the frontend for end-to-end type safety.
- One docker-compose service also provides the containerization the project targets.

## Tradeoffs

- Contributors run Docker (or a local Postgres) to develop; mitigated by a one-command compose setup
  and a documented `.env`.
