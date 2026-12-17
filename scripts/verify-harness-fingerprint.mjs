/**
 * RIB-071 / AZRT-HARNESS-FINGERPRINT-1.0.
 * Shape-only stamps stay not_recomputed. verified requires a recompute.
 * Source mutants m1, m4, m16, m17, A6, A7, p2-total-to-checked, p2-recomputed-gt0, p2-total-stamped-only, and A18 are loaded from edited source. Survivors: 0 of that listed set. Not LIVE.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { CAP7_LOCKS, PAID_SATELLITE_HELD } from "../src/qnm-honesty.js";
import { BUILD_BUNDLE_DIGEST } from "../src/build-bundle-digest.js";
import * as realMod from "../src/harness-fingerprint.js";
import {
  HARNESS_FINGERPRINT_LIVE,
  HARNESS_FIELD_LABELS,
  STORED_MAX,
  checkHarnessFingerprints,
  diffHarnessFingerprints,
  harnessDiffFromBody,
  harnessFingerprint,
  hashSystemPrompt,
  hashToolSchema,
  resetHarnessInputs,
  setHarnessInputs,
} from "../src/harness-fingerprint.js";
import { appendLedger, currentLedger, resetLedger, verifyLedger } from "../src/fraggate/ledger.js";
import {
  appendReceipt,
  canonicalize,
  newSessionId,
  openSession,
  sha256Hex,
  verifyChainStrict,
} from "../src/session-core.js";

let n = 0;
const HEX = /^[a-f0-9]{64}$/;
const now = "2026-12-10T00:00:00.000Z";
const PROMPT = "MCP initialize instructions for this test.";
const toolsPlain = [{ name: "search", description: "Look up a paper.", inputSchema: { type: "object", properties: { q: { type: "string" } } } }];
const toolsFormatted = [{ name: "search", description: "Look up a paper.\n", inputSchema: { type: "object", properties: { q: { type: "string" } } } }];
function swapKeyOrder(value) {
  if (Array.isArray(value)) return value.map(swapKeyOrder);
  if (value && typeof value === "object") {
    const out = {};
    for (const key of Object.keys(value).reverse()) out[key] = swapKeyOrder(value[key]);
    return out;
  }
  return value;
}
const textA = JSON.stringify(toolsPlain);
const textB = JSON.stringify(swapKeyOrder(toolsPlain));

function noFlags(body, label) {
  const keys = Object.keys(body || {});
  for (const key of ["hash_linked", "sealed", "tamper_evident"]) {
    assert.equal(keys.includes(key), false, label + " " + key);
  }
}

function session() {
  return openSession({ id: newSessionId(), now, version: "2.0.0-rc1", source: "test" });
}

function arm(extra = {}) {
  setHarnessInputs({
    system_prompt: PROMPT,
    tool_schema: toolsPlain,
    harness_version: "2.0.0-rc1",
    model_id: "local-core",
    retain: true,
    ...extra,
  });
}

assert.equal(HARNESS_FINGERPRINT_LIVE, false);
assert.equal(HARNESS_FIELD_LABELS.system_prompt_hash_of, "mcp-initialize-instructions");
assert.equal(HARNESS_FIELD_LABELS.model_id, "self-reported");
assert.equal(HARNESS_FIELD_LABELS.prod_harness_stored, false);
assert.equal(HARNESS_FIELD_LABELS.prod_retain, false);
assert.equal(CAP7_LOCKS.cap7_public_icann, false);
assert.equal(PAID_SATELLITE_HELD.held, true);
assert.equal(PAID_SATELLITE_HELD.live, false);
n++;

const paper = readFileSync(new URL("../docs/designs/AZRT-HARNESS-FINGERPRINT-1.0.md", import.meta.url), "utf8");
assert.match(paper, /mcp-initialize-instructions/);
assert.match(paper, /Not an LLM prompt/);
assert.match(paper, /self-reported/);
assert.match(paper, /not_recomputed/);
assert.match(paper, /recomputed_match/);
assert.match(paper, /Production `model_id` on the fingerprint is null/);
assert.match(paper, /2026-12-10: `session-do\.js` does not register harness inputs, so production Durable Object session receipts are unstamped/);
assert.match(paper, /With no `harness_stored` the status stays `not_recomputed`/);
const additive = readFileSync(new URL("../src/session-core.js", import.meta.url), "utf8");
assert.match(additive, /not caller additive fields/);
assert.doesNotMatch(additive.slice(additive.indexOf("ADDITIVE_RECEIPT_FIELDS"), additive.indexOf("export function additiveReceiptFields")), /"harness_label"/);
assert.match(paper, /two digests differ/);
assert.match(paper, /Production receipts carry no `harness_stored`|production receipts carry no `harness_stored`/);
assert.match(paper, /Not LIVE|not LIVE/);
n++;

assert.notEqual(textA, textB);
assert.equal(await hashToolSchema(textA), await hashToolSchema(textB));
assert.equal(await hashToolSchema(toolsPlain), await hashToolSchema(textA));
assert.notEqual(await hashToolSchema(toolsPlain), await hashToolSchema(toolsFormatted));
n++;

const liveObj = { name: "search", description: "Look up a paper." };
const h1 = (await harnessFingerprint({ system_prompt: PROMPT, tool_schema: liveObj, harness_version: "2.0.0-rc1" })).tool_schema_hash;
liveObj.description = "Look up a paper.\n";
const h2 = (await harnessFingerprint({ system_prompt: PROMPT, tool_schema: liveObj, harness_version: "2.0.0-rc1" })).tool_schema_hash;
const h3 = (await harnessFingerprint({
  system_prompt: PROMPT,
  tool_schema: { description: "Look up a paper.", name: "search" },
  harness_version: "2.0.0-rc1",
})).tool_schema_hash;
assert.notEqual(h1, h2);
assert.equal(h1, h3);
n++;

resetHarnessInputs();
assert.equal(setHarnessInputs({ system_prompt: "", tool_schema: [] }).armed, false);
const bare = session();
const unstamped = await appendReceipt(bare, "open", {}, now, { model_id: "spoof-model" });
assert.equal(unstamped.harness_fingerprint, undefined);
assert.equal(unstamped.harness_stored, undefined);
assert.equal(JSON.stringify(unstamped).includes("spoof-model") ? unstamped.harness_fingerprint : undefined, undefined);
resetLedger();
await appendLedger({ asked: true, refused: false, code: "FG-OK", name: "Memory", op: "observe", model_id: "spoof-model" });
assert.equal(currentLedger().entries[0].harness_fingerprint, undefined);
const uninit = await checkHarnessFingerprints(bare.receipts);
assert.equal(uninit.status, "not_checked");
assert.equal(uninit.recomputed, 0);
assert.notEqual(uninit.status, "verified");
n++;

arm();
const s1 = session();
const left = await appendReceipt(s1, "open", { note: "left" }, now);
assert.match(left.harness_fingerprint.system_prompt_hash, HEX);
assert.match(left.harness_fingerprint.tool_schema_hash, HEX);
assert.equal(left.harness_fingerprint.model_id, "local-core");
assert.equal(left.harness_label.system_prompt_hash_of, "mcp-initialize-instructions");
assert.equal(left.harness_label.model_id, "self-reported");
assert.equal(left.harness_label.live, false);
assert.equal(JSON.stringify(left.harness_fingerprint).includes(PROMPT), false);
assert.equal(left.harness_stored.system_prompt, PROMPT);
n++;

setHarnessInputs({
  system_prompt: PROMPT,
  tool_schema: toolsFormatted,
  harness_version: "2.0.0-rc1",
  model_id: "local-core",
  retain: true,
});
const right = await appendReceipt(s1, "policy", { note: "right" }, now);
const diff = diffHarnessFingerprints(left, right);
assert.equal(diff.ok, true);
assert.deepEqual(diff.changed, ["tool_schema_hash"]);
assert.equal(diff.fields.system_prompt_hash.changed, false);
noFlags(diff, "diff");
assert.equal(JSON.stringify(diff).includes(PROMPT), false);
n++;

setHarnessInputs({
  system_prompt: PROMPT,
  tool_schema: textB,
  harness_version: "2.0.0-rc1",
  model_id: "local-core",
  retain: true,
});
const reordered = await appendReceipt(s1, "close", { note: "reorder" }, now);
assert.deepEqual(diffHarnessFingerprints(left, reordered).changed, []);
const honest = await verifyChainStrict(s1.receipts);
assert.equal(honest.ok, true, JSON.stringify(honest.errors));
assert.equal(honest.harness_fingerprint.status, "recomputed_match");
assert.match(honest.harness_fingerprint.note, /self-consistent/);
assert.equal(honest.harness_fingerprint.recomputed, honest.harness_fingerprint.checked);
noFlags(honest.harness_fingerprint, "verify");
n++;

for (const bad of ["sk-live-secret", "a".repeat(32), "key_abc", "bearer-token", "  local-core", new String("local-core"), 42]) {
  const fp = await harnessFingerprint({
    system_prompt: PROMPT,
    tool_schema: toolsPlain,
    harness_version: "2.0.0-rc1",
    model_id: bad,
  });
  assert.equal(fp.model_id, null, String(bad));
}
n++;

setHarnessInputs({
  system_prompt: PROMPT,
  tool_schema: toolsPlain,
  harness_version: "2.0.0-rc1",
  model_id: "local-core",
  retain: false,
});
const sRetain = session();
const noStore = await appendReceipt(sRetain, "open", {}, now);
assert.equal(noStore.harness_stored, undefined);
const shapeOnly = await checkHarnessFingerprints(sRetain.receipts);
assert.equal(shapeOnly.status, "not_recomputed");
assert.equal(shapeOnly.recomputed, 0);
assert.equal(shapeOnly.ok, null);
assert.notEqual(shapeOnly.status, "verified");
assert.match(shapeOnly.note, /shape-only|Shape-only/);
assert.match(shapeOnly.note, /not_recomputed/);
n++;

const big = "M".repeat(16000);
assert.ok(big.length > STORED_MAX);
setHarnessInputs({
  system_prompt: big,
  tool_schema: toolsPlain,
  harness_version: "2.0.0-rc1",
  model_id: "local-core",
  retain: true,
});
const sBig = session();
const bigRow = await appendReceipt(sBig, "open", {}, now);
assert.equal(bigRow.harness_stored, undefined);
assert.equal(JSON.stringify(bigRow).includes(big), false);
const bigReport = await checkHarnessFingerprints([bigRow]);
assert.equal(bigReport.status, "not_recomputed");
assert.equal(bigReport.recomputed, 0);
assert.notEqual(bigReport.status, "verified");
n++;

const forged = {
  seq: 1,
  harness_fingerprint: { ...noStore.harness_fingerprint, tool_schema_hash: "ab".repeat(32) },
};
const forgedReport = await checkHarnessFingerprints([forged]);
assert.equal(forgedReport.status, "not_recomputed");
assert.equal(forgedReport.recomputed, 0);
assert.notEqual(forgedReport.status, "verified");
n++;

for (const stored of [{}, [], "schema", { system_prompt: PROMPT }, { tool_schema: toolsPlain }, null]) {
  if (stored == null) continue;
  const report = await checkHarnessFingerprints([{
    seq: 1,
    harness_fingerprint: left.harness_fingerprint,
    harness_stored: stored,
  }]);
  assert.equal(report.errors.some((e) => e.error === "HARNESS-FINGERPRINT-STORED-BAD"), true, JSON.stringify(stored));
  assert.notEqual(report.status, "verified");
  assert.equal(report.recomputed, 0);
}
n++;

const tampered = structuredClone(right);
tampered.harness_fingerprint = { ...tampered.harness_fingerprint, tool_schema_hash: "ab".repeat(32) };
const { hash: _drop, signature: _sig, ...unsigned } = tampered;
tampered.hash = await sha256Hex(canonicalize(unsigned));
const broken = await verifyChainStrict([left, tampered]);
assert.equal(broken.harness_fingerprint.status, "mismatch");
assert.equal(broken.errors.some((e) => e.error === "HARNESS-FINGERPRINT-MISMATCH"), true);
assert.notEqual(broken.harness_fingerprint.status, "recomputed_match");
n++;

const stripped = structuredClone(right);
delete stripped.harness_fingerprint;
delete stripped.harness_stored;
delete stripped.harness_label;
const { hash: _h2, signature: _s2, ...unsigned2 } = stripped;
stripped.hash = await sha256Hex(canonicalize(unsigned2));
const gap = await verifyChainStrict([left, stripped]);
assert.equal(gap.harness_fingerprint.status, "partial");
assert.notEqual(gap.harness_fingerprint.ok, true);
assert.equal(gap.ok === true && gap.harness_status === "recomputed_match", false);
assert.equal(gap.harness_advisory_count >= 1, true);
assert.ok(gap.harness_advisory.length <= gap.harness_advisory_cap);
assert.equal(gap.harness_advisory[0].code, "HARNESS-FINGERPRINT-ABSENT");
n++;

// A6: tamper a retain-mode stamp, then strip the stamp and harness_stored.
const a6 = structuredClone(right);
a6.harness_fingerprint = { ...a6.harness_fingerprint, tool_schema_hash: "cd".repeat(32) };
delete a6.harness_fingerprint;
delete a6.harness_stored;
delete a6.harness_label;
const { hash: _a6h, signature: _a6s, ...a6body } = a6;
a6.hash = await sha256Hex(canonicalize(a6body));
const a6v = await verifyChainStrict([left, a6]);
assert.equal(a6v.harness_status, "partial");
assert.equal(a6v.harness_ok, null);
assert.equal(a6v.ok === true && a6v.harness_status === "recomputed_match", false);
assert.ok(a6v.harness_advisory_count >= 1);
n++;

// A7: strip every stamp after the first.
const mid = structuredClone(right);
delete mid.harness_fingerprint;
delete mid.harness_stored;
delete mid.harness_label;
const { hash: _mh, signature: _ms, ...midBody } = mid;
mid.hash = await sha256Hex(canonicalize(midBody));
const tail = structuredClone(reordered);
delete tail.harness_fingerprint;
delete tail.harness_stored;
delete tail.harness_label;
tail.prev_hash = mid.hash;
tail.seq = 3;
const { hash: _th, signature: _ts, ...tailBody } = tail;
tail.hash = await sha256Hex(canonicalize(tailBody));
const a7v = await verifyChainStrict([left, mid, tail]);
assert.equal(a7v.harness_status, "partial");
assert.equal(a7v.harness_ok, null);
assert.equal(a7v.ok === true && a7v.harness_status === "recomputed_match", false);
assert.equal(a7v.harness_advisory_count, 2);
n++;

// A18: advisory count is full and the surfaced list is capped.
const many = [left];
for (let i = 0; i < 13; i++) {
  const row = structuredClone(right);
  delete row.harness_fingerprint;
  delete row.harness_stored;
  delete row.harness_label;
  row.seq = i + 2;
  many.push(row);
}
const a18 = await checkHarnessFingerprints(many);
const { harnessAdvisorySummary, HARNESS_ADVISORY_CAP } = await import("../src/harness-fingerprint.js");
assert.equal(a18.status, "partial");
assert.equal(a18.ok, null);
assert.equal(a18.advisory_count, 13);
assert.equal(a18.advisory.length, HARNESS_ADVISORY_CAP);
const a18sum = harnessAdvisorySummary(a18);
assert.equal(a18sum.harness_advisory_count, 13);
assert.equal(a18sum.harness_advisory.length, HARNESS_ADVISORY_CAP);
assert.equal(a18.advisory.length, HARNESS_ADVISORY_CAP);
assert.ok(HARNESS_ADVISORY_CAP < 13);
n++;

async function reseal(row) {
  const { hash: _h, signature: _s, ...body } = row;
  row.hash = await sha256Hex(canonicalize(body));
  return row;
}

// P2-1 (1): strip only the first row's stamp and harness_stored. Leading absence is not an advisory.
const lead = structuredClone(left);
delete lead.harness_fingerprint;
delete lead.harness_stored;
delete lead.harness_label;
await reseal(lead);
const follow = structuredClone(right);
follow.prev_hash = lead.hash;
follow.seq = 2;
await reseal(follow);
const leadReport = await verifyChainStrict([lead, follow]);
assert.equal(leadReport.harness_status, "partial");
assert.equal(leadReport.harness_ok, null);
assert.equal(leadReport.harness_advisory_count, 0);
assert.equal(leadReport.ok === true && leadReport.harness_status === "recomputed_match", false);
n++;

// P2-1 (2): every stamp stays; one row has no harness_stored.
const unstored = structuredClone(right);
delete unstored.harness_stored;
await reseal(unstored);
const dropStored = await verifyChainStrict([left, unstored]);
assert.equal(dropStored.harness_status, "partial");
assert.equal(dropStored.harness_ok, null);
assert.equal(dropStored.harness_advisory_count, 0);
n++;

// Legacy unstamped prefix is not an advisory, and it is not a full recompute.
const prefix = await checkHarnessFingerprints([{ seq: 1, event: "open" }, left, right]);
assert.equal(prefix.status, "partial");
assert.equal(prefix.ok, null);
assert.equal(prefix.advisory_count, 0);
const onlyLegacy = await checkHarnessFingerprints([{ seq: 1, event: "open" }, { seq: 2, event: "policy" }]);
assert.equal(onlyLegacy.status, "not_checked");
assert.equal(onlyLegacy.ok, null);
n++;

const reshuffled = structuredClone(right);
reshuffled.harness_stored = { ...reshuffled.harness_stored, tool_schema: swapKeyOrder(reshuffled.harness_stored.tool_schema) };
const { hash: _h3, signature: _s3, ...unsigned3 } = reshuffled;
reshuffled.hash = await sha256Hex(canonicalize(unsigned3));
const still = await checkHarnessFingerprints([left, reshuffled]);
assert.equal(still.errors.some((e) => e.error === "HARNESS-FINGERPRINT-MISMATCH"), false);
n++;

resetHarnessInputs();
const quiet = await appendReceipt(session(), "open", {}, now, {
  harness_fingerprint: {
    system_prompt_hash: "f".repeat(64),
    tool_schema_hash: "e".repeat(64),
    harness_version: "spoof",
    model_id: "spoof",
  },
  harness_stored: { system_prompt: "SECRET PROMPT TEXT", tool_schema: toolsPlain },
});
assert.equal(quiet.harness_fingerprint, undefined);
assert.equal(JSON.stringify(quiet).includes("SECRET PROMPT TEXT"), false);
n++;

const fixture = JSON.parse(readFileSync(new URL("../fixtures/session-receipt-chain.json", import.meta.url), "utf8"));
const old = await verifyChainStrict(fixture.receipts);
assert.equal(old.ok, true, JSON.stringify(old.errors));
assert.equal(old.harness_fingerprint.status, "not_checked");
n++;

const badHash = ["ab".repeat(32)];
const padded = " 2.0.0-rc1 ";
const badDiff = harnessDiffFromBody({
  left: { harness_fingerprint: { ...left.harness_fingerprint, system_prompt_hash: badHash, harness_version: padded } },
  right: left,
});
assert.equal(badDiff.status, 400);
assert.equal(badDiff.body.code, "HARNESS-DIFF-INPUT");
noFlags(badDiff.body, "400");
assert.equal(JSON.stringify(badDiff.body).includes(padded), false);
assert.equal(JSON.stringify(badDiff.body).includes(badHash[0]), false);
const keyDiff = diffHarnessFingerprints(
  { harness_fingerprint: { ...left.harness_fingerprint, model_id: "sk-live-secret" } },
  left,
);
assert.equal(keyDiff.ok, false);
assert.equal(JSON.stringify(keyDiff).includes("sk-live-secret"), false);
n++;

resetLedger();
arm({ retain: true });
await appendLedger({ asked: true, refused: false, code: "FG-OK", name: "Search", op: "run" });
await appendLedger({ asked: true, refused: false, code: "FG-OK", name: "Search", op: "run" });
const rows = currentLedger().entries;
assert.equal(rows[0].harness_fingerprint.model_id, "local-core");
const ledgerOk = await verifyLedger();
assert.equal(ledgerOk.ok, true, JSON.stringify(ledgerOk.harness_fingerprint));
assert.equal(ledgerOk.harness_fingerprint.status, "recomputed_match");
n++;

assert.equal(setHarnessInputs({ system_prompt: "   \n\t", tool_schema: toolsPlain }).armed, false);
assert.equal(setHarnessInputs({ system_prompt: PROMPT, tool_schema: [null] }).armed, false);
assert.equal(setHarnessInputs({ system_prompt: PROMPT, tool_schema: [[]] }).armed, false);
arm();
const variant = await appendReceipt(session(), "policy", {}, now, { Model_Id: "sneaky-model", modelId: "also-sneaky" });
assert.equal(variant.Model_Id, undefined);
assert.equal(variant.modelId, undefined);
assert.equal(variant.harness_fingerprint.model_id, "local-core");
const partialRow = await appendReceipt(session(), "policy", {}, now, { model_id: "only-id" });
assert.equal(partialRow.model_id, "only-id");
const partialCheck = await verifyChainStrict([partialRow]);
assert.equal(partialCheck.errors.some((e) => e.error === "MODEL-PROVENANCE-PARTIAL"), true);
const triple = await appendReceipt(session(), "policy", {}, now, {
  requested_alias: "fast",
  model_id: "gpt-4.1-2026-10-01",
  model_version: "2026-10-01",
});
assert.equal(triple.model_id, "gpt-4.1-2026-10-01");
assert.equal(triple.harness_fingerprint.model_id, "local-core");
assert.equal((await verifyChainStrict([triple])).errors.some((e) => e.error === "MODEL-PROVENANCE-PARTIAL"), false);
let deep = { name: "x" };
for (let i = 0; i < 40; i++) deep = { child: deep };
const deepReport = await checkHarnessFingerprints([{
  seq: 1,
  harness_fingerprint: left.harness_fingerprint,
  harness_stored: { system_prompt: PROMPT, tool_schema: deep },
}]);
assert.equal(deepReport.errors.some((e) => e.error === "HARNESS-FINGERPRINT-TOO-DEEP"), true);
assert.notEqual(deepReport.status, "recomputed_match");
n++;

resetLedger();
arm({ retain: false });
await appendLedger({ asked: true, refused: false, code: "FG-OK", name: "Armed", op: "run" });
resetHarnessInputs();
await appendLedger({ asked: true, refused: false, code: "FG-OK", name: "Cold", op: "run" });
const mixedLedger = await verifyLedger();
assert.equal(mixedLedger.ok, true, JSON.stringify(mixedLedger));
assert.equal(mixedLedger.harness_status, "not_recomputed");
assert.notEqual(mixedLedger.harness_ok, true);
assert.ok(mixedLedger.harness_advisory_count >= 1);
assert.ok(mixedLedger.harness_advisory.some((row) => row.code === "HARNESS-FINGERPRINT-ABSENT"));
assert.equal(mixedLedger.harness_fingerprint.errors.length, 0);
n++;

{
  const { RuntimeSession } = await import("../src/session-do.js");
  const { memoryChainWriterNamespace } = await import("../src/chainlock/writer-do.js");
  const { resetAnchorMemo, seedAnchorMemo } = await import("../src/anchor.js");
  const { newIssuerKey } = await import("../src/issuer-append.js");
  resetAnchorMemo();
  seedAnchorMemo("anchors", { ok: true, n: 0, entries: [] });
  const ISS = await newIssuerKey();
  const mem = new Map();
  const storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { mem.set(k, structuredClone(v)); }, setAlarm: async () => {}, deleteAlarm: async () => {} };
  const doEnv = { CHAINLOCK: memoryChainWriterNamespace({}) };
  const door = new RuntimeSession({ storage }, doEnv);
  const post = (action, body) => door.fetch(new Request("https://do/" + action, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) }));
  arm({ retain: false });
  const opened = await (await post("open", { id: newSessionId(), issuer_key_hash: ISS.key_hash })).json();
  assert.equal(opened.ok, true, JSON.stringify(opened));
  assert.ok(opened.receipt.harness_fingerprint);
  resetHarnessInputs();
  const pol = await (await post("policy", { allow_slugs: ["*"] })).json();
  assert.equal(pol.ok, true, JSON.stringify(pol));
  assert.equal(pol.receipt.harness_fingerprint, undefined);
  const listed = await (await door.fetch(new Request("https://do/receipts"))).json();
  const mixed = await verifyChainStrict(listed.receipts);
  assert.equal(mixed.ok, true, JSON.stringify(mixed.errors));
  assert.ok(mixed.harness_fingerprint.advisory.some((row) => row.code === "HARNESS-FINGERPRINT-ABSENT"));
  const paused = await (await post("pause", { issuer_key: ISS.key })).json();
  assert.equal(paused.ok, true, JSON.stringify(paused));
  const resumed = await post("resume", { issuer_key: ISS.key });
  const resumedBody = await resumed.json();
  assert.equal(resumed.status, 200, JSON.stringify(resumedBody));
  assert.notEqual(resumedBody.code, "RESUME-ANCHOR-MISMATCH");
  resetAnchorMemo();
  n++;
}

const { default: worker } = await import("../src/index.js");
const http = await worker.fetch(
  new Request("https://rt.example/v1/harness/diff", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ left, right }),
  }),
  {},
);
assert.equal(http.status, 200);
const httpBody = await http.json();
assert.deepEqual(httpBody.changed, ["tool_schema_hash"]);
noFlags(httpBody, "http");
assert.equal(JSON.stringify(httpBody).includes(PROMPT), false);
const { requestLimitKind } = await import("../src/request-limits.js");
assert.equal(requestLimitKind("/v1/harness/diff", "POST"), "harness_diff");
assert.equal(requestLimitKind("/v1/harness/diff", "GET"), null);
const limited = { __aziel_rate_limits: { harness_diff: 1 } };
const diffReq = () => worker.fetch(new Request("https://rt.example/v1/harness/diff", {
  method: "POST",
  headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0", "CF-Connecting-IP": "203.0.113.80" },
  body: JSON.stringify({ left, right }),
}), limited);
const firstDiff = await diffReq();
assert.notEqual(firstDiff.status, 429);
const secondDiff = await diffReq();
assert.equal(secondDiff.status, 429);
assert.equal((await secondDiff.json()).scope, "harness_diff");
n++;
const spec = await (await worker.fetch(new Request("https://rt.example/openapi.json"), {})).json();
assert.equal(spec.paths["/v1/harness/diff"].post.operationId, "runtime_harness_diff");
assert.match(spec.paths["/v1/harness/diff"].post.summary, /Not LIVE/);
assert.match(JSON.stringify(spec.components.schemas.SessionReceipt.properties.harness_fingerprint), /MCP initialize instructions/);
assert.match(JSON.stringify(spec.components.schemas.SessionReceipt.properties.harness_fingerprint), /self-reported/);
assert.match(JSON.stringify(spec.components.schemas.SessionReceipt.properties.harness_fingerprint), /do not carry harness_stored/);
assert.match(JSON.stringify(spec.components.schemas.SessionReceipt.properties.harness_fingerprint), /null in production/);
assert.match(JSON.stringify(spec.components.schemas.SessionReceipt.properties.harness_fingerprint), /recomputed_match/);
n++;

resetHarnessInputs();
resetLedger();
const mcp = (body) => worker.fetch(new Request("https://rt.example/mcp", {
  method: "POST",
  headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0" },
  body: JSON.stringify(body),
}), {});
const initBody = await (await mcp({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "rib071", version: "1" } } })).json();
const instructions = initBody.result.instructions;
assert.equal(typeof instructions, "string");
assert.ok(instructions.length > STORED_MAX);
const listBody = await (await mcp({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} })).json();
const tools = listBody.result.tools;
const { currentHarnessInputs } = await import("../src/harness-fingerprint.js");
const { schemaHashOf } = await import("../src/receipt-guard.js");
const inputs = currentHarnessInputs();
assert.equal(inputs.armed, true);
assert.equal(inputs.retain, false);
assert.equal(inputs.model_id, null);
assert.equal(inputs.system_prompt, instructions);
assert.equal(inputs.harness_version, "2.0.0-rc1");
const indexSrc = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const armAt = indexSrc.indexOf("setHarnessInputs({");
const armBlock = indexSrc.slice(armAt, armAt + 400);
assert.match(armBlock, /mcpInitializeInstructions\(env \|\| \{\}\)/);
assert.match(armBlock, /tool_schema: tools/);
assert.match(armBlock, /harness_version: RUNTIME_VERSION/);
assert.match(armBlock, /retain: false/);
const sessionDo = readFileSync(new URL("../src/session-do.js", import.meta.url), "utf8");
assert.equal(sessionDo.includes("setHarnessInputs"), false);
const pin = listBody.result._meta["aziel/schema_hash"];
assert.equal(pin, await schemaHashOf(tools));
const toolHash = await hashToolSchema(tools);
assert.notEqual(pin, toolHash, "schema_hash wraps the pin spec; tool_schema_hash is the tools array");
await appendLedger({ asked: true, refused: false, code: "FG-OK", name: "Wire", op: "list" });
const wired = currentLedger().entries.at(-1);
assert.equal(wired.harness_fingerprint.system_prompt_hash, await hashSystemPrompt(instructions));
assert.equal(wired.harness_fingerprint.tool_schema_hash, toolHash);
assert.equal(wired.harness_fingerprint.model_id, null);
assert.equal(wired.harness_stored, undefined);
const consumed = await verifyLedger();
assert.equal(consumed.ok, true, JSON.stringify(consumed.harness_fingerprint));
assert.ok(consumed.harness_fingerprint.checked >= 1);
assert.equal(consumed.harness_fingerprint.status, "not_recomputed");
await appendLedger({
  asked: true,
  refused: false,
  code: "FG-OK",
  name: "Wire",
  op: "triple",
  requested_alias: "fast",
  model_id: "gpt-4.1-2026-10-01",
  model_version: "2026-10-01",
});
const tripled = currentLedger().entries.at(-1);
assert.equal(tripled.model_id, "gpt-4.1-2026-10-01");
assert.equal(tripled.requested_alias, "fast");
assert.equal(tripled.harness_fingerprint.model_id, null);
const tripleLedger = await verifyLedger();
assert.equal(tripleLedger.ok, true, JSON.stringify(tripleLedger.model_provenance || tripleLedger));
n++;

resetHarnessInputs();
resetLedger();
const observed = await worker.fetch(
  new Request("https://rt.example/v1/memory/observe", {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0" },
    body: JSON.stringify({ subject: "fresh-isolate", fact: "no harness stamp", confirm: true }),
  }),
  {},
);
assert.equal(observed.status < 500, true, "observe status " + observed.status);
const observedRows = currentLedger().entries;
assert.ok(observedRows.length >= 1, "fresh observe wrote a ledger row");
for (const row of observedRows) {
  assert.equal(row.harness_fingerprint, undefined);
  assert.equal(row.harness_stored, undefined);
}
n++;

const SOURCE = new URL("../src/harness-fingerprint.js", import.meta.url);
const SESSION = fileURLToPath(new URL("../src/session-core.js", import.meta.url));

async function loadMutant(id, mutate) {
  let text = readFileSync(SOURCE, "utf8");
  text = text.replace(
    'import { canonicalize, sha256Hex } from "./session-core.js";',
    `import { canonicalize, sha256Hex } from ${JSON.stringify(SESSION)};`,
  );
  const next = mutate(text);
  assert.notEqual(next, text, id + " did not edit the source");
  const dir = mkdtempSync(join(tmpdir(), "hf-mut-"));
  const file = join(dir, id + ".js");
  writeFileSync(file, next);
  const mod = await import(pathToFileURL(file).href + "?id=" + id);
  return { mod, dir };
}

async function kill(id, mutate, probe) {
  assert.equal(await probe(realMod), true, id + " real");
  const loaded = await loadMutant(id, mutate);
  let killed = false;
  try {
    killed = (await probe(loaded.mod)) !== true;
  } catch {
    killed = true;
  }
  rmSync(loaded.dir, { recursive: true, force: true });
  return killed;
}

const mutants = [];
mutants.push({
  id: "m1",
  killed: await kill(
    "m1",
    (text) => text.replace(
      'if (again.system_prompt_hash !== fp.system_prompt_hash) changed.push("system_prompt_hash");',
      "if (false && again.system_prompt_hash !== fp.system_prompt_hash) changed.push(\"system_prompt_hash\");",
    ),
    async (mod) => {
      const fp = await mod.harnessFingerprint({
        system_prompt: "one",
        tool_schema: [{ name: "search" }],
        harness_version: "2.0.0-rc1",
        model_id: null,
      });
      const report = await mod.checkHarnessFingerprints([{
        seq: 1,
        harness_fingerprint: fp,
        harness_stored: { system_prompt: "two", tool_schema: [{ name: "search" }] },
      }]);
      return report.errors.some((e) => e.error === "HARNESS-FINGERPRINT-MISMATCH" && (e.changed || []).includes("system_prompt_hash"));
    },
  ),
});
mutants.push({
  id: "m4",
  killed: await kill(
    "m4",
    (text) => text.replace(
      "function shapeOk(fp) {\n  return fingerprintShape(fp);\n}",
      "function shapeOk(fp) {\n  return true;\n}",
    ),
    async (mod) => {
      const report = await mod.checkHarnessFingerprints([{
        seq: 1,
        harness_fingerprint: {
          system_prompt_hash: "nope",
          tool_schema_hash: "ab".repeat(32),
          harness_version: "2.0.0-rc1",
          model_id: null,
        },
      }]);
      return report.errors.some((e) => e.error === "HARNESS-FINGERPRINT-MALFORMED");
    },
  ),
});
mutants.push({
  id: "m16",
  killed: await kill(
    "m16",
    (text) => text.replace("if (!text || text.length > STORED_MAX) return null;", "if (!text) return null;"),
    async (mod) => {
      mod.resetHarnessInputs();
      mod.setHarnessInputs({
        system_prompt: "m".repeat(3000),
        tool_schema: [{ name: "search" }],
        harness_version: "2.0.0-rc1",
        model_id: "local-core",
        retain: true,
      });
      const partial = {};
      await mod.attachHarnessFingerprint(partial, { harness_version: "2.0.0-rc1" });
      return partial.harness_stored == null;
    },
  ),
});
mutants.push({
  id: "m17",
  killed: await kill(
    "m17",
    (text) => text.replace(
      'export function cleanModel(value) {\n  if (typeof value !== "string") return null;',
      'export function cleanModel(value) {\n  if (value == null || value === "") return null;\n  value = String(value);',
    ),
    async (mod) => {
      const fp = await mod.harnessFingerprint({
        system_prompt: "mcp",
        tool_schema: [{ name: "search" }],
        harness_version: "2.0.0-rc1",
        model_id: new String("local-core"),
      });
      return fp.model_id === null;
    },
  ),
});
async function probeLedger(mod) {
  resetHarnessInputs();
  setHarnessInputs({
    system_prompt: "ledger-mutant",
    tool_schema: [{ name: "search" }],
    harness_version: "2.0.0-rc1",
    model_id: "local-core",
    retain: true,
  });
  mod.resetLedger();
  await mod.appendLedger({ asked: true, refused: false, code: "FG-OK", name: "A", op: "run" });
  await mod.appendLedger({ asked: true, refused: false, code: "FG-OK", name: "B", op: "run" });
  const rows = mod.currentLedger().entries;
  const forged = structuredClone(rows[1]);
  forged.harness_fingerprint = { ...forged.harness_fingerprint, tool_schema_hash: "ab".repeat(32) };
  const { hash: _h, idemp: _i, ...body } = forged;
  forged.hash = await sha256Hex(canonicalize(body));
  const verdict = await mod.verifyLedger({ ...mod.currentLedger(), entries: [rows[0], forged] });
  return verdict.ok === false && verdict.harness_fingerprint && verdict.harness_fingerprint.status === "mismatch";
}

async function killLedger(id, mutate) {
  const srcUrl = new URL("../src/fraggate/ledger.js", import.meta.url);
  let text = readFileSync(srcUrl, "utf8");
  const base = pathToFileURL(fileURLToPath(new URL("../src/fraggate/", import.meta.url))).href;
  const rewrite = (rel) => fileURLToPath(new URL(rel, base));
  text = text.replace(/from "(\.[^"]+)"/g, (_, rel) => `from ${JSON.stringify(rewrite(rel))}`);
  text = text.replace(/import\("(\.[^"]+)"\)/g, (_, rel) => `import(${JSON.stringify(rewrite(rel))})`);
  const next = mutate(text);
  assert.notEqual(next, text, id + " did not edit the source");
  assert.equal(await probeLedger({ resetLedger, appendLedger, currentLedger, verifyLedger }), true, id + " real ledger did not fail the tamper");
  const dir = mkdtempSync(join(tmpdir(), "hf-led-"));
  const file = join(dir, id + ".js");
  writeFileSync(file, next);
  const mod = await import(pathToFileURL(file).href + "?id=" + id);
  let killed = false;
  try {
    killed = !(await probeLedger(mod));
  } catch {
    killed = true;
  }
  rmSync(dir, { recursive: true, force: true });
  return killed;
}

mutants.push({
  id: "A6",
  killed: await kill(
    "A6",
    (text) => text.replace(
      "function hashShape(value) {\n  return typeof value === \"string\" && HASH.test(value);\n}",
      "function hashShape(value) {\n  return HASH.test(value);\n}",
    ),
    async (mod) => mod.fingerprintShape({
      system_prompt_hash: ["ab".repeat(32)],
      tool_schema_hash: "cd".repeat(32),
      harness_version: "2.0.0-rc1",
      model_id: null,
    }) === false,
  ),
});
mutants.push({
  id: "A7",
  killed: await kill(
    "A7",
    (text) => text.replace(
      "function versionShape(value) {\n  return typeof value === \"string\" && value === value.trim() && VERSION_RE.test(value);\n}",
      "function versionShape(value) {\n  return typeof value === \"string\" && VERSION_RE.test(String(value).trim());\n}",
    ),
    async (mod) => mod.diffHarnessFingerprints(
      { harness_fingerprint: { system_prompt_hash: "ab".repeat(32), tool_schema_hash: "cd".repeat(32), harness_version: " 2.0.0-rc1 ", model_id: null } },
      { harness_fingerprint: { system_prompt_hash: "ab".repeat(32), tool_schema_hash: "cd".repeat(32), harness_version: "2.0.0-rc1", model_id: null } },
    ).ok === false,
  ),
});
mutants.push({
  id: "p2-total-to-checked",
  killed: await kill(
    "p2-total-to-checked",
    (text) => text.replace("recomputed === total", "recomputed === checked"),
    async (mod) => {
      const fp = await mod.harnessFingerprint({ system_prompt: "one", tool_schema: [{ name: "search" }], harness_version: "2.0.0-rc1", model_id: null });
      const stored = { system_prompt: "one", tool_schema: [{ name: "search" }] };
      const report = await mod.checkHarnessFingerprints([
        { seq: 1, event: "open" },
        { seq: 2, harness_fingerprint: fp, harness_stored: stored },
      ]);
      return report.status === "partial" && report.ok === null && report.advisory_count === 0;
    },
  ),
});
mutants.push({
  id: "p2-recomputed-gt0",
  killed: await kill(
    "p2-recomputed-gt0",
    (text) => text.replace('else if (recomputed > 0) status = "partial";', 'else if (recomputed > 0) status = "recomputed_match";'),
    async (mod) => {
      const fp = await mod.harnessFingerprint({ system_prompt: "one", tool_schema: [{ name: "search" }], harness_version: "2.0.0-rc1", model_id: null });
      const report = await mod.checkHarnessFingerprints([
        { seq: 1, harness_fingerprint: fp, harness_stored: { system_prompt: "one", tool_schema: [{ name: "search" }] } },
        { seq: 2, harness_fingerprint: fp },
      ]);
      return report.status === "partial" && report.ok === null;
    },
  ),
});
mutants.push({
  id: "p2-total-stamped-only",
  killed: await kill(
    "p2-total-stamped-only",
    (text) => text.replace(
      'const total = list.filter((rec) => rec && typeof rec === "object").length;',
      "const total = checked;",
    ),
    async (mod) => {
      const fp = await mod.harnessFingerprint({ system_prompt: "one", tool_schema: [{ name: "search" }], harness_version: "2.0.0-rc1", model_id: null });
      const report = await mod.checkHarnessFingerprints([
        { seq: 1, event: "open" },
        { seq: 2, harness_fingerprint: fp, harness_stored: { system_prompt: "one", tool_schema: [{ name: "search" }] } },
      ]);
      return report.status === "partial" && report.ok === null && report.advisory_count === 0;
    },
  ),
});
mutants.push({
  id: "A18",
  killed: await killLedger(
    "A18",
    (text) => text.replace(" && harness_fingerprint.ok !== false", ""),
  ),
});
n++;

const gate = readFileSync(new URL("../scripts/verify-audit-gate.mjs", import.meta.url), "utf8");
assert.match(gate, /function assertDropFails/);
assert.match(gate, /ANCHOR-AUDIT-FAIL/);
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const scripts = pkg.scripts["test:suite"].split(" && ").map((part) => part.trim()).filter(Boolean);
assert.ok(scripts.some((part) => part.includes("verify-harness-fingerprint.mjs")));
assert.ok(scripts.at(-1).includes("verify-audit-gate.mjs"));
const suiteDigest = await sha256Hex(canonicalize(scripts));
n++;

const alive = mutants.filter((row) => !row.killed).map((row) => row.id);
assert.deepEqual(alive, []);
const killed = mutants.length;
const survivors = 0;
const table = mutants.map((row) => row.id + ":" + (row.killed ? "killed" : "alive")).join(",");
console.log(
  `verify-harness-fingerprint: ${n} checks ok (RIB-071 / AZRT-HARNESS-FINGERPRINT-1.0; not LIVE); mutants=${killed}/${mutants.length} survivors=${survivors} ${table}; test:suite scripts=${scripts.length} digest=${suiteDigest}; bundle digest=${BUILD_BUNDLE_DIGEST}`,
);
