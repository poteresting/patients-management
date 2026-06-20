# ADR 0007 — Backend data access: services call Prisma directly

**Status:** Accepted

## Context

Clean-architecture question: do services talk to Prisma directly, or through an explicit repository
abstraction? The goal is scalable and maintainable code without speculative abstraction.

## Options

1. Services call `PrismaService` directly, within clear module boundaries.
2. Explicit `PatientsRepository` wrapping Prisma; services depend on the repository.
3. Repository plus domain entities mapped from Prisma models (full hexagonal).

## Decision

Services call `PrismaService` directly.

## Rationale

- Prisma's client is already a typed data-access layer; wrapping it for single-entity CRUD adds
  indirection with no current consumer needing it (YAGNI).
- Scalability comes from module boundaries and thin services: each new entity is a new module
  following the same pattern.
- Testability is met without it: unit tests inject a mocked `PrismaService`, and API-level e2e tests
  cover the real path.

## Trigger to revisit

Introduce a repository interface if multiple data sources, ORM independence, or significant
ORM-independent domain logic become real requirements.

## Tradeoffs

- Forgoes an explicit layered-architecture showcase in favor of minimal indirection.
