# Frontend Design Spec — Patients Management

**Stack:** Next.js 14 (App Router) · React 18 · TypeScript (strict) · Tailwind CSS v3 · shadcn/ui (Radix) · TanStack Query v5 · react-hook-form v7 · zod · Vitest

---

## Goals

- Cookie-session authentication with role-aware UI (admin / user).
- Patients list with server-side search, sort, and pagination; loading/empty/error states.
- Create, edit, and delete with optimistic updates and automatic rollback against a flaky API.
- Read-only details view.
- Aisel brand theme applied via shadcn design tokens from the start, not as a later pass.
- Accessible, responsive, deployable via Docker (Next.js standalone output).

---

## Architecture

### App Router topology

```
src/app/
├── layout.tsx              # root: DM Sans font, <Providers>, globals.css
├── globals.css             # Tailwind layers + shadcn CSS vars (Aisel tokens)
├── page.tsx                # redirect → /patients
├── error.tsx               # React error boundary (global)
├── not-found.tsx           # 404 boundary
├── login/page.tsx          # public login screen
└── patients/
    ├── layout.tsx          # <RequireAuth> + <AppHeader>
    └── page.tsx            # patients list — owns all list state + dialogs
```

The root layout is a server component. It loads the font and renders `<Providers>`, which is a client component boundary. Everything under `/patients` is inside `<RequireAuth>` (client component), so the authenticated surface never renders server-side without a session.

### Rendering model

The shell (layout, `<head>`) renders on the server. Interactive surfaces — the table, toolbar, all dialogs — are client components (`'use client'`). TanStack Query owns all server state; there is no `getServerSideProps` or RSC data fetching. This keeps the session model simple: the client knows whether it is logged in from `GET /auth/me`, not from cookie inspection or server-provided props.

### Component tree (patients area)

```
PatientsLayout (server)
└── RequireAuth (client)
    ├── AppHeader (client)
    └── main
        └── PatientsPage (client) — owns params + dialog state
            ├── PatientsToolbar
            ├── PatientsTable
            ├── PatientFormDialog (create)
            ├── PatientFormDialog (edit, conditional on selected)
            ├── PatientDetailsDialog
            └── DeletePatientDialog
```

---

## Auth and Session Model

### httpOnly cookie

The backend sets an httpOnly, Secure, SameSite=Lax JWT cookie on `POST /auth/login`. JavaScript cannot read it; the browser attaches it automatically to every same-origin (or CORS-credentialed) request.

### Session hydration via `/auth/me`

Because the token is unreadable, session state is derived by calling `GET /auth/me`:

- Returns `{ id, email, role }` when the cookie is valid.
- Returns 401 when the cookie is absent, expired, or invalid.

`AuthProvider` wraps a TanStack Query query keyed `['me']` with `staleTime: 5 * 60 * 1000` (5 min) and `retry: false`. A 401 from `/auth/me` is caught and resolved to `null` (not an error); any other error propagates. The query result is exposed via `useAuth()` as `{ user, isLoading, login, logout }`.

### Login flow

`POST /auth/login` with `{ email, password }` sets the httpOnly cookie. On success, `AuthProvider` invalidates the `['me']` query, which re-fetches and populates `user`. The login page then navigates to `/patients`.

### Logout

`POST /auth/logout` clears the cookie. On success, `AuthProvider` sets `['me']` to `null` directly (no re-fetch) and removes all `['patients']` queries from the cache. The header's logout button then navigates to `/login`.

### Session expiry

A 401 from any patients API call propagates as an `ApiClientError`. The query retries up to 3× (covers transient errors from `ChaosInterceptor`). If still failing after retries, `isError` is true and the table error state renders. Because `['me']` is stale-time–gated, a page reload or focus event re-checks the session; an expired cookie resolves to `user = null` and `RequireAuth` redirects to `/login`.

### Client route guard (`src/components/auth/require-auth.tsx`)

`<RequireAuth>` reads `{ user, isLoading }` from `useAuth()`:

- While `isLoading`: renders a centered "Loading…" fallback (prevents flash of unauthenticated content).
- When `!user` after loading: calls `router.replace('/login')` and returns `null`.
- When `user` is set: renders children.

---

## API Client (`src/lib/api-client.ts`)

Thin wrapper around `fetch`:

```ts
apiFetch<T>(path: string, options?: RequestInit): Promise<T>
```

- Always sets `credentials: 'include'` (cookie forwarding).
- Always sets `Content-Type: application/json`.
- On non-2xx: parses the response body, normalizes it through `toApiError`, and throws `ApiClientError`.
- On 204: returns `undefined as T`.

`toApiError(status, json)` is a pure function: given a status and an arbitrary JSON value, it returns a normalized `ApiError` object. It handles the backend's envelope `{ statusCode, message, error, timestamp, path }` where `message` may be a `string` or `string[]` (class-validator).

`ApiClientError extends Error` carries `status: number` and `body: ApiError`.

The base URL comes from `NEXT_PUBLIC_API_URL` (default `http://localhost:3001`).

---

## Types (`src/lib/types.ts`)

```ts
type Role = 'admin' | 'user'
interface SessionUser  { id: string; email: string; role: Role }
interface Patient      { id, firstName, lastName, email, phoneNumber, dob, createdAt, updatedAt }
interface Paginated<T> { data: T[]; page: number; limit: number; total: number }
interface ApiError     { statusCode: number; message: string | string[]; error: string; timestamp?; path? }
```

---

## Screens

### Login (`/login`)

- `react-hook-form` + inline zod schema (email + non-empty password).
- On submit: calls `useAuth().login(email, password)`. On 401: displays "Invalid email or password". On other error: generic fallback. On success: `router.replace('/patients')`.
- Redirects to `/patients` if already authenticated (checked in `useEffect` on `user`/`isLoading`).

### Patients list (`/patients`)

`PatientsPage` owns all state: `PatientsParams` (page, limit, search, sortBy, sortDir), dialog open/close booleans, and `selected: Patient | null`.

**Toolbar (`PatientsToolbar`):**
- Debounced search input (300 ms). Local string state drives the debounce; the committed value propagates up via `onSearchChange`, which resets `page` to 1.
- "New patient" button visible only when `canCreate` (i.e. `user.role === 'admin'`).

**Table (`PatientsTable`):**

States rendered inside the table body:

| State | What renders |
|---|---|
| Loading | 6 skeleton rows, 5 cells each |
| Error | Colspanned row with "Failed to load patients." and a Retry button |
| Empty | Colspanned row with "No patients found." |
| Data | One row per patient |

Sortable columns: Last name, DOB. Sort toggles asc → desc → asc, resets page to 1. Direction shown via `ArrowUp` / `ArrowDown` icons; inactive columns show `ArrowUpDown` at reduced opacity.

Row actions: "View" always visible. "Edit" and "Delete" visible only when `canMutate` (`user.role === 'admin'`).

Responsive column visibility: Email hidden below `md`; DOB hidden below `sm`.

**Pagination:** Previous/Next buttons + "Page N of M" label + total count. Page resets to `pageCount` automatically if it exceeds it (e.g. after a delete empties the last page).

**Background refresh indicator:** While `isFetching && !isLoading`, a small "Updating…" label appears beside the heading.

### Create patient

Admin-only. "New patient" opens `PatientFormDialog` (title "New patient"). Form validated by `patientSchema` via `zodResolver`. On submit: `useCreatePatient().mutate(values)`. On success: dialog closes; success toast. On error: rollback + error toast; dialog stays open.

### Edit patient

Admin-only. "Edit" opens `PatientFormDialog` (title "Edit patient", pre-populated with the selected patient's values; `dob` is sliced to `yyyy-mm-dd` for the date input). On submit: `useUpdatePatient().mutate({ id, values })`. On success: dialog closes; success toast. On error: rollback + error toast.

### Patient details

Available to both roles. "View" opens `PatientDetailsDialog` — a read-only definition list showing first name, last name, email, phone, and formatted DOB. No network request; data comes from the cached row in `selected`.

### Delete patient

Admin-only. "Delete" opens `DeletePatientDialog` — a confirmation modal naming the patient and warning the action is permanent. On confirm: `useDeletePatient().mutate(id)`. On success: dialog closes; success toast. On error: rollback + error toast.

---

## Optimistic Updates

All three mutations follow the same pattern:

1. **`onMutate`:** cancel in-flight patient queries; snapshot all `['patients', ...]` cache entries; apply the optimistic change to the cache; return the snapshot as context.
2. **`onError`:** restore every snapshot from context; show an error toast ("… Changes were reverted.").
3. **`onSuccess`:** show a success toast.
4. **`onSettled`:** invalidate `['patients']` to sync the cache with the server.

Queries are configured with `retry: 3` (smooths transient 503s from `ChaosInterceptor`); mutations with `retry: 0` (fail fast so the rollback toast fires promptly).

### Cache reducers (`src/lib/patients/optimistic.ts`)

Pure functions, tested with Vitest:

```ts
upsertInPage(page, patient)  // prepend if new (total+1); replace in-place if id exists
removeFromPage(page, id)     // filter out + decrement total; no-op if id absent
```

Create uses a `temp-<uuid>` id in the optimistic row; `onSettled` invalidation replaces it with the real record from the server. Update and delete operate on real ids.

---

## Zod Schema (`src/lib/schemas/patient.ts`)

Shared by create and edit forms:

```ts
patientSchema = z.object({
  firstName:   z.string().trim().min(1),
  lastName:    z.string().trim().min(1),
  email:       z.string().trim().email(),
  phoneNumber: z.string().trim().min(3),
  dob:         z.string().min(1).regex(/^\d{4}-\d{2}-\d{2}$/),
})
```

`PatientFormValues = z.infer<typeof patientSchema>`. This is the contract between the form and the API layer.

---

## Aisel Brand Theme

Applied in `src/app/globals.css` as CSS custom properties on `:root`, consumed by Tailwind via semantic color mappings in `tailwind.config.ts`. The theme is part of the frontend build, not a post-hoc layer.

| Token | HSL value | Approx hex | Usage |
|---|---|---|---|
| `--background` | `30 33% 98%` | `#FCFAF8` warm off-white | Page background |
| `--foreground` | `222 47% 16%` | — | Body text |
| `--brand` | `222 96% 19%` | `#021E5F` navy | Headings (`text-brand`), logo |
| `--primary` | `221 81% 53%` | `#2562E8` blue | Buttons, focus ring |
| `--primary-hover` | `221 81% 44%` | — darker | Button hover state |
| `--secondary` | `222 100% 96%` | — pale blue tint | Secondary badges, accents |
| `--muted` | `30 20% 94%` | — | Muted surfaces |
| `--muted-foreground` | `222 16% 46%` | — | Secondary text |
| `--destructive` | `0 72% 51%` | — | Delete actions, error text |
| `--success` | `142 71% 45%` | — | Success toasts |
| `--warning` | `38 92% 50%` | — | Warning toasts |
| `--radius` | `0.875rem` | ~14 px | All component radii |

**Typography:** DM Sans (Google Fonts, loaded via `next/font/google`) at weights 400/500/600/700. Font variable is `--font-sans`; `tailwind.config.ts` maps `fontFamily.sans` to it.

**Toasts:** `sonner` `<Toaster richColors closeButton />` pinned to the light theme palette.

`tailwind.config.ts` extends Tailwind's color scale with all semantic tokens using `hsl(var(--token) / <alpha-value>)` so opacity modifiers work. `borderRadius` is derived from `--radius`.

---

## Accessibility

- Every form input has an associated `<Label htmlFor>`.
- Search input carries `aria-label="Search patients"`.
- Sort column buttons are real `<button type="button">` elements with `aria-label`.
- Error messages use `role="alert"` (login form) or render adjacent to their input (inline form validation).
- Dialogs use Radix `Dialog` primitives: focus is trapped; Escape closes; `aria-labelledby` and `aria-describedby` are wired by shadcn.
- Reduced-motion: `@media (prefers-reduced-motion: reduce)` disables all animations and transitions globally.
- Color contrast: navy (`#021E5F`) and primary blue (`#2562E8`) meet WCAG AA against the warm off-white background.

---

## Error and Not-Found Boundaries

- `src/app/error.tsx` — React error boundary: "Something went wrong" + "Try again" button (calls `reset()`).
- `src/app/not-found.tsx` — 404 boundary: "Page not found" + link home.

---

## Testing

Vitest covers pure logic only (no React Testing Library):

| File | What it tests |
|---|---|
| `src/lib/api-client.test.ts` | `toApiError`: well-formed envelope, null body, `string[]` message |
| `src/lib/schemas/patient.test.ts` | `patientSchema`: valid input, empty name, malformed email, bad dob |
| `src/lib/patients/optimistic.test.ts` | `upsertInPage` (new/existing), `removeFromPage` |

UI correctness is verified via `npm run typecheck`, `npm run lint`, `npm run build`, and manual browser checks against a running backend.

---

## Key Decisions

| Decision | Rationale |
|---|---|
| Client-rendered authenticated surface | httpOnly cookie is unreadable in JS; session must be fetched, so RSC data fetching adds no benefit and complicates the model. |
| Session via `GET /auth/me` | Cookie is httpOnly; an explicit endpoint is the only correct way to derive session state in the browser. |
| Client-side route guard | Server cannot read the cookie without custom middleware; `RequireAuth` in the browser is simpler and sufficient. |
| TanStack Query | Declarative caching, built-in retry, `keepPreviousData` for pagination, `cancelQueries`/`setQueriesData` for clean optimistic mutations. |
| Optimistic updates with rollback | `ChaosInterceptor` injects random 503s on patient routes. Without optimistic UI, the table feels sluggish; without rollback, the UI shows stale data on failure. |
| `retry: 3` on queries / `retry: 0` on mutations | Retries smooth transient read errors; mutations must fail fast so the rollback toast fires while the UI state is still meaningful. |
| shadcn/Radix on Tailwind v3 | Pinned Tailwind v3 for stable shadcn compatibility. Radix provides accessible primitives; shadcn generates Tailwind-styled wrappers. |
| Vitest pure-logic tests only | Component tests would need jsdom + mock QueryClient + mock fetch — friction without meaningful coverage gain. TypeScript + lint + build + manual smoke is sufficient at this scope. |
| DM Sans | Aisel brand font; `next/font/google` handles subsetting and eliminates layout shift. |
