# Ensemblr

A fresh Next.js + Supabase foundation for an ensemble practice platform.

## 1. Requirements
- Node.js 20.9+
- npm
- A Supabase project

## 2. Configure Supabase
In your Supabase dashboard, open **Project Settings → API Keys** and copy:
- Project URL
- Publishable key (or legacy anon key)

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_KEY
```

Never put a service-role key in a `NEXT_PUBLIC_` variable or commit it to Git.

## 3. Create database tables
Open **SQL Editor** in Supabase and run `supabase/migrations/0001_initial_schema.sql`.

Important: the schema intentionally creates new signups as `student`, not `director`. Before public launch, configure a trusted director provisioning process. Do not allow users to self-select an elevated role from browser metadata. For initial development, grant the first director role through the Supabase SQL Editor after verifying their auth user:

```sql
update public.profiles
set role = 'director'
where id = 'AUTH_USER_UUID';
```

Then create an ensemble record for that director. The first trusted setup flow will automate this safely.

## 4. Run locally

```bash
npm install
cp .env.example .env.local
# Edit .env.local with your project URL and publishable key
npm run dev
```

Open http://localhost:3000.

## 5. Current scope
Implemented in this build:
- Dark/purple landing page and authenticated director/student workspaces
- Supabase SSR authentication and session refresh
- Director-managed student email invitations using the server-side Supabase Admin API
- Ensemble creation and student assignment, with optional section assignment
- Student practice timer with start/stop tracking and session history
- Director live practice feed using Supabase Realtime
- Row-level security for profiles, ensembles, memberships, and practice sessions
- Private recording bucket is provisioned but no recording or audio-analysis workflow is exposed

### Student invitations
Add `SUPABASE_SERVICE_ROLE_KEY` to `.env.local` and deployment server secrets only. Never use a `NEXT_PUBLIC_` prefix, expose it in browser code, or commit it. Directors must already have `profiles.role = 'director'`. A director creates an ensemble, then invites students by email from the dashboard. Supabase sends the invite email; the account receives the student role and is linked to the ensemble. Configure Supabase Auth **Site URL** and **Redirect URLs** for your app before testing invitations.

### Live practice tracking
Students start and end a timer from `/dashboard/practice`. Session start/end timestamps, activity label, and duration are stored in `practice_sessions`. Directors see session updates live. This is self-reported practice time, not verified playing time. Ensure `practice_sessions` is included in the `supabase_realtime` publication.

## Security and privacy
This is a development foundation, not a production deployment. Test RLS with separate director and student accounts before loading real student data. The service-role key is highly privileged and must remain server-only. Practice tracking stores activity labels and timestamps only; it does not capture audio. No AI music analysis or AI feedback feature is included. Before using this with minors, obtain appropriate school/guardian authorization and establish access, retention, and deletion procedures. The recording bucket is dormant and should not be used until those workflows are reviewed.

## 6. Deploy
Push this project to a private GitHub repository and import it into Vercel. Add the same two public Supabase environment variables in Vercel project settings. Run the SQL migration against the intended Supabase project before inviting users.
