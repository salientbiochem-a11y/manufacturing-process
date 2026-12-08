# Chemical Manufacturing Intelligence Platform — Architecture Proposal

Status: **PROPOSAL. Nothing described here is implemented or tested yet.** Each module is marked with a status table at the end; a module is only marked "Tested" after it has actually been run.

## 1. Technology stack

| Layer | Choice | Why |
|---|---|---|
| Frontend + API | Next.js (App Router) + TypeScript, Tailwind | One deployable on Vercel; server actions / route handlers keep secrets server-side |
| Hosting | Vercel (Git-connected, preview deploy per PR) | Requested |
| Database | Supabase Postgres (project `supabase-emerald-bell`) | Requested; RLS gives defence in depth for restricted documents |
| Auth | Supabase Auth (email + password, hashed server-side, never stored in plain text), TOTP MFA mandatory for admin/approver roles | Do not build custom password handling |
| File storage | Supabase Storage, **private buckets**, access only via short-lived signed URLs issued after a permission check and logged | Restricted documents are never public |
| AI | OpenAI GPT-4.1 called **only from server routes**; key in Vercel env var `OPENAI_API_KEY` (never in the repo, never sent to the browser) | Requested |
| Charts | Recharts | Dashboard cards and competitor comparison |
| Flowcharts | JSON flow definition → SVG renderer using ISO 5807-style symbols (operation, inspection, storage, decision, safety control) | Deterministic, editable, versioned, exportable to PDF/DOCX |
| Reports | PDF: `@react-pdf/renderer`; Word: `docx`; Excel: `exceljs` (all run in Node serverless/background functions) | Editable DOCX, formula-driven XLSX with validation and conditional formatting |
| Validation | Zod schemas shared by forms and API | Single source of truth |

## 2. Modules

1. **Dashboard** – summary cards (Total Searches, New Products, Completed Reports, Pending Validation, Approved Products), search history, status filter, search bar.
2. **New Search** – the product research form and uploads (TDS, spec, image, SDS, COA, references), saved to `research_projects` + `project_documents`.
3. **Competitor Intelligence** – structured comparison table; every cell carries a provenance tag.
4. **Process Development** – product overview, route overview, steps, CPPs, troubleshooting, mass-balance notes.
5. **Raw Material QC** – RM list, specs, COA template.
6. **Finished Goods QC** – FG specs, in-process checks, COA template.
7. **Process Safety & EHS** – structured review per route; gate to production.
8. **Flowchart Library** – one flowchart per product, restricted access, versioned.
9. **Reports** – PDF / DOCX / XLSX generation.
10. **Access Control & Admin** – users, roles, permissions, audit viewer.
11. **RFT System** – readiness checklist, deviations, RCA, CAPA, change control, batch traceability, validation status.

## 3. Data integrity rules (enforced in schema and prompts, not just policy)

- Every technical statement is stored with a `provenance` of `verified_fact` (needs a `reference_id`), `interpretation`, `hypothesis` or `unavailable`.
- Every specification has `spec_status` of `example` or `validated`; only a QA approver can set `validated`, and the approver cannot be the author.
- **COA actual results are entered only by QC users from real testing.** Generators produce blank result fields; the AI is never asked to produce results.
- GPT-4.1 has no browsing. The research pipeline therefore works from (a) documents the user uploads and (b) sources retrieved by a separate search step that stores URL + retrieval date. Model output without a citation is stored as `interpretation` or `hypothesis`, never `verified_fact`.
- **Hazard gate:** each project gets a `risk_tier` (`standard`, `elevated`, `restricted`). For `restricted` chemistry (toxic, explosive, controlled, highly reactive) the generator is limited to hazard identification, engineering safeguards and qualified-professional review. No operating conditions or synthesis recipes are generated. Tier is set by the screening step and can be raised, but only an admin can lower it.
- A product cannot reach `approved` until every item in the RFT readiness checklist is complete and a hazard review is approved.

## 4. Authentication and authorisation model

- Roles: `viewer`, `editor`, `qa_approver`, `admin`. New sign-ups always start as `viewer`; role changes are admin-only.
- Permission matrix in `role_permissions(role, resource, can_view, can_edit, can_download, can_approve)`; checked by `has_perm()` in RLS policies **and** again in server routes.
- Resources: `project_data`, `restricted_docs`, `flowcharts`, `reports`, `admin`.
- Restricted documents and flowcharts: RLS blocks reads without `can_view`; downloads additionally need `can_download` and produce a `document_access_log` row.
- Audit: append-only `audit_log` populated by DB triggers; no update/delete grants.
- Approval workflow: `approvals` table, requester ≠ approver enforced by a check constraint/trigger.
- Version control: documents and flowcharts are never overwritten; new version rows supersede old ones.
- MFA required for `admin` and `qa_approver`; session timeout configured in Supabase Auth.

## 5. Report-generation architecture

1. User triggers "Generate reports" on a project.
2. Server collects structured rows for that project (never free text from the model alone).
3. Three generators run (PDF, DOCX, XLSX). Each output states example vs validated status and lists information gaps.
4. Files are stored in a private bucket, registered in `project_documents` (type `report_*`, restricted), and listed in the dashboard.
5. Excel workbook: the 14 requested sheets, with filters, dropdown data validation (status, provenance, spec_status), conditional formatting and formulas (e.g. pending counts).

## 6. Deployment and secrets

- GitHub repo → Vercel Git integration; `main` = production, PRs = previews.
- Env vars on Vercel: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable), `SUPABASE_SERVICE_ROLE_KEY` (server only), `OPENAI_API_KEY` (you add manually). See `.env.example`.
- No secret is committed to the repo.

## 7. Build order and status

| # | Module | Status |
|---|---|---|
| 0 | Repo, Vercel link, Supabase schema | In progress |
| 1 | Auth + RBAC + audit | Not started |
| 2 | Dashboard + New Search + uploads | Not started |
| 3 | Competitor intelligence | Not started |
| 4 | Process development + safety | Not started |
| 5 | RM/FG QC + COA templates | Not started |
| 6 | Flowchart library | Not started |
| 7 | RFT system | Not started |
| 8 | PDF / DOCX / XLSX reports | Not started |

Status values: Not started → Implemented → **Tested** (only after it has really been run).

## 8. Known limitations to be aware of

- Process routes, specifications and safety content produced by the AI are **drafts for expert review**, not approved plant documents.
- Competitor manufacturing methods are not known unless publicly documented; the system records "not publicly available" rather than guessing.
- Flowcharts are illustrative unless a verified source is attached.
