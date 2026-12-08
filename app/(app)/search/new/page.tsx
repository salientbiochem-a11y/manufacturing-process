import { createSearch } from '@/app/actions/search';
import SubmitButton from '@/components/SubmitButton';

export const dynamic = 'force-dynamic';

export default async function NewSearchPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <>
      <div className="topbar">
        <h1>New Search</h1>
      </div>

      {error ? <div className="notice err">{error}</div> : null}

      <form action={createSearch} encType="multipart/form-data">
        <div className="panel">
          <h2>What do you want to research?</h2>
          <p className="help" style={{ marginBottom: 14 }}>
            Enter the product and the country or region. AI will web-search the competitor brands and the large manufacturers there, and then prepare
            the full project page (product, route, raw materials, QC, safety, RFT and flowchart).
          </p>
          <div className="grid2">
            <div className="field">
              <label htmlFor="product_name">Product / chemical name *</label>
              <input id="product_name" name="product_name" type="text" required />
            </div>
            <div className="field">
              <label htmlFor="region">Country / region for market research *</label>
              <input id="region" name="region" type="text" required defaultValue="India" />
              <div className="help">e.g. India, Gujarat, South Asia, EU</div>
            </div>
          </div>
        </div>

        <details className="panel">
          <summary>
            <strong>Optional details</strong> <span className="help">— CAS, application, target quality, competitor hint, documents</span>
          </summary>
          <div className="grid2" style={{ marginTop: 14 }}>
            <div className="field">
              <label htmlFor="cas_number">CAS number</label>
              <input id="cas_number" name="cas_number" type="text" />
            </div>
            <div className="field">
              <label htmlFor="competitor_brand">Competitor brand (only if you already know one)</label>
              <input id="competitor_brand" name="competitor_brand" type="text" />
            </div>
            <div className="field">
              <label htmlFor="competitor_url">Competitor website URL</label>
              <input id="competitor_url" name="competitor_url" type="url" placeholder="https://" />
            </div>
            <div className="field">
              <label htmlFor="intended_application">Intended application and end-use</label>
              <textarea id="intended_application" name="intended_application" />
            </div>
            <div className="field">
              <label htmlFor="target_quality">Target quality and commercial requirements</label>
              <textarea id="target_quality" name="target_quality" />
            </div>
          </div>
          <h3 style={{ margin: '18px 0 6px', fontSize: 14 }}>Documents (private, 4 MB total per submission; PDFs are read by the AI)</h3>
          <div className="grid2">
            <div className="field">
              <label htmlFor="tds">Technical Data Sheet (TDS)</label>
              <input id="tds" name="tds" type="file" accept=".pdf,.doc,.docx" />
            </div>
            <div className="field">
              <label htmlFor="spec">Product specification (PDF)</label>
              <input id="spec" name="spec" type="file" accept=".pdf" />
            </div>
            <div className="field">
              <label htmlFor="sds">Safety Data Sheet (SDS)</label>
              <input id="sds" name="sds" type="file" accept=".pdf,.doc,.docx" />
            </div>
            <div className="field">
              <label htmlFor="coa">Certificate of Analysis (COA)</label>
              <input id="coa" name="coa" type="file" accept=".pdf,.doc,.docx" />
            </div>
            <div className="field">
              <label htmlFor="image">Product image</label>
              <input id="image" name="image" type="file" accept="image/*" />
            </div>
            <div className="field">
              <label htmlFor="refs">Additional reference documents</label>
              <input id="refs" name="refs" type="file" multiple />
            </div>
          </div>
        </details>

        <SubmitButton label="Create project & start AI research" pendingLabel="Creating project…" />
      </form>
    </>
  );
}
