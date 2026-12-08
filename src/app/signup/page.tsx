'use client';
import Link from 'next/link';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Music2 } from 'lucide-react';

// Public sign-up creates a teacher (director) account. Students are created by
// their director from the dashboard, so they never sign up here.
export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: name.trim() } },
      });
      if (error) throw error;
      setMessage(
        data.session
          ? 'Account created. Taking you to your dashboard…'
          : 'Check your email to confirm your account, then log in.',
      );
      if (data.session) window.location.assign('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#11111b] p-8">
        <Link href="/" className="mb-8 flex items-center gap-3 text-lg font-bold">
          <span className="rounded-lg bg-violet-500 p-2"><Music2 /></span>Ensemblr
        </Link>
        <h1 className="text-2xl font-semibold">Create your teacher account</h1>
        <p className="mt-2 text-sm text-zinc-400">Set up your ensemble, then add students with usernames and passwords.</p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block text-sm text-zinc-300">
            Full name
            <input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)}
              className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 outline-none focus:border-violet-400" />
          </label>
          <label className="block text-sm text-zinc-300">
            Email
            <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
              className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 outline-none focus:border-violet-400" />
          </label>
          <label className="block text-sm text-zinc-300">
            Password
            <input required minLength={10} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)}
              className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 outline-none focus:border-violet-400" />
            <span className="mt-1 block text-xs text-zinc-500">Use at least 10 characters.</span>
          </label>
          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          {message && <p role="status" className="text-sm text-emerald-300">{message}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-violet-500 py-3 font-semibold text-white disabled:opacity-50">
            {busy ? 'Creating account…' : 'Create account'}
          </button>
        </form>
        <p className="mt-6 text-sm text-zinc-500">
          Already registered? <Link className="text-violet-300" href="/login">Log in</Link>
        </p>
      </div>
    </main>
  );
}
