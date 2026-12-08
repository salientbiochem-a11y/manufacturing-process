export type Source = { title: string; url: string };

type Part =
  | { type: 'input_text'; text: string }
  | { type: 'input_file'; filename: string; file_data: string };

type ResponsesOutput = {
  error?: { message?: string } | null;
  output?: {
    type: string;
    content?: {
      type: string;
      text?: string;
      annotations?: { type: string; url?: string; title?: string }[];
    }[];
  }[];
};

export type ModelResult = { text: string; sources: Source[] };

export function textModel() {
  return process.env.OPENAI_MODEL || 'gpt-4.1';
}

/**
 * One call to the OpenAI Responses API (GPT-4.1 by default).
 * webSearch=true enables the built-in web search tool; citations are returned as sources.
 */
export async function runModel(opts: {
  instructions: string;
  prompt: string;
  files?: { filename: string; base64: string }[];
  webSearch?: boolean;
  json?: boolean;
  maxOutputTokens?: number;
}): Promise<ModelResult> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY is not configured on the server.');

  const content: Part[] = [{ type: 'input_text', text: opts.prompt }];
  for (const f of opts.files ?? []) {
    content.push({ type: 'input_file', filename: f.filename, file_data: `data:application/pdf;base64,${f.base64}` });
  }

  const body: Record<string, unknown> = {
    model: textModel(),
    instructions: opts.instructions,
    input: [{ role: 'user', content }],
    max_output_tokens: opts.maxOutputTokens ?? 6000,
  };
  if (opts.webSearch) body.tools = [{ type: 'web_search_preview', search_context_size: 'medium' }];
  // JSON mode is only used when web search is off (the two are not combined).
  if (opts.json && !opts.webSearch) body.text = { format: { type: 'json_object' } };

  const res = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(270_000),
  });
  const data = (await res.json().catch(() => ({}))) as ResponsesOutput;
  if (!res.ok || data.error) {
    throw new Error(data.error?.message ?? `OpenAI request failed (${res.status})`);
  }

  let text = '';
  const seen = new Set<string>();
  const sources: Source[] = [];
  for (const item of data.output ?? []) {
    if (item.type !== 'message') continue;
    for (const c of item.content ?? []) {
      if (c.type !== 'output_text') continue;
      text += c.text ?? '';
      for (const a of c.annotations ?? []) {
        if (a.type === 'url_citation' && a.url && !seen.has(a.url)) {
          seen.add(a.url);
          sources.push({ title: a.title || a.url, url: a.url });
        }
      }
    }
  }
  if (!text.trim()) throw new Error('The model returned an empty response.');
  return { text, sources };
}

export function parseJson(text: string): unknown {
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start >= 0 && end > start) t = t.slice(start, end + 1);
  return JSON.parse(t);
}

/** Generates one image with the OpenAI Images API and returns PNG bytes. */
export async function generateImage(prompt: string): Promise<{ bytes: Uint8Array; model: string }> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY is not configured on the server.');
  const model = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1';
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, prompt, size: '1536x1024', quality: 'medium', n: 1 }),
    signal: AbortSignal.timeout(240_000),
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
    data?: { b64_json?: string }[];
  };
  if (!res.ok || data.error) throw new Error(data.error?.message ?? `Image request failed (${res.status})`);
  const b64 = data.data?.[0]?.b64_json;
  if (!b64) throw new Error('The image model returned no image.');
  return { bytes: new Uint8Array(Buffer.from(b64, 'base64')), model };
}
