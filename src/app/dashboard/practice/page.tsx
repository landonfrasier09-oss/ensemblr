import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { tryGetProfile } from '@/lib/auth';
import {
  DEFAULT_SETTINGS,
  type ActiveSession,
  type HubEnsemble,
  type HubNote,
  type HubSession,
  type HubSettings,
  sanitizePassages,
  sanitizePiece,
  sanitizePlan,
} from '@/lib/hub';
import SetupProblem from '../../setup-problem';
import StudentHub from './hub/student-hub';

type EnsembleEmbed = HubEnsemble | HubEnsemble[] | null;

export default async function PracticePage() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/login');

  const result = await tryGetProfile(user);
  if ('error' in result) return <SetupProblem message={result.error} />;
  const profile = result.profile;
  if (profile.role === 'director') redirect('/dashboard');

  const since = new Date(Date.now() - 365 * 86_400_000).toISOString();
  const [members, openSession, history, settingsRes, notesRes] = await Promise.all([
    db.from('ensemble_members').select('ensemble_id,ensembles(id,name)').eq('student_id', user.id).eq('status', 'active'),
    db.from('practice_sessions').select('id,ensemble_id,started_at,activity_name,note').eq('student_id', user.id).is('ended_at', null).order('started_at', { ascending: false }).limit(1),
    db.from('practice_sessions').select('id,started_at,duration_seconds,activity_name,note,local_date').eq('student_id', user.id).not('ended_at', 'is', null).gte('started_at', since).order('started_at', { ascending: false }).limit(1000),
    db.from('student_settings').select('daily_goal_minutes,practice_plan,piece,passages').eq('student_id', user.id).maybeSingle(),
    db.from('practice_notes').select('id,title,category,body,created_at').eq('student_id', user.id).order('created_at', { ascending: false }).limit(200),
  ]);

  const firstError = [members.error, openSession.error, history.error, settingsRes.error, notesRes.error].find(Boolean);
  if (firstError) {
    return (
      <SetupProblem
        message={`${firstError.message}. If this mentions a missing table or column, run supabase/02-student-hub.sql in the Supabase SQL Editor.`}
      />
    );
  }

  const ensembles: HubEnsemble[] = (members.data ?? [])
    .flatMap((m) => {
      const e = m.ensembles as unknown as EnsembleEmbed;
      return Array.isArray(e) ? e : e ? [e] : [];
    })
    .filter((e) => typeof e.id === 'string' && typeof e.name === 'string');

  const open = openSession.data?.[0];
  const initialActive: ActiveSession | null = open
    ? { id: open.id, ensembleId: open.ensemble_id, startedAt: open.started_at, category: open.activity_name || 'Long tones', note: open.note ?? '' }
    : null;

  const initialSessions: HubSession[] = (history.data ?? []).map((s) => ({
    id: s.id,
    category: s.activity_name || 'Other',
    seconds: s.duration_seconds,
    startedAt: s.started_at,
    note: s.note ?? '',
    localDate: s.local_date ?? null,
  }));

  const row = settingsRes.data;
  const initialSettings: HubSettings = row
    ? {
        dailyGoal: row.daily_goal_minutes,
        plan: sanitizePlan(row.practice_plan),
        piece: sanitizePiece(row.piece),
        passages: sanitizePassages(row.passages),
      }
    : DEFAULT_SETTINGS;

  const initialNotes: HubNote[] = (notesRes.data ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    category: n.category,
    body: n.body,
    createdAt: n.created_at,
  }));

  return (
    <StudentHub
      userId={user.id}
      name={profile.fullName || user.email || 'Student'}
      username={profile.username}
      ensembles={ensembles}
      initialSessions={initialSessions}
      initialActive={initialActive}
      initialSettings={initialSettings}
      initialNotes={initialNotes}
    />
  );
}
