import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { tryGetProfile } from '@/lib/auth';

export async function POST(req: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });

  const result = await tryGetProfile(user);
  if ('error' in result) return NextResponse.json({ error: result.error }, { status: 500 });
  const profile = result.profile;
  if (profile.role !== 'director') return NextResponse.json({ error: 'Director access required.' }, { status: 403 });

  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? '').trim();
  if (!name || name.length > 100) return NextResponse.json({ error: 'Enter an ensemble name (up to 100 characters).' }, { status: 400 });

  const { data, error } = await db.from('ensembles').insert({ name, director_id: user.id }).select('id,name').single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ensemble: data });
}
