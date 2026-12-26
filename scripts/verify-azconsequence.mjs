#!/usr/bin/env node
/**
 * AZConsequence in-runtime integration checks (slug "azconsequence", FragGate only).
 *
 * - strict intake and kernel scoring on the synthetic HVAC fixture
 * - hash-linked, sealed, tamper-evident receipts and chain verification
 * - separate diagnostic fields (never one truth score)
 * - live: false / signed: false honesty flags on every output
 * - 4DMap "4dm.pattern_chain.azconsequence.v1" export (AzielEliab/4dmap#18 envelope),
 *   fail-closed unless visibility.personal === false && visibility.public_info === true
 * - FragGate single door, stub refusals, MCP tool surface unchanged (37)
 * Runs offline. Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ENGINE_RUNNERS } from "../src/engines/registry.js";
import { LIVE_OPS, STUB_OPS } from "../src/fraggate/registry.js";
import { computeEntryHash, PATTERN_SCHEMA } from "../src/engines/azconsequence/pattern-chain.js";

const run = ENGINE_RUNNERS.azconsequence.run;
let checks = 0;
const ok = (cond, msg) => {
  checks += 1;
  assert.ok(cond, msg);
};

const HVAC = {
  schema_version: "azc.scenarios.v1",
  case_id: "hvac-synthetic",
  observation: "Synthetic compressor failure; fabricated priors and observation likelihoods for arithmetic demonstration only.",
  partition_asserted: true,
  conditional_independence_asserted: true,
  hypotheses: [
    { id: "thermal", prior: 0.4, other: false },
    { id: "electrical", prior: 0.3, other: false },
    { id: "combined", prior: 0.2, other: false },
    { id: "other", prior: 0.1, other: true },
  ],
  evidence_groups: [
    { id: "source-a", lineage_id: "family-a", availability: "observed", likelihoods: { thermal: 0.75, electrical: 0.2, combined: 0.8, other: 0.15 } },
    { id: "source-a-copy", lineage_id: "family-a", availability: "observed", likelihoods: { thermal: 0.75, electrical: 0.2, combined: 0.8, other: 0.15 } },
    { id: "source-b", lineage_id: "family-b", availability: "observed", likelihoods: { thermal: 0.6, electrical: 0.4, combined: 0.7, other: 0.25 } },
    { id: "source-c", lineage_id: "family-c", availability: "unavailable" },
  ],
  sensitivity_grid: [0, 0.25, 0.5, 1],
};
const PUBLIC = {
  ...HVAC,
  visibility: { personal: false, public_info: true },
  temporal_window: { start: "2026", end: "2026", basis: "synthetic" },
  spatial_region: { public: true, label: "Synthetic plant", lat: 39.5, lon: -86.1, uncertainty_km: 5 },
};
const GENESIS = "0".repeat(64);
const HEX64 = /^[a-f0-9]{64}$/;

function honest(out, label) {
  ok(out && out.live === false, label + " carries live: false");
  ok(out && out.signed === false, label + " carries signed: false");
}

// Ops registered behind FragGate.
assert.deepEqual(LIVE_OPS.azconsequence, ["health", "skill", "describe_domain", "validate_case", "score_scenarios", "trace_gaps", "compare_models", "report_preview", "verify_export"]);
assert.deepEqual(STUB_OPS.azconsequence, ["causal_verdict", "truth_score", "blame", "guilt", "intent_finding", "personal_tracking", "baseline_promotion", "llm_call", "fetch_source"]);
checks += 2;

for (const op of ["health", "skill", "describe_domain"]) honest(await run(op, {}), op);

// Strict intake.
const v = await run("validate_case", { case: HVAC });
ok(v.ok === true && v.valid === true, "validate_case accepts the fixture");
ok(HEX64.test(v.receipt.hash) && v.receipt.prev_hash === GENESIS && v.receipt.seq === 0, "validate_case receipt is genesis-linked");
ok(v.receipt.hash_linked === true && v.receipt.sealed === true && v.receipt.tamper_evident === true, "receipt is hash-linked, sealed, tamper-evident");
honest(v, "validate_case");
const unknown = await run("validate_case", { case: { ...HVAC, surprise: 1 } });
ok(unknown.ok === false && unknown.code === "AZC-UNKNOWN-FIELD", "unknown case field rejected");
honest(unknown, "unknown-field refusal");
const dup = await run("validate_case", { case_json: '{"schema_version":"azc.scenarios.v1","case_id":"a","case_id":"b"}' });
ok(dup.ok === false, "duplicate JSON keys rejected");
const poll = await run("score_scenarios", { case: JSON.parse('{"schema_version":"azc.scenarios.v1","case_id":"x","__proto__":{"a":1}}') });
ok(poll.ok === false, "prototype pollution key rejected");

// Scoring and separate diagnostics.
const s = await run("score_scenarios", { case: HVAC });
ok(s.ok === true && s.result.status === "SCORED_MODEL_ONLY", "score_scenarios scores the fixture");
ok(s.result.confidence_kind === "MODEL_CONDITIONAL_UNCALIBRATED" && s.result.causal_conclusion === "ABSTAINED", "scores stay model-conditional and abstain");
const near = (a, b) => Math.abs(a - b) < 1e-9;
const post = Object.fromEntries(s.result.posterior.map((r) => [r.id, r.p]));
ok(near(post.thermal, 0.5629397967161845) && near(post.combined, 0.3502736512900703), "posterior matches the reference kernel arithmetic");
for (const f of ["feasible_state", "observation_coverage", "model_posterior", "calibration_status", "sensitivity_interval", "identification_status", "unresolved_alternatives"]) {
  ok(Object.hasOwn(s, f), "diagnostic field " + f + " present");
}
ok(s.calibration_status === "UNCALIBRATED" && s.identification_status === "NOT_IDENTIFIED", "calibration and identification stay separate and honest");
ok(Array.isArray(s.model_posterior) && s.model_posterior.length === 4, "model_posterior kept separate");
ok(!Object.hasOwn(s, "truth_score") && !Object.hasOwn(s.result, "truth_score"), "no collapsed truth score");
honest(s, "score_scenarios");

// Receipt chain.
const s2 = await run("score_scenarios", { case: HVAC, prev_receipt: s.receipt });
ok(s2.receipt.seq === 1 && s2.receipt.prev_hash === s.receipt.hash, "second receipt links to the first");
const chainOk = await run("verify_export", { receipts: [s.receipt, s2.receipt] });
ok(chainOk.ok === true && chainOk.chain_check.ok === true, "receipt chain verifies");
const tampered = { ...s2.receipt, status: "PRIOR_ONLY" };
const chainBad = await run("verify_export", { receipts: [s.receipt, tampered] });
ok(chainBad.ok === false && chainBad.code === "AZC-TAMPER-DETECTED", "tampered receipt detected");
honest(chainBad, "tamper result");
const badPrev = await run("score_scenarios", { case: HVAC, prev_receipt: tampered });
ok(badPrev.ok === false && badPrev.code === "AZC-PREV-RECEIPT-TAMPERED", "tampered prev_receipt refused");

for (const op of ["trace_gaps", "report_preview"]) {
  const r = await run(op, { case: HVAC });
  ok(r.ok === true && HEX64.test(r.receipt.hash), op + " returns a receipt");
  honest(r, op);
}
const cmp = await run("compare_models", { models: [HVAC, { ...HVAC, sensitivity_grid: [0] }] });
ok(cmp.ok === true && cmp.models.length === 2, "compare_models compares two models");
honest(cmp, "compare_models");

// 4DMap pattern-chain export: fail-closed gate.
const blockedCases = [
  ["missing visibility", HVAC],
  ["personal true", { ...HVAC, visibility: { personal: true, public_info: true } }],
  ["public_info false", { ...HVAC, visibility: { personal: false, public_info: false } }],
  ["string booleans", { ...HVAC, visibility: { personal: "false", public_info: true } }],
  ["public_info missing", { ...HVAC, visibility: { personal: false } }],
  ["personal-data flag", { ...PUBLIC, visibility: { personal: false, public_info: true, personal_data_flags: ["name"] } }],
  ["top-level legacy flags only", { ...HVAC }],
];
for (const [label, c] of blockedCases) {
  const r = await run("verify_export", { case: c, recorded_at: "2026-12-24T15:00:00Z" });
  ok(r.exported === false && r.reason === "PERSONAL_OR_NON_PUBLIC_BLOCKED" && r.entry === undefined, "blocked: " + label);
  honest(r, "blocked " + label);
}
const legacy = await run("verify_export", { case: HVAC, personal: false, public_info: true });
ok(legacy.ok === false && legacy.code === "AZC-UNKNOWN-FIELD" && legacy.exported !== true && legacy.entry === undefined, "wrapper-level personal/public_info are not wrapper fields and fail closed (unknown field)");

// Export envelope matches 4dmap#18.
const e1 = await run("verify_export", { case: PUBLIC, recorded_at: "2026-12-24T15:00:00Z" });
ok(e1.ok === true && e1.exported === true, "public non-personal case exports");
honest(e1, "export");
const REQUIRED = ["schema", "chain", "link_kind", "baseline_promotion", "personal", "public_info", "case_id", "receipt_hash", "prev", "seq", "recorded_at", "temporal_window", "spatial_region", "top_scenarios", "rank_unstable", "evidence_gaps"];
const keys = Object.keys(e1.entry).sort();
assert.deepEqual(keys, [...REQUIRED, "h"].sort(), "entry has exactly the 4dmap#18 field set");
checks += 1;
const en = e1.entry;
ok(en.schema === PATTERN_SCHEMA && en.schema === "4dm.pattern_chain.azconsequence.v1", "schema literal");
ok(en.chain === "azconsequence" && en.link_kind === "scenario_link_only" && en.baseline_promotion === false, "chain policy literals");
ok(en.personal === false && en.public_info === true, "privacy literals");
ok(en.receipt_hash === e1.receipt.hash && HEX64.test(en.receipt_hash), "receipt_hash is the verify_export receipt hash");
ok(en.prev === GENESIS && en.seq === "0", "genesis prev and string seq");
ok(en.recorded_at === "2026-12-24T15:00:00Z", "recorded_at RFC3339 UTC Z");
assert.deepEqual(Object.keys(en.temporal_window).sort(), ["basis", "end", "start"]);
ok(en.temporal_window.start === "2026-01-01T00:00:00Z" && en.temporal_window.end === "2027-01-01T00:00:00Z", "partial dates widened to half-open window");
ok(en.spatial_region && en.spatial_region.lat === 39.5 && en.spatial_region.uncertainty_km === 5, "placed public region keeps uncertainty");
ok(en.top_scenarios.every((t) => typeof t.id === "string" && typeof t.label === "string" && typeof t.posterior === "number"), "top_scenarios shape");
ok(typeof en.rank_unstable === "boolean" && en.evidence_gaps.every((g) => typeof g === "string"), "rank_unstable boolean, evidence_gaps strings");
ok(en.h === (await computeEntryHash(en)), "h recomputes under 4DM-PATTERN-AZCONSEQUENCE-V1");
// Pinned vector: cross-checked against the AzielEliab/4dmap#18 validate_envelope / verify_pattern_chain.
ok(en.h === "c1c62c5c4fa03900f079e0e62a62918628395d823d4c80e5fc784e630a4f9520", "genesis entry h matches the 4dmap#18 vector");

const e2 = await run("verify_export", { case: PUBLIC, recorded_at: "2026-12-24T10:01:00-05:00", pattern_prev: en.h, pattern_seq: "1" });
ok(e2.exported === true && e2.entry.prev === en.h && e2.entry.seq === "1", "second entry links to the first h");
ok(e2.entry.recorded_at === "2026-12-24T15:01:00Z", "offset recorded_at normalized to UTC Z");
ok(e2.entry.h === "72f8a307bca35938bc0034954f245c9619833252a8ea09407e8a23599d562d71", "second entry h matches the 4dmap#18 vector");
const pc = await run("verify_export", { pattern_chain: [en, e2.entry] });
ok(pc.ok === true && pc.pattern_chain_check.head === e2.entry.h, "pattern chain verifies");
const tam = { ...e2.entry, rank_unstable: !e2.entry.rank_unstable };
const pcBad = await run("verify_export", { pattern_chain: [en, tam] });
ok(pcBad.ok === false && pcBad.code === "AZC-TAMPER-DETECTED", "tampered pattern entry detected");
const pcUnlinked = await run("verify_export", { pattern_chain: [en, e2.entry], receipts: [s.receipt] });
ok(pcUnlinked.ok === false, "pattern entries referencing absent receipts detected");
const badSeq = await run("verify_export", { case: PUBLIC, recorded_at: "2026-12-24T15:00:00Z", pattern_seq: "1" });
ok(badSeq.exported === false && badSeq.reason === "INVALID_PREV", "non-genesis seq with genesis prev refused");
const badTime = await run("verify_export", { case: PUBLIC, recorded_at: "2026-12-24 15:00" });
ok(badTime.exported === false && badTime.reason === "INVALID_RECORDED_AT", "zoneless recorded_at refused");
const badRefs = await run("verify_export", { case: { ...PUBLIC, source_refs: ["not-a-hash"] }, recorded_at: "2026-12-24T15:00:00Z" });
ok(badRefs.exported === false && badRefs.reason === "INVALID_SOURCE_REFS", "bad source_refs refused");
const refs = await run("verify_export", { case: { ...PUBLIC, source_refs: ["a".repeat(64)] }, recorded_at: "2026-12-24T15:00:00Z" });
ok(refs.exported === true && refs.entry.source_refs[0] === "a".repeat(64), "source_refs carried");

const zero = await run("verify_export", { case: { ...PUBLIC, spatial_region: { public: true, lat: 0, lon: 0, uncertainty_km: 1 } }, recorded_at: "2026-12-24T15:00:00Z" });
ok(zero.entry.spatial_region === null, "fabricated 0,0 coordinates never emitted");
const nested = await run("verify_export", { case: { ...PUBLIC, spatial_region: { public: true, label: "x", geometry: { coordinates: [0, 0] } } }, recorded_at: "2026-12-24T15:00:00Z" });
ok(nested.entry.spatial_region === null, "nested fabricated 0,0 never emitted");
const noUnc = await run("verify_export", { case: { ...PUBLIC, spatial_region: { public: true, label: "Region", lat: 10, lon: 20 } }, recorded_at: "2026-12-24T15:00:00Z" });
ok(noUnc.entry.spatial_region && noUnc.entry.spatial_region.lat === undefined, "placed coordinates without uncertainty omitted");
const unplaced = await run("verify_export", { case: { ...PUBLIC, spatial_region: undefined, temporal_window: undefined }, recorded_at: "2026-12-24T15:00:00Z" });
ok(unplaced.entry.spatial_region === null, "unplaced region stays null");
assert.deepEqual(unplaced.entry.temporal_window, { start: null, end: null, basis: null });
checks += 1;
const viaJson = await run("verify_export", { case_json: JSON.stringify(PUBLIC), recorded_at: "2026-12-24T15:00:00Z" });
ok(viaJson.exported === true && viaJson.entry.h === en.h, "case_json bridge extensions export identically");
const viaWrapper = await run("verify_export", { case: HVAC, visibility: { personal: false, public_info: true }, temporal_window: PUBLIC.temporal_window, spatial_region: PUBLIC.spatial_region, recorded_at: "2026-12-24T15:00:00Z" });
ok(viaWrapper.exported === true && viaWrapper.entry.h === en.h, "wrapper bridge fields export identically");

// MCP surface unchanged: exactly 37 tools.
const { PUBLIC_MCP_TOOLS } = await import("../src/fraggate/codes.js");
ok(PUBLIC_MCP_TOOLS.length === 37, "MCP surface stays at 37 tools");
ok(!PUBLIC_MCP_TOOLS.some((t) => String(t.name || t).includes("azconsequence")), "no new azconsequence MCP tool");

// verify-audit-gate stays last in test:suite; this check runs before it.
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const suite = pkg.scripts["test:suite"].split(" && ").map((x) => x.trim());
ok(suite[suite.length - 1] === "node scripts/verify-audit-gate.mjs", "verify-audit-gate.mjs stays last");
const mine = suite.indexOf("node scripts/verify-azconsequence.mjs");
ok(mine >= 0 && mine < suite.length - 1, "verify-azconsequence.mjs runs before verify-audit-gate.mjs");


// Round-1 hardening parity with AzielEliab/AZConsequence 8c35560a (AuditBot P2-1 + P3 items).
{
  const { splitCase, temporalWindow, verifyPatternChain } = await import("../src/engines/azconsequence/pattern-chain.js");
  const { verifyReceipt } = await import("../src/engines/azconsequence/lattice.js");
  const withProto = (obj, extra) => JSON.parse(JSON.stringify(obj).replace(/^\{/, '{"__proto__":' + JSON.stringify(extra) + ","));
  for (const op of ["validate_case", "score_scenarios", "trace_gaps", "report_preview"]) {
    const a = await run(op, withProto({ case: HVAC }, { evidence_groups: HVAC.evidence_groups }));
    ok(a.ok === false && a.code === "AZC-PROTOTYPE-POLLUTION", op + " rejects top-level __proto__ on the case");
    honest(a, op + " __proto__ refusal");
    const b = await run(op, withProto(HVAC, { x: 1 }));
    ok(b.ok === false && b.code === "AZC-PROTOTYPE-POLLUTION", op + " rejects top-level __proto__ on a bare case");
    const c = await run(op, { case_json: JSON.stringify(withProto(HVAC, { x: 1 })) });
    ok(c.ok === false && c.code === "AZC-PROTOTYPE-POLLUTION", op + " rejects top-level __proto__ in case_json");
  }
  const ex = await run("verify_export", { case: withProto(PUBLIC, { x: 1 }), recorded_at: "2026-12-24T15:00:00Z" });
  ok(ex.ok === false && ex.exported !== true && ex.entry === undefined, "verify_export rejects top-level __proto__ and exports nothing");
  for (const key of ["constructor", "prototype"]) {
    const nested = JSON.parse(JSON.stringify(HVAC).replace('"likelihoods":{', '"likelihoods":{' + JSON.stringify(key) + ":1,"));
    const n = await run("validate_case", { case: nested });
    ok(n.ok === false && n.code === "AZC-PROTOTYPE-POLLUTION", "nested reserved key " + key + " rejected at depth");
  }
  const vb = JSON.parse(JSON.stringify(PUBLIC).replace('"visibility":{', '"visibility":{"__proto__":{"a":1},'));
  ok((await run("validate_case", vb)).ok === false, "reserved key inside bridge extension visibility rejected");
  const np = Object.assign(Object.create({ inherited: 1 }), HVAC);
  ok((await run("validate_case", { case: np })).ok === false, "non-plain prototype on the case rejected");
  ok((await run("validate_case", { case: Object.create(HVAC) })).ok === false, "case with inherited fields rejected");
  const nul = Object.assign(Object.create(null), HVAC);
  ok((await run("validate_case", { case: nul })).ok === true, "null-prototype case accepted");
  const sp = splitCase(withProto({ ...PUBLIC }, { hidden: 1 }));
  ok(Object.hasOwn(sp.scenario, "__proto__") && Object.getPrototypeOf(sp.scenario) === Object.prototype, "splitCase keeps own __proto__ visible on the scenario body");
  ok(Object.getPrototypeOf(splitCase(np).scenario) !== Object.prototype, "splitCase carries a non-plain prototype onto the scenario body");
  ok(Object.prototype.hidden === undefined && Object.prototype.x === undefined && ({}).a === undefined, "Object.prototype stays clean");

  // Receipts: exact key set.
  const rc = (await run("score_scenarios", { case: HVAC })).receipt;
  ok((await verifyReceipt(rc)).ok === true, "sealed receipt verifies");
  ok((await verifyReceipt({ ...rc, live: true, signed: true })).ok === false, "receipt with added live/signed keys rejected");
  const ne = { ...rc };
  Object.defineProperty(ne, "live", { value: true, enumerable: false });
  ok((await verifyReceipt(ne)).ok === false, "receipt with non-enumerable extra key rejected");
  const sy = { ...rc };
  sy[Symbol("x")] = 1;
  ok((await verifyReceipt(sy)).ok === false, "receipt with symbol key rejected");
  const miss = { ...rc };
  delete miss.author;
  ok((await verifyReceipt(miss)).ok === false, "receipt missing a key rejected");
  const inh = Object.assign(Object.create({ extra: 1 }), rc);
  ok((await verifyReceipt(inh)).ok === false, "receipt with inherited extra key rejected");
  const chainExtra = await run("verify_export", { receipts: [{ ...rc, live: true }] });
  ok(chainExtra.ok === false && chainExtra.code === "AZC-TAMPER-DETECTED", "chain with re-keyed receipt detected");

  // Pattern chain: h required, 64 lowercase hex.
  const noH = { ...en };
  delete noH.h;
  ok((await verifyPatternChain([noH])).ok === false, "pattern entry with h omitted rejected");
  ok((await verifyPatternChain([{ ...en, h: en.h.toUpperCase() }])).ok === false, "pattern entry with uppercase h rejected");
  ok((await verifyPatternChain([{ ...en, h: en.h.slice(0, 63) }])).ok === false, "pattern entry with short h rejected");
  ok((await verifyPatternChain([en])).ok === true, "pattern entry with 64-hex h verifies");
  const noHOp = await run("verify_export", { pattern_chain: [noH] });
  ok(noHOp.ok === false && noHOp.code === "AZC-TAMPER-DETECTED", "verify_export rejects pattern entry with h omitted");

  // Years 0000-0099 are not mapped into the 1900s.
  assert.deepEqual(temporalWindow({ start: "0000", end: "0001" }), {
    start: "0000-01-01T00:00:00Z",
    end: "0002-01-01T00:00:00Z",
    basis: "declared start=0000 end=0001; partial dates widened to half-open [start, end)",
  });
  checks += 1;
  ok(temporalWindow({ start: "0000-02-29" }).start === "0000-02-29T00:00:00Z", "year 0000 leap day accepted");
  ok(temporalWindow({ start: "0001-02-29" }).start === null, "year 0001 non-leap day rejected");

  // 4DMap golden vector (AzielEliab/4dmap tests/test_azconsequence.py GOLDEN_HASH).
  const GOLDEN_GENESIS = {
    schema: "4dm.pattern_chain.azconsequence.v1",
    chain: "azconsequence",
    link_kind: "scenario_link_only",
    baseline_promotion: false,
    personal: false,
    public_info: true,
    case_id: "synthetic-hvac-training",
    receipt_hash: "11".repeat(32),
    prev: GENESIS,
    seq: "0",
    recorded_at: "2026-12-23T00:00:00Z",
    temporal_window: { start: null, end: null, basis: null },
    spatial_region: null,
    top_scenarios: [
      { id: "thermal", label: "thermal", posterior: 0.5629398, feasible: true },
      { id: "electrical", label: "electrical", posterior: 0.0750586, feasible: true },
      { id: "combined", label: "combined", posterior: 0.3502737, feasible: true },
      { id: "other", label: "other", posterior: 0.0117279, feasible: true },
    ],
    rank_unstable: true,
    evidence_gaps: ["Family C unavailable"],
    source_refs: [],
  };
  const gh = await computeEntryHash(GOLDEN_GENESIS);
  ok(gh === "10c98532100e0593c283953a8f8b957fcc018b40216f811fe4da9c774df92818", "4DMap golden vector hash 10c98532 matches");
  const gv = await run("verify_export", { pattern_chain: [{ ...GOLDEN_GENESIS, h: gh }] });
  ok(gv.ok === true && gv.pattern_chain_check.head === gh, "4DMap golden vector entry verifies in runtime");
}


// aziel-runtime#429 Round 1 fixes: AuditBot P2-1, P2-2, P3-1, P3-2, P3-3.
{
  const { verifyPatternChain, verifyPatternLink } = await import("../src/engines/azconsequence/pattern-chain.js");
  const { fraggateCall } = await import("../src/fraggate/door.js");
  const { buildRegistry } = await import("../src/fraggate/registry.js");
  const { PRODUCTS } = await import("../src/index.js");
  const { memorySessionNamespace } = await import("../src/session-do.js");
  const handler = (await import("../src/index.js")).default.fetch;
  const env = { SESSION: memorySessionNamespace({}) };
  const REG = buildRegistry(PRODUCTS);
  const inject = (obj, key, raw) => JSON.parse(JSON.stringify(obj).replace(/^\{/, "{" + JSON.stringify(key) + ":" + raw + ","));
  const doorCode = (out) => [out && out.code, out && out.result && out.result.code, out && out.result && out.result.error].filter(Boolean).join("|");
  const doorRefused = (out) => out && out.ok === false && /AZC-PROTOTYPE-POLLUTION/.test(doorCode(out)) && !(out.result && (out.result.valid === true || out.result.exported === true));

  // P2-1 (a): wrapper-level "__proto__" on validate_case.
  const wrapProto = inject({ case: HVAC }, "__proto__", '{"x":1}');
  ok(Object.hasOwn(wrapProto, "__proto__"), "repro (a) carries an own __proto__ key");
  const directA = await run("validate_case", wrapProto);
  ok(directA.ok === false && directA.code === "AZC-PROTOTYPE-POLLUTION", "direct validate_case rejects wrapper __proto__");
  const fgA = await fraggateCall({ slug: "azconsequence", op: "validate_case", payload: wrapProto }, REG, REG.bySlug, env);
  ok(doorRefused(fgA), "fraggateCall validate_case rejects wrapper __proto__ (got " + doorCode(fgA) + ")");
  const fgA2 = await fraggateCall(inject({ slug: "azconsequence", op: "validate_case", case: HVAC }, "__proto__", '{"x":1}'), REG, REG.bySlug, env);
  ok(doorRefused(fgA2), "fraggateCall validate_case rejects top-level args __proto__ (got " + doorCode(fgA2) + ")");
  const rawPost = async (text) => {
    const res = await handler(new Request("https://aziel-runtime.example/v1/fraggate/call", { method: "POST", headers: { "content-type": "application/json" }, body: text }), env);
    return { status: res.status, body: await res.json() };
  };
  const httpA = await rawPost('{"slug":"azconsequence","op":"validate_case","confirm":true,"payload":' + JSON.stringify(wrapProto).replace(/^\{/, '{"__proto__":{"x":1},') + "}");
  ok(doorRefused(httpA.body), "POST /v1/fraggate/call validate_case rejects wrapper __proto__ (got " + doorCode(httpA.body) + ")");
  const httpA2 = await rawPost('{"slug":"azconsequence","op":"validate_case","confirm":true,"__proto__":{"x":1},"payload":{"case":' + JSON.stringify(HVAC) + "}}");
  ok(doorRefused(httpA2.body), "POST /v1/fraggate/call validate_case rejects top-level __proto__ (got " + doorCode(httpA2.body) + ")");

  // P2-1 (b): "__proto__" inside visibility on verify_export.
  const visProto = JSON.parse(JSON.stringify({ case: PUBLIC, recorded_at: "2026-12-24T15:00:00Z" }).replace('"visibility":{', '"visibility":{"__proto__":{"a":1},'));
  ok(Object.hasOwn(visProto.case.visibility, "__proto__"), "repro (b) carries an own __proto__ key inside visibility");
  const fgB = await fraggateCall({ slug: "azconsequence", op: "verify_export", payload: visProto }, REG, REG.bySlug, env);
  ok(doorRefused(fgB), "fraggateCall verify_export rejects __proto__ inside visibility (got " + doorCode(fgB) + ")");
  const httpB = await rawPost('{"slug":"azconsequence","op":"verify_export","confirm":true,"payload":' + JSON.stringify(visProto) + "}");
  ok(doorRefused(httpB.body), "POST /v1/fraggate/call verify_export rejects __proto__ inside visibility (got " + doorCode(httpB.body) + ")");
  const httpB2 = await rawPost('{"slug":"azconsequence","op":"verify_export","confirm":true,"payload":' + JSON.stringify({ case: HVAC, visibility: {} }).replace('"visibility":{}', '"visibility":{"__proto__":{"personal":false,"public_info":true}}') + "}");
  ok(doorRefused(httpB2.body), "POST /v1/fraggate/call verify_export rejects wrapper visibility __proto__ (got " + doorCode(httpB2.body) + ")");

  // P2-1 (c): in-process non-plain prototype case object.
  const npCase = Object.assign(Object.create({ inherited: 1 }), HVAC);
  const fgC = await fraggateCall({ slug: "azconsequence", op: "validate_case", payload: { case: npCase } }, REG, REG.bySlug, env);
  ok(doorRefused(fgC), "fraggateCall validate_case rejects non-plain prototype case (got " + doorCode(fgC) + ")");
  const fgC2 = await fraggateCall({ slug: "azconsequence", op: "validate_case", payload: Object.assign(Object.create({ inherited: 1 }), { case: HVAC }) }, REG, REG.bySlug, env);
  ok(doorRefused(fgC2), "fraggateCall validate_case rejects non-plain prototype payload (got " + doorCode(fgC2) + ")");
  for (const key of ["constructor", "prototype"]) {
    const fgK = await fraggateCall({ slug: "azconsequence", op: "validate_case", payload: inject({ case: HVAC }, key, "1") }, REG, REG.bySlug, env);
    ok(doorRefused(fgK), "fraggateCall validate_case rejects reserved key " + key);
  }
  const fgNull = await fraggateCall({ slug: "azconsequence", op: "validate_case", payload: { case: Object.assign(Object.create(null), HVAC) } }, REG, REG.bySlug, env);
  ok(fgNull.ok === true && fgNull.result && fgNull.result.valid === true, "fraggateCall still accepts a null-prototype case");
  const fgOk = await fraggateCall({ slug: "azconsequence", op: "validate_case", payload: { case: HVAC } }, REG, REG.bySlug, env);
  ok(fgOk.ok === true && fgOk.result && fgOk.result.valid === true, "fraggateCall validate_case still validates the HVAC case");
  const httpOk = await rawPost(JSON.stringify({ slug: "azconsequence", op: "verify_export", confirm: true, payload: { case: PUBLIC, recorded_at: "2026-12-24T15:00:00Z" } }));
  ok(httpOk.body.ok === true && httpOk.body.result && httpOk.body.result.exported === true, "POST /v1/fraggate/call verify_export still exports the public case");
  ok(Object.prototype.x === undefined && ({}).a === undefined && Object.prototype.inherited === undefined, "Object.prototype stays clean after door repros");

  // P2-2: unhashed promotion-claiming keys must carry 4dmap's exact values.
  const honestPlane = { ...en, plane: "C", baseline: false, promoted_to_plane_a: false };
  ok((await verifyPatternChain([honestPlane])).ok === true, "plane C / baseline false / promoted_to_plane_a false accepted");
  for (const [k, v] of [["plane", "A"], ["plane", "c"], ["plane", null], ["baseline", true], ["baseline", "false"], ["promoted_to_plane_a", true], ["promoted_to_plane_a", "yes"]]) {
    const bad = { ...en, [k]: v };
    const d = await verifyPatternChain([bad]);
    ok(d.ok === false && d.valid === false, "pattern entry with " + k + "=" + JSON.stringify(v) + " rejected");
    const viaOp = await run("verify_export", { pattern_chain: [bad] });
    ok(viaOp.ok === false && viaOp.code === "AZC-TAMPER-DETECTED", "verify_export rejects pattern entry with " + k + "=" + JSON.stringify(v));
    ok((await verifyPatternLink(bad)).ok === false, "verifyPatternLink rejects " + k + "=" + JSON.stringify(v));
  }

  // P3-1: seq must equal String(i), starting at "0".
  const seq5 = { ...en, seq: "5" };
  seq5.h = await computeEntryHash(seq5);
  ok((await verifyPatternChain([seq5])).ok === false, "genesis entry with seq \"5\" rejected");
  ok((await run("verify_export", { pattern_chain: [seq5] })).ok === false, "verify_export rejects genesis entry with seq \"5\"");
  const second5 = { ...e2.entry, seq: "2" };
  second5.h = await computeEntryHash(second5);
  ok((await verifyPatternChain([en, second5])).ok === false, "second entry with seq \"2\" rejected");
  ok((await verifyPatternChain([en, e2.entry])).ok === true, "seq \"0\", \"1\" chain still verifies");

  // P3-2: empty pattern chain rejected.
  const emptyDirect = await verifyPatternChain([]);
  ok(emptyDirect.ok === false && emptyDirect.valid === false, "empty pattern_chain [] rejected directly");
  const emptyOp = await run("verify_export", { pattern_chain: [] });
  ok(emptyOp.ok === false && emptyOp.code === "AZC-TAMPER-DETECTED", "verify_export rejects empty pattern_chain []");

  // P3-3: unread wrapper personal / public_info removed from the allowlist.
  for (const extra of [{ personal: true }, { public_info: true }, { personal: false, public_info: true }]) {
    const r = await run("verify_export", { case: PUBLIC, recorded_at: "2026-12-24T15:00:00Z", ...extra });
    ok(r.ok === false && r.code === "AZC-UNKNOWN-FIELD" && r.exported !== true, "wrapper " + JSON.stringify(extra) + " fails closed as unknown field");
    const v = await run("validate_case", { case: HVAC, ...extra });
    ok(v.ok === false && v.code === "AZC-UNKNOWN-FIELD", "validate_case wrapper " + JSON.stringify(extra) + " fails closed as unknown field");
  }
}

console.log("verify-azconsequence: " + checks + " checks passed");
