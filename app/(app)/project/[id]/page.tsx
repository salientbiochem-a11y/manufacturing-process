import { notFound } from 'next/navigation';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import RunPanel from '@/components/RunPanel';
import ImagePanel from '@/components/ImagePanel';
import Flowchart, { type FlowNode } from '@/components/Flowchart';
import { Block } from '@/components/Render';
import SubmitButton from '@/components/SubmitButton';
import { deleteProject } from '@/app/actions/projects';
import { STEP_LABEL, STEP_ORDER, type StepKey } from '@/lib/ai/steps';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Section = {
  section: StepKey;
  status: string;
  content: Record<string, unknown> | null;
  sources: { title: string; url: string }[] | null;
  error: string | null;
};

const TITLES: Record<StepKey, string> = {
  product: '1. Product overview',
  market: '2. Competitors & large manufacturers',
  process: '3. Manufacturing route',
  raw_materials: '4. Raw materials & raw material COA',
  fg_qc: '5. Finished goods QC, in-process QC & COA',
  safety: '6. Process safety & EHS',
  rft: '7. Right First Time readiness',
  flow: '8. Process flowchart & illustrations',
};

function isHttp(u: string) {
  return /^https?:\/\//i.test(u);
}

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ autorun?: string }>;
}) {
  const { id } = await params;
  const { autorun } = await searchParams;
  const supabase = await createClient();

  const { data: project } = await supabase.from('research_projects').select('*').eq('id', id).maybeSingle();
  if (!project) notFound();

  const [{ data: secData }, { data: imgData }, { data: docData }] = await Promise.all([
    supabase.from('project_sections').select('section, status, content, sources, error').eq('project_id', id),
    supabase.from('project_images').select('id, kind, prompt, storage_path').eq('project_id', id).order('created_at'),
    supabase.from('project_documents').select('title, doc_type').eq('project_id', id).order('created_at'),
  ]);

  const sections = new Map<string, Section>();
  for (const s of (secData ?? []) as Section[]) sections.set(s.section, s);

  const initial: Record<string, { status: string; error: string | null }> = {};
  for (const k of STEP_ORDER) {
    const s = sections.get(k);
    initial[k] = { status: s?.status ?? 'pending', error: s?.error ?? null };
  }

  // Private bucket: show images through short-lived signed URLs.
  const admin = createAdminClient();
  const images = await Promise.all(
    ((imgData ?? []) as { id: string; kind: string; prompt: string; storage_path: string }[]).map(async (im) => {
      const { data } = await admin.storage.from('project-files').createSignedUrl(im.storage_path, 3600);
      return { id: im.id, kind: im.kind, prompt: im.prompt, url: data?.signedUrl ?? null };
    })
  );

  const flow = sections.get('flow');
  const flowNodes = (flow?.status === 'done' && Array.isArray(flow.content?.nodes) ? flow.content!.nodes : []) as FlowNode[];
  const canGenerateImages =
    !project.blocked && sections.get('process')?.status === 'done' && sections.get('flow')?.status === 'done';

  const tier: string = project.risk_tier;

  return (
    <>
      <div className="topbar">
        <div>
          <h1>{project.product_name}</h1>
          <div className="meta">
            {project.chemical_name ? <span>{project.chemical_name}</span> : null}
            {project.cas_number ? <span>CAS {project.cas_number}</span> : null}
            <span>Region: {project.region}</span>
            <span className={`badge tier-${tier}`}>Risk tier: {tier}</span>
            <span className={`badge ${project.status}`}>{String(project.status).replace('_', ' ')}</span>
          </div>
        </div>
        <form action={deleteProject}>
          <input type="hidden" name="id" value={id} />
          <SubmitButton
            label="Delete project"
            pendingLabel="Deleting…"
            className="danger"
            confirmMessage={`Delete project "${project.product_name}" and all its research, files and images? This cannot be undone.`}
          />
        </form>
      </div>

      {project.blocked ? (
        <div className="notice err">
          <strong>Process development withheld.</strong> {project.blocked_reason || 'This product was flagged by the hazard screen.'} Only the
          identity, hazard and regulatory overview is provided. Manufacturing routes, raw material lists, flowcharts and images are not generated.
        </div>
      ) : null}

      <div className="notice warn">
        AI-generated draft for expert review. Specifications are <strong>examples, not validated plant specifications</strong>; routes are not approved
        industrial processes; COA result fields are blank for QC to fill from real testing. No production without process hazard assessment, laboratory
        validation, engineering review and statutory approvals.
      </div>

      <RunPanel
        projectId={id}
        steps={STEP_ORDER.map((k) => ({ key: k, label: STEP_LABEL[k] }))}
        initial={initial}
        autorun={autorun === '1' && STEP_ORDER.every((k) => initial[k].status === 'pending')}
      />

      {project.intended_application || project.target_quality ? (
        <div className="panel">
          <h2>Your inputs</h2>
          <Block
            data={{
              intended_application: project.intended_application,
              target_quality: project.target_quality,
              competitor_hint: project.competitor_brand,
              competitor_website: project.competitor_url,
            }}
          />
          {(docData ?? []).length > 0 ? (
            <div className="sub">
              <h3>Uploaded documents</h3>
              <ul>
                {(docData as { title: string; doc_type: string }[]).map((d, i) => (
                  <li key={i}>
                    {d.title} <span className="help">({d.doc_type.toUpperCase()})</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {STEP_ORDER.map((k) => {
        const s = sections.get(k);
        return (
          <section key={k} id={k} className="panel">
            <h2>{TITLES[k]}</h2>
            {!s || s.status === 'pending' ? (
              <div className="empty">Not run yet.</div>
            ) : s.status === 'running' ? (
              <div className="empty">Running…</div>
            ) : s.status === 'error' ? (
              <div className="notice err">Failed: {s.error}</div>
            ) : s.status === 'withheld' ? (
              <div className="notice warn">Withheld: {s.error ?? 'blocked by the hazard screen.'}</div>
            ) : k === 'flow' ? (
              <>
                {flowNodes.length > 0 ? <Flowchart nodes={flowNodes} /> : <div className="empty">No flowchart data.</div>}
                <p className="help">{String(flow?.content?.illustrative_note ?? 'Illustrative diagram derived from AI research; not a verified plant process.')}</p>
                <div className="sub">
                  <h3>AI illustrations (max 2 per project)</h3>
                  <ImagePanel projectId={id} images={images} canGenerate={canGenerateImages} max={2} />
                </div>
              </>
            ) : (
              <Block data={s.content} />
            )}
            {s && s.status === 'done' && (s.sources ?? []).length > 0 ? (
              <details className="sources">
                <summary>Sources ({(s.sources ?? []).filter((x) => isHttp(x.url)).length})</summary>
                <ul>
                  {(s.sources ?? [])
                    .filter((x) => isHttp(x.url))
                    .map((x, i) => (
                      <li key={i}>
                        <a href={x.url} target="_blank" rel="noopener noreferrer">
                          {x.title || x.url}
                        </a>
                      </li>
                    ))}
                </ul>
              </details>
            ) : null}
          </section>
        );
      })}

      {/* Flow section images appear inside the flow panel; show the panel even before the flow exists */}
      {sections.get('flow')?.status !== 'done' && images.length > 0 ? (
        <div className="panel">
          <h2>AI illustrations</h2>
          <ImagePanel projectId={id} images={images} canGenerate={canGenerateImages} max={2} />
        </div>
      ) : null}
    </>
  );
}
