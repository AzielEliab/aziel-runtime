/**
 * AZNEWS-DAILY-1.0 checks: impact 1–5 determinism, weekly window arithmetic,
 * read-time sorting, current-issue linking, live index isolation, FragGate
 * read/write confirmation gates, and 4DM-CROSS-LATTICE-V1 append.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { memoryRepo, openBatch } from "../src/engines/4dmap/aznews-live.js";
import {
  DAILY_SPEC,
  CLASSIFIER_VERSION,
  PATTERN_MESH_DOMAINS,
  IMPACT_LABELS,
  classifyImpact,
  weekWindow,
  addUtcDays,
  sortEvents,
  filterEvents,
  buildEventRow,
  goldenEventId,
  GOLDEN_EVENT_INPUT,
  canonicalTitleNorm,
  mintEventId,
  linkEventToIssues,
  buildCurrentIssues,
  clusterReports,
  EVENT_KEYS,
  TITLE_MAX,
} from "../src/engines/4dmap/aznews-daily.js";
import { readFileSync } from "node:fs";
import { runNewsDaily, readDaily, importNewsEvents } from "../src/engines/4dmap/aznews-daily-store.js";
import { LAYER_REGISTRY } from "../src/engines/4dmap/history-mesh.js";
import { FOURDMAP_OPS, runFourdmap } from "../src/engines/4dmap/ops.js";
import { LIVE_OPS, buildRegistry } from "../src/fraggate/registry.js";
import { PRODUCTS } from "../src/index.js";
import { fraggateCall } from "../src/fraggate/door.js";
import { memorySessionNamespace } from "../src/session-do.js";
import { fraggateOpAccess, MCP_CONFIRM_REQUIRED } from "../src/mcp-safeguard.js";
import { appendCrossLatticeRow } from "../src/engines/4dmap/cross-lattice-store.js";
import { hashCrossLattice, CROSS_SPEC, STANDALONE_GOLDEN_H, standaloneGoldenCrossLattice } from "../src/engines/4dmap/cross-lattice.js";
import { GOLDEN_RECEIPT_H, goldenReceipt } from "../src/engines/4dmap/receipt-v1.js";
import { jcsCanonicalize } from "../src/engines/4dmap/jcs.js";

const registryDomains = [...new Set(LAYER_REGISTRY.map((row) => row.domain))];
assert.deepEqual(PATTERN_MESH_DOMAINS, registryDomains);
assert.equal(PATTERN_MESH_DOMAINS.length, 16);

const samples = {
  1: { title: "Bakery wins a ribbon" },
  2: { title: "City library opens downtown" },
  3: { title: "Parliament passes a nationwide emergency bill" },
  4: { title: "NATO members impose multinational measures" },
  5: { title: "Worldwide historic inflection as a global pandemic spreads" },
};
for (const [want, sample] of Object.entries(samples)) {
  const a = classifyImpact(sample);
  const b = classifyImpact(sample);
  assert.deepEqual(a, b, "classifier is deterministic for impact " + want);
  assert.equal(a.impact, Number(want), sample.title + " -> " + a.impact + " " + a.impact_reasons.join(","));
  assert.equal(a.impact_label, IMPACT_LABELS[a.impact]);
  assert.equal(a.classifier_version, CLASSIFIER_VERSION);
  assert.ok(Number.isInteger(a.impact));
  for (const code of a.categories) assert.ok(PATTERN_MESH_DOMAINS.includes(code), code);
}

const swan = classifyImpact({
  title: "Parliament faces an unprecedented nationwide emergency",
});
assert.ok(swan.impact >= 4);
assert.ok(swan.impact_reasons.includes("black_swan"));

const golden = await goldenEventId();
const recomputed = await mintEventId({
  event_date: GOLDEN_EVENT_INPUT.event_date,
  canonical_title_norm: canonicalTitleNorm(GOLDEN_EVENT_INPUT.title),
  primary_source: GOLDEN_EVENT_INPUT.primary_source,
});
assert.equal(golden, recomputed);
assert.match(golden, /^ev-[a-f0-9]{16}$/);

// Parity anchor from standalone AzielEliab/4dmap#22 (7c4e3f44).
const STANDALONE_GOLDEN_JCS = {
  canonical_title_norm: "parliament passes national budget",
  event_date: "2026-12-22",
  primary_source: "reuters",
};
assert.equal(
  jcsCanonicalize(STANDALONE_GOLDEN_JCS),
  '{"canonical_title_norm":"parliament passes national budget","event_date":"2026-12-22","primary_source":"reuters"}',
);
const standaloneGoldenEventId = await mintEventId(STANDALONE_GOLDEN_JCS);
assert.equal(standaloneGoldenEventId, "ev-e3a257dfb1f0bc43");

const built = await buildEventRow({
  title: GOLDEN_EVENT_INPUT.title,
  event_date: GOLDEN_EVENT_INPUT.event_date,
  primary_source: GOLDEN_EVENT_INPUT.primary_source,
  origin: "live",
  sources: [{ outlet: "Reuters", url: "https://example.org/golden/budget", title: GOLDEN_EVENT_INPUT.title, published: "2026-12-22T12:00:00Z" }],
  geo: { lat: 35.6762, lon: 139.6503, name: "Tokyo" },
  now: Date.parse("2026-12-22T15:00:00Z"),
  recorded_at: "2026-12-22T15:00:00Z",
});
assert.equal(built.spec, DAILY_SPEC);
assert.equal(built.event_id, golden);
assert.equal(built.event_id, "ev-e3a257dfb1f0bc43");
assert.equal(built.geo.lat, "35.6762");
assert.equal(built.geo.lon, "139.6503");
assert.equal(typeof built.impact, "number");
assert.equal(Number.isInteger(built.impact), true);
jcsCanonicalize(built);
assert.equal(built.score, null, "impact stays separate from evidence score");
assert.equal(typeof built.impact, "number");

const anchor = "2026-12-29";
assert.deepEqual(weekWindow(anchor, 0), { start: "2026-12-29", end: "2026-12-30", week: 0 });
assert.deepEqual(weekWindow(anchor, 1), { start: "2026-12-22", end: "2026-12-29", week: 1 });
assert.deepEqual(weekWindow(anchor, 2), { start: "2026-12-15", end: "2026-12-22", week: 2 });
assert.deepEqual(weekWindow(anchor, 3), { start: "2026-12-08", end: "2026-12-15", week: 3 });
assert.equal(addUtcDays(anchor, -7), "2026-12-22");
assert.equal(weekWindow(anchor, 1).end, anchor);
assert.equal(weekWindow(anchor, 2).end, weekWindow(anchor, 1).start);

const unsorted = [
  { event_id: "ev-bbbbbbbbbbbbbbbb", event_date: "2026-12-20", impact: 3 },
  { event_id: "ev-aaaaaaaaaaaaaaaa", event_date: "2026-12-22", impact: 3 },
  { event_id: "ev-cccccccccccccccc", event_date: "2026-12-22", impact: 5 },
  { event_id: "ev-dddddddddddddddd", event_date: "2026-12-21", impact: 4 },
];
const byDate = sortEvents(unsorted, "date");
assert.deepEqual(byDate.map((r) => r.event_id), [
  "ev-cccccccccccccccc",
  "ev-aaaaaaaaaaaaaaaa",
  "ev-dddddddddddddddd",
  "ev-bbbbbbbbbbbbbbbb",
]);
const byImpact = sortEvents(unsorted, "impact");
assert.equal(byImpact[0].impact, 5);
assert.equal(byImpact[1].impact, 4);
const filtered = filterEvents(unsorted, { min_impact: 4, origin: undefined });
assert.equal(filtered.length, 2);

const liveA = await buildEventRow({
  title: "Parliament declares nationwide emergency after capital earthquake",
  event_date: "2026-12-22",
  origin: "live",
  sources: [{ outlet: "A", url: "https://example.org/a", title: "Parliament declares nationwide emergency after capital earthquake", published: "2026-12-22T01:00:00Z" }],
  now: Date.parse("2026-12-22T15:00:00Z"),
  recorded_at: "2026-12-22T15:00:00Z",
});
const liveB = await buildEventRow({
  title: "Parliament earthquake emergency spreads nationwide",
  event_date: "2026-12-22",
  origin: "live",
  sources: [{ outlet: "B", url: "https://example.org/b", title: "Parliament earthquake emergency spreads nationwide", published: "2026-12-22T02:00:00Z" }],
  now: Date.parse("2026-12-22T15:00:00Z"),
  recorded_at: "2026-12-22T15:00:00Z",
});
assert.ok(liveA.impact >= 3);
const issues = buildCurrentIssues([liveA, liveB]);
assert.ok(issues.length >= 1);
const links = linkEventToIssues(liveB, issues, "2026-12-22T15:00:00Z");
assert.ok(links.length >= 1);
assert.equal(links[0].kind, "news_issue_link");
assert.equal(links[0].relation, "related_context");
assert.equal(links[0].spec, DAILY_SPEC);
assert.notEqual(links[0].relation, "causes");

const clusters = clusterReports([
  { title: "Tokyo Japan earthquake kills dozens", outlet: "A", url: "https://a.example/1", published: "2026-12-22T00:00:00Z", event_date: "2026-12-22" },
  { title: "Tokyo Japan earthquake rescue continues", outlet: "B", url: "https://b.example/2", published: "2026-12-22T01:00:00Z", event_date: "2026-12-22" },
]);
assert.equal(clusters.length, 1);
assert.equal(clusters[0].corroborating_outlets, 2);

const repo = memoryRepo();
await repo.commit({
  meta: {
    idx_news: [1, 2],
    idx_pins: [3],
    recent: [{ t: 1 }],
    state: { last_news_ms: 12345, cursor: 0 },
  },
});
const before = {
  idx_news: await repo.metaGet("idx_news"),
  idx_pins: await repo.metaGet("idx_pins"),
  recent: await repo.metaGet("recent"),
  last_news_ms: (await repo.metaGet("state")).last_news_ms,
};
const ran = await runNewsDaily(repo, {
  persist_confirmed: true,
  today: "2026-12-29",
  anchor: "2026-12-29",
  fixture: {
    live: [
      { title: "Neighborhood bakery wins a ribbon", outlet: "Local", url: "https://example.org/bakery", published: "2026-12-29T08:00:00Z", event_date: "2026-12-29" },
      { title: "Parliament passes a nationwide emergency bill", outlet: "Wire", url: "https://example.org/parliament", published: "2026-12-29T09:00:00Z", event_date: "2026-12-29" },
    ],
    backfill: [
      { title: "NATO members impose multinational measures", outlet: "Wiki", url: "https://example.org/nato", published: "2026-12-23T00:00:00Z", event_date: "2026-12-23" },
      { title: "City bake sale this weekend", outlet: "Wiki", url: "https://example.org/bake", published: "2026-12-23T00:00:00Z", event_date: "2026-12-23" },
    ],
  },
}, { now: Date.parse("2026-12-29T12:00:00Z"), fetchImpl: null });
assert.equal(ran.ok, true, JSON.stringify(ran));
assert.equal(ran.live_index_isolated, true);
assert.deepEqual(await repo.metaGet("idx_news"), before.idx_news);
assert.deepEqual(await repo.metaGet("idx_pins"), before.idx_pins);
assert.deepEqual(await repo.metaGet("recent"), before.recent);
assert.equal((await repo.metaGet("state")).last_news_ms, before.last_news_ms);
assert.equal(ran.news_daily.last_completed_day, "2026-12-29");
assert.equal(ran.news_daily.week, 2);
assert.equal(ran.news_daily.anchor, "2026-12-29");
assert.ok(ran.backfill_pinned >= 1, "major backfill events are pinned");
const listed = await readDaily(repo, "news_events_list", { sort: "date", min_impact: 1, limit: 20 });
assert.equal(listed.ok, true);
assert.ok(listed.events.length >= 2);
for (let i = 1; i < listed.events.length; i++) {
  const prev = listed.events[i - 1];
  const cur = listed.events[i];
  assert.ok(prev.event_date > cur.event_date || (prev.event_date === cur.event_date && prev.impact >= cur.impact));
}
const status = await readDaily(repo, "news_backfill_status", {});
assert.equal(status.news_daily.week, 2);
const issueList = await readDaily(repo, "news_issues_list", {});
assert.equal(issueList.ok, true);

const unconfirmed = await runNewsDaily(repo, { today: "2026-12-30" }, { now: Date.parse("2026-12-30T00:00:00Z") });
assert.equal(unconfirmed.code, "MCP-CONFIRM-REQUIRED");
const importedRefuse = await importNewsEvents(repo, { events: [built] });
assert.equal(importedRefuse.code, "MCP-CONFIRM-REQUIRED");
function publicEvent(row) {
  const out = {};
  for (const key of EVENT_KEYS) if (Object.hasOwn(row, key)) out[key] = row[key];
  return out;
}
const imported = await importNewsEvents(repo, { persist_confirmed: true, events: [publicEvent(built)] }, { now: Date.parse("2026-12-29T12:00:00Z") });
assert.equal(imported.ok, true, JSON.stringify(imported));
const badSpec = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), spec: "OTHER" }] });
assert.equal(badSpec.code, "AZNEWS-SPEC");
const badImpact = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), impact: 3.5 }] });
assert.equal(badImpact.code, "AZNEWS-IMPACT");
const boolImpact = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), impact: true }] });
assert.equal(boolImpact.code, "AZNEWS-IMPACT");
const badId = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), event_id: "ev-0000000000000000" }] });
assert.equal(badId.code, "AZNEWS-EVENT-ID");
const badUrl = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), sources: [{ outlet: "X", url: "javascript:alert(1)", title: built.title, published: built.event_date }] }] });
assert.equal(badUrl.code, "AZNEWS-URL");
const badScore = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), score: true }] });
assert.equal(badScore.code, "AZNEWS-SCORE");
const badWeek = await readDaily(repo, "news_events_list", { week: "abc" });
assert.equal(badWeek.ok, false);
assert.equal(badWeek.code, "AZNEWS-FILTER");
const badMin = await readDaily(repo, "news_events_list", { min_impact: "nope" });
assert.equal(badMin.code, "AZNEWS-FILTER");
const liveOnly = await runNewsDaily(memoryRepo(), {
  persist_confirmed: true,
  today: "2026-12-29",
  fixture: {
    live: [
      { title: "Parliament passes a nationwide emergency bill", outlet: "Wire", url: "https://example.org/live", published: "2026-12-29T09:00:00Z", event_date: "2026-12-29" },
      { title: "Old parliament bill from last week", outlet: "Wire", url: "https://example.org/old", published: "2026-12-20T09:00:00Z", event_date: "2026-12-20" },
    ],
    backfill: [],
  },
}, { now: Date.parse("2026-12-29T12:00:00Z"), fetchImpl: null });
assert.equal(liveOnly.ok, true);
assert.equal(liveOnly.live_annotated, 1);
assert.equal(liveOnly.backfill_pinned, 0);

for (const op of ["news_events_list", "news_backfill_status", "news_issues_list", "news_daily_run", "news_events_import"]) {
  assert.ok(FOURDMAP_OPS.includes(op), "FOURDMAP_OPS has " + op);
  assert.ok(LIVE_OPS["4dmap"].includes(op), "LIVE_OPS has " + op);
}
assert.equal(fraggateOpAccess("news_events_list").mutating, false);
assert.equal(fraggateOpAccess("news_backfill_status").mutating, false);
assert.equal(fraggateOpAccess("news_issues_list").mutating, false);
assert.equal(fraggateOpAccess("news_daily_run").mutating, true);
assert.equal(fraggateOpAccess("news_events_import").mutating, true);

const doorRegistry = buildRegistry(PRODUCTS);
const doorEnv = { SESSION: memorySessionNamespace({}) };
async function door(args) {
  return fraggateCall(args, doorRegistry, doorRegistry.bySlug, doorEnv);
}
function doorBody(out) {
  return out && out.result && typeof out.result === "object" ? out.result : out;
}
const readDoor = await door({ slug: "4dmap", op: "news_events_list", payload: { limit: 5 } });
assert.notEqual(readDoor.code, MCP_CONFIRM_REQUIRED);
assert.notEqual(doorBody(readDoor).code, MCP_CONFIRM_REQUIRED);
const writeDoor = await door({ slug: "4dmap", op: "news_daily_run", payload: {} });
assert.equal(writeDoor.code === MCP_CONFIRM_REQUIRED || doorBody(writeDoor).code === MCP_CONFIRM_REQUIRED || (writeDoor.result && writeDoor.result.structuredContent && writeDoor.result.structuredContent.code === MCP_CONFIRM_REQUIRED) || writeDoor.refused === true, true, JSON.stringify(writeDoor).slice(0, 400));
const writeImport = await door({ slug: "4dmap", op: "news_events_import", payload: { events: [] } });
assert.equal(writeImport.code === MCP_CONFIRM_REQUIRED || doorBody(writeImport).code === MCP_CONFIRM_REQUIRED || writeImport.refused === true, true, JSON.stringify(writeImport).slice(0, 400));

const unbound = await runFourdmap("news_events_list", { limit: 5 }, null, {});
assert.equal(unbound.code, "AZNEWS-STORE-UNBOUND");
const unboundWrite = await runFourdmap("news_daily_run", { persist_confirmed: true }, null, {});
assert.equal(unboundWrite.code, "AZNEWS-STORE-UNBOUND");
const noConfirm = await runFourdmap("news_daily_run", {}, null, {});
assert.equal(noConfirm.code, "MCP-CONFIRM-REQUIRED");

const mapRepo = memoryRepo();
const batch = await openBatch(mapRepo);
const bridgeRow = await batch.add("news_bridge", {
  kind: "news-bridge",
  spec: DAILY_SPEC,
  event_id: golden,
  impact: 5,
  geo: { lat: "35.6762", lon: "139.6503" },
});
jcsCanonicalize(bridgeRow.doc);
const cross = await appendCrossLatticeRow(mapRepo, batch, {
  source_surface: "runtime",
  source_chain: "azrt-dual-lattice-1.0",
  source_seq: String(bridgeRow.seq),
  card_h: null,
  receipt_h: null,
  document_hash: bridgeRow.lattice.document_hash,
  runtime_primary: bridgeRow.lattice.primary,
  runtime_secondary: bridgeRow.lattice.secondary,
  recorded_at: "2026-12-29T12:00:00Z",
});
await batch.commit();
assert.equal(cross.spec, CROSS_SPEC);
const verified = await hashCrossLattice(cross.core);
assert.equal(verified.h, cross.h);
assert.equal(cross.core.schema, "4dm.cross_lattice.v1");
assert.equal(Object.keys(cross.core).sort().join(","), "card_h,document_hash,prev_cross,receipt_h,recorded_at,runtime_primary,runtime_secondary,schema,source_chain,source_seq,source_surface");

const receiptGolden = await goldenReceipt();
assert.equal(receiptGolden.h, GOLDEN_RECEIPT_H);
const standalone = await standaloneGoldenCrossLattice();
assert.equal(standalone.h, STANDALONE_GOLDEN_H);
assert.equal(standalone.match, true);

for (const proto of ["constructor", "toString", "__proto__"]) {
  const classified = classifyImpact({ title: proto, corroborating_outlets: 0 });
  assert.equal(Number.isInteger(classified.impact), true);
}

const pageSrc = readFileSync(new URL("../src/aznews-page.js", import.meta.url), "utf8");
assert.match(pageSrc, /\(e\.categories\|\|\[\]\)\.map\(esc\)\.join\(', '\)/);
assert.match(pageSrc, /\(i\.categories\|\|\[\]\)\.map\(esc\)\.join\(', '\)/);
assert.match(pageSrc, /esc\(e\.impact_label\)/);
assert.match(pageSrc, /esc\(e\.event_date\)/);
assert.match(pageSrc, /esc\(e\.title/);
assert.match(pageSrc, /esc\(e\.event_id\)/);

const xssCat = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), categories: ["<img src=x onerror=alert(1)>"] }] });
assert.equal(xssCat.ok, false);
assert.equal(xssCat.code, "AZNEWS-CATEGORY");
const catNum = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), categories: 5 }] });
assert.equal(catNum.code, "AZNEWS-CATEGORY");
const geoBad = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), geo: "bad" }] });
assert.equal(geoBad.code, "AZNEWS-GEO");
const geoSvg = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), geo: { lat: "<svg onload=alert(1)>", lon: "1" } }] });
assert.equal(geoSvg.code, "AZNEWS-GEO");
const leakKey = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), legal_name: "x" }] });
assert.equal(leakKey.code, "IDENTITY_LEAK");
const leakPhrase = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), title: "Report mentions home address downtown", canonical_title_norm: canonicalTitleNorm("Report mentions home address downtown") }] });
assert.equal(leakPhrase.code, "IDENTITY_LEAK");
const badTitle = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), title: "Different title entirely" }] });
assert.equal(badTitle.code, "AZNEWS-EVENT");
const badLabel = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), impact_label: "global" }] });
assert.equal(badLabel.code, "AZNEWS-IMPACT");
const outDate = "2026-12-01";
const outId = await mintEventId({ event_date: outDate, canonical_title_norm: built.canonical_title_norm, primary_source: built.primary_source });
const outWindow = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), event_date: outDate, event_id: outId }] });
assert.equal(outWindow.code, "AZNEWS-WINDOW");
const extraKey = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), unexpected: true }] });
assert.equal(extraKey.code, "AZNEWS-ITEM");
const liveWeek = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), window: { ...built.window, week: 1 } }] });
assert.equal(liveWeek.code, "AZNEWS-WINDOW");
const backfillBuilt = await buildEventRow({
  title: "Tokyo Japan earthquake damages parliament district",
  event_date: "2026-12-22",
  origin: "backfill",
  week: 1,
  anchor: "2026-12-29",
  sources: [{ outlet: "Reuters", url: "https://example.org/backfill", title: "Tokyo Japan earthquake damages parliament district", published: "2026-12-22T12:00:00Z" }],
  recorded_at: "2026-12-22T15:00:00Z",
});
assert.equal(backfillBuilt.origin, "backfill");
assert.ok(backfillBuilt.window.week >= 1);
const backfillWeek0 = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(backfillBuilt), window: { ...backfillBuilt.window, week: 0 } }] });
assert.equal(backfillWeek0.code, "AZNEWS-WINDOW");
assert.equal(canonicalTitleNorm("国会通过国家预算"), "国会通过国家预算");
assert.equal(canonicalTitleNorm("हिन्दी समाचार"), "हिन्दी समाचार");
assert.equal(canonicalTitleNorm("Café society election"), "café society election");
assert.equal(canonicalTitleNorm("Parliament passes national budget"), "parliament passes national budget");
const hindiNorm = canonicalTitleNorm("हिन्दी समाचार");
const hindiEventId = await mintEventId({
  event_date: "2026-12-22",
  canonical_title_norm: hindiNorm,
  primary_source: "reuters",
});
assert.match(hindiEventId, /^ev-[a-f0-9]{16}$/);
const hindi = await buildEventRow({
  title: "हिन्दी समाचार",
  event_date: "2026-12-22",
  primary_source: "reuters",
  origin: "live",
  sources: [{ outlet: "Reuters", url: "https://example.org/hindi", title: "हिन्दी समाचार", published: "2026-12-22T12:00:00Z" }],
  recorded_at: "2026-12-22T15:00:00Z",
});
assert.equal(hindi.canonical_title_norm, "हिन्दी समाचार");
assert.equal(hindi.event_id, hindiEventId);
const unicode = await buildEventRow({
  title: "国会通过国家预算",
  event_date: "2026-12-22",
  primary_source: "reuters",
  origin: "live",
  sources: [{ outlet: "Reuters", url: "https://example.org/unicode", title: "国会通过国家预算", published: "2026-12-22T12:00:00Z" }],
  recorded_at: "2026-12-22T15:00:00Z",
});
assert.equal(unicode.canonical_title_norm, "国会通过国家预算");
assert.match(unicode.event_id, /^ev-[a-f0-9]{16}$/);
const multi = await buildEventRow({
  title: GOLDEN_EVENT_INPUT.title,
  event_date: GOLDEN_EVENT_INPUT.event_date,
  primary_source: "bbc",
  origin: "live",
  sources: [
    { outlet: "Reuters", url: "https://example.org/a", title: GOLDEN_EVENT_INPUT.title, published: "2026-12-22T12:00:00Z" },
    { outlet: "BBC", url: "https://example.org/b", title: GOLDEN_EVENT_INPUT.title, published: "2026-12-22T13:00:00Z" },
  ],
  recorded_at: "2026-12-22T15:00:00Z",
});
assert.equal(multi.primary_source, "bbc");
const listedAfter = await readDaily(repo, "news_events_list", { limit: 50 });
assert.ok(listedAfter.events.every((e) => e.title && e.kind !== "news_hist_pin"));
assert.equal(listedAfter.events.filter((e) => e.event_id === built.event_id).length, 1);
const histPins = [];
const weekStarts = (status.news_daily && status.news_daily.weeks_committed) || [];
for (const start of weekStarts) {
  const idx = (await repo.metaGet("news_week:" + start)) || [];
  for (const seq of idx) {
    const row = await repo.rowGet(seq);
    if (row && row.kind === "news_hist_pin") histPins.push(row);
  }
}
assert.ok(histPins.length >= 1, "daily backfill writes news_hist_pin rows");
assert.equal(listedAfter.events.some((e) => histPins.some((p) => p.seq === e.seq)), false);
const malformedRepo = memoryRepo();
const malBatch = await openBatch(malformedRepo);
const malRow = await malBatch.add("news_annotation", { ...publicEvent(built), categories: 5, event_id: built.event_id });
malBatch.meta.idx_news_events = [malRow.seq];
await malBatch.commit();
const malformedList = await readDaily(malformedRepo, "news_events_list", { limit: 20 });
assert.equal(malformedList.ok, true);
assert.equal(malformedList.events.length, 0);
const malformedRun = await runNewsDaily(malformedRepo, {
  persist_confirmed: true,
  today: "2026-12-29",
  fixture: { live: [], backfill: [] },
}, { now: Date.parse("2026-12-29T12:00:00Z"), fetchImpl: null });
assert.equal(malformedRun.ok, true);
const longTitle = "A".repeat(TITLE_MAX + 1);
const tooLong = await importNewsEvents(repo, { persist_confirmed: true, events: [{ ...publicEvent(built), title: longTitle, canonical_title_norm: canonicalTitleNorm(longTitle) }] });
assert.equal(tooLong.ok, false);
const storeSrc = readFileSync(new URL("../src/engines/4dmap/aznews-daily-store.js", import.meta.url), "utf8");
assert.equal(storeSrc.includes("weekIdx.slice(-500)"), false);
assert.equal(storeSrc.includes("idx.slice(-500)"), false);
const internalBypass = await runNewsDaily(memoryRepo(), { internal: true, today: "2026-12-29" }, { now: Date.parse("2026-12-29T12:00:00Z") });
assert.equal(internalBypass.code, "MCP-CONFIRM-REQUIRED");
const { aznewsPageHtml } = await import("../src/aznews-page.js");
assert.match(aznewsPageHtml(), /\(e\.categories\|\|\[\]\)\.map\(esc\)/);

console.log(JSON.stringify({
  ok: true,
  spec: DAILY_SPEC,
  golden_event_id: standaloneGoldenEventId,
  runtime_fixture_event_id: golden,
  classifier_version: CLASSIFIER_VERSION,
  domains: PATTERN_MESH_DOMAINS,
  receipt_h: GOLDEN_RECEIPT_H,
  standalone_cross_h: STANDALONE_GOLDEN_H,
  hindi_event_id: hindiEventId,
}));
