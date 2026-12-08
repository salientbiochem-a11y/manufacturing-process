'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

type Step = { key: string; label: string };
type Initial = Record<string, { status: string; error: string | null }>;

const STATUS_TEXT: Record<string, string> = {
  pending: 'Not run',
  running: 'Running…',
  done: 'Done',
  error: 'Failed',
  withheld: 'Withheld',
};

export default function RunPanel({
  projectId,
  steps,
  initial,
  autorun,
}: {
  projectId: string;
  steps: Step[];
  initial: Initial;
  autorun: boolean;
}) {
  const router = useRouter();
  const [current, setCurrent] = useState<string | null>(null);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const started = useRef(false);
  const busy = current !== null;

  async function callStep(key: string): Promise<{ ok: boolean }> {
    setCurrent(key);
    setLocalErrors((e) => {
      const n = { ...e };
      delete n[key];
      return n;
    });
    let ok = false;
    try {
      const res = await fetch(`/api/projects/${projectId}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step: key }),
      });
      const text = await res.text();
      let data: { error?: string } = {};
      try {
        data = JSON.parse(text);
      } catch {
        data = { error: res.status === 504 ? 'The step timed out. Re-run it.' : `Unexpected response (${res.status}).` };
      }
      ok = res.ok;
      if (!res.ok) setLocalErrors((e) => ({ ...e, [key]: data.error ?? 'Step failed.' }));
    } catch (err) {
      setLocalErrors((e) => ({ ...e, [key]: err instanceof Error ? err.message : 'Network error.' }));
    }
    router.refresh();
    return { ok };
  }

  async function runAll() {
    for (const s of steps) {
      const r = await callStep(s.key);
      // The first step (identity + hazard screen) gates everything after it.
      if (!r.ok && s.key === 'product') break;
    }
    setCurrent(null);
  }

  async function runOne(key: string) {
    await callStep(key);
    setCurrent(null);
  }

  useEffect(() => {
    if (autorun && !started.current) {
      started.current = true;
      router.replace(`/project/${projectId}`);
      void runAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allDone = steps.every((s) => ['done', 'withheld'].includes(initial[s.key]?.status ?? ''));

  return (
    <div className="panel">
      <div className="run-head">
        <h2 style={{ margin: 0 }}>AI research</h2>
        <button type="button" onClick={runAll} disabled={busy}>
          {busy ? 'Research running…' : allDone ? 'Re-run all research' : 'Run full research'}
        </button>
      </div>
      <p className="help" style={{ margin: '8px 0 12px' }}>
        Steps run in order, each using web search and GPT-4.1. A full run can take several minutes; you can leave this page open.
      </p>
      <ul className="steps">
        {steps.map((s) => {
          const status = current === s.key ? 'running' : localErrors[s.key] ? 'error' : initial[s.key]?.status ?? 'pending';
          const err = localErrors[s.key] ?? (status === 'error' ? initial[s.key]?.error : null);
          return (
            <li key={s.key}>
              <span className={`dot ${status}`} />
              <span className="step-name">{s.label}</span>
              <span className={`step-status ${status}`}>{STATUS_TEXT[status] ?? status}</span>
              {status !== 'withheld' ? (
                <button type="button" className="link-btn" onClick={() => runOne(s.key)} disabled={busy}>
                  {status === 'done' ? 'Re-run' : 'Run'}
                </button>
              ) : null}
              {err ? <div className="step-err">{err}</div> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
