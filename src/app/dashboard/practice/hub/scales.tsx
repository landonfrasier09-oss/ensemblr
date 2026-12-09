'use client';
import { useState } from 'react';
import { EASY_KEYS, HARD_KEYS, MAJOR_SCALES, SCALE_KEYS } from '@/lib/hub';
import type { HubApi } from './types';

type Difficulty = 'all' | 'easy' | 'challenging';

export default function Scales({ hub }: { hub: HubApi }) {
  const [key, setKey] = useState('B♭');
  const [difficulty, setDifficulty] = useState<Difficulty>('all');
  const [showNotes, setShowNotes] = useState(true);

  function randomize() {
    const pool = difficulty === 'easy' ? EASY_KEYS : difficulty === 'challenging' ? HARD_KEYS : SCALE_KEYS;
    setKey(pool[Math.floor(Math.random() * pool.length)]);
  }

  function practiceThis() {
    hub.setCategory('Scales');
    hub.setNote(`${key} major scale`);
    hub.go('timer');
  }

  return (
    <section className="page active">
      <div className="page-intro">
        <div className="eyebrow">KNOW YOUR KEYS</div>
        <h1>Scale trainer</h1>
        <p className="muted">Randomize your scale practice and build fluency in every key.</p>
      </div>
      <div className="scale-layout">
        <article className="panel scale-card">
          <div className="eyebrow">YOUR NEXT SCALE</div>
          <div className="scale-key">{key}</div>
          <div className="scale-type">Major scale</div>
          <div className="scale-notes">{showNotes ? MAJOR_SCALES[key].join(' · ') : 'Notes hidden. Try it from memory.'}</div>
          <div className="scale-actions">
            <button className="btn primary" onClick={randomize}>↻ Randomize scale</button>
            <button className="btn subtle" onClick={() => setShowNotes((v) => !v)}>{showNotes ? 'Hide notes' : 'Show notes'}</button>
            <button className="btn subtle" onClick={practiceThis}>Practice this scale</button>
          </div>
        </article>
        <article className="panel">
          <div className="eyebrow">PRACTICE CHALLENGE</div>
          <h3>Play it three ways</h3>
          <div className="guide-steps">
            <div><b>01</b><span><strong>Smooth</strong><small>Connect every note.</small></span></div>
            <div><b>02</b><span><strong>Articulated</strong><small>Use clear, even articulation.</small></span></div>
            <div><b>03</b><span><strong>With a metronome</strong><small>Keep a steady tempo in both directions.</small></span></div>
          </div>
          <label className="field">Difficulty
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
              <option value="all">All keys</option>
              <option value="easy">Concert-friendly keys</option>
              <option value="challenging">More challenging keys</option>
            </select>
          </label>
        </article>
      </div>
      <div className="panel">
        <div className="panel-heading"><div><div className="eyebrow">KEY REFERENCE</div><h3>Major scale keys</h3></div></div>
        <div className="key-grid">
          {SCALE_KEYS.map((k) => <button key={k} className="key-chip" onClick={() => setKey(k)}>{k}</button>)}
        </div>
      </div>
    </section>
  );
}
