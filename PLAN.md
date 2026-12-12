# PLAN.md — Incubyte Event Ticket Booking System (Phase 0: Planning Only)

> **Scope guard:** This document is a *plan*. As requested, no application code, API implementation,
> frontend, migrations applied to a live database, generated test report, or fabricated results exist
> yet. Implementation starts **only after this plan is approved**.
>
> **Post-approval amendments (2026-12-11):** (1) the live Supabase project uses **ES256 JWKS**, so
> JWT verification uses `jose` + JWKS instead of an HS256 secret; (2) only the anon key was supplied,
> so the backend calls PostgREST with the caller's JWT and admin writes use `SECURITY DEFINER`
> RPCs; (3) the project already contains an unrelated `public.profiles` table with a `bigint` id,
> so our profile table is named **`public.incubyte_profiles`** everywhere (schema, seed, backend).
> **Post-implementation amendment (2026-12-12):** the application is implemented and deployed-ready;
> production settings and smoke tests are documented in [`DEPLOYMENT.md`](DEPLOYMENT.md). The scope
> guard below is historical and no longer reflects the repository state.
>
> The original plan below is preserved; these amendments are the only deviations.
>
> Source of truth: `/home/maahi/Downloads/Event Ticket Booking System Incubyte Assessment.pdf`
> (4 pages, read in full via `pdftotext -layout` on 2026-12-11). Local paths are for reference only and
> will not be committed. Repository inspected: fresh public repo
> `https://github.com/muskan-wagh/incubyte-event-ticket-booking-system.git`, single `Initial commit`
> dated `2026-12-11 17:51:19 +0530`, containing only a one-line `README.md`. This satisfies the PDF's
> "fresh submission / first commit after assessment" rule; no previous kata code is reused.

---

## 1. Project overview and objectives

Build a full-stack **Event Ticket Booking System** as a TDD kata. An authenticated user can browse and
search upcoming events, book tickets with inventory-safe arithmetic, and cancel eligible bookings.
An admin can manage events and seats. Every mandatory rule in the PDF is implemented, tested against a
**real PostgreSQL database** (never in-memory), and documented with honest evidence.

Objectives:

1. Satisfy **every** mandatory PDF requirement (no skipped/simplified/replaced features).
2. Demonstrate a visible **Red → Green → Refactor** sequence in Git history for backend logic.
3. Keep architecture clean, modular, typed, and maintainable (SOLID, thin controllers, tested services/RPCs).
4. Be transparent about AI usage (`README.md#my-ai-usage`, full `prompts/` history; no fabricated
   co-author trailer on new commits — see §17).
5. Provide reproducible local setup, real test output, screenshots, and a requirement-to-evidence map.

---

## 2. Complete assessment requirement checklist (requirement → implementation → evidence)

"Plan artifact" = defined here in Phase 0; "Implementation artifact" = file(s) to be created in Phase 1+.
"Verification" = how completion will be proven with **actual executed** evidence, never claims.

| # | Mandatory requirement (PDF / user brief) | Plan artifact | Implementation artifact (future) | Verification evidence |
|---|---|---|---|---|
| R01 | Backend Node.js/TypeScript (Express chosen) | §3, §4 | `backend/src/**` | `npm run build` + test suite output |
| R02 | Persistent DB; in-memory not sufficient | §6, §7 | Supabase PostgreSQL + `supabase/schema.sql` | Tables queried in test DB; data persists across restarts |
| R03 | User registration | §8, §9 | `POST /api/auth/register` | `auth.test.ts` RED→GREEN commits |
| R04 | User login | §8, §9 | `POST /api/auth/login` | `auth.test.ts` RED→GREEN commits |
| R05 | Token-based auth (JWT) | §8, §12, §23 | JWT verify middleware (`jose`) | 401 on missing/invalid token tests |
| R06 | `POST /api/events` (admin only) | §9, §10 | events router + admin guard | 201 admin / 403 user tests |
| R07 | `GET /api/events` upcoming only | §9, §10 | events router | listing test (past/archived excluded) |
| R08 | `GET /api/events/search` name/venue/category/date/price | §9, §10 | search query builder | filter + combined-filter tests |
| R09 | `PUT /api/events/:id` (admin only) | §9, §10 | events router | update + 403 + 404 + 409 tests |
| R10 | `DELETE /api/events/:id` (admin only) | §9, §10 | soft-delete (`archived_at`) | delete + 403 + exclusion test |
| R11 | `POST /api/events/:id/book` `{tickets}` | §9, §11 | `book_tickets()` RPC | booking tests |
| R12 | `POST /api/events/:id/add-seats` `{seats}` admin | §9, §10 | `add_seats()` RPC | admin/user tests |
| R13 | `GET /api/bookings/me` | §9, §11 | bookings router | ownership listing test |
| R14 | `POST /api/bookings/:id/cancel` owner only | §9, §11 | `cancel_booking()` RPC | ownership/restore/double tests |
| R15 | Event has unique id + unique code + name + venue + category + date/time + price + seats | §6, §7 | `events` table | schema constraints + integration tests |
| R16 | Unique event code on create **and** update | §7, §10 | unique generated column + 409 mapping | duplicate-code tests (create + update, case-insensitive) |
| R17 | Tickets whole ≥ 1, ≤ seats; invalid → clear error, no inventory change | §7, §11, §12 | RPC validation + checks | invalid-quantity + insufficient-seat tests |
| R18 | No booking of past/started events | §11 | RPC `starts_at <= now()` check | past-event test |
| R19 | Booking record: user, event, tickets, total price (price snapshot), booked_at, status | §6, §7 | `bookings` table | row assertions + total-price test |
| R20 | Cancellation: owner only, before start, status `cancelled`, restore seats, no double cancel | §7, §11 | `cancel_booking()` RPC | four cancellation tests |
| R21 | Concurrency-safe: no overselling | §7, §12 | `SELECT … FOR UPDATE` in SECURITY DEFINER RPC | 10 parallel requests / 5 seats test |
| R22 | Input validation + clear HTTP errors | §9, §23 | `zod` schemas + error mapper | 400/401/403/404/409 assertions |
| R23 | Frontend React + HTML5 + CSS3 + Tailwind SPA | §3, §13 | `frontend/src/**` | build + manual + screenshots |
| R24 | Registration + login pages | §13 | auth pages | form validation tests + screenshot |
| R25 | Upcoming events dashboard | §13 | `/events` page | screenshot + integration |
| R26 | Search & filter UI | §13 | `SearchFilters` component | screenshot + API integration |
| R27 | Event cards with all details; quantity selection | §13 | `EventCard`, `QuantitySelector` | component tests |
| R28 | Book button disabled when sold out / started | §13 | derived flags from API | component tests + screenshot |
| R29 | My Bookings page + Cancel button | §13 | `/bookings` page | component tests + screenshot |
| R30 | Admin dashboard: add/update/delete/add seats | §14 | `/admin` page | component tests + screenshot |
| R31 | Loading, empty, validation, error, success states | §13, §14 | shared UI components | component tests + screenshot |
| R32 | Frontend calls **real** backend (no mock data substitute) | §4, §13 | typed API client | network-level verification |
| R33 | TDD Red-Green-Refactor visible in history | §16, §17 | RED/GREEN/REFACTOR commits | `git log` trailers/tests |
| R34 | Meaningful high-coverage backend tests | §15 | Vitest + Supertest suites | executed JSON + text report |
| R35 | Clean code, SOLID, comments, naming | §4, §23 | layered structure | review + lint/typecheck |
| R36 | Frequent descriptive commits | §17 | conventional commits | `git log` |
| R37 | AI usage disclosed honestly (no fabricated co-author) | §17, §18 | README + `prompts/` | content check + `git log --format='%B'` |
| R38 | README with all mandatory sections incl. **My AI Usage** | §20 | `README.md` | content check |
| R39 | Test report with **actual** results | §21 | `docs/test-report.md` + JSON | command output pasted verbatim |
| R40 | Screenshots | §21 | `screenshots/*.png` | files present + README embeds |
| R41 | `prompts/` complete AI chat history, original format, no fabrication | §19 | `prompts/**` | raw export + tool identified |
| R42 | Fresh repo, no reused prior-assessment code | §1 | this repo | initial commit date + remote check (done) |
| R43 | Security: no exposed secrets | §23 | `.env.example` only | secret scan before final push |
| R44 | Final end-to-end verification | §24 | checklist with evidence | executed commands/logs |
| O01 | Optional deployed app (brownie points) | §22 | after approval + all tests green | live URL |

**Coverage conclusion (Phase 0):** all mandatory PDF requirements R01–R44 are mapped to a concrete
artifact and verification method in this plan. Optional O01 is explicitly deferred. No requirement is
intentionally skipped, simplified, or replaced. Items marked "future" remain unimplemented until approval.

---

## 3. Technology stack and justification

| Layer | Choice | Justification |
|---|---|---|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS 3 + HTML5/CSS3 | Required by brief; SPA with fast HMR; Tailwind for responsive, modern UI; TS catches API-contract errors. |
| Backend | Node.js 20 LTS + TypeScript + Express 4 | Required/allowed by PDF; thin routers, service layer, typed DTOs; excellent Supertest integration testing. |
| Database | **Supabase PostgreSQL** (hosted), PG 15+ | Required by user brief; real persistent DB; `FOR UPDATE`, generated columns, RLS, SECURITY DEFINER RPCs. |
| Auth | Supabase Auth (email/password) issuing JWT | Required by brief; `/api/auth/*` wrap Supabase Admin + token endpoints; backend verifies JWT via JWKS. |
| Authorization | RBAC `user`/`admin`, role stored in `public.profiles` | Prevents self-assigned admin; DB is source of truth, not client-supplied claims. |
| DB access | `pg` (node-postgres) with parameterized queries + RPC calls | Full transaction control for atomic booking/cancellation; service_role bypasses RLS *only* in backend. |
| Validation | `zod` | Shared, declarative schemas → 400 with clear field errors. |
| JWT verify | `jose` (JWKS / RS256, HS256 fallback) | Standards-compliant signature, `iss`/`aud`/`exp` verification, no secret in frontend. |
| Testing | Vitest + Supertest (+ React Testing Library for UI) | Native TS, fast, watch mode, JSON reporter for real test report. |
| HTTP hardening | `helmet`, `cors` allowlist, express-rate-limit | Security baseline; see §23. |
| API docs | Postman collection `docs/incubyte.postman_collection.json` | Required by user brief; enables manual endpoint testing. |
| Env config | `dotenv` + `.env.example` | No secrets in git; clear local setup. |

**Conflict note:** the first brief says plain PostgreSQL + JWT, the later phase instruction says
Supabase PostgreSQL + Supabase Auth with JWT. The later, more specific instruction governs; Supabase
PostgreSQL *is* PostgreSQL and Supabase Auth issues standard JWTs, so the PDF's JWT requirement is met.

---

## 4. System architecture and component interactions

```
Browser (React SPA, Vite :5173)
   │  fetch JSON + Bearer JWT  (typed apiClient, AuthContext)
   ▼
Express API (:4000)  ── helmet / cors / rate-limit / zod validation
   │  1) auth middleware: verify JWT (jose + JWKS) → sub (uuid)
   │  2) role middleware: SELECT role FROM public.profiles WHERE id = sub  (DB source of truth)
   │  3) router → service layer → pg client
   ▼
Supabase PostgreSQL
   ├─ auth.users                 (Supabase Auth; passwords managed by Supabase)
   ├─ public.profiles            (role, auto-created by trigger)
   ├─ public.events              (inventory + uniqueness constraints)
   ├─ public.bookings            (price snapshot, status)
   ├─ RPCs: book_tickets / cancel_booking / add_seats / is_admin
   └─ RLS + triggers             (defense in depth for direct PostgREST access)
```

Interactions:

- **Register/login:** SPA → Express → Supabase Admin/token endpoints → JWT returned to SPA.
- **Reads:** SPA → Express (JWT) → parameterized `SELECT` with `service_role` DB client; RLS enforced
  in the API layer (roles) and by RLS policies for any direct PostgREST access.
- **Writes:** all inventory-changing operations call a single `SECURITY DEFINER` RPC inside one
  transaction; the RPC re-checks authorization and locks the event row.
- **Errors:** DB exceptions (`EVENT_NOT_FOUND`, `INSUFFICIENT_SEATS`, …) → service maps to
  404/409/403 with a stable `{ error: { code, message } }` body.
- **State:** React Query-free approach — lightweight typed hooks + `AuthContext` + toast store keeps
  dependency surface small while still providing loading/error/empty states.

Design principles: controllers contain no business rules; services own orchestration; PostgreSQL
constraints/RPCs own invariants; DTO types shared conceptually between API and client where practical;
every layer independently testable.

---

## 5. Proposed repository folder structure

```
incubyte-event-ticket-booking-system/
├── PLAN.md                       # this document (Phase 0)
├── README.md                     # mandatory docs incl. My AI Usage (Phase 3)
├── .gitignore                    # node_modules, dist, .env, screenshots temp, etc.
├── .env.example                  # all env var names, no secrets
├── backend/
│   ├── package.json  tsconfig.json  vitest.config.ts
│   ├── src/
│   │   ├── app.ts                # Express app factory (for Supertest)
│   │   ├── server.ts             # listen()
│   │   ├── config/env.ts         # zod-validated env
│   │   ├── db/client.ts          # pg Pool + transaction helper
│   │   ├── middleware/{auth,requireAdmin,validate,errorHandler}.ts
│   │   ├── modules/
│   │   │   ├── auth/{auth.routes.ts,auth.service.ts,auth.schema.ts}
│   │   │   ├── events/{events.routes.ts,events.service.ts,events.schema.ts}
│   │   │   └── bookings/{bookings.routes.ts,bookings.service.ts,bookings.schema.ts}
│   │   ├── types/                # shared DTOs / error codes
│   │   └── tests/{auth,events,bookings,concurrency}.test.ts
│   └── coverage/                # generated, gitignored
├── frontend/
│   ├── package.json  tsconfig.json  vite.config.ts  tailwind.config.js  postcss.config.js
│   └── src/
│       ├── main.tsx  App.tsx  index.css
│       ├── api/client.ts  api/types.ts
│       ├── context/AuthContext.tsx  context/ToastContext.tsx
│       ├── components/{Navbar,EventCard,SearchFilters,QuantitySelector,BookingModal,
│       │               ConfirmDialog,Spinner,EmptyState,Toast,ProtectedRoute,AdminRoute}.tsx
│       ├── pages/{Register,Login,Events,MyBookings,Admin}.tsx
│       └── tests/*.test.tsx
├── supabase/
│   ├── schema.sql                # Phase 0 deliverable
│   ├── seed.sql                  # Phase 0 deliverable
│   └── README.md                 # Phase 0 deliverable
├── database/
│   └── README.md                 # points to supabase/ + test DB reset procedure (Phase 1)
├── tests/                        # cross-cutting E2E scripts / Postman runner (Phase 3)
├── prompts/                      # complete AI chat history (Phase 3)
├── screenshots/                  # real UI screenshots (Phase 3)
├── docs/
│   ├── incubyte.postman_collection.json
│   └── test-report.md            # actual executed output (Phase 3)
```

Empty directories are intentionally **not** scaffolded in Phase 0 (no placeholder components/code).

---

## 6. Database architecture and relationships

```
auth.users (Supabase Auth)
     │ 1:1  trigger handle_new_user()
     ▼
public.profiles  id PK/FK→auth.users, email UQ, role CHECK(user|admin), timestamps
     │ 1:N created_by          │ 1:N user_id
     ▼                         ▼
public.events  id PK, event_code UQ (normalized UQ), name, venue,
     │          category FK→event_categories, starts_at, ticket_price,
     │          total_seats, available_seats, archived_at, timestamps
     │ 1:N event_id
     ▼
public.bookings id PK, user_id FK→profiles, event_id FK→events,
                tickets ≥1, unit_price (snapshot), total_price = unit_price*tickets,
                booked_at, status CHECK(confirmed|cancelled), cancelled_at

public.event_categories name PK (concert | conference | sports | theatre | other)
```

Key invariants (enforced in the DB, not only in app code):

- `available_seats BETWEEN 0 AND total_seats` at all times.
- `total_price = unit_price * tickets` (check constraint) and `unit_price` copied from `events.ticket_price`
  **inside** `book_tickets()` at booking time (price snapshot survives later price changes).
- `cancelled_at IS NOT NULL ⟺ status = 'cancelled'`.
- `upper(btrim(event_code))` unique → duplicate codes rejected on insert **and** update, case-insensitively.
- Role changes blocked except by privileged SQL/service_role (`prevent_role_self_assignment()` trigger +
  column-level grants); registration hard-codes `role = 'user'`.
- Soft delete via `events.archived_at` keeps booking history/audit intact and excludes the event from all
  listings and bookings.

---

## 7. Complete Supabase SQL schema (tables, constraints, indexes, triggers, functions, RLS)

Implemented in `supabase/schema.sql` (see that file for executable DDL). Summary:

**Extensions:** `pgcrypto` (demo seed password hashing), `pg_trgm` (fuzzy `ILIKE` search indexes).

**Tables / columns / constraints:** as §6, including PKs, FKs (`ON DELETE RESTRICT/SET NULL/CASCADE`),
`CHECK`s, `UNIQUE` on `event_code_normalized` (generated column), numeric(12,2) prices, and
`timestamptz` everywhere for unambiguous time comparisons.

**Indexes:** `events(starts_at) WHERE archived_at IS NULL`, `(category)`, `(venue)`, `(ticket_price)`,
GIN trigram on `name`/`venue`; `bookings(user_id, booked_at DESC)`, `(event_id)`.

**Triggers/functions:**

| Object | Purpose |
|---|---|
| `set_updated_at()` | BEFORE UPDATE on `profiles`, `events` |
| `handle_new_user()` | AFTER INSERT on `auth.users` → profile with hard-coded `'user'` role |
| `prevent_role_self_assignment()` | BEFORE UPDATE on `profiles` → blocks client role escalation |
| `is_admin(p_user_id)` | `SECURITY DEFINER` boolean, reads `profiles.role` (DB source of truth) |
| `book_tickets(p_event_id,p_user_id,p_tickets)` | Atomic: validate → `SELECT … FOR UPDATE` event → started/seat checks → insert booking with price snapshot → decrement seats; returns `jsonb` |
| `cancel_booking(p_booking_id,p_user_id)` | Atomic: lock booking → ownership → status → started check → mark cancelled → restore seats (capped at total) |
| `add_seats(p_event_id,p_admin_id,p_seats)` | Admin check → lock event → increment `total_seats` + `available_seats` |
| `event_listings` view (`security_invoker = true`) | Convenient projectable event DTO incl. `is_sold_out`, `has_started` |

**RLS (enabled on all four tables):** categories/anon+authenticated SELECT; profiles SELECT self-or-admin,
UPDATE self (column grants exclude `role`), no client INSERT/DELETE; events SELECT active-or-admin;
bookings SELECT owner-or-admin; **no** client write policies for events/bookings (writes only through
RPCs or the backend's service-role client). `SECURITY DEFINER` functions use
`SET search_path = public, pg_temp`, and EXECUTE is revoked from PUBLIC/anon and granted to
`authenticated`/`service_role`.

**Error mapping from RPC exceptions:**

| DB message (SQLSTATE) | HTTP | API code |
|---|---|---|
| `INVALID_TICKET_COUNT` / `INVALID_SEAT_COUNT` (22023) | 400 | `VALIDATION_ERROR` |
| `EVENT_NOT_FOUND` / `BOOKING_NOT_FOUND` (P0002) | 404 | `NOT_FOUND` |
| `NOT_BOOKING_OWNER` / `ADMIN_REQUIRED` / `ROLE_CHANGE_FORBIDDEN` (42501) | 403 | `FORBIDDEN` |
| `INSUFFICIENT_SEATS`, `EVENT_ALREADY_STARTED`, `ALREADY_CANCELLED` (P0001) | 409 | `CONFLICT` |
| unique violation (23505 on `event_code_normalized`, `profiles.email`) | 409 | `DUPLICATE_EVENT_CODE` / `EMAIL_TAKEN` |

---

## 8. Authentication and authorization flow

1. **Register** `POST /api/auth/register` `{ email, password, full_name? }` → `zod` validation →
   Supabase Admin API `POST /auth/v1/admin/users` with `email_confirm: true`,
   `app_metadata: { role: 'user' }`; **any client-supplied `role` is ignored**. Trigger creates profile
   with `role='user'`. Response: `201 { user: {id,email,role:'user'}, access_token, refresh_token }`
   (tokens obtained via the token endpoint after creation). Duplicate email → `409 EMAIL_TAKEN`.
2. **Login** `POST /api/auth/login` `{ email, password }` → Supabase
   `POST /auth/v1/token?grant_type=password` with anon key → `200` tokens + user summary;
   bad credentials → `401 INVALID_CREDENTIALS`.
3. **Protected routes** require `Authorization: Bearer <access_token>`. `jose` verifies signature
   (JWKS from `${SUPABASE_URL}/auth/v1/.well-known/jwks.json`, RS256; HS256 via
   `SUPABASE_JWT_SECRET` fallback), `iss` = `${SUPABASE_URL}/auth/v1`, `aud = 'authenticated'`, `exp`.
   `sub` (uuid) is the authenticated user id.
4. **Role check** queries `public.profiles.role` for that `sub` (never trusts client metadata);
   admin-only routes use `requireAdmin`. Missing/invalid/expired token → 401; valid token but
   non-admin on admin route → 403.
5. Frontend stores tokens in `localStorage` with an `AuthContext`; attaches Bearer header; clears
   session on 401; refresh-token handling planned for Phase 1 (optional UX improvement).
6. Admin bootstrap: **only** via SQL (`UPDATE public.profiles SET role='admin' WHERE email=…`) or
   Supabase dashboard using a service-role key — never through a public endpoint. Seed provides a demo
   admin for local development.

---

## 9. Complete REST API specification (examples)

Base URL local: `http://localhost:4000`. All `/api/**` except auth require `Authorization: Bearer …`.
Errors use `{"error":{"code":"...","message":"...","details":{...}}}`.
`GET /api/events/search` is registered **before** `GET /api/events/:id` to avoid route collisions.

### 9.1 POST /api/auth/register — public
Request:
```json
{ "email": "user@example.com", "password": "StrongPass1", "full_name": "Asha User" }
```
`201`:
```json
{ "user": { "id": "uuid", "email": "user@example.com", "role": "user" },
  "access_token": "jwt", "refresh_token": "jwt", "expires_in": 3600 }
```
Errors: `400 VALIDATION_ERROR` (bad email / password < 8 / missing fields), `409 EMAIL_TAKEN`, `502 AUTH_UPSTREAM_ERROR`.

### 9.2 POST /api/auth/login — public
Request: `{ "email": "user@example.com", "password": "StrongPass1" }`
`200`: same shape as register. Errors: `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `502 AUTH_UPSTREAM_ERROR`.

### 9.3 POST /api/events — Bearer + admin
Request:
```json
{ "event_code": "INC-SUMMIT-2026", "name": "Incubyte Tech Summit", "venue": "Mumbai Convention Centre",
  "category": "conference", "starts_at": "2027-01-15T10:00:00Z",
  "ticket_price": 1499.00, "total_seats": 200 }
```
`201`: full event object with `id`, `available_seats: 200`, `is_sold_out: false`, `has_started: false`.
Errors: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `409 DUPLICATE_EVENT_CODE`.

### 9.4 GET /api/events — Bearer
Query: `?page=1&limit=12`. `200`:
```json
{ "data": [ { "id":"uuid","event_code":"INC-SUMMIT-2026","name":"…","venue":"…",
  "category":"conference","starts_at":"2027-01-15T10:00:00Z","ticket_price":1499.00,
  "total_seats":200,"available_seats":198,"is_sold_out":false,"has_started":false } ],
  "meta": { "page":1, "limit":12, "total":1 } }
```
Only `starts_at > now()` and `archived_at IS NULL`, ordered by `starts_at ASC`.

### 9.5 GET /api/events/search — Bearer
Query (all optional, combined with AND): `?name=summit&venue=mumbai&category=conference&
from=2027-01-01T00:00:00Z&to=2027-02-01T00:00:00Z&minPrice=100&maxPrice=2000&page=1&limit=12`.
`200`: same shape as 9.4 (active/upcoming only). Errors: `400 VALIDATION_ERROR` when `from > to`,
`minPrice > maxPrice`, or a non-numeric/non-date value.

### 9.6 PUT /api/events/:id — Bearer + admin
Request (partial): `{ "venue": "New Venue", "ticket_price": 1799.00 }`
`200`: updated event. Errors: `400 VALIDATION_ERROR`, `401`, `403`, `404 NOT_FOUND`,
`409 DUPLICATE_EVENT_CODE`, `409 INVALID_SEAT_REDUCTION` (cannot set `total_seats` below seats already sold;
`available_seats` is always derived as `total_seats − sold`).

### 9.7 DELETE /api/events/:id — Bearer + admin
`200`: `{ "message": "Event archived", "id": "uuid" }`. Soft delete sets `archived_at`; event disappears
from 9.4/9.5. Errors: `401`, `403`, `404`.

### 9.8 POST /api/events/:id/book — Bearer
Request: `{ "tickets": 2 }`
`201`:
```json
{ "booking": { "id":"uuid","event_id":"uuid","user_id":"uuid","tickets":2,
  "unit_price":1499.00,"total_price":2998.00,"status":"confirmed","booked_at":"…Z" },
  "available_seats": 198 }
```
Errors: `400 VALIDATION_ERROR` (not integer / < 1 / missing), `401`, `404 EVENT_NOT_FOUND`,
`409 INSUFFICIENT_SEATS`, `409 EVENT_ALREADY_STARTED`. Invalid requests never change seats.

### 9.9 POST /api/events/:id/add-seats — Bearer + admin
Request: `{ "seats": 50 }` → `200` event with increased `total_seats`/`available_seats`.
Errors: `400 VALIDATION_ERROR`, `401`, `403`, `404`.

### 9.10 GET /api/bookings/me — Bearer
`200`:
```json
{ "data": [ { "id":"uuid","event_id":"uuid","event":{ "name":"…","starts_at":"…" },
  "tickets":2,"unit_price":1499.00,"total_price":2998.00,"status":"confirmed",
  "booked_at":"…","can_cancel":true } ] }
```
Only the caller's bookings (`user_id = sub`), newest first.

### 9.11 POST /api/bookings/:id/cancel — Bearer (owner)
`200`: `{ "booking": { "id":"uuid","status":"cancelled","cancelled_at":"…" }, "restored_tickets": 2 }`.
Errors: `401`, `403 NOT_BOOKING_OWNER`, `404 BOOKING_NOT_FOUND`, `409 ALREADY_CANCELLED`,
`409 EVENT_ALREADY_STARTED`.

---

## 10. Event management business logic

- `event_code` normalized via generated `upper(btrim(event_code))` column with `UNIQUE`; both create and
  update reject duplicates with `409 DUPLICATE_EVENT_CODE`. Format regex
  `^[A-Za-z0-9][A-Za-z0-9_-]{2,31}$`.
- Create sets `available_seats = total_seats`; `total_seats ≥ 0`; price `≥ 0`; category must exist in
  `event_categories`; `starts_at` must parse as an ISO timestamp (past dates allowed at creation so the
  past-event booking rule can be tested; they simply never appear in "upcoming" listings).
- Update allows partial fields. If `total_seats` is lowered, it must remain `≥ (total_seats − available_seats)`
  (tickets already sold); `available_seats` is recomputed, never trusted from the client.
- Delete is a soft delete (`archived_at = now()`), preserving booking history; admin-only.
- Add seats validates whole `seats ≥ 1`, increments both `total_seats` and `available_seats` under a row lock.

---

## 11. Ticket booking and cancellation business logic

**Booking** (`book_tickets` RPC, one transaction):
1. `tickets` is an integer (reject `0`, negatives, fractions, strings) and `≥ 1`.
2. Lock the event row: `SELECT * FROM events WHERE id = p_event_id AND archived_at IS NULL FOR UPDATE`.
3. Not found → 404. `starts_at <= now()` → 409 `EVENT_ALREADY_STARTED` (no inventory change).
4. `available_seats < tickets` → 409 `INSUFFICIENT_SEATS` (no inventory change).
5. Insert booking with `user_id` from verified JWT (never from body), `unit_price = event.ticket_price`
   **at this moment**, `total_price = unit_price * tickets`, `status='confirmed'`, `booked_at=now()`.
6. `UPDATE events SET available_seats = available_seats − tickets WHERE … AND available_seats >= tickets`;
   defensive `NOT FOUND` → rollback + 409. Commit only on success.

**Cancellation** (`cancel_booking` RPC, one transaction):
1. Lock booking row `FOR UPDATE`; not found → 404.
2. `booking.user_id <> caller sub` → 403 (no state change).
3. `status = 'cancelled'` → 409 `ALREADY_CANCELLED` (no second seat restoration).
4. Lock event row; `starts_at <= now()` → 409 `EVENT_ALREADY_STARTED`.
5. `UPDATE bookings SET status='cancelled', cancelled_at=now()`;
   `UPDATE events SET available_seats = LEAST(total_seats, available_seats + tickets)`.
6. Return restored count; commit.

Price is snapshotted at booking; later admin price edits never rewrite existing bookings.

---

## 12. Concurrency and transaction handling

- All inventory mutations execute inside **one** `SECURITY DEFINER` PostgreSQL function invoked inside a
  single `pg` client transaction (`BEGIN` → `SELECT public.book_tickets($1,$2,$3)` → `COMMIT`, `ROLLBACK`
  on any error). Row locks serialize concurrent bookings on the same event: the second transaction sees
  the first's committed `available_seats` and fails with 409 instead of overselling.
- Backend obtains a dedicated client per transaction from the pool; with Supabase **Supavisor transaction
  mode** the connection URL must include `?prepare=false` (documented in `.env.example` and
  `supabase/README.md`) so prepared statements don't break pooled transactions.
- Defense in depth: conditional `UPDATE … WHERE available_seats >= tickets` and
  `CHECK (available_seats BETWEEN 0 AND total_seats)` guarantee no negative inventory even if a function
  is changed later. `SERIALIZABLE` is unnecessary because row locks are sufficient.
- **Concurrency test (RED first):** seed 5 seats; fire 10 parallel `POST /book` with `tickets:1`; assert
  exactly 5× `201`, 5× `409`, final `available_seats = 0`, and booking count = 5.

---

## 13. Frontend pages, components and user flows

| Route | Page | Flow / states |
|---|---|---|
| `/register` | Register | email/password/full_name, inline zod-style validation, 409 email-taken message, success toast → `/login` |
| `/login` | Login | credentials, error toast on 401, stores JWT → `/events` |
| `/events` | Dashboard | event cards with code, name, venue, category, date/time, price, seats; `SearchFilters`; loading skeleton; empty state; error banner; `QuantitySelector` (1…available); `BookingModal` confirm; Book **disabled** when `is_sold_out || has_started`; success toast + refreshed seats |
| `/bookings` | My Bookings | table/cards of caller's bookings with price snapshot, status badge; Cancel button only when `can_cancel`; confirm dialog; loading/empty/error states |
| `/admin` | Admin dashboard | protected by `AdminRoute`; event table; `AddEventForm`; `EditEventForm`; `DeleteConfirmDialog`; `AddSeatsForm`; inline validation and toasts |

Shared components: `Navbar` (role-aware links, logout), `ProtectedRoute`, `AdminRoute`, `EventCard`,
`SearchFilters`, `QuantitySelector`, `BookingModal`, `ConfirmDialog`, `Spinner`, `EmptyState`, `Toast`,
`FormField`. Responsive Tailwind breakpoints (`sm`/`md`/`lg`), keyboard-accessible controls, visible
focus rings, semantic HTML5, accessible labels. All data comes from the real Express API via `apiClient`;
no mock data path will be shipped.

---

## 14. Admin dashboard functionality

- Role guard: `/admin` and every admin mutation additionally protected server-side (403 for non-admins).
- Add event: form for all mandatory fields; duplicate-code error surfaced from 409; defaults
  `available_seats = total_seats`.
- Update event: pre-filled form; partial submit; seat-reduction conflict displayed; duplicate-code conflict displayed.
- Delete event: confirmation dialog; soft delete; row removed from dashboard/listings with success toast.
- Add seats: positive-integer input; updates both totals; refreshed inline.
- Admin sees all events including past/archived (read-only for archived) so management is possible.

---

## 15. Backend and frontend testing strategy

**Backend** (`backend/src/tests/*.test.ts`, Vitest + Supertest against a **real** test Postgres DB):

| Area | Cases |
|---|---|
| Auth | register 201/role forced to user; invalid email/password 400; duplicate email 409; ignores `role:'admin'`; login 200/401; missing/malformed/expired JWT 401; non-admin on admin route 403 |
| Events | create 201 with unique id+code; duplicate code (exact + different case) 409; invalid fields 400; list only upcoming/non-archived sorted; search by name, venue, category, from/to, min/max price, combined, invalid ranges 400; update 200/403/404/409 including duplicate code and illegal seat reduction; delete 200/403 + excluded from list |
| Bookings | book valid → record fields + price snapshot + seats decrement; `0`/negative/fraction/string/missing tickets 400 with unchanged seats; insufficient seats 409 unchanged; past event 409; GET /me only own bookings; cancel owner → status+restore; non-owner 403; already-cancelled 409 (restores once); cancel after start 409 |
| Concurrency | 10 parallel bookings for 5 seats → exactly 5 succeed, 5×409, seats=0 |

Global test setup applies `supabase/schema.sql` to a dedicated test DB and truncates tables between
tests; auth HTTP calls may be stubbed with `nock` for deterministic CI while DB assertions remain real.
An optional real test Supabase project can run the same suite end-to-end.

**Frontend** (Vitest + React Testing Library): form validation messages, disabled Book button for
sold-out/started events, quantity clamping, Cancel button visibility, admin form validation, error/empty
states, mocked `fetch` (component tests only — app itself uses real APIs).

**Reports:** `vitest run --reporter=verbose --reporter=json --outputFile=...` output copied verbatim into
`docs/test-report.md` with command, timestamp, pass/fail counts, coverage table, and environment.

---

## 16. TDD Red-Green-Refactor workflow

For each slice: (1) **RED** — write failing test(s) only, commit with `test(...): RED …`; execute and record
the failure; (2) **GREEN** — minimum implementation, commit `feat(...): GREEN …`; re-run tests to green;
(3) **REFACTOR** — improve structure/naming/types with tests still green, commit `refactor(...): …`.
Planned sequence: auth → admin guard → events CRUD/search → booking rules → cancellation rules →
concurrency → frontend components. No implementation commit precedes its RED test commit in history.
Tests are executed every time; no pass is claimed without actual command output.

---

## 17. Git commit strategy and AI co-author requirements

- Keep `main`; small conventional commits (`test:`, `feat:`, `refactor:`, `docs:`, `fix:`, `chore:`),
  descriptive bodies explaining the TDD step. No force-push, no squashing that hides RED/GREEN pairs.
- Amendment: the early AI-assisted commits already on `origin/main` contain the sample `Co-authored-by`
  trailer from the brief, whose `users.noreply.github.com` address is a generic placeholder rather than
  a real GitHub account. Public history is intentionally left untouched (no rewrite, no force-push).
  New commits therefore carry **no** co-author trailer — no OpenCode, ChatGPT, Claude, Gemini or other
  account, and no invented identity or email. Tool identity is OpenCode (model `hy4-flash-free`),
  disclosed in `README.md#my-ai-usage` and in the verbatim `prompts/` export; the human author is the
  sole author of every commit.

---

## 18. AI usage documentation requirements

`README.md` will contain a mandatory `## My AI Usage` section documenting:
- Tools: **OpenCode** (agent, model `hy4-flash-free`); any additional tool actually used will be named.
- What it helped with: requirements mapping, schema/SQL design, TDD test authoring, Express/React
  scaffolding, debugging, documentation and commit messages.
- How it was used: iterative prompts, review of generated code, all tests executed before claiming pass.
- Honest reflection: AI accelerated boilerplate and surfaced edge cases (row locks, price snapshots);
  it also introduced mistakes that required verification (e.g., route ordering, RLS grants), so human
  review + executed tests remained essential; no code was copied from other repositories.

---

## 19. AI conversation export requirements for `prompts/`

- PDF: put **complete** AI chat history in `prompts/` exactly as exported (`.md/.json/.jsonl/.txt`) or as
  public share links; include **every** session; do **not** summarise/edit/convert; redaction of
  credentials, personal info and local paths is permitted.
- OpenCode session data is stored locally in `~/.local/share/opencode/opencode.db` (tables `session`,
  `session_message`, `message`, `part`). Plan: export each session's messages verbatim (JSON) via
  `sqlite3` into `prompts/opencode-<session-yyyy-mm-dd>-<topic>.json`, plus a plain-text transcript
  `prompts/opencode-<…>.md` naming the tool, preserving raw content. Redact secrets and local absolute
  paths only. No fabricated or paraphrased conversations. If export proves impossible, paste the full
  conversation into a `.md` file and identify the tool (per PDF fallback).
- This phase does **not** fabricate prompt files; they are produced from real session data in Phase 3.

---

## 20. README documentation requirements

Planned outline (all mandatory): project overview; features; tech stack; architecture (diagram/text);
database schema (tables + relationships); API documentation with every endpoint, auth, example request
and response; environment variables (`.env.example` reference, no secrets); complete local setup
(backend + frontend + Supabase); how to run migrations (`supabase/README.md`); how to execute tests;
**actual test report** (verbatim output + coverage); application screenshots embedded from `screenshots/`;
`## My AI Usage`; final requirement-to-evidence checklist; Postman collection link.

---

## 21. Screenshots and test report requirements

- `screenshots/`: real captures (not mockups) of register, login, events dashboard with search, event
  card + booking modal, My Bookings with cancel, admin dashboard/forms; responsive view at ~375 px and
  ~1440 px. Filenames referenced from README.
- `docs/test-report.md`: generated from executed `vitest run`; include command, date, environment, full
  pass/fail list, coverage percentages, and any failures fixed. No invented numbers or "all green" claim
  without output.

---

## 22. Deployment strategy

Do **not** deploy until all tests and E2E verification pass and the user approves. Candidate (optional,
brownie points): Supabase hosted DB (already managed) + backend on Render/Railway/Fly.io (Dockerfile with
`npm run build && node dist/server.js`, env vars injected) + frontend on Vercel/Netlify (`npm run build`,
`VITE_API_URL`). CORS allowlist set to deployed frontend origin. Health endpoint `GET /health`. Rollback
via platform redeploy; no secrets committed. Deployment link added to README only after verification.

---

## 23. Security considerations

- Supabase service-role key and JWT secret/server secrets exist **only** in backend env (`.env`, gitignored);
  frontend gets only anon key (or no Supabase key at all since it talks to Express).
- JWT verified cryptographically with issuer/audience/expiry checks; role read from DB, not the token.
- Registration ignores client role; trigger + trigger guard + column grants prevent self-assigned admin.
- RLS on all tables; write RPCs are `SECURITY DEFINER` with `search_path` pinned and EXECUTE restricted.
- All queries parameterized via `pg`; input validated with `zod`; no string-interpolated SQL.
- `helmet`, CORS allowlist, rate limiting on auth/book endpoints; HTTPS in deployment.
- `.env.example` contains names only; secret scan (`git grep`/`gitleaks`) before final push.
- Demo seed passwords are clearly labelled development-only and must never be used in production.

---

## 24. Final verification checklist (to be executed, with evidence)

| Check | Evidence to capture |
|---|---|
| Every required API exists and responds | Postman collection run + Supertest report |
| Auth + role-based access (401/403) | executed auth/admin tests |
| All 12 business rules | executed booking/cancel/duplicate tests |
| DB persistence | query rows after server restart |
| Concurrent bookings no oversell | concurrency test output |
| Frontend/backend integration | manual E2E clicks + network log |
| Responsive layouts | screenshots at 375/768/1440 px |
| No console errors | browser console capture |
| No exposed secrets | secret-scan output + `.env.example` review |
| Git history + documented AI usage | `git log --format='%h %s%n%b'`, README, `prompts/` |
| README + prompts folder | file listing + content check |
| Fresh public repo | remote URL + initial commit date (already verified) |

---

## 25. Implementation milestones (dependencies and completion criteria)

| # | Milestone | Depends on | Completion criteria |
|---|---|---|---|
| M0 | Confirm plan approval + repo/remote decision | — | User approves Phase 0; existing fresh repo accepted or new repo created |
| M1 | Apply `supabase/schema.sql` + `seed.sql` to dev/test DB | M0 | Tables/RPCs/RLS exist; `\dt` + RPC smoke query succeed |
| M2 | Backend scaffold (env, app, db, middleware, error mapper) | M1 | `npm run typecheck` + empty test run green |
| M3 | RED tests: auth + admin guard | M2 | Tests fail for the right reason; commit `test: RED` |
| M4 | GREEN + REFACTOR: auth endpoints/JWT | M3 | Auth tests pass; commits `feat: GREEN`, `refactor:` |
| M5 | RED → GREEN → REFACTOR: events CRUD/search/duplicate | M4 | Event tests pass; TDD commits visible |
| M6 | RED → GREEN → REFACTOR: booking rules + price snapshot | M5 | Booking tests pass |
| M7 | RED → GREEN: cancellation + seat restore + ownership | M6 | Cancellation tests pass |
| M8 | RED → GREEN: concurrency test + row-lock RPC | M7 | 10/5 concurrency test passes; seats = 0 |
| M9 | Frontend scaffold + auth pages | M4 | Register/login work against real API; screenshots |
| M10 | Events dashboard + search + booking UI | M9 + M5/M6/M8 | Cards, filters, disabled states, toasts; screenshots |
| M11 | My Bookings + cancellation UI | M10 + M7 | Cancel works; screenshot |
| M12 | Admin dashboard (CRUD + add seats) | M10 + M5 | Admin flows work; screenshot |
| M13 | Full test suite + coverage + real report | M12 | `docs/test-report.md` from executed command |
| M14 | Docs: README/My AI Usage/Postman/prompts export | M13 | All mandatory sections/files present, no secrets |
| M15 | E2E + responsive + console + secret checks | M14 | §24 checklist all evidenced |
| M16 | Push to GitHub + optional deployment after approval | M15 | Public repo link; optional live URL |

---

## 26. Unresolved questions and technical risks (for review)

1. **Repository choice:** the existing remote `muskan-wagh/incubyte-event-ticket-booking-system` is fresh
   (initial commit today, public). I plan to **reuse it** rather than create another. Confirm, or specify a
   new repo URL. Nothing has been pushed yet; Phase 0 ends locally.
2. **Conflict of instructions:** the first brief demanded immediate full implementation and pushing; the
   later Phase 0 instruction demands planning first and an explicit STOP. I am following the later
   instruction and will not implement until you approve.
3. **Supabase credentials/project:** need a dev project (URL, anon key, service-role key, DB URL with
   `?prepare=false`) and a separate test DB (local Supabase CLI or second project) to execute real tests.
   Without them, M1+ cannot be executed; I will ask before fabricating anything.
4. **JWT algorithm:** confirm the project's JWT signing key/algorithm (RS256 JWKS vs HS256 legacy secret);
   plan supports both, backend auto-detects via env.
5. **AI transcript export:** OpenCode sessions live in a local SQLite DB; raw export is feasible, but I need
   confirmation on including verbatim local paths (redaction of paths/credentials is allowed by the PDF).
6. **Event deletion semantics:** I chose soft delete (`archived_at`) to preserve booking audit; if you
   prefer hard delete with cascade, say so before implementation.
7. **Multiple active bookings per user per event:** allowed (quantity chosen per booking); no uniqueness
   constraint planned. Confirm if you want one active booking per user/event.
8. **Deployment:** optional; requires platform accounts/tokens and green tests — deferred until approved.

---

## Phase 0 self-check against the PDF

- Read all 4 pages ✓; every mandatory endpoint, business rule, frontend feature, TDD/commit/AI requirement,
  README section, prompts rule, fresh-repo rule and optional deployment mapped ✓.
- Phase 0 files created: `PLAN.md`, `supabase/schema.sql`, `supabase/seed.sql`, `supabase/README.md` ✓.
- No frontend, API, compiled code, executed tests, fake report, or deployment produced ✓.
- **Status: awaiting approval.** Implementation begins only after explicit approval.
