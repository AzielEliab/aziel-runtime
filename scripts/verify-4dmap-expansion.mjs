/**
 * 4DM-EXPANSION-1.0 HA-14..HA-23 JS parity with standalone 4dmap expansion.py.
 * Catalog is additive ABSENT. MOCK only. Golden receipt / cross-lattice hashes unchanged.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { FOURDMAP_OPS, runFourdmap, resetFourdmapLattice } from "../src/engines/4dmap/ops.js";
import { LIVE_OPS, STUB_OPS, buildRegistry, classifyCall } from "../src/fraggate/registry.js";
import { PRODUCTS } from "../src/index.js";
import { ENGINE_ARTIFACTS } from "../src/engines/digest.js";
import { GOLDEN_RECEIPT_H, goldenReceipt } from "../src/engines/4dmap/receipt-v1.js";
import { STANDALONE_GOLDEN_H, goldenCrossLattice, standaloneGoldenCrossLattice } from "../src/engines/4dmap/cross-lattice.js";
import { LAYER_REGISTRY, META_PATTERNS } from "../src/engines/4dmap/history-mesh.js";
import { catalog, HA_EXPANSION_IDS, runExpansion } from "../src/engines/4dmap/expansion.js";
import { computeEntryHash } from "../src/engines/azconsequence/pattern-chain.js";
import { fraggateOpAccess } from "../src/mcp-safeguard.js";
import { resetFourdmapStore } from "../src/engines/4dmap/engine.js";
import { resetCrossLatticeStore } from "../src/engines/4dmap/cross-lattice.js";
import { fraggateCall } from "../src/fraggate/door.js";
import { memorySessionNamespace } from "../src/session-do.js";
import { MCP_CONFIRM_REQUIRED } from "../src/mcp-safeguard.js";

resetFourdmapStore();
resetFourdmapLattice();
resetCrossLatticeStore();

const BASKET = {
  currency: "X",
  base_period: "A",
  target_period: "B",
  items: [{ id: "A", quantity: "2", base_price: "3", target_price: "6" }],
  base_wage: "12",
  target_wage: "24",
};

const FIXTURES = {
  "HA-14": BASKET,
  "HA-15": { nodes: [{ id: "A", year: 4 }, { id: "B", year: 7 }], links: [{ from: "A", to: "B" }] },
  "HA-16": { attestations: [{ id: "A", language: "L", region: "R1", period: "P" }, { id: "B", language: "L", region: "R2", period: "P" }] },
  "HA-17": { unit: "kg", period: "P", opening: 10, production: 20, imports: 5, consumption: 15, exports: 4, loss: 1, closing: 15 },
  "HA-18": { observations: [{ year: 1, count: 5, covered: true }, { year: 2, count: null, covered: false }, { year: 3, count: 0, covered: true }] },
  "HA-19": { segments: [{ id: "A", years: 10, rate_lo_m_per_year: "-0.1", rate_hi_m_per_year: "0.2" }] },
  "HA-20": { unit: "count", baseline: 10, alternative: 15, assumption_id: "fixture-A" },
  "HA-21": { candidates: [{ id: "A", current_width: 10, conditional_width: 6, cost: 2 }, { id: "B", current_width: 10, conditional_width: 1, cost: 9 }] },
  "HA-22": { unit: "count", period: "P", measure: "fixture", denominator_definition: "population", cells: [{ id: "A", numerator: 1, denominator: 2 }, { id: "B", numerator: 3, denominator: 8 }] },
  "HA-23": { chain: [] },
};

/** Pinned against fourdmap/audit/expansion.py (prec 40, JCS SHA-256 finding ids). */
const GOLDEN = {
  catalog_id: "a7187c55d006f00e77ae8a9e64e7edbf533c86215a7c3c471791375873b8cf65",
  "HA-14": { id: "1d6c78f14386195d3859fa42efd49d9f3d465e47ea3b69efffcf65905fbcc609", input_hash: "5b87aaaf52c31dd942b7a7a6002ec410009a45928c1eb3245efb2b07320eafcd" },
  "HA-15": { id: "218b4e666942a0e152dcbcc2bfcfddb3f7e11c5dd06eccd25d6630e9adedaf3d", input_hash: "54a31883da34eab161fcef55ebf7d0a4b3d3c3752355ead61f708cf0f0e69338" },
  "HA-16": { id: "fb425c2263ce1f89ac1b2937afbab27d5952c06ed6cd702b8a9d5549947d456d", input_hash: "4cac58a3ee8b81e8102b8887185db70e3faf336be4fb62698e415ca4ee651866" },
  "HA-17": { id: "d84620b75e3170e6c78c5405420aae492c9880e94e092d5cd7b749efdfa0f273", input_hash: "ad029ee366f50cb60bd6c667be6c980faf850986df1c672cdbed323411211fc2" },
  "HA-18": { id: "66abb0f52299a421743b3d4acdc7ab38aa5d6f7b48e89ca7cff5c41ae152ca88", input_hash: "96574a612cc3d3a3647c47252834c72cc444a85b57b1fc60a7c0ee131fc19d4b" },
  "HA-19": { id: "d0f3f56d4979f2bfe26a14926bf8c0e8f7f9fc2971635fd0cb53e74f58211dee", input_hash: "e37aa1897e9e75d89b9b539b7acd32e9be7fca2510780d0aa4d1bf63327cc9c0" },
  "HA-20": { id: "2e3a0c250a00b4b06b347c9ad59a0bc5cb34f38a46a023c85e26b7a8ae17f04a", input_hash: "7979976caba0ea3d70e888a3d60f3093bce806e6a6545818d79f70acc2b4f169" },
  "HA-21": { id: "fab9846354ef1feeb056154661c5b97a0dfd8b8fbbeac8654cccc5eb7db776e3", input_hash: "2411184746b991bbc6397843a17b5e471cf23affef135f812f7a0b66d156492a" },
  "HA-22": { id: "ffa1d2d389cf720f8deac494e6625f358e04bcc5620c9f3ecbdeca3adfd04cac", input_hash: "e71e2b7432281507084143d809ac5559fb39f7f9ff1e192df7e71db268d85023" },
  "HA-23": { id: "83c0f6ddce3df2d1ca69724be6b36e227c6e5186ef243f6bef4acf7002254663", input_hash: "8a1d08243dd87161d63cc2e8bb92512e40808d7bec3a72aa153afc537cc78444" },
  ha23_golden_input_hash: "c4ceadf351e35282b6fe717668bf08357c5fde7cef3c742acaceb27c3131a531",
  ha23_golden_finding_id: "40532ea61bca75ebf16e3d46d3099d261d168281e90c7cc6383316336bdc6b42",
  div_id: "cc5b59e984472a6ac9e5df6b2a2c5c5948f1011e55f3a4a333c49b713bbc1361",
};

async function run(engine, fixture) {
  return runFourdmap("audit_engine", { engine, surface: "MOCK", fixture });
}

async function refused(payload) {
  const out = await runFourdmap("audit_engine", payload);
  assert.equal(out.ok, false, JSON.stringify(out));
  assert.equal(out.refused, true);
  assert.equal(out.code, "EXPANSION_REFUSE");
  return out;
}

assert.equal(LAYER_REGISTRY.length, 128);
assert.equal(META_PATTERNS.length, 16);
const rows = catalog();
assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
assert.equal(rows.length, 80);
assert.ok(rows.every((r) => LAYER_REGISTRY.some((layer) => layer.id === r.parent) && r.live === false && r.status === "ABSENT" && r.coverage === null));
assert.equal(HA_EXPANSION_IDS.length, 10);

const cat = await runFourdmap("audit_engine", { engine: "HA-14", action: "catalog" });
assert.equal(cat.ok, true);
assert.equal(cat.finding.status, "HELD_REAL_DATA");
assert.equal(cat.finding.metrics.length, rows.length);
assert.equal(cat.finding.id, GOLDEN.catalog_id);
const catMock = await runFourdmap("audit_engine", { engine: "HA-14", action: "catalog", surface: "MOCK" });
assert.equal(catMock.ok, true);
assert.equal(catMock.finding.id, GOLDEN.catalog_id);
await refused({ engine: "HA-14", action: "catalog", surface: "REAL" });
await refused({ engine: "HA-14", action: "catalog", surface: "" });
assert.equal(cat.finding.live, false);
assert.equal(cat.finding.auto_promotion, false);
assert.equal(cat.door, "fraggate");

const golden = await goldenReceipt();
assert.equal(golden.h, GOLDEN_RECEIPT_H);
assert.equal(GOLDEN_RECEIPT_H, "8046c30595941e10c93f398273e6b82876a5106629e30215caaa3c3117d7befb");
const crossGolden = await goldenCrossLattice();
assert.equal(crossGolden.h, "305c11e1a998dc080c1b36c8c94deee3110396eff8f62698c4b7110df819bde4");
const standalone = await standaloneGoldenCrossLattice();
assert.equal(standalone.h, STANDALONE_GOLDEN_H);
assert.equal(STANDALONE_GOLDEN_H, "eef40e17e4effd2dcc10e73f0b5c0d48367ce71d5df841079cec1414aa27d3bc");

for (const engine of HA_EXPANSION_IDS) {
  const out = await run(engine, FIXTURES[engine]);
  assert.equal(out.ok, true, engine);
  assert.equal(out.truth, false);
  assert.equal(out.finding.live, false);
  assert.equal(out.finding.auto_promotion, false);
  assert.equal(out.finding.status, "SYNTHETIC_ONLY");
  assert.equal(out.finding.surface, "MOCK");
  assert.equal(out.finding.id, GOLDEN[engine].id, engine + " finding id");
  assert.equal(out.finding.input_hash, GOLDEN[engine].input_hash, engine + " input hash");
  const again = await run(engine, FIXTURES[engine]);
  assert.equal(again.finding.id, out.finding.id);
}

const value = await run("HA-14", BASKET);
assert.equal(value.finding.result.fixed_basket_index, "200");
assert.equal(value.finding.result.purchasing_power_ratio, "0.5");
assert.equal(value.finding.result.base_baskets, "2");
assert.equal(value.finding.result.target_baskets, "2");
assert.equal(value.finding.plane, "B");

const div = await run("HA-14", { currency: "X", base_period: "A", target_period: "B", items: [{ id: "item", quantity: "1", base_price: "3", target_price: "1" }] });
assert.equal(div.finding.result.fixed_basket_index, "33.33333333333333333333333333333333333333");
assert.equal(div.finding.id, GOLDEN.div_id);

await refused({ engine: "HA-14", surface: "MOCK", fixture: { ...BASKET, items: [{ id: "A", quantity: "1", base_price: "0", target_price: "1" }] } });
const missingWage = { ...BASKET };
delete missingWage.base_wage;
await refused({ engine: "HA-14", surface: "MOCK", fixture: missingWage });

const knowledge = await run("HA-15", FIXTURES["HA-15"]);
assert.equal(knowledge.finding.result.first_attested_fixture_year, "4");
assert.equal(knowledge.finding.result.links[0].lag_years, "3");
assert.equal(knowledge.finding.result.origin_proven, false);
for (const links of [[{ from: "B", to: "A" }], [{ from: "A", to: "C" }], [{ from: "A", to: "A" }]]) {
  await refused({ engine: "HA-15", surface: "MOCK", fixture: { nodes: [{ id: "A", year: 4 }, { id: "B", year: 7 }], links } });
}
await refused({ engine: "HA-15", surface: "MOCK", fixture: { nodes: [{ id: "A", year: 4 }, { id: "B", year: 4 }], links: [{ from: "A", to: "B" }, { from: "B", to: "A" }] } });

const language = await run("HA-16", FIXTURES["HA-16"]);
assert.deepEqual(language.finding.result.observed_regions[0].regions, ["R1", "R2"]);
assert.equal(language.finding.result.migration_inferred, false);

const resource = await run("HA-17", FIXTURES["HA-17"]);
assert.equal(resource.finding.result.balanced, true);
assert.equal(resource.finding.result.balance_residual, "0");
const mismatch = await run("HA-17", { unit: "kg", period: "P", opening: 10, production: 20, imports: 5, consumption: 15, exports: 4, loss: 1, closing: 14 });
assert.equal(mismatch.finding.result.balanced, false);
assert.equal(mismatch.finding.result.balance_residual, "-1");
assert.equal(mismatch.finding.result.cause_inferred, false);

const life = await run("HA-18", FIXTURES["HA-18"]);
assert.equal(life.finding.result.first_positive_observation, "1");
assert.equal(life.finding.result.last_positive_observation, "1");
assert.deepEqual(life.finding.result.uncovered_periods, ["2"]);
assert.equal(life.finding.result.collapse_proven, false);
await refused({ engine: "HA-18", surface: "MOCK", fixture: { observations: [{ year: 1, count: 0, covered: false }] } });

const env = await run("HA-19", FIXTURES["HA-19"]);
assert.deepEqual(env.finding.result.net_change_m, ["-1", "2"]);
assert.equal(env.finding.plane, "C");
assert.equal(env.finding.result.probability_interval, false);
await refused({ engine: "HA-19", surface: "MOCK", fixture: { segments: [{ id: "A", years: 10, rate_lo_m_per_year: "2", rate_hi_m_per_year: "1" }] } });

const cf = await run("HA-20", FIXTURES["HA-20"]);
assert.equal(cf.finding.result.scenario_delta, "5");
assert.equal(cf.finding.result.causal_effect_proven, false);

const gap = await run("HA-21", FIXTURES["HA-21"]);
assert.deepEqual(gap.finding.result.ranked.map((x) => x.id), ["A", "B"]);
assert.equal(gap.finding.result.expected_information_gain, null);
await refused({ engine: "HA-21", surface: "MOCK", fixture: { candidates: [{ id: "A", current_width: 10, conditional_width: 6, cost: 0 }] } });

const scale = await run("HA-22", FIXTURES["HA-22"]);
assert.equal(scale.finding.result.aggregate_ratio, "0.4");
assert.equal(scale.finding.result.individual_inference, false);
await refused({ engine: "HA-22", surface: "MOCK", fixture: { unit: "count", period: "P", measure: "fixture", denominator_definition: "population", cells: [{ id: "A", numerator: 1, denominator: 2 }, { id: "A", numerator: 3, denominator: 8 }] } });

const empty = await run("HA-23", { chain: [] });
assert.equal(empty.finding.result.status, "UNRESOLVED");
assert.equal(empty.finding.result.cause_proven, false);
await refused({ engine: "HA-23", surface: "MOCK", fixture: { chain: [{ h: "bad" }] } });

const GOLDEN_GENESIS = {
  schema: "4dm.pattern_chain.azconsequence.v1",
  chain: "azconsequence",
  link_kind: "scenario_link_only",
  baseline_promotion: false,
  personal: false,
  public_info: true,
  case_id: "synthetic-hvac-training",
  receipt_hash: "11".repeat(32),
  prev: "0".repeat(64),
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
assert.equal(gh, "10c98532100e0593c283953a8f8b957fcc018b40216f811fe4da9c774df92818");
const cited = await run("HA-23", { chain: [{ ...GOLDEN_GENESIS, h: gh }] });
assert.equal(cited.finding.result.verified, 1);
assert.equal(cited.finding.result.tip, gh);
assert.equal(cited.finding.result.status, "SCENARIO_CITE_ONLY");
assert.equal(cited.finding.result.cause_proven, false);
assert.equal(cited.finding.plane, "C");
assert.equal(cited.finding.input_hash, GOLDEN.ha23_golden_input_hash);
assert.equal(cited.finding.id, GOLDEN.ha23_golden_finding_id);
const summaryHash = await (await import("../src/engines/4dmap/jcs.js")).payloadHash({
  engine: "HA-23",
  chain_hashes: [gh],
  count: 1,
  tip: gh,
});
assert.equal(summaryHash, GOLDEN.ha23_golden_input_hash);

for (const surface of ["REAL", "", null]) {
  await refused({ engine: "HA-14", surface, fixture: BASKET });
}
await refused({ engine: "HA-20", surface: "MOCK", fixture: { unit: "count", baseline: true, alternative: 2, assumption_id: "A" } });
await refused({ engine: "HA-20", surface: "MOCK", fixture: { unit: "count", baseline: "NaN", alternative: 2, assumption_id: "A" } });
await refused({ engine: "HA-20", surface: "MOCK", fixture: { unit: "count", baseline: 1, alternative: 2, assumption_id: "A", address: "X" } });
const crossed = await runExpansion("HA-14", { engine: "HA-15", action: "catalog" }).then(() => null, (err) => err);
assert.equal(crossed && crossed.refused, true);
for (const proto of ["constructor", "toString", "hasOwnProperty", "__proto__"]) {
  await refused({ engine: proto, action: "catalog" });
  await refused({ engine: proto, surface: "MOCK", fixture: BASKET });
  const directProto = await runExpansion(proto, { engine: proto, action: "catalog" }).then(() => null, (err) => err);
  assert.equal(directProto && directProto.refused, true, proto + " catalog refused");
  const directCalc = await runExpansion(proto, { engine: proto, surface: "MOCK", fixture: BASKET }).then(() => null, (err) => err);
  assert.equal(directCalc && directCalc.refused, true, proto + " calculate refused");
}
const catalogOk = await runFourdmap("audit_engine", { engine: "HA-15", action: "catalog" });
assert.equal(catalogOk.ok, true);
assert.equal(catalogOk.finding.engine, "HA-15");

const a = await run("HA-20", { unit: "count", baseline: 1, alternative: 2, assumption_id: "A" });
const b = await run("HA-20", { unit: "count", baseline: 2, alternative: 3, assumption_id: "A" });
assert.notEqual(a.finding.id, b.finding.id);
assert.notEqual(a.finding.input_hash, b.finding.input_hash);

assert.ok(FOURDMAP_OPS.includes("audit_engine"));
assert.ok(LIVE_OPS["4dmap"].includes("audit_engine"));
const registry = buildRegistry(PRODUCTS);
assert.equal(classifyCall(registry.bySlug["4dmap"], "audit_engine").kind, "live");
assert.deepEqual(STUB_OPS["4dmap"], ["truth_score", "lumen_panel", "invent_mark", "backdate_class"]);
assert.ok(ENGINE_ARTIFACTS["4dmap"].includes("4dmap/expansion.js"));
assert.equal(fraggateOpAccess("audit_engine").mutating, false);

const direct = await runExpansion("HA-14", { engine: "HA-14", surface: "MOCK", fixture: BASKET });
assert.equal(direct.finding.id, GOLDEN["HA-14"].id);

// FragGate door e2e: live MCP injects persist_confirmed on every 4dmap payload.
// expansion.js exact() stays strict; the door/ops path must not leak that flag
// into audit_engine. Write ops still fail closed without confirm.
const doorRegistry = buildRegistry(PRODUCTS);
const doorEnv = { SESSION: memorySessionNamespace({}) };
async function doorAudit(payload, extra = {}) {
  return fraggateCall({ slug: "4dmap", op: "audit_engine", payload, ...extra }, doorRegistry, doorRegistry.bySlug, doorEnv);
}
function doorResult(out) {
  return out && out.result && typeof out.result === "object" ? out.result : out;
}

const doorHa23 = await doorAudit({ engine: "HA-23", surface: "MOCK", fixture: { chain: [{ ...GOLDEN_GENESIS, h: gh }] } });
assert.equal(doorHa23.ok, true, JSON.stringify(doorHa23).slice(0, 400));
assert.equal(doorHa23.code, "FG-OK");
const doorHa23Body = doorResult(doorHa23);
assert.equal(doorHa23Body.ok, true, JSON.stringify(doorHa23Body));
assert.equal(doorHa23Body.finding.input_hash, GOLDEN.ha23_golden_input_hash);
assert.equal(doorHa23Body.finding.id, GOLDEN.ha23_golden_finding_id);
assert.equal(doorHa23Body.finding.result.verified, 1);
assert.equal(doorHa23Body.finding.result.tip, gh);

const doorCat = await doorAudit({ engine: "HA-14", action: "catalog" });
assert.equal(doorResult(doorCat).ok, true, JSON.stringify(doorResult(doorCat)));
assert.equal(doorResult(doorCat).finding.id, GOLDEN.catalog_id);
const doorCatMock = await doorAudit({ engine: "HA-14", action: "catalog", surface: "MOCK" });
assert.equal(doorResult(doorCatMock).ok, true, JSON.stringify(doorResult(doorCatMock)));
assert.equal(doorResult(doorCatMock).finding.id, GOLDEN.catalog_id);
const doorCatReal = await doorAudit({ engine: "HA-14", action: "catalog", surface: "REAL" });
assert.equal(doorResult(doorCatReal).ok, false);
assert.equal(doorResult(doorCatReal).refused, true);
assert.equal(doorResult(doorCatReal).code, "EXPANSION_REFUSE");

const leaked = await runExpansion("HA-14", { engine: "HA-14", action: "catalog", persist_confirmed: false }).then(() => null, (err) => err);
assert.equal(leaked && leaked.refused, true);
assert.equal(leaked && leaked.message, "fixture fields do not match engine contract");
const stripped = await runFourdmap("audit_engine", { engine: "HA-14", action: "catalog", persist_confirmed: false });
assert.equal(stripped.ok, true);
assert.equal(stripped.finding.id, GOLDEN.catalog_id);

const mcpHandler = (await import("../src/index.js")).default.fetch;
async function mcpCall(args) {
  const res = await mcpHandler(
    new Request("https://aziel-runtime.example/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "fraggate_call", arguments: args } }),
    }),
    doorEnv,
  );
  return res.json();
}
for (const op of ["library_pin", "plot"]) {
  const unconfirmed = await mcpCall({ slug: "4dmap", op, payload: { title: "T", lat: 40.12, lon: -86.21, date: "2026-10-10" } });
  assert.equal(unconfirmed.result.isError, true, op);
  assert.equal(unconfirmed.result.structuredContent.code, MCP_CONFIRM_REQUIRED, op);
  assert.equal(unconfirmed.result.structuredContent.mutated, false, op);
}

console.log(JSON.stringify({
  ok: true,
  catalog_id: GOLDEN.catalog_id,
  engines: HA_EXPANSION_IDS.length,
  metrics: rows.length,
  ha23_golden_genesis: gh,
  ha23_golden_input_hash: GOLDEN.ha23_golden_input_hash,
  ha23_golden_finding_id: GOLDEN.ha23_golden_finding_id,
  receipt_h: GOLDEN_RECEIPT_H,
  cross_lattice_h: crossGolden.h,
  standalone_cross_h: STANDALONE_GOLDEN_H,
}));
