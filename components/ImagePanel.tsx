'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Img = { id: string; kind: string; url: string | null; prompt: string };

const KIND_LABEL: Record<string, string> = {
  process_flow: 'Process-flow illustration',
  plant_overview: 'Plant overview illustration',
};

export default function ImagePanel({
  projectId,
  images,
  canGenerate,
  max,
}: {
  projectId: string;
  images: Img[];
  canGenerate: boolean;
  max: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const used = images.length;
  const left = max - used;

  async function generate(kind: string) {
    setBusy(kind);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind }),
      });
      const text = await res.text();
      let data: { error?: string } = {};
      try {
        data = JSON.parse(text);
      } catch {
        data = { error: res.status === 504 ? 'Image generation timed out. Try again.' : `Unexpected response (${res.status}).` };
      }
      if (!res.ok) setError(data.error ?? 'Image generation failed.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Network error.');
    }
    setBusy(null);
    router.refresh();
  }

  const has = (kind: string) => images.some((i) => i.kind === kind);

  return (
    <div>
      <p className="help">
        AI-generated illustrations built from this project's researched data. Illustrative only, not verified plant imagery. Limit: {max} images per project
        ({left} left).
      </p>
      {error ? <div className="notice err">{error}</div> : null}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '8px 0 14px' }}>
        {(['process_flow', 'plant_overview'] as const).map((k) => (
          <button key={k} type="button" onClick={() => generate(k)} disabled={!canGenerate || busy !== null || left <= 0 || has(k)}>
            {busy === k ? 'Generating…' : has(k) ? `${KIND_LABEL[k]} created` : `Generate ${KIND_LABEL[k].toLowerCase()}`}
          </button>
        ))}
      </div>
      {!canGenerate ? <p className="help">Run the research (process and flowchart) first.</p> : null}
      <div className="img-grid">
        {images.map((im) => (
          <figure key={im.id}>
            {im.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={im.url} alt={KIND_LABEL[im.kind] ?? 'Generated illustration'} />
            ) : (
              <div className="empty">Image unavailable</div>
            )}
            <figcaption>
              <strong>{KIND_LABEL[im.kind] ?? im.kind}</strong> — AI illustration, not verified
              <details>
                <summary>Prompt used (built from the researched data)</summary>
                <p className="help">{im.prompt}</p>
              </details>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
