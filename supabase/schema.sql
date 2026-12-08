-- Ensemblr schema. Run this ONCE in a NEW, empty Supabase project (SQL Editor → New query).
-- Roles are stored on public.profiles and set by the server, not by database triggers.

create extension if not exists pgcrypto;

create type public.app_role as enum ('director', 'student');
create type public.membership_status as enum ('active', 'inactive');

-- One profile per auth user. The server creates it (see src/lib/auth.ts and src/app/api/students).
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  username text check (username is null or username ~ '^[a-z0-9][a-z0-9_.-]{2,29}$'),
  role public.app_role not null,
  created_at timestamptz not null default now()
);
create unique index profiles_username_key on public.profiles (lower(username)) where username is not null;

create table public.ensembles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  director_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.sections (
  id uuid primary key default gen_random_uuid(),
  ensemble_id uuid not null references public.ensembles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (ensemble_id, name)
);

create table public.ensemble_members (
  id uuid primary key default gen_random_uuid(),
  ensemble_id uuid not null references public.ensembles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  section_id uuid references public.sections(id) on delete set null,
  status public.membership_status not null default 'active',
  created_at timestamptz not null default now(),
  unique (ensemble_id, student_id)
);

create table public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  ensemble_id uuid not null references public.ensembles(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds integer not null default 0 check (duration_seconds between 0 and 86400),
  activity_name text,
  created_at timestamptz not null default now()
);

create index ensemble_members_student_idx on public.ensemble_members (student_id);
create index practice_sessions_student_idx on public.practice_sessions (student_id, started_at desc);
create index practice_sessions_ensemble_idx on public.practice_sessions (ensemble_id, started_at desc);

-- Security helpers. SECURITY DEFINER avoids recursive policy checks.
create or replace function public.is_director()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'director') $$;

create or replace function public.is_ensemble_director(target uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.ensembles e where e.id = target and e.director_id = auth.uid()) $$;

create or replace function public.is_ensemble_member(target uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.ensemble_members m
                     where m.ensemble_id = target and m.student_id = auth.uid() and m.status = 'active') $$;

alter table public.profiles enable row level security;
alter table public.ensembles enable row level security;
alter table public.sections enable row level security;
alter table public.ensemble_members enable row level security;
alter table public.practice_sessions enable row level security;

-- Profiles: see your own; directors see students in their ensembles.
create policy "profiles: read own" on public.profiles for select to authenticated
  using (id = auth.uid());
create policy "profiles: directors read their students" on public.profiles for select to authenticated
  using (exists (select 1 from public.ensemble_members m join public.ensembles e on e.id = m.ensemble_id
                 where m.student_id = profiles.id and e.director_id = auth.uid()));

-- Ensembles
create policy "ensembles: directors manage own" on public.ensembles for all to authenticated
  using (director_id = auth.uid())
  with check (director_id = auth.uid() and public.is_director());
create policy "ensembles: members read" on public.ensembles for select to authenticated
  using (public.is_ensemble_member(id));

-- Sections
create policy "sections: read as director or member" on public.sections for select to authenticated
  using (public.is_ensemble_director(ensemble_id) or public.is_ensemble_member(ensemble_id));
create policy "sections: directors manage" on public.sections for all to authenticated
  using (public.is_ensemble_director(ensemble_id))
  with check (public.is_ensemble_director(ensemble_id));

-- Roster
create policy "members: read own or as director" on public.ensemble_members for select to authenticated
  using (student_id = auth.uid() or public.is_ensemble_director(ensemble_id));
create policy "members: directors manage" on public.ensemble_members for all to authenticated
  using (public.is_ensemble_director(ensemble_id))
  with check (public.is_ensemble_director(ensemble_id));

-- Practice sessions: students write their own; students and directors read.
create policy "practice: students insert own" on public.practice_sessions for insert to authenticated
  with check (student_id = auth.uid() and public.is_ensemble_member(ensemble_id));
create policy "practice: students update own" on public.practice_sessions for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy "practice: read own or as director" on public.practice_sessions for select to authenticated
  using (student_id = auth.uid() or public.is_ensemble_director(ensemble_id));

-- Live feed for the director dashboard
alter publication supabase_realtime add table public.practice_sessions;

-- Table privileges. Newer Supabase projects do not always grant these automatically,
-- which causes "permission denied for table ..." errors. Row-level security above still
-- decides which rows signed-in users can see; the server (service_role) bypasses it.
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
