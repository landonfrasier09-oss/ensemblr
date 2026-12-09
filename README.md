# Ensemblr

Ensemblr is a practice platform for school music ensembles. Directors (teachers) create ensembles and sections, add students with usernames and passwords, and see what each student practices, how often, and how they are progressing. Students get a full practice hub with a timer, planner, analytics, metronome, scale trainer, notes, and repertoire tracker, and everything they log is trackable from the director's dashboard.

The student hub's design and tools are adapted from the Trumpet Practice Hub.

Practice time is self-reported: a session counts only when the student starts it in the app. Ensemblr does not record or analyze audio.

## Features

**Accounts**
- Teacher sign-up and login with email and password (top right of the landing page).
- A director creates student accounts with a username and starting password. No email address is needed.
- Students sign in with their username. They can change their own password, and a director can reset it.

**Student practice hub** (styled after the Trumpet Practice Hub)
- **Overview:** today's practice, weekly total, session count, practice streak, a daily goal ring, today's plan, and recent sessions.
- **Practice timer:** pick what you are practicing, add a note, then start, pause, resume, and finish. The timer survives page refreshes.
- **Practice planner:** set a daily goal and build a routine of practice blocks.
- **Analytics:** totals, average session, best day, a 7-day chart, full session history, and CSV export.
- **Toolbox:** metronome, scale trainer (all 12 major keys), practice notes (a private journal), and repertoire prep (a prepared piece plus a passage checklist).

**Director dashboard**
- Overview cards, a guidance list that states the data behind each item, and a live practice feed.
- Student roster with this week's minutes, change from last week, daily goal and how many of the last 7 days it was met, streak, last practiced, and status flags (inactive after 4 days, no practice in 30 days).
- Section breakdown and an ensemble-wide breakdown of what students practiced (long tones, scales, repertoire, and so on).
- A page for each student: 7-day chart against their goal, practice by category, session history with the notes they wrote, their practice plan, and their repertoire and passage checklist.
- Ensemble and section setup, student account creation, and password resets.

**What directors can and cannot see**

Directors see each student's sessions (date, exercise, length, note), daily goal, practice plan, and repertoire. Students' private journal notes are not visible to directors, and the hub tells students this. No audio is recorded.

## Tech stack

Next.js 15 (App Router), React 19, Supabase (Postgres, Auth, row-level security, realtime), Tailwind CSS 4, TypeScript.

## Setup

### 1. Create a new Supabase project

Create a new project at supabase.com. Do not reuse a project from earlier attempts, because its database may have old settings.

### 2. Run the SQL files

In the project's **SQL Editor**, run these two files in order, each as a new query:

1. `supabase/schema.sql` (tables, security rules, and permissions). Run it once on a new project.
2. `supabase/02-student-hub.sql` (session notes, goals, plans, repertoire, and the private journal).

If your project already has `schema.sql` applied, run only `02-student-hub.sql`. It is safe to run more than once.

### 3. Configure authentication

Under **Authentication → URL Configuration**, set:
- **Site URL:** `http://localhost:3000` for local development, or your Vercel address.
- **Redirect URLs:** `http://localhost:3000/**` and your Vercel address with `/**`.

Under **Authentication → Providers → Email**, turn **Confirm email** off if you want teachers to get in immediately. If it stays on, teachers must click a confirmation link before they can sign in.

### 4. Copy your keys

Under **Project Settings → API Keys**, copy the project URL, the publishable (anon) key, and the service-role key.

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
```

The service-role key is server-only. Never put it in a `NEXT_PUBLIC_` variable, in browser code, or in Git. Student accounts and password resets need it.

### 5. Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## How roles work

Each account has one role, stored in the `profiles` table:

- Accounts created by a director (students) get the `student` role at creation time.
- Any other account is a teacher (`director`). The server creates its profile on the first page load after sign-up.

Role checks happen on the server (`src/lib/auth.ts`), and row-level security in the database limits what each role can read or write. Nothing in the browser can change a role.

## First use

1. Open `/signup` and create a teacher account. Sign in and open the dashboard.
2. Create an **ensemble** (for example, "Concert Band").
3. Add **sections** (for example, "Trumpets", "Clarinets").
4. Under **Add a student account**, enter the student's name, a username, a starting password, and the ensemble and section. Share the username and password with the student.
5. The student goes to `/login`, enters the username and password, and lands on the practice tab.

Usernames are 3–30 characters: lowercase letters, numbers, dots, dashes, and underscores. They are unique across all of Ensemblr. Passwords are 8–72 characters. A director can reset a student's password from the roster, and a student can change their own from the practice tab.

## Deploy to Vercel

1. Push the project to a **private** GitHub repository.
2. Import the repository in Vercel.
3. Add the three environment variables from `.env.local` in the Vercel project settings. Mark `SUPABASE_SERVICE_ROLE_KEY` as a server-only secret.
4. Update the Supabase Site URL and Redirect URLs to your Vercel address.

## Troubleshooting

**"permission denied for table profiles"** in the Vercel logs or on the setup-problem screen:
- Run the grants block at the bottom of `supabase/schema.sql` (everything under "Table privileges") in the SQL Editor.
- Check that `SUPABASE_SERVICE_ROLE_KEY` holds the **secret / service_role** key, not the publishable or anon key. Redeploy after changing it.

**"Could not find the table 'public.profiles'":** `supabase/schema.sql` has not been run on the project your keys belong to.

**A page says a table or column is missing (for example `student_settings` or `local_date`):** run `supabase/02-student-hub.sql`.

**Where to see errors:** Vercel project → Logs, filtered to errors.

## Privacy

- Ensemblr is built for minors. Get school and guardian approval before students use it, and explain what is collected.
- Students see only their own sessions. Directors see only students in their own ensembles.
- Practice data includes start and end times, duration, and an activity label. No audio is stored.
- No automated deletion exists yet. Delete a student's account in Supabase (Authentication → Users) to remove their data.

## Known limitations

- Streaks and "today" use UTC dates, so late-evening practice in US time zones may count toward the next day.
- The dashboard loads up to 5,000 sessions from the last 30 days.
- Practice sessions need an internet connection. Offline sessions are not supported.
- The practice timer's pause state is stored in the browser. If a student resumes the same session on a different device, paused time is not carried over.
- Inactivity is shown on the dashboard only. No emails are sent.
- Teacher sign-up is public. Turn off sign-up in Supabase if you want to create teacher accounts yourself.

## Not built yet

Measure-level heatmaps, director-assigned music and exercises, suggested exercises, a tuner, fingering charts, and offline sync. AI performance analysis is out of scope.

## Scripts

```bash
npm run dev     # development server
npm run build   # production build
npm run start   # run the production build
npm run lint    # ESLint
```
