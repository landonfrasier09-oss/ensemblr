'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

type Ensemble = { id: string; name: string };

// Row-level security ensures only the ensemble's director can insert a section.
export default function CreateSection({ ensembles }: { ensembles: Ensemble[] }) {
  const router = useRouter();
  const [selectedId, setEnsembleId] = useState('');
  // The list can change after the first render (for example right after creating an ensemble),
  // so fall back to the first ensemble whenever the selection is empty or no longer exists.
  const ensembleId = ensembles.find((x) => x.id === selectedId)?.id ?? ensembles[0]?.id ?? '';
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const { error } = await createClient()
      .from('sections')
      .insert({ ensemble_id: ensembleId, name: name.trim() });
    setBusy(false);
    if (error) {
      setMessage(error.code === '23505' ? 'That section already exists in this ensemble.' : `Could not add the section: ${error.message}`);
      return;
    }
    setName('');
    setMessage('Section added.');
    router.refresh();
  }

  if (ensembles.length === 0) {
    return <p className="text-sm text-zinc-500">Create an ensemble first, then add sections such as Trumpets or Clarinets.</p>;
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap gap-2">
      <select
        value={ensembleId}
        onChange={(e) => setEnsembleId(e.target.value)}
        className="rounded-xl border border-white/10 bg-[#191925] px-3 py-2 text-sm"
      >
        {ensembles.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Section, e.g. Trumpets"
        maxLength={60}
        required
        className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm"
      />
      <button disabled={busy} className="rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/5 disabled:opacity-50">
        {busy ? 'Adding…' : 'Add section'}
      </button>
      {message && <p role="status" className="w-full text-sm text-violet-200">{message}</p>}
    </form>
  );
}
