# ADR 0003 — Depth emphasis: backend first, frontend complete and clean

**Status:** Accepted

## Context

The scope is broad. Effort is finite, so the extra rigor must be placed where it has the most value.
Backend depth (data modeling, authorization-as-data-access, error handling, resilience, tests) is
weighted heavily, and a polished UI over a hollow API is an anti-goal.

## Options

1. Backend depth first; frontend complete, accessible, themed, but not over-designed.
2. Equal polish on both sides.
3. Frontend polish first.

## Decision

Backend depth first; the frontend remains fully functional, accessible, responsive, themed, and
satisfies all required states — it is not second-class, just not over-designed.

## Rationale

- Concentrates rigor on the most consequential, most-probed area.
- Avoids spending correctness budget on a sprawling design system.

## Tradeoffs

- Less maximal visual flourish (no elaborate animation system, no full dark theme at launch); a
  tasteful, token-driven theme is provided instead.
