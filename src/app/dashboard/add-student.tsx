'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '@/lib/username';

type Ensemble = { id: string; name: string };
type Section = { id: string; name: string; ensemble_id: string };

export default function AddStudent({ ensembles, sections }: { ensembles: Ensemble[]; sections: Section[] }) {
  const router = useRouter();
  const [selectedId, setEnsembleId] = useState('');
  // Fall back to the first ensemble when nothing is selected yet or the list has just changed.
  const ensembleId = ensembles.find((x) => x.id === selectedId)?.id ?? ensembles[0]?.id ?? '';
  const [sectionId, setSectionId] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  // Only show sections that belong to the selected ensemble.
  const ensembleSections = useMemo(() => sections.filter((s) => s.ensemble_id === ensembleId), [sections, ensembleId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, username, password, ensembleId, sectionId: sectionId || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create the student.');
      setMessage(`${data.message} Share the username and password with the student.`);
      setFullName('');
      setUsername('');
      setPassword('');
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not create the student.');
    } finally {
      setBusy(false);
    }
  }

  if (ensembles.length === 0) {
    return <p className="text-sm text-amber-200">Create an ensemble before adding students.</p>;
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <input required maxLength={100} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Student full name"
        className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm" />
      <input
        required
        value={username}
        onChange={(e) => setUsername(e.target.value.toLowerCase())}
        placeholder="Username, e.g. maria.lopez"
        pattern="[a-z0-9][a-z0-9_.\-]{2,29}"
        title="3–30 characters: letters, numbers, dots, dashes or underscores"
        autoComplete="off"
        className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm"
      />
      <input
        required
        type="text"
        minLength={MIN_PASSWORD_LENGTH}
        maxLength={MAX_PASSWORD_LENGTH}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder={`Starting password (${MIN_PASSWORD_LENGTH}+ characters)`}
        autoComplete="off"
        className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm"
      />
      <select value={ensembleId} onChange={(e) => { setEnsembleId(e.target.value); setSectionId(''); }}
        className="rounded-xl border border-white/10 bg-[#191925] px-3 py-3 text-sm">
        {ensembles.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      <select value={sectionId} onChange={(e) => setSectionId(e.target.value)}
        className="rounded-xl border border-white/10 bg-[#191925] px-3 py-3 text-sm sm:col-span-1">
        <option value="">No section assigned</option>
        {ensembleSections.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      <button disabled={busy} className="rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold hover:bg-violet-400 disabled:opacity-50 sm:col-span-2">
        {busy ? 'Creating account…' : 'Create student account'}
      </button>
      {message && <p role="status" className="text-sm text-violet-200 sm:col-span-2">{message}</p>}
    </form>
  );
}
