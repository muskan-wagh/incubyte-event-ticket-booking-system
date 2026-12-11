-- Safe reset of ONLY the objects created by this assessment.
-- Does NOT touch your existing public.profiles table or any other app data.
-- Run this in the Supabase SQL Editor before re-running setup-all.sql if a
-- previous setup attempt partially succeeded.

drop trigger if exists on_auth_user_created on auth.users;
drop view if exists public.event_listings;

drop table if exists public.bookings cascade;
drop table if exists public.events cascade;
drop table if exists public.event_categories cascade;
drop table if exists public.incubyte_profiles cascade;

drop function if exists public.book_tickets(uuid, uuid, integer) cascade;
drop function if exists public.cancel_booking(uuid, uuid) cascade;
drop function if exists public.add_seats(uuid, uuid, integer) cascade;
drop function if exists public.admin_create_event(uuid, text, text, text, text, timestamptz, numeric, integer) cascade;
drop function if exists public.admin_update_event(uuid, uuid, jsonb) cascade;
drop function if exists public.admin_archive_event(uuid, uuid) cascade;
drop function if exists public.is_admin(uuid) cascade;
drop function if exists public.prevent_role_self_assignment() cascade;
drop function if exists public.set_updated_at() cascade;
drop function if exists public.handle_new_user() cascade;
