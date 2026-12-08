import { NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  USERNAME_PATTERN,
  normalizeUsername,
  studentEmail,
} from '@/lib/username';

// Creates a student account with a username and password, then adds the student
// to an ensemble. Only the signed-in director of that ensemble may do this.
export async function POST(request: Request) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (profile?.role !== 'director') return NextResponse.json({ error: 'Director access required.' }, { status: 403 });

  const body = await request.json().catch(() => null);
  const username = normalizeUsername(String(body?.username ?? ''));
  const password = String(body?.password ?? '');
  const fullName = String(body?.fullName ?? '').trim();
  const ensembleId = String(body?.ensembleId ?? '');
  const sectionId = body?.sectionId ? String(body.sectionId) : null;

  if (!USERNAME_PATTERN.test(username)) {
    return NextResponse.json({ error: 'Usernames are 3–30 characters: letters, numbers, dots, dashes or underscores.' }, { status: 400 });
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    return NextResponse.json({ error: `Passwords must be ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} characters.` }, { status: 400 });
  }
  if (!fullName || fullName.length > 100 || !ensembleId) {
    return NextResponse.json({ error: 'Enter the student name and choose an ensemble.' }, { status: 400 });
  }

  // Row-level security limits these lookups to the director's own ensembles.
  const { data: ensemble } = await supabase.from('ensembles').select('id').eq('id', ensembleId).eq('director_id', user.id).maybeSingle();
  if (!ensemble) return NextResponse.json({ error: 'Ensemble not found.' }, { status: 404 });

  if (sectionId) {
    const { data: section } = await supabase.from('sections').select('id').eq('id', sectionId).eq('ensemble_id', ensembleId).maybeSingle();
    if (!section) return NextResponse.json({ error: 'That section does not belong to this ensemble.' }, { status: 400 });
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceKey || !url) {
    return NextResponse.json({ error: 'Student accounts are not configured on the server. Add SUPABASE_SERVICE_ROLE_KEY.' }, { status: 503 });
  }
  const admin = createAdminClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: studentEmail(username),
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, username },
    app_metadata: { role: 'student' },
  });
  if (createError || !created.user) {
    const taken = createError?.message?.toLowerCase().includes('already');
    return NextResponse.json(
      { error: taken ? `The username "${username}" is already taken. Try another.` : createError?.message ?? 'Could not create the student.' },
      { status: taken ? 409 : 400 },
    );
  }

  const { error: memberError } = await admin.from('ensemble_members').insert({
    ensemble_id: ensembleId,
    student_id: created.user.id,
    section_id: sectionId,
    status: 'active',
  });
  if (memberError) {
    // Roll back so the username is not left taken without a roster entry.
    await admin.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: 'Could not add the student to the ensemble. Please try again.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, message: `Created ${fullName} (username: ${username}).` });
}
