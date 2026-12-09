'use client';
import { useState } from 'react';
import type { PlanBlock } from '@/lib/hub';
import type { HubApi } from './types';

const clampMinutes = (n: number) => Math.max(1, Math.min(180, Math.round(n) || 1));
const clampGoal = (n: number) => Math.max(5, Math.min(300, Math.round(n) || 75));

export default function Planner({ hub }: { hub: HubApi }) {
  const [goal, setGoal] = useState(hub.settings.dailyGoal);
  const [blocks, setBlocks] = useState<PlanBlock[]>(hub.settings.plan);
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);
  const total = blocks.reduce((sum, b) => sum + b.minutes, 0);

  function addBlock() {
    const name = newName.trim();
    if (!name) return;
    setBlocks([...blocks, { name: name.slice(0, 60), minutes: 5 }]);
    setNewName('');
  }

  async function save() {
    setSaving(true);
    const ok = await hub.saveSettings({ ...hub.settings, dailyGoal: clampGoal(goal), plan: blocks });
    setSaving(false);
    if (ok) hub.toast('Practice plan saved.');
  }

  return (
    <section className="page active">
      <div className="page-intro">
        <div className="eyebrow">A PLAN WITH PURPOSE</div>
        <h1>Practice planner</h1>
        <p className="muted">Shape your daily routine. Your director can see your goal and plan.</p>
      </div>
      <div className="planner-head panel">
        <div>
          <div className="eyebrow">DAILY PRACTICE GOAL</div>
          <h3>{total} minutes planned</h3>
          <p className="muted small">Adjust each block to fit your day.</p>
        </div>
        <label className="field compact">Daily target (minutes)
          <input type="number" min={5} max={300} value={goal} onChange={(e) => setGoal(Number(e.target.value))} />
        </label>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div><div className="eyebrow">YOUR ROUTINE</div><h3>Practice blocks</h3></div>
        </div>
        <div className="planner-list">
          {blocks.length === 0 && <p className="muted small">No blocks yet. Add your first exercise below.</p>}
          {blocks.map((b, i) => (
            <div className="planner-row" key={`${b.name}-${i}`}>
              <div><b>{b.name}</b><small>Practice block {i + 1}</small></div>
              <input
                type="number" min={1} max={180} value={b.minutes} aria-label={`${b.name} minutes`}
                onChange={(e) => setBlocks(blocks.map((x, j) => (j === i ? { ...x, minutes: clampMinutes(Number(e.target.value)) } : x)))}
              />
              <button className="icon-btn" title="Remove exercise" onClick={() => setBlocks(blocks.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
        </div>
        <div className="field" style={{ flexDirection: 'row', alignItems: 'center' }}>
          <input value={newName} maxLength={60} onChange={(e) => setNewName(e.target.value)} placeholder="Add an exercise, e.g. Lip slurs" onKeyDown={(e) => { if (e.key === 'Enter') addBlock(); }} />
          <button className="btn subtle small-btn" onClick={addBlock} style={{ whiteSpace: 'nowrap' }}>＋ Add exercise</button>
        </div>
        <div className="planner-footer">
          <span className="muted small">Suggested routine. You can personalize everything.</span>
          <button className="btn primary" onClick={() => void save()} disabled={saving}>{saving ? 'Saving…' : 'Save practice plan'}</button>
        </div>
      </div>
    </section>
  );
}
