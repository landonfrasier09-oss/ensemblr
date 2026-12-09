'use client';
import { useState } from 'react';
import type { Passage, Piece } from '@/lib/hub';
import type { HubApi } from './types';

export default function Repertoire({ hub }: { hub: HubApi }) {
  const [piece, setPiece] = useState<Piece>(hub.settings.piece);
  const [newPassage, setNewPassage] = useState('');
  const [saving, setSaving] = useState(false);
  const passages = hub.settings.passages;
  const done = passages.filter((p) => p.done).length;

  async function savePiece() {
    setSaving(true);
    const ok = await hub.saveSettings({ ...hub.settings, piece });
    setSaving(false);
    if (ok) hub.toast('Repertoire details saved.');
  }

  async function savePassages(next: Passage[]) {
    await hub.saveSettings({ ...hub.settings, passages: next });
  }

  async function addPassage() {
    const name = newPassage.trim();
    if (!name) return;
    setNewPassage('');
    await savePassages([...passages, { name: name.slice(0, 100), done: false }]);
  }

  return (
    <section className="page active">
      <div className="page-intro">
        <div className="eyebrow">PREPARE WITH CONFIDENCE</div>
        <h1>Repertoire prep</h1>
        <p className="muted">A dedicated space for your prepared piece, goals, and performance progress. Your director can see this page.</p>
      </div>
      <div className="sem-hero panel">
        <div>
          <div className="eyebrow">THE MAIN EVENT</div>
          <h2>Prepared piece</h2>
          <p className="muted">Break the music into manageable sections and make every repetition count.</p>
        </div>
        <div className="sem-star">★</div>
      </div>
      <div className="sem-layout">
        <article className="panel">
          <div className="panel-heading"><div><div className="eyebrow">REPERTOIRE DETAILS</div><h3>Your piece</h3></div></div>
          <label className="field">Piece title<input value={piece.title ?? ''} maxLength={120} onChange={(e) => setPiece({ ...piece, title: e.target.value })} placeholder="Title of prepared piece" /></label>
          <label className="field">Composer<input value={piece.composer ?? ''} maxLength={120} onChange={(e) => setPiece({ ...piece, composer: e.target.value })} placeholder="Composer" /></label>
          <label className="field">Performance or audition date<input type="date" value={piece.date ?? ''} onChange={(e) => setPiece({ ...piece, date: e.target.value })} /></label>
          <label className="field">Performance goals
            <textarea rows={3} value={piece.goals ?? ''} maxLength={500} onChange={(e) => setPiece({ ...piece, goals: e.target.value })} placeholder="Tone, phrasing, accuracy, confidence..." />
          </label>
          <button className="btn primary" onClick={() => void savePiece()} disabled={saving}>{saving ? 'Saving…' : 'Save repertoire details'}</button>
        </article>
        <article className="panel">
          <div className="panel-heading">
            <div><div className="eyebrow">PASSAGE CHECKLIST</div><h3>Work section by section</h3></div>
            <span className="muted small">{done} / {passages.length} done</span>
          </div>
          <div className="passage-list">
            {passages.length === 0 && <p className="muted small">Add measures or sections you want to focus on.</p>}
            {passages.map((p, i) => (
              <div className={`passage-row ${p.done ? 'done' : ''}`} key={`${p.name}-${i}`}>
                <input type="checkbox" checked={p.done} onChange={(e) => void savePassages(passages.map((x, j) => (j === i ? { ...x, done: e.target.checked } : x)))} aria-label={p.name} />
                <span>{p.name}</span>
                <button onClick={() => void savePassages(passages.filter((_, j) => j !== i))} aria-label={`Remove ${p.name}`}>×</button>
              </div>
            ))}
          </div>
          <div className="field" style={{ flexDirection: 'row', alignItems: 'center' }}>
            <input value={newPassage} maxLength={100} onChange={(e) => setNewPassage(e.target.value)} placeholder="e.g. Measures 12–20" onKeyDown={(e) => { if (e.key === 'Enter') void addPassage(); }} />
            <button className="btn subtle small-btn" onClick={() => void addPassage()} style={{ whiteSpace: 'nowrap' }}>＋ Add</button>
          </div>
        </article>
      </div>
      <div className="panel audition-tips">
        <div className="eyebrow">PERFORMANCE MINDSET</div>
        <h3>Trust the preparation.</h3>
        <p className="muted">Practice performing, not just practicing. Run sections without stopping, listen critically to recordings, and give yourself time to rest.</p>
      </div>
    </section>
  );
}
