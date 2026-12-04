/**
 * AZRT-RECEIPT-PROOF-1.0 — one receipt, checked on a laptop.
 * RIB-068 from @interchained. Not the model-provenance gate.
 * Not LIVE. Cap-7 is not ICANN. Paid satellite stays HELD.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PUBLIC_MCP_TOOLS } from "../src/fraggate/codes.js";
import { CAP7_LOCKS, PAID_SATELLITE_HELD } from "../src/qnm-honesty.js";
import {
  PROOF_DOES_NOT_PROVE,
  PROOF_LIVE,
  PROOF_PROVES,
  PROOF_SPEC,
  buildReceiptProof,
  verifyReceiptProof,
} from "../src/receipt-proof.js";
import { runtimeStaticPaths } from "../src/runtime-api.js";
import { canonicalize, sha256Hex, ZERO_HASH } from "../src/session-core.js";
import { memorySessionNamespace } from "../src/session-do.js";
import { handleSessionRequest } from "../src/session-http.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
let n = 0;
const ok = (cond, message) => {
  assert.equal(cond, true, message);
  n += 1;
};

const ANCHOR = {
  location: "https://github.com/AzielEliab/aziel-anchors/blob/main/anchors/log.jsonl#n=4",
  time: "2026-12-02T19:15:16.000Z",
  time_role: "witness observed_at",
};

function stepOf(verdict, name) {
  return verdict.steps.find((row) => row.step === name);
}

async function sampleChain() {
  let prev = ZERO_HASH;
  const receipts = [];
  const notes = ["alpha", "beta", "gamma"];
  for (let i = 0; i < notes.length; i++) {
    const partial = {
      kind: "aziel-runtime.receipt",
      seq: i + 1,
      prev_hash: prev,
      event: "note",
      payload: { note: notes[i] },
    };
    if (i === 0) partial.runtime_token = "sekret-value";
    if (i === 1) {
      partial.username = "offline-handle";
      partial.lattice = { username: "offline-handle", primary: "ab".repeat(32) };
    }
    partial.signature = { material: "sekret-material" };
    const hash = await sha256Hex(canonicalize(partial));
    receipts.push({ ...partial, hash });
    prev = hash;
  }
  return receipts;
}

ok(PROOF_LIVE === false && PROOF_SPEC === "AZRT-RECEIPT-PROOF-1.0", "spec stays not live");
ok(CAP7_LOCKS.public_icann === false && CAP7_LOCKS.cap7_public_icann === false, "Cap-7 is not ICANN");
ok(PAID_SATELLITE_HELD.held === true && PAID_SATELLITE_HELD.enabled === false && PAID_SATELLITE_HELD.live === false, "paid satellite stays HELD");
ok(PUBLIC_MCP_TOOLS.length === 36 && !PUBLIC_MCP_TOOLS.some((name) => /proof/i.test(name)), "tools/list stays 36");
ok(PROOF_PROVES.includes("no later edit") && PROOF_DOES_NOT_PROVE === "that the original entry was honest", "honesty limit");

const banned = ["sign" + "ed", "immut" + "able"];
const hasBanned = (text) => banned.some((word) => new RegExp("\\b" + word + "\\b", "i").test(text));
for (const file of [
  "src/receipt-proof.js",
  "cli/aziel-receipt-proof.mjs",
  "scripts/verify-receipt-proof.mjs",
  "docs/designs/AZRT-RECEIPT-PROOF-1.0.md",
]) {
  assert.equal(hasBanned(read(file)), false, file + " keeps the allowed wording");
  n += 1;
}
const changelogLine = read("CHANGELOG.md").split("\n").find((line) => line.includes("AZRT-RECEIPT-PROOF-1.0"));
assert.ok(changelogLine, "changelog names the proof");
assert.equal(hasBanned(changelogLine), false);
n += 2;
const readme = read("docs/designs/README.md");
const readmeLine = readme.split("\n").find((line) => line.includes("AZRT-RECEIPT-PROOF-1.0"));
assert.ok(readmeLine && /\bhonest\b/.test(readmeLine));
assert.equal(hasBanned(readmeLine), false);
n += 2;

const proofPath = runtimeStaticPaths()["/v1/session/{id}/proof"];
ok(Boolean(proofPath && proofPath.get && proofPath.get.operationId === "runtime_session_receipt_proof"), "openapi export");
assert.match(proofPath.get.summary, /does not show that the original entry was honest/);
n += 1;

const receipts = await sampleChain();
const built = await buildReceiptProof({
  receipts,
  seq: 2,
  chain_id: "demo",
  sealed: true,
  anchor: ANCHOR,
});
ok(built.ok === true, "export builds");
const bundle = built.bundle;
const packed = JSON.stringify(bundle);
assert.equal(packed.includes("offline-handle"), false, "no offline username");
assert.equal(packed.includes("sekret-value"), false, "no secret token");
assert.equal(packed.includes("sekret-material"), false, "no secret material");
assert.equal(hasBanned(packed), false);
ok(bundle.links.prev === receipts[1].prev_hash, "prev link is the neighbour hash");
ok(bundle.links.next === receipts[2].hash, "next link is the neighbour hash");
ok(Array.isArray(bundle.merkle.path) && bundle.merkle.path.length >= 1, "merkle path is present");
ok(bundle.head.head_hash === bundle.anchor.head_hash, "head hash is the anchor head");
ok(bundle.anchor.location === ANCHOR.location && bundle.anchor.time === ANCHOR.time, "anchor location and time");
n += 5;

let fetches = 0;
const priorFetch = globalThis.fetch;
globalThis.fetch = (...args) => {
  fetches += 1;
  return priorFetch(...args);
};
const clean = await verifyReceiptProof(bundle);
globalThis.fetch = priorFetch;
ok(fetches === 0 && clean.network === false, "verifier does not use the network");
ok(clean.ok === true && clean.does_not_prove === PROOF_DOES_NOT_PROVE, "untouched bundle verifies");
for (const name of ["record", "links", "merkle", "anchor"]) {
  const row = stepOf(clean, name);
  ok(row && row.ok === true, name + " passes");
}

const edited = structuredClone(bundle);
edited.record.payload.note = "tampered";
const editedVerdict = await verifyReceiptProof(edited);
const editedRecord = stepOf(editedVerdict, "record");
ok(editedVerdict.ok === false && editedRecord.ok === false, "edited record fails");
assert.match(editedRecord.reason, /edited/);
n += 1;

const wrongPath = structuredClone(bundle);
wrongPath.merkle.path = wrongPath.merkle.path.map((row, i) => (i === 0 ? { ...row, hash: "ab".repeat(32) } : row));
const pathVerdict = await verifyReceiptProof(wrongPath);
const pathStep = stepOf(pathVerdict, "merkle");
ok(pathVerdict.ok === false && stepOf(pathVerdict, "record").ok === true && pathStep.ok === false, "wrong merkle path fails");
assert.match(pathStep.reason, /Merkle path/);
n += 1;

const wrongHead = structuredClone(bundle);
wrongHead.anchor.head_hash = "cd".repeat(32);
const headVerdict = await verifyReceiptProof(wrongHead);
const headStep = stepOf(headVerdict, "anchor");
ok(headVerdict.ok === false && stepOf(headVerdict, "record").ok === true && stepOf(headVerdict, "merkle").ok === true && headStep.ok === false, "head that does not match its anchor fails");
assert.match(headStep.reason, /does not match its anchor/);
n += 1;

const openChain = await buildReceiptProof({ receipts, seq: 2, sealed: false, anchor: ANCHOR });
ok(openChain.ok === false && openChain.code === "PROOF-HEAD-UNSEALED", "unsealed head is refused");

const dir = mkdtempSync(join(tmpdir(), "receipt-proof-"));
const chainFile = join(dir, "chain.json");
const bundleFile = join(dir, "bundle.json");
writeFileSync(chainFile, JSON.stringify({ chain_id: "demo", sealed: true, receipts }));
const exported = spawnSync(process.execPath, [
  "cli/aziel-receipt-proof.mjs",
  "export",
  "--receipts",
  chainFile,
  "--seq",
  "2",
  "--location",
  ANCHOR.location,
  "--time",
  ANCHOR.time,
  "--out",
  bundleFile,
], { cwd: root, encoding: "utf8" });
ok(exported.status === 0, "cli export " + exported.stderr);
const cliBundle = JSON.parse(readFileSync(bundleFile, "utf8"));
assert.equal(JSON.stringify(cliBundle).includes("offline-handle"), false);
n += 1;
const verified = spawnSync(process.execPath, ["cli/aziel-receipt-proof.mjs", "verify", bundleFile], { cwd: root, encoding: "utf8" });
ok(verified.status === 0, "cli verify " + verified.stderr);
const cliVerdict = JSON.parse(verified.stdout);
ok(cliVerdict.ok === true && cliVerdict.network === false, "cli untouched bundle passes");
cliBundle.record.payload.note = "cli-tamper";
const badFile = join(dir, "bad.json");
writeFileSync(badFile, JSON.stringify(cliBundle));
const bad = spawnSync(process.execPath, ["cli/aziel-receipt-proof.mjs", "verify", badFile], { cwd: root, encoding: "utf8" });
ok(bad.status === 2, "cli edited record exits fail");
assert.match(bad.stdout, /edited/);
n += 1;

function respond(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}
const httpEnv = { REQUIRE_TOKEN: "1", RUNTIME_TOKEN: "proof-operator-token" };
httpEnv.SESSION = memorySessionNamespace(httpEnv);
async function http(path, init = {}) {
  const res = await handleSessionRequest(new Request("https://example.test" + path, {
    method: init.method || "GET",
    headers: init.headers,
    body: init.body,
  }), httpEnv, { json: respond, PRODUCTS: [], BY_SLUG: {}, upstreamFetch: null, extra: () => ({}) });
  return { status: res.status, data: await res.json() };
}
const operator = { authorization: "Bearer proof-operator-token" };
const opened = await http("/v1/session/open", { method: "POST", body: "{}", headers: operator });
ok(opened.status === 200 && Boolean(opened.data.session && opened.data.session.id), "session opens " + (opened.data && (opened.data.code || opened.data.error)));
const sid = opened.data.session.id;
const unsealed = await http(`/v1/session/${sid}/proof?seq=1`);
ok(unsealed.status === 409 && unsealed.data.code === "PROOF-HEAD-UNSEALED", "http refuses an unsealed head");
const closed = await http(`/v1/session/${sid}/close`, { method: "POST", body: "{}", headers: operator });
ok(closed.status === 200, "session seals " + JSON.stringify(closed.data && (closed.data.code || closed.data.error || closed.data)));
const queryToken = await http(`/v1/session/${sid}/proof?seq=1&token=leak`);
ok(queryToken.status === 400 && queryToken.data.code === "TOKEN-QUERY-REFUSED", "query token is refused");
const badToken = await http(`/v1/session/${sid}/proof?seq=1`, { headers: { authorization: "Bearer wrong-token" } });
ok(badToken.status === 401 && badToken.data.code === "token_mismatch", "bad presented token is refused");
const anonymous = await http(`/v1/session/${sid}/proof?seq=1`);
ok(anonymous.status === 200 && anonymous.data.bundle && anonymous.data.live === false, "receipt read stays open without a token");
const authed = await http(`/v1/session/${sid}/proof?seq=1`, { headers: { "x-aziel-runtime-token": "proof-operator-token" } });
ok(authed.status === 200, "matching token is allowed");
const httpPacked = JSON.stringify(anonymous.data.bundle);
assert.equal(hasBanned(httpPacked), false);
assert.equal(httpPacked.includes("proof-operator-token"), false);
const httpVerdict = await verifyReceiptProof(anonymous.data.bundle);
ok(httpVerdict.ok === true, "http bundle verifies");
n += 1;

console.log(`verify-receipt-proof: ${n} checks ok (AZRT-RECEIPT-PROOF-1.0; hash-linked and tamper-evident; not LIVE)`);
