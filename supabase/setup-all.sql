-- One-shot dev setup: paste this entire file into the Supabase SQL Editor and Run.
-- Equivalent to running supabase/schema.sql followed by supabase/seed.sql.
-- NOTE: the profile table is named public.incubyte_profiles to avoid colliding
-- with an unrelated existing public.profiles (bigint id) table in this project.

-- =============================================================================
-- Incubyte Event Ticket Booking System - Supabase/PostgreSQL schema
-- Phase 0 deliverable (PLANNING ONLY - not yet applied to any database).
--
-- Apply in a fresh Supabase project/schema via the SQL Editor, `supabase db push`,
-- or `psql "$DATABASE_URL" -f supabase/schema.sql` as a privileged role.
-- Re-running is safe for functions/triggers/policies (CREATE OR REPLACE / DROP IF
-- EXISTS); tables use CREATE TABLE IF NOT EXISTS. Run against a clean schema.
-- =============================================================================

create extension if not exists pgcrypto;   -- crypt()/gen_salt() for dev seed users
create extension if not exists pg_trgm;    -- trigram indexes for ILIKE search

-- -----------------------------------------------------------------------------
-- 1. Tables
-- -----------------------------------------------------------------------------

create table if not exists public.event_categories (
  name        text primary key
              check (name = btrim(name) and char_length(name) between 2 and 40),
  description text
);

comment on table public.event_categories is
  'Allowed event categories (concert, conference, sports, theatre, other).';

create table if not exists public.incubyte_profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text not null unique,
  full_name  text not null default '',
  -- Role is NEVER taken from client/user metadata. Default is always 'user'.
  role       text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.incubyte_profiles is
  'One row per auth user. Role is the DB source of truth for RBAC.';

create table if not exists public.events (
  id             uuid primary key default gen_random_uuid(),
  event_code     text not null
                 check (event_code = btrim(event_code)
                        and event_code ~ '^[A-Za-z0-9][A-Za-z0-9_-]{2,31}$'),
  -- Generated, immutable, case-insensitive unique key: blocks duplicate codes
  -- on both INSERT and UPDATE (including 'abc' vs 'ABC').
  event_code_normalized text generated always as (upper(btrim(event_code))) stored
                        constraint events_event_code_normalized_key unique,
  name           text not null check (char_length(btrim(name)) between 1 and 200),
  venue          text not null check (char_length(btrim(venue)) between 1 and 200),
  category       text not null references public.event_categories(name)
                 on update cascade on delete restrict,
  starts_at      timestamptz not null,
  ticket_price   numeric(12,2) not null check (ticket_price >= 0),
  total_seats    integer not null check (total_seats >= 0),
  available_seats integer not null
                 check (available_seats >= 0 and available_seats <= total_seats),
  created_by     uuid references public.incubyte_profiles(id) on delete set null,
  -- Soft delete: keeps booking/audit history; excluded from all listings.
  archived_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

comment on table public.events is
  'Events with unique codes, price, inventory and soft-delete support.';
comment on column public.events.available_seats is
  'Never trust client input: initialized to total_seats, mutated only by secure RPCs.';

create table if not exists public.bookings (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.incubyte_profiles(id) on delete restrict,
  event_id    uuid not null references public.events(id) on delete restrict,
  tickets     integer not null check (tickets >= 1),
  -- Snapshot of events.ticket_price at the moment of booking.
  unit_price  numeric(12,2) not null check (unit_price >= 0),
  total_price numeric(12,2) not null check (total_price = unit_price * tickets),
  booked_at   timestamptz not null default now(),
  status      text not null default 'confirmed'
              check (status in ('confirmed', 'cancelled')),
  cancelled_at timestamptz,
  constraint bookings_cancel_consistency
    check ((status = 'cancelled') = (cancelled_at is not null))
);

comment on table public.bookings is
  'Immutable price snapshot, booking timestamp, status and cancellation audit.';

-- -----------------------------------------------------------------------------
-- 2. Indexes
-- -----------------------------------------------------------------------------

create index if not exists events_starts_at_idx
  on public.events (starts_at) where archived_at is null;
create index if not exists events_category_idx on public.events (category);
create index if not exists events_venue_idx on public.events (venue);
create index if not exists events_price_idx on public.events (ticket_price);
create index if not exists events_name_trgm_idx
  on public.events using gin (name gin_trgm_ops);
create index if not exists events_venue_trgm_idx
  on public.events using gin (venue gin_trgm_ops);
create index if not exists bookings_user_idx
  on public.bookings (user_id, booked_at desc);
create index if not exists bookings_event_idx on public.bookings (event_id);

-- -----------------------------------------------------------------------------
-- 3. Helper functions
-- -----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- RBAC lookup. SECURITY DEFINER so it works under RLS for any authenticated user.
create or replace function public.is_admin(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.incubyte_profiles
    where id = p_user_id and role = 'admin'
  );
$$;

comment on function public.is_admin(uuid) is
  'Returns true only when the given user has the admin role in public.incubyte_profiles.';

-- Hard stop against privilege escalation from the API/PostgREST.
create or replace function public.prevent_role_self_assignment()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.role is distinct from old.role then
    if current_user in ('postgres', 'supabase_admin')
       or coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role' then
      return new;
    end if;
    raise exception 'ROLE_CHANGE_FORBIDDEN: roles can only be changed by an administrator'
      using errcode = '42501';
  end if;
  return new;
end $$;

-- Runs on every new Supabase Auth user. The role is HARD-CODED to 'user';
-- raw_app_meta_data/raw_user_meta_data are never trusted for role assignment.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.incubyte_profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, new.id::text || '@no-email.local'),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end $$;

comment on function public.handle_new_user() is
  'Auto-creates a profile with the fixed role user; prevents self-assigned admins.';

-- -----------------------------------------------------------------------------
-- 4. Concurrency-safe RPCs (the only supported inventory mutations)
-- -----------------------------------------------------------------------------

-- Book tickets atomically. Row lock serializes concurrent bookings per event.
create or replace function public.book_tickets(
  p_event_id uuid,
  p_user_id  uuid,
  p_tickets  integer
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event     public.events%rowtype;
  v_booking_id uuid;
begin
  if p_tickets is null or p_tickets < 1 or p_tickets <> floor(p_tickets) then
    raise exception 'INVALID_TICKET_COUNT: tickets must be a whole number >= 1'
      using errcode = '22023';
  end if;

  -- Lock the event row: the 2nd concurrent transaction waits, then re-checks.
  select * into v_event
    from public.events
   where id = p_event_id and archived_at is null
   for update;

  if not found then
    raise exception 'EVENT_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_event.starts_at <= now() then
    raise exception 'EVENT_ALREADY_STARTED' using errcode = 'P0001';
  end if;

  if v_event.available_seats < p_tickets then
    raise exception 'INSUFFICIENT_SEATS: requested %, available %',
      p_tickets, v_event.available_seats
      using errcode = 'P0001';
  end if;

  insert into public.bookings (user_id, event_id, tickets, unit_price, total_price)
  values (p_user_id, p_event_id, p_tickets, v_event.ticket_price,
          v_event.ticket_price * p_tickets)
  returning id into v_booking_id;

  -- Defensive conditional update; a CHECK constraint is the final safety net.
  update public.events
     set available_seats = available_seats - p_tickets
   where id = p_event_id and available_seats >= p_tickets;

  if not found then
    raise exception 'INSUFFICIENT_SEATS' using errcode = 'P0001';
  end if;

  return jsonb_build_object(
    'booking_id', v_booking_id,
    'event_id', p_event_id,
    'tickets', p_tickets,
    'unit_price', v_event.ticket_price,
    'total_price', v_event.ticket_price * p_tickets,
    'status', 'confirmed'
  );
end $$;

comment on function public.book_tickets(uuid, uuid, integer) is
  'Atomic booking: validates, locks the event row, snapshots price, decrements seats.';

-- Cancel a booking atomically: owner-only, before start, exactly-once seat restore.
create or replace function public.cancel_booking(
  p_booking_id uuid,
  p_user_id    uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_booking  public.bookings%rowtype;
  v_starts_at timestamptz;
begin
  select * into v_booking
    from public.bookings
   where id = p_booking_id
   for update;

  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_booking.user_id <> p_user_id then
    raise exception 'NOT_BOOKING_OWNER' using errcode = '42501';
  end if;
  if v_booking.status = 'cancelled' then
    raise exception 'ALREADY_CANCELLED' using errcode = 'P0001';
  end if;

  select starts_at into v_starts_at
    from public.events
   where id = v_booking.event_id
   for update;

  if not found then
    raise exception 'EVENT_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_starts_at <= now() then
    raise exception 'EVENT_ALREADY_STARTED' using errcode = 'P0001';
  end if;

  update public.bookings
     set status = 'cancelled', cancelled_at = now()
   where id = p_booking_id;

  -- LEAST() prevents over-restoration if an admin later reduced total seats.
  update public.events
     set available_seats = least(total_seats, available_seats + v_booking.tickets)
   where id = v_booking.event_id;

  return jsonb_build_object(
    'booking_id', p_booking_id,
    'status', 'cancelled',
    'restored_tickets', v_booking.tickets
  );
end $$;

comment on function public.cancel_booking(uuid, uuid) is
  'Atomic cancellation: ownership + start-time checks, status change, single seat restore.';

-- Add seats (admin only, verified again in the database).
create or replace function public.add_seats(
  p_event_id uuid,
  p_admin_id uuid,
  p_seats    integer
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event public.events%rowtype;
begin
  if p_seats is null or p_seats < 1 or p_seats <> floor(p_seats) then
    raise exception 'INVALID_SEAT_COUNT: seats must be a whole number >= 1'
      using errcode = '22023';
  end if;
  if not public.is_admin(p_admin_id) then
    raise exception 'ADMIN_REQUIRED' using errcode = '42501';
  end if;

  select * into v_event
    from public.events
   where id = p_event_id and archived_at is null
   for update;

  if not found then
    raise exception 'EVENT_NOT_FOUND' using errcode = 'P0002';
  end if;

  update public.events
     set total_seats = total_seats + p_seats,
         available_seats = available_seats + p_seats
   where id = p_event_id;

  return jsonb_build_object(
    'event_id', p_event_id,
    'total_seats', v_event.total_seats + p_seats,
    'available_seats', v_event.available_seats + p_seats
  );
end $$;

comment on function public.add_seats(uuid, uuid, integer) is
  'Admin-only seat increase under a row lock; increments total and available seats.';

-- Admin event writes via RPC. This avoids granting client write privileges and
-- works with only the Supabase anon key (no service-role key required).
create or replace function public.admin_create_event(
  p_admin_id     uuid,
  p_event_code   text,
  p_name         text,
  p_venue        text,
  p_category     text,
  p_starts_at    timestamptz,
  p_ticket_price numeric,
  p_total_seats  integer
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event public.events%rowtype;
begin
  if not public.is_admin(p_admin_id) then
    raise exception 'ADMIN_REQUIRED' using errcode = '42501';
  end if;
  if p_total_seats is null or p_total_seats < 0 then
    raise exception 'INVALID_SEAT_COUNT' using errcode = '22023';
  end if;
  if p_ticket_price is null or p_ticket_price < 0 then
    raise exception 'INVALID_TICKET_PRICE' using errcode = '22023';
  end if;

  insert into public.events
    (event_code, name, venue, category, starts_at,
     ticket_price, total_seats, available_seats, created_by)
  values
    (btrim(p_event_code), btrim(p_name), btrim(p_venue), p_category, p_starts_at,
     p_ticket_price, p_total_seats, p_total_seats, p_admin_id)
  returning * into v_event;

  -- A duplicate event_code raises 23505 on events_event_code_normalized_key.
  return to_jsonb(v_event);
end $$;

create or replace function public.admin_update_event(
  p_admin_id uuid,
  p_event_id uuid,
  p_patch    jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event       public.events%rowtype;
  v_sold        integer;
  v_total       integer;
  v_new_price   numeric;
  v_new_starts  timestamptz;
begin
  if not public.is_admin(p_admin_id) then
    raise exception 'ADMIN_REQUIRED' using errcode = '42501';
  end if;

  select * into v_event
    from public.events
   where id = p_event_id and archived_at is null
   for update;

  if not found then
    raise exception 'EVENT_NOT_FOUND' using errcode = 'P0002';
  end if;

  v_sold  := v_event.total_seats - v_event.available_seats;
  v_total := coalesce((p_patch ->> 'total_seats')::integer, v_event.total_seats);
  if v_total is null or v_total < v_sold then
    raise exception 'INVALID_SEAT_REDUCTION: cannot go below % sold seats', v_sold
      using errcode = 'P0001';
  end if;

  v_new_price  := coalesce((p_patch ->> 'ticket_price')::numeric, v_event.ticket_price);
  v_new_starts := coalesce((p_patch ->> 'starts_at')::timestamptz, v_event.starts_at);
  if v_new_price is null or v_new_price < 0 then
    raise exception 'INVALID_TICKET_PRICE' using errcode = '22023';
  end if;
  if v_new_starts is null then
    raise exception 'INVALID_START_DATE' using errcode = '22023';
  end if;

  update public.events
     set event_code      = coalesce(btrim(p_patch ->> 'event_code'), v_event.event_code),
         name            = coalesce(btrim(p_patch ->> 'name'), v_event.name),
         venue           = coalesce(btrim(p_patch ->> 'venue'), v_event.venue),
         category        = coalesce(p_patch ->> 'category', v_event.category),
         starts_at       = v_new_starts,
         ticket_price    = v_new_price,
         total_seats     = v_total,
         available_seats = v_total - v_sold
   where id = p_event_id
   returning * into v_event;

  return to_jsonb(v_event);
end $$;

create or replace function public.admin_archive_event(
  p_admin_id uuid,
  p_event_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event public.events%rowtype;
begin
  if not public.is_admin(p_admin_id) then
    raise exception 'ADMIN_REQUIRED' using errcode = '42501';
  end if;

  update public.events
     set archived_at = now()
   where id = p_event_id and archived_at is null
   returning * into v_event;

  if not found then
    raise exception 'EVENT_NOT_FOUND' using errcode = 'P0002';
  end if;
  return to_jsonb(v_event);
end $$;

comment on function public.admin_create_event(uuid, text, text, text, text, timestamptz, numeric, integer) is
  'Admin-only event creation with unique-code enforcement via the generated column.';
comment on function public.admin_update_event(uuid, uuid, jsonb) is
  'Admin-only partial event update under a row lock; protects sold-seat invariants.';
comment on function public.admin_archive_event(uuid, uuid) is
  'Admin-only soft delete; booking history is preserved.';

-- -----------------------------------------------------------------------------
-- 5. Triggers
-- -----------------------------------------------------------------------------

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists profiles_prevent_role_change on public.incubyte_profiles;
create trigger profiles_prevent_role_change
  before update on public.incubyte_profiles
  for each row execute function public.prevent_role_self_assignment();

drop trigger if exists profiles_set_updated_at on public.incubyte_profiles;
create trigger profiles_set_updated_at
  before update on public.incubyte_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists events_set_updated_at on public.events;
create trigger events_set_updated_at
  before update on public.events
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. Convenience view (RLS-respecting on PostgreSQL 15+)
-- -----------------------------------------------------------------------------

create or replace view public.event_listings as
select e.id, e.event_code, e.name, e.venue, e.category, e.starts_at,
       e.ticket_price, e.total_seats, e.available_seats,
       (e.available_seats = 0) as is_sold_out,
       (e.starts_at <= now()) as has_started,
       e.created_at
  from public.events e
 where e.archived_at is null;

alter view public.event_listings set (security_invoker = true);

comment on view public.event_listings is
  'Active events with derived is_sold_out/has_started flags for the SPA.';

-- -----------------------------------------------------------------------------
-- 7. Row Level Security
-- -----------------------------------------------------------------------------

alter table public.incubyte_profiles        enable row level security;
alter table public.event_categories enable row level security;
alter table public.events          enable row level security;
alter table public.bookings        enable row level security;

-- Profiles: read self (admin reads all); update own non-role columns only.
drop policy if exists profiles_select_self_or_admin on public.incubyte_profiles;
create policy profiles_select_self_or_admin
  on public.incubyte_profiles for select to authenticated
  using (id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists profiles_update_self on public.incubyte_profiles;
create policy profiles_update_self
  on public.incubyte_profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
-- No INSERT/DELETE policy: creation is via trigger, deletion via auth cascade.

-- Categories: public read, no client writes.
drop policy if exists categories_read on public.event_categories;
create policy categories_read
  on public.event_categories for select to anon, authenticated
  using (true);

-- Events: authenticated users see active events; admins see all.
drop policy if exists events_read_active on public.events;
create policy events_read_active
  on public.events for select to authenticated
  using (archived_at is null or public.is_admin(auth.uid()));
-- No client INSERT/UPDATE/DELETE policies: writes go through the backend or RPCs.

-- Bookings: owners (and admins) may read; all writes via secure RPCs.
drop policy if exists bookings_select_owner on public.bookings;
create policy bookings_select_owner
  on public.bookings for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));

-- -----------------------------------------------------------------------------
-- 8. Privileges (least privilege; service_role/backend bypasses RLS by design)
-- -----------------------------------------------------------------------------

revoke all on public.incubyte_profiles from anon, authenticated;
grant select on public.incubyte_profiles to authenticated;
revoke update on public.incubyte_profiles from authenticated;
grant update (full_name, updated_at) on public.incubyte_profiles to authenticated;

revoke all on public.events from anon, authenticated;
grant select on public.events to authenticated;

revoke all on public.bookings from anon, authenticated;
grant select on public.bookings to authenticated;

revoke all on public.event_categories from anon, authenticated;
grant select on public.event_categories to anon, authenticated;

grant select on public.event_listings to authenticated;

revoke all on function public.book_tickets(uuid, uuid, integer) from public, anon;
grant execute on function public.book_tickets(uuid, uuid, integer) to authenticated, service_role;

revoke all on function public.cancel_booking(uuid, uuid) from public, anon;
grant execute on function public.cancel_booking(uuid, uuid) to authenticated, service_role;

revoke all on function public.add_seats(uuid, uuid, integer) from public, anon;
grant execute on function public.add_seats(uuid, uuid, integer) to authenticated, service_role;

revoke all on function public.is_admin(uuid) from public, anon;
grant execute on function public.is_admin(uuid) to authenticated, service_role;

revoke all on function public.admin_create_event(uuid, text, text, text, text, timestamptz, numeric, integer) from public, anon;
grant execute on function public.admin_create_event(uuid, text, text, text, text, timestamptz, numeric, integer) to authenticated, service_role;

revoke all on function public.admin_update_event(uuid, uuid, jsonb) from public, anon;
grant execute on function public.admin_update_event(uuid, uuid, jsonb) to authenticated, service_role;

revoke all on function public.admin_archive_event(uuid, uuid) from public, anon;
grant execute on function public.admin_archive_event(uuid, uuid) to authenticated, service_role;

-- =============================================================================
-- END OF SCHEMA
-- Error codes for the backend mapper:
--   22023 INVALID_TICKET_COUNT / INVALID_SEAT_COUNT -> 400
--   P0002 EVENT_NOT_FOUND / BOOKING_NOT_FOUND       -> 404
--   42501 NOT_BOOKING_OWNER / ADMIN_REQUIRED /
--         ROLE_CHANGE_FORBIDDEN                     -> 403
--   P0001 INSUFFICIENT_SEATS / EVENT_ALREADY_STARTED /
--         ALREADY_CANCELLED                         -> 409
--   23505 event_code_normalized / profiles.email    -> 409
-- =============================================================================


-- =============================================================================
-- SEED
-- =============================================================================

-- =============================================================================
-- Incubyte Event Ticket Booking System - DEVELOPMENT seed data only
-- Phase 0 deliverable (PLANNING ONLY - not yet applied to any database).
--
-- SAFE FOR LOCAL DEV / TEST PROJECTS ONLY. The demo passwords below are
-- intentionally public sample values, NOT secrets. Never use this seed in a
-- production project, and never reuse these passwords anywhere else.
--
-- Idempotent: safe to re-run. Fixed UUIDs make fixtures predictable for tests.
-- Run AFTER supabase/schema.sql, as a privileged (postgres) role so the
-- auth.users insert and the admin role promotion are permitted.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Demo users in Supabase Auth (emails are confirmed so password login works)
-- -----------------------------------------------------------------------------

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, confirmation_token, recovery_token,
  email_change_token_new, email_change, last_sign_in_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin,
  created_at, updated_at
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-0000-0000-000000000001',
    'authenticated', 'authenticated', 'admin@incubyte.test',
    crypt('Admin@12345', gen_salt('bf')),
    now(), '', '', '', '', now(),
    '{"provider":"email","providers":["email"],"role":"admin"}'::jsonb,
    '{"full_name":"Demo Admin"}'::jsonb,
    false, now(), now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-0000-0000-000000000002',
    'authenticated', 'authenticated', 'user@incubyte.test',
    crypt('User@12345', gen_salt('bf')),
    now(), '', '', '', '', now(),
    '{"provider":"email","providers":["email"],"role":"user"}'::jsonb,
    '{"full_name":"Demo User"}'::jsonb,
    false, now(), now()
  )
on conflict (id) do nothing;

-- auth.identities shape differs between Supabase versions; handle both.
-- email/password login requires an identity row.
do $$
begin
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'auth' and table_name = 'identities'
       and column_name = 'provider_id'
  ) then
    insert into auth.identities
      (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values
      (gen_random_uuid(), '00000000-0000-0000-0000-000000000001',
       '{"sub":"00000000-0000-0000-0000-000000000001","email":"admin@incubyte.test","email_verified":true}'::jsonb,
       'email', '00000000-0000-0000-0000-000000000001', now(), now(), now()),
      (gen_random_uuid(), '00000000-0000-0000-0000-000000000002',
       '{"sub":"00000000-0000-0000-0000-000000000002","email":"user@incubyte.test","email_verified":true}'::jsonb,
       'email', '00000000-0000-0000-0000-000000000002', now(), now(), now())
    on conflict do nothing;
  else
    insert into auth.identities
      (id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values
      ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000001',
       '{"sub":"00000000-0000-0000-0000-000000000001","email":"admin@incubyte.test","email_verified":true}'::jsonb,
       'email', now(), now(), now()),
      ('00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000002',
       '{"sub":"00000000-0000-0000-0000-000000000002","email":"user@incubyte.test","email_verified":true}'::jsonb,
       'email', now(), now(), now())
    on conflict do nothing;
  end if;
end $$;

-- The handle_new_user() trigger created profiles with role='user' for both.
-- Promote the demo admin explicitly. This is the ONLY supported admin path:
-- privileged SQL or the Supabase dashboard - never a public API endpoint.
update public.incubyte_profiles
   set role = 'admin'
 where email = 'admin@incubyte.test'
   and role <> 'admin';

-- -----------------------------------------------------------------------------
-- 2. Categories (required FK targets)
-- -----------------------------------------------------------------------------

insert into public.event_categories (name, description) values
  ('concert',    'Live music concerts'),
  ('conference', 'Technology and business conferences'),
  ('sports',     'Sporting events'),
  ('theatre',    'Theatre and stage shows'),
  ('other',      'Everything else')
on conflict (name) do update set description = excluded.description;

-- -----------------------------------------------------------------------------
-- 3. Events (relative dates keep the seed useful over time)
-- -----------------------------------------------------------------------------

insert into public.events
  (id, event_code, name, venue, category, starts_at,
   ticket_price, total_seats, available_seats, created_by)
values
  ('10000000-0000-0000-0000-000000000001', 'INC-SUMMIT-2026',
   'Incubyte Tech Summit', 'Mumbai Convention Centre', 'conference',
   now() + interval '30 days', 1499.00, 200, 200,
   '00000000-0000-0000-0000-000000000001'),

  ('10000000-0000-0000-0000-000000000002', 'ROCK-NIGHT-2026',
   'Monsoon Rock Night', 'Bandra Open Air Arena', 'concert',
   now() + interval '14 days', 999.00, 120, 120,
   '00000000-0000-0000-0000-000000000001'),

  -- Sold-out example for the disabled Book button / insufficient-seats tests.
  ('10000000-0000-0000-0000-000000000003', 'DERBY-FINAL-2026',
   'City Derby Final', 'Wankhede Stadium', 'sports',
   now() + interval '45 days', 750.00, 50, 0,
   '00000000-0000-0000-0000-000000000001'),

  -- Started event: cannot be booked; its demo booking cannot be cancelled.
  ('10000000-0000-0000-0000-000000000004', 'PAST-CONCERT-2025',
   'Retro Night (Past)', 'Old Town Hall', 'concert',
   now() - interval '10 days', 499.00, 100, 95,
   '00000000-0000-0000-0000-000000000001'),

  ('10000000-0000-0000-0000-000000000005', 'THEATRE-GALA-2026',
   'Spring Theatre Gala', 'National Theatre', 'theatre',
   now() + interval '60 days', 1299.00, 80, 80,
   '00000000-0000-0000-0000-000000000001')
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 4. Demo bookings (real rows, not mocks) and derived seat reconciliation
-- -----------------------------------------------------------------------------

insert into public.bookings
  (id, user_id, event_id, tickets, unit_price, total_price, status)
values
  ('20000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000002',
   '10000000-0000-0000-0000-000000000001',
   2, 1499.00, 2998.00, 'confirmed'),

  ('20000000-0000-0000-0000-000000000002',
   '00000000-0000-0000-0000-000000000002',
   '10000000-0000-0000-0000-000000000004',
   5, 499.00, 2495.00, 'confirmed')
on conflict (id) do nothing;

-- Keep inventory consistent with confirmed bookings after repeated seed runs.
-- Note: the sold-out event (...003) is intentionally NOT reconciled here.
update public.events e
   set available_seats = e.total_seats - coalesce((
         select sum(b.tickets)
           from public.bookings b
          where b.event_id = e.id and b.status = 'confirmed'), 0)
 where e.id in ('10000000-0000-0000-0000-000000000001',
                '10000000-0000-0000-0000-000000000004');

-- =============================================================================
-- END OF SEED
-- Demo accounts (local dev only):
--   admin@incubyte.test / Admin@12345  -> role admin
--   user@incubyte.test  / User@12345   -> role user
-- Change or delete these users before exposing the project to the internet.
-- =============================================================================
