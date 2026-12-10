/**
 * RIB-071 / AZRT-HARNESS-FINGERPRINT-1.0.
 * Tool-text formatting changes tool_schema_hash and shows in the diff.
 * Key order does not. Tampering a hash that still matches the outer receipt hash
 * fails verify when the stored schema is present. Not LIVE.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CAP7_LOCKS, PAID_SATELLITE_HELD } from "../src/qnm-honesty.js";
import {
  HARNESS_FINGERPRINT_LIVE,
  checkHarnessFingerprints,
  diffHarnessFingerprints,
  harnessDiffFromBody,
  harnessFingerprint,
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
const PROMPT = "You are the harness. Answer from the tools.";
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
const textC = JSON.stringify(toolsFormatted);

assert.equal(HARNESS_FINGERPRINT_LIVE, false);
assert.equal(CAP7_LOCKS.cap7_public_icann, false);
assert.equal(CAP7_LOCKS.public_icann, false);
assert.equal(PAID_SATELLITE_HELD.held, true);
assert.equal(PAID_SATELLITE_HELD.live, false);
assert.equal(PAID_SATELLITE_HELD.purchased, false);
assert.equal(PAID_SATELLITE_HELD.spend, false);
n++;

assert.notEqual(textA, textB);
assert.equal(await hashToolSchema(textA), await hashToolSchema(textB));
assert.equal(await hashToolSchema(toolsPlain), await hashToolSchema(textA));
assert.notEqual(await hashToolSchema(textA), await hashToolSchema(textC));
assert.notEqual(await hashToolSchema(toolsPlain), await hashToolSchema(toolsFormatted));
n++;

const mutants = [];

async function mutantRawJson(text) {
  return sha256Hex(text);
}
const rawDiffers = (await mutantRawJson(textA)) !== (await mutantRawJson(textB));
const realSame = (await hashToolSchema(textA)) === (await hashToolSchema(textB));
assert.equal(rawDiffers, true);
assert.equal(realSame, true);
mutants.push({ id: "raw-json-key-order", killed: rawDiffers && realSame });
n++;

function session() {
  return openSession({ id: newSessionId(), now, version: "2.0.0-rc1", source: "test" });
}

resetHarnessInputs();
setHarnessInputs({
  system_prompt: PROMPT,
  tool_schema: toolsPlain,
  harness_version: "2.0.0-rc1",
  model_id: "local-core",
  retain: true,
});
const s1 = session();
const left = await appendReceipt(s1, "open", { note: "left" }, now);
setHarnessInputs({
  system_prompt: PROMPT,
  tool_schema: toolsFormatted,
  harness_version: "2.0.0-rc1",
  model_id: "local-core",
  retain: true,
});
const right = await appendReceipt(s1, "policy", { note: "right" }, now);

assert.match(left.harness_fingerprint.system_prompt_hash, HEX);
assert.match(left.harness_fingerprint.tool_schema_hash, HEX);
assert.equal(left.harness_fingerprint.harness_version, "2.0.0-rc1");
assert.equal(left.harness_fingerprint.model_id, "local-core");
assert.equal(JSON.stringify(left.harness_fingerprint).includes(PROMPT), false);
assert.equal(JSON.stringify(left.harness_fingerprint).includes("Look up a paper"), false);
assert.equal(left.harness_stored.system_prompt, PROMPT);
assert.notEqual(left.harness_fingerprint.tool_schema_hash, right.harness_fingerprint.tool_schema_hash);
assert.equal(left.harness_fingerprint.system_prompt_hash, right.harness_fingerprint.system_prompt_hash);
n++;

const diff = diffHarnessFingerprints(left, right);
assert.equal(diff.ok, true);
assert.equal(diff.live, false);
assert.equal(diff.hash_linked, true);
assert.equal(diff.sealed, true);
assert.equal(diff.tamper_evident, true);
assert.deepEqual(diff.changed, ["tool_schema_hash"]);
assert.equal(diff.fields.tool_schema_hash.changed, true);
assert.equal(diff.fields.system_prompt_hash.changed, false);
assert.equal(diff.fields.harness_version.changed, false);
assert.equal(diff.fields.model_id.changed, false);
assert.equal(JSON.stringify(diff).includes(PROMPT), false);
assert.equal(JSON.stringify(diff).includes("signed"), false);
n++;

const mutantDiff = {
  ...diff,
  changed: diff.changed.filter((key) => key !== "tool_schema_hash"),
  fields: { ...diff.fields, tool_schema_hash: { ...diff.fields.tool_schema_hash, changed: false } },
};
assert.equal(mutantDiff.changed.includes("tool_schema_hash"), false);
assert.equal(diff.changed.includes("tool_schema_hash"), true);
mutants.push({ id: "diff-drops-tool-schema", killed: mutantDiff.changed.includes("tool_schema_hash") === false && diff.changed.includes("tool_schema_hash") });
n++;

setHarnessInputs({
  system_prompt: PROMPT,
  tool_schema: textB,
  harness_version: "2.0.0-rc1",
  model_id: "local-core",
  retain: true,
});
const reordered = await appendReceipt(s1, "close", { note: "reorder" }, now);
const orderDiff = diffHarnessFingerprints(left, reordered);
assert.equal(orderDiff.fields.tool_schema_hash.changed, false);
assert.deepEqual(orderDiff.changed, []);
n++;

const honest = await verifyChainStrict(s1.receipts);
assert.equal(honest.ok, true, JSON.stringify(honest.errors));
assert.equal(honest.harness_fingerprint.status, "verified");
assert.ok(honest.harness_fingerprint.recomputed >= 3);
n++;

const tampered = structuredClone(right);
tampered.harness_fingerprint = {
  ...tampered.harness_fingerprint,
  tool_schema_hash: "ab".repeat(32),
};
const { hash: _drop, signature: _sig, ...unsigned } = tampered;
tampered.hash = await sha256Hex(canonicalize(unsigned));
const broken = await verifyChainStrict([left, tampered]);
assert.equal(broken.ok, false);
assert.equal(broken.harness_fingerprint.ok, false);
assert.equal(broken.errors.some((e) => e.error === "HARNESS-FINGERPRINT-MISMATCH"), true);
n++;

async function mutantSkipMismatch(receipts) {
  const report = await checkHarnessFingerprints(receipts);
  const errors = report.errors.filter((e) => e.error !== "HARNESS-FINGERPRINT-MISMATCH");
  return { ...report, errors, ok: errors.length ? false : report.checked ? true : null };
}
const skipped = await mutantSkipMismatch([left, tampered]);
assert.equal(skipped.errors.some((e) => e.error === "HARNESS-FINGERPRINT-MISMATCH"), false);
assert.equal(broken.errors.some((e) => e.error === "HARNESS-FINGERPRINT-MISMATCH"), true);
mutants.push({
  id: "skip-recompute",
  killed: skipped.ok === true && broken.harness_fingerprint.ok === false,
});
n++;

const reshuffled = structuredClone(right);
reshuffled.harness_stored = {
  ...reshuffled.harness_stored,
  tool_schema: swapKeyOrder(reshuffled.harness_stored.tool_schema),
};
const { hash: _h2, signature: _s2, ...unsigned2 } = reshuffled;
reshuffled.hash = await sha256Hex(canonicalize(unsigned2));
const still = await verifyChainStrict([left, reshuffled]);
assert.equal(still.harness_fingerprint.errors.some((e) => e.error === "HARNESS-FINGERPRINT-MISMATCH"), false);
assert.equal(still.ok, true, JSON.stringify(still.errors));
n++;

const leaked = structuredClone(left);
leaked.harness_fingerprint = { ...leaked.harness_fingerprint, system_prompt: PROMPT };
const { hash: _h3, signature: _s3, ...unsigned3 } = leaked;
leaked.hash = await sha256Hex(canonicalize(unsigned3));
const leak = await checkHarnessFingerprints([leaked]);
assert.equal(leak.ok, false);
assert.equal(leak.errors.some((e) => e.error === "HARNESS-FINGERPRINT-PROMPT-TEXT"), true);
n++;

resetHarnessInputs();
const bare = session();
const quiet = await appendReceipt(bare, "open", {}, now, {
  harness_fingerprint: {
    system_prompt_hash: "f".repeat(64),
    tool_schema_hash: "e".repeat(64),
    harness_version: "spoof",
    model_id: "spoof",
  },
  harness_stored: { system_prompt: "SECRET PROMPT TEXT", tool_schema: { tools: [] } },
});
assert.notEqual(quiet.harness_fingerprint.harness_version, "spoof");
assert.equal(JSON.stringify(quiet).includes("SECRET PROMPT TEXT"), false);
assert.equal(quiet.harness_stored, undefined);
const quietCheck = await verifyChainStrict(bare.receipts);
assert.equal(quietCheck.ok, true, JSON.stringify(quietCheck.errors));
assert.equal(quietCheck.harness_fingerprint.recomputed, 0);
n++;

const fixture = JSON.parse(readFileSync(new URL("../fixtures/session-receipt-chain.json", import.meta.url), "utf8"));
const old = await verifyChainStrict(fixture.receipts);
assert.equal(old.ok, true, JSON.stringify(old.errors));
assert.equal(old.harness_fingerprint.status, "not_checked");
assert.equal(old.harness_fingerprint.checked, 0);
n++;

resetLedger();
setHarnessInputs({
  system_prompt: PROMPT,
  tool_schema: toolsPlain,
  harness_version: "2.0.0-rc1",
  model_id: "local-core",
  retain: true,
});
await appendLedger({ asked: true, refused: false, code: "FG-OK", name: "Search", op: "run" });
setHarnessInputs({
  system_prompt: PROMPT,
  tool_schema: toolsFormatted,
  harness_version: "2.0.0-rc1",
  model_id: "local-core",
  retain: true,
});
await appendLedger({ asked: true, refused: false, code: "FG-OK", name: "Search", op: "run" });
const rows = currentLedger().entries;
assert.equal(rows.length, 2);
assert.equal(JSON.stringify(rows[0].harness_fingerprint).includes(PROMPT), false);
const ledgerDiff = diffHarnessFingerprints(rows[0], rows[1]);
assert.deepEqual(ledgerDiff.changed, ["tool_schema_hash"]);
const ledgerOk = await verifyLedger();
assert.equal(ledgerOk.ok, true, JSON.stringify(ledgerOk.harness_fingerprint));
const forged = structuredClone(rows[1]);
forged.harness_fingerprint = { ...forged.harness_fingerprint, tool_schema_hash: "cd".repeat(32) };
const { hash: _lh, idemp: _id, ...ledgerBody } = forged;
forged.hash = await sha256Hex(canonicalize(ledgerBody));
const ledgerBad = await verifyLedger({ ...currentLedger(), entries: [rows[0], forged] });
assert.equal(ledgerBad.ok, false);
assert.equal(ledgerBad.harness_fingerprint.errors.some((e) => e.error === "HARNESS-FINGERPRINT-MISMATCH"), true);
n++;

resetHarnessInputs();
const fp = await harnessFingerprint({
  system_prompt: PROMPT,
  tool_schema: toolsPlain,
  harness_version: "2.0.0-rc1",
  model_id: null,
});
assert.equal(fp.model_id, null);
assert.equal(Object.keys(fp).sort().join(","), "harness_version,model_id,system_prompt_hash,tool_schema_hash");
n++;

const missing = harnessDiffFromBody(null);
assert.equal(missing.status, 400);
assert.equal(missing.body.code, "HARNESS-DIFF-INPUT");
const http = harnessDiffFromBody({ left, right });
assert.equal(http.status, 200);
assert.deepEqual(http.body.changed, ["tool_schema_hash"]);
assert.equal(JSON.stringify(http.body).includes(PROMPT), false);
n++;

const { default: worker } = await import("../src/index.js");
const res = await worker.fetch(
  new Request("https://rt.example/v1/harness/diff", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ left, right }),
  }),
  {},
);
assert.equal(res.status, 200);
const body = await res.json();
assert.deepEqual(body.changed, ["tool_schema_hash"]);
assert.equal(body.live, false);
assert.equal(JSON.stringify(body).includes(PROMPT), false);
const bad = await worker.fetch(
  new Request("https://rt.example/v1/harness/diff", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  }),
  {},
);
assert.equal(bad.status, 400);
const spec = await (await worker.fetch(new Request("https://rt.example/openapi.json"), {})).json();
assert.equal(spec.paths["/v1/harness/diff"].post.operationId, "runtime_harness_diff");
assert.match(spec.paths["/v1/harness/diff"].post.summary, /Not LIVE/);
assert.match(JSON.stringify(spec.components.schemas.SessionReceipt.properties.harness_fingerprint), /Hashes only/);
n++;

const core = readFileSync(new URL("../src/session-core.js", import.meta.url), "utf8");
const ledgerSrc = readFileSync(new URL("../src/fraggate/ledger.js", import.meta.url), "utf8");
const indexSrc = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const gate = readFileSync(new URL("../scripts/verify-audit-gate.mjs", import.meta.url), "utf8");
assert.match(core, /checkHarnessFingerprints/);
assert.match(ledgerSrc, /checkHarnessFingerprints/);
assert.match(indexSrc, /\/v1\/harness\/diff/);
assert.match(gate, /assertDropFails/);
assert.match(gate, /ANCHOR-AUDIT-FAIL/);
assert.match(gate, /auditGate/);
n++;

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const scripts = pkg.scripts["test:suite"].split(" && ").map((part) => part.trim()).filter(Boolean);
assert.ok(scripts.some((part) => part.includes("verify-harness-fingerprint.mjs")));
assert.ok(scripts.at(-1).includes("verify-audit-gate.mjs"));
const suiteDigest = await sha256Hex(canonicalize(scripts));
const killed = mutants.filter((row) => row.killed).length;
assert.equal(killed, mutants.length);
n++;

console.log(
  `verify-harness-fingerprint: ${n} checks ok (RIB-071 / AZRT-HARNESS-FINGERPRINT-1.0; hash-linked, sealed, tamper-evident; not LIVE); mutants=${killed}/${mutants.length} ${mutants.map((row) => row.id + ":" + (row.killed ? "killed" : "alive")).join(",")}; test:suite scripts=${scripts.length} digest=${suiteDigest}`,
);
