'use client';
import { formatDuration, lastDays, localDateKey, sessionDay } from '@/lib/hub';
import type { HubApi } from './types';

function csvCell(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

export default function Analytics({ hub }: { hub: HubApi }) {
  const nowDate = new Date(hub.now);
  const sessions = hub.sessions;
  const total = sessions.reduce((a, s) => a + s.seconds, 0);
  const monthPrefix = localDateKey(nowDate).slice(0, 7);
  const monthSec = sessions.filter((s) => sessionDay(s).startsWith(monthPrefix)).reduce((a, s) => a + s.seconds, 0);

  const byDay = new Map<string, number>();
  for (const s of sessions) byDay.set(sessionDay(s), (byDay.get(sessionDay(s)) ?? 0) + s.seconds);
  const best = [...byDay.values()].sort((a, b) => b - a)[0];

  const days = lastDays(nowDate, 7);
  const values = days.map((d) => (byDay.get(d) ?? 0) / 60);
  const max = Math.max(10, ...values);

  function exportCsv() {
    const rows = [
      ['Date', 'Exercise', 'Duration seconds', 'Notes'],
      ...sessions.map((s) => [s.startedAt, s.category, s.seconds, s.note]),
    ];
    const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'practice-history.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="page active">
      <div className="page-intro">
        <div className="eyebrow">CONSISTENCY BUILDS CONFIDENCE</div>
        <h1>Your analytics</h1>
        <p className="muted">See how your practice is adding up over time.</p>
      </div>
      <div className="stat-grid compact-stats">
        <article className="stat-card"><span className="muted">Total practice</span><strong>{Math.floor(total / 3600)}h {Math.floor((total % 3600) / 60)}m</strong></article>
        <article className="stat-card"><span className="muted">Average session</span><strong>{formatDuration(sessions.length ? total / sessions.length : 0)}</strong></article>
        <article className="stat-card"><span className="muted">Best day</span><strong>{best ? formatDuration(best) : '—'}</strong></article>
        <article className="stat-card"><span className="muted">This month</span><strong>{formatDuration(monthSec)}</strong></article>
      </div>
      <div className="panel chart-panel">
        <div className="panel-heading">
          <div><div className="eyebrow">LAST 7 DAYS</div><h3>Practice minutes</h3></div>
          <span className="pill">WEEKLY VIEW</span>
        </div>
        <div className="chart">
          {days.map((d, i) => {
            const [y, m, dd] = d.split('-').map(Number);
            return (
              <div className="bar-wrap" key={d}>
                <em>{Math.round(values[i])}m</em>
                <div className="bar" style={{ height: `${Math.max(2, values[i] / max * 145)}px` }} />
                <small>{new Date(y, m - 1, dd).toLocaleDateString(undefined, { weekday: 'short' })}</small>
              </div>
            );
          })}
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div><div className="eyebrow">YOUR HISTORY</div><h3>Practice sessions</h3></div>
          <button className="text-btn" onClick={exportCsv} disabled={sessions.length === 0}>Export CSV ↓</button>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>DATE</th><th>EXERCISE</th><th>DURATION</th><th>NOTES</th></tr></thead>
            <tbody>
              {sessions.length === 0 && <tr><td colSpan={4}>No sessions recorded yet.</td></tr>}
              {sessions.slice(0, 100).map((s) => (
                <tr key={s.id}>
                  <td>{new Date(s.startedAt).toLocaleDateString()}</td>
                  <td>{s.category}</td>
                  <td>{formatDuration(s.seconds)}</td>
                  <td>{s.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
