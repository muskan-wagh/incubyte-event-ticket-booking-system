# Test report — actual executed results

All results below come from commands actually run in this repository on 2026-12-11 against the
live Supabase project. Raw output is committed alongside this summary. No pass is claimed without
executed evidence.

## Environment

- Node v22.23.5, npm 10.9.9
- Backend: Vitest 2.1.9 + Supertest, real Supabase PostgreSQL via PostgREST
- Frontend: Vitest 2.1.9 + React Testing Library + jsdom

## 1. Backend integration suite — PASS (34/34)

```bash
cd backend && npm run test:report
```
```
✓ src/tests/bookings.test.ts (15 tests)
✓ src/tests/events.test.ts (11 tests)
✓ src/tests/auth.test.ts (7 tests)
✓ src/tests/concurrency.test.ts (1 test)

Test Files  4 passed (4)
     Tests  34 passed (34)
  Duration  109.95s
JSON report written to backend/coverage/test-results.json
```
Raw verbose output: [`backend-test-output.txt`](backend-test-output.txt).
JSON report: [`backend-test-results.json`](backend-test-results.json)
(`numTotalTests: 34, numPassedTests: 34, numFailedTests: 0, success: true`).

Covered: registration/login, duplicate email, forced `user` role, JWT/malformed tokens, admin RBAC,
event create/update/archive, duplicate codes (exact + case-insensitive), search filters, invalid
ranges, invalid/insufficient tickets, past events, price snapshots, booking ownership, cancellation,
seat restoration, double cancellation, cancellation after start, and 10 concurrent bookings for 5 seats.

## 2. Backend typecheck — PASS

```bash
cd backend && npm run typecheck
```
```
> incubyte-events-backend@1.0.0 typecheck
> tsc --noEmit
```
Exit code 0, no diagnostics. Raw output: [`backend-typecheck.txt`](backend-typecheck.txt).

## 3. Frontend component tests — PASS (11/11)

```bash
cd frontend && npm test
```
```
✓ src/tests/components.test.tsx (11 tests)
 Test Files  1 passed (1)
      Tests  11 passed (11)
```
Raw output: [`frontend-test-output.txt`](frontend-test-output.txt).

Covered: sold-out/started event booking guards, ticket quantity clamping, per-event card
navigation to the correct details route, event details rendering and booking modal,
registration validation, booking cancellation visibility/removal, and the admin dashboard.

## 4. Frontend production build — PASS

```bash
cd frontend && npm run build
```
```
✓ 1605 modules transformed.
dist/index.html                   0.88 kB │ gzip:  0.46 kB
dist/assets/index-j7PRg1kF.css   23.37 kB │ gzip:  4.82 kB
dist/assets/index-Dcnq3Sa8.js   223.36 kB │ gzip: 67.23 kB
✓ built in 8.19s
```

## 5. Live API smoke test (real Supabase) — PASS

```
GET  /health                                     -> 200
POST /api/auth/register (invalid fields)         -> 400 VALIDATION_ERROR with field errors
GET  /api/events (no token)                      -> 401 UNAUTHORIZED
POST /api/auth/register (unique email)           -> 201, access_token present, role "user"
POST /api/auth/login (same credentials)          -> 200, access_token present
GET  /rest/v1/event_categories (anon key)        -> 200 (5 seeded categories)
GET  /rest/v1/events (anon key)                  -> 401 (RLS correctly denies anon)
```

## 6. Browser verification — PASS

`cd frontend && npm run screenshots` captured 5 real screenshots at desktop and mobile widths while
logged in as both demo users. `screenshots/console-errors.txt` contains
`No console errors or page errors captured.` (an initial favicon 404 was fixed by adding
`frontend/public/favicon.svg` and re-capturing).

A separate Playwright pass additionally clicked every event card, asserted that each opened the
matching event id and heading, checked back navigation (including on direct deep-link loads),
opened the booking modal, verified the bookings/admin pages and checked there is no horizontal
overflow at 375 px. Result: all checks OK, 0 console/page errors.

## 7. Real failures found and fixed (chronological)

1. `parseOrThrow` inferred zod *input* rather than *output* types → `z.output<S>`.
2. `searchSchema.pick()` invalid on a refined schema → extracted `paginationSchema`.
3. Vite 6 / Vitest 2 plugin type mismatch → aligned Vite to 5.4.x.
4. Frontend test queries ambiguous → `getByTestId` / placeholder queries.
5. Supabase setup failed with `42804` because the project already had `public.profiles` with a
   `bigint` id → renamed our table to `public.incubyte_profiles`.
6. First backend run: 7 failures — `book_tickets()` returned `booking_id` (not `id`/`booked_at`),
   so cancel URLs used `undefined` → service now reads the persisted booking row.
7. Second backend run: 5 failures — Supabase Auth rate-limited repeated signups in the test
   helper → helper now reuses a two-user pool with backoff; third run 33/33 green.
8. Post-review bug: cancelled bookings stayed in My bookings because `GET /api/bookings/me`
   returned every row → the endpoint now returns active bookings by default
   (`?include_cancelled=true` for history) and the UI removes a cancelled row immediately.
   Event cards also had no click handler and there was no details route → added
   `GET /api/events/:id`, the `/events/:id` page and clickable cards; re-verified 34/34 backend
   and 11/11 frontend tests.
