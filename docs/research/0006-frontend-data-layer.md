# ADR 0006 — Frontend server-state library: TanStack Query

**Status:** Accepted

## Context

The frontend needs paginated/searchable/sortable list fetching with loading/empty/error states and
optimistic updates with rollback against a backend that randomly fails. This is the problem space of
a server-state library.

## Options

1. TanStack Query — caching, background refetch, and first-class optimistic-update + rollback via the
   mutation lifecycle (`onMutate` → `onError` → `onSettled`).
2. SWR — lighter, similar caching, more manual rollback.
3. Raw `fetch` / Server Components — most control, but reimplements caching, retries, and rollback.

## Decision

TanStack Query.

## Rationale

- Optimistic update + rollback is a core requirement; the mutation lifecycle implements
  snapshot-then-rollback concisely.
- Retry/invalidation complements the simulated-failure behavior without bespoke plumbing.

## Fit with the App Router

Routing and the static shell stay on the server; the data table and forms are client components,
because this is an interactive, mutable CRUD surface where optimistic UX matters more than RSC
streaming.

## Tradeoffs

- A small dependency/bundle cost versus raw fetch.
