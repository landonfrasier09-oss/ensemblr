import { createClient } from '@supabase/supabase-js';

// Service-role client. Bypasses row-level security, so use it only on the server
// and only after checking the caller's role yourself.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Server is missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  }
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}
