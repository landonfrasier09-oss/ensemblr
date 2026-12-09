'use client';
import { useState } from 'react';
import type { HubApi } from './types';

const NOTE_CATEGORIES = ['General', 'Long tones', 'Technique', 'Repertoire', 'Ensemble music'];

export default function Notes({ hub }: { hub: HubApi }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('General');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!title.trim() || !body.trim()) {
      hub.toast('Add a title and some notes first.');
      return;
    }
    setSaving(true);
    const ok = await hub.addNote(title.trim().slice(0, 120), category, body.trim().slice(0, 5000));
    setSaving(false);
    if (ok) {
      setTitle('');
      setBody('');
      hub.toast('Practice note saved.');
    }
  }

  return (
    <section className="page active">
      <div className="page-intro">
        <div className="eyebrow">REFLECT AND IMPROVE</div>
        <h1>Practice notes</h1>
        <p className="muted">Keep track of what went well, what needs work, and what to try next. Your journal is private. Your director cannot read it.</p>
      </div>
      <div className="notes-layout">
        <article className="panel note-editor">
          <div className="eyebrow">NEW PRACTICE NOTE</div>
          <h3>Capture a thought</h3>
          <label className="field">Title<input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Better breath support today" /></label>
          <label className="field">Category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {NOTE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="field">Your notes
            <textarea rows={6} value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} placeholder="What did you work on? What improved? What should you revisit?" />
          </label>
          <button className="btn primary" onClick={() => void save()} disabled={saving}>{saving ? 'Saving…' : 'Save note'}</button>
        </article>
        <article className="panel">
          <div className="panel-heading"><div><div className="eyebrow">YOUR JOURNAL</div><h3>Saved notes</h3></div></div>
          <div className="notes-list">
            {hub.notes.length === 0 && <p className="muted small">Your saved reflections will show up here.</p>}
            {hub.notes.map((n) => (
              <div className="note-card" key={n.id}>
                <h4>{n.title}</h4>
                <p>{n.body}</p>
                <div className="note-meta"><span>{n.category}</span><span>{new Date(n.createdAt).toLocaleDateString()}</span></div>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
