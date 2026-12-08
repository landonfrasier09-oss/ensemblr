-- Ensemblr migration 0003: fix account roles for teacher accounts created before 0002.
-- Safe to run whether or not 0002 has already been run. Run in the Supabase SQL Editor.
--
-- Background: the original sign-up page saved role = 'director' in the account's
-- user metadata, but the trigger always created a 'student' profile. Teachers who
-- signed up before the fix were therefore treated as students and sent to the practice tab.

-- 1. Username support (same as 0002, idempotent) -----------------------------
alter table public.profiles add column if not exists username text;
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z0-9][a-z0-9_.-]{2,29}$');
create unique index if not exists profiles_username_key
  on public.profiles (lower(username)) where username is not null;

-- 2. Account creation trigger (same as 0002) ---------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  assigned_role public.app_role;
begin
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

-- 3. Create any missing profile rows for existing auth users -----------------
insert into public.profiles (id, full_name, role, username)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'full_name', ''),
  case
    when u.raw_app_meta_data->>'role' = 'student' then 'student'::public.app_role
    when exists (select 1 from public.ensemble_members m where m.student_id = u.id) then 'student'::public.app_role
    else 'director'::public.app_role
  end,
  nullif(lower(u.raw_user_meta_data->>'username'), '')
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

-- 4. Promote teacher accounts that were created as students ------------------
-- Matches accounts that signed up through the original form (metadata role = 'director')
-- but were given the student role, and that are not enrolled in any ensemble.
-- Student accounts are never changed: they are either created with app_metadata role 'student'
-- or are enrolled in an ensemble.
update public.profiles p
set role = 'director', updated_at = now()
from auth.users u
where u.id = p.id
  and p.role = 'student'
  and coalesce(u.raw_app_meta_data->>'role', '') <> 'student'
  and coalesce(u.raw_user_meta_data->>'role', '') = 'director'
  and not exists (select 1 from public.ensemble_members m where m.student_id = p.id);

-- Check the result: directors should be listed here.
-- select p.id, u.email, p.role from public.profiles p join auth.users u on u.id = p.id order by p.role;
