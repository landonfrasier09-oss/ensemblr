import Link from 'next/link';
import { Music2, AudioLines, ChartNoAxesCombined, Users, ArrowRight, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';

export default async function Home() {
  let signedIn = false;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    signedIn = !!data.user;
  } catch { /* Landing page remains available before environment setup. */ }

  return <main className="min-h-screen overflow-hidden">
    <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
      <Link href="/" className="flex items-center gap-3 text-xl font-bold tracking-tight"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500 text-white"><Music2 size={23}/></span>Ensemblr</Link>
      <nav className="flex items-center gap-3">
        {signedIn ? <Link className="rounded-xl bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-400" href="/dashboard">Dashboard <ArrowRight className="ml-1 inline" size={15}/></Link> : <>
          <Link href="/login" className="rounded-xl px-4 py-2.5 text-sm text-zinc-300 hover:bg-white/5">Log in</Link>
          <Link href="/signup" className="rounded-xl bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-400">Create account</Link>
        </>}
      </nav>
    </header>
    <section className="mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-20 lg:grid-cols-[1.05fr_.95fr] lg:pt-28">
      <div>
        <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/10 px-4 py-2 text-xs font-medium tracking-wide text-violet-200"><span className="h-2 w-2 rounded-full bg-violet-400"/> THE FUTURE OF ENSEMBLE PRACTICE</div>
        <h1 className="max-w-2xl text-5xl font-semibold leading-[1.08] tracking-tight sm:text-7xl">Practice with purpose. <span className="text-violet-400">Perform together.</span></h1>
        <p className="mt-7 max-w-xl text-lg leading-8 text-zinc-400">A connected practice platform for music directors and students. Track practice time, see who needs a check-in, and turn individual progress into ensemble growth.</p>
        <div className="mt-9 flex flex-wrap gap-3"><Link href="/signup" className="rounded-xl bg-violet-500 px-6 py-3.5 text-sm font-semibold text-white hover:bg-violet-400">Get started <ArrowRight className="ml-2 inline" size={16}/></Link><Link href="/login" className="rounded-xl border border-white/10 px-6 py-3.5 text-sm font-semibold text-zinc-200 hover:bg-white/5">Sign in</Link></div>
        <div className="mt-12 flex items-center gap-3 text-xs text-zinc-500"><ShieldCheck size={16} className="text-violet-300"/> Built for teachers who manage student accounts. Practice data is private to each student and their director.</div>
      </div>
      <div className="relative">
        <div className="absolute -inset-8 rounded-full bg-violet-600/10 blur-3xl"/>
        <div className="relative rounded-3xl border border-white/10 bg-[#11111b] p-5 shadow-2xl shadow-violet-950/30">
          <div className="flex items-center justify-between border-b border-white/10 pb-4"><div><p className="text-sm font-semibold">Director overview</p><p className="mt-1 text-xs text-zinc-500">Ensemble snapshot · Preview</p></div><span className="rounded-lg bg-violet-400/10 px-3 py-1.5 text-xs text-violet-200">This week</span></div>
          <div className="mt-5 grid grid-cols-3 gap-3">{[['Students','48'],['Practice','1,284m'],['Sections','6']].map(([a,b])=><div key={a} className="rounded-xl border border-white/5 bg-white/[.025] p-3"><p className="text-xs text-zinc-500">{a}</p><p className="mt-2 text-xl font-semibold">{b}</p></div>)}</div>
          <div className="mt-5 rounded-xl border border-white/5 bg-white/[.025] p-4"><div className="mb-5 flex items-center justify-between"><span className="text-sm font-medium">Weekly practice activity</span><ChartNoAxesCombined size={17} className="text-violet-300"/></div><div className="flex h-36 items-end gap-3">{[38,65,49,78,56,92,70].map((v,i)=><div key={i} className="flex h-full flex-1 flex-col justify-end gap-2"><div className="rounded-t-md bg-gradient-to-t from-violet-700 to-violet-400" style={{height:`${v}%`}}/><span className="text-center text-[10px] text-zinc-500">{['M','T','W','T','F','S','S'][i]}</span></div>)}</div></div>
          <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-xl border border-white/5 bg-white/[.025] p-3"><Users size={17} className="text-violet-300"/><p className="mt-2 text-xs text-zinc-400">Student progress</p><p className="mt-1 text-sm font-semibold">Practice history</p></div><div className="rounded-xl border border-white/5 bg-white/[.025] p-3"><AudioLines size={17} className="text-violet-300"/><p className="mt-2 text-xs text-zinc-400">Practice tracking</p><p className="mt-1 text-sm font-semibold">Live session activity</p></div></div>
          <p className="mt-3 text-center text-[10px] text-zinc-600">Illustrative preview — not live student data</p>
        </div>
      </div>
    </section>
    <section className="border-t border-white/5 bg-white/[.015] px-6 py-16"><div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-3">{[[Music2,'Practice tracking','Build consistent habits with session history, streaks and a built-in metronome.'],[AudioLines,'Student practice history','Track practice sessions and build consistent rehearsal habits.'],[ChartNoAxesCombined,'Ensemble progress','See section practice patterns and a weekly guidance list for rehearsal planning.']].map(([Icon,title,desc])=><div key={title as string} className="rounded-2xl border border-white/5 bg-[#101019] p-6"><Icon size={23} className="text-violet-300"/><h2 className="mt-5 font-semibold">{title as string}</h2><p className="mt-2 text-sm leading-6 text-zinc-500">{desc as string}</p></div>)}</div></section>
    <footer className="px-6 py-8 text-center text-xs text-zinc-600">ENSEMBLR · PRACTICE WITH PURPOSE</footer>
  </main>;
}
