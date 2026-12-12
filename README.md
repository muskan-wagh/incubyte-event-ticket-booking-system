# Incubyte Event Ticket Booking System

A complete full-stack event ticket booking application built for the Incubyte SDE assessment:
React + TypeScript + Tailwind SPA, Node.js + TypeScript + Express REST API, Supabase PostgreSQL,
Supabase Auth JWT, and a TDD-driven backend with concurrency-safe inventory operations.

> **Status note:** the backend integration test suite runs against a real Supabase project, so the
> SQL schema must be applied first (see [Database setup](#database-setup)). All suites, both
> typechecks and the production build have been executed successfully; see
> [Test report](#test-report) for the actual output. Nothing in this document claims an unexecuted
> test passed.

---

## Features

- Register and log in with Supabase Auth (JWT verified with ES256 JWKS on the server).
- Role-based access: `user` and `admin`; roles come from the database, never from the client.
- Browse upcoming events, search/filter by name, venue, category, date range and price range.
- Event cards with unique event code, name, venue, category, date/time, price and live seat counts.
- Clickable event cards that open a dedicated event details page (full event info, availability and booking).
- Ticket quantity selection with disabled Book buttons for sold-out or already-started events.
- Atomic booking: price snapshot, inventory decrement, and clear 409 errors when seats run out.
- My Bookings with owner-only cancellation, status changes and seat restoration.
- Admin dashboard: add, update, archive (delete) events and add seats.
- Loading skeletons, empty states, inline validation, error banners/retries and success toasts.
- Responsive Tailwind layout (mobile, tablet and desktop) and accessible controls.

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite 5, Tailwind CSS 3, HTML5, CSS3, React Router, Lucide icons |
| Backend | Node.js 20, TypeScript, Express 4, Zod, jose (JWT), helmet, CORS, express-rate-limit |
| Database | Supabase PostgreSQL 15+, RLS, triggers, generated columns, SECURITY DEFINER RPCs |
| Auth | Supabase Auth (email/password), ES256 JWT, JWKS verification |
| Tests | Vitest + Supertest (API), React Testing Library (UI), real Supabase project as test DB |
| Tooling | Git/GitHub, Postman collection, dotenv, `.env.example` |

## Architecture

```
Browser (React SPA :5173)
  └─ typed apiClient, Bearer JWT, AuthContext/ToastContext
       ↓ HTTP/JSON
Express API (:4000)
  ├─ helmet / cors / rate limit / express.json
  ├─ JWT verify (jose + Supabase JWKS) → sub
  ├─ role lookup from public.incubyte_profiles (DB is source of truth)
  ├─ zod request validation + stable error mapper
  └─ services call Supabase REST (PostgREST) with the caller's JWT
       ↓
Supabase PostgreSQL
  ├─ auth.users (Supabase Auth)
  ├─ incubyte_profiles / event_categories / events / bookings
  ├─ RPCs: book_tickets, cancel_booking, add_seats,
  │        admin_create_event, admin_update_event, admin_archive_event, is_admin
  ├─ RLS policies + role/updated_at triggers
  └─ generated unique event_code_normalized + check constraints
```

Design decisions:

- **No service-role key required.** Backend calls PostgREST with the caller's JWT so RLS applies.
  Admin writes go through `SECURITY DEFINER` RPCs that re-check `is_admin(p_user_id)`.
- **No overselling.** `book_tickets()` locks the event row `FOR UPDATE`, re-checks availability,
  inserts the booking with a price snapshot and decrements seats in one transaction.
- **Soft delete.** `DELETE /api/events/:id` sets `archived_at`, preserving booking history while
  removing the event from all listings.
- **Separation of concerns.** Routes are thin; validation, service orchestration, DB access and
  error mapping live in separate modules.

## Database schema

| Table | Key columns / constraints |
|---|---|
| `event_categories` | `name` PK; seeded concert/conference/sports/theatre/other |
| `incubyte_profiles` | `id` UUID PK/FK → `auth.users`; `email` UNIQUE; `role CHECK (user\|admin)` default `user`; role changes blocked for API clients. Named with a prefix because this project already contains an unrelated `public.profiles` (bigint id) table. |
| `events` | `id` UUID PK; `event_code` + generated `event_code_normalized` UNIQUE; `name`, `venue`, `category` FK, `starts_at`, `ticket_price >= 0`, `0 <= available_seats <= total_seats`, `archived_at`, timestamps |
| `bookings` | `id` UUID PK; `user_id` FK → incubyte_profiles; `event_id` FK → events; `tickets >= 1`; `unit_price` (snapshot); `total_price = unit_price * tickets` CHECK; `booked_at`; `status CHECK (confirmed\|cancelled)`; `cancelled_at` consistency CHECK |

Indexes: active events by `starts_at`, category, venue, price; GIN trigram indexes on `name`/`venue`;
bookings by `(user_id, booked_at DESC)` and `event_id`.

Triggers: `handle_new_user()` creates a profile with hard-coded role `user`;
`prevent_role_self_assignment()` blocks role escalation; `set_updated_at()` on events/incubyte_profiles.

Concurrency functions: `book_tickets`, `cancel_booking`, `add_seats` (row locks + full validation).
Admin functions: `admin_create_event`, `admin_update_event`, `admin_archive_event`.

Full DDL: [`supabase/schema.sql`](supabase/schema.sql) · dev seed: [`supabase/seed.sql`](supabase/seed.sql)
· DB notes: [`supabase/README.md`](supabase/README.md) · [`database/README.md`](database/README.md).

## API documentation

Base URL: `http://localhost:4000`. All `/api/**` routes except `/api/auth/register` and
`/api/auth/login` require `Authorization: Bearer <access_token>`.
Errors: `{ "error": { "code": "...", "message": "...", "details": {...} } }`.
Import [`docs/incubyte.postman_collection.json`](docs/incubyte.postman_collection.json) into Postman
for ready-to-run requests.

| # | Method & path | Auth | Purpose |
|---|---|---|---|
| 1 | `POST /api/auth/register` | public | Create account |
| 2 | `POST /api/auth/login` | public | Get JWT |
| 3 | `GET /api/auth/me` | JWT | Restore session (extra helper) |
| 4 | `POST /api/events` | admin | Create event |
| 5 | `GET /api/events` | JWT | Upcoming events (`?page=1&limit=12`, `?all=true` for admin) |
| 5b | `GET /api/events/:id` | JWT | Single event details (extra helper for the details page) |
| 6 | `GET /api/events/search` | JWT | Search/filter events |
| 7 | `PUT /api/events/:id` | admin | Update event |
| 8 | `DELETE /api/events/:id` | admin | Archive event |
| 9 | `POST /api/events/:id/book` | JWT | Book tickets |
| 10 | `POST /api/events/:id/add-seats` | admin | Add seats |
| 11 | `GET /api/bookings/me` | JWT | Caller's active bookings (`?include_cancelled=true` for history) |
| 12 | `POST /api/bookings/:id/cancel` | owner | Cancel booking |

### Examples

**Register**
```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"StrongPass1","full_name":"Asha User"}'
# 201 { "user": {"id":"uuid","email":"...","role":"user"}, "access_token":"jwt", ... }
```

**Login**
```bash
curl -X POST http://localhost:4000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"StrongPass1"}'
# 200 { "user": {...}, "access_token": "jwt", "refresh_token": "...", "expires_in": 3600 }
```

**Create event (admin)**
```bash
curl -X POST http://localhost:4000/api/events -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"event_code":"INC-SUMMIT-2027","name":"Incubyte Tech Summit","venue":"Mumbai Convention Centre","category":"conference","starts_at":"2027-01-15T10:00:00Z","ticket_price":1499,"total_seats":200}'
# 201 { "id":"uuid", "event_code":"INC-SUMMIT-2027", "available_seats":200, ... }
# 400 validation | 401 no JWT | 403 not admin | 409 duplicate event code
```

**List upcoming / search**
```bash
curl http://localhost:4000/api/events -H "Authorization: Bearer $TOKEN"
curl "http://localhost:4000/api/events/search?name=summit&venue=mumbai&category=conference&minPrice=100&maxPrice=2000" -H "Authorization: Bearer $TOKEN"
# 200 { "data": [ ... ], "meta": { "page":1, "limit":12, "total":1 } }
```

**Update / delete / add seats (admin)**
```bash
curl -X PUT http://localhost:4000/api/events/<id> -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"venue":"New Venue","ticket_price":1799}'
curl -X DELETE http://localhost:4000/api/events/<id> -H "Authorization: Bearer $TOKEN"
curl -X POST http://localhost:4000/api/events/<id>/add-seats -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"seats":50}'
```

**Book / list bookings / cancel**
```bash
curl -X POST http://localhost:4000/api/events/<id>/book -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"tickets":2}'
# 201 { "booking": {"id":"uuid","tickets":2,"unit_price":1499,"total_price":2998,"status":"confirmed",...}, "available_seats":198 }
curl http://localhost:4000/api/bookings/me -H "Authorization: Bearer $TOKEN"
curl -X POST http://localhost:4000/api/bookings/<booking-id>/cancel -H "Authorization: Bearer $TOKEN"
```

Business-rule errors: `400 VALIDATION_ERROR` (bad tickets/seats/fields), `401 UNAUTHORIZED`,
`403 FORBIDDEN` (not admin / not owner), `404 NOT_FOUND`, `409 DUPLICATE_EVENT_CODE`,
`409 INSUFFICIENT_SEATS`, `409 EVENT_ALREADY_STARTED`, `409 ALREADY_CANCELLED`,
`409 INVALID_SEAT_REDUCTION`.

## Environment variables

Copy [`.env.example`](.env.example) to `.env` at the repository root and fill in:
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (public values, already provided by you)
- `PORT` (default 4000), `CORS_ORIGIN` (default `http://localhost:5173`)
- `VITE_API_URL` (default `http://localhost:4000`)
- `TEST_ADMIN_EMAIL`, `TEST_ADMIN_PASSWORD` (dev demo admin from `seed.sql`)

No secrets are committed. A service-role key is **not** needed.

## Local setup

```bash
git clone https://github.com/muskan-wagh/incubyte-event-ticket-booking-system.git
cd incubyte-event-ticket-booking-system
cp .env.example .env       # fill in your Supabase URL + anon key

# Database setup: run supabase/schema.sql, then supabase/seed.sql in the Supabase SQL Editor.
# See supabase/README.md for detailed instructions and verification queries.

cd backend  && npm install
cd ../frontend && npm install
```

Run the backend and frontend in two terminals:

```bash
cd backend  && npm run dev     # http://localhost:4000  (health: /health)
cd frontend && npm run dev     # http://localhost:5173
```

Production build: `cd frontend && npm run build`; `cd backend && npm run build && npm start`.

Database migrations: the versioned source of truth is `supabase/schema.sql`; apply it with the
Supabase SQL Editor or `psql "$DATABASE_URL" -f supabase/schema.sql`. `supabase/seed.sql` is
idempotent dev-only sample data. See [`supabase/README.md`](supabase/README.md).

Demo accounts from the seed (local development only):
`admin@incubyte.test / Admin@12345` (admin) and `user@incubyte.test / User@12345` (user).

## Tests

```bash
cd backend  && npm test                # Vitest + Supertest, real Supabase DB
cd backend  && npm run test:report     # verbose + JSON output for docs/test-report.md
cd frontend && npm test                # React Testing Library
cd backend  && npm run typecheck
cd frontend && npm run build
```

Coverage areas: registration/login, JWT and role guards, event CRUD/search/duplicate codes,
invalid quantities, insufficient seats, past events, price snapshots, booking ownership,
cancellation/seat restoration, duplicate cancellation and 10 concurrent bookings for 5 seats.

## Test report

See [`docs/test-report.md`](docs/test-report.md) for the **actual executed** command output.
Currently verified: backend `tsc --noEmit` clean; frontend typecheck clean; backend integration
suite **34/34 passing** against the live Supabase project; frontend component suite **11/11
passing**; frontend production build successful.

## Screenshots

Real screenshots captured from the running app with Playwright (`cd frontend && npm run screenshots`):

| Screenshot | Preview |
|---|---|
| Registration | ![Registration](screenshots/01-register.png) |
| Login | ![Login](screenshots/02-login.png) |
| Events | ![Events](screenshots/03-events-dashboard.png) |
| Event details | ![Event details](screenshots/04-event-details.png) |
| Booking confirmation | ![Booking modal](screenshots/05-booking-modal.png) |
| My bookings | ![My bookings](screenshots/06-my-bookings.png) |
| Admin | ![Admin dashboard](screenshots/07-admin-dashboard.png) |
| Mobile (375 px) | ![Mobile events](screenshots/08-mobile-events.png) |

Browser console/page errors during capture: **0** (see `screenshots/console-errors.txt`).

## My AI Usage

**AI tools used.** OpenCode (agent, model `hy4-flash-free`) was the sole AI assistant for this
assessment.

**What it helped with.** Reading and mapping the assessment PDF to a requirement checklist;
designing the Supabase schema (constraints, triggers, RLS, atomic RPCs); writing the RED tests
first; scaffolding the Express services and React pages; debugging TypeScript/Vite/PostgREST
issues; drafting this README, the Postman collection and Git commit messages.

**How AI was used.** Iterative prompts: each feature was specified, generated, type-checked and
reviewed; every test command was actually executed and failures were fixed before claiming a pass.
No code was copied from other repositories or from previous Incubyte assessments. The early commits
contain the sample `Co-authored-by` trailer from the assessment brief; its `users.noreply.github.com`
address is a generic placeholder, not a real GitHub account, so no new commit will carry a co-author
trailer. AI assistance is documented in this section and in the complete, verbatim history under
`prompts/`; every commit remains authored solely by me.

**Reflection.** AI dramatically accelerated boilerplate and surfaced important edge cases (row
locks, price snapshots, RLS grants, JWKS algorithm). It also introduced mistakes — an ES256/RS256
assumption, a route/validation typing issue and a Vite/Vitest version mismatch — which only showing
real command output exposed. The workflow therefore stayed human-verified: tests were run, not
assumed, and the database invariants were checked against the live Supabase project where possible.

Complete, unedited AI conversation history is preserved in [`prompts/`](prompts/).

## Requirement → evidence checklist

| Requirement | Evidence |
|---|---|
| Fresh public repo | `git remote -v`, initial commit `2026-12-11` |
| All 11 required APIs + auth helper | `docs/incubyte.postman_collection.json`, tests in `backend/src/tests/` |
| Authentication/JWT/RBAC | `auth.test.ts`, middleware in `backend/src/middleware/auth.ts` |
| Event CRUD/search/duplicate codes | `events.test.ts`, `admin_*` RPCs in `supabase/schema.sql` |
| Booking/cancellation business rules | `bookings.test.ts`, `book_tickets`/`cancel_booking` RPCs |
| Concurrency safety | `concurrency.test.ts` (10 parallel bookings / 5 seats) |
| React SPA + all pages | `frontend/src/pages/`, `components.test.tsx` |
| TDD Red-Green-Refactor history | `git log`: RED test commit → GREEN implementation commits |
| Frequent commits + documented AI usage | `git log --format='%h %s%n%b'`, "My AI Usage" above, `prompts/` |
| Tests actually executed | `docs/test-report.md` |
| README + My AI Usage | this file |
| Complete prompt history | `prompts/` |

## Deployment

Optional (brownie points) and deferred until all tests pass: frontend on Vercel/Netlify, backend on
Render/Railway/Fly.io, Supabase as the managed database. CORS must be updated to the deployed origin;
no secrets in the repository.
