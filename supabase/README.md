# Supabase — schema, seed and database notes

> **Status:** this schema is implemented and has been applied to the development Supabase project.
> For production setup and verification, follow [`DEPLOYMENT.md`](../DEPLOYMENT.md). The seed file is
> for local development only — do not run it against a production project.

## Files

| File | Purpose |
|---|---|
| `schema.sql` | Full DDL: extensions, 4 tables, constraints, indexes, triggers, RLS, secure RPCs, grants, view. |
| `seed.sql` | Safe local-development sample data: 2 demo users, 5 categories, 5 events, 2 bookings. |

## Applying locally

**Option A — Supabase SQL Editor (simplest)**

1. Create a new Supabase project (or use local Supabase via the CLI).
2. Open **SQL Editor → New query**, paste the contents of `schema.sql`, run.
3. Open a second query, paste `seed.sql`, run.
4. Verify:

```sql
select table_name from information_schema.tables
 where table_schema = 'public' order by table_name;
-- expect: bookings, event_categories, event_listings (view), events, incubyte_profiles

select id, event_code, available_seats from public.events order by starts_at;
select p.email, p.role from public.incubyte_profiles p order by p.email;
```

**Option B — CLI / psql**

```bash
# schema and seed run as a privileged role (postgres)
psql "$DATABASE_URL" -f supabase/schema.sql
psql "$DATABASE_URL" -f supabase/seed.sql
```

With the Supabase CLI (`supabase init`, `supabase start`), place the files under
`supabase/migrations/` as versioned migrations when moving to Phase 1.

`schema.sql` is idempotent for functions/triggers/policies/views and uses `CREATE TABLE IF NOT EXISTS`,
but was authored for a **fresh** schema. To fully reset a dev database, recreate the schema
(`drop schema public cascade; create schema public;`) before re-running, or use a new project.

## Demo accounts (development only — not secrets)

| Role | Email | Password |
|---|---|---|
| admin | `admin@incubyte.test` | `Admin@12345` |
| user | `user@incubyte.test` | `User@12345` |

The passwords are deliberately obvious sample values. **Never** reuse them or deploy this seed to a
production project. Delete these users or rotate passwords before exposing a project publicly.

## How the security model works

- `auth.users` is owned by Supabase Auth. A trigger `on_auth_user_created` runs `handle_new_user()`,
  which inserts a `public.incubyte_profiles` row with the role **hard-coded to `'user'`**. Client metadata is
  never used for roles, so a user cannot register as an admin.
- Only privileged SQL can change `incubyte_profiles.role`; the `prevent_role_self_assignment()`
  trigger and column-level grants enforce this.
- RLS is enabled on `incubyte_profiles`, `event_categories`, `events`, and `bookings`. Users can read
  active events and their own bookings; there are **no** client write policies for events/bookings —
  all writes go through the backend.
- The backend calls PostgREST with the anon key plus the **caller's JWT**, so RLS still applies. Admin
  writes go through `SECURITY DEFINER` RPCs that re-check `is_admin()`. No service-role key is needed.
- Inventory mutations use `SECURITY DEFINER` functions with a pinned `search_path` and restricted
  `EXECUTE` grants.

## RPC usage examples (for manual verification)

```sql
-- Book 2 seats (user id comes from the verified JWT in the real API)
select public.book_tickets(
  '10000000-0000-0000-0000-000000000001'::uuid,
  '00000000-0000-0000-0000-000000000002'::uuid,
  2
);

-- Cancel that booking (returns restored_tickets)
select public.cancel_booking(
  (select id from public.bookings order by booked_at desc limit 1),
  '00000000-0000-0000-0000-000000000002'::uuid
);

-- Add 50 seats (must be an admin id)
select public.add_seats(
  '10000000-0000-0000-0000-000000000001'::uuid,
  '00000000-0000-0000-0000-000000000001'::uuid,
  50
);

-- Admin CRUD via RPC (no service-role key needed; the function checks the role)
select public.admin_create_event(
  '00000000-0000-0000-0000-000000000001'::uuid, 'NEW-CODE-2026', 'New Event',
  'City Hall', 'conference', now() + interval '20 days', 500.00, 60
);

select public.admin_update_event(
  '00000000-0000-0000-0000-000000000001'::uuid,
  '10000000-0000-0000-0000-000000000001'::uuid,
  '{"venue":"New Venue","ticket_price":1799.00,"total_seats":250}'::jsonb
);

select public.admin_archive_event(
  '00000000-0000-0000-0000-000000000001'::uuid,
  '10000000-0000-0000-0000-000000000002'::uuid
);
```

Expected failures (used by the RED tests): `INVALID_TICKET_COUNT`, `INSUFFICIENT_SEATS`,
`EVENT_ALREADY_STARTED`, `NOT_BOOKING_OWNER`, `ALREADY_CANCELLED`, and a unique violation on
`events_event_code_normalized_key` for duplicate codes.

## Notes / gotchas for Phase 1

- **Pooling:** with Supavisor *transaction* mode, append `?prepare=false` to the database URL (or
  disable prepared statements in `pg`) so `BEGIN … COMMIT` transactions stay consistent across the pool.
- **Timestamps:** all event/booking times are `timestamptz`; the API should emit/accept ISO-8601 UTC.
- **View:** `event_listings` uses `security_invoker = true` (PostgreSQL 15+) so RLS still applies. On an
  older server, remove that line and keep RLS in the API instead.
- **Identities:** `seed.sql` detects whether `auth.identities.provider_id` exists, so it works across
  Supabase Auth versions.
- **Test database:** use a separate project/database for automated tests. Test setup will apply
  `schema.sql` and truncate tables between tests — never point tests at production data.
