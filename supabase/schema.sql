-- ============================================================================
-- ClassRescue — Supabase Postgres Schema, Seed Data & RLS Policies
-- ============================================================================
-- Safe to re-run (idempotent). Execute in the Supabase SQL Editor or via CLI /
-- Supabase MCP (`execute_sql`).
--
-- Security & Best-Practice Notes:
--   • RLS is enabled on EVERY table in the exposed `public` schema.
--   • All policies use explicit `TO authenticated` / `TO anon` clauses
--     (never deprecated `auth.role()`).
--   • Ownership checks wrap `(select auth.uid())` so Postgres evaluates it
--     once per statement instead of once per row.
--   • All UPDATE policies specify both `USING` and `WITH CHECK`.
--   • Helper trigger functions live in the unexposed `private` schema with
--     `search_path = ''` and revoked execute grants.
--   • Seed tables (`periods`, `seed_timetable_slots`, `seed_free_resources`)
--     are strictly read-only for client roles.
--   • No `user_metadata` claim is ever used in authorization or RLS logic.
-- ============================================================================

-- Ensure private helper schema exists (not exposed via Data API)
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Extensions
create extension if not exists pgcrypto;

-- ============================================================================
-- 1. UTILITY TRIGGER FUNCTIONS (private schema)
-- ============================================================================

create or replace function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke execute on function private.set_updated_at() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.set_updated_at() to authenticated;

-- Automatically create a coordinator profile row when a new Auth user signs up.
-- Note: `raw_user_meta_data` is used ONLY for the display name, never for authz.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
             nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
             split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

-- ============================================================================
-- 2. REFERENCE & SEED TABLES (Read-only for clients)
-- ============================================================================

-- College periods (P1–P3)
create table if not exists public.periods (
  id text primary key check (id in ('P1', 'P2', 'P3')),
  label text not null,
  from_time text not null check (from_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  to_time text not null check (to_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  sort_order smallint not null unique,
  constraint periods_time_order_chk check (from_time < to_time)
);

-- Default seed timetable (matches BASE_TIMETABLE in src/lib/data.ts)
create table if not exists public.seed_timetable_slots (
  id text primary key,
  period_id text not null references public.periods(id) on delete restrict,
  class_name text not null check (char_length(btrim(class_name)) between 1 and 40),
  subject text not null check (char_length(btrim(subject)) between 1 and 80),
  session_type text not null check (session_type in ('lecture', 'lab')),
  teacher text not null check (char_length(btrim(teacher)) between 1 and 80),
  room text not null check (char_length(btrim(room)) between 1 and 60)
);

create index if not exists seed_timetable_slots_period_id_idx
  on public.seed_timetable_slots (period_id);

-- Default strict free-resource windows (matches FREE_RESOURCES in src/lib/data.ts)
create table if not exists public.seed_free_resources (
  id text primary key,
  kind text not null check (kind in ('teacher', 'room')),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  room_type text check (room_type in ('classroom', 'lab')),
  from_time text not null check (from_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  to_time text not null check (to_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  constraint seed_free_resources_time_order_chk check (from_time < to_time),
  constraint seed_free_resources_room_type_chk check (
    (kind = 'room' and room_type is not null) or
    (kind = 'teacher' and room_type is null)
  ),
  constraint seed_free_resources_unique_window unique (kind, name, from_time, to_time)
);

-- ============================================================================
-- 3. USER-OWNED APPLICATION TABLES (Strictly isolated per coordinator)
-- ============================================================================

-- Coordinator profile (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  email text not null default '' check (char_length(email) <= 254),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- Auth trigger to populate public.profiles on signup
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Live & base timetable slots per coordinator (matches TimetableSlot in src/lib/types.ts)
create table if not exists public.timetable_slots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slot_key text not null check (char_length(btrim(slot_key)) between 1 and 80),
  class_name text not null check (char_length(btrim(class_name)) between 1 and 40),
  subject text not null check (char_length(btrim(subject)) between 1 and 80),
  session_type text not null check (session_type in ('lecture', 'lab')),
  -- Current assignment
  period_id text not null references public.periods(id) on delete restrict,
  teacher text not null check (char_length(btrim(teacher)) between 1 and 80),
  room text not null check (char_length(btrim(room)) between 1 and 60),
  -- Original (base / seed) assignment
  original_period_id text not null references public.periods(id) on delete restrict,
  original_teacher text not null check (char_length(btrim(original_teacher)) between 1 and 80),
  original_room text not null check (char_length(btrim(original_room)) between 1 and 60),
  -- Previous assignment (for struck-through diff UI)
  previous_period_id text references public.periods(id) on delete set null,
  previous_teacher text,
  previous_room text,
  -- Status & engine metadata
  status text not null default 'unchanged'
    check (status in ('unchanged', 'changed', 'moved', 'unresolved')),
  unresolved_reason text,
  needs_approval boolean not null default false,
  has_fix boolean not null default false,
  teacher_is_replacement boolean not null default false,
  room_is_replacement boolean not null default false,
  explanation text,
  rejected_candidates jsonb not null default '[]'::jsonb
    check (jsonb_typeof(rejected_candidates) = 'array'),
  fix_step integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint timetable_slots_user_slot_key_uniq unique (user_id, slot_key)
);

create index if not exists timetable_slots_user_id_idx
  on public.timetable_slots (user_id);
create index if not exists timetable_slots_user_period_idx
  on public.timetable_slots (user_id, period_id);
create index if not exists timetable_slots_period_id_idx
  on public.timetable_slots (period_id);
create index if not exists timetable_slots_original_period_id_idx
  on public.timetable_slots (original_period_id);
create index if not exists timetable_slots_previous_period_id_idx
  on public.timetable_slots (previous_period_id);

drop trigger if exists timetable_slots_set_updated_at on public.timetable_slots;
create trigger timetable_slots_set_updated_at
  before update on public.timetable_slots
  for each row execute function private.set_updated_at();

-- Per-coordinator free resources (matches FreeResource in src/lib/types.ts)
create table if not exists public.free_resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('teacher', 'room')),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  room_type text check (room_type in ('classroom', 'lab')),
  from_time text not null check (from_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  to_time text not null check (to_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  created_at timestamptz not null default now(),
  constraint free_resources_time_order_chk check (from_time < to_time),
  constraint free_resources_room_type_chk check (
    (kind = 'room' and room_type is not null) or
    (kind = 'teacher' and room_type is null)
  ),
  constraint free_resources_user_unique unique (user_id, kind, name, from_time, to_time)
);

create index if not exists free_resources_user_id_idx
  on public.free_resources (user_id);

-- Disruption history log (matches HistoryEntry in src/lib/types.ts)
create table if not exists public.disruption_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  step integer not null check (step >= 1),
  original_message text not null check (char_length(original_message) between 1 and 300),
  disruptions jsonb not null default '[]'::jsonb
    check (jsonb_typeof(disruptions) = 'array'),
  parse_source text not null check (parse_source in ('ai', 'regex')),
  summary text not null default '',
  affected_count integer not null default 0 check (affected_count >= 0),
  fixed_count integer not null default 0 check (fixed_count >= 0),
  moved_count integer not null default 0 check (moved_count >= 0),
  unresolved_count integer not null default 0 check (unresolved_count >= 0),
  created_at timestamptz not null default now(),
  constraint disruption_history_user_step_uniq unique (user_id, step)
);

create index if not exists disruption_history_user_id_step_idx
  on public.disruption_history (user_id, step desc);

-- Active disruptions (matches Disruption in src/lib/types.ts)
create table if not exists public.disruptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  history_id uuid references public.disruption_history(id) on delete set null,
  resource_type text not null check (resource_type in ('teacher', 'room')),
  resource_name text not null check (char_length(btrim(resource_name)) between 1 and 80),
  from_time text not null check (from_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  to_time text not null check (to_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  created_at timestamptz not null default now(),
  constraint disruptions_time_order_chk check (from_time < to_time),
  constraint disruptions_user_unique unique (user_id, resource_type, resource_name, from_time, to_time)
);

create index if not exists disruptions_user_id_idx
  on public.disruptions (user_id);
create index if not exists disruptions_history_id_idx
  on public.disruptions (history_id);

-- Applied student notices (matches StudentNotice in src/lib/types.ts)
create table if not exists public.student_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slot_key text not null check (char_length(btrim(slot_key)) between 1 and 80),
  class_name text not null check (char_length(btrim(class_name)) between 1 and 40),
  subject text not null check (char_length(btrim(subject)) between 1 and 80),
  status text not null check (status in ('changed', 'moved', 'unresolved')),
  notice_text text not null check (char_length(notice_text) between 1 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_notices_user_slot_key_uniq unique (user_id, slot_key)
);

create index if not exists student_notices_user_id_idx
  on public.student_notices (user_id);

drop trigger if exists student_notices_set_updated_at on public.student_notices;
create trigger student_notices_set_updated_at
  before update on public.student_notices
  for each row execute function private.set_updated_at();

-- Undo stack snapshots (matches PersistedSnapshot in src/lib/types.ts)
create table if not exists public.timetable_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz not null default now()
);

create index if not exists timetable_snapshots_user_created_idx
  on public.timetable_snapshots (user_id, created_at desc);

-- Full-state JSON sync table (kept for direct AppState persistence compatibility)
create table if not exists public.coordinator_timetables (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  updated_at timestamptz not null default now()
);

drop trigger if exists coordinator_timetables_set_updated_at on public.coordinator_timetables;
create trigger coordinator_timetables_set_updated_at
  before update on public.coordinator_timetables
  for each row execute function private.set_updated_at();

-- ============================================================================
-- 4. SEED DATA (Exact ClassRescue seed values from src/lib/data.ts)
-- ============================================================================

insert into public.periods (id, label, from_time, to_time, sort_order) values
  ('P1', 'P1', '10:00', '11:00', 1),
  ('P2', 'P2', '11:00', '12:00', 2),
  ('P3', 'P3', '12:00', '13:00', 3)
on conflict (id) do update set
  label = excluded.label,
  from_time = excluded.from_time,
  to_time = excluded.to_time,
  sort_order = excluded.sort_order;

insert into public.seed_timetable_slots
  (id, period_id, class_name, subject, session_type, teacher, room) values
  ('slot-sya-dsa-p1',   'P1', 'SY-A', 'DSA',      'lecture', 'Patil',    '301'),
  ('slot-sya-dbms-p2',  'P2', 'SY-A', 'DBMS Lab', 'lab',     'Kulkarni', 'Lab 2'),
  ('slot-syb-dsa-p2',   'P2', 'SY-B', 'DSA',      'lecture', 'Patil',    '302'),
  ('slot-syb-maths-p3', 'P3', 'SY-B', 'Maths',    'lecture', 'Joshi',    '302')
on conflict (id) do update set
  period_id = excluded.period_id,
  class_name = excluded.class_name,
  subject = excluded.subject,
  session_type = excluded.session_type,
  teacher = excluded.teacher,
  room = excluded.room;

insert into public.seed_free_resources
  (id, kind, name, room_type, from_time, to_time) values
  ('free-teacher-joshi',    'teacher', 'Joshi',    null,        '10:00', '12:00'),
  ('free-teacher-deshmukh', 'teacher', 'Deshmukh', null,        '11:00', '13:00'),
  ('free-teacher-kulkarni', 'teacher', 'Kulkarni', null,        '12:00', '13:00'),
  ('free-room-303',         'room',    '303',      'classroom', '10:00', '13:00'),
  ('free-room-lab-1',       'room',    'Lab 1',    'lab',       '12:00', '13:00')
on conflict (id) do update set
  kind = excluded.kind,
  name = excluded.name,
  room_type = excluded.room_type,
  from_time = excluded.from_time,
  to_time = excluded.to_time;

-- ============================================================================
-- 5. RPC HELPER: Seed/Reset the current authenticated coordinator's workspace
-- ============================================================================
-- Uses SECURITY INVOKER so RLS policies are strictly enforced on every query.
create or replace function public.seed_my_timetable()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Authentication required to seed timetable';
  end if;

  -- Clear current user's live data
  delete from public.student_notices where user_id = v_uid;
  delete from public.disruptions where user_id = v_uid;
  delete from public.disruption_history where user_id = v_uid;
  delete from public.timetable_snapshots where user_id = v_uid;
  delete from public.timetable_slots where user_id = v_uid;
  delete from public.free_resources where user_id = v_uid;

  -- Copy exact seed timetable
  insert into public.timetable_slots (
    user_id, slot_key, class_name, subject, session_type,
    period_id, teacher, room,
    original_period_id, original_teacher, original_room,
    status
  )
  select
    v_uid, s.id, s.class_name, s.subject, s.session_type,
    s.period_id, s.teacher, s.room,
    s.period_id, s.teacher, s.room,
    'unchanged'
  from public.seed_timetable_slots s;

  -- Copy exact seed free resources
  insert into public.free_resources (
    user_id, kind, name, room_type, from_time, to_time
  )
  select
    v_uid, r.kind, r.name, r.room_type, r.from_time, r.to_time
  from public.seed_free_resources r;
end;
$$;

revoke execute on function public.seed_my_timetable() from public, anon;
grant execute on function public.seed_my_timetable() to authenticated;

-- ============================================================================
-- 6. GRANTS & ROW LEVEL SECURITY (RLS)
-- ============================================================================

-- Enable RLS on ALL public tables
alter table public.periods enable row level security;
alter table public.seed_timetable_slots enable row level security;
alter table public.seed_free_resources enable row level security;
alter table public.profiles enable row level security;
alter table public.timetable_slots enable row level security;
alter table public.free_resources enable row level security;
alter table public.disruption_history enable row level security;
alter table public.disruptions enable row level security;
alter table public.student_notices enable row level security;
alter table public.timetable_snapshots enable row level security;
alter table public.coordinator_timetables enable row level security;

-- Revoke broad defaults, then grant explicit least-privilege access
revoke all on table public.periods from anon, authenticated;
revoke all on table public.seed_timetable_slots from anon, authenticated;
revoke all on table public.seed_free_resources from anon, authenticated;
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.timetable_slots from anon, authenticated;
revoke all on table public.free_resources from anon, authenticated;
revoke all on table public.disruption_history from anon, authenticated;
revoke all on table public.disruptions from anon, authenticated;
revoke all on table public.student_notices from anon, authenticated;
revoke all on table public.timetable_snapshots from anon, authenticated;
revoke all on table public.coordinator_timetables from anon, authenticated;

-- Reference seed tables: read-only for both anon & authenticated
grant select on table public.periods to anon, authenticated;
grant select on table public.seed_timetable_slots to anon, authenticated;
grant select on table public.seed_free_resources to anon, authenticated;

-- User-owned tables: CRUD strictly for authenticated role (filtered by RLS)
grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.timetable_slots to authenticated;
grant select, insert, update, delete on table public.free_resources to authenticated;
grant select, insert, update, delete on table public.disruption_history to authenticated;
grant select, insert, update, delete on table public.disruptions to authenticated;
grant select, insert, update, delete on table public.student_notices to authenticated;
grant select, insert, update, delete on table public.timetable_snapshots to authenticated;
grant select, insert, update, delete on table public.coordinator_timetables to authenticated;

-- ----- Policies: Reference seed tables (read-only) -----
drop policy if exists "Public can read periods" on public.periods;
create policy "Public can read periods"
  on public.periods for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read seed timetable slots" on public.seed_timetable_slots;
create policy "Public can read seed timetable slots"
  on public.seed_timetable_slots for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read seed free resources" on public.seed_free_resources;
create policy "Public can read seed free resources"
  on public.seed_free_resources for select
  to anon, authenticated
  using (true);

-- Backfill existing auth.users into public.profiles (safe to re-run)
insert into public.profiles (id, full_name, email)
select
  u.id,
  coalesce(nullif(btrim(u.raw_user_meta_data ->> 'name'), ''),
           nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
           split_part(coalesce(u.email, ''), '@', 1)),
  coalesce(u.email, '')
from auth.users u
on conflict (id) do nothing;

-- Enable Supabase Realtime on public.profiles (idempotent)
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;
end;
$$;

-- ----- Policies: profiles -----
-- Any logged-in user can view profiles (email + created_at) for the Users panel
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "logged in can view" on public.profiles;
create policy "logged in can view"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles for delete
  to authenticated
  using ((select auth.uid()) = id);

-- ----- Policies: timetable_slots -----
drop policy if exists "Coordinators can view own timetable slots" on public.timetable_slots;
create policy "Coordinators can view own timetable slots"
  on public.timetable_slots for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can insert own timetable slots" on public.timetable_slots;
create policy "Coordinators can insert own timetable slots"
  on public.timetable_slots for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can update own timetable slots" on public.timetable_slots;
create policy "Coordinators can update own timetable slots"
  on public.timetable_slots for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can delete own timetable slots" on public.timetable_slots;
create policy "Coordinators can delete own timetable slots"
  on public.timetable_slots for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----- Policies: free_resources -----
drop policy if exists "Coordinators can view own free resources" on public.free_resources;
create policy "Coordinators can view own free resources"
  on public.free_resources for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can insert own free resources" on public.free_resources;
create policy "Coordinators can insert own free resources"
  on public.free_resources for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can update own free resources" on public.free_resources;
create policy "Coordinators can update own free resources"
  on public.free_resources for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can delete own free resources" on public.free_resources;
create policy "Coordinators can delete own free resources"
  on public.free_resources for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----- Policies: disruption_history -----
drop policy if exists "Coordinators can view own disruption history" on public.disruption_history;
create policy "Coordinators can view own disruption history"
  on public.disruption_history for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can insert own disruption history" on public.disruption_history;
create policy "Coordinators can insert own disruption history"
  on public.disruption_history for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can update own disruption history" on public.disruption_history;
create policy "Coordinators can update own disruption history"
  on public.disruption_history for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can delete own disruption history" on public.disruption_history;
create policy "Coordinators can delete own disruption history"
  on public.disruption_history for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----- Policies: disruptions -----
drop policy if exists "Coordinators can view own disruptions" on public.disruptions;
create policy "Coordinators can view own disruptions"
  on public.disruptions for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can insert own disruptions" on public.disruptions;
create policy "Coordinators can insert own disruptions"
  on public.disruptions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can update own disruptions" on public.disruptions;
create policy "Coordinators can update own disruptions"
  on public.disruptions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can delete own disruptions" on public.disruptions;
create policy "Coordinators can delete own disruptions"
  on public.disruptions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----- Policies: student_notices -----
drop policy if exists "Coordinators can view own student notices" on public.student_notices;
create policy "Coordinators can view own student notices"
  on public.student_notices for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can insert own student notices" on public.student_notices;
create policy "Coordinators can insert own student notices"
  on public.student_notices for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can update own student notices" on public.student_notices;
create policy "Coordinators can update own student notices"
  on public.student_notices for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can delete own student notices" on public.student_notices;
create policy "Coordinators can delete own student notices"
  on public.student_notices for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----- Policies: timetable_snapshots -----
drop policy if exists "Coordinators can view own timetable snapshots" on public.timetable_snapshots;
create policy "Coordinators can view own timetable snapshots"
  on public.timetable_snapshots for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can insert own timetable snapshots" on public.timetable_snapshots;
create policy "Coordinators can insert own timetable snapshots"
  on public.timetable_snapshots for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can update own timetable snapshots" on public.timetable_snapshots;
create policy "Coordinators can update own timetable snapshots"
  on public.timetable_snapshots for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can delete own timetable snapshots" on public.timetable_snapshots;
create policy "Coordinators can delete own timetable snapshots"
  on public.timetable_snapshots for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----- Policies: coordinator_timetables -----
drop policy if exists "Coordinators can view own timetable" on public.coordinator_timetables;
create policy "Coordinators can view own timetable"
  on public.coordinator_timetables for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can insert own timetable" on public.coordinator_timetables;
create policy "Coordinators can insert own timetable"
  on public.coordinator_timetables for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can update own timetable" on public.coordinator_timetables;
create policy "Coordinators can update own timetable"
  on public.coordinator_timetables for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Coordinators can delete own timetable" on public.coordinator_timetables;
create policy "Coordinators can delete own timetable"
  on public.coordinator_timetables for delete
  to authenticated
  using ((select auth.uid()) = user_id);
