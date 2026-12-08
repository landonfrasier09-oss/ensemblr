import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (profile?.role !== 'director') return NextResponse.json({ error: 'Director access required.' }, { status: 403 });
  const body = await request.json().catch(() => null);
  const email = String(body?.email ?? '').trim().toLowerCase();
  const fullName = String(body?.fullName ?? '').trim();
  const ensembleId = String(body?.ensembleId ?? '');
  const sectionId = body?.sectionId ? String(body.sectionId) : null;
  if (!/^\S+@\S+\.\S+$/.test(email) || !fullName || fullName.length > 100 || !ensembleId)
    return NextResponse.json({ error: 'Enter a valid email, student name, and ensemble.' }, { status: 400 });
  const { data: ensemble } = await supabase.from('ensembles').select('id').eq('id', ensembleId).eq('director_id', user.id).maybeSingle();
  if (!ensemble) return NextResponse.json({ error: 'Ensemble not found.' }, { status: 404 });
  if (sectionId) {
    const { data: section } = await supabase.from('sections').select('id').eq('id', sectionId).eq('ensemble_id', ensembleId).maybeSingle();
    if (!section) return NextResponse.json({ error: 'Section does not belong to this ensemble.' }, { status: 400 });
  }
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceKey || !url) return NextResponse.json({ error: 'Server invitation is not configured. Add SUPABASE_SERVICE_ROLE_KEY on the server.' }, { status: 503 });
  const admin = createAdminClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: invite, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, { data: { full_name: fullName } });
  if (inviteError || !invite.user) return NextResponse.json({ error: inviteError?.message ?? 'Invitation failed.' }, { status: 400 });
  const { error: memberError } = await admin.from('ensemble_members').upsert({ ensemble_id: ensembleId, student_id: invite.user.id, section_id: sectionId, status: 'active' }, { onConflict: 'ensemble_id,student_id' });
  if (memberError) return NextResponse.json({ error: 'Account invited, but roster assignment failed. Please retry assignment from the roster.' }, { status: 500 });
  return NextResponse.json({ ok: true, message: `Invitation sent to ${email}.` });
}
