# ADR 0010 — Patient email is not a unique constraint

**Status:** Accepted

## Context

`Patient.email` has no `@unique` constraint, while the API uses email in search. Whether patient
email should be unique is a domain-modeling decision with two defensible options.

## Options

1. Email non-unique — `id` (UUID) is the sole identity; email is contact information.
2. Email `@unique` + catch Prisma `P2002` in create/update and return `409 Conflict`.

## Decision

Email is non-unique.

## Rationale

- In healthcare a contact email can legitimately belong to more than one patient record (a parent
  managing a child's record; a couple sharing an inbox), so uniqueness would encode a false
  invariant. Identity is the UUID `id`.
- Simpler: no migration, no conflict-handling branch. Because there is no unique constraint, no
  duplicate-key error can occur, so there is no unhandled-500 path on create.

## Trigger to revisit

If the product requires "one patient record per email," add `@unique`, a migration, and map
`P2002 → ConflictException` in create/update.

## Tradeoffs

- Accidental duplicate contact emails are not prevented at the database level.
