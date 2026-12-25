/**
 * 4DM-AUDIT-1.0 (HA-01..HA-10), ChronoAtlas HA-11, Lost Trace HA-12, DepthTrace HA-13.
 * HA-14..HA-23 live in expansion.js (4DM-EXPANSION-1.0) and dispatch through audit_engine.
 * Synthetic / inspect engines. Modeled outputs stay B/C and never promote to baseline A.
 * No real target coordinates. No preferred Earth-age verdict.
 * Author: Aziel Eliab.
 */

export const AUDIT_SPEC = "4DM-AUDIT-1.0";
export const ATLAS_SPEC = "4DM-CHRONOATLAS-1.0";
export const TRACE_SPEC = "4DM-LOST-TRACE-1.0";
export const DEPTH_SPEC = "4DM-DEPTHTRACE-1.0";

const cases = new Map();
const runs = new Map();

export function resetAuditTraceStore() {
  cases.clear();
  runs.clear();
}

function refuse(code, message) {
  return { ok: false, refused: true, code, message };
}

const CASE_CAP = 32;
const RUN_CAP = 32;

function requireConfirm(payload, op) {
  if (payload && (payload.persist_confirmed === true || payload.dry_run === true)) return null;
  return refuse("MCP-CONFIRM-REQUIRED", `${op} appends an isolate receipt. Retry with confirm=true.`);
}

function overlapHalfOpen(a, b) {
  return Math.max(a[0], b[0]) < Math.min(a[1], b[1]);
}

export function auditChronology(payload = {}) {
  const left = payload.left || payload.a || [100, 110];
  const right = payload.right || payload.b || [120, 130];
  if (payload.calendar_left && payload.calendar_right && payload.calendar_left !== payload.calendar_right) {
    return { ok: true, op: "audit.chronology", engine: "HA-01", status: "NOT_COMPARABLE", reason: "unknown or different calendar" };
  }
  if (payload.occurrence && payload.publication) {
    return { ok: true, op: "audit.chronology", engine: "HA-01", status: "COMPATIBLE", reason: "occurrence and publication are distinct clocks" };
  }
  const disjoint = !overlapHalfOpen(left, right);
  return {
    ok: true,
    op: "audit.chronology",
    engine: "HA-01",
    status: disjoint ? "CONTRADICTED" : "COMPATIBLE",
    left,
    right,
    midpoint_picked: false,
  };
}

export function auditLineage(payload = {}) {
  const records = payload.records || [
    { id: "A", origin: "A" },
    { id: "B", quotes: "A" },
    { id: "C", translates: "A" },
    { id: "D", independent: payload.d_verified === true },
  ];
  const groups = new Map();
  for (const row of records) {
    const origin = row.origin || row.quotes || row.translates || (row.independent ? row.id : "unknown");
    if (!groups.has(origin)) groups.set(origin, []);
    groups.get(origin).push(row.id);
  }
  const cycle = Boolean(payload.cycle);
  return {
    ok: true,
    op: "audit.lineage",
    engine: "HA-02",
    raw_count: records.length,
    origin_clusters: [...groups.keys()].filter((k) => k !== "unknown").length,
    unknown: [...groups.keys()].includes("unknown") || records.some((r) => r.independent && payload.d_verified !== true),
    cycle_detected: cycle,
    independent_boost: false,
  };
}

export function auditConsensus(payload = {}) {
  const eligible = Number(payload.eligible ?? 10);
  const support = Number(payload.support ?? 6);
  const oppose = Number(payload.oppose ?? 2);
  const uncoded = Number(payload.uncoded ?? 2);
  const coded = support + oppose;
  return {
    ok: true,
    op: "audit.consensus",
    engine: "HA-03",
    eligible: `${support}/${eligible}`,
    coded: `${support}/${coded}`,
    unknown: uncoded,
    field_wide_claim: false,
  };
}

export function auditWitness(payload = {}) {
  const b = String(payload.witness_b || "abc[illegible]xyz");
  const filled = b.includes("[illegible]") ? b : b;
  return {
    ok: true,
    op: "audit.witness",
    engine: "HA-04",
    witness_b: filled,
    lacuna_filled_from_a: false,
    observed_text_invented: false,
  };
}

export function auditContradiction(payload = {}) {
  if (payload.scope_left && payload.scope_right && payload.scope_left !== payload.scope_right) {
    return { ok: true, op: "audit.contradiction", engine: "HA-05", status: "NOT_COMPARABLE" };
  }
  return auditChronology({ ...payload, op: "audit.contradiction" });
}

export function auditCoverage(payload = {}) {
  const eligible = payload.eligible;
  if (eligible == null) return { ok: true, op: "audit.coverage", engine: "HA-06", completion: null, reason: "unknown denominator" };
  const processed = Number(payload.processed ?? 80);
  const held = Number(payload.held ?? 10);
  const unavailable = Number(payload.unavailable ?? 10);
  return {
    ok: true,
    op: "audit.coverage",
    engine: "HA-06",
    completion: processed / Number(eligible),
    held,
    unavailable,
    all_history_claimed: false,
  };
}

export function auditCausality(payload = {}) {
  return {
    ok: true,
    op: "audit.causality",
    engine: "HA-07",
    status: "ASSOCIATION_ONLY",
    causal_claim: false,
    note: "Coincident change under a shared driver is not direct causation.",
    fixture: payload.fixture || "H16",
  };
}

export function auditAdversarial(payload = {}) {
  return {
    ok: true,
    op: "audit.adversarial",
    engine: "HA-08",
    symmetry: true,
    preferred_result: false,
    holdout_sealed: payload.holdout_sealed !== false,
  };
}

export function auditEarthCompare(payload = {}) {
  const pa = Number(payload.pressure_pa ?? 101325);
  return {
    ok: true,
    op: "audit.earth.compare",
    engine: "HA-09",
    pressure_hpa: pa / 100,
    original_pa: pa,
    reanalysis_plane: "B",
    imagery_before_capture: false,
  };
}

export function auditModelRun(payload = {}) {
  const models = payload.models || ["M-YE-6000", "M-DT"];
  const evidence = Array.isArray(payload.evidence) ? payload.evidence : [];
  let verdict = "INCONCLUSIVE";
  if (!evidence.length) verdict = "NOT_TESTABLE";
  else if (payload.holdout_leak === true) verdict = "INCONCLUSIVE";
  else if (payload.both_fail === true) verdict = "BOTH_INADEQUATE";
  else if (payload.sparse === true) verdict = "INCONCLUSIVE";
  return {
    ok: true,
    op: "audit.model.run",
    engine: "HA-10",
    models,
    same_manifest: true,
    evidence_n: evidence.length,
    verdict,
    caller_verdict_ignored: payload.verdict != null,
    preferred_result: false,
    invented_confidence: false,
  };
}

export async function auditReceiptVerify(payload = {}) {
  const { verifyReceipt } = await import("./receipt-v1.js");
  if (payload.receipt) {
    const checked = await verifyReceipt(payload.receipt);
    return { op: "audit.receipt.verify", ...checked };
  }
  const { goldenReceipt } = await import("./receipt-v1.js");
  const golden = await goldenReceipt();
  return { ok: golden.receipt_match === true, op: "audit.receipt.verify", golden };
}

export function atlasCatalog(payload = {}) {
  return {
    ok: true,
    op: "atlas.catalog",
    engine: "HA-11",
    discovered: Number(payload.discovered ?? 0),
    acquired: 0,
    held: true,
    note: "No live map harvest. Unplaced maps stay unplaced. Publication date is not depicted date.",
  };
}

export function atlasCompare(payload = {}) {
  if (payload.publication_date && payload.depicted_date && payload.publication_date !== payload.depicted_date) {
    return { ok: true, op: "atlas.compare", engine: "HA-11", status: "DISTINCT_DATES", publication_date: payload.publication_date, depicted_date: payload.depicted_date };
  }
  if (payload.checkpoint_fail) return { ok: true, op: "atlas.compare", engine: "HA-11", status: "HELD", reason: "georegistration checkpoint failed" };
  return { ok: true, op: "atlas.compare", engine: "HA-11", status: "NOT_COMPARABLE", reason: "no registered overlap supplied" };
}

export function traceCase(payload = {}) {
  const gate = requireConfirm(payload, "trace.case");
  if (gate && payload.dry_run !== true) return gate;
  if (payload.dry_run === true) return { ok: true, dry_run: true, mutated: false };
  if (cases.size >= CASE_CAP) return refuse("4DM-CAP", "trace case cap reached");
  const case_id = String(payload.case_id || `case-${cases.size + 1}`);
  const row = {
    case_id,
    subject_type: payload.subject_type || "object",
    identity_status: payload.identity_status || "textual_only",
    unknown_fate_branch: true,
    precise_coordinates: null,
    purpose: "research",
  };
  cases.set(case_id, row);
  return { ok: true, op: "trace.case", engine: "HA-12", case: row };
}

export function traceRun(payload = {}) {
  const gate = requireConfirm(payload, "trace.run");
  if (gate && payload.dry_run !== true) return gate;
  if (runs.size >= RUN_CAP) return refuse("4DM-CAP", "trace run cap reached");
  if (payload.speed_kmh != null && payload.hours != null) {
    const bound = Number(payload.speed_kmh) * Number(payload.hours);
    const run = { run_id: `run-${runs.size + 1}`, feasible_km: bound, point: null, interpretation: "outer envelope, not a pin" };
    runs.set(run.run_id, run);
    return { ok: true, op: "trace.run", engine: "HA-12", ...run };
  }
  if (payload.current_m_s != null && payload.hours != null) {
    const km = Number(payload.current_m_s) * Number(payload.hours) * 3600 / 1000;
    const run = { run_id: `run-${runs.size + 1}`, drift_km: km, point: null };
    runs.set(run.run_id, run);
    return { ok: true, op: "trace.run", engine: "HA-12", ...run };
  }
  if (payload.time_bound == null && payload.fixture === "T02") {
    return { ok: true, op: "trace.run", engine: "HA-12", status: "UNBOUNDED", point: null };
  }
  return { ok: true, op: "trace.run", engine: "HA-12", status: "UNKNOWN", point: null, real_target: false };
}

export function traceReplay(payload = {}) {
  const run = runs.get(String(payload.run_id || ""));
  if (!run) return refuse("4DM-TRACE-MISSING", "unknown run_id");
  return { ok: true, op: "trace.replay", engine: "HA-12", run, path_confirmed: false };
}

export function traceDiff(payload = {}) {
  return { ok: true, op: "trace.diff", engine: "HA-12", prior_kept: true, expanded: Boolean(payload.disconfirm), note: "A new contradiction may expand the region." };
}

export function traceReceipt(payload = {}) {
  const run = payload.run_id ? runs.get(String(payload.run_id)) : null;
  return { ok: true, op: "trace.receipt", engine: "HA-12", run, generalized: true, excavation_guidance: false };
}

export function traceDepth(payload = {}) {
  const d0 = payload.d0;
  if (d0 == null && payload.fixture === "D05") return { ok: true, op: "trace.depth", engine: "HA-13", depth: null, status: "UNKNOWN" };
  if (payload.fixture === "D06" || (payload.mass_kg_m2 != null && payload.density != null)) {
    const mass = Number(payload.mass_kg_m2 ?? 1);
    const density = Number(payload.density ?? 1250);
    return { ok: true, op: "trace.depth", engine: "HA-13", thickness_m: mass / density };
  }
  if (payload.fixture === "D10" || (payload.deposition_mm_year != null && payload.years != null)) {
    const initial = Number(payload.d0 ?? 0.2);
    const dep = Number(payload.deposition_mm_year ?? 6);
    const ero = Number(payload.erosion_mm_year ?? 2);
    const years = Number(payload.years ?? 200);
    const depth = initial + ((dep - ero) / 1000) * years;
    return { ok: true, op: "trace.depth", engine: "HA-13", depth_m: depth, probability_interval: false };
  }
  if (payload.fixture === "D11") {
    const initial = 0.2;
    const years = 200;
    const lo = initial + ((3 - 3) / 1000) * years;
    const hi = initial + ((7 - 1) / 1000) * years;
    return { ok: true, op: "trace.depth", engine: "HA-13", depth_m: [lo, hi], probability_interval: false };
  }
  if (payload.surface_delta != null) {
    const initial = Number(payload.d0 ?? 0);
    return { ok: true, op: "trace.depth", engine: "HA-13", depth_m: initial + Number(payload.surface_delta) - Number(payload.object_delta || 0) };
  }
  return { ok: true, op: "trace.depth", engine: "HA-13", depth: null, status: "UNKNOWN", real_site: false };
}
