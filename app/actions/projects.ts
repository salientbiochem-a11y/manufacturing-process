'use server';

import { redirect } from 'next/navigation';
import { getAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';

const CHUNK = 100;

/** Removes the stored files (uploads and generated images) that belong to the given projects. */
async function removeFiles(
  supabase: NonNullable<Awaited<ReturnType<typeof getAdmin>>>['supabase'],
  projectIds: string[]
) {
  const paths: string[] = [];
  for (let i = 0; i < projectIds.length; i += CHUNK) {
    const ids = projectIds.slice(i, i + CHUNK);
    const [{ data: docs }, { data: imgs }] = await Promise.all([
      supabase.from('project_documents').select('storage_path').in('project_id', ids),
      supabase.from('project_images').select('storage_path').in('project_id', ids),
    ]);
    for (const r of [...(docs ?? []), ...(imgs ?? [])] as { storage_path: string }[]) paths.push(r.storage_path);
  }
  if (paths.length === 0) return;
  const storage = createAdminClient().storage.from('project-files');
  for (let i = 0; i < paths.length; i += CHUNK) {
    await storage.remove(paths.slice(i, i + CHUNK));
  }
}

function back(msg: string): never {
  redirect('/?err=' + encodeURIComponent(msg));
}

export async function deleteProject(formData: FormData) {
  const admin = await getAdmin();
  if (!admin) redirect('/login');

  const id = String(formData.get('id') ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) back('Invalid project.');

  await removeFiles(admin.supabase, [id]);
  const { error } = await admin.supabase.from('research_projects').delete().eq('id', id);
  if (error) back('Could not delete the project: ' + error.message);

  redirect('/?deleted=1');
}

export async function deleteAllProjects(formData: FormData) {
  const admin = await getAdmin();
  if (!admin) redirect('/login');

  if (String(formData.get('confirm') ?? '').trim() !== 'DELETE') {
    back('Type DELETE (capital letters) to confirm deleting all projects.');
  }

  const { data } = await admin.supabase.from('research_projects').select('id');
  const ids = ((data ?? []) as { id: string }[]).map((r) => r.id);
  if (ids.length === 0) redirect('/?deleted=0');

  await removeFiles(admin.supabase, ids);
  for (let i = 0; i < ids.length; i += CHUNK) {
    const { error } = await admin.supabase.from('research_projects').delete().in('id', ids.slice(i, i + CHUNK));
    if (error) back('Could not delete all projects: ' + error.message);
  }

  redirect(`/?deleted=${ids.length}`);
}
