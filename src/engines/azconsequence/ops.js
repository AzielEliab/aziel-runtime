/**
 * AZConsequence in-process ops (portable, in-isolate, pure JS, no external I/O).
 *
 * Ops: health, skill, describe_domain, validate_case, score_scenarios,
 * trace_gaps, compare_models, report_preview, verify_export.
 * Every case op returns a hash-linked, sealed, tamper-evident lattice receipt.
 * Scores are MODEL_CONDITIONAL_UNCALIBRATED and causal_conclusion is ABSTAINED.
 * Richer solver, retrieval, storage, and domain plugins are NOT implemented
 * and are not claimed.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { capabilityHealth, capabilitySkill } from "../capability.js";
import { scoreScenarios, validate } from "./core.js";
import { StrictError, caseFromPayload, scanValue, assertBoundedBytes, parseStrictJson } from "./strict.js";
import { GENESIS_PREV, sealReceipt, verifyChain, verifyReceipt, digestOf } from "./lattice.js";
import {
  BLOCKED,
  PATTERN_CHAIN,
  PATTERN_SCHEMA,
  buildPatternEntry,
  privacyGate,
  splitCase,
  verifyPatternChain,
  verifyPatternLink,
} from "./pattern-chain.js";

export const PRODUCT = "azconsequence";
export const NAME = "AZConsequence";
export const VERSION = "0.1.0";
export const SPEC = "AZC-1.0-draft";
export const AUTHOR = "Aziel Eliab";

export const AZCONSEQUENCE_OPS = Object.freeze([
  "health",
  "skill",
  "describe_domain",
  "validate_case",
  "score_scenarios",
  "trace_gaps",
  "compare_models",
  "report_preview",
  "verify_export",
]);

export const STUB_REFUSE = Object.freeze([
  "causal_verdict",
  "truth_score",
  "blame",
  "guilt",
  "intent_finding",
  "personal_tracking",
  "baseline_promotion",
  "llm_call",
  "fetch_source",
]);

export const LIMITATION =
  "THIS IS: a bounded finite-hypothesis scenario scorer (AZC-1.0-draft reference kernel) behind FragGate. " +
  "It normalizes caller-declared priors and likelihoods, counts one observation per source lineage, treats unavailable evidence as no term, " +
  "runs a prior-mixing sensitivity grid, and returns hash-linked sealed tamper-evident receipts. " +
  "Every score is MODEL_CONDITIONAL_UNCALIBRATED and causal_conclusion is ABSTAINED. " +
  "THIS IS NOT: a causal verdict, a truth score, evidence authentication, a graph solver, retrieval, calibration, or a 4DMap baseline writer. " +
  "4DMap pattern-chain export is an envelope only, allowed only when the case declares visibility.personal === false and visibility.public_info === true. " +
  "In-runtime placement (no invented product Worker). Not deployed. Author: Aziel Eliab only.";

const DOMAINS = Object.freeze([
  "generic",
  "hvac",
  "software",
  "structural_engineering",
  "economy",
  "ecosystems",
  "geology_astronomy",
  "archeology",
  "public_institutions",
]);

function envelope() {
  return {
    product: PRODUCT,
    name: NAME,
    version: VERSION,
    spec: SPEC,
    role: "retrospective scenario scoring (model-conditional, abstains from causal verdicts)",
    motto: "Reconstruct what evidence permits. Preserve what remains unknown.",
    axes: ["Peace", "Clarity", "Service"],
    neighbors: ["4dmap", "forgereceipts", "spectrallock", "temporallock"],
    live_ops: AZCONSEQUENCE_OPS,
    stub_ops: STUB_REFUSE,
    limitation: LIMITATION,
    extra: {
      in_runtime: true,
      worker_home: null,
      deployed: false,
      domain: null,
      placement: "scenario-scoring",
      confidence_kind: "MODEL_CONDITIONAL_UNCALIBRATED",
      causal_conclusion: "ABSTAINED",
    },
  };
}

function refuse(code, message, status = 400, extra = {}) {
  return { ok: false, product: PRODUCT, code, error: message, status, executed: false, author: AUTHOR, ...extra };
}

function plain(v) {
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
}

/** Honesty flags on every AZConsequence output: in-runtime placement, not deployed, not a signature. */
const HONESTY = Object.freeze({ live: false, signed: false });
function honest(out) {
  return out && typeof out === "object" ? { ...out, ...HONESTY } : out;
}

const DIAGNOSTIC_FIELDS = Object.freeze([
  "feasible_state",
  "observation_coverage",
  "model_posterior",
  "calibration_status",
  "sensitivity_interval",
  "identification_status",
  "unresolved_alternatives",
]);

/**
 * Separate diagnostic fields (AZConsequence handoff section 08). Never collapsed into one
 * truth or confidence score.
 */
export function diagnostics(result, scenario) {
  const groups = Array.isArray(scenario?.evidence_groups) ? scenario.evidence_groups : [];
  const observed = groups.filter((g) => g.availability === "observed");
  const unavailable = groups.filter((g) => g.availability === "unavailable");
  const lineages = new Set(groups.map((g) => g.lineage_id));
  const used = new Set(result.families_used || []);
  const post = Array.isArray(result.posterior) ? result.posterior : null;
  return {
    feasible_state: {
      status: result.status === "MODEL_MISMATCH" ? "NO_FEASIBLE_SCENARIO" : "DECLARED_PARTITION_NOT_EXCLUDED",
      scenarios: (scenario?.hypotheses || []).map((h) => ({ id: h.id, feasible: post ? (post.find((x) => x.id === h.id)?.p ?? 0) > 0 : false })),
      note: "feasibility is relative to the caller-declared partition and likelihoods; no temporal or physical constraint solver is run",
    },
    observation_coverage: {
      declared_groups: groups.length,
      observed_groups: observed.length,
      unavailable_groups: unavailable.length,
      declared_lineages: lineages.size,
      used_lineages: used.size,
      ratio: lineages.size ? used.size / lineages.size : null,
      unavailable: [...(result.unavailable || [])],
      note: "usable evidence families / declared evidence families; absence of an observation is not negative evidence",
    },
    model_posterior: post ? post.map((x) => ({ id: x.id, p: x.p })) : null,
    calibration_status: "UNCALIBRATED",
    sensitivity_interval: {
      kind: "SENSITIVITY_GRID_RANGE",
      ranges: result.grid_ranges ? result.grid_ranges.map((g) => ({ id: g.id, min: g.min, max: g.max })) : null,
      note: "a tested finite grid yields a grid range only, not a guaranteed global bound",
    },
    identification_status: "NOT_IDENTIFIED",
    unresolved_alternatives: post ? post.filter((x) => x.p > 0).map((x) => x.id).sort() : (scenario?.hypotheses || []).map((h) => h.id).sort(),
  };
}

const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Resolve the case plus bridge extensions (visibility, temporal_window, spatial_region,
 * source_refs). Extensions may sit inside the case object / case_json or on the wrapper;
 * conflicting duplicates are rejected. The strict scenario body is validated unchanged.
 */
function bridgeFromPayload(p) {
  let raw;
  let wrapperIsCase = false;
  if (typeof p.case_json === "string") {
    if (p.case !== undefined) throw new StrictError("AZC-CASE-AMBIGUOUS", "send case or case_json, not both");
    raw = parseStrictJson(p.case_json);
  } else if (p.case !== undefined) {
    raw = p.case;
  } else {
    raw = p;
    wrapperIsCase = true;
  }
  const { scenario, ext } = splitCase(raw);
  const merged = { ...ext };
  if (!wrapperIsCase) {
    for (const k of ["visibility", "temporal_window", "spatial_region", "source_refs"]) {
      if (p[k] === undefined) continue;
      if (merged[k] !== undefined && !sameJson(merged[k], p[k])) {
        throw new StrictError("AZC-BRIDGE-CONFLICT", "bridge field " + k + " differs between the case and the wrapper");
      }
      merged[k] = p[k];
    }
  }
  const input = caseFromPayload({ case: scenario });
  return { input, kase: { ...input, ...merged } };
}

const WRAPPER_FIELDS = Object.freeze([
  "case",
  "case_json",
  "prev_receipt",
  "personal",
  "public_info",
  "domain",
  "models",
  "receipts",
  "receipt",
  "link",
  "export_4dmap",
  "visibility",
  "temporal_window",
  "spatial_region",
  "source_refs",
  "recorded_at",
  "pattern_prev",
  "pattern_seq",
  "pattern_chain",
  "expected_pattern_head",
  "schema_version",
  "case_id",
  "observation",
  "partition_asserted",
  "conditional_independence_asserted",
  "hypotheses",
  "evidence_groups",
  "sensitivity_grid",
]);

function checkWrapper(payload) {
  const p = plain(payload);
  assertBoundedBytes(p);
  scanValue(p);
  for (const key of Object.keys(p)) {
    if (!WRAPPER_FIELDS.includes(key)) throw new StrictError("AZC-UNKNOWN-FIELD", "payload has unknown field " + JSON.stringify(key));
  }
  return p;
}

async function sealed(op, p, input, output, status) {
  return sealReceipt({
    op,
    case_id: output && output.case_id ? output.case_id : input && input.case_id,
    status,
    input,
    output,
    engine_version: VERSION,
    prev: p.prev_receipt === undefined ? null : p.prev_receipt,
  });
}

function kernelError(err) {
  if (err instanceof StrictError) return refuse(err.code, err.message);
  if (err && (err.code === "AZC-PREV-RECEIPT-INVALID" || err.code === "AZC-PREV-RECEIPT-TAMPERED")) {
    return refuse(err.code, err.message);
  }
  if (err instanceof TypeError) return refuse("AZC-CASE-INVALID", err.message);
  throw err;
}

export function describeDomain(payload) {
  try {
    const p = plain(payload);
    scanValue(p);
    const domain = p.domain === undefined ? "generic" : String(p.domain);
    const known = DOMAINS.includes(domain);
    return {
      ok: true,
      op: "describe_domain",
      product: PRODUCT,
      spec: SPEC,
      domain,
      known_domain: known,
      mode: "generic_scenario_scoring",
      domain_adapter: "UNAVAILABLE",
      domain_adapter_ran: false,
      likelihoods_source: "caller_supplied",
      invented_likelihoods: false,
      domains: DOMAINS.slice(),
      input_schema: "azc.scenarios.v1",
      bounds: { hypotheses_max: 32, evidence_groups_max: 256, payload_bytes_max: 65536, sensitivity_grid_max: 21 },
      strict_intake: { unknown_fields: "rejected", duplicate_json_keys: "rejected (case_json)", prototype_pollution_keys: "rejected" },
      not_implemented: ["graph_solver", "retrieval", "storage", "domain_plugins", "calibration", "causal_identification"],
      limitation: LIMITATION,
      author: AUTHOR,
    };
  } catch (err) {
    return { ...kernelError(err), op: "describe_domain" };
  }
}

export async function validateCase(payload) {
  try {
    const p = checkWrapper(payload);
    const { input, kase } = bridgeFromPayload(p);
    const v = validate(input);
    const gate = privacyGate(kase);
    const output = {
      op: "validate_case",
      valid: true,
      pattern_chain_eligible: gate.eligible,
      pattern_chain_gate_reasons: gate.reasons,
      case_id: input.case_id,
      hypotheses: input.hypotheses.length,
      families: v.groups.length,
      unavailable: v.missing.slice(),
      duplicates_ignored: v.groups.flatMap((g) => g.duplicates),
      sensitivity_grid: v.grid.slice(),
    };
    return { ok: true, product: PRODUCT, ...output, receipt: await sealed("validate_case", p, input, output, "VALID") };
  } catch (err) {
    return { ...kernelError(err), op: "validate_case", valid: false };
  }
}

async function scoreCore(p) {
  const { input, kase } = bridgeFromPayload(p);
  const result = scoreScenarios(input);
  return { input, kase, result };
}

export async function scoreOp(payload) {
  try {
    const p = checkWrapper(payload);
    const { input, result } = await scoreCore(p);
    return {
      ok: true,
      op: "score_scenarios",
      product: PRODUCT,
      result,
      ...diagnostics(result, input),
      diagnostic_fields: DIAGNOSTIC_FIELDS.slice(),
      confidence_kind: "MODEL_CONDITIONAL_UNCALIBRATED",
      causal_conclusion: "ABSTAINED",
      receipt: await sealed("score_scenarios", p, input, result, result.status),
    };
  } catch (err) {
    return { ...kernelError(err), op: "score_scenarios" };
  }
}

export async function traceGaps(payload) {
  try {
    const p = checkWrapper(payload);
    const { input, result } = await scoreCore(p);
    const gaps = [];
    for (const id of result.unavailable) gaps.push({ kind: "unavailable_evidence", id, question: "What would this observation show if it could be obtained?" });
    if (result.status === "PRIOR_ONLY") gaps.push({ kind: "no_observed_evidence", question: "No observed family contributed; posterior equals the declared prior." });
    if (result.status === "MODEL_MISMATCH") gaps.push({ kind: "model_mismatch", question: "Every scenario has zero likelihood; revisit the declared model." });
    if (result.rank_unstable) gaps.push({ kind: "rank_unstable", question: "Top scenario changes across the prior-mixing grid; which prior is justified?" });
    if (result.duplicates_ignored.length) gaps.push({ kind: "duplicate_lineage", ids: result.duplicates_ignored.slice(), question: "Copies of one source family were counted once." });
    gaps.push({ kind: "independence_unverified", question: "Conditional independence between families is asserted by the caller, not verified." });
    gaps.push({ kind: "likelihoods_unverified", question: "Likelihoods are caller-supplied, not estimated or authenticated." });
    const output = { op: "trace_gaps", case_id: result.case_id, status: result.status, gaps, causal_conclusion: "ABSTAINED" };
    return { ok: true, product: PRODUCT, ...output, ...diagnostics(result, input), receipt: await sealed("trace_gaps", p, input, output, result.status) };
  } catch (err) {
    return { ...kernelError(err), op: "trace_gaps" };
  }
}

export async function compareModels(payload) {
  try {
    const p = checkWrapper(payload);
    if (!Array.isArray(p.models) || p.models.length < 2 || p.models.length > 8) {
      throw new StrictError("AZC-MODELS-BOUNDS", "models must be an array of 2 to 8 case objects or case_json strings");
    }
    const rows = [];
    for (let i = 0; i < p.models.length; i += 1) {
      const m = p.models[i];
      const sub = typeof m === "string" ? { case_json: m } : { case: m };
      const input = caseFromPayload(sub);
      const result = scoreScenarios(input);
      const top = Array.isArray(result.posterior)
        ? result.posterior.filter((r) => r.p === Math.max(...result.posterior.map((x) => x.p))).map((r) => r.id).sort()
        : [];
      rows.push({ index: i, case_id: result.case_id, status: result.status, top, posterior: result.posterior, rank_unstable: result.rank_unstable === true, input_digest: await digestOf(input) });
    }
    const tops = rows.map((r) => r.top.join(","));
    const output = {
      op: "compare_models",
      models: rows,
      top_agreement: new Set(tops).size === 1,
      confidence_kind: "MODEL_CONDITIONAL_UNCALIBRATED",
      causal_conclusion: "ABSTAINED",
      note: "Comparison of caller-declared models only. Agreement is not proof.",
    };
    return { ok: true, product: PRODUCT, ...output, receipt: await sealed("compare_models", p, p.models, output, "COMPARED") };
  } catch (err) {
    return { ...kernelError(err), op: "compare_models" };
  }
}

export async function reportPreview(payload) {
  try {
    const p = checkWrapper(payload);
    const { input, result } = await scoreCore(p);
    const output = {
      op: "report_preview",
      preview: true,
      written: false,
      case_id: result.case_id,
      observation: input.observation,
      status: result.status,
      scenarios: result.posterior,
      grid_ranges: result.grid_ranges || null,
      rank_unstable: result.rank_unstable === true,
      unavailable: result.unavailable,
      duplicates_ignored: result.duplicates_ignored,
      assumptions: result.assumptions,
      diagnostics: diagnostics(result, input),
      confidence_kind: result.confidence_kind,
      causal_conclusion: "ABSTAINED",
      summary: "Model-conditional scenario weights under caller-declared assumptions. No cause is established.",
    };
    return { ok: true, product: PRODUCT, ...output, receipt: await sealed("report_preview", p, input, output, result.status) };
  } catch (err) {
    return { ...kernelError(err), op: "report_preview" };
  }
}

export async function verifyExport(payload) {
  try {
    const p = checkWrapper(payload);
    const out = { ok: true, op: "verify_export", product: PRODUCT, chain: PATTERN_CHAIN, pattern_schema: PATTERN_SCHEMA };

    if (p.receipts !== undefined) {
      out.chain_check = await verifyChain(p.receipts);
    } else if (p.receipt !== undefined) {
      out.receipt_check = await verifyReceipt(p.receipt);
    }
    if (p.pattern_chain !== undefined) {
      out.pattern_chain_check = await verifyPatternChain(p.pattern_chain, {
        expected_head: p.expected_pattern_head === undefined ? null : p.expected_pattern_head,
      });
      if (p.receipts !== undefined && Array.isArray(p.pattern_chain) && Array.isArray(p.receipts)) {
        const hashes = new Set(p.receipts.map((r) => r && r.hash));
        const orphans = p.pattern_chain.filter((e) => !hashes.has(e && e.receipt_hash)).length;
        out.pattern_chain_check.unlinked_receipts = orphans;
        if (orphans) {
          out.pattern_chain_check.ok = false;
          out.pattern_chain_check.valid = false;
          out.pattern_chain_check.errors.push(orphans + " pattern entries reference receipts not in the supplied receipt chain");
        }
      }
    }
    if (p.link !== undefined) out.link_check = await verifyPatternLink(p.link);

    const wantsExport = p.export_4dmap === true || p.case !== undefined || p.case_json !== undefined || p.schema_version !== undefined;
    if (wantsExport) {
      const { input, kase, result } = await scoreCore(p);
      const gate = privacyGate(kase);
      if (!gate.eligible) {
        return {
          ...refuse(BLOCKED, BLOCKED, 403),
          op: "verify_export",
          exported: false,
          reason: BLOCKED,
          details: gate.reasons,
          gate: { allowed: false, code: BLOCKED },
          chain: PATTERN_CHAIN,
          pattern_schema: PATTERN_SCHEMA,
          link_kind: "scenario_link_only",
          baseline_promotion: false,
        };
      }
      const receipt = await sealed("verify_export", p, input, result, result.status);
      const built = await buildPatternEntry({
        kase,
        scenario: input,
        result,
        receipt,
        prev: p.pattern_prev,
        seq: p.pattern_seq,
        recorded_at: p.recorded_at === undefined ? null : p.recorded_at,
      });
      if (!built.exported) {
        return { ...built, op: "verify_export", product: PRODUCT, executed: false, author: AUTHOR };
      }
      Object.assign(out, built, { receipt, diagnostics: diagnostics(result, input) });
    } else if (p.receipts === undefined && p.receipt === undefined && p.link === undefined && p.pattern_chain === undefined) {
      return { ...refuse("AZC-VERIFY-INPUT-REQUIRED", "verify_export needs receipts, receipt, link, pattern_chain, or a case to export"), op: "verify_export" };
    }

    const checks = [out.chain_check, out.receipt_check, out.link_check, out.pattern_chain_check].filter(Boolean);
    if (checks.some((c) => !c.ok)) {
      out.ok = false;
      out.code = "AZC-TAMPER-DETECTED";
      out.error = "AZC-TAMPER-DETECTED";
      out.status = 409;
    }
    out.baseline_promotion = false;
    return out;
  } catch (err) {
    return { ...kernelError(err), op: "verify_export" };
  }
}

async function dispatchAzconsequence(op, payload) {
  if (op === "health") {
    return { ...capabilityHealth(envelope()), genesis_prev: GENESIS_PREV, receipts: "hash-linked, sealed, tamper-evident" };
  }
  if (op === "skill") {
    return capabilitySkill({
      ...envelope(),
      lead: "Bounded scenario scoring for retrospective consequence review. " + LIMITATION,
    });
  }
  if (op === "describe_domain") return describeDomain(payload);
  if (op === "validate_case") return validateCase(payload);
  if (op === "score_scenarios") return scoreOp(payload);
  if (op === "trace_gaps") return traceGaps(payload);
  if (op === "compare_models") return compareModels(payload);
  if (op === "report_preview") return reportPreview(payload);
  if (op === "verify_export") return verifyExport(payload);
  return { unsupported: true };
}

/** FragGate entry. Every AZConsequence output carries live: false and signed: false. */
export async function runAzconsequence(op, payload) {
  return honest(await dispatchAzconsequence(op, payload));
}
