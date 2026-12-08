import { NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '@/lib/username';

// Lets a director set a new password for a student in one of their ensembles.
export async function POST(request: Request) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (profile?.role !== 'director') return NextResponse.json({ error: 'Director access required.' }, { status: 403 });

  const body = await request.json().catch(() => null);
  const studentId = String(body?.studentId ?? '');
  const password = String(body?.password ?? '');
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    return NextResponse.json({ error: `Passwords must be ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} characters.` }, { status: 400 });
  }

  // Row-level security returns this row only if the student is in one of this director's ensembles.
  const { data: membership } = await supabase.from('ensemble_members').select('student_id').eq('student_id', studentId).limit(1).maybeSingle();
  if (!membership) return NextResponse.json({ error: 'Student not found in your ensembles.' }, { status: 404 });

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceKey || !url) return NextResponse.json({ error: 'Server is not configured for this action.' }, { status: 503 });

  const admin = createAdminClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { error } = await admin.auth.admin.updateUserById(studentId, { password });
  if (error) return NextResponse.json({ error: 'Could not reset the password. Please try again.' }, { status: 400 });

  return NextResponse.json({ ok: true, message: 'Password updated.' });
}
