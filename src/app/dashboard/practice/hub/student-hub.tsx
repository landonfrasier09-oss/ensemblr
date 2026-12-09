'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  type ActiveSession,
  type HubEnsemble,
  type HubNote,
  type HubSession,
  type HubSettings,
  localDateKey,
} from '@/lib/hub';
import type { HubApi, PageId } from './types';
import './hub.css';
import Overview from './overview';
import TimerPage from './timer-page';
import Planner from './planner';
import Analytics from './analytics';
import MetronomePage from './metronome-page';
import Scales from './scales';
import Notes from './notes';
import Repertoire from './repertoire';

type Props = {
  userId: string;
  name: string;
  username: string | null;
  ensembles: HubEnsemble[];
  initialSessions: HubSession[];
  initialActive: ActiveSession | null;
  initialSettings: HubSettings;
  initialNotes: HubNote[];
};

type PauseState = { pausedMs: number; pausedAt: number | null };
const EMPTY_PAUSE: PauseState = { pausedMs: 0, pausedAt: null };
const pauseKey = (id: string) => `ensemblr-pause-${id}`;

function loadPause(id: string): PauseState {
  try {
    const raw = window.localStorage.getItem(pauseKey(id));
    if (!raw) return EMPTY_PAUSE;
    const parsed = JSON.parse(raw) as Partial<PauseState>;
    return {
      pausedMs: Math.max(0, Number(parsed.pausedMs) || 0),
      pausedAt: typeof parsed.pausedAt === 'number' ? parsed.pausedAt : null,
    };
  } catch {
    return EMPTY_PAUSE;
  }
}

function savePause(id: string, state: PauseState) {
  try {
    window.localStorage.setItem(pauseKey(id), JSON.stringify(state));
  } catch {
    /* Private browsing can block storage. Pausing still works until the page is reloaded. */
  }
}

function clearPause(id: string) {
  try {
    window.localStorage.removeItem(pauseKey(id));
  } catch {
    /* ignore */
  }
}

const HEADINGS: Record<PageId, string> = {
  overview: 'Overview',
  timer: 'Practice timer',
  planner: 'Practice planner',
  analytics: 'Analytics',
  metronome: 'Metronome',
  scales: 'Scale trainer',
  notes: 'Practice notes',
  repertoire: 'Repertoire prep',
};

const WORKSPACE: { id: PageId; icon: string; label: string }[] = [
  { id: 'overview', icon: '⌂', label: 'Overview' },
  { id: 'timer', icon: '◷', label: 'Practice timer' },
  { id: 'planner', icon: '▦', label: 'Practice planner' },
  { id: 'analytics', icon: '⌁', label: 'Analytics' },
];

const TOOLBOX: { id: PageId; icon: string; label: string }[] = [
  { id: 'metronome', icon: '♩', label: 'Metronome' },
  { id: 'scales', icon: '♬', label: 'Scale trainer' },
  { id: 'notes', icon: '▤', label: 'Practice notes' },
  { id: 'repertoire', icon: '★', label: 'Repertoire prep' },
];

export default function StudentHub(props: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [mounted, setMounted] = useState(false);
  const [page, setPage] = useState<PageId>('overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [sessions, setSessions] = useState<HubSession[]>(props.initialSessions);
  const [active, setActive] = useState<ActiveSession | null>(props.initialActive);
  const [pause, setPause] = useState<PauseState>(EMPTY_PAUSE);
  const [settings, setSettings] = useState<HubSettings>(props.initialSettings);
  const [notes, setNotes] = useState<HubNote[]>(props.initialNotes);
  const [category, setCategory] = useState(props.initialActive?.category ?? 'Long tones');
  const [note, setNote] = useState(props.initialActive?.note ?? '');
  const [ensembleId, setEnsembleId] = useState(props.initialActive?.ensembleId ?? props.ensembles[0]?.id ?? '');
  const [now, setNow] = useState(0);
  const [toastMessage, setToastMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const toastTimer = useRef<number | null>(null);

  // Render only on the client so dates and the timer never cause hydration mismatches.
  useEffect(() => {
    setMounted(true);
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const activeId = active?.id ?? null;
  useEffect(() => {
    setPause(activeId ? loadPause(activeId) : EMPTY_PAUSE);
  }, [activeId]);

  function toast(message: string) {
    setToastMessage(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMessage(''), 3200);
  }

  function elapsedMsAt(t: number): number {
    if (!active) return 0;
    return Math.max(0, t - Date.parse(active.startedAt) - pause.pausedMs - (pause.pausedAt ? t - pause.pausedAt : 0));
  }

  async function startSession(): Promise<boolean> {
    if (active || busy) return false;
    if (!ensembleId) {
      toast('You are not in an ensemble yet. Ask your director to add you.');
      return false;
    }
    setBusy(true);
    const startedAt = new Date();
    const { data, error } = await supabase
      .from('practice_sessions')
      .insert({
        student_id: props.userId,
        ensemble_id: ensembleId,
        started_at: startedAt.toISOString(),
        activity_name: category,
        note: note.slice(0, 300),
        local_date: localDateKey(startedAt),
      })
      .select('id')
      .single();
    setBusy(false);
    if (error || !data) {
      toast(`Could not start the session: ${error?.message ?? 'unknown error'}`);
      return false;
    }
    savePause(data.id, EMPTY_PAUSE);
    setPause(EMPTY_PAUSE);
    setActive({ id: data.id, ensembleId, startedAt: startedAt.toISOString(), category, note });
    toast('Practice session started.');
    return true;
  }

  function togglePause() {
    if (!active) return;
    const t = Date.now();
    const next: PauseState = pause.pausedAt
      ? { pausedMs: pause.pausedMs + (t - pause.pausedAt), pausedAt: null }
      : { pausedMs: pause.pausedMs, pausedAt: t };
    setPause(next);
    savePause(active.id, next);
  }

  async function finishSession() {
    if (!active || busy) return;
    const current = active;
    const seconds = Math.round(elapsedMsAt(Date.now()) / 1000);
    setBusy(true);

    if (seconds < 3) {
      const { error } = await supabase.from('practice_sessions').delete().eq('id', current.id);
      setBusy(false);
      if (error) {
        toast(`Could not discard the session: ${error.message}`);
        return;
      }
      clearPause(current.id);
      setActive(null);
      setNote('');
      toast('Session was too short to save.');
      return;
    }

    const duration = Math.min(seconds, 86_400);
    const { error } = await supabase
      .from('practice_sessions')
      .update({
        ended_at: new Date().toISOString(),
        duration_seconds: duration,
        activity_name: category,
        note: note.slice(0, 300),
      })
      .eq('id', current.id);
    setBusy(false);
    if (error) {
      toast(`Could not save the session: ${error.message}`);
      return;
    }
    setSessions((prev) => [
      {
        id: current.id,
        category,
        seconds: duration,
        startedAt: current.startedAt,
        note: note.slice(0, 300),
        localDate: localDateKey(new Date(current.startedAt)),
      },
      ...prev,
    ]);
    clearPause(current.id);
    setActive(null);
    setNote('');
    toast(`Session saved: ${Math.max(1, Math.round(duration / 60))} min practiced.`);
  }

  async function saveSettings(next: HubSettings): Promise<boolean> {
    const { error } = await supabase.from('student_settings').upsert(
      {
        student_id: props.userId,
        daily_goal_minutes: next.dailyGoal,
        practice_plan: next.plan,
        piece: next.piece,
        passages: next.passages,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'student_id' },
    );
    if (error) {
      toast(`Could not save: ${error.message}`);
      return false;
    }
    setSettings(next);
    return true;
  }

  async function addNote(title: string, noteCategory: string, body: string): Promise<boolean> {
    const { data, error } = await supabase
      .from('practice_notes')
      .insert({ student_id: props.userId, title, category: noteCategory, body })
      .select('id,created_at')
      .single();
    if (error || !data) {
      toast(`Could not save the note: ${error?.message ?? 'unknown error'}`);
      return false;
    }
    setNotes((prev) => [{ id: data.id, title, category: noteCategory, body, createdAt: data.created_at }, ...prev]);
    return true;
  }

  function go(next: PageId) {
    setPage(next);
    setMenuOpen(false);
  }

  if (!mounted) return <div className="th-root" />;

  const paused = pause.pausedAt !== null;
  const hub: HubApi = {
    now,
    sessions,
    active,
    paused,
    elapsedSeconds: Math.floor(elapsedMsAt(now) / 1000),
    settings,
    notes,
    ensembles: props.ensembles,
    ensembleId,
    setEnsembleId,
    category,
    setCategory,
    note,
    setNote,
    busy,
    startSession,
    togglePause,
    finishSession,
    saveSettings,
    addNote,
    toast,
    go,
  };

  const initial = (props.name.trim()[0] ?? 'S').toUpperCase();
  const dateLabel = new Date(now).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase();
  const navButton = (item: { id: PageId; icon: string; label: string }) => (
    <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => go(item.id)}>
      <i>{item.icon}</i> {item.label}
    </button>
  );

  return (
    <div className="th-root">
      <div className={`toast ${toastMessage ? 'show' : ''}`} role="status">{toastMessage}</div>
      <div className="app">
        <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
          <div className="side-brand">
            <span className="brand-mark mini">♫</span>
            <span>ENSEMBL<b>R</b></span>
          </div>
          <div className="side-label">WORKSPACE</div>
          <nav className="nav">
            {WORKSPACE.map(navButton)}
            <div className="side-label tools-label">TOOLBOX</div>
            {TOOLBOX.map(navButton)}
          </nav>
          <div className="sidebar-bottom">
            <div className="profile-chip">
              <div className="avatar">{initial}</div>
              <div>
                <b>{props.name}</b>
                <small>{props.username ? `@${props.username}` : 'Student'}</small>
              </div>
            </div>
            <form action="/auth/signout" method="post">
              <button className="nav-item signout"><i>↪</i> Sign out</button>
            </form>
          </div>
        </aside>

        <main className="main-area">
          <header className="topbar">
            <button className="mobile-menu" onClick={() => setMenuOpen((v) => !v)} aria-label="Menu">☰</button>
            <div>
              <div className="eyebrow">{dateLabel}</div>
              <h2>{HEADINGS[page]}</h2>
            </div>
            <div className="top-actions">
              <span className="live-dot" />
              <span className="muted small">{active ? (paused ? 'Session paused' : 'Practicing') : 'Practice mode'}</span>
              <div className="top-avatar">{initial}</div>
            </div>
          </header>

          {page === 'overview' && <Overview hub={hub} name={props.name} />}
          {page === 'timer' && <TimerPage hub={hub} />}
          {page === 'planner' && <Planner hub={hub} />}
          {page === 'analytics' && <Analytics hub={hub} />}
          {page === 'metronome' && <MetronomePage />}
          {page === 'scales' && <Scales hub={hub} />}
          {page === 'notes' && <Notes hub={hub} />}
          {page === 'repertoire' && <Repertoire hub={hub} />}

          <footer className="app-footer">ENSEMBLR <span>•</span> Your practice, your progress.</footer>
        </main>
      </div>
    </div>
  );
}
