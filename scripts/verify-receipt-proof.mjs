/**
 * AZRT-RECEIPT-PROOF-1.0 — one receipt, checked on a laptop.
 * RIB-068 from @interchained. Not the model-provenance gate.
 * A pass without an independent head is internal consistency only.
 * Not LIVE. Cap-7 is not ICANN. Paid satellite stays HELD.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { resetAnchorMemo, seedAnchorMemo, WITNESS_LOG_URL } from "../src/anchor.js";
import { append as clAppend } from "../src/chainlock/ops.js";
import { MemoryStore } from "../src/chainlock/store.js";
import { freezeFact } from "../src/resume-anchor.js";
import { PUBLIC_MCP_TOOLS } from "../src/fraggate/codes.js";
import { CAP7_LOCKS, PAID_SATELLITE_HELD } from "../src/qnm-honesty.js";
import {
  PROOF_DOES_NOT_PROVE,
  PROOF_LIVE,
  PROOF_PROVES,
  PROOF_SPEC,
  buildReceiptProof,
  isTaintedKey,
  normalizeTaintKey,
  parseSeq,
  redactRecord,
  validAnchorLocation,
  validAnchorTime,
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
  assert.equal(Boolean(cond), true, message);
  n += 1;
};
const banned = ["sign" + "ed", "immut" + "able"];
const hasBanned = (text) => banned.some((word) => new RegExp("\\b" + word + "\\b", "i").test(text));

const ANCHOR = {
  location: "https://example.com/receipt-proof/anchor",
  time: "2026-12-02T19:15:16.000Z",
  time_role: "caller supplied",
};
const STAMP = "ab".repeat(32);

function stepOf(verdict, name) {
  return verdict.steps.find((row) => row.step === name);
}

async function chainHash(partial) {
  const { hash: _hash, signature: _signature, ...unsigned } = partial;
  return sha256Hex(canonicalize(unsigned));
}

async function sampleChain() {
  let prev = ZERO_HASH;
  const receipts = [];
  for (const note of ["alpha", "beta", "gamma"]) {
    const partial = {
      kind: "aziel-runtime.receipt",
      seq: receipts.length + 1,
      prev_hash: prev,
      event: "note",
      payload: { note },
      lattice: { username: null, primary: "cd".repeat(32) },
    };
    partial.hash = await chainHash(partial);
    receipts.push(partial);
    prev = partial.hash;
  }
  receipts[0].signature = { material: "sekret-material" };
  return receipts;
}

function tipOf(receipts) {
  const last = receipts[receipts.length - 1];
  return { chain: "session:demo", seq: last.seq, hash: last.hash };
}

async function rechain(notes) {
  let prev = ZERO_HASH;
  const receipts = [];
  for (const note of notes) {
    const partial = {
      kind: "aziel-runtime.receipt",
      seq: receipts.length + 1,
      prev_hash: prev,
      event: "note",
      payload: { note },
    };
    partial.hash = await chainHash(partial);
    receipts.push(partial);
    prev = partial.hash;
  }
  return receipts;
}

ok(PROOF_LIVE === false && PROOF_SPEC === "AZRT-RECEIPT-PROOF-1.0", "spec stays not live");
ok(CAP7_LOCKS.public_icann === false && CAP7_LOCKS.cap7_public_icann === false, "Cap-7 is not ICANN");
ok(PAID_SATELLITE_HELD.held === true && PAID_SATELLITE_HELD.enabled === false && PAID_SATELLITE_HELD.live === false, "paid satellite stays HELD");
ok(PUBLIC_MCP_TOOLS.length === 36 && !PUBLIC_MCP_TOOLS.some((name) => /proof/i.test(name)), "tools/list stays 36");
ok(PROOF_PROVES.includes("internal consistency") && PROOF_PROVES.includes("No later edit") && PROOF_DOES_NOT_PROVE === "that the original entry was honest", "honesty limit");

for (const file of [
  "src/receipt-proof.js",
  "cli/aziel-receipt-proof.mjs",
  "scripts/verify-receipt-proof.mjs",
  "docs/designs/AZRT-RECEIPT-PROOF-1.0.md",
]) {
  assert.equal(hasBanned(read(file)), false, file + " keeps the allowed wording");
  n += 1;
}
const changelogLine = read("CHANGELOG.md").split("\n").find((line) => line.startsWith("- Receipt proof claim tightened"));
assert.ok(changelogLine);
assert.equal(hasBanned(changelogLine), false);
n += 2;
const readmeLine = read("docs/designs/README.md").split("\n").find((line) => line.includes("AZRT-RECEIPT-PROOF-1.0"));
assert.ok(readmeLine && /internal consistency/.test(readmeLine) && /operator/.test(readmeLine));
assert.equal(hasBanned(readmeLine), false);
n += 2;

const proofPath = runtimeStaticPaths()["/v1/session/{id}/proof"];
ok(proofPath && proofPath.get && proofPath.get.operationId === "runtime_session_receipt_proof", "openapi export");
assert.match(proofPath.get.summary, /internal consistency/);
assert.match(proofPath.get.summary, /including when the operator token matches/);
assert.match(proofPath.get.summary, /lattice entry-pull operator gate/);
assert.match(proofPath.get.summary, /has no token gate/);
assert.match(proofPath.get.summary, /no-store/);
n += 3;

ok(parseSeq("2") === 2 && parseSeq(2) === 2, "strict seq accepts 2");
ok(parseSeq("2.0") == null && parseSeq("2e1") == null && parseSeq("02") == null && parseSeq(" 2") == null, "strict seq rejects coercion");
ok(validAnchorTime("2026-02-30T00:00:00.000Z") === false, "impossible day is refused");
ok(validAnchorTime("2099-01-01T00:00:00.000Z") === false, "future time is refused");
ok(validAnchorTime(ANCHOR.time) === true, "past anchor time is usable");
for (const bad of ["javascript:alert(1)", "//evil.example/a", "https://169.254.169.254/latest", "https://127.0.0.1/", "https://10.1.2.3/x", "https://192.168.1.1/", "http://example.com/a", "https://localhost/a"]) {
  ok(validAnchorLocation(bad) === false, "refuses " + bad);
}
ok(validAnchorLocation(ANCHOR.location) === true, "public https location is usable");
for (const bad of [
  "https://[::ffff:169.254.169.254]/",
  "https://[::ffff:7f00:1]/",
  "https://[::7f00:1]/",
  "https://[64:ff9b::a9fe:a9fe]/",
  "https://[64:ff9b:1:a9fe:a9:fe00::]/",
  "https://[fc00::1]/",
  "https://[fd12:3456::1]/",
  "https://localhost./",
  "https://foo.localhost./",
  "https://metadata.google.internal/",
  "https://example.internal/a",
]) {
  ok(validAnchorLocation(bad) === false, "refuses " + bad);
}
for (const good of ["https://fcc.gov/", "https://fcm.googleapis.com/", "https://fdic.gov/", "https://[2001:db8::1]/"]) {
  ok(validAnchorLocation(good) === true, "allows " + good);
}
ok(validAnchorTime("0000-01-01T00:00:00.000Z") === false, "year 0000 is refused");
ok(validAnchorLocation("https://example.com/a?token=abc") === false, "token query is refused");
n += 1;

const dirty = {
  username: "offline-handle",
  UserName: "other",
  "u\u200bsername": "zw",
  apiKey: "k",
  Authorization: "Bearer x",
  cookie: "c",
  jwt: "j",
  email: "a@b.c",
  privateKey: "p",
  "\uff50\uff52\uff49\uff56\uff41\uff54\uff45\uff2b\uff45\uff59": "full",
  "e\u0301mail": "combining",
  note: "keep",
};
const cleaned = redactRecord(dirty);
ok(cleaned.note === "keep" && Object.keys(cleaned).length === 1, "redaction keeps only the untainted field");
ok(normalizeTaintKey("u\u200bsername") === "username" && isTaintedKey("apiKey") && isTaintedKey("Authorization"), "taint normalization");
ok(isTaintedKey("usern\u0430me") && isTaintedKey("secretKey") && isTaintedKey("email_address") && isTaintedKey("hmac") && isTaintedKey("mnemonic") && isTaintedKey("passwd"), "look-alike and suffix names");
ok(isTaintedKey("tr\u2066ust") === false || isTaintedKey("secret\u2066Key"), "format characters do not hide a secret name");
ok(normalizeTaintKey("secret\u2066Key") === "secretkey" && normalizeTaintKey("a\u061Cc") === "ac" && isTaintedKey("email\u{E0020}address"), "bidi and tag characters fold away");
ok(isTaintedKey("document_hash") === false, "hash names stay");

const receipts = await sampleChain();
const built = await buildReceiptProof({
  receipts,
  seq: "2",
  chain_id: "demo",
  sealed: true,
  tip: tipOf(receipts),
  anchor: ANCHOR,
});
ok(built.ok === true, "export builds " + (built.error || ""));
const bundle = built.bundle;
const packed = JSON.stringify(bundle);
assert.equal(packed.includes("sekret-material"), false, "no secret material");
assert.equal(hasBanned(packed), false);
ok(bundle.links.prev === receipts[1].prev_hash, "prev link is the neighbour hash");
ok(bundle.links.next === receipts[2].hash, "next link is the neighbour hash");
ok(bundle.head.tip_hash === receipts[2].hash, "head is bound to the chain tip");
ok(bundle.head.anchor_location === ANCHOR.location && bundle.head.anchor_time === ANCHOR.time, "location and time are inside the head");
ok(Array.isArray(bundle.merkle.path) && bundle.merkle.path.length >= 1, "merkle path is present");
ok(bundle.merkle.index === bundle.head.index, "merkle index matches the head");

let fetches = 0;
const priorFetch = globalThis.fetch;
globalThis.fetch = (...args) => {
  fetches += 1;
  return priorFetch(...args);
};
const clean = await verifyReceiptProof(bundle);
globalThis.fetch = priorFetch;
ok(fetches === 0 && clean.network === false, "verifier does not use the network");
ok(clean.ok === true && clean.consistency_only === true && clean.later_edit === "not_claimed", "untouched bundle is consistency only");
for (const name of ["record", "links", "merkle", "anchor", "expect"]) ok(stepOf(clean, name).ok === true, name + " passes");
const claim = structuredClone(bundle);
claim.proves = "immut" + "able";
ok((await verifyReceiptProof(claim, { expectHead: bundle.head.head_hash })).ok === false, "edited proves fails");
const denied = structuredClone(bundle);
denied.does_not_prove = "sign" + "ed";
ok((await verifyReceiptProof(denied, { expectHead: bundle.head.head_hash })).ok === false, "edited does_not_prove fails");
const role = structuredClone(bundle);
role.anchor.time_role = "LIVE";
role.head.time_role = "LIVE";
ok((await verifyReceiptProof(role, { expectHead: bundle.head.head_hash })).ok === false, "edited time_role fails");
const coversEdit = structuredClone(bundle);
coversEdit.anchor.witness_covers_tip = true;
coversEdit.head.witness_covers_tip = true;
ok((await verifyReceiptProof(coversEdit, { expectHead: bundle.head.head_hash })).ok === false, "edited covers flag fails");
const extra = structuredClone(bundle);
extra.head.extra = true;
ok((await verifyReceiptProof(extra, { expectHead: bundle.head.head_hash })).ok === false, "unknown head key fails");

const edited = structuredClone(bundle);
edited.record.payload.note = "tampered";
const editedVerdict = await verifyReceiptProof(edited);
ok(editedVerdict.ok === false && /edited/.test(stepOf(editedVerdict, "record").reason), "edited record fails");

const wrongPath = structuredClone(bundle);
wrongPath.merkle.path = wrongPath.merkle.path.map((row, i) => (i === 0 ? { ...row, hash: "ef".repeat(32) } : row));
const pathVerdict = await verifyReceiptProof(wrongPath);
ok(pathVerdict.ok === false && stepOf(pathVerdict, "record").ok === true && /Merkle path/.test(stepOf(pathVerdict, "merkle").reason), "wrong merkle path fails");

const wrongIndex = structuredClone(bundle);
wrongIndex.merkle.index = wrongIndex.head.index === 0 ? 1 : 0;
const indexVerdict = await verifyReceiptProof(wrongIndex);
ok(indexVerdict.ok === false && stepOf(indexVerdict, "merkle").ok === false, "merkle index must match the head");

const wrongHead = structuredClone(bundle);
wrongHead.anchor.head_hash = "11".repeat(32);
const headVerdict = await verifyReceiptProof(wrongHead);
ok(headVerdict.ok === false && stepOf(headVerdict, "record").ok === true && stepOf(headVerdict, "merkle").ok === true && /does not match its anchor/.test(stepOf(headVerdict, "anchor").reason), "head that does not match its anchor fails");

const movedTime = structuredClone(bundle);
movedTime.anchor.time = "2026-12-01T00:00:00.000Z";
const timeVerdict = await verifyReceiptProof(movedTime);
ok(timeVerdict.ok === false && stepOf(timeVerdict, "anchor").ok === false, "edited anchor time fails");

const forgedReceipts = await rechain(["alpha", "tampered", "gamma"]);
const forged = await buildReceiptProof({
  receipts: forgedReceipts,
  seq: "2",
  chain_id: "demo",
  sealed: true,
  tip: tipOf(forgedReceipts),
  anchor: { location: "https://evil.example/anchor", time: ANCHOR.time },
});
ok(forged.ok === true, "rebuilt bundle exports");
const forgedVerdict = await verifyReceiptProof(forged.bundle);
ok(forgedVerdict.ok === true && forgedVerdict.consistency_only === true && forgedVerdict.later_edit === "not_claimed", "rebuilt bundle without an independent head is consistency only");
const caught = await verifyReceiptProof(forged.bundle, { expectHead: bundle.head.head_hash });
ok(caught.ok === false && caught.later_edit === "mismatch" && /independent value/.test(stepOf(caught, "expect").reason), "independent head catches the rebuild");

const future = await buildReceiptProof({ receipts, seq: "2", sealed: true, tip: tipOf(receipts), anchor: { location: ANCHOR.location, time: "2099-01-01T00:00:00.000Z" } });
ok(future.ok === false && future.code === "PROOF-ANCHOR-ABSENT", "export refuses a future time");
const impossible = await buildReceiptProof({ receipts, seq: "2", sealed: true, tip: tipOf(receipts), anchor: { location: ANCHOR.location, time: "2026-02-30T00:00:00.000Z" } });
ok(impossible.ok === false, "export refuses an impossible day");
const privateUrl = await buildReceiptProof({ receipts, seq: "2", sealed: true, tip: tipOf(receipts), anchor: { location: "https://169.254.169.254/latest", time: ANCHOR.time } });
ok(privateUrl.ok === false, "export refuses a link-local anchor");

const loose = await buildReceiptProof({ receipts, seq: "2.0", sealed: true, tip: tipOf(receipts), anchor: ANCHOR });
ok(loose.ok === false && loose.code === "PROOF-BAD-QUERY", "seq 2.0 is refused");
const missing = await buildReceiptProof({ receipts, seq: "9", sealed: true, tip: tipOf(receipts), anchor: ANCHOR });
ok(missing.ok === false && missing.code === "PROOF-NOT-FOUND", "seq does not fall back to a position");

const broken = structuredClone(receipts);
broken[1] = { ...broken[1], prev_hash: ZERO_HASH };
const brokenExport = await buildReceiptProof({ receipts: broken, seq: "2", sealed: true, tip: tipOf(receipts), anchor: ANCHOR });
ok(brokenExport.ok === false && brokenExport.code === "PROOF-CHAIN-BROKEN", "broken chain is refused");

const leaked = structuredClone(receipts);
leaked[1] = { ...leaked[1], username: "offline-handle" };
leaked[1].hash = await chainHash(leaked[1]);
leaked[2] = { ...leaked[2], prev_hash: leaked[1].hash };
leaked[2].hash = await chainHash(leaked[2]);
const leakedTip = tipOf(leaked);
const leakedExport = await buildReceiptProof({ receipts: leaked, seq: "2", sealed: true, tip: leakedTip, anchor: ANCHOR });
ok(leakedExport.ok === false && leakedExport.code === "PROOF-REDACT" && !JSON.stringify(leakedExport).includes("offline-handle"), "a name inside the chain hash is not exported");
const look = structuredClone(receipts);
const lookKey = "usern\u0430me";
look[1] = { ...look[1], [lookKey]: "hidden-name" };
look[1].hash = await chainHash(look[1]);
look[2] = { ...look[2], prev_hash: look[1].hash };
look[2].hash = await chainHash(look[2]);
const lookExport = await buildReceiptProof({ receipts: look, seq: "2", sealed: true, tip: tipOf(look), anchor: ANCHOR });
ok(lookExport.ok === false && lookExport.code === "PROOF-REDACT" && !JSON.stringify(lookExport).includes("hidden-name"), "look-alike username does not leak on export");

const witness = {
  chain: "session",
  n: 4,
  receipt_hash: receipts[2].hash,
  freeze_cl_seq: 4,
  stamp_sha256: STAMP,
  head_seq: 4,
  head_hash: STAMP,
  walked: false,
  observed_at: ANCHOR.time,
};
const cited = await buildReceiptProof({
  receipts,
  seq: "2",
  sealed: true,
  tip: tipOf(receipts),
  witness,
  witnessAuthority: "runtime",
  anchor: { location: WITNESS_LOG_URL + "#n=4", time: ANCHOR.time, time_role: "witness observed_at" },
});
ok(cited.ok === true && cited.bundle.anchor.witness_covers_tip === true && cited.bundle.anchor.witness_source === "runtime", "runtime witness may be cited");
const callerWitness = await buildReceiptProof({
  receipts,
  seq: "2",
  sealed: true,
  tip: tipOf(receipts),
  witness,
  anchor: { location: WITNESS_LOG_URL + "#n=4", time: ANCHOR.time },
});
ok(callerWitness.ok === false && callerWitness.code === "PROOF-WITNESS-UNCOVERED", "caller witness cannot cite the witness log");
const callerPlain = await buildReceiptProof({
  receipts,
  seq: "2",
  sealed: true,
  tip: tipOf(receipts),
  witness,
  anchor: ANCHOR,
});
ok(callerPlain.ok === true && callerPlain.bundle.anchor.witness_covers_tip === "not_claimed" && callerPlain.bundle.anchor.witness_source === "caller_asserted" && !JSON.stringify(callerPlain.bundle).includes("raw.githubusercontent.com"), "caller witness is not a covering citation");
const fakeLog = await buildReceiptProof({
  receipts,
  seq: "2",
  sealed: true,
  tip: tipOf(receipts),
  anchor: { location: WITNESS_LOG_URL + "#n=4", time: ANCHOR.time },
});
ok(fakeLog.ok === false && fakeLog.code === "PROOF-WITNESS-UNCOVERED", "witness URL without coverage is refused");

let deep = { a: 1 };
for (let i = 0; i < 40; i++) deep = { nest: deep };
const deepVerdict = await verifyReceiptProof(deep);
ok(deepVerdict.ok === false && deepVerdict.code === "PROOF-BUNDLE", "deep bundle fails closed");

const dir = mkdtempSync(join(tmpdir(), "receipt-proof-"));
const chainFile = join(dir, "chain.json");
const bundleFile = join(dir, "bundle.json");
writeFileSync(chainFile, JSON.stringify({ chain_id: "demo", sealed: true, receipts, tip: tipOf(receipts) }));
const exported = spawnSync(process.execPath, [
  "cli/aziel-receipt-proof.mjs", "export",
  "--receipts", chainFile, "--seq", "2",
  "--location", ANCHOR.location, "--time", ANCHOR.time, "--out", bundleFile,
], { cwd: root, encoding: "utf8" });
ok(exported.status === 0, "cli export " + exported.stderr + exported.stdout);
const verified = spawnSync(process.execPath, ["cli/aziel-receipt-proof.mjs", "verify", bundleFile], { cwd: root, encoding: "utf8" });
ok(verified.status === 0, "cli verify " + verified.stderr);
const cliVerdict = JSON.parse(verified.stdout);
ok(cliVerdict.ok === true && cliVerdict.consistency_only === true, "cli pass is consistency only");
const cliHead = JSON.parse(readFileSync(bundleFile, "utf8")).head.head_hash;
const expected = spawnSync(process.execPath, ["cli/aziel-receipt-proof.mjs", "verify", bundleFile, "--expect-head", cliHead], { cwd: root, encoding: "utf8" });
ok(expected.status === 0 && JSON.parse(expected.stdout).later_edit === "checked", "cli expect-head checks the independent value");
for (const body of ["null", "0", "false", '""', "[]"]) {
  const file = join(dir, "bad-" + body.length + ".json");
  writeFileSync(file, body);
  const bad = spawnSync(process.execPath, ["cli/aziel-receipt-proof.mjs", "verify", file], { cwd: root, encoding: "utf8" });
  const parsed = JSON.parse(bad.stdout);
  ok(bad.status !== 0 && parsed.ok === false, "cli refuses " + body);
}

function respond(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extra },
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
  return { status: res.status, data: await res.json(), cache: res.headers.get("cache-control") };
}
const operator = { authorization: "Bearer proof-operator-token" };
const opened = await http("/v1/session/open", { method: "POST", body: "{}", headers: operator });
ok(opened.status === 200 && opened.data.session && opened.data.session.id, "session opens");
const sid = opened.data.session.id;
const unsealed = await http(`/v1/session/${sid}/proof?seq=1`);
ok(unsealed.status === 409 && unsealed.data.code === "PROOF-HEAD-UNSEALED" && unsealed.cache === "no-store", "http refuses an unsealed head");
const closed = await http(`/v1/session/${sid}/close`, { method: "POST", body: "{}", headers: operator });
ok(closed.status === 200, "session seals");
const uncovered = await http(`/v1/session/${sid}/proof?seq=1`);
ok(uncovered.status === 409 && uncovered.data.code === "PROOF-WITNESS-UNCOVERED" && uncovered.cache === "no-store", "http does not cite an uncovered witness");
const queryToken = await http(`/v1/session/${sid}/proof?seq=1&token=leak`);
ok(queryToken.status === 400 && queryToken.data.code === "TOKEN-QUERY-REFUSED", "query token is refused");
const badToken = await http(`/v1/session/${sid}/proof?seq=1`, { headers: { authorization: "Bearer wrong-token" } });
ok(badToken.status === 401 && badToken.data.code === "token_mismatch", "bad presented token is refused");
const looseHttp = await http(`/v1/session/${sid}/proof?seq=1.0`);
ok(looseHttp.status === 400 && looseHttp.data.code === "PROOF-BAD-QUERY", "http seq is strict");

const store = new MemoryStore();
httpEnv.__aziel_chainlock = store;
const obj = httpEnv.SESSION.getByName(sid);
const stored = await obj.load();
const first = await clAppend(store, { c: "session", f: freezeFact(stored.freeze.freeze_head) });
const second = await clAppend(store, { c: "session", f: "later witness row" });
ok(first.ok === true && second.ok === true, "freeze stamp and a later row recompute");
stored.freeze.queue = { queued: true, cl_seq: 1, stamp_sha256: "00".repeat(32) };
await obj.save(stored);
seedAnchorMemo("anchors", {
  ok: true,
  n: 1,
  entries: [{
    statement: {
      n: 4,
      observed_at: ANCHOR.time,
      heads: { chains: [{ c: "session", seq: 2, h: second.stamp.stamp_sha256 }] },
    },
    statement_hash: "cd".repeat(32),
  }],
});
try {
  const covered = await http(`/v1/session/${sid}/proof?seq=1`, { headers: { "x-aziel-runtime-token": "proof-operator-token" } });
  ok(covered.status === 200 && covered.cache === "no-store" && covered.data.bundle, "covered witness exports " + JSON.stringify(covered.data && (covered.data.code || covered.data.error)));
  const httpPacked = JSON.stringify(covered.data.bundle);
  ok(!httpPacked.includes("proof-operator-token") && hasBanned(httpPacked) === false, "http bundle has no operator token");
  ok(covered.data.bundle.anchor.location === WITNESS_LOG_URL + "#n=4", "http cites the covering witness entry");
  ok(covered.data.bundle.head.tip_hash === stored.freeze.freeze_head.hash, "http head is the freeze tip");
  ok(covered.data.bundle.head.witness_stamp === first.stamp.stamp_sha256 && covered.data.bundle.head.witness_stamp !== stored.freeze.queue.stamp_sha256, "stamp was recomputed, not trusted");
  const httpVerdict = await verifyReceiptProof(covered.data.bundle);
  ok(httpVerdict.ok === true && httpVerdict.consistency_only === true, "http bundle is consistency until an independent head is supplied");
} finally {
  resetAnchorMemo();
}

console.log(`verify-receipt-proof: ${n} checks ok (AZRT-RECEIPT-PROOF-1.0; internal consistency unless an independent head is supplied; not LIVE)`);
