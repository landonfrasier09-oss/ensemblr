-- Ensemblr initial schema. Review and run in the Supabase SQL Editor.
-- Profiles are created by a trigger; users cannot assign themselves elevated roles.
create extension if not exists pgcrypto;

create type public.app_role as enum ('director','student');
create type public.membership_status as enum ('active','invited','inactive');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role public.app_role not null default 'student',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ensembles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  director_id uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.sections (
  id uuid primary key default gen_random_uuid(),
  ensemble_id uuid not null references public.ensembles(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique(ensemble_id,name)
);

create table public.ensemble_members (
  id uuid primary key default gen_random_uuid(),
  ensemble_id uuid not null references public.ensembles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  section_id uuid references public.sections(id) on delete set null,
  status public.membership_status not null default 'invited',
  created_at timestamptz not null default now(),
  unique(ensemble_id,student_id)
);

create table public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  ensemble_id uuid not null references public.ensembles(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds integer not null default 0 check(duration_seconds between 0 and 86400),
  activity_name text,
  source text not null default 'app' check(source in ('app','manual')),
  created_at timestamptz not null default now()
);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  ensemble_id uuid not null references public.ensembles(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  title text not null,
  description text,
  skill text,
  due_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.assignment_targets (
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  completed_at timestamptz,
  primary key(assignment_id,student_id)
);

create table public.recordings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  ensemble_id uuid not null references public.ensembles(id) on delete cascade,
  storage_path text not null,
  title text,
  consent_verified boolean not null default false,
  retention_until timestamptz,
  created_at timestamptz not null default now()
);


create index ensemble_members_student_idx on public.ensemble_members(student_id);
create index practice_sessions_student_date_idx on public.practice_sessions(student_id,started_at desc);
create index assignments_ensemble_idx on public.assignments(ensemble_id);
create index recordings_student_idx on public.recordings(student_id,created_at desc);

-- Security helper functions. SECURITY DEFINER avoids recursive RLS lookups.
create or replace function public.is_ensemble_director(target_ensemble uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.ensembles e where e.id=target_ensemble and e.director_id=auth.uid()) $$;

create or replace function public.is_ensemble_member(target_ensemble uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.ensemble_members m where m.ensemble_id=target_ensemble and m.student_id=auth.uid() and m.status='active') $$;

create or replace function public.is_director()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='director') $$;

-- Profile creation uses a fixed student role. Director status must be granted through a trusted process.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public
as $$
begin
 insert into public.profiles(id,full_name,role)
 values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),'student')
 on conflict(id) do nothing;
 return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.ensembles enable row level security;
alter table public.sections enable row level security;
alter table public.ensemble_members enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.assignments enable row level security;
alter table public.assignment_targets enable row level security;
alter table public.recordings enable row level security;

-- Profiles: users see their own profile; ensemble directors see their enrolled students.
create policy "profile self read" on public.profiles for select to authenticated using(id=auth.uid());
create policy "director read ensemble student profiles" on public.profiles for select to authenticated using(
 exists(select 1 from public.ensemble_members m join public.ensembles e on e.id=m.ensemble_id where m.student_id=profiles.id and e.director_id=auth.uid())
);
-- Profile edits are intentionally server-managed until column-level update controls are added.

create policy "director manages own ensembles" on public.ensembles for all to authenticated
using(director_id=auth.uid()) with check(director_id=auth.uid() and public.is_director());
create policy "members read their ensembles" on public.ensembles for select to authenticated
using(public.is_ensemble_member(id));

create policy "sections visible to authorized users" on public.sections for select to authenticated
using(public.is_ensemble_director(ensemble_id) or public.is_ensemble_member(ensemble_id));
create policy "directors manage sections" on public.sections for all to authenticated
using(public.is_ensemble_director(ensemble_id)) with check(public.is_ensemble_director(ensemble_id));

create policy "memberships visible to authorized users" on public.ensemble_members for select to authenticated
using(student_id=auth.uid() or public.is_ensemble_director(ensemble_id));
create policy "directors manage memberships" on public.ensemble_members for all to authenticated
using(public.is_ensemble_director(ensemble_id)) with check(public.is_ensemble_director(ensemble_id));

create policy "students insert own practice" on public.practice_sessions for insert to authenticated
with check(student_id=auth.uid() and public.is_ensemble_member(ensemble_id));
create policy "students and directors read practice" on public.practice_sessions for select to authenticated
using(student_id=auth.uid() or public.is_ensemble_director(ensemble_id));
create policy "students update own practice" on public.practice_sessions for update to authenticated
using(student_id=auth.uid() and public.is_ensemble_member(ensemble_id)) with check(student_id=auth.uid() and public.is_ensemble_member(ensemble_id));

create policy "authorized users read assignments" on public.assignments for select to authenticated
using(public.is_ensemble_director(ensemble_id) or public.is_ensemble_member(ensemble_id));
create policy "directors manage assignments" on public.assignments for all to authenticated
using(public.is_ensemble_director(ensemble_id)) with check(public.is_ensemble_director(ensemble_id));

create policy "targets visible to student or director" on public.assignment_targets for select to authenticated
using(student_id=auth.uid() or exists(select 1 from public.assignments a where a.id=assignment_id and public.is_ensemble_director(a.ensemble_id)));
create policy "directors manage targets" on public.assignment_targets for all to authenticated
using(exists(select 1 from public.assignments a where a.id=assignment_id and public.is_ensemble_director(a.ensemble_id)))
with check(exists(select 1 from public.assignments a where a.id=assignment_id and public.is_ensemble_director(a.ensemble_id)));
create policy "students update own target completion" on public.assignment_targets for update to authenticated
using(student_id=auth.uid()) with check(student_id=auth.uid());

create policy "recordings student and director read" on public.recordings for select to authenticated
using(student_id=auth.uid() or public.is_ensemble_director(ensemble_id));
create policy "students add own consented recording metadata" on public.recordings for insert to authenticated
with check(student_id=auth.uid() and consent_verified=true and public.is_ensemble_member(ensemble_id));


-- Storage bucket is private. Policies scope files to the student's own UUID folder.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('student-recordings','student-recordings',false,15728640,array['audio/mpeg','audio/mp4','audio/wav','audio/webm','audio/ogg'])
on conflict(id) do nothing;

create policy "student uploads own recording files" on storage.objects for insert to authenticated
with check(bucket_id='student-recordings' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "student reads own recording files" on storage.objects for select to authenticated
using(bucket_id='student-recordings' and (storage.foldername(name))[1]=auth.uid()::text);

-- Enable database change events for live director practice dashboards.
do $$ begin
  alter publication supabase_realtime add table public.practice_sessions;
exception when duplicate_object then null; when undefined_object then null; end $$;
