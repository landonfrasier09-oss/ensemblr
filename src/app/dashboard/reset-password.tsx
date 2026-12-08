'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH } from '@/lib/username';

export default function ResetPassword({ studentId, name }: { studentId: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/students/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not reset the password.');
      setPassword('');
      setOpen(false);
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not reset the password.');
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-xs text-violet-300 hover:text-violet-200">
        Reset password
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <input
        required
        type="text"
        minLength={MIN_PASSWORD_LENGTH}
        maxLength={MAX_PASSWORD_LENGTH}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder={`New password for ${name}`}
        autoComplete="off"
        aria-label={`New password for ${name}`}
        className="w-48 rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-xs"
      />
      <button disabled={busy} className="rounded-lg bg-violet-500 px-3 py-1.5 text-xs font-semibold disabled:opacity-50">
        {busy ? 'Saving…' : 'Save'}
      </button>
      <button type="button" onClick={() => { setOpen(false); setMessage(''); }} className="text-xs text-zinc-500">Cancel</button>
      {message && <span role="alert" className="w-full text-xs text-amber-200">{message}</span>}
    </form>
  );
}
