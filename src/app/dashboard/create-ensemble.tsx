'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function CreateEnsemble() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/ensembles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create ensemble.');
      setName('');
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not create ensemble.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap gap-2">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Concert Band"
        maxLength={100}
        required
        className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm"
      />
      <button disabled={busy} className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-semibold disabled:opacity-50">
        {busy ? 'Creating…' : 'Create ensemble'}
      </button>
      {message && <p role="alert" className="w-full text-sm text-amber-200">{message}</p>}
    </form>
  );
}
