import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { tryGetProfile } from '@/lib/auth';
import SetupProblem from '../../setup-problem';
import PracticeTimer from './timer';
import ChangePassword from './change-password';

type EnsembleEmbed = { id: string; name: string } | { id: string; name: string }[] | null;

export default async function PracticePage() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/login');

  const result = await tryGetProfile(user);
  if ('error' in result) return <SetupProblem message={result.error} />;
  const profile = result.profile;
  if (profile.role === 'director') redirect('/dashboard');

  const { data: members } = await db
    .from('ensemble_members')
    .select('ensemble_id,ensembles(id,name)')
    .eq('student_id', user.id)
    .eq('status', 'active');

  // Restore an unfinished session after a page refresh so it can still be ended.
  const { data: activeSession } = await db
    .from('practice_sessions')
    .select('id,ensemble_id,started_at,activity_name')
    .eq('student_id', user.id)
    .is('ended_at', null)
    .maybeSingle();

  const { data: history } = await db
    .from('practice_sessions')
    .select('id,started_at,ended_at,duration_seconds,activity_name')
    .eq('student_id', user.id)
    .not('ended_at', 'is', null)
    .order('started_at', { ascending: false })
    .limit(12);

  const ensembles = (members ?? [])
    .flatMap((m) => {
      const e = m.ensembles as unknown as EnsembleEmbed;
      return Array.isArray(e) ? e : e ? [e] : [];
    })
    .filter((e): e is { id: string; name: string } => typeof e.id === 'string' && typeof e.name === 'string');

  return (
    <main className="mx-auto min-h-screen max-w-3xl p-6 md:p-10">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-sm text-violet-300">← Ensemblr home</Link>
        <form action="/auth/signout" method="post">
          <button className="text-sm text-zinc-400 hover:text-white">Sign out</button>
        </form>
      </div>
      <p className="mt-8 text-xs uppercase tracking-widest text-violet-300">Student workspace</p>
      <h1 className="mt-2 text-3xl font-semibold">Practice tab</h1>
      <p className="mt-2 text-sm text-zinc-500">Track your rehearsal time and use the metronome. Your director can see your practice activity.</p>
      <PracticeTimer
        ensembles={ensembles}
        history={history ?? []}
        initialActive={activeSession ?? null}
      />
      <div className="mt-6">
        <ChangePassword />
      </div>
    </main>
  );
}
