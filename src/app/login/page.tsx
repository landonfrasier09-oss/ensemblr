'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { loginEmail } from '@/lib/username';
import { Music2 } from 'lucide-react';

export default function Login() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email: loginEmail(identifier), password });
      if (error) throw error;
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setError(
        message.toLowerCase().includes('invalid login')
          ? 'Incorrect username or password.'
          : message || 'Unable to sign in. Check your configuration.',
      );
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-5">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#11111b] p-8">
        <Link href="/" className="mb-8 flex items-center gap-3 text-lg font-bold">
          <span className="rounded-lg bg-violet-500 p-2"><Music2 /></span>Ensemblr
        </Link>
        <h1 className="text-2xl font-semibold">Welcome back</h1>
        <p className="mt-2 text-sm text-zinc-400">Teachers sign in with email. Students sign in with the username their director gave them.</p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block text-sm text-zinc-300">
            Email or username
            <input
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 outline-none focus:border-violet-400"
            />
          </label>
          <label className="block text-sm text-zinc-300">
            Password
            <input
              required
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 outline-none focus:border-violet-400"
            />
          </label>
          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-violet-500 py-3 font-semibold text-white disabled:opacity-50">
            {busy ? 'Signing in…' : 'Log in'}
          </button>
        </form>
        <p className="mt-6 text-sm text-zinc-500">
          New teacher? <Link className="text-violet-300" href="/signup">Create an account</Link>
        </p>
      </div>
    </main>
  );
}
