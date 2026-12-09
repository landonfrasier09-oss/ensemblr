import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { tryGetProfile } from '@/lib/auth';
import { sanitizePassages, sanitizePiece, sanitizePlan } from '@/lib/hub';
import {
  DAY_MS,
  STATS_WINDOW_DAYS,
  categoryBreakdown,
  computeMemberStats,
  dailyTotals,
  membershipKey,
  type Membership,
  type Session,
} from '@/lib/practice-stats';
import SetupProblem from '../../../setup-problem';
import ResetPassword from '../../reset-password';
import { STATUS_BADGE, formatMinutes, lastPracticedLabel, trendLabel } from '../../status';

type SessionRow = Session & { id: string; note: string | null };
type EmbedName = { name: string } | { name: string }[] | null;
type MemberRow = { ensemble_id: string; section_id: string | null; ensembles: EmbedName; sections: EmbedName };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const nameOf = (e: EmbedName): string | null => (Array.isArray(e) ? e[0]?.name : e?.name) ?? null;

function Card({ title, children, note }: { title: string; children: React.ReactNode; note?: string }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#11111b] p-5">
      <h2 className="font-semibold">{title}</h2>
      {note && <p className="mt-1 text-xs text-zinc-500">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default async function StudentDetail({ params }: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await params;
  if (!UUID.test(studentId)) notFound();

  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/login');
  const result = await tryGetProfile(user);
  if ('error' in result) return <SetupProblem message={result.error} />;
  if (result.profile.role !== 'director') redirect('/dashboard/practice');

  const since = new Date(Date.now() - STATS_WINDOW_DAYS * DAY_MS).toISOString();
  // Row-level security makes every query below return data only for this director's students.
  const [memberRes, profileRes, sessionsRes, settingsRes] = await Promise.all([
    db.from('ensemble_members').select('ensemble_id,section_id,ensembles(name),sections(name)').eq('student_id', studentId).eq('status', 'active'),
    db.from('profiles').select('full_name,username').eq('id', studentId).maybeSingle(),
    db.from('practice_sessions')
      .select('id,student_id,ensemble_id,started_at,ended_at,duration_seconds,activity_name,note,local_date')
      .eq('student_id', studentId)
      .gte('started_at', since)
      .order('started_at', { ascending: false })
      .limit(1000),
    db.from('student_settings').select('daily_goal_minutes,practice_plan,piece,passages').eq('student_id', studentId).maybeSingle(),
  ]);
  const failed = [memberRes.error, profileRes.error, sessionsRes.error, settingsRes.error].find(Boolean);
  if (failed) {
    return <SetupProblem message={`${failed.message}. If this mentions a missing table or column, run supabase/02-student-hub.sql in the Supabase SQL Editor.`} />;
  }

  const memberRows = (memberRes.data ?? []) as unknown as MemberRow[];
  if (memberRows.length === 0 || !profileRes.data) notFound();

  const student = profileRes.data;
  const sessions = (sessionsRes.data ?? []) as unknown as SessionRow[];
  const settings = settingsRes.data;
  const goal = settings?.daily_goal_minutes ?? null;
  const plan = sanitizePlan(settings?.practice_plan);
  const piece = sanitizePiece(settings?.piece);
  const passages = sanitizePassages(settings?.passages);

  // Combine all of the student's ensembles into one view.
  const now = new Date();
  const combined: SessionRow[] = sessions.map((s) => ({ ...s, ensemble_id: 'all' }));
  const membership: Membership = {
    key: membershipKey('all', studentId),
    studentId,
    ensembleId: 'all',
    ensembleName: '',
    sectionId: null,
    name: student.full_name,
    username: student.username,
  };
  const stats = computeMemberStats([membership], combined, now, goal ? new Map([[studentId, goal]]) : new Map()).get(membership.key)!;
  const badge = STATUS_BADGE[stats.status];
  const week = dailyTotals(combined, now, 7);
  const weekMax = Math.max(10, ...week.map((d) => d.minutes), goal ?? 0);
  const categories = categoryBreakdown(combined, now, STATS_WINDOW_DAYS);
  const groups = memberRows.map((m) => [nameOf(m.ensembles), nameOf(m.sections)].filter(Boolean).join(' · ')).join('  |  ');
  const done = passages.filter((p) => p.done).length;
  const history = sessions.filter((s) => s.ended_at).slice(0, 50);

  return (
    <main className="mx-auto min-h-screen max-w-6xl space-y-6 p-6 md:p-10">
      <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-violet-300 hover:text-violet-200">
        <ArrowLeft size={16} /> Back to dashboard
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-violet-300">Student</p>
          <h1 className="mt-2 text-3xl font-semibold">{student.full_name || student.username || 'Student'}</h1>
          <p className="mt-1 text-sm text-zinc-500">{student.username ? `@${student.username} · ` : ''}{groups}</p>
        </div>
        <div className="flex items-center gap-4">
          <span className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${badge.className}`}>{badge.label}</span>
          <ResetPassword studentId={studentId} name={student.full_name || 'student'} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['This week', formatMinutes(stats.weekMinutes), `${trendLabel(stats.weekMinutes, stats.priorWeekMinutes)} vs last week`],
          ['Streak', stats.streakDays ? `${stats.streakDays} day${stats.streakDays === 1 ? '' : 's'}` : '—', 'Consecutive practice days'],
          ['Last practiced', lastPracticedLabel(stats.daysSincePractice), 'Most recent session'],
          ['Daily goal', goal ? `${goal} min` : 'Not set', goal ? `Met on ${stats.daysGoalMet} of the last 7 days` : 'The student has not set a goal'],
        ].map(([label, value, hint]) => (
          <div key={label} className="rounded-2xl border border-white/10 bg-[#11111b] p-5">
            <p className="text-sm text-zinc-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
            <p className="mt-1 text-xs text-zinc-500">{hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Practice minutes, last 7 days" note={goal ? `Dashed line marks the ${goal}-minute daily goal.` : undefined}>
          <div className="relative flex h-44 items-end gap-3">
            {goal && <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-violet-400/50" style={{ bottom: `${(goal / weekMax) * 100}%` }} />}
            {week.map((d) => (
              <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-xs text-zinc-400">{Math.round(d.minutes)}m</span>
                <div className="w-full rounded-t-md bg-violet-400" style={{ height: `${Math.max(2, (d.minutes / weekMax) * 100)}%` }} />
                <span className="text-xs text-zinc-500">{new Date(`${d.day}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card title={`What they practiced (last ${STATS_WINDOW_DAYS} days)`}>
          {categories.length === 0 ? (
            <p className="text-sm text-zinc-500">No sessions logged yet.</p>
          ) : (
            <ul className="space-y-3 text-sm">
              {categories.map((c) => (
                <li key={c.name}>
                  <div className="flex justify-between text-zinc-300"><span>{c.name}</span><span>{formatMinutes(c.minutes)} · {Math.round(c.share * 100)}%</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-white/5"><div className="h-1.5 rounded-full bg-violet-400" style={{ width: `${Math.max(2, Math.round(c.share * 100))}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Practice plan" note="Set by the student in their planner.">
          {plan.length === 0 ? (
            <p className="text-sm text-zinc-500">No plan saved yet.</p>
          ) : (
            <ul className="divide-y divide-white/5 text-sm">
              {plan.map((p, i) => (
                <li key={`${p.name}-${i}`} className="flex justify-between py-2 text-zinc-300"><span>{p.name}</span><span className="text-zinc-500">{p.minutes} min</span></li>
              ))}
              <li className="flex justify-between py-2 font-medium"><span>Planned total</span><span>{plan.reduce((a, p) => a + p.minutes, 0)} min</span></li>
            </ul>
          )}
        </Card>

        <Card title="Repertoire" note="The student's prepared piece and passage checklist.">
          {!piece.title && passages.length === 0 ? (
            <p className="text-sm text-zinc-500">Nothing saved yet.</p>
          ) : (
            <div className="space-y-3 text-sm text-zinc-300">
              {piece.title && <p><span className="font-medium">{piece.title}</span>{piece.composer ? ` by ${piece.composer}` : ''}</p>}
              {piece.date && <p className="text-zinc-500">Date: {piece.date}</p>}
              {piece.goals && <p className="text-zinc-400">Goals: {piece.goals}</p>}
              {passages.length > 0 && (
                <>
                  <p className="text-zinc-500">{done} of {passages.length} passages marked done</p>
                  <ul className="space-y-1">
                    {passages.map((p, i) => (
                      <li key={`${p.name}-${i}`} className={p.done ? 'text-emerald-300' : 'text-zinc-300'}>{p.done ? '✓' : '○'} {p.name}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </Card>
      </div>

      <Card title="Recent sessions" note="Date, exercise, length and the note the student added. Journal notes are private and not shown here.">
        {history.length === 0 ? (
          <p className="text-sm text-zinc-500">No completed sessions in the last {STATS_WINDOW_DAYS} days.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-zinc-500">
                <tr><th className="pb-3 font-medium">Date</th><th className="pb-3 font-medium">Exercise</th><th className="pb-3 font-medium">Length</th><th className="pb-3 font-medium">Note</th></tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {history.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 pr-4 text-zinc-300">{s.local_date ?? s.started_at.slice(0, 10)}</td>
                    <td className="py-3 pr-4 text-zinc-300">{s.activity_name || 'Other'}</td>
                    <td className="py-3 pr-4 text-zinc-300">{formatMinutes(s.duration_seconds / 60)}</td>
                    <td className="py-3 text-zinc-400">{s.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </main>
  );
}
