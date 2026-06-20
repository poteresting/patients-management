# ADR 0001 — Authentication strategy: real JWT + bcrypt

**Status:** Accepted

## Context

The system needs role-aware authentication (admin/user). A mock token would satisfy a minimal
reading of the requirements, but real JWT-based auth with token expiration, bcrypt password hashing,
and clean 401/403 handling is the production-realistic approach.

## Options

1. Mock token carrying a role claim, shape-verified only.
2. Real JWT (role claim + expiry) with bcrypt-hashed passwords, verified in guards.

## Decision

Real JWT + bcrypt, using the standard `@nestjs/jwt` + Passport stack.

## Rationale

- Production-realistic security: signed tokens, expiry, hashed credentials, clear 401/403 semantics.
- Low additional cost over a mock, and the role in the signed claim makes authorization a pure
  data-access check in a guard.

## Tradeoffs

- Slightly more moving parts (secret management, guard wiring) than a mock token.
