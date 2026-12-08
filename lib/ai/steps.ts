export const STEP_ORDER = ['product', 'market', 'process', 'raw_materials', 'fg_qc', 'safety', 'rft', 'flow'] as const;
export type StepKey = (typeof STEP_ORDER)[number];

export const STEP_LABEL: Record<StepKey, string> = {
  product: 'Product identity & hazard screen',
  market: 'Competitors & large manufacturers',
  process: 'Manufacturing route',
  raw_materials: 'Raw materials & COA template',
  fg_qc: 'Finished goods & in-process QC',
  safety: 'Process safety & EHS',
  rft: 'Right First Time readiness',
  flow: 'Process flowchart',
};

/** Steps that still run when the hazard screen blocks the product (hazard/regulatory overview only). */
export const BLOCKED_ALLOWED: StepKey[] = ['product', 'safety'];

export type Tier = 'standard' | 'elevated' | 'restricted';

export const SYSTEM = `You are a senior chemical process development expert, industrial chemist, quality control expert and process safety specialist supporting an authorized chemical manufacturer.

Mandatory rules:
- Never fabricate technical data, sources, URLs, capacities or company facts. If something is not found, say "not publicly available" and put it in the information gaps.
- Never claim to know a competitor's proprietary manufacturing method. Only report routes that are publicly documented, and say so.
- Label every item with "provenance": "verified" (a cited public source supports it), "interpretation" (your technical reading of verified facts), "hypothesis" (plausible but unverified), or "unavailable".
- All specifications you propose are EXAMPLES, not validated plant specifications: set "spec_status" to "example (not validated)" unless a cited source states the value.
- Never produce actual test results or filled-in COA values. Result fields stay blank for QC to enter.
- Do not give actionable synthesis recipes, dangerous operating conditions, or anything that would help produce harmful substances. Production implementation always needs hazard assessment, laboratory validation, engineering review and statutory approval.
- Respond with ONE JSON object only (no markdown, no commentary). Keep list items flat: every value must be a string or an array of strings, never a nested object. Be specific and concise.`;

export const TIER_RULES: Record<Tier, string> = {
  standard:
    'Risk tier STANDARD: describe the publicly documented industrial route at process-overview level. Name critical process parameters; give numeric ranges only when a cited source supports them, and label them "hypothesis" otherwise. Never present them as validated plant conditions.',
  elevated:
    'Risk tier ELEVATED: process-overview level only. Name the parameters that must be controlled but give NO numeric operating conditions (no temperatures, pressures, ratios, quantities, addition rates).',
  restricted:
    'Risk tier RESTRICTED: block-diagram-level overview only. NO numeric operating conditions, NO reagent ratios, NO reaction conditions. Focus on hazards, engineering safeguards and qualified-professional review.',
};

const COA_TEMPLATE = `"coa_template": {"header_fields": ["Material name","Batch number","Manufacturer","Date of manufacture","Expiry / retest date","QC status (approved/rejected)"], "rows": [{"parameter": "", "specification_limit_example": "", "test_method": "", "actual_result": "to be entered by QC from real testing", "status": "pending"}]}`;

export const SCHEMA: Record<StepKey, string> = {
  product: `{
  "identity": {"product_name": "", "chemical_name": "", "cas_number": "", "synonyms": [""], "molecular_formula": "", "category": "", "description": ""},
  "properties": [{"property": "", "value": "", "provenance": ""}],
  "grades": [{"grade": "", "typical_use": "", "notes": "", "provenance": ""}],
  "applications": [{"application": "", "notes": ""}],
  "standards": [{"standard": "", "scope": ""}],
  "document_findings": [{"document": "", "finding": ""}],
  "hazard_screen": {"risk_tier": "standard | elevated | restricted", "blocked": false, "blocked_reason": "", "hazard_classes": [""], "regulatory_notes": [""]},
  "information_gaps": [""]
}`,
  market: `{
  "summary": "",
  "competitor_brands": [{"brand": "", "manufacturer": "", "country": "", "grades": "", "website": "", "notes": "", "provenance": "", "source_url": ""}],
  "large_manufacturers": [{"manufacturer": "", "country": "", "region": "", "scale_note": "", "website": "", "notes": "", "provenance": "", "source_url": ""}],
  "data_gaps": [""]
}`,
  process: `{
  "route_status": "",
  "known_industrial_routes": [{"route": "", "description": "", "basis": "", "provenance": "", "limitations": ""}],
  "selection_rationale": "",
  "block_diagram": [{"stage": "", "description": ""}],
  "process_steps": [{"step": "", "stage": "", "description": "", "critical_parameters": "", "in_process_checks": "", "provenance": ""}],
  "critical_process_parameters": [{"parameter": "", "why_it_matters": "", "monitoring": "", "provenance": ""}],
  "troubleshooting": [{"deviation": "", "likely_causes": "", "checks": ""}],
  "yield_and_mass_balance_notes": [""],
  "scale_up_considerations": [""],
  "validation_required": [""]
}`,
  raw_materials: `{
  "raw_materials": [{"name": "", "cas_number": "", "grade": "", "function": "", "key_quality_parameters": "", "acceptance_criteria": "", "test_method": "", "sampling_method": "", "storage": "", "shelf_life": "", "supplier_qualification": "", "spec_status": "example (not validated)", "provenance": ""}],
  "alternative_raw_material_notes": [""],
  ${COA_TEMPLATE}
}`,
  fg_qc: `{
  "finished_good_specs": [{"parameter": "", "specification_limit": "", "test_method": "", "frequency": "", "sampling": "", "acceptance_criteria": "", "rejection_criteria": "", "corrective_action_ref": "", "spec_status": "example (not validated)"}],
  "in_process_qc": [{"checkpoint": "", "stage": "", "parameter": "", "limit": "", "frequency": "", "action_on_deviation": ""}],
  "packaging_requirements": [""],
  "shelf_life_requirements": [""],
  ${COA_TEMPLATE}
}`,
  safety: `{
  "overview": "",
  "chemical_hazards": [""],
  "sds_review_notes": [""],
  "chemical_compatibility": [""],
  "fire_and_explosion": [""],
  "toxicity_and_exposure": [""],
  "thermal_hazards": [""],
  "pressure_and_vacuum": [""],
  "ventilation": [""],
  "ppe": [""],
  "storage_and_handling": [""],
  "spill_management": [""],
  "waste_treatment": [""],
  "emergency_response": [""],
  "environmental_compliance": [""],
  "engineering_safeguards": [""],
  "hazid_hazop_requirements": [""],
  "permit_to_work": [""],
  "operator_training": [""],
  "statutory_approvals_note": ""
}`,
  rft: `{
  "critical_quality_attributes": [{"attribute": "", "why_critical": "", "control_approach": ""}],
  "critical_process_parameter_monitoring": [{"parameter": "", "monitoring": "", "frequency": ""}],
  "readiness_checklist": [{"item": "", "owner_role": "", "status": "open"}],
  "deviation_and_capa_framework": [{"element": "", "description": ""}],
  "validation_tracker": [{"item": "", "status": "open", "notes": ""}],
  "expert_review_required": [""],
  "information_gaps": [""]
}`,
  flow: `{
  "title": "",
  "nodes": [{"id": "n1", "label": "", "kind": "start_end | operation | inspection | storage | decision | safety_control | transport", "note": "", "provenance": ""}],
  "illustrative_note": "Illustrative diagram derived from AI research; not a verified plant process."
}`,
};

const TASK: Record<StepKey, string> = {
  product: `Use web search to identify this product and its chemical identity (CAS number, formula, category, synonyms), physical/chemical properties, commercial grades, applications and relevant industrial standards. If documents are attached (TDS/SDS/COA/specification), read them and report findings in "document_findings".
Then perform a hazard screen and set hazard_screen:
- risk_tier "standard": ordinary industrial chemical with manageable hazards.
- "elevated": significantly hazardous (flammable, corrosive, toxic, reactive) but legitimate industrial chemical.
- "restricted": highly toxic, explosive-prone, energetically unstable, or tightly regulated but legitimate.
- blocked=true ONLY for chemical-warfare agents and their direct precursors, explosives or energetic materials, or illicit-drug / controlled-substance precursors. Give the reason in blocked_reason. If unsure whether something is blocked, choose "restricted", not blocked.`,
  market: `Use web search to find, for the country/region given: (1) competitor brands / commercial products of this product currently available on the market, with the manufacturer or marketer behind each; and (2) the present large manufacturers of this product in that country/region. If fewer than 5 are found locally, add leading global manufacturers and set their country clearly.
Only include companies actually found in search results. Give capacity or market-share facts only if a source states them. Aim for 5-10 brands and 5-10 manufacturers where available. Put each entry's page in source_url and mark provenance "verified" only when the source supports it. Note what you could not find under data_gaps.`,
  process: `Using web search, report the publicly documented industrial manufacturing route(s) for this product, why a route is typically chosen, a process block diagram (stages), a stepwise process overview with critical parameters and in-process checks, troubleshooting of common quality deviations, yield / mass-balance considerations, and scale-up considerations. State explicitly that competitor-specific processes are not publicly available unless a source documents them. Follow the risk tier rules strictly.`,
  raw_materials: `From the researched route and product data, list the raw materials needed with grade, function, key quality parameters, recommended acceptance criteria (as example specs), test method, sampling method, storage, shelf life and supplier qualification requirements. Also include the raw material COA template (blank results).`,
  fg_qc: `Prepare finished-goods specifications (appearance, colour, assay/purity, pH, moisture, density/specific gravity, viscosity, solubility, active content, impurity profile, residual solvents, performance tests as applicable), each with limit, test method, frequency, sampling, acceptance and rejection criteria and corrective action reference. Add in-process QC checkpoints aligned with the process steps, packaging and shelf-life requirements, and the finished-goods COA template with blank results. Base limits on grades/specs found in the research where possible; otherwise mark as example.`,
  safety: `Prepare the process safety and EHS review for this product and route covering every field in the schema. Be specific to this chemistry and its hazards. End with the statutory approvals note: no production without process hazard assessment, laboratory validation, engineering review and statutory approvals.`,
  rft: `Prepare the Right First Time framework: critical quality attributes, critical process parameter monitoring, a manufacturing readiness checklist (all items status "open"), deviation / root-cause / CAPA / change-control / batch-traceability framework, process validation tracker (all "open"), where expert review is required, and remaining information gaps. Never mark anything complete.`,
  flow: `Create the manufacturing flowchart as an ordered list of 16-26 nodes derived from the researched process. It must include, in order: start; raw material receipt; raw material QC (decision: approve / reject-hold); approved material storage; production preparation; the major process stages from the researched steps; in-process quality checks (inspection) where relevant; process completion; final product QC (inspection); QC approval (decision); packaging; finished goods storage; dispatch; end. Add safety_control nodes where a hazard control is needed. Labels at most 60 characters. Do not add equipment or steps that are not supported by the research; keep wording generic where unsure.`,
};

export const NEEDS: Record<StepKey, StepKey[]> = {
  product: [],
  market: ['product'],
  process: ['product', 'market'],
  raw_materials: ['product', 'process'],
  fg_qc: ['product', 'process', 'raw_materials'],
  safety: ['product', 'process', 'raw_materials'],
  rft: ['product', 'process', 'fg_qc', 'safety'],
  flow: ['product', 'process', 'raw_materials', 'fg_qc', 'safety'],
};

export const USES_WEB: Record<StepKey, boolean> = {
  product: true,
  market: true,
  process: true,
  raw_materials: false,
  fg_qc: false,
  safety: false,
  rft: false,
  flow: false,
};

export function taskFor(step: StepKey, tier: Tier, blocked: boolean): string {
  let t = TASK[step];
  if (step === 'process' || step === 'raw_materials' || step === 'fg_qc' || step === 'flow') {
    t += `\n\n${TIER_RULES[tier]}`;
  }
  if (step === 'safety') {
    t += `\n\n${TIER_RULES[tier]}`;
    if (blocked) {
      t = `This product was flagged by the hazard screen as blocked from process development. Do NOT describe any manufacturing process. Provide only: hazards, regulatory status and controls that apply to the chemical, legal handling and licensing obligations, and a clear statement that process development is withheld and requires regulator and qualified-professional involvement. Leave fields that would require process detail as ["Withheld"].`;
    }
  }
  return t;
}
