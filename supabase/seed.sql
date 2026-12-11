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
