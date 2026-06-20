# ADR 0008 — Implementation sequence: backend then frontend

**Status:** Accepted

## Context

One architecture covers the whole system; the build needs an execution sequence with clear review
boundaries.

## Options

1. Two phases — backend, then frontend.
2. One combined sequence.
3. Many small per-feature sequences.

## Decision

Two phases:

- **Backend:** foundation; data + auth; patients API + resilience; tests.
- **Frontend:** shell + auth; list; create/edit + details; polish.

## Rationale

- The backend/frontend seam is natural: the backend is independently runnable and testable before
  any UI exists, which matches the backend-first emphasis (ADR 0003).
- Each phase is a coherent, reviewable unit; review boundaries stay crisp.

## Tradeoffs

- Two sequences to track instead of one combined list.
