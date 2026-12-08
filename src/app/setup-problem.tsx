import Link from 'next/link';

// Shown when the server cannot reach or use the database. Explains the likely fixes.
export default function SetupProblem({ message }: { message: string }) {
  return (
    <main className="mx-auto grid min-h-screen max-w-xl place-items-center px-6">
      <div className="w-full rounded-3xl border border-amber-300/30 bg-[#11111b] p-8">
        <h1 className="text-xl font-semibold">Ensemblr can&apos;t reach its database</h1>
        <p className="mt-3 text-sm text-zinc-400">The server reported this problem:</p>
        <p className="mt-2 break-words rounded-xl bg-black/30 p-3 font-mono text-xs text-amber-200">{message}</p>
        <ul className="mt-5 list-disc space-y-2 pl-5 text-sm text-zinc-300">
          <li>In Vercel, check that NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are all set, then redeploy. Changes to environment variables only apply to new deployments.</li>
          <li>Check that the keys come from the same Supabase project where you ran supabase/schema.sql.</li>
          <li>If the message mentions a missing table such as profiles, run supabase/schema.sql in that project&apos;s SQL Editor.</li>
        </ul>
        <Link href="/" className="mt-6 inline-block text-sm text-violet-300">← Back to home</Link>
      </div>
    </main>
  );
}
