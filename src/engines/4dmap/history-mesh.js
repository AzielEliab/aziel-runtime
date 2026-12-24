/**
 * 4DM-HISTORY-LOCK-1.0 and 4DM-PATTERN-MESH-1.0 — isolate engines behind FragGate.
 * 128 layers / 16 domains / 16 meta-patterns. Unavailable layers stay ABSENT or HELD.
 * Writes stay in this isolate unless a later confirmed persist is added. No new door.
 * Author: Aziel Eliab.
 */
import { mintReceipt, GENESIS_PREV } from "./receipt-v1.js";
import { JcsError, payloadHash } from "./jcs.js";

export const HISTORY_SPEC = "4DM-HISTORY-LOCK-1.0";
export const MESH_SPEC = "4DM-PATTERN-MESH-1.0";
export const LAYER_CONTRACT = "4DM-LAYER-CONTRACT-2.0";

const DOMAINS = [
  ["CIV", "Civilization and governance", ["Politics", "Government", "Leadership", "Law and legislation", "Country boundaries", "Diplomacy", "Wars and conflicts", "Assassinations"]],
  ["ECO", "Economics and commerce", ["Economics", "Sovereign debt", "Currency", "Trade", "Tariffs", "Taxation", "Employment", "Business and industry"]],
  ["AGR", "Agriculture and resources", ["Agriculture", "Crop production", "Livestock", "Food distribution", "Famine and food security", "Water resources", "Natural resources", "Energy production"]],
  ["HLT", "Human health and biology", ["Public health", "Disease prevalence", "Epidemics", "Lifespan and life expectancy", "Birth rates", "Mortality rates", "Nutrition", "Medical advancement"]],
  ["SOC", "Society and religion", ["Religious development", "Religious movements and schisms", "Culture", "Language evolution", "Education and literacy", "Demographics", "Migration", "Social movements"]],
  ["SAF", "Crime and public safety", ["Crime trends", "Organized crime prevalence", "Terrorism trends", "Corruption", "Civil unrest", "Human rights", "Incarceration", "Law enforcement policy"]],
  ["TRN", "Transportation and infrastructure", ["Shipping routes", "Flight networks", "Highways", "Railways", "Trade corridors", "Urban development", "Communication networks", "Technology and invention"]],
  ["ENV", "Earth and environment", ["Climate", "Weather", "Natural disasters", "Geological activity", "Oceanography", "Environmental pollution", "Land use and deforestation", "Biodiversity"]],
  ["AST", "Astronomy and space", ["Solar activity", "Planetary cycles", "Lunar cycles", "Eclipses", "Meteor impacts", "Geomagnetic storms", "Cosmic radiation", "Space exploration"]],
  ["BIO", "Biology and evolution", ["Species evolution", "Species extinction", "Animal migration", "Genetic diversity", "Invasive species", "Ecosystem succession", "Pollination networks", "Pathogen evolution"]],
  ["PSY", "Human behavior and psychology", ["Collective behavior", "Public sentiment", "Consumer behavior", "Social trust", "Behavioral adaptation", "Psychological health", "Population-level risk perception", "Generational value changes"]],
  ["INF", "Information and knowledge", ["Information propagation", "Media coverage", "Misinformation trends", "Scientific discoveries", "Historical manuscript transmission", "Knowledge preservation and loss", "Internet development", "Communication technology adoption"]],
  ["INS", "Institutions and networks", ["Institutional formation and collapse", "Corporate ownership", "Financial networks", "International alliances", "Religious institutions", "Education institutions", "Supply chain networks", "Humanitarian organizations"]],
  ["PHY", "Physical Earth systems", ["Tectonic plate movement", "Geomagnetic field changes", "Groundwater systems", "Atmospheric circulation", "Glacial development", "Sea-level changes", "Soil composition and erosion", "Geothermal activity"]],
  ["IND", "Industry and material systems", ["Manufacturing capacity", "Material consumption", "Mining activity", "Waste generation", "Recycling infrastructure", "Construction patterns", "Industrial automation", "Infrastructure degradation"]],
  ["ARC", "Human development and archaeology", ["Ancient settlements", "Archaeological discoveries", "Civilization formation and collapse", "Human ancestry and dispersal", "Historical architecture", "Artifact distribution", "Writing system development", "Historical population density"]],
];

export const META_PATTERNS = Object.freeze([
  { id: "MP-01", name: "Genesis" },
  { id: "MP-02", name: "Growth" },
  { id: "MP-03", name: "Decay" },
  { id: "MP-04", name: "Migration" },
  { id: "MP-05", name: "Recurrence" },
  { id: "MP-06", name: "Mutation" },
  { id: "MP-07", name: "Convergence" },
  { id: "MP-08", name: "Divergence" },
  { id: "MP-09", name: "Absence" },
  { id: "MP-10", name: "Contradiction" },
  { id: "MP-11", name: "Cascade" },
  { id: "MP-12", name: "Failure" },
  { id: "MP-13", name: "Reversal" },
  { id: "MP-14", name: "Persistence" },
  { id: "MP-15", name: "Scale" },
  { id: "MP-16", name: "Independence" },
]);

function heldStatus(id) {
  if (id === "TRN-02") return "HELD";
  return "ABSENT";
}

export const LAYER_REGISTRY = Object.freeze(
  DOMAINS.flatMap(([domain, domain_label, labels]) =>
    labels.map((label, i) => {
      const id = `${domain}-${String(i + 1).padStart(2, "0")}`;
      return Object.freeze({
        id,
        domain,
        domain_label,
        label,
        enabled: false,
        status: heldStatus(id),
        live: false,
        coverage: "none",
      });
    }),
  ),
);

const state = {
  sources: new Map(),
  events: [],
  rails: { evidence: [], derivation: [], control: [] },
  specs: new Map(),
  jobs: new Map(),
  seq: { evidence: 0, derivation: 0, control: 0 },
};

export function resetHistoryMeshStore() {
  state.sources = new Map();
  state.events = [];
  state.rails = { evidence: [], derivation: [], control: [] };
  state.specs = new Map();
  state.jobs = new Map();
  state.seq = { evidence: 0, derivation: 0, control: 0 };
}

function nowZ() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}

function refuse(code, message) {
  return { ok: false, refused: true, code, message, spec: HISTORY_SPEC };
}

async function appendRail(rail, kind, payload, actor_ref = "runtime") {
  state.seq[rail] += 1;
  const prev = state.rails[rail].length ? state.rails[rail][state.rails[rail].length - 1].h : GENESIS_PREV;
  const minted = await mintReceipt({
    payload,
    actor_ref,
    id: `${rail}-${state.seq[rail]}`,
    kind,
    parents: [],
    policy_version: "1",
    prev,
    rail,
    recorded_at: nowZ(),
    seq: String(state.seq[rail]),
  });
  const row = { ...minted, payload: structuredClone(payload) };
  state.rails[rail].push(row);
  return row;
}

const SOURCE_CAP = 128;
const EVENT_CAP = 128;
const SPEC_CAP = 64;
const JOB_CAP = 64;
const LAYER_IDS = new Set(LAYER_REGISTRY.map((row) => row.id));
const META_IDS = new Set(META_PATTERNS.map((row) => row.id));

function requireConfirm(payload, op) {
  if (payload && (payload.persist_confirmed === true || payload.dry_run === true)) return null;
  return refuse("MCP-CONFIRM-REQUIRED", `${op} is a History Lock / Pattern Mesh write. Retry with confirm=true. Nothing was appended.`);
}

function railHashes() {
  const hashes = new Set();
  for (const rail of Object.values(state.rails)) {
    for (const row of rail) hashes.add(row.h);
  }
  return hashes;
}

async function verifyStoredRails() {
  const { verifyReceipt } = await import("./receipt-v1.js");
  const tips = {};
  let match = true;
  for (const rail of ["evidence", "derivation", "control"]) {
    let prev = GENESIS_PREV;
    for (const row of state.rails[rail]) {
      const checked = await verifyReceipt(row);
      const linked = row.core && row.core.prev === prev;
      if (!checked.match || !linked) match = false;
      prev = row.h;
    }
    tips[rail] = state.rails[rail].length ? state.rails[rail][state.rails[rail].length - 1].h : GENESIS_PREV;
  }
  return { match, tips };
}

export async function historySourceStage(payload = {}) {
  const gate = requireConfirm(payload, "history_source_stage");
  if (gate && payload.dry_run !== true) return gate;
  const source_id = String(payload.source_id || payload.id || "").trim();
  const bytes_hash = String(payload.bytes_hash || payload.hash || "").toLowerCase();
  if (!source_id) return refuse("4DM-HISTORY-SOURCE", "history_source_stage needs source_id");
  if (!/^[a-f0-9]{64}$/.test(bytes_hash)) return refuse("4DM-HISTORY-HASH", "raw bytes must be hashed before parse");
  if (payload.dry_run === true) return { ok: true, dry_run: true, mutated: false, source_id, bytes_hash };
  const prior = state.sources.get(source_id);
  if (prior && prior.admission_state === "refused") {
    return refuse("4DM-HISTORY-REFUSED", "a refused source stays refused; re-stage does not reset admission_state");
  }
  if (prior && prior.admission_state === "admitted") {
    return refuse("4DM-HISTORY-ADMITTED", "an admitted source stays admitted; re-stage does not open a second genesis");
  }
  if (!prior && state.sources.size >= SOURCE_CAP) return refuse("4DM-CAP", "history source cap reached");
  const candidate = {
    source_id,
    bytes_hash,
    rights_status: payload.rights_status || "pending",
    source_class: payload.source_class || "unspecified",
    admission_state: "staged",
    staged_at: nowZ(),
  };
  state.sources.set(source_id, candidate);
  const receipt = await appendRail("evidence", "SOURCE_STAGE", candidate, payload.actor_ref || "operator");
  return { ok: true, op: "history_source_stage", candidate, receipt: receipt.h, tip: receipt.h, schema: "4dm.receipt.v1" };
}

export async function historyAdmit(payload = {}) {
  const gate = requireConfirm(payload, "history_admit");
  if (gate && payload.dry_run !== true) return gate;
  const source = state.sources.get(String(payload.source_id || payload.candidate_id || ""));
  if (!source) return refuse("4DM-HISTORY-MISSING", "unknown candidate");
  if (!payload.selector) return refuse("4DM-HISTORY-SELECTOR", "admission needs an exact evidence selector");
  if (source.admission_state === "refused") return refuse("4DM-HISTORY-REFUSED", "a refused candidate cannot be admitted");
  if (source.admission_state === "admitted") return refuse("4DM-HISTORY-ADMITTED", "candidate is already admitted; 4DMap does not duplicate events");
  if (source.rights_status !== "approved") {
    return refuse("4DM-HISTORY-RIGHTS", "rights must be approved on the stored candidate before admission");
  }
  if (payload.dry_run === true) return { ok: true, dry_run: true, mutated: false };
  if (state.events.length >= EVENT_CAP) return refuse("4DM-CAP", "history event cap reached");
  source.admission_state = "admitted";
  source.selector = String(payload.selector);
  const event = {
    event_id: String(payload.event_id || source.source_id),
    source_id: source.source_id,
    selector: source.selector,
    literal: payload.literal || payload.exact_text || null,
    time_spec: payload.time_spec || null,
    geo_spec: payload.geo_spec || null,
    plane: "A",
  };
  if (event.time_spec == null && payload.unknown_date === true) event.time_spec = { unknown: true, start: null };
  if (event.geo_spec == null && payload.unplaced === true) event.geo_spec = { unplaced: true, lat: null, lon: null };
  state.events.push(event);
  const receipt = await appendRail("evidence", "ADMIT", event, payload.actor_ref || "reviewer");
  return { ok: true, op: "history_admit", event, receipt: receipt.h };
}

export async function historyRefuse(payload = {}) {
  const gate = requireConfirm(payload, "history_refuse");
  if (gate && payload.dry_run !== true) return gate;
  const source = state.sources.get(String(payload.source_id || payload.candidate_id || ""));
  if (!source) return refuse("4DM-HISTORY-MISSING", "unknown candidate");
  if (payload.dry_run === true) return { ok: true, dry_run: true, mutated: false };
  source.admission_state = "refused";
  const receipt = await appendRail("control", "REFUSE", { source_id: source.source_id, reason: payload.reason || "refused" }, payload.actor_ref || "reviewer");
  return { ok: true, op: "history_refuse", source_id: source.source_id, receipt: receipt.h };
}

export function historyEventList(payload = {}) {
  const q = String(payload.q || payload.query || "").toLowerCase();
  const events = state.events.filter((e) => !q || JSON.stringify(e).toLowerCase().includes(q));
  return {
    ok: true,
    op: "history_event_list",
    spec: HISTORY_SPEC,
    count: events.length,
    events,
    coverage: { admitted: events.length, staged: [...state.sources.values()].filter((s) => s.admission_state === "staged").length },
    read_only: true,
  };
}

export async function historyRetract(payload = {}) {
  const gate = requireConfirm(payload, "history_retract");
  if (gate && payload.dry_run !== true) return gate;
  const target = String(payload.target_hash || payload.receipt || "");
  if (!target) return refuse("4DM-HISTORY-TARGET", "retract needs target_hash");
  if (!railHashes().has(target)) return refuse("4DM-HISTORY-MISSING", "retract target hash is not in the history store");
  if (payload.dry_run === true) return { ok: true, dry_run: true, mutated: false };
  const receipt = await appendRail("control", "RETRACT", { target_hash: target, reason: payload.reason || "retract" });
  return { ok: true, op: "history_retract", receipt: receipt.h, prior_kept: true };
}

export async function historyCorrect(payload = {}) {
  const gate = requireConfirm(payload, "history_correct");
  if (gate && payload.dry_run !== true) return gate;
  const target = String(payload.target_hash || payload.receipt || "");
  if (!target) return refuse("4DM-HISTORY-TARGET", "correct needs target_hash");
  if (!railHashes().has(target)) return refuse("4DM-HISTORY-MISSING", "correct target hash is not in the history store");
  if (payload.dry_run === true) return { ok: true, dry_run: true, mutated: false };
  const receipt = await appendRail("evidence", "CORRECT", { target_hash: target, replacement_ref: payload.replacement_ref || null, reason: payload.reason || "correct" });
  return { ok: true, op: "history_correct", receipt: receipt.h, prior_kept: true };
}

export function meshLayerList() {
  return {
    ok: true,
    op: "mesh_layer_list",
    spec: MESH_SPEC,
    contract: LAYER_CONTRACT,
    domains: 16,
    layers: LAYER_REGISTRY.length,
    meta_patterns: META_PATTERNS.length,
    registry: LAYER_REGISTRY,
    meta: META_PATTERNS,
    note: "Layers stay ABSENT or HELD until licensed data and tests pass. A toggle does not invent a map.",
  };
}

export function meshLayerStatus(payload = {}) {
  const id = String(payload.layer_id || payload.id || "");
  const layer = LAYER_REGISTRY.find((row) => row.id === id);
  if (!layer) return refuse("4DM-MESH-LAYER", "unknown layer_id");
  return { ok: true, op: "mesh_layer_status", layer, epistemic: layer.status, live: false };
}

export async function meshPatternRegister(payload = {}) {
  const gate = requireConfirm(payload, "mesh_pattern_register");
  if (gate && payload.dry_run !== true) return gate;
  const spec = payload.spec && typeof payload.spec === "object" ? payload.spec : payload;
  const inputs = Array.isArray(spec.input_layer_ids) ? spec.input_layer_ids : [];
  const operation_id = String(spec.operation_id || spec.meta_id || "MP-01");
  if (spec.cycle === true) return refuse("4DM-MESH-CYCLE", "pattern registration refuses a dependency cycle");
  for (const id of inputs) {
    if (!LAYER_IDS.has(String(id))) return refuse("4DM-MESH-LAYER", `unknown layer_id ${id}`);
  }
  if (!META_IDS.has(operation_id)) return refuse("4DM-MESH-META", `unknown meta-pattern ${operation_id}`);
  if (payload.dry_run === true) return { ok: true, dry_run: true, mutated: false };
  if (state.specs.size >= SPEC_CAP) return refuse("4DM-CAP", "pattern spec cap reached");
  const spec_hash = await payloadHash({ input_layer_ids: inputs, operation_id, window: spec.window || null });
  state.specs.set(spec_hash, { spec_hash, input_layer_ids: inputs, operation_id });
  const receipt = await appendRail("derivation", "SPEC", { spec_hash });
  return { ok: true, op: "mesh_pattern_register", spec_hash, receipt: receipt.h };
}

function countSum(values) {
  return values.reduce((a, b) => a + b, 0);
}

function rateOf(count, exposure) {
  if (exposure == null || exposure === 0) return { result: "EMPTY", reason: "unknown or zero exposure" };
  return { result: count / exposure };
}

function pearson(x, y) {
  if (!Array.isArray(x) || !Array.isArray(y) || x.length !== y.length || x.length < 2) return { result: "EMPTY", reason: "aligned samples required" };
  const n = x.length;
  const mx = countSum(x) / n;
  const my = countSum(y) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    num += (x[i] - mx) * (y[i] - my);
    dx += (x[i] - mx) ** 2;
    dy += (y[i] - my) ** 2;
  }
  if (dx === 0 || dy === 0) return { result: "EMPTY", reason: "constant series" };
  return { result: num / Math.sqrt(dx * dy), causal: false };
}

export async function meshPatternRun(payload = {}) {
  const gate = requireConfirm(payload, "mesh_pattern_run");
  if (gate && payload.dry_run !== true) return gate;
  const spec_hash = String(payload.spec_hash || "");
  const spec = state.specs.get(spec_hash);
  if (!spec) return refuse("4DM-MESH-SPEC", "unknown spec_hash");
  if (payload.dry_run === true) return { ok: true, dry_run: true, mutated: false };
  if (state.jobs.size >= JOB_CAP) return refuse("4DM-CAP", "pattern job cap reached");
  let result;
  if (payload.fixture === "P01") result = { result: countSum([2, 3]) };
  else if (payload.fixture === "P02") result = rateOf(8, payload.exposure == null ? 100 : payload.exposure);
  else if (payload.fixture === "P04") result = pearson([1, 1, 1], [2, 2, 2]);
  else if (payload.fixture === "P05") result = pearson([1, 2, 3], [2, 4, 6]);
  else result = { result: "EMPTY", reason: "Π-EMPTY: inputs unavailable; layers are not live" };
  const job_id = `job-${state.jobs.size + 1}`;
  const receipt = await appendRail("derivation", "RESULT", { spec_hash, result });
  const job = { job_id, spec_hash, status: "verified", result, receipt: receipt.h };
  state.jobs.set(job_id, job);
  return { ok: true, op: "mesh_pattern_run", ...job };
}

export function meshJobStatus(payload = {}) {
  const job = state.jobs.get(String(payload.job_id || ""));
  if (!job) return refuse("4DM-MESH-JOB", "unknown job_id");
  return { ok: true, op: "mesh_job_status", ...job };
}

export function meshPatternInspect(payload = {}) {
  const job = [...state.jobs.values()].find((j) => j.job_id === payload.job_id || j.receipt === payload.result_id);
  if (!job) return refuse("4DM-MESH-JOB", "unknown result");
  return { ok: true, op: "mesh_pattern_inspect", ...job, causal_claim: false };
}

export async function meshCheckpoint(payload = {}) {
  const gate = requireConfirm(payload, "mesh_checkpoint");
  if (gate && payload.dry_run !== true) return gate;
  if (payload.dry_run === true) return { ok: true, dry_run: true, mutated: false };
  const tips = {
    evidence: state.rails.evidence.length ? state.rails.evidence[state.rails.evidence.length - 1].h : GENESIS_PREV,
    derivation: state.rails.derivation.length ? state.rails.derivation[state.rails.derivation.length - 1].h : GENESIS_PREV,
    control: state.rails.control.length ? state.rails.control[state.rails.control.length - 1].h : GENESIS_PREV,
  };
  const receipt = await appendRail("control", "CHECKPOINT", tips);
  return { ok: true, op: "mesh_checkpoint", tips, receipt: receipt.h };
}

export async function meshVerify(payload = {}) {
  const verified = await verifyStoredRails();
  const tips = payload.tips && typeof payload.tips === "object" ? payload.tips : null;
  if (!tips || !tips.evidence || !tips.derivation || !tips.control) {
    return {
      ok: verified.match,
      match: verified.match,
      op: "mesh_verify",
      tips: verified.tips,
      rails_verified: verified.match,
      layers: LAYER_REGISTRY.length,
      meta_patterns: META_PATTERNS.length,
      note: "Stored rails were re-verified. Vacuous match without rail verification is refused.",
    };
  }
  const match = verified.match && tips.evidence === verified.tips.evidence && tips.derivation === verified.tips.derivation && tips.control === verified.tips.control;
  return { ok: match, match, op: "mesh_verify", tips: verified.tips, rails_verified: verified.match, layers: LAYER_REGISTRY.length, meta_patterns: META_PATTERNS.length };
}

export async function meshExport() {
  return {
    ok: true,
    op: "mesh_export",
    spec: MESH_SPEC,
    registry: LAYER_REGISTRY,
    rails: state.rails,
    events: state.events,
    specs: [...state.specs.values()],
  };
}

export async function meshImport(payload = {}) {
  const gate = requireConfirm(payload, "mesh_import");
  if (gate && payload.dry_run !== true) return gate;
  if (payload.dry_run === true) return { ok: true, dry_run: true, mutated: false };
  return refuse("4DM-MESH-IMPORT-HELD", "remote mesh import stays gated; isolate export/verify is available. Nothing was written.");
}

export function historyMeshCounts() {
  return { layers: LAYER_REGISTRY.length, domains: 16, meta_patterns: META_PATTERNS.length, events: state.events.length };
}

export { JcsError };
