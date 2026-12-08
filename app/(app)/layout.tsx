import { redirect } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  // Only an active admin profile may use the app.
  const { data: profile } = await supabase.from('profiles').select('role, is_active').eq('id', user.id).maybeSingle();
  if (!profile || !profile.is_active || profile.role !== 'admin') {
    redirect('/no-access');
  }

  const { data: recent } = await supabase
    .from('research_projects')
    .select('id, product_name')
    .order('created_at', { ascending: false })
    .limit(20);

  return (
    <div className="shell">
      <Sidebar projects={(recent ?? []) as { id: string; product_name: string }[]} />
      <main className="main">{children}</main>
    </div>
  );
}
