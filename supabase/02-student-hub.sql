-- Ensemblr student hub upgrade. Run in the Supabase SQL Editor AFTER schema.sql.
-- Safe to run more than once, and safe on a project that already has data.
--
-- Adds: session notes, the student's local practice date, daily goals and practice plans,
-- repertoire (piece + passage checklist), and a private practice journal.

alter table public.practice_sessions add column if not exists note text not null default '';
alter table public.practice_sessions add column if not exists local_date date;

-- Per-student settings. Directors can read these; only the student can change them.
create table if not exists public.student_settings (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  daily_goal_minutes integer not null default 75 check (daily_goal_minutes between 5 and 300),
  practice_plan jsonb not null default '[]'::jsonb,
  piece jsonb not null default '{}'::jsonb,
  passages jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Private journal. Directors cannot read it.
create table if not exists public.practice_notes (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  category text not null default 'General',
  body text not null check (char_length(body) <= 5000),
  created_at timestamptz not null default now()
);
create index if not exists practice_notes_student_idx on public.practice_notes (student_id, created_at desc);

alter table public.student_settings enable row level security;
alter table public.practice_notes enable row level security;

drop policy if exists "settings: students manage own" on public.student_settings;
create policy "settings: students manage own" on public.student_settings for all to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());

drop policy if exists "settings: directors read their students" on public.student_settings;
create policy "settings: directors read their students" on public.student_settings for select to authenticated
  using (exists (select 1 from public.ensemble_members m join public.ensembles e on e.id = m.ensemble_id
                 where m.student_id = student_settings.student_id and e.director_id = auth.uid()));

drop policy if exists "notes: students manage own" on public.practice_notes;
create policy "notes: students manage own" on public.practice_notes for all to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());

-- Students can delete their own unfinished sessions (used when a session is too short to save).
drop policy if exists "practice: students delete own" on public.practice_sessions;
create policy "practice: students delete own" on public.practice_sessions for delete to authenticated
  using (student_id = auth.uid());

-- Table privileges for the new tables (see the note at the bottom of schema.sql).
grant all on all tables in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
