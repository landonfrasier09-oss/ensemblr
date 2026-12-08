'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH } from '@/lib/username';

// Lets a signed-in student change their own password.
export default function ChangePassword() {
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    setPassword('');
    setMessage('Password updated.');
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-[#11111b] p-5">
      <h2 className="font-semibold">Change password</h2>
      <form onSubmit={submit} className="mt-3 flex flex-wrap gap-2">
        <input
          required
          type="password"
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={MAX_PASSWORD_LENGTH}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="New password"
          autoComplete="new-password"
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm"
        />
        <button disabled={busy} className="rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/5 disabled:opacity-50">
          {busy ? 'Saving…' : 'Update password'}
        </button>
        {message && <p role="status" className="w-full text-sm text-violet-200">{message}</p>}
      </form>
    </section>
  );
}
