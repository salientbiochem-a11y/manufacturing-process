import { NextResponse } from 'next/server';
import { getAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { generateImage, runModel } from '@/lib/ai/openai';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const MAX_IMAGES = 2;
const KINDS = ['process_flow', 'plant_overview'] as const;
type Kind = (typeof KINDS)[number];

const KIND_BRIEF: Record<Kind, string> = {
  process_flow:
    'a clean process-flow illustration: numbered stages left to right (raw material receipt, preparation, main process stages, quality check, packaging, storage), simple equipment icons connected by arrows',
  plant_overview:
    'a clean isometric overview of a generic plant section showing the main equipment types implied by the process (vessels, filtration, drying or other unit operations as applicable), storage tanks and a QC lab, in a tidy layout',
};

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'Not authorized.' }, { status: 401 });

  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { kind?: string };
  const kind = body.kind as Kind;
  if (!KINDS.includes(kind)) return NextResponse.json({ error: 'Unknown image kind.' }, { status: 400 });

  const { supabase } = admin;

  const { data: project } = await supabase.from('research_projects').select('*').eq('id', id).single();
  if (!project) return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
  if (project.blocked) {
    return NextResponse.json({ error: 'Image generation is withheld for this product.' }, { status: 403 });
  }

  const { count } = await supabase
    .from('project_images')
    .select('id', { count: 'exact', head: true })
    .eq('project_id', id);
  if ((count ?? 0) >= MAX_IMAGES) {
    return NextResponse.json({ error: `Image limit reached (${MAX_IMAGES} per project).` }, { status: 400 });
  }

  const { data: secs } = await supabase
    .from('project_sections')
    .select('section, content, status')
    .eq('project_id', id)
    .in('section', ['product', 'process', 'flow']);
  const done = (secs ?? []).filter((s: { status: string }) => s.status === 'done');
  if (!done.some((s: { section: string }) => s.section === 'process') || !done.some((s: { section: string }) => s.section === 'flow')) {
    return NextResponse.json({ error: 'Run the research (process and flowchart) first. Images are built from it.' }, { status: 400 });
  }
  const data = done
    .map((s: { section: string; content: unknown }) => `### ${s.section}\n${JSON.stringify(s.content).slice(0, 7000)}`)
    .join('\n\n');

  try {
    // Step 1: turn the researched data into an image prompt.
    const written = await runModel({
      instructions:
        'You write prompts for an image generation model. Output only the prompt text (max 900 characters), no quotes or commentary.',
      prompt: `Write an image prompt for ${KIND_BRIEF[kind]} for manufacturing "${project.product_name}". Base every element strictly on the researched data below; do not invent steps or equipment that are not implied by it. Style: professional technical illustration, light neutral background, navy and blue palette, flat vector look. Use at most numbers or very short labels (image models garble text). No company names, logos or brands. No people.\n\nRESEARCHED DATA:\n${data}`,
      maxOutputTokens: 600,
    });
    const prompt = written.text.trim().slice(0, 1200);

    // Step 2: generate the image.
    const img = await generateImage(prompt);

    const path = `${id}/generated/${Date.now()}-${kind}.png`;
    const storage = createAdminClient().storage.from('project-files');
    const { error: upErr } = await storage.upload(path, img.bytes, { contentType: 'image/png', upsert: false });
    if (upErr) throw new Error(upErr.message);

    // The database trigger enforces the 2-image cap even under concurrent requests.
    const { error: insErr } = await supabase
      .from('project_images')
      .insert({ project_id: id, kind, prompt, storage_path: path, model: img.model });
    if (insErr) {
      await storage.remove([path]);
      throw new Error(insErr.message);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Image generation failed.' }, { status: 500 });
  }
}
