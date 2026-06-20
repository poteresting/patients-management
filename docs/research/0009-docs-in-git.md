# ADR 0009 — Project documentation in the repository

**Status:** Accepted

## Context

Design intent and the reasoning behind significant decisions are worth recording in the repository
so the system is legible to reviewers and future contributors.

## Decision

Keep the project's working documents under `docs/`, organized by purpose:

- `docs/specs/` — design specs (the "what" and "why" for backend and frontend).
- `docs/plans/` — phased implementation plans (the build sequence).
- `docs/research/` — decision records, one per significant choice (Context → Options → Decision →
  Rationale → Tradeoffs).
- `docs/audits/` — post-build code audits (findings and resolutions).

Transient working notes and generated tooling output are kept out of version control.

## Rationale

- A concise, committed set of design, planning, decision, and audit records makes the reasoning
  behind the system explicit without cluttering the codebase.

## Tradeoffs

- Light ongoing maintenance to keep the records in step with the code.
