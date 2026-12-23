-- ============================================================================
-- Profiles + Realtime migration (safe to run even if schema.sql already ran)
-- ============================================================================
-- Uses `private` schema for the SECURITY DEFINER trigger function so it is
-- never exposed as a public RPC endpoint via PostgREST.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
grant select on public.profiles to authenticated;

drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "logged in can view" on public.profiles;
create policy "logged in can view"
  on public.profiles for select
  to authenticated
  using (true);

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Backfill existing auth.users rows idempotently
insert into public.profiles (id, email)
select id, coalesce(email, '') from auth.users
on conflict (id) do nothing;

-- Enable Realtime updates on public.profiles idempotently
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

-- Note: For timetable_slots and disruptions, keep least-privilege policies for
-- authenticated users with `(select auth.uid()) = user_id` (see schema.sql).
-- Do NOT grant UPDATE/INSERT to `anon`.
