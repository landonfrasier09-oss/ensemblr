import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';
import { Music2, Users, Clock3, LogOut, LayoutDashboard, ListChecks, AlertTriangle } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { tryGetProfile } from '@/lib/auth';
import SetupProblem from '../setup-problem';
import {
  DAY_MS,
  INACTIVITY_DAYS,
  STATS_WINDOW_DAYS,
  buildGuidance,
  categoryBreakdown,
  computeMemberStats,
  membershipKey,
  sectionBreakdown,
  type Membership,
  type Session,
} from '@/lib/practice-stats';
import CreateEnsemble from './create-ensemble';
import CreateSection from './create-section';
import AddStudent from './add-student';
import ResetPassword from './reset-password';
import LivePractice from './live-practice';
import { STATUS_BADGE, formatMinutes, lastPracticedLabel, trendLabel } from './status';

type ProfileEmbed = { full_name: string; username: string | null };
type MemberRow = {
  ensemble_id: string;
  student_id: string;
  section_id: string | null;
  profiles: ProfileEmbed | ProfileEmbed[] | null;
};
type SectionRecord = { id: string; name: string; ensemble_id: string };
type SessionRow = Session & { id: string; activity_name: string | null };

function StatCard({ icon: Icon, value, label }: { icon: LucideIcon; value: string | number; label: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#11111b] p-5">
      <Icon className="text-violet-300" size={20} />
      <p className="mt-4 text-2xl font-semibold">{value}</p>
      <p className="text-sm text-zinc-500">{label}</p>
    </div>
  );
}

export default async function Dashboard() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/login');

  const result = await tryGetProfile(user);
  if ('error' in result) return <SetupProblem message={result.error} />;
  const profile = result.profile;
  if (profile.role !== 'director') redirect('/dashboard/practice');
  const name = profile.fullName || user.email || 'Director';

  const { data: ensembleData, error: ensembleError } = await db.from('ensembles').select('id,name').eq('director_id', user.id).order('created_at');
  if (ensembleError) return <SetupProblem message={ensembleError.message} />;
  const ensembles = ensembleData ?? [];
  const ids = ensembles.map((e) => e.id);
  const ensembleNames = new Map(ensembles.map((e) => [e.id, e.name]));

  let sectionRecords: SectionRecord[] = [];
  let memberRows: MemberRow[] = [];
  let sessionRows: SessionRow[] = [];
  const goals = new Map<string, number>();
  if (ids.length) {
    const since = new Date(Date.now() - STATS_WINDOW_DAYS * DAY_MS).toISOString();
    const [sectionsRes, membersRes, sessionsRes, goalsRes] = await Promise.all([
      db.from('sections').select('id,name,ensemble_id').in('ensemble_id', ids).order('name'),
      db.from('ensemble_members')
        .select('ensemble_id,student_id,section_id,profiles(full_name,username)')
        .in('ensemble_id', ids)
        .eq('status', 'active'),
      db.from('practice_sessions')
        .select('id,student_id,ensemble_id,started_at,ended_at,duration_seconds,activity_name,local_date')
        .in('ensemble_id', ids)
        .gte('started_at', since)
        .order('started_at', { ascending: false })
        .limit(5000),
      // Row-level security returns goals only for this director's students.
      db.from('student_settings').select('student_id,daily_goal_minutes'),
    ]);
    const failed = [sectionsRes.error, membersRes.error, sessionsRes.error, goalsRes.error].find(Boolean);
    if (failed) {
      return (
        <SetupProblem
          message={`${failed.message}. If this mentions a missing table or column, run supabase/02-student-hub.sql in the Supabase SQL Editor.`}
        />
      );
    }
    sectionRecords = (sectionsRes.data ?? []) as SectionRecord[];
    memberRows = (membersRes.data ?? []) as unknown as MemberRow[];
    sessionRows = (sessionsRes.data ?? []) as unknown as SessionRow[];
    for (const g of goalsRes.data ?? []) goals.set(g.student_id, g.daily_goal_minutes);
  }

  const memberships: Membership[] = memberRows
    .map((row) => {
      const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      return {
        key: membershipKey(row.ensemble_id, row.student_id),
        studentId: row.student_id,
        ensembleId: row.ensemble_id,
        ensembleName: ensembleNames.get(row.ensemble_id) ?? 'Ensemble',
        sectionId: row.section_id,
        name: p?.full_name || p?.username || 'Student',
        username: p?.username ?? null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const now = new Date();
  const stats = computeMemberStats(memberships, sessionRows, now, goals);
  const sectionStats = sectionBreakdown(memberships, stats, sectionRecords);
  const categories = categoryBreakdown(sessionRows, now, 7);
  const guidance = buildGuidance(memberships, stats, sectionStats);

  const statusOf = (key: string) => stats.get(key)?.status ?? 'none';
  const practicingNow = memberships.filter((m) => statusOf(m.key) === 'practicing').length;
  const needsCheckIn = memberships.filter((m) => ['inactive', 'none'].includes(statusOf(m.key))).length;
  const minutesThisWeek = [...stats.values()].reduce((sum, s) => sum + s.weekMinutes, 0);

  return (
    <main className="min-h-screen md:flex">
      <aside className="flex w-full flex-col border-b border-white/10 bg-[#101019] p-5 md:min-h-screen md:w-64 md:border-b-0 md:border-r">
        <Link href="/" className="flex items-center gap-3 text-xl font-bold">
          <span className="rounded-xl bg-violet-500 p-2"><Music2 /></span>Ensemblr
        </Link>
        <p className="mt-10 text-xs uppercase tracking-widest text-zinc-600">Workspace</p>
        <div className="mt-3 rounded-xl bg-violet-400/10 px-3 py-3 text-sm text-violet-200">
          <LayoutDashboard className="mr-2 inline" size={17} /> Overview
        </div>
        <div className="mt-auto pt-8 text-xs text-zinc-500">
          {name}
          <div className="mt-1">Director</div>
          <form action="/auth/signout" method="post">
            <button className="mt-4 text-zinc-400 hover:text-white"><LogOut className="mr-2 inline" size={15} /> Sign out</button>
          </form>
        </div>
      </aside>

      <section className="min-w-0 flex-1 space-y-6 p-6 md:p-10">
        <div>
          <p className="text-xs uppercase tracking-widest text-violet-300">Director workspace</p>
          <h1 className="mt-2 text-3xl font-semibold">Welcome, {name.split(' ')[0]}.</h1>
          <p className="mt-2 text-sm text-zinc-500">Practice is self-reported through the Ensemblr student practice hub, so it measures app time only.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={Users} value={memberships.length} label="Active students" />
          <StatCard icon={Clock3} value={practicingNow} label="Practicing now" />
          <StatCard icon={LayoutDashboard} value={formatMinutes(minutesThisWeek)} label="Logged this week (last 7 days)" />
          <StatCard icon={AlertTriangle} value={needsCheckIn} label={`Need a check-in (${INACTIVITY_DAYS}+ days or none)`} />
        </div>

        <section className="rounded-2xl border border-white/10 bg-[#11111b] p-5">
          <h2 className="flex items-center gap-2 font-semibold"><ListChecks size={18} className="text-violet-300" /> Director guidance</h2>
          <p className="mt-1 text-xs text-zinc-500">Suggestions based on logged practice. Each item shows the data behind it.</p>
          {memberships.length === 0 ? (
            <p className="mt-4 text-sm text-zinc-500">Guidance appears once students are added to an ensemble.</p>
          ) : (
            <ul className="mt-4 space-y-2 text-sm text-zinc-300">
              {guidance.map((item) => (
                <li key={item} className="flex gap-3"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />{item}</li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#11111b] p-5">
          <h2 className="font-semibold">Students</h2>
          <p className="mt-1 text-xs text-zinc-500">Select a student to see their sessions, notes, goal, plan, and repertoire.</p>
          {memberships.length === 0 ? (
            <p className="mt-4 text-sm text-zinc-500">No students yet. Add student accounts below.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-zinc-500">
                  <tr>
                    <th className="pb-3 font-medium">Student</th>
                    <th className="pb-3 font-medium">Section</th>
                    <th className="pb-3 font-medium">This week</th>
                    <th className="pb-3 font-medium">vs last week</th>
                    <th className="pb-3 font-medium">Daily goal</th>
                    <th className="pb-3 font-medium">Streak</th>
                    <th className="pb-3 font-medium">Last practiced</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium">Account</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {memberships.map((m) => {
                    const s = stats.get(m.key);
                    const badge = STATUS_BADGE[statusOf(m.key)];
                    const sectionName = sectionRecords.find((x) => x.id === m.sectionId)?.name ?? 'Unassigned';
                    return (
                      <tr key={m.key} className="align-top">
                        <td className="py-3 pr-4">
                          <Link href={`/dashboard/students/${m.studentId}`} className="font-medium text-violet-200 hover:text-violet-100 hover:underline">{m.name}</Link>
                          <p className="text-xs text-zinc-500">{m.username ? `@${m.username}` : ''}{m.username ? ' · ' : ''}{m.ensembleName}</p>
                        </td>
                        <td className="py-3 pr-4 text-zinc-300">{sectionName}</td>
                        <td className="py-3 pr-4 text-zinc-200">{formatMinutes(s?.weekMinutes ?? 0)}</td>
                        <td className="py-3 pr-4 text-zinc-400">{trendLabel(s?.weekMinutes ?? 0, s?.priorWeekMinutes ?? 0)}</td>
                        <td className="py-3 pr-4 text-zinc-300">
                          {s?.goalMinutes ? (<>{s.goalMinutes} min<p className="text-xs text-zinc-500">Met {s.daysGoalMet} of 7 days</p></>) : <span className="text-zinc-500">Not set</span>}
                        </td>
                        <td className="py-3 pr-4 text-zinc-300">{s?.streakDays ? `${s.streakDays} day${s.streakDays === 1 ? '' : 's'}` : '—'}</td>
                        <td className="py-3 pr-4 text-zinc-400">{lastPracticedLabel(s?.daysSincePractice ?? null)}</td>
                        <td className="py-3 pr-4">
                          <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs ${badge.className}`}>{badge.label}</span>
                        </td>
                        <td className="py-3"><ResetPassword studentId={m.studentId} name={m.name} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="grid gap-6 xl:grid-cols-2">
          <section className="rounded-2xl border border-white/10 bg-[#11111b] p-5">
            <h2 className="font-semibold">Section breakdown (last 7 days)</h2>
            {sectionStats.length === 0 ? (
              <p className="mt-4 text-sm text-zinc-500">Add sections to compare practice across your ensemble.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-zinc-500">
                    <tr>
                      <th className="pb-3 font-medium">Section</th>
                      <th className="pb-3 font-medium">Students</th>
                      <th className="pb-3 font-medium">Total</th>
                      <th className="pb-3 font-medium">Avg each</th>
                      <th className="pb-3 font-medium">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {sectionStats.map((row) => (
                      <tr key={row.id ?? 'unassigned'}>
                        <td className="py-3 pr-4">{row.name}</td>
                        <td className="py-3 pr-4 text-zinc-300">{row.students}</td>
                        <td className="py-3 pr-4 text-zinc-300">{formatMinutes(row.weekMinutes)}</td>
                        <td className="py-3 pr-4 text-zinc-300">{formatMinutes(row.avgMinutes)}</td>
                        <td className="py-3 pr-4 text-zinc-300">{Math.round(row.share * 100)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-white/10 bg-[#11111b] p-5">
            <h2 className="font-semibold">What students practiced (last 7 days)</h2>
            <p className="mt-1 text-xs text-zinc-500">Minutes by exercise type, across all students.</p>
            {categories.length === 0 ? (
              <p className="mt-4 text-sm text-zinc-500">Practice categories appear after students log sessions.</p>
            ) : (
              <ul className="mt-4 space-y-3 text-sm">
                {categories.map((c) => (
                  <li key={c.name}>
                    <div className="flex justify-between text-zinc-300"><span>{c.name}</span><span>{formatMinutes(c.minutes)} · {Math.round(c.share * 100)}%</span></div>
                    <div className="mt-1 h-1.5 rounded-full bg-white/5"><div className="h-1.5 rounded-full bg-violet-400" style={{ width: `${Math.max(2, Math.round(c.share * 100))}%` }} /></div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <LivePractice initial={sessionRows.slice(0, 30)} />

        <div className="grid gap-6 xl:grid-cols-2">
          <section className="rounded-2xl border border-white/10 bg-[#11111b] p-5">
            <h2 className="font-semibold">Ensembles</h2>
            <p className="mt-1 text-xs text-zinc-500">{ensembles.length ? ensembles.map((e) => e.name).join(' · ') : 'No ensembles yet.'}</p>
            <div className="mt-4"><CreateEnsemble /></div>
            <h2 className="mt-8 font-semibold">Sections</h2>
            <p className="mt-1 text-xs text-zinc-500">Sections group students for sectional practice and comparisons.</p>
            <div className="mt-4"><CreateSection ensembles={ensembles} /></div>
          </section>
          <section className="rounded-2xl border border-white/10 bg-[#11111b] p-5">
            <h2 className="font-semibold">Add a student account</h2>
            <p className="mt-1 text-sm text-zinc-500">Choose a username and a starting password, then share both with the student. Students can change their password themselves.</p>
            <div className="mt-5"><AddStudent ensembles={ensembles} sections={sectionRecords} /></div>
          </section>
        </div>

        <p className="text-xs leading-5 text-zinc-600">
          Practice tracking records session start and end times, duration, exercise type, and an optional note, plus each student&apos;s daily goal, plan, and repertoire. Students&apos; private journal notes are not visible to directors. No audio is recorded or analyzed.
        </p>
      </section>
    </main>
  );
}
