# Ensemblr

Ensemblr is a practice platform for school music ensembles. Directors (teachers) create ensembles and sections, add students with usernames and passwords, and see weekly practice data, streaks, inactivity flags, and a short guidance list. Students get a practice tab with a timer and a metronome, and their practice time appears on the director's dashboard.

Practice time is self-reported: a session counts only when the student starts it in the app. Ensemblr does not record or analyze audio.

## Features

- **Teacher accounts:** sign up with email and password from the top-right **Create account** link.
- **Student accounts:** a director creates them with a username, a starting password, and an ensemble (optionally a section). Students sign in with that username.
- **Director dashboard:** weekly minutes per student, change from last week, streaks, last practiced, status flags (practicing now, on track, no practice for 4+ days, no practice in 30 days), section breakdown, a guidance list that states the data behind each item, and a live practice feed.
- **Setup:** create ensembles and sections, reset any student's password.
- **Student practice tab:** start and end a practice session, a metronome (40–208 BPM), recent sessions, sign out, and change password.

## Tech stack

Next.js 15 (App Router), React 19, Supabase (Postgres, Auth, row-level security, realtime), Tailwind CSS 4, TypeScript.

## Setup

### 1. Create a new Supabase project

Create a new project at supabase.com. Do not reuse a project from earlier attempts, because its database may have old settings.

### 2. Run the schema once

In the project's **SQL Editor**, paste the entire contents of `supabase/schema.sql` and run it. Run it only once, on the empty project.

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
- Inactivity is shown on the dashboard only. No emails are sent.
- Teacher sign-up is public. Turn off sign-up in Supabase if you want to create teacher accounts yourself.

## Not built yet

Measure-level heatmaps, assigned music and exercises, suggested exercises, a tuner, fingering charts, and offline sync. AI performance analysis is out of scope.

## Scripts

```bash
npm run dev     # development server
npm run build   # production build
npm run start   # run the production build
npm run lint    # ESLint
```
