# Ensemblr

Ensemblr is a practice platform for school music ensembles. Directors (teachers) create student accounts, see how much their students practice each week, and get a short list of suggested check-ins. Students get a practice tab with a timer and a metronome, and their practice time feeds into the director's dashboard.

The goal is to give directors a clear, low-effort picture of individual and ensemble progress, and to give students simple tools for organized daily practice.

> **Status:** early development. The core account, roster, and practice-tracking flows are built. Several planned features from the original spec are not built yet. See [What is not built yet](#what-is-not-built-yet).

---

## Who uses it

| Role | What they do |
| --- | --- |
| **Director** (teacher) | Creates an account, sets up ensembles and sections, creates student accounts with usernames and passwords, resets student passwords, and reviews practice data. |
| **Student** | Signs in with the username their director gave them. Starts and ends practice sessions, uses the metronome, and sees their own history. |

## Features

**Accounts**
- Teacher sign-up and login with email and password. Login is in the top right of the landing page.
- Student accounts are created by a director with a username and starting password. No email address is needed.
- Students sign in with their username. Teachers sign in with their email.
- Directors can reset any of their students' passwords from the dashboard.

**Director dashboard**
- Overview cards: active students, practicing now, minutes logged in the last 7 days, and students who need a check-in.
- Practice tracking per student: this week's minutes, change from the previous week, daily streak, when they last practiced, and a status badge.
- Inactivity flags for students who have not practiced in 4 or more days (configurable in code) and students with no practice logged in 30 days.
- Director guidance: a short priority list. Each item states the data behind it, for example "Clarinets averaged 5 min per student this week, under half of Trumpets (60 min)."
- Section breakdown: total minutes, average per student, and each section's share of practice time.
- Live practice feed that updates in real time when a student starts or ends a session.
- Ensemble and section setup.

**Student practice tab**
- Practice timer. Start a session, name what you are working on, and end it. An unfinished session is restored after a page refresh so it can always be ended.
- Metronome from 40 to 208 BPM with a visual beat indicator. It runs in the browser.
- Recent session history.

## Tech stack

- [Next.js 15](https://nextjs.org) (App Router) and React 19
- [Supabase](https://supabase.com) for Postgres, authentication, row-level security, and realtime updates
- Tailwind CSS 4 and lucide-react icons
- TypeScript

## Project structure

```
src/
  app/
    page.tsx                  Landing page
    login/                    Teacher and student sign-in
    signup/                   Teacher sign-up
    dashboard/                Director workspace
      page.tsx                Stats, guidance, roster, sections, setup
      add-student.tsx         Create student accounts
      create-ensemble.tsx     Create ensembles
      create-section.tsx      Create sections
      reset-password.tsx      Director resets a student's password
      live-practice.tsx       Realtime practice feed
      practice/               Student practice tab (timer, metronome, history)
    api/
      students/route.ts       POST: create a student account (director only)
      students/password/      POST: reset a student's password (director only)
      ensembles/route.ts      POST: create an ensemble (director only)
      practice/route.ts       POST: start or stop a practice session
    auth/signout/route.ts     Sign out
  lib/
    practice-stats.ts         Weekly totals, streaks, inactivity, guidance (pure functions)
    username.ts               Username rules and login mapping
    supabase/                 Server and browser Supabase clients
  middleware.ts               Refreshes the Supabase session on each request
supabase/
  migrations/
    0001_initial_schema.sql   Tables, row-level security, practice realtime
    0002_student_accounts.sql Usernames, account roles, removes unused recording storage
```

## Setup

### Requirements
- Node.js 20.9 or newer
- npm
- A Supabase project (free tier is fine for development)

### 1. Create the database

In your Supabase dashboard, open **SQL Editor** and run these files in order:

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_student_accounts.sql`

If you already ran 0001 earlier, run only 0002.

If the SQL output includes a notice that the `student-recordings` bucket was not removed, open **Storage** in the dashboard, empty that bucket, and delete it. Ensemblr no longer uses it.

### 2. Configure authentication

In **Authentication → URL Configuration**, set:
- **Site URL** to your app's address, for example `http://localhost:3000` during development.
- **Redirect URLs** to include `http://localhost:3000/**` and your production address.

Teachers who sign up need to confirm their email unless you turn off **Confirm email** under **Authentication → Providers → Email**. Student accounts are created already confirmed.

### 3. Get your keys

In **Project Settings → API Keys**, copy:
- the **Project URL**
- the **publishable** (anon) key
- the **service_role** key

### 4. Configure environment variables

Create `.env.local` in the project root (copy `.env.example`):

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_KEY
# Server only. Never prefix with NEXT_PUBLIC_, never commit.
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
```

The service-role key lets the server create student accounts and reset passwords. Anyone holding it can read and change all data in the project. Keep it out of browser code and out of Git.

### 5. Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## First use

1. Go to **Create account** and register as a teacher. The account is a director account.
2. On the dashboard, create an **ensemble** (for example, "Concert Band").
3. Add **sections** (for example, "Trumpets", "Clarinets").
4. Under **Add a student account**, enter the student's name, a username, a starting password, the ensemble, and optionally a section. Share the username and password with the student.
5. The student signs in at `/login` with their username and password and is taken straight to the practice tab.

Usernames are 3–30 characters: lowercase letters, numbers, dots, dashes, and underscores. Usernames are unique across all of Ensemblr, so two teachers cannot both use "maria.lopez". Passwords must be 8–72 characters.

Students cannot reset their own password yet. Their director uses **Reset password** on the roster.

## Deploy

1. Push this project to a **private** GitHub repository.
2. Import the repository into [Vercel](https://vercel.com).
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the Vercel project settings. Add `SUPABASE_SERVICE_ROLE_KEY` as a **server-only** environment variable (not a `NEXT_PUBLIC_` variable).
4. Run both migrations against the production Supabase project before creating accounts.
5. Set the Supabase **Site URL** and **Redirect URLs** to your production address.

## Privacy and student data

Ensemblr is built for minors, so treat it as a system that holds children's data.

- **Practice tracking is self-reported.** It records when a student opens the app and starts a session, along with the duration and an activity label. It does not capture audio or video, and it cannot tell whether a student is playing their instrument. Students who practice without opening the app will not appear as practicing.
- **Access is limited by row-level security.** Students see only their own sessions and their own profile. Directors see only the students and sections in their own ensembles. Student passwords are never visible to directors after they are set.
- **Get authorization first.** Obtain school and guardian approval before students use the app and explain what is collected and why.
- **Set a retention and deletion policy** for practice data before using the app with real students. The current build has no automated deletion. Remove data through Supabase if a student leaves.
- **Do not publish individual rankings.** The dashboard is designed for the director only.

## Security notes before public launch

- **Anyone can create a teacher account** through the public sign-up page. Teacher accounts can only see and manage their own ensembles, but if you want to restrict who becomes a teacher, turn off public sign-up in Supabase and create teacher accounts yourself.
- The server checks every director action (creating students, resetting passwords, creating ensembles) against the signed-in user, and the database enforces row-level security on every table. Test these with a separate teacher account and a student account before loading real data.
- Role assignment reads from `app_metadata`, which only the server can write. Browser code cannot choose a role.

## Known limitations

- **Streaks and "today" use UTC dates.** A student who practices late in the evening in a US time zone may see the day counted as tomorrow. Times are not adjusted for each user's local time zone yet.
- **The dashboard loads up to 5,000 sessions from the last 30 days.** Large ensembles with heavy practice may need pagination.
- **No offline sessions.** Practice sessions require an internet connection.
- **Inactivity is shown on the dashboard only.** No emails or notifications are sent.
- **Student usernames are global**, so a username cannot be reused across schools.

## What is not built yet

The original spec includes features that this build does not include:

- Measure-by-measure section heatmaps and per-passage practice data.
- Assigned music and exercises, and suggested exercises for individual students.
- Fingering and position charts.
- Tuner.
- Offline practice sessions with automatic sync.
- Director approval workflows for assignments.

AI performance analysis and recording were removed from scope for this build. The recording table and storage bucket from the first schema have been removed in migration 0002.

## Scripts

```bash
npm run dev     # start the development server
npm run build   # production build
npm run start   # run the production build
npm run lint    # ESLint
```
