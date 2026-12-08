'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Music2 } from 'lucide-react';

export default function Login() {
  const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
  const [error,setError]=useState(''); const [busy,setBusy]=useState(false); const router=useRouter();
  async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');try{const supabase=createClient();const {error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;router.push('/dashboard');router.refresh();}catch(err){setError(err instanceof Error?err.message:'Unable to sign in. Check your configuration.');}finally{setBusy(false);}}
  return <main className="grid min-h-screen place-items-center px-5"><div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#11111b] p-8"><Link href="/" className="mb-8 flex items-center gap-3 text-lg font-bold"><span className="rounded-lg bg-violet-500 p-2"><Music2/></span>Ensemblr</Link><h1 className="text-2xl font-semibold">Welcome back</h1><p className="mt-2 text-sm text-zinc-400">Sign in to your Ensemblr account.</p><form onSubmit={submit} className="mt-7 space-y-4"><label className="block text-sm text-zinc-300">Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 outline-none focus:border-violet-400"/></label><label className="block text-sm text-zinc-300">Password<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 outline-none focus:border-violet-400"/></label>{error&&<p role="alert" className="text-sm text-rose-300">{error}</p>}<button disabled={busy} className="w-full rounded-xl bg-violet-500 py-3 font-semibold text-white disabled:opacity-50">{busy?'Signing in…':'Log in'}</button></form><p className="mt-6 text-sm text-zinc-500">New to Ensemblr? <Link className="text-violet-300" href="/signup">Create a director account</Link></p></div></main>;
}
