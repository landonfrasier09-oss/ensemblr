'use client';
import { useEffect, useState } from 'react';
import Metronome from './metronome';

type Ensemble = { id: string; name: string };
type History = { id: string; started_at: string; ended_at: string | null; duration_seconds: number; activity_name: string | null };
type Active = { id: string; ensemble_id: string; started_at: string; activity_name: string | null };

export default function PracticeTimer({
  ensembles,
  history,
  initialActive,
}: {
  ensembles: Ensemble[];
  history: History[];
  initialActive: Active | null;
}) {
  const [ensembleId, setEnsembleId] = useState(initialActive?.ensemble_id ?? ensembles[0]?.id ?? '');
  const [activity, setActivity] = useState(initialActive?.activity_name ?? 'Individual practice');
  const [active, setActive] = useState<Active | null>(initialActive);
  const [elapsed, setElapsed] = useState(0);
  const [items, setItems] = useState<History[]>(history);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!active) return;
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - new Date(active.started_at).getTime()) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [active]);

  const fmt = (n: number) =>
    `${String(Math.floor(n / 3600)).padStart(2, '0')}:${String(Math.floor((n % 3600) / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

  async function start() {
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'start', ensembleId, activityName: activity }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to start practice.');
      setActive({ ...data.session, ensemble_id: ensembleId });
      setElapsed(0);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to start practice.');
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    if (!active) return;
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'stop', sessionId: active.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to end practice.');
      setItems([
        { id: active.id, started_at: active.started_at, ended_at: new Date().toISOString(), duration_seconds: data.durationSeconds, activity_name: active.activity_name },
        ...items,
      ].slice(0, 12));
      setActive(null);
      setElapsed(0);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to end practice.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-7 space-y-5">
      <section className="rounded-2xl border border-violet-400/20 bg-[#11111b] p-6">
        <p className="text-sm text-zinc-400">{active ? 'Session in progress' : 'Current session'}</p>
        <div className="my-6 text-center font-mono text-5xl tabular-nums">{fmt(elapsed)}</div>
        {!active ? (
          <div className="space-y-3">
            <select value={ensembleId} onChange={(e) => setEnsembleId(e.target.value)} disabled={ensembles.length === 0}
              className="w-full rounded-xl border border-white/10 bg-[#191925] p-3 text-sm">
              {ensembles.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            <input value={activity} onChange={(e) => setActivity(e.target.value)} maxLength={100}
              className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-sm" placeholder="What are you practicing?" />
            <button disabled={busy || !ensembleId} onClick={start}
              className="w-full rounded-xl bg-violet-500 p-3 font-semibold disabled:opacity-50">
              {busy ? 'Starting…' : 'Start practice'}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-center text-sm text-zinc-400">{active.activity_name || 'Practice'}</p>
            <button disabled={busy} onClick={stop}
              className="w-full rounded-xl border border-rose-400/30 bg-rose-400/10 p-3 font-semibold text-rose-200 disabled:opacity-50">
              {busy ? 'Saving…' : 'End practice session'}
            </button>
          </div>
        )}
        {message && <p role="alert" className="mt-3 text-sm text-amber-200">{message}</p>}
        {ensembles.length === 0 && (
          <p className="mt-3 text-sm text-amber-200">You are not in an active ensemble yet. Ask your director to add you.</p>
        )}
      </section>

      <Metronome />

      <section className="rounded-2xl border border-white/10 bg-[#11111b] p-5">
        <h2 className="font-semibold">Recent sessions</h2>
        {items.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">Your completed practice sessions will show here.</p>
        ) : (
          items.map((s) => (
            <div key={s.id} className="flex justify-between gap-3 border-b border-white/5 py-3 text-sm">
              <div>
                <p>{s.activity_name || 'Practice'}</p>
                <p className="mt-1 text-xs text-zinc-500">{new Date(s.started_at).toLocaleDateString()}</p>
              </div>
              <span className="text-zinc-300">{s.ended_at ? `${Math.round(s.duration_seconds / 60)} min` : 'In progress'}</span>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
