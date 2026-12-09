'use client';
import { formatClock, formatDuration, lastDays, localDateKey, practiceStreak, sessionDay } from '@/lib/hub';
import type { HubApi } from './types';

export default function Overview({ hub, name }: { hub: HubApi; name: string }) {
  const nowDate = new Date(hub.now);
  const today = localDateKey(nowDate);
  const week = new Set(lastDays(nowDate, 7));
  const live = hub.active ? hub.elapsedSeconds : 0;
  const todaySec = hub.sessions.filter((s) => sessionDay(s) === today).reduce((a, s) => a + s.seconds, 0) + live;
  const weekSec = hub.sessions.filter((s) => week.has(sessionDay(s))).reduce((a, s) => a + s.seconds, 0) + live;
  const goal = hub.settings.dailyGoal;
  const percent = Math.min(100, Math.round(todaySec / 60 / goal * 100));
  const streak = practiceStreak(hub.sessions, nowDate);
  const noEnsemble = hub.ensembles.length === 0;

  async function start() {
    if (hub.active) {
      hub.go('timer');
      return;
    }
    if (await hub.startSession()) hub.go('timer');
  }

  return (
    <section className="page active">
      {noEnsemble && (
        <div className="tip-box" style={{ marginBottom: 18 }}>
          <span>You are not in an ensemble yet, so practice can&apos;t be tracked. Ask your director to add you.</span>
        </div>
      )}
      <div className="welcome-row">
        <div>
          <div className="eyebrow">YOUR PROGRESS, AT A GLANCE</div>
          <h1>Good to see you, <span>{name.split(' ')[0] || 'musician'}</span>.</h1>
          <p className="muted">Small, focused sessions add up. Let&apos;s make today count.</p>
        </div>
        <button className="btn primary" onClick={start} disabled={noEnsemble || hub.busy}>
          {hub.active ? 'Open timer' : '＋ Start practicing'}
        </button>
      </div>

      <div className="stat-grid">
        <article className="stat-card">
          <div className="stat-top"><span>Today&apos;s practice</span><span className="stat-icon purple">◷</span></div>
          <strong>{formatDuration(todaySec)}</strong><small className="muted">Time practiced today</small>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span>This week</span><span className="stat-icon blue">⌁</span></div>
          <strong>{formatDuration(weekSec)}</strong><small className="muted">Total, last 7 days</small>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span>Sessions</span><span className="stat-icon orange">♫</span></div>
          <strong>{hub.sessions.length}</strong><small className="muted">Completed sessions</small>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span>Practice streak</span><span className="stat-icon green">✦</span></div>
          <strong>{streak} {streak === 1 ? 'day' : 'days'}</strong><small className="muted">Consecutive practice days</small>
        </article>
      </div>

      <div className="dashboard-grid">
        <article className="panel timer-feature">
          <div className="panel-heading">
            <div><div className="eyebrow">FOCUS SESSION</div><h3>{hub.active ? 'Session in progress' : 'Ready when you are'}</h3></div>
            <span className="pill"><span className="live-dot" /> LIVE TRACKING</span>
          </div>
          <div className="big-timer">{formatClock(hub.elapsedSeconds)}</div>
          <p className="muted center">
            {hub.active
              ? hub.paused ? 'Your session is paused. Resume when ready.' : "You're in a practice session. Stay focused."
              : 'Your next great session starts with one click.'}
          </p>
          <div className="timer-actions">
            <button className="btn primary" onClick={start} disabled={noEnsemble || hub.busy}>{hub.active ? 'Open timer' : '▶ Start session'}</button>
            <button className="btn subtle" onClick={() => hub.go('timer')}>Customize session</button>
          </div>
        </article>
        <article className="panel">
          <div className="panel-heading">
            <div><div className="eyebrow">DAILY TARGET</div><h3>Keep your momentum</h3></div>
            <span className="muted small">{Math.floor(todaySec / 60)} / {goal} min</span>
          </div>
          <div className="goal-ring-wrap">
            <div className="goal-ring" style={{ background: `conic-gradient(var(--accent) ${percent * 3.6}deg,#26334c 0deg)` }}>
              <div><strong>{percent}%</strong><small>of daily goal</small></div>
            </div>
          </div>
          <div className="goal-foot"><span>Daily goal</span><b>{goal} minutes</b></div>
          <button className="text-btn" onClick={() => hub.go('planner')}>Adjust your practice plan →</button>
        </article>
      </div>

      <div className="lower-grid">
        <article className="panel">
          <div className="panel-heading">
            <div><div className="eyebrow">YOUR ROUTINE</div><h3>Today&apos;s practice plan</h3></div>
            <button className="text-btn" onClick={() => hub.go('planner')}>Edit plan →</button>
          </div>
          <div className="plan-list">
            {hub.settings.plan.length === 0 && <p className="muted small">No practice blocks yet. Add some in the planner.</p>}
            {hub.settings.plan.map((p, i) => (
              <div className="plan-row" key={`${p.name}-${i}`}>
                <span className="plan-dot" /><span>{p.name}</span><small>{p.minutes} min</small>
              </div>
            ))}
          </div>
        </article>
        <article className="panel">
          <div className="panel-heading">
            <div><div className="eyebrow">RECENT ACTIVITY</div><h3>Latest sessions</h3></div>
            <button className="text-btn" onClick={() => hub.go('analytics')}>View all →</button>
          </div>
          <div className="activity-list">
            {hub.sessions.length === 0 && <p className="muted small">No sessions yet. Your practice history will appear here.</p>}
            {hub.sessions.slice(0, 4).map((s) => (
              <div className="activity-row" key={s.id}>
                <span className="activity-icon">♫</span>
                <span>{s.category}<small> · {new Date(s.startedAt).toLocaleDateString()}</small></span>
                <b>{formatDuration(s.seconds)}</b>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
