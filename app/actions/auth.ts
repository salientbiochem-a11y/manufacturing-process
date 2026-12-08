'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

/** The single login ID (e.g. "admin") maps to a fixed internal e-mail address. */
function toEmail(username: string) {
  return username.includes('@') ? username : `${username}@manufacturing.local`;
}

export async function login(formData: FormData) {
  const username = String(formData.get('username') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  if (!username || !password) redirect('/login?error=1');

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: toEmail(username), password });
  if (error) redirect('/login?error=1');

  redirect('/');
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}

export async function changePassword(formData: FormData) {
  const current = String(formData.get('current') ?? '');
  const next = String(formData.get('next') ?? '');
  const confirm = String(formData.get('confirm') ?? '');

  if (next.length < 8) redirect('/account?error=' + encodeURIComponent('New password must be at least 8 characters.'));
  if (next !== confirm) redirect('/account?error=' + encodeURIComponent('New passwords do not match.'));

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) redirect('/login');

  // Re-check the current password before allowing a change.
  const { error: verifyError } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
  if (verifyError) redirect('/account?error=' + encodeURIComponent('Current password is incorrect.'));

  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) redirect('/account?error=' + encodeURIComponent(error.message));

  redirect('/account?ok=1');
}
