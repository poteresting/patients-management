# ADR 0011 — Frontend dependency advisories: stay on Next 14, document non-applicability

**Status:** Accepted

## Context

`npm audit` on the frontend reports several advisories (high + moderate). The only available fixes
require upgrading to `next@16`, a breaking major. We pin the frontend to Next 14 (App Router, React
18) deliberately to avoid the churn and ecosystem risk of the newest majors (the same reasoning that
pinned the backend to Prisma 6 and shadcn to v2).

## Decision

Stay on the latest **Next 14.2.x** patch and **document** the advisories rather than force a major
upgrade. Each flagged item is either dev/build-time only or depends on a Next feature this app does
not use.

## Applicability analysis

| Advisory | Applies here? |
|---|---|
| Next Image Optimizer `remotePatterns` DoS | No — the app uses no `next/image` / remote images. |
| Next rewrites HTTP request smuggling | No — the app defines no rewrites. |
| Next `next/image` disk-cache growth | No — no `next/image`. |
| Next RSC request-deserialization DoS | Low — the app is client-rendered; data flows through the separate NestJS API, not RSC server actions. |
| `glob` CLI command injection | No (dev only) — transitive dev dependency of the ESLint plugin; never shipped to the browser. |
| `postcss` `</style>` XSS in stringify | No (build only) — affects build-time CSS stringification, not runtime. |

## Rationale

- No advisory affects the shipped client runtime of this app given the features in use.
- The fixes are gated behind a breaking major (`next@16`) that would reintroduce the newest
  React/ecosystem risk we intentionally avoided.

## Trigger to revisit

Adopt the Next major upgrade when: we add `next/image`, rewrites, or server-side RSC data flows; or
when a patched release lands within a major we are willing to run.
