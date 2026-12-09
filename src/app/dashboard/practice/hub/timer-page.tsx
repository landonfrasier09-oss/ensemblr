'use client';
import { PRACTICE_CATEGORIES, formatClock } from '@/lib/hub';
import type { HubApi } from './types';

export default function TimerPage({ hub }: { hub: HubApi }) {
  const state = hub.active ? (hub.paused ? 'SESSION PAUSED' : 'SESSION IN PROGRESS') : 'READY TO PRACTICE';
  const categories: string[] = [...PRACTICE_CATEGORIES];
  if (!categories.includes(hub.category)) categories.unshift(hub.category);

  return (
    <section className="page active">
      <div className="page-intro">
        <div className="eyebrow">STAY IN THE MOMENT</div>
        <h1>Practice timer</h1>
        <p className="muted">Track your session in real time. Your director can see your practice activity.</p>
      </div>
      <div className="practice-layout">
        <article className="panel timer-panel">
          <div className="timer-status">
            <span className="live-dot" style={{ background: hub.active && !hub.paused ? 'var(--green)' : '#77839b' }} />
            <span>{state}</span>
          </div>
          <div className="huge-timer">{formatClock(hub.elapsedSeconds)}</div>
          <div className="timer-progress"><div style={{ width: `${Math.min(100, hub.elapsedSeconds / 3600 * 100)}%` }} /></div>

          {hub.ensembles.length === 0 && (
            <div className="tip-box"><span>You are not in an ensemble yet. Ask your director to add you before you start.</span></div>
          )}
          {hub.ensembles.length > 1 && !hub.active && (
            <label className="field">Ensemble
              <select value={hub.ensembleId} onChange={(e) => hub.setEnsembleId(e.target.value)}>
                {hub.ensembles.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
          )}
          <label className="field">What are you practicing?
            <select value={hub.category} onChange={(e) => hub.setCategory(e.target.value)}>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="field">Session note
            <input value={hub.note} maxLength={300} onChange={(e) => hub.setNote(e.target.value)} placeholder="e.g. Focused on measures 12–20" />
          </label>

          <div className="timer-actions">
            <button className="btn primary" onClick={() => void hub.startSession()} disabled={!!hub.active || hub.busy || hub.ensembles.length === 0}>▶ Start</button>
            <button className="btn subtle" onClick={hub.togglePause} disabled={!hub.active}>{hub.paused ? '▶ Resume' : 'Ⅱ Pause'}</button>
            <button className="btn danger" onClick={() => void hub.finishSession()} disabled={!hub.active || hub.busy}>■ Finish session</button>
          </div>
          <p className="muted tiny center">The timer keeps running if you switch pages or refresh. Paused time is not counted.</p>
        </article>

        <article className="panel">
          <div className="eyebrow">SESSION GUIDE</div>
          <h3>Make the minutes count</h3>
          <div className="guide-steps">
            <div><b>01</b><span><strong>Set an intention</strong><small>Choose one thing to improve today.</small></span></div>
            <div><b>02</b><span><strong>Stay focused</strong><small>Work slowly and listen carefully.</small></span></div>
            <div><b>03</b><span><strong>Reflect</strong><small>Add a note before you finish.</small></span></div>
          </div>
          <div className="tip-box">💡 <span>Take short breaks when you feel tired. Consistent, relaxed playing beats pushing through fatigue.</span></div>
          <div className="tip-box" style={{ marginTop: 10 }}>🔒 <span>Your director can see your sessions (date, exercise, length, and note), your daily goal, plan, and repertoire. Journal notes stay private.</span></div>
        </article>
      </div>
    </section>
  );
}
