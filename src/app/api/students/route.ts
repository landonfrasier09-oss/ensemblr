import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { tryGetProfile } from '@/lib/auth';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, USERNAME_PATTERN, normalizeUsername, studentEmail } from '@/lib/username';

// Creates a student account (username + password) and adds the student to an ensemble.
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });

  const result = await tryGetProfile(user);
  if ('error' in result) return NextResponse.json({ error: result.error }, { status: 500 });
  const director = result.profile;
  if (director.role !== 'director') return NextResponse.json({ error: 'Director access required.' }, { status: 403 });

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

  // RLS limits these lookups to the director's own ensembles and sections.
  const { data: ensemble } = await supabase.from('ensembles').select('id').eq('id', ensembleId).maybeSingle();
  if (!ensemble) return NextResponse.json({ error: 'Ensemble not found.' }, { status: 404 });
  if (sectionId) {
    const { data: section } = await supabase.from('sections').select('id').eq('id', sectionId).eq('ensemble_id', ensembleId).maybeSingle();
    if (!section) return NextResponse.json({ error: 'That section does not belong to this ensemble.' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: { user: created }, error: createError } = await admin.auth.admin.createUser({
    email: studentEmail(username),
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, username },
    app_metadata: { role: 'student' },
  });
  if (createError || !created) {
    const taken = createError?.message?.toLowerCase().includes('already');
    return NextResponse.json(
      { error: taken ? `The username "${username}" is already taken. Try another.` : createError?.message ?? 'Could not create the student.' },
      { status: taken ? 409 : 400 },
    );
  }

  const rollback = async () => { await admin.auth.admin.deleteUser(created.id); };

  const { error: profileError } = await admin.from('profiles').insert({
    id: created.id, full_name: fullName, username, role: 'student',
  });
  if (profileError) {
    await rollback();
    return NextResponse.json({ error: 'Could not create the student profile. Please try again.' }, { status: 500 });
  }

  const { error: memberError } = await admin.from('ensemble_members').insert({
    ensemble_id: ensembleId, student_id: created.id, section_id: sectionId, status: 'active',
  });
  if (memberError) {
    await rollback();
    return NextResponse.json({ error: 'Could not add the student to the ensemble. Please try again.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, message: `Created ${fullName} (username: ${username}).` });
}
