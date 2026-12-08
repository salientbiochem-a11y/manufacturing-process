import { createClient } from '@/lib/supabase/server';

/** Returns the session client and user only if the caller is the active admin; otherwise null. */
export async function getAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from('profiles').select('role, is_active').eq('id', user.id).maybeSingle();
  if (!profile || !profile.is_active || profile.role !== 'admin') return null;
  return { supabase, user };
}
