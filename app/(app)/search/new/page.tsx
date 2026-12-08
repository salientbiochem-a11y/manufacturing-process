import { createSearch } from '@/app/actions/search';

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
          <h2>Product</h2>
          <div className="grid2">
            <div className="field">
              <label htmlFor="product_name">Product / chemical name *</label>
              <input id="product_name" name="product_name" type="text" required />
            </div>
            <div className="field">
              <label htmlFor="chemical_name">Chemical name</label>
              <input id="chemical_name" name="chemical_name" type="text" />
            </div>
            <div className="field">
              <label htmlFor="cas_number">CAS number</label>
              <input id="cas_number" name="cas_number" type="text" placeholder="where applicable" />
            </div>
          </div>
        </div>

        <div className="panel">
          <h2>Competitor</h2>
          <div className="grid2">
            <div className="field">
              <label htmlFor="competitor_brand">Competitor brand name</label>
              <input id="competitor_brand" name="competitor_brand" type="text" />
            </div>
            <div className="field">
              <label htmlFor="competitor_manufacturer">Competitor manufacturer name</label>
              <input id="competitor_manufacturer" name="competitor_manufacturer" type="text" />
            </div>
            <div className="field">
              <label htmlFor="competitor_url">Competitor website URL</label>
              <input id="competitor_url" name="competitor_url" type="url" placeholder="https://" />
            </div>
          </div>
        </div>

        <div className="panel">
          <h2>Documents</h2>
          <div className="help" style={{ marginBottom: 12 }}>
            Files are stored privately. Total upload limit is currently 4 MB per submission.
          </div>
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
              <label htmlFor="image">Product image</label>
              <input id="image" name="image" type="file" accept="image/*" />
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
              <label htmlFor="refs">Additional reference documents</label>
              <input id="refs" name="refs" type="file" multiple />
            </div>
          </div>
        </div>

        <div className="panel">
          <h2>Requirements</h2>
          <div className="grid2">
            <div className="field">
              <label htmlFor="intended_application">Intended application and end-use</label>
              <textarea id="intended_application" name="intended_application" />
            </div>
            <div className="field">
              <label htmlFor="target_quality">Target product quality and commercial requirements</label>
              <textarea id="target_quality" name="target_quality" />
            </div>
          </div>
        </div>

        <button type="submit">Save search</button>
      </form>
    </>
  );
}
