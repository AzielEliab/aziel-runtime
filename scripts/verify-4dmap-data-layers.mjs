/**
 * 4DM-LAYER-CONTRACT-1.0 port verification (from AzielEliab/4dmap #15, f38b38b1).
 * Phase 0 contract refusals, Phase 1 MVP catalog + epoch evaluation, dual globe viewer,
 * runtime tightenings (strict ISO, normalized/recursive scans, fail-closed epoch, guarded ints),
 * and FragGate single-door wiring.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import * as D from "../src/engines/4dmap/data-layers.js";
import { FOURDMAP_OPS, runFourdmap } from "../src/engines/4dmap/ops.js";
import { LIVE_OPS, STUB_OPS, buildRegistry, classifyCall } from "../src/fraggate/registry.js";
import { PRODUCTS } from "../src/index.js";
import { ENGINE_ARTIFACTS } from "../src/engines/digest.js";
import { PI_EMPTY } from "../src/engines/4dmap/product-card.js";

let checks = 0;
function ok(cond, msg) { checks += 1; assert.ok(cond, msg); }
async function refuses(fn, code, msg) {
  checks += 1;
  try {
    await fn();
  } catch (err) {
    assert.equal(err.code, code, msg + " (got " + err.code + ": " + err.message + ")");
    return;
  }
  assert.fail(msg + " (no refusal)");
}

const GENESIS = "2026-12-18T00:00:00Z";
const sampleSource = (o = {}) => ({
  name: "NOAA ERSST v5",
  url: "https://www.ncei.noaa.gov/products/extended-reconstructed-sst",
  doi: "10.7289/V5T72FNM",
  version: "v5",
  license: "NOAA free open data",
  commercial_ok: true,
  file: "ersst.v5.nc",
  sha256: "a".repeat(64),
  ...o,
});
const base = (o = {}) => ({
  layer: "ocean.sst.ersst5",
  epistemic: "RECONSTRUCTED",
  source: sampleSource(),
  t_axis: { valid_from: "1854-01-01", valid_to: "1854-01-31", precision: "month" },
  declared_at: GENESIS,
  fixture: true,
  ...o,
});

// ---- Contract constants & ladder
assert.equal(D.LAYER_CONTRACT_SPEC, "4DM-LAYER-CONTRACT-1.0");
assert.deepEqual([...D.EPISTEMIC_LADDER], ["OBSERVED", "RECONSTRUCTED", "MODELED", "PROJECTED", "POSSIBILITY", "ABSENT"]);
assert.equal(D.FRAG_OPS_MAP.new_door, false);
assert.equal(D.FRAG_OPS_MAP.slug, "4dmap");
for (const tag of D.EPISTEMIC_LADDER) {
  const c = await D.buildLayerCard(base({ epistemic: tag }));
  assert.equal(c.epistemic, tag);
  for (const f of ["installed", "engine_installed", "live"]) assert.equal(c[f], false);
  assert.equal((await D.verifyLayerCard(c)).verified, true);
}
await refuses(() => D.buildLayerCard(base({ epistemic: "VERIFIED_TRUTH" })), "4DM-EPISTEMIC-INVALID", "bad epistemic");

// ---- Signed BCE years and ordering
assert.deepEqual(D.parseSignedIsoEpoch("-9999"), [-9999, 1, 1]);
assert.deepEqual(D.parseSignedIsoEpoch("-009999-01-01"), [-9999, 1, 1]);
assert.deepEqual(D.parseSignedIsoEpoch(-5000), [-5000, 1, 1]);
ok(D.parseSignedIsoEpoch("-5000")[0] < D.parseSignedIsoEpoch("0000-01-01")[0], "BCE before year 0");
await refuses(() => D.buildLayerCard(base({ t_axis: { valid_from: "2000-01-01", valid_to: "-9999-01-01", precision: "year" } })), "4DM-TIME-INVALID", "reversed T");

// ---- Tightening 1: strict ISO parsing
for (const good of ["1914", "-9999", "1854-01", "1854-01-01", "2020-02-29", "2000-02-29", "-0004-02-29", "0000-02-29", " 1914 ", "-999999", "999999"]) {
  ok(D.tryParseSignedIsoEpoch(good) !== null, "accepts " + good);
}
for (const bad of ["1914Tgarbage", "1914 12:00", "1800 BC", "1800BC", "1e3", "2020-02-31", "1914-02-29", "1900-02-29", "2020-13-01", "2020-00-10", "2020-04-31", "2020-01-00", "1000000", "-1000000", "1234567", "+1914", "١٩١٤", "1914-", "1914-1", "1914-01-1", "", "   ", true, null, {}, [], 1.5, NaN, Infinity, "1914-01-01T00:00:00Z"]) {
  ok(D.tryParseSignedIsoEpoch(bad) === null, "rejects " + JSON.stringify(bad));
}
await refuses(() => D.buildLayerCard(base({ t_axis: { valid_from: "1914Tgarbage", valid_to: null, precision: "year" } })), "4DM-TIME-INVALID", "card trailing garbage");
await refuses(() => D.buildLayerCard(base({ t_axis: { valid_from: "2020-02-31", valid_to: null, precision: "day" } })), "4DM-TIME-INVALID", "card impossible date");
await refuses(() => D.buildLayerCard(base({ declared_at: "2026-12-18" })), "4DM-TIME-INVALID", "declared_at needs time+zone");
await refuses(() => D.buildLayerCard(base({ declared_at: "2026-02-30T00:00:00Z" })), "4DM-TIME-INVALID", "declared_at impossible date");

// ---- Backdate rule
const hist = await D.buildLayerCard(base({ layer: "population.hyde33", epistemic: "MODELED", t_axis: { valid_from: "-9999-01-01", valid_to: "-9999-12-31", precision: "millennium" }, gamma_axis: { class: "cropland", declared_at: GENESIS } }));
assert.equal((await D.verifyLayerCard(hist)).verified, true);
await refuses(() => D.buildLayerCard(base({ gamma_axis: { class: "forest", declared_at: "1992-01-01T00:00:00Z" } })), "4DM-BACKDATE-REFUSE", "gamma backdate");
await refuses(() => D.buildLayerCard(base({ gamma_axis: { class: "forest", declared_at: "2026-12-18T01:00:00+02:00" } })), "4DM-BACKDATE-REFUSE", "gamma backdate with offset");
await refuses(() => D.buildLayerCard(base({ extra: { backdate_class: true } })), "4DM-BACKDATE-REFUSE", "backdate flag");

// ---- Refusals
await refuses(() => D.buildLayerCard(base({ extra: { invent_mark: true } })), "4DM-INVENT-REFUSE", "invent");
await refuses(() => D.buildLayerCard(base({ extra: { truth_score: 0.99 } })), "4DM-TRUTH-REFUSE", "truth");
await refuses(() => D.buildLayerCard(base({ extra: { lumen_panel: true } })), "4DM-LUMEN-REFUSE", "lumen");
await refuses(() => D.buildLayerCard(base({ source: sampleSource({ sha256: "" }) })), "4DM-HASH-REQUIRED", "missing hash");
await refuses(() => D.buildLayerCard(base({ source: sampleSource({ sha256: "xyz" }) })), "4DM-HASH-REQUIRED", "bad hash");
for (const flag of ["installed", "engine_installed", "live"]) {
  await refuses(() => D.buildLayerCard(base({ extra: { [flag]: true } })), "4DM-HONESTY-REFUSE", "honesty " + flag);
}
await refuses(() => D.buildLayerCard(base({ layer: "ocean.sst.hadisst1", source: sampleSource({ commercial_ok: false, license: "Private study and research only" }) })), "4DM-NONCOMMERCIAL-REFUSE", "noncommercial");
const opted = await D.buildLayerCard(base({ layer: "ocean.sst.hadisst1", source: sampleSource({ commercial_ok: false }), allow_non_commercial: true }));
assert.equal((await D.verifyLayerCard(opted, { allow_non_commercial: true })).verified, true);
await refuses(() => D.verifyLayerCard(opted), "4DM-NONCOMMERCIAL-REFUSE", "verify noncommercial default");

// ---- Tightening 2: normalized keys and recursive honesty
await refuses(() => D.buildLayerCard(base({ extra: { "truth-score": 0.5 } })), "4DM-TRUTH-REFUSE", "hyphen truth-score");
await refuses(() => D.buildLayerCard(base({ extra: { nested: { "Truth-Score": 1 } } })), "4DM-TRUTH-REFUSE", "nested hyphen truth-score");
await refuses(() => D.buildLayerCard(base({ source: sampleSource({ meta: [{ "lumen-panel": {} }] }) })), "4DM-LUMEN-REFUSE", "hyphen lumen-panel in array");
await refuses(() => D.buildLayerCard(base({ extra: { deep: [{ "invent-mark": true }] } })), "4DM-INVENT-REFUSE", "hyphen invent-mark");
await refuses(() => D.buildLayerCard(base({ extra: { "backdate-class": true } })), "4DM-BACKDATE-REFUSE", "hyphen backdate-class");
await refuses(() => D.buildLayerCard(base({ extra: { a: { b: { installed: true } } } })), "4DM-HONESTY-REFUSE", "nested installed");
await refuses(() => D.buildLayerCard(base({ delta_axis: { kind: "x", engine_installed: true } })), "4DM-HONESTY-REFUSE", "nested engine_installed in Δ");
await refuses(() => D.buildLayerCard(base({ pi_axis: { walk: [{ live: true }] } })), "4DM-HONESTY-REFUSE", "nested live in Π array");
await refuses(() => D.buildLayerCard(base({ extra: { gap: { infilled: true } } })), "4DM-HONESTY-REFUSE", "nested infilled");
await refuses(() => D.buildLayerCard(base({ extra: { door: { "new-door": true } } })), "4DM-HONESTY-REFUSE", "nested new-door");
await refuses(() => D.buildLayerCard(base({ extra: { live: "false" } })), "4DM-HONESTY-REFUSE", "live string is not false");
const nestedOk = await D.buildLayerCard(base({ extra: { gap: { infilled: false, live: false }, doors: [{ new_door: false }] } }));
assert.equal((await D.verifyLayerCard(nestedOk)).card_hash, nestedOk.card_hash);

// ---- Tamper
const fixtures = await D.phase1FixtureCards();
assert.equal(fixtures.length, 4);
const tampered = { ...fixtures[0], epistemic: "MODELED" };
await refuses(() => D.verifyLayerCard(tampered), "4DM-HASH-MISMATCH", "tamper");
// Product-compatible digests (AzielEliab/4dmap @ f38b38b1 phase1_fixture_cards)
assert.deepEqual(fixtures.map((c) => c.card_hash), [
  "cf5556d675c571f2f0b714f0ab3a38633631a7fdaeb9d9cebff1dacf26b543d5",
  "de2caa297731dad346812bf4d138b3802c9ab47a90fb14a4927190d022297f01",
  "7bbe1e30152baf6679382185512c07d01bbab122945512c3fd9308a3b7a8cc3c",
  "2adc6bab319a3118b731a5835c3e3e31773397c1b0336aab898ea778a9fdec87",
]);
for (const c of fixtures) { assert.equal(c.fixture, true); assert.equal((await D.verifyLayerCard(c)).verified, true); }

// ---- Spans and gaps
const c1 = await D.buildLayerCard(base({ source: sampleSource({ file: "a.nc" }) }));
const c2 = await D.buildLayerCard(base({ source: sampleSource({ file: "b.nc", sha256: "b".repeat(64) }), t_axis: { valid_from: "1954-01-01", valid_to: "1954-01-31", precision: "month" } }));
const span = await D.buildLayerSpan(c1, c2);
assert.equal(span.op, "card_span");
assert.equal(span.from_hash, c1.card_hash);
assert.equal(span.infilled, false);
const gap = D.buildLayerGap("ocean.sst.ersst5", "1800", { valid_from: "1854-01-01" });
assert.equal(gap.epistemic, "ABSENT");
assert.equal(gap.pi, PI_EMPTY);

// ---- Catalog
const cat = D.listPhase1Catalog();
assert.equal(cat.zero_spend, true);
for (const f of ["installed", "engine_installed", "live"]) assert.equal(cat[f], false);
const byId = Object.fromEntries(cat.layers.map((l) => [l.id, l]));
assert.deepEqual(Object.keys(byId).sort(), ["base.natural_earth", "ocean.sst.ersst5", "paths.flights", "population.hyde33", "relief.gebco_2026"]);
assert.equal(byId["ocean.sst.ersst5"].source.doi, "10.7289/V5T72FNM");
assert.equal(byId["population.hyde33"].source.doi, "10.24416/uu01-aezzit");
assert.equal(byId["population.hyde33"].axes.T.valid_from, "-9999-01-01");
assert.equal(byId["paths.flights"].held, true);
assert.equal(byId["paths.flights"].status, "HELD");
assert.equal(byId["paths.flights"].epistemic, "ABSENT");
assert.equal(byId["paths.flights"].axes["Π"].status, PI_EMPTY);
cat.layers[0].title = "mutated";
assert.equal(D.listPhase1Catalog().layers[0].title, "Natural Earth Base", "catalog returns copies");
assert.equal(D.listPhase1Catalog({ include_held: "false" }).layers.some((l) => l.id === "paths.flights"), false);

// ---- Epoch evaluation
const at = (e, o) => Object.fromEntries(D.evaluateLayersAtEpoch(e, o).layers.map((r) => [r.id, r]));
let m = at("-9999");
assert.equal(m["base.natural_earth"].active, true);
assert.equal(m["population.hyde33"].epistemic, "MODELED");
assert.equal(m["ocean.sst.ersst5"].active, false);
assert.equal(m["ocean.sst.ersst5"].pi, PI_EMPTY);
assert.equal(m["relief.gebco_2026"].active, false);
assert.equal(m["paths.flights"].held, true);
m = at("1854-01-15");
assert.equal(m["ocean.sst.ersst5"].active, true);
assert.equal(m["ocean.sst.ersst5"].epistemic, "RECONSTRUCTED");
m = at("2024-06-01");
assert.equal(m["relief.gebco_2026"].active, true);
assert.equal(m["paths.flights"].active, false);
assert.equal(m["paths.flights"].epistemic, "ABSENT");
m = at("2024", { layers: "paths.flights" });
assert.deepEqual(Object.keys(m), ["paths.flights"]);
assert.equal(D.evaluateLayersAtEpoch("2027")["infilled"], false);

// ---- Tightening 3: unparseable epoch fails closed
for (const bad of ["1800 BC", "1914Tgarbage", "2020-02-31", "1e3", "yesterday", {}, true]) {
  const r = D.evaluateLayersAtEpoch(bad);
  assert.equal(r.ok, false, "unparseable refused " + JSON.stringify(bad));
  assert.equal(r.refused, true);
  assert.equal(r.code, "4DM-TIME-INVALID");
  assert.equal(r.epoch_parsed, false);
  ok(r.layers.length === 5, "all layers reported");
  for (const row of r.layers) {
    assert.equal(row.active, false);
    assert.equal(row.epistemic, "ABSENT");
    assert.equal(row.pi, PI_EMPTY);
    assert.equal(row.infilled, false);
  }
  const op = D.layersEpochOp({ epoch: bad });
  assert.equal(op.ok, false);
  assert.equal(op.door, "fraggate");
}
const sw = D.switchViewerState({ epoch: "1800 BC", active_layers: ["population.hyde33"] }, "cesium");
ok(sw.layer_states.every((r) => r.active === false), "switch with unparseable epoch leaves nothing active");

// ---- Viewer
assert.deepEqual([...D.VIEWER_ENGINES], ["maplibre", "cesium"]);
assert.deepEqual([...D.VIEWER_MODES], ["auto", "maplibre", "cesium"]);
assert.equal(D.detectDefaultEngine({ user_agent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile" }), "maplibre");
assert.equal(D.detectDefaultEngine({ user_agent: "Mozilla/5.0 (Linux; Android 14) Mobile" }), "maplibre");
assert.equal(D.detectDefaultEngine({ user_agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }), "cesium");
assert.equal(D.detectDefaultEngine({ viewport_width: 390, coarse_pointer: true }), "maplibre");
assert.equal(D.detectDefaultEngine({ viewport_width: "390", max_touch_points: "5" }), "maplibre");
assert.equal(D.detectDefaultEngine({ viewport_width: 1440, coarse_pointer: false }), "cesium");
assert.equal(D.detectDefaultEngine({ viewport_width: 390, coarse_pointer: false, max_touch_points: 0 }), "cesium");
assert.equal(D.resolveViewerEngine("cesium", { user_agent: "iPhone Mobile" }).engine, "cesium");
assert.equal(D.resolveViewerEngine("maplibre", {}).overridden, true);
assert.equal(D.resolveViewerEngine("bogus", {}).mode, "auto");
const vc = D.viewerConfig({});
assert.equal(vc.cesium_ion_token, null);
assert.equal(vc.zero_spend, true);
assert.equal(vc.keyless, true);
assert.equal(vc.resolved.engine, "cesium");
assert.equal(vc.switcher.storage_key, "fourdmap.viewer.engine.v1");
assert.equal(vc.switcher.location, "Layers -> Globe engine");
for (const f of ["installed", "engine_installed", "live"]) assert.equal(vc[f], false);
const sw2 = D.switchViewerState({ epoch: "-9999", active_layers: ["population.hyde33", "ocean.sst.ersst5"] }, "maplibre");
assert.equal(sw2.epoch, "-9999");
assert.deepEqual(sw2.active_layers, ["population.hyde33", "ocean.sst.ersst5"]);
assert.equal(sw2.engine, "maplibre");

// ---- Tightening 4: guarded integer parsing
assert.equal(D.parseGuardedUint("390"), 390);
assert.equal(D.parseGuardedUint(390), 390);
for (const bad of ["²", "٣٩٠", "9".repeat(5000), "123456", "-5", "3.5", "1e3", "", " ", -1, 1.5, Infinity, NaN, {}, [], true]) {
  assert.equal(D.parseGuardedUint(bad, null), null, "guarded rejects " + String(bad).slice(0, 20));
}
assert.equal(D.detectDefaultEngine({ viewport_width: "²", coarse_pointer: true }), "cesium");
assert.equal(D.detectDefaultEngine({ viewport_width: "9".repeat(5000), coarse_pointer: true }), "cesium");
assert.equal(D.viewerConfig({ viewport_width: "٣٩٠", max_touch_points: "²" }).resolved.engine, "cesium");
assert.equal(D.viewerConfig({ viewport_width: "390", max_touch_points: "²", coarse_pointer: "true" }).resolved.engine, "maplibre");

// ---- Guarded storage
const throwing = { get getItem() { throw new Error("SecurityError"); } };
assert.equal(D.loadViewerPreference(throwing), "auto");
const mem = new Map();
const store = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
assert.equal(D.saveViewerPreference("maplibre", store), "maplibre");
assert.equal(D.loadViewerPreference(store), "maplibre");
assert.equal(D.saveViewerPreference("auto", store), "auto");
assert.equal(mem.has("fourdmap.viewer.engine.v1"), false);
assert.equal(D.loadViewerPreference(null), "auto");

// ---- Ops and FragGate wiring
const NEW_OPS = ["layers_catalog", "layers_epoch", "layer_validate", "viewer_config"];
const OLD_OPS = ["health", "skill", "pin", "span", "stack", "gap", "fork", "walk", "lens", "class", "cohort", "absence", "cap", "join", "list", "example", "card_new", "card_pin", "card_span", "card_join", "card_walk", "card_list", "verify_hash", "frame_status", "axis_describe", "walk_trace", "card_export", "card_import", "verify_chain", "neighbor_cite", "memory_cite", "memory_observe", "library_pin", "plot", "possibility", "pattern_recall", "lattice_tip", "poison_refuse", "news_status", "news_pin", "news_open", "news_ingest", "news_sources", "news_weather", "news_black_swan", "news_feed", "news_item", "news_sky", "news_pins", "news_pin_open", "news_receipts", "news_verify", "news_globe"];
for (const op of OLD_OPS) ok(FOURDMAP_OPS.includes(op), "existing op kept: " + op);
assert.ok(FOURDMAP_OPS.length >= OLD_OPS.length + NEW_OPS.length);
for (const op of OLD_OPS) ok(FOURDMAP_OPS.includes(op), "existing op kept after later additive ops: " + op);
const registry = buildRegistry(PRODUCTS);
for (const op of NEW_OPS) {
  ok(FOURDMAP_OPS.includes(op), "FOURDMAP_OPS has " + op);
  ok(LIVE_OPS["4dmap"].includes(op), "LIVE_OPS.4dmap has " + op);
  assert.equal(classifyCall(registry.bySlug["4dmap"], op).kind, "live", op + " is live on FragGate");
}
assert.deepEqual(STUB_OPS["4dmap"], ["truth_score", "lumen_panel", "invent_mark", "backdate_class"]);
ok(ENGINE_ARTIFACTS["4dmap"].includes("4dmap/data-layers.js"), "data-layers.js covered by 4dmap engine_digest");

function doorInvariants(r, op) {
  assert.equal(r.door, "fraggate", op + " door");
  assert.equal(r.domains_are_doors, false, op + " domains_are_doors");
  assert.equal(r.sequential_gate, false, op + " sequential_gate");
  assert.equal(r.new_door, false, op + " new_door");
  assert.equal(r.contract, "4DM-LAYER-CONTRACT-1.0");
  assert.equal(r.author, "Aziel Eliab");
}
let r = await runFourdmap("layers_catalog", {});
assert.equal(r.ok, true); doorInvariants(r, "layers_catalog");
assert.equal(r.layers.length, 5);
r = await runFourdmap("layers_catalog", { include_fixtures: true });
assert.equal(r.fixture_cards.length, 4);
r = await runFourdmap("layers_catalog", { "new-door": true });
assert.equal(r.code, "4DM-HONESTY-REFUSE");
r = await runFourdmap("layers_epoch", { epoch: "-9999" });
assert.equal(r.ok, true); doorInvariants(r, "layers_epoch");
assert.equal(r.epoch_year, -9999);
r = await runFourdmap("layers_epoch", { epoch: "1800 BC" });
assert.equal(r.ok, false); assert.equal(r.code, "4DM-TIME-INVALID");
r = await runFourdmap("layers_epoch", { epoch: "1914", lumen_panel: true });
assert.equal(r.code, "4DM-LUMEN-REFUSE");
r = await runFourdmap("layer_validate", { card: fixtures[2] });
assert.equal(r.verified, true); doorInvariants(r, "layer_validate");
r = await runFourdmap("layer_validate", base());
assert.equal(r.ok, true); assert.equal(r.mode, "build");
r = await runFourdmap("layer_validate", base({ source: sampleSource({ sha256: "" }) }));
assert.equal(r.ok, false); assert.equal(r.code, "4DM-HASH-REQUIRED"); assert.equal(r.refused, true);
r = await runFourdmap("layer_validate", { ...base(), extra: { "truth-score": 1 } });
assert.equal(r.code, "4DM-TRUTH-REFUSE");
r = await runFourdmap("layer_validate", { span_from: c1, span_to: c2 });
assert.equal(r.mode, "span"); assert.equal(r.span.to_hash, c2.card_hash);
r = await runFourdmap("viewer_config", { user_agent: "iPhone Mobile" });
assert.equal(r.resolved.engine, "maplibre"); doorInvariants(r, "viewer_config");
r = await runFourdmap("viewer_config", { switch_state: { epoch: "1914", active_layers: ["population.hyde33"] }, target_mode: "cesium" });
assert.equal(r.switched.engine, "cesium"); assert.equal(r.switched.epoch, "1914");
r = await runFourdmap("viewer_config", { installed: true });
assert.equal(r.code, "4DM-HONESTY-REFUSE");

// Existing ops unchanged in shape
const health = await runFourdmap("health", {});
assert.equal(health.ok, true);
assert.match(health.product_sync_note, /4DM-LAYER-CONTRACT-1\.0/);
assert.equal((await runFourdmap("card_new", { label: "still-works" })).ok, true);

// Privacy: no legal name / location strings in the new module or docs
import { readFileSync } from "node:fs";
for (const f of ["../src/engines/4dmap/data-layers.js", "../docs/designs/4DM-LAYER-CONTRACT-1.0.md"]) {
  const text = readFileSync(new URL(f, import.meta.url), "utf8");
  const banned = [[67,111,108,108,105,110],[72,111,114,116,111,110],[73,110,100,105,97,110,97]].map((codes) => String.fromCharCode(...codes));
  for (const w of banned) assert.ok(!text.toLowerCase().includes(w.toLowerCase()), f + " privacy");
}

console.log("ok 4dmap data layers: " + checks + " checks; ops=" + NEW_OPS.join(","));
