-- Ensemblr migration 0002
-- Run after 0001_initial_schema.sql in the Supabase SQL Editor.
--
-- What this changes:
--   * Students get username + password accounts created by their director (no email needed).
--   * Public sign-ups become teacher (director) accounts. The role is read only from
--     app_metadata, which browsers cannot write, so users cannot pick their own role.
--   * The dormant recordings table and student-recordings bucket are removed.

-- 1. Usernames for student accounts -------------------------------------------
alter table public.profiles add column if not exists username text;
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z0-9][a-z0-9_.-]{2,29}$');
create unique index if not exists profiles_username_key
  on public.profiles (lower(username)) where username is not null;

-- 2. Account creation trigger ------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  assigned_role public.app_role;
begin
  -- app_metadata is writable only by the server (service role / Auth admin API).
  -- Students are created by /api/students with app_metadata.role = 'student'.
  -- Anything else (public sign-up) becomes a teacher account.
  assigned_role := case
    when new.raw_app_meta_data->>'role' = 'student' then 'student'::public.app_role
    else 'director'::public.app_role
  end;

  insert into public.profiles (id, full_name, role, username)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    assigned_role,
    nullif(lower(new.raw_user_meta_data->>'username'), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- 3. Remove dormant recording storage (no AI analysis in this build) ----------
drop policy if exists "student uploads own recording files" on storage.objects;
drop policy if exists "student reads own recording files" on storage.objects;
drop table if exists public.recordings;

-- Supabase blocks direct SQL deletes from storage tables when files exist.
-- If the bucket is empty this removes it; otherwise empty it in the Storage dashboard first.
do $$ begin
  delete from storage.buckets where id = 'student-recordings';
exception when others then
  raise notice 'student-recordings bucket not removed: %. Empty it in the Storage dashboard, then delete it.', sqlerrm;
end $$;

-- 4. Query support for the director dashboard ----------------------------------
create index if not exists practice_sessions_ensemble_started_idx
  on public.practice_sessions (ensemble_id, started_at desc);
