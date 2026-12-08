import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { deleteProject, deleteAllProjects } from '@/app/actions/projects';
import SubmitButton from '@/components/SubmitButton';

export const dynamic = 'force-dynamic';

type Project = {
  id: string;
  product_name: string;
  cas_number: string | null;
  competitor_brand: string | null;
  competitor_manufacturer: string | null;
  status: 'pending_review' | 'in_progress' | 'completed';
  risk_tier: 'standard' | 'elevated' | 'restricted';
  approval_status: 'draft' | 'under_review' | 'approved' | 'rejected';
  created_at: string;
};

const STATUS_LABEL: Record<Project['status'], string> = {
  pending_review: 'Pending Review',
  in_progress: 'In Progress',
  completed: 'Completed',
};

function fmt(iso: string) {
  return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
}

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; created?: string; warn?: string; deleted?: string; err?: string }>;
}) {
  const { q, created, warn, deleted, err } = await searchParams;
  const supabase = await createClient();

  const { data } = await supabase
    .from('research_projects')
    .select(
      'id, product_name, cas_number, competitor_brand, competitor_manufacturer, status, risk_tier, approval_status, created_at'
    )
    .order('created_at', { ascending: false });

  const all = (data ?? []) as Project[];

  const term = (q ?? '').trim().toLowerCase();
  const rows = term
    ? all.filter((p) =>
        [p.product_name, p.cas_number, p.competitor_brand, p.competitor_manufacturer].some((v) =>
          (v ?? '').toLowerCase().includes(term)
        )
      )
    : all;

  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
  const total = all.length;
  const newProducts = all.filter((p) => new Date(p.created_at).getTime() >= weekAgo).length;
  const completed = all.filter((p) => p.status === 'completed').length;
  const pending = all.filter((p) => p.status === 'pending_review').length;
  const approved = all.filter((p) => p.approval_status === 'approved').length;

  const byCompetitor = new Map<string, number>();
  for (const p of all) {
    const key = (p.competitor_brand ?? '').trim() || '(not specified)';
    byCompetitor.set(key, (byCompetitor.get(key) ?? 0) + 1);
  }
  const competitors = [...byCompetitor.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <>
      <div className="topbar">
        <h1>Dashboard</h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <form className="search-form" action="/" method="get">
            <input type="text" name="q" placeholder="Search product, CAS, competitor" defaultValue={q ?? ''} />
            <button type="submit">Search</button>
          </form>
          <Link href="/search/new" className="btn">
            + New Search
          </Link>
        </div>
      </div>

      {created ? <div className="notice ok">Research saved.</div> : null}
      {deleted ? (
        <div className="notice ok">{deleted === '1' ? 'Project deleted.' : deleted === '0' ? 'There were no projects to delete.' : `${deleted} projects deleted.`}</div>
      ) : null}
      {err ? <div className="notice err">{err}</div> : null}
      {warn ? <div className="notice warn">Saved, but some files could not be uploaded ({warn}). Try again from the project.</div> : null}

      <div className="cards">
        <div className="card">
          <div className="label">Total Searches</div>
          <div className="value">{total}</div>
        </div>
        <div className="card">
          <div className="label">New Products</div>
          <div className="value">{newProducts}</div>
          <div className="hint">added in last 7 days</div>
        </div>
        <div className="card">
          <div className="label">Completed Reports</div>
          <div className="value">{completed}</div>
          <div className="hint">searches marked completed</div>
        </div>
        <div className="card">
          <div className="label">Pending Validation</div>
          <div className="value">{pending}</div>
          <div className="hint">pending review</div>
        </div>
        <div className="card">
          <div className="label">Approved Products</div>
          <div className="value">{approved}</div>
        </div>
      </div>

      <div className="panel">
        <h2>Product research history{term ? ` — results for “${q}”` : ''}</h2>
        {rows.length === 0 ? (
          <div className="empty">
            {total === 0 ? 'No searches yet. Start with “New Search”.' : 'No searches match your query.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date &amp; time (IST)</th>
                  <th>Product</th>
                  <th>CAS</th>
                  <th>Competitor brand</th>
                  <th>Manufacturer</th>
                  <th>Status</th>
                  <th>Risk tier</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td>{fmt(p.created_at)}</td>
                    <td>
                      <Link href={`/project/${p.id}`}>
                        <strong>{p.product_name}</strong>
                      </Link>
                    </td>
                    <td>{p.cas_number ?? '—'}</td>
                    <td>{p.competitor_brand ?? '—'}</td>
                    <td>{p.competitor_manufacturer ?? '—'}</td>
                    <td>
                      <span className={`badge ${p.status}`}>{STATUS_LABEL[p.status]}</span>
                    </td>
                    <td>
                      <span className={`badge tier-${p.risk_tier}`}>{p.risk_tier}</span>
                    </td>
                    <td>
                      <form action={deleteProject}>
                        <input type="hidden" name="id" value={p.id} />
                        <SubmitButton
                          label="Delete"
                          pendingLabel="Deleting…"
                          className="danger-sm"
                          confirmMessage={`Delete project "${p.product_name}" and all its research, files and images? This cannot be undone.`}
                        />
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {total > 0 ? (
        <details className="panel danger-zone">
          <summary>
            <strong>Delete all projects</strong>
          </summary>
          <form action={deleteAllProjects} style={{ marginTop: 12 }}>
            <p className="help" style={{ marginBottom: 8 }}>
              This permanently deletes all {total} projects with their research, uploaded files and generated images. Type <strong>DELETE</strong> to
              confirm.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input type="text" name="confirm" placeholder="DELETE" autoComplete="off" style={{ maxWidth: 200 }} />
              <SubmitButton label="Delete all projects" pendingLabel="Deleting…" className="danger" />
            </div>
          </form>
        </details>
      ) : null}

      <div className="panel">
        <h2>Competitor-wise research</h2>
        {competitors.length === 0 ? (
          <div className="empty">No data yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Competitor brand</th>
                  <th>Searches</th>
                </tr>
              </thead>
              <tbody>
                {competitors.map(([name, count]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td>{count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
