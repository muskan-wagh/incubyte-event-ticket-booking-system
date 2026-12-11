# Database layer

The persistent database is **Supabase PostgreSQL**. This folder contains cross-cutting notes;
the executable schema and seed live in [`../supabase/`](../supabase/).

- [`../supabase/schema.sql`](../supabase/schema.sql) — tables, constraints, indexes, triggers,
  RLS policies, functions/RPCs and grants.
- [`../supabase/seed.sql`](../supabase/seed.sql) — idempotent development fixtures.
- [`../supabase/README.md`](../supabase/README.md) — apply instructions, RPC examples, gotchas.

## Applying to a project

1. Supabase SQL Editor → New query → paste `supabase/schema.sql` → Run.
2. New query → paste `supabase/seed.sql` → Run.
3. Verify with `select name from public.event_categories;` and
   `select id, event_code, available_seats from public.events;`.

## Test database policy

Automated backend tests use a **real** Supabase database (not in-memory). Use a dedicated dev/test
project. Tests create uniquely-coded events and archive them afterwards; never point tests at
production. Set `TEST_ADMIN_EMAIL` / `TEST_ADMIN_PASSWORD` in `.env` to the demo admin credentials.

## Integrity guarantees (enforced in SQL)

- `UNIQUE(upper(btrim(event_code)))` via generated column → duplicates rejected on create and update.
- `CHECK (0 <= available_seats <= total_seats)` → inventory can never go negative.
- `CHECK (total_price = unit_price * tickets)` → price snapshot arithmetic is immutable.
- Row locks in `book_tickets`, `cancel_booking`, `add_seats` → concurrency-safe under parallel load.
- RLS + `is_admin()` → users cannot escalate roles or read others' bookings.
