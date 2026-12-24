/**
 * 4DM-RECEIPT-V1, History Lock, Pattern Mesh, HA-01..HA-13, 4DM-CROSS-LATTICE-V1,
 * FragGate allowlist, and /v1/4dmap/pins batch-read regression.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { PRODUCTS } from "../src/index.js";
import { LIVE_OPS, STUB_OPS, buildRegistry, classifyCall } from "../src/fraggate/registry.js";
import { ENGINE_ARTIFACTS } from "../src/engines/digest.js";
import { FOURDMAP_OPS, runFourdmap, resetFourdmapLattice } from "../src/engines/4dmap/ops.js";
import { resetFourdmapStore } from "../src/engines/4dmap/engine.js";
import { GOLDEN_PAYLOAD_HASH, GOLDEN_RECEIPT_H, goldenReceipt } from "../src/engines/4dmap/receipt-v1.js";
import { GOLDEN_CORE, goldenCrossLattice, hashCrossLattice, resetCrossLatticeStore } from "../src/engines/4dmap/cross-lattice.js";
import { parseJsonStrict } from "../src/engines/4dmap/jcs.js";
import { LAYER_REGISTRY, META_PATTERNS } from "../src/engines/4dmap/history-mesh.js";
import { memoryRepo } from "../src/engines/4dmap/aznews-live.js";
import { mapPlot, mapRead } from "../src/engines/4dmap/map-store.js";
import { digestCard, makeCard } from "../src/engines/4dmap/product-card.js";
import { fraggateOpAccess } from "../src/mcp-safeguard.js";

resetFourdmapStore();
resetFourdmapLattice();
resetCrossLatticeStore();

const golden = await goldenReceipt();
assert.equal(golden.payload_hash, GOLDEN_PAYLOAD_HASH);
assert.equal(golden.h, GOLDEN_RECEIPT_H);
assert.equal(golden.payload_match, true);
assert.equal(golden.receipt_match, true);

assert.throws(() => parseJsonStrict('{"a":1,"a":2}'), /duplicate JSON key/);

const hashed = await runFourdmap("receipt_v1_verify", { golden: true });
assert.equal(hashed.ok, true);
assert.equal(hashed.h, GOLDEN_RECEIPT_H);
assert.equal(hashed.door, "fraggate");

const crossGolden = await goldenCrossLattice();
const recomputed = await hashCrossLattice(GOLDEN_CORE);
assert.equal(crossGolden.h, recomputed.h);
assert.equal(crossGolden.h, "305c11e1a998dc080c1b36c8c94deee3110396eff8f62698c4b7110df819bde4");
const crossVerify = await runFourdmap("cross_lattice_verify", { golden: true });
assert.equal(crossVerify.h, crossGolden.h);

assert.equal(LAYER_REGISTRY.length, 128);
assert.equal(META_PATTERNS.length, 16);
assert.ok(LAYER_REGISTRY.every((row) => row.enabled === false && row.live === false));
assert.equal(LAYER_REGISTRY.find((row) => row.id === "TRN-02").status, "HELD");

const layers = await runFourdmap("mesh_layer_list", {});
assert.equal(layers.ok, true);
assert.equal(layers.layers, 128);
assert.equal(layers.domains, 16);

const listed = await runFourdmap("history_event_list", {});
assert.equal(listed.ok, true);
assert.equal(listed.read_only, true);

const blocked = await runFourdmap("history_source_stage", { source_id: "s1", bytes_hash: "a".repeat(64) });
assert.equal(blocked.ok, false);
assert.equal(blocked.code, "MCP-CONFIRM-REQUIRED");

const staged = await runFourdmap("history_source_stage", { source_id: "s1", bytes_hash: "a".repeat(64), persist_confirmed: true, rights_status: "approved" });
assert.equal(staged.ok, true);
const admitted = await runFourdmap("history_admit", { source_id: "s1", selector: "folio-1", persist_confirmed: true, rights_status: "approved", unknown_date: true, unplaced: true });
assert.equal(admitted.ok, true);
assert.equal(admitted.event.time_spec.unknown, true);
assert.equal(admitted.event.geo_spec.lat, null);

const chrono = await runFourdmap("audit.chronology", { left: [100, 110], right: [120, 130] });
assert.equal(chrono.status, "CONTRADICTED");
const coverage = await runFourdmap("audit.coverage", { eligible: 100, processed: 80, held: 10, unavailable: 10 });
assert.equal(coverage.completion, 0.8);
const unknownCov = await runFourdmap("audit.coverage", {});
assert.equal(unknownCov.completion, null);
const earth = await runFourdmap("audit.earth.compare", { pressure_pa: 101325 });
assert.equal(earth.pressure_hpa, 1013.25);
const model = await runFourdmap("audit.model.run", {});
assert.equal(model.preferred_result, false);
const atlas = await runFourdmap("atlas.compare", { publication_date: "1914", depicted_date: "1800" });
assert.equal(atlas.status, "DISTINCT_DATES");
const reach = await runFourdmap("trace.run", { persist_confirmed: true, speed_kmh: 10, hours: 2 });
assert.equal(reach.feasible_km, 20);
assert.equal(reach.point, null);
const drift = await runFourdmap("trace.run", { persist_confirmed: true, current_m_s: 0.5, hours: 1 });
assert.equal(drift.drift_km, 1.8);
const depth = await runFourdmap("trace.depth", { fixture: "D10" });
assert.equal(depth.depth_m, 1);
const interval = await runFourdmap("trace.depth", { fixture: "D11" });
assert.deepEqual(interval.depth_m, [0.2, 1.4]);
const density = await runFourdmap("trace.depth", { fixture: "D06" });
assert.equal(density.thickness_m, 0.0008);

const pin = await runFourdmap("library_pin", {
  event: "SYNTHETIC pin",
  date: "2026-12-23",
  lat: 40.12,
  lon: -86.21,
  surface: "MOCK",
});
assert.equal(pin.ok, true);
assert.ok(pin.cross_lattice && pin.cross_lattice.h);
assert.equal(pin.cross_lattice.core.card_h, pin.card.h);
assert.equal(pin.cross_lattice.core.source_surface, "runtime");
const exported = await runFourdmap("cross_lattice_export", {});
assert.ok(exported.n >= 1);
const chain = await runFourdmap("cross_lattice_verify", { bundle: exported });
assert.equal(chain.match, true);

const card = await makeCard({
  t: { kind: "4DM-PIN-FRAME", clock: "2026-12-23T00:00:00Z", event: "plot persist", lat: 41.12, lon: -87.21, gazetteer_id: null, surface: "MOCK" },
  src: "synthetic",
  note: "cross lattice persist",
});
assert.equal(await digestCard(card), card.h);
const repo = memoryRepo();
const plotted = await mapPlot(repo, { card, pin_type: "corpus-event" });
assert.equal(plotted.ok, true);
assert.equal(plotted.stored, true);
assert.ok(plotted.cross_lattice && plotted.cross_lattice.h);
assert.equal(plotted.document_hash, plotted.lattice.document_hash);
const rows = await repo.rowRange(1, await repo.count());
assert.equal(rows[0].kind, "map_pin");
assert.equal(rows[1].kind, "cross_lattice");
assert.equal(rows[0].lattice.document_hash, plotted.document_hash);
const read = await mapRead(repo, { layers: "plotted" });
assert.equal(read.pins.length, 1);

const registry = buildRegistry(PRODUCTS);
const NEW_OPS = [
  "receipt_v1_hash",
  "receipt_v1_verify",
  "cross_lattice_verify",
  "cross_lattice_export",
  "history_event_list",
  "mesh_layer_list",
  "audit.chronology",
  "atlas.catalog",
  "trace.depth",
];
for (const op of NEW_OPS) {
  assert.ok(FOURDMAP_OPS.includes(op), "FOURDMAP_OPS has " + op);
  assert.ok(LIVE_OPS["4dmap"].includes(op), "LIVE_OPS.4dmap has " + op);
  assert.equal(classifyCall(registry.bySlug["4dmap"], op).kind, "live", op + " is live");
}
assert.deepEqual(STUB_OPS["4dmap"], ["truth_score", "lumen_panel", "invent_mark", "backdate_class"]);
assert.ok(ENGINE_ARTIFACTS["4dmap"].includes("4dmap/receipt-v1.js"));
assert.ok(ENGINE_ARTIFACTS["4dmap"].includes("4dmap/cross-lattice.js"));
assert.equal(fraggateOpAccess("history_event_list").mutating, false);
assert.equal(fraggateOpAccess("mesh_layer_list").mutating, false);
assert.equal(fraggateOpAccess("history_admit").mutating, true);
assert.equal(fraggateOpAccess("cross_lattice_import").mutating, true);

console.log(JSON.stringify({
  ok: true,
  receipt_h: GOLDEN_RECEIPT_H,
  cross_lattice_h: crossGolden.h,
  layers: LAYER_REGISTRY.length,
}));
