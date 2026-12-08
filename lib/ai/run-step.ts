import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/server';
import { runModel, parseJson, type Source } from '@/lib/ai/openai';
import {
  BLOCKED_ALLOWED,
  NEEDS,
  SCHEMA,
  STEP_ORDER,
  SYSTEM,
  USES_WEB,
  taskFor,
  type StepKey,
  type Tier,
} from '@/lib/ai/steps';

export type StepResult = { ok: boolean; blocked?: boolean; withheld?: boolean; error?: string };

const TIERS: Tier[] = ['standard', 'elevated', 'restricted'];

async function saveSection(
  supabase: SupabaseClient,
  projectId: string,
  section: StepKey,
  patch: { status: 'running' | 'done' | 'error' | 'withheld'; content?: unknown; sources?: Source[]; error?: string | null }
) {
  await supabase.from('project_sections').upsert(
    {
      project_id: projectId,
      section,
      status: patch.status,
      content: patch.content ?? null,
      sources: patch.sources ?? [],
      error: patch.error ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'project_id,section' }
  );
}

async function refreshOverallStatus(supabase: SupabaseClient, projectId: string) {
  const { data } = await supabase.from('project_sections').select('section, status').eq('project_id', projectId);
  const rows = (data ?? []) as { section: string; status: string }[];
  const finished = STEP_ORDER.every((s) => rows.some((r) => r.section === s && (r.status === 'done' || r.status === 'withheld')));
  await supabase
    .from('research_projects')
    .update({ status: finished ? 'completed' : 'in_progress' })
    .eq('id', projectId);
}

async function loadPdfs(supabase: SupabaseClient, projectId: string) {
  const { data } = await supabase
    .from('project_documents')
    .select('title, storage_path')
    .eq('project_id', projectId)
    .order('created_at', { ascending: true });
  const docs = ((data ?? []) as { title: string; storage_path: string }[]).filter((d) =>
    d.storage_path.toLowerCase().endsWith('.pdf')
  );
  const admin = createAdminClient();
  const files: { filename: string; base64: string }[] = [];
  for (const d of docs.slice(0, 5)) {
    const { data: blob } = await admin.storage.from('project-files').download(d.storage_path);
    if (!blob) continue;
    const buf = Buffer.from(await blob.arrayBuffer());
    files.push({ filename: d.title, base64: buf.toString('base64') });
  }
  return files;
}

export async function runStep(supabase: SupabaseClient, projectId: string, step: StepKey): Promise<StepResult> {
  const { data: project } = await supabase.from('research_projects').select('*').eq('id', projectId).single();
  if (!project) return { ok: false, error: 'Project not found.' };

  const blocked: boolean = Boolean(project.blocked);
  const tier: Tier = TIERS.includes(project.risk_tier) ? project.risk_tier : 'restricted';

  if (blocked && !BLOCKED_ALLOWED.includes(step)) {
    await saveSection(supabase, projectId, step, {
      status: 'withheld',
      error: project.blocked_reason || 'Withheld by the hazard screen.',
    });
    await refreshOverallStatus(supabase, projectId);
    return { ok: true, withheld: true };
  }

  await saveSection(supabase, projectId, step, { status: 'running' });

  try {
    const { data: secs } = await supabase
      .from('project_sections')
      .select('section, content, status')
      .eq('project_id', projectId);
    const prior = NEEDS[step]
      .map((k) => {
        const s = (secs ?? []).find((x: { section: string; status: string }) => x.section === k && x.status === 'done');
        return s ? `### ${k}\n${JSON.stringify(s.content).slice(0, 9000)}` : '';
      })
      .filter(Boolean)
      .join('\n\n');

    const context = [
      `Product: ${project.product_name}`,
      `Country / region focus: ${project.region ?? 'India'}`,
      `CAS number (user-provided): ${project.cas_number ?? 'not provided'}`,
      `Intended application: ${project.intended_application ?? 'not provided'}`,
      `Target quality / commercial requirements: ${project.target_quality ?? 'not provided'}`,
      step === 'product' ? '' : `Hazard risk tier: ${tier}`,
    ]
      .filter(Boolean)
      .join('\n');

    const prompt = [
      context,
      `TASK:\n${taskFor(step, tier, blocked)}`,
      `Return one JSON object with exactly this shape (fill the arrays with as many real entries as the evidence supports):\n${SCHEMA[step]}`,
      prior ? `PRIOR RESEARCH FOR THIS PROJECT (use it; do not contradict it):\n${prior}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const files = step === 'product' ? await loadPdfs(supabase, projectId) : [];
    const web = USES_WEB[step] && !(blocked && step !== 'product');

    const out = await runModel({
      instructions: SYSTEM,
      prompt,
      files,
      webSearch: web,
      json: true,
      maxOutputTokens: step === 'flow' ? 4000 : 7000,
    });

    let content: unknown;
    try {
      content = parseJson(out.text);
    } catch {
      const fix = await runModel({
        instructions: SYSTEM,
        prompt: `Convert the following text into ONE valid JSON object with this shape, keeping all information:\n${SCHEMA[step]}\n\nTEXT:\n${out.text}`,
        json: true,
        maxOutputTokens: 7000,
      });
      content = parseJson(fix.text);
    }

    await saveSection(supabase, projectId, step, { status: 'done', content, sources: out.sources });

    let nowBlocked = false;
    if (step === 'product') {
      const c = content as {
        identity?: { chemical_name?: string; cas_number?: string };
        hazard_screen?: { risk_tier?: string; blocked?: boolean; blocked_reason?: string };
      };
      const hs = c.hazard_screen ?? {};
      // If the model gives no valid tier, fall back to the most conservative one.
      const newTier: Tier = TIERS.includes(hs.risk_tier as Tier) ? (hs.risk_tier as Tier) : 'restricted';
      nowBlocked = hs.blocked === true;
      const update: Record<string, unknown> = {
        risk_tier: newTier,
        blocked: nowBlocked,
        blocked_reason: nowBlocked ? hs.blocked_reason || 'Flagged by the hazard screen.' : null,
        status: 'in_progress',
      };
      if (!project.chemical_name && c.identity?.chemical_name) update.chemical_name = c.identity.chemical_name;
      if (!project.cas_number && c.identity?.cas_number) update.cas_number = c.identity.cas_number;
      await supabase.from('research_projects').update(update).eq('id', projectId);

      if (nowBlocked) {
        for (const s of STEP_ORDER) {
          if (BLOCKED_ALLOWED.includes(s)) continue;
          await saveSection(supabase, projectId, s, {
            status: 'withheld',
            error: (hs.blocked_reason as string) || 'Withheld by the hazard screen.',
          });
        }
      }
    }

    await refreshOverallStatus(supabase, projectId);
    return { ok: true, blocked: nowBlocked };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Unknown error';
    await saveSection(supabase, projectId, step, { status: 'error', error: message });
    return { ok: false, error: message };
  }
}
