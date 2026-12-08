import type { User } from '@supabase/supabase-js';
import { createAdminClient } from './supabase/admin';

export type Role = 'director' | 'student';
export type Profile = { id: string; role: Role; fullName: string; username: string | null };

/**
 * Returns the user's profile, creating it on first visit if needed.
 * Student accounts always get a profile when the director creates them (see /api/students).
 * Any other account without a profile is a teacher account.
 */
export async function getProfile(user: User): Promise<Profile> {
  const admin = createAdminClient();
  const { data } = await admin
    .from('profiles')
    .select('id,role,full_name,username')
    .eq('id', user.id)
    .maybeSingle();
  if (data) {
    return { id: data.id, role: data.role as Role, fullName: data.full_name, username: data.username };
  }

  const role: Role = user.app_metadata?.role === 'student' ? 'student' : 'director';
  const fullName = String(user.user_metadata?.full_name ?? '');
  const { error } = await admin.from('profiles').insert({ id: user.id, full_name: fullName, role });
  if (error) throw new Error(`Could not create profile: ${error.message}`);
  return { id: user.id, role, fullName, username: null };
}
