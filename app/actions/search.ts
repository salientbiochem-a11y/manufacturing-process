'use server';

import { redirect } from 'next/navigation';
import { createClient, createAdminClient } from '@/lib/supabase/server';

const MAX_TOTAL_BYTES = 4 * 1024 * 1024; // Vercel request-body limit (~4.5 MB)

const FILE_FIELDS: { field: string; docType: 'tds' | 'spec' | 'image' | 'sds' | 'coa' | 'reference' }[] = [
  { field: 'tds', docType: 'tds' },
  { field: 'spec', docType: 'spec' },
  { field: 'image', docType: 'image' },
  { field: 'sds', docType: 'sds' },
  { field: 'coa', docType: 'coa' },
  { field: 'refs', docType: 'reference' },
];

function text(formData: FormData, key: string): string | null {
  const v = String(formData.get(key) ?? '').trim();
  return v ? v : null;
}

function fail(message: string): never {
  redirect('/search/new?error=' + encodeURIComponent(message));
}

export async function createSearch(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const productName = text(formData, 'product_name');
  if (!productName) fail('Product / chemical name is required.');

  const region = text(formData, 'region');
  if (!region) fail('Country / region is required.');

  const url = text(formData, 'competitor_url');
  if (url && !/^https?:\/\//i.test(url)) fail('Competitor website must start with http:// or https://');

  // Collect files first so the size limit can be checked before anything is saved.
  const files: { file: File; docType: (typeof FILE_FIELDS)[number]['docType'] }[] = [];
  let totalBytes = 0;
  for (const { field, docType } of FILE_FIELDS) {
    for (const entry of formData.getAll(field)) {
      if (entry instanceof File && entry.size > 0) {
        files.push({ file: entry, docType });
        totalBytes += entry.size;
      }
    }
  }
  if (totalBytes > MAX_TOTAL_BYTES) {
    fail('Uploaded files total more than 4 MB. Upload fewer or smaller files for now (larger uploads are planned).');
  }

  const { data: project, error } = await supabase
    .from('research_projects')
    .insert({
      product_name: productName,
      region,
      cas_number: text(formData, 'cas_number'),
      competitor_brand: text(formData, 'competitor_brand'),
      competitor_manufacturer: text(formData, 'competitor_manufacturer'),
      competitor_url: url,
      intended_application: text(formData, 'intended_application'),
      target_quality: text(formData, 'target_quality'),
    })
    .select('id')
    .single();

  if (error || !project) fail('Could not save the search: ' + (error?.message ?? 'unknown error'));

  // Files go to the private bucket via the server only.
  let failed = 0;
  if (files.length > 0) {
    const admin = createAdminClient();
    for (const { file, docType } of files) {
      const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120) || 'file';
      const path = `${project.id}/${docType}/${Date.now()}-${safeName}`;
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { error: upErr } = await admin.storage
        .from('project-files')
        .upload(path, bytes, { contentType: file.type || 'application/octet-stream', upsert: false });
      if (upErr) {
        failed++;
        continue;
      }
      const { error: docErr } = await supabase.from('project_documents').insert({
        project_id: project.id,
        doc_type: docType,
        title: file.name,
        storage_path: path,
      });
      if (docErr) failed++;
    }
  }

  // One project = one page; the AI research starts automatically there.
  redirect(`/project/${project.id}?autorun=1`);
}
