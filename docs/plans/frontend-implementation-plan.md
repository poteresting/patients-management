# Frontend Implementation Plan — Patients Management

**Stack:** Next.js 14 (App Router) · React 18 · TypeScript (strict) · Tailwind CSS v3 · shadcn/ui (Radix) · TanStack Query v5 · react-hook-form v7 · zod · Vitest · Docker (standalone)

This plan is written in build order. Each phase produces working, runnable code before the next begins. The backend must be running at `http://localhost:3001` for integration checks.

---

## Phase 1 — Foundation + Auth

### 1.1 Scaffold the Next.js app

Create the `frontend/` directory from repo root:

```bash
npx create-next-app@14 frontend --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --no-turbopack
```

This yields Next 14.2.x, React 18, Tailwind v3, ESLint, and `src/app` with the App Router.

Ensure `tsconfig.json` has `"strict": true` and add `"noUncheckedIndexedAccess": true`.

**Files created:**
- `frontend/package.json`, `frontend/tsconfig.json`, `frontend/next.config.mjs`
- `frontend/tailwind.config.ts`, `frontend/postcss.config.js`
- `frontend/src/app/layout.tsx`, `frontend/src/app/page.tsx`, `frontend/src/app/globals.css`

### 1.2 Initialize shadcn/ui

```bash
cd frontend && npx shadcn@latest init -d
npx shadcn@latest add button input label table dialog dropdown-menu sonner skeleton badge select
```

This creates `components.json`, `src/lib/utils.ts`, and `src/components/ui/` with shadcn primitives.

**Files created:** `src/components/ui/{button,input,label,table,dialog,dropdown-menu,sonner,skeleton,badge,select}.tsx`

### 1.3 Aisel design tokens

Replace the contents of `src/app/globals.css` with Tailwind directives and the full Aisel token set as CSS custom properties on `:root`:

- `--background: 30 33% 98%` (warm off-white)
- `--foreground: 222 47% 16%`
- `--brand: 222 96% 19%` (navy `#021E5F`)
- `--primary: 221 81% 53%` (`#2562E8` blue)
- `--primary-hover: 221 81% 44%` (darker hover)
- `--secondary: 222 100% 96%`
- `--muted: 30 20% 94%`
- `--muted-foreground: 222 16% 46%`
- `--destructive: 0 72% 51%`
- `--success: 142 71% 45%`, `--warning: 38 92% 50%`
- `--radius: 0.875rem`
- `--border: 220 22% 90%`, `--ring: 221 81% 53%`

Add `@layer base` rules: micro-interaction transitions on `a, button`; `@media (prefers-reduced-motion: reduce)` disabling all animations/transitions; `body @apply bg-background text-foreground antialiased`; `.text-brand` utility.

Extend `tailwind.config.ts`: map `fontFamily.sans` to `var(--font-sans)`, add all semantic color tokens with `hsl(var(--token) / <alpha-value>)`, derive `borderRadius` from `--radius`.

**Files modified:** `src/app/globals.css`, `frontend/tailwind.config.ts`

### 1.4 Root layout — DM Sans font + Providers

Update `src/app/layout.tsx`:
- Load DM Sans via `next/font/google` at weights 400/500/600/700, variable `--font-sans`.
- Attach the font variable to `<html>`.
- Wrap `<body>` with `<Providers>`.

**Files modified:** `src/app/layout.tsx`

### 1.5 Environment files

Create `frontend/.env.local` and `frontend/.env.example`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

### 1.6 Home redirect

Replace `src/app/page.tsx`:

```tsx
import { redirect } from 'next/navigation';
export default function Home() { redirect('/patients'); }
```

**Verify:** `npm run build` succeeds.

### 1.7 Core types

Create `src/lib/types.ts` with:
- `Role = 'admin' | 'user'`
- `SessionUser`, `Patient`, `Paginated<T>`, `ApiError`

**File created:** `src/lib/types.ts`

### 1.8 API client + Vitest (TDD)

Add Vitest: `npm i -D vitest`. Add `test`/`test:watch`/`typecheck` scripts to `package.json`. Create `vitest.config.ts` (environment: `node`).

**Write the test first** (`src/lib/api-client.test.ts`) covering `toApiError`:
- Well-formed backend envelope passthrough.
- Synthesizes envelope when body is null.
- Preserves `string[]` message.

**Run:** `npm test` → FAIL (expected — module does not exist yet).

Implement `src/lib/api-client.ts`: `ApiClientError`, `toApiError`, `apiFetch`.

**Run:** `npm test` → 3 tests pass.

**Files created:** `src/lib/types.ts`, `src/lib/api-client.ts`, `src/lib/api-client.test.ts`, `vitest.config.ts`

### 1.9 Auth context + Providers

Install: `npm i @tanstack/react-query sonner`.

Create `src/components/providers.tsx`:
- `QueryClient` with `queries: { retry: 3, refetchOnWindowFocus: false }`, `mutations: { retry: 0 }`.
- Renders `<QueryClientProvider>`, `<AuthProvider>`, `<Toaster richColors closeButton />`.

Create `src/lib/auth/auth-context.tsx`:
- `AuthProvider` queries `['me']` via `GET /auth/me`; 401 resolves to `null` (not an error).
- `login` mutation: `POST /auth/login` → invalidates `['me']`.
- `logout` mutation: `POST /auth/logout` → sets `['me']` to null, removes `['patients']` queries.
- `useAuth()` hook; throws if used outside provider.

**Files created:** `src/components/providers.tsx`, `src/lib/auth/auth-context.tsx`

### 1.10 Login page + route guard + app header

Install: `npm i react-hook-form @hookform/resolvers zod`.

Create `src/app/login/page.tsx`:
- Inline zod schema (email + non-empty password) + `zodResolver`.
- On 401: "Invalid email or password"; on other error: generic fallback.
- Redirects to `/patients` if already authenticated.

Create `src/components/auth/require-auth.tsx`:
- Shows "Loading…" while `isLoading`.
- Calls `router.replace('/login')` and returns `null` when `!user` after load.

Create `src/components/layout/app-header.tsx`:
- Sticky header; brand name in `text-brand`; user email + role badge; logout button.

Create `src/app/patients/layout.tsx`:
- Wraps children in `<RequireAuth>` + `<AppHeader>` + `<main>`.

Create placeholder `src/app/patients/page.tsx` (replaced in Phase 2).

Create `src/app/error.tsx` and `src/app/not-found.tsx` boundaries.

**Files created:** `src/app/login/page.tsx`, `src/components/auth/require-auth.tsx`, `src/components/layout/app-header.tsx`, `src/app/patients/layout.tsx`, `src/app/patients/page.tsx`, `src/app/error.tsx`, `src/app/not-found.tsx`

**Integration check (manual):**
- `/patients` while logged out → redirects to `/login`.
- Login as `admin@example.com` / `password123` → lands on patients placeholder; header shows email + `admin` badge.
- Logout → back to `/login`.

---

## Phase 2 — Patients List

### 2.1 Patient schema (TDD)

**Write the test first** (`src/lib/schemas/patient.test.ts`) covering `patientSchema`:
- Accepts a valid patient.
- Rejects empty first name.
- Rejects malformed email.
- Rejects dob not matching `yyyy-mm-dd`.

**Run:** `npm test` → FAIL.

Implement `src/lib/schemas/patient.ts`:

```ts
patientSchema = z.object({
  firstName:   z.string().trim().min(1, 'First name is required'),
  lastName:    z.string().trim().min(1, 'Last name is required'),
  email:       z.string().trim().email('Enter a valid email'),
  phoneNumber: z.string().trim().min(3, 'Enter a valid phone number'),
  dob:         z.string().min(1, 'Date of birth is required')
                 .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date'),
})
export type PatientFormValues = z.infer<typeof patientSchema>
```

**Run:** `npm test` → all pass (7 total: 3 api-client + 4 schema).

**Files created:** `src/lib/schemas/patient.ts`, `src/lib/schemas/patient.test.ts`

### 2.2 Patients API layer

Create `src/lib/patients/api.ts`:

```ts
interface PatientsParams {
  page: number; limit: number; search: string;
  sortBy: 'firstName' | 'lastName' | 'dob' | 'createdAt';
  sortDir: 'asc' | 'desc';
}

fetchPatients(params): Promise<Paginated<Patient>>   // GET /patients?<query>
fetchPatient(id): Promise<Patient>                    // GET /patients/:id
createPatient(body: PatientFormValues): Promise<Patient>
updatePatient(id, body: PatientFormValues): Promise<Patient>
deletePatient(id): Promise<{ ok: true }>
```

`toQuery` serializes `PatientsParams` into a `URLSearchParams` string, omitting empty search.

**File created:** `src/lib/patients/api.ts`

### 2.3 Query hooks

Create `src/lib/patients/hooks.ts` with `usePatients` and the `patientsKey` helper. Mutation hooks (`useCreatePatient`, `useUpdatePatient`, `useDeletePatient`) are added in Phase 3.

```ts
patientsKey(params): ['patients', params]
usePatients(params): uses keepPreviousData (no pagination flicker)
```

**File created:** `src/lib/patients/hooks.ts`

### 2.4 Patients toolbar

Create `src/components/patients/patients-toolbar.tsx`:
- Local `useState` string, 300 ms `setTimeout` debounce in `useEffect`, clears on unmount.
- "New patient" button (`Plus` icon) shown only when `canCreate`.

Props: `{ search, onSearchChange, canCreate, onCreate }`.

**File created:** `src/components/patients/patients-toolbar.tsx`

### 2.5 Patients table

Create `src/components/patients/patients-table.tsx`:
- Renders `<Table>` with header row; loading, error, empty, and data states inside `<TableBody>`.
- Loading: 6 `<Skeleton>` rows.
- Error: colspanned row with `role="alert"` text + Retry button.
- Empty: colspanned row.
- Data: rows with Last name, First name, Email (hidden below `md`), DOB (hidden below `sm`), Actions.
- `SortHeader` internal component: `<button>` with `aria-label`, `ArrowUp`/`ArrowDown`/`ArrowUpDown` indicators.
- Row actions: "View" always; "Edit" and "Delete" only when `canMutate`.

Props: `{ patients, isLoading, isError, onRetry, sortBy, sortDir, onSort, canMutate, onView, onEdit, onDelete }`.

**File created:** `src/components/patients/patients-table.tsx`

### 2.6 Patients page (list + pagination)

Replace `src/app/patients/page.tsx` with the full implementation:
- `useState<PatientsParams>` initialized to `{ page:1, limit:10, search:'', sortBy:'lastName', sortDir:'asc' }`.
- `usePatients(params)` — reads `data`, `isLoading`, `isError`, `refetch`, `isFetching`.
- `pageCount = Math.ceil(total / limit)`; `useEffect` resets page if it exceeds `pageCount`.
- `handleSort`: toggles direction if same column, resets to page 1.
- `handleSearchChange` (memoized): resets to page 1.
- Renders toolbar, table, pagination (Previous/Next + "Page N of M" + total count).
- Mutation state and dialogs are stubs (`onCreate/onView/onEdit/onDelete` are no-ops) until Phase 3.

**File modified:** `src/app/patients/page.tsx`

**Integration check (manual):**
- List loads with loading skeleton then data.
- Search filters (debounced); clear restores.
- Sort by Last name / DOB toggles asc/desc with icon indicator.
- Pagination navigates; total count correct.
- As `user`: no New/Edit/Delete buttons. As `admin`: present.
- Stop backend → error state + Retry.
- Empty search → empty state.

---

## Phase 3 — Create / Edit / Delete (Optimistic)

### 3.1 Optimistic cache reducers (TDD)

**Write the test first** (`src/lib/patients/optimistic.test.ts`) covering:
- `upsertInPage`: prepend new patient and bump total.
- `upsertInPage`: replace existing patient without bumping total.
- `removeFromPage`: delete by id and decrement total.

**Run:** `npm test` → FAIL.

Implement `src/lib/patients/optimistic.ts`:

```ts
upsertInPage(page, patient):  // prepend if id is new (total+1); map-replace if id exists
removeFromPage(page, id):     // filter + decrement total; no-op if absent
```

**Run:** `npm test` → all pass (total: 3 api-client + 4 schema + 3 optimistic = 10).

**Files created:** `src/lib/patients/optimistic.ts`, `src/lib/patients/optimistic.test.ts`

### 3.2 Mutation hooks

Add to `src/lib/patients/hooks.ts`:

**`useCreatePatient()`:**
- `onMutate`: cancel patient queries; snapshot cache; prepend optimistic row with `temp-<uuid>` id; return snapshots.
- `onError`: restore all snapshots; `toast.error(...)`.
- `onSuccess`: `toast.success('Patient created.')`.
- `onSettled`: `invalidateQueries(['patients'])` (server record replaces temp id).

**`useUpdatePatient()`:**
- `onMutate`: cancel; snapshot; `upsertInPage` with merged existing + new values.
- `onError`/`onSuccess`/`onSettled`: same pattern.

**`useDeletePatient()`:**
- `onMutate`: cancel; snapshot; `removeFromPage`.
- `onError`/`onSuccess`/`onSettled`: same pattern.

**File modified:** `src/lib/patients/hooks.ts`

### 3.3 Patient form

Create `src/components/patients/patient-form.tsx`:
- `useForm<PatientFormValues>({ resolver: zodResolver(patientSchema), defaultValues })`.
- Renders 5 fields (firstName, lastName, email, phoneNumber, dob) via a `FIELDS` array map.
- Inline error messages below each field.
- Cancel and submit buttons; submit disabled while `submitting`.

Props: `{ defaultValues?, submitting, submitLabel, onSubmit, onCancel }`.

**File created:** `src/components/patients/patient-form.tsx`

### 3.4 Form dialog wrapper

Create `src/components/patients/patient-form-dialog.tsx`:
- Radix `Dialog` with `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`.
- Embeds `<PatientForm>`; cancel closes the dialog.

Props: `{ open, onOpenChange, title, description, submitLabel, submitting, defaultValues?, onSubmit }`.

**File created:** `src/components/patients/patient-form-dialog.tsx`

### 3.5 Details dialog

Create `src/components/patients/patient-details-dialog.tsx`:
- Radix `Dialog`; read-only `<dl>` of patient fields.
- DOB formatted via `toLocaleDateString()`.
- Accepts `patient: Patient | null`; renders nothing inside when `null`.

Props: `{ patient, open, onOpenChange }`.

**File created:** `src/components/patients/patient-details-dialog.tsx`

### 3.6 Delete confirmation dialog

Create `src/components/patients/delete-patient-dialog.tsx`:
- Radix `Dialog` with patient name in the description and "Permanently delete … This cannot be undone."
- Cancel and Delete (destructive variant) buttons; Delete disabled while `deleting`.

Props: `{ patient, open, onOpenChange, onConfirm, deleting }`.

**File created:** `src/components/patients/delete-patient-dialog.tsx`

### 3.7 Wire everything into the patients page

Update `src/app/patients/page.tsx` with full state and mutations:

```ts
const [createOpen, setCreateOpen] = useState(false)
const [selected, setSelected] = useState<Patient | null>(null)
const [editOpen, setEditOpen]   = useState(false)
const [viewOpen, setViewOpen]   = useState(false)
const [deleteOpen, setDeleteOpen] = useState(false)

const createMut = useCreatePatient()
const updateMut = useUpdatePatient()
const deleteMut = useDeletePatient()
```

- Toolbar `onCreate={() => setCreateOpen(true)}`.
- Table `onView/onEdit/onDelete` set `selected` then open the relevant dialog.
- Render `<PatientFormDialog>` for create.
- Render `{selected && <PatientFormDialog>}` for edit (pre-populated, `dob.slice(0,10)`).
- Render `<PatientDetailsDialog patient={selected} ...>`.
- Render `<DeletePatientDialog patient={selected} ...>`.

**File modified:** `src/app/patients/page.tsx`

**Integration check (manual):**
- Create: submit valid → row appears instantly, success toast, reconciles on settle.
- Create on simulated 503: row reverts, error toast.
- Edit: dialog pre-filled; save patches row instantly; error reverts.
- View: read-only details for both roles.
- Delete: confirm removes row instantly; error restores it.
- As `user`: no New/Edit/Delete affordances present.

**Run:** `npm test && npm run typecheck && npm run lint && npm run build` — all clean.

---

## Phase 4 — Theming, Polish, and README

### 4.1 Micro-interactions (already in globals.css)

Confirm `globals.css` already contains:

```css
@layer base {
  a, button { @apply transition-colors; }
  @media (prefers-reduced-motion: reduce) {
    * { animation: none !important; transition: none !important; }
  }
}
```

### 4.2 Accessibility pass

Walk through the running app and verify:
- Every form input has a visible `<Label>` associated by `htmlFor`.
- Search input has `aria-label="Search patients"`.
- Sort buttons are `<button type="button">` with `aria-label`.
- Table error row has `role="alert"`.
- Login error paragraph has `role="alert"`.
- Tab through login → list → dialogs confirms focus trap in dialogs; Escape closes them.

### 4.3 Responsive check

At 375 px viewport: no horizontal overflow; toolbar wraps; Email and DOB columns are hidden (Tailwind `hidden md:table-cell` / `hidden sm:table-cell`); dialogs are full-width.

### 4.4 Final verification

```bash
cd frontend && npm test && npm run typecheck && npm run lint && npm run build
```

All must pass before writing the README.

### 4.5 Root README

Replace `README.md` at the repo root with full setup instructions covering:
- Prerequisites (Node 20+, npm, Docker).
- Backend setup: `cp .env.example .env`, start Postgres, `npm install`, migrate, seed, `npm run start:dev`.
- Frontend setup: `cp .env.example .env.local`, `npm install`, `npm run dev`.
- Test credentials and roles.
- How to run tests (backend unit + e2e; frontend pure-logic units).
- Architecture summary and pointer to `docs/architecture/design.md`.
- "What I cut and why" section.

**File modified:** `README.md`

---

## File Inventory (final state)

```
frontend/
├── package.json
├── tsconfig.json
├── next.config.mjs
├── tailwind.config.ts
├── postcss.config.js
├── vitest.config.ts
├── components.json
├── .env.local
├── .env.example
└── src/
    ├── app/
    │   ├── layout.tsx
    │   ├── globals.css
    │   ├── page.tsx
    │   ├── error.tsx
    │   ├── not-found.tsx
    │   ├── login/page.tsx
    │   └── patients/
    │       ├── layout.tsx
    │       └── page.tsx
    ├── components/
    │   ├── providers.tsx
    │   ├── ui/          (shadcn: button, input, label, table, dialog,
    │   │                 dropdown-menu, sonner, skeleton, badge, select)
    │   ├── auth/require-auth.tsx
    │   ├── layout/app-header.tsx
    │   └── patients/
    │       ├── patients-table.tsx
    │       ├── patients-toolbar.tsx
    │       ├── patient-form.tsx
    │       ├── patient-form-dialog.tsx
    │       ├── patient-details-dialog.tsx
    │       └── delete-patient-dialog.tsx
    └── lib/
        ├── types.ts
        ├── utils.ts
        ├── api-client.ts
        ├── api-client.test.ts
        ├── format.ts
        ├── auth/auth-context.tsx
        ├── schemas/
        │   ├── patient.ts
        │   └── patient.test.ts
        └── patients/
            ├── api.ts
            ├── hooks.ts
            ├── optimistic.ts
            └── optimistic.test.ts
```
