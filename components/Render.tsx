// Generic, safe renderer for AI-produced JSON. All text is rendered as text (never as HTML),
// and links are only produced for http(s) URLs.

const label = (k: string) => k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isHttp(v: unknown): v is string {
  return typeof v === 'string' && /^https?:\/\//i.test(v.trim());
}

function plain(v: unknown): string {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return v.map(plain).filter(Boolean).join('; ');
  if (isObj(v)) {
    return Object.entries(v)
      .map(([k, x]) => `${label(k)}: ${plain(x)}`)
      .join('; ');
  }
  return '';
}

export function Prov({ value }: { value: unknown }) {
  const v = String(value ?? '').toLowerCase();
  if (!v) return <>—</>;
  const cls = v.startsWith('verified') ? 'ok' : v.startsWith('interp') ? 'info' : v.startsWith('hypo') ? 'warn' : 'na';
  return <span className={`prov ${cls}`}>{String(value)}</span>;
}

function Cell({ k, v }: { k: string; v: unknown }) {
  if (k === 'provenance') return <Prov value={v} />;
  if (isHttp(v) && (k.includes('url') || k.includes('website') || k.includes('link'))) {
    return (
      <a href={v.trim()} target="_blank" rel="noopener noreferrer">
        link
      </a>
    );
  }
  const t = plain(v);
  return <>{t || '—'}</>;
}

export function DataTable({ rows }: { rows: Record<string, unknown>[] }) {
  const cols: string[] = [];
  for (const r of rows) for (const k of Object.keys(r)) if (!cols.includes(k)) cols.push(k);
  return (
    <div className="table-wrap">
      <table className="wrap">
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c}>{label(c)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {cols.map((c) => (
                <td key={c}>
                  <Cell k={c} v={r[c]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Block({ data, skip = [], depth = 0 }: { data: unknown; skip?: string[]; depth?: number }) {
  if (!isObj(data)) return null;
  const entries = Object.entries(data).filter(([k]) => !skip.includes(k));
  return (
    <>
      {entries.map(([k, v]) => {
        if (v === null || v === undefined || v === '') return null;
        if (Array.isArray(v)) {
          if (v.length === 0) return null;
          if (v.every((x) => isObj(x))) {
            return (
              <div key={k} className="sub">
                <h3>{label(k)}</h3>
                <DataTable rows={v as Record<string, unknown>[]} />
              </div>
            );
          }
          return (
            <div key={k} className="sub">
              <h3>{label(k)}</h3>
              <ul>
                {v.map((x, i) => (
                  <li key={i}>{plain(x)}</li>
                ))}
              </ul>
            </div>
          );
        }
        if (isObj(v)) {
          if (depth >= 2) return null;
          const flat = Object.values(v).every((x) => !isObj(x) && !Array.isArray(x));
          if (flat) {
            return (
              <div key={k} className="sub">
                <h3>{label(k)}</h3>
                <dl className="kv">
                  {Object.entries(v).map(([kk, x]) =>
                    x === null || x === '' ? null : (
                      <div key={kk}>
                        <dt>{label(kk)}</dt>
                        <dd>
                          <Cell k={kk} v={x} />
                        </dd>
                      </div>
                    )
                  )}
                </dl>
              </div>
            );
          }
          return (
            <div key={k} className="sub">
              <h3>{label(k)}</h3>
              <Block data={v} depth={depth + 1} />
            </div>
          );
        }
        return (
          <p key={k} className="para">
            <strong>{label(k)}:</strong> <Cell k={k} v={v} />
          </p>
        );
      })}
    </>
  );
}
