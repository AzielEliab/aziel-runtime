/**
 * RIB-072 / AZRT-INDEPENDENT-VERIFY-1.0. The writer cannot certify the receipt.
 * N counts name strings. Source-edit mutants must fail the same checks.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  applyOpen,
  applyVerify,
  canonicalize,
  commitExec,
  newSessionId,
  openSession,
  recordIntent,
  sha256Hex,
  verifyChainStrict,
} from "../src/session-core.js";
import * as realVerify from "../src/independent-verify.js";
import { RuntimeSession, memorySessionNamespace } from "../src/session-do.js";
import { handleSessionRequest } from "../src/session-http.js";
import { isSessionMutatePath } from "../src/production.js";

const {
  SELF_CERTIFY_REFUSED,
  VERIFY_NOTE,
  countIndependent,
  partyId,
  planVerification,
  sameParty,
  sealedWriterIds,
  verificationLabel,
} = realVerify;

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const T = "2026-10-12T00:00:00.000Z";
let n = 0;
const table = [];
const codes = (v) => (v.independent_verify ? v.independent_verify.errors : v.errors).map((e) => e.code || e.error);
const statusOf = (v, hash) => {
  const row = v.independent_verify.receipts.find((r) => r.target_receipt_hash === hash);
  assert.ok(row, "missing status for " + hash);
  return row.status;
};

async function fresh() {
  const s = openSession({ id: newSessionId(), now: T, version: "2.0.0-rc1" });
  await applyOpen(s, T, {});
  return s;
}

const ENGINE = { mode: "local", true_engine_runtime: true, engine_digest: "ab".repeat(32), engine_slug: "foldlock", engine_op: "health", ran_in: "aziel-runtime" };

async function work(s, writer, extra = {}) {
  const { intent } = await recordIntent(s, {
    slug: "foldlock",
    op: "health",
    payload: {},
    payloadText: "{}",
    ...(writer != null ? { writerId: writer } : {}),
    ...extra,
  }, T);
  return commitExec(s, {
    intent,
    status: 200,
    latencyMs: 1,
    requestDigest: "a",
    responseDigest: "b",
    engine: ENGINE,
  }, T);
}

async function reseal(receipts) {
  let prev = "0".repeat(64);
  const out = [];
  for (const r of receipts) {
    const { hash: _h, signature, ...rest } = { ...r, prev_hash: prev };
    const hash = await sha256Hex(canonicalize(rest));
    out.push({ ...rest, hash, ...(signature ? { signature } : {}) });
    prev = hash;
  }
  return out;
}

async function loadMutant(rel, pairs) {
  const abs = join(root, rel);
  let text = readFileSync(abs, "utf8");
  for (const [from, to] of pairs) {
    const count = text.split(from).length - 1;
    if (count !== 1) throw new Error(`anchor count ${count} for ${JSON.stringify(from).slice(0, 80)} in ${rel}`);
    text = text.replace(from, to);
  }
  const dest = join(root, "src", `.rib072-mut-${randomBytes(4).toString("hex")}.js`);
  writeFileSync(dest, text);
  try {
    return await import(pathToFileURL(dest).href);
  } finally {
    unlinkSync(dest);
  }
}

async function kill(id, rel, pairs, probe) {
  assert.equal(await probe(null), true, `${id} real path`);
  const mod = await loadMutant(rel, pairs);
  assert.equal(await probe(mod), false, `${id} mutant still satisfies the check`);
  table.push({ mutant: id, result: "killed" });
  n++;
}

// Case fold is the default Unicode fold, not a confusable skeleton.
{
  assert.equal(sameParty("Straße", "STRASSE"), true);
  assert.equal(sameParty("ẞ", "ss"), true);
  assert.equal(sameParty("ς", "Σ"), true);
  assert.equal(sameParty("Agent-A", "agent-a"), true);
  assert.equal(sameParty("agent a", "agenta"), true);
  assert.equal(sameParty("\uff41gent-a", "agent-a"), true);
  assert.equal(sameParty("agent-\u200ba", "agent-a"), true);
  assert.equal(sameParty("\u1fb3", "\u03b1\u03b9"), true, "iota subscript folds to alpha iota");
  assert.equal(sameParty("\u1fbc", "\u0391\u0399"), true);
  assert.equal(sameParty("alice", "\u0430lice"), false, "Cyrillic a is another name");
  assert.equal(partyId("alice") === partyId("\u0430lice"), false);
  n++;
}

// No check yet: unverified. The note counts names and does not authenticate them.
{
  const s = await fresh();
  const act = await work(s, "agent-a");
  const v = await verifyChainStrict(s.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.equal(statusOf(v, act.hash), "unverified");
  assert.equal(v.independent_verify.live, false);
  assert.equal(v.independent_verify.counts, "names");
  assert.equal(v.independent_verify.verifier_identity, "unauthenticated-name");
  assert.equal(v.independent_verify.verifier_ids_authenticated, false);
  assert.equal(v.independent_verify.cryptographically_bound, false);
  assert.match(v.independent_verify.note, /tamper-evident/);
  assert.match(v.independent_verify.note, /name strings/);
  assert.match(v.independent_verify.note, /not authenticated parties/);
  assert.equal(v.independent_verify.note.includes("signed"), false);
  assert.equal(v.independent_verify.note.includes("immutable"), false);
  n++;
}

// Self-verify is refused, including case-fold aliases. A refusal receipt is sealed.
{
  const s = await fresh();
  const act = await work(s, "agent-a");
  const before = s.receipts.length;
  const aliases = ["agent-a", "Agent-A", " agent-a ", "agent-\u200ba", "\uff41gent-a"];
  for (const alias of aliases) {
    await assert.rejects(() => applyVerify(s, T, {
      target_receipt_hash: act.hash,
      verifier_id: alias,
      verifier_tier: "open",
      result: "pass",
    }), (err) => {
      assert.equal(err.code, SELF_CERTIFY_REFUSED);
      assert.equal(err.extra.refusal_receipt.sealed, true);
      assert.equal(err.sessionDirty, true);
      assert.equal(err.extra.written, false);
      assert.equal(err.extra.refusal_receipt.verifier_ids_authenticated, false);
      return true;
    });
  }
  assert.equal(s.receipts.filter((r) => r.event === "verify").length, 0);
  const refusal = s.receipts[s.receipts.length - 1].payload.refusal;
  const { hash, ...rest } = refusal;
  assert.equal(await sha256Hex(canonicalize(rest)), hash);
  assert.equal(refusal.writer_key, partyId(refusal.writer_id));
  assert.equal(s.receipts.length, before + aliases.length);
  const v = await verifyChainStrict(s.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.equal(statusOf(v, act.hash), "unverified");
  n++;
}

// A decoy writer_id must not hide the sealed attribution agent.
{
  const s = await fresh();
  const act = await work(s, "decoy", {
    agent_id: "agent-x",
    caller_identity: "agent:agent-x",
    issuer_kind: "agent",
  });
  assert.equal(act.writer_id, "decoy");
  assert.equal(act.payload.agent_id, "agent-x");
  assert.equal(act.payload.attribution.agent_id, "agent-x");
  const ids = sealedWriterIds(act);
  assert.ok(ids.some((id) => sameParty(id, "decoy")));
  assert.ok(ids.some((id) => sameParty(id, "agent-x")));
  for (const alias of ["agent-x", "Agent-X", "decoy", "agent:agent-x", "agent: agent-x", "AGENT:AGENT-X"]) {
    await assert.rejects(() => applyVerify(s, T, {
      target_receipt_hash: act.hash,
      verifier_id: alias,
      verifier_tier: "open",
    }), (err) => err.code === SELF_CERTIFY_REFUSED);
  }
  const callerOnly = { event: "exec", payload: { caller_identity: "agent:agent-x" } };
  const callerIds = sealedWriterIds(callerOnly);
  assert.ok(callerIds.some((id) => sameParty(id, "agent:agent-x")));
  assert.ok(callerIds.some((id) => sameParty(id, "agent-x")));
  for (const alias of ["agent:agent-x", "agent: agent-x", "AGENT:AGENT-X"]) {
    assert.equal(realVerify.matchesAnyWriter(alias, callerIds), true, alias);
  }
  const row = await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "open" });
  assert.equal(row.payload.verification.writer_id, "agent-x");
  assert.ok(row.payload.verification.writer_ids.some((id) => sameParty(id, "decoy")));
  const v = await verifyChainStrict(s.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.equal(statusOf(v, act.hash), "verified-by-1-names");
  n++;
}

// A caller cannot rename the writer. A receipt with no writer cannot be upgraded. A bad tier writes nothing.
{
  const s = await fresh();
  const act = await work(s, "agent-a");
  const bare = await fresh();
  const unnamed = await work(bare);
  const n0 = s.receipts.length;
  const n1 = bare.receipts.length;
  await assert.rejects(() => applyVerify(s, T, {
    target_receipt_hash: act.hash,
    verifier_id: "lab-b",
    verifier_tier: "permissioned",
    writer_id: "someone-else",
  }), (err) => err.code === "VERIFY-WRITER-MISMATCH");
  await assert.rejects(() => applyVerify(bare, T, {
    target_receipt_hash: unnamed.hash,
    verifier_id: "lab-b",
    verifier_tier: "open",
  }), (err) => err.code === "VERIFY-WRITER-ABSENT");
  await assert.rejects(() => applyVerify(s, T, {
    target_receipt_hash: act.hash,
    verifier_id: "lab-c",
    verifier_tier: "root",
  }), (err) => err.code === "VERIFY-TIER");
  const badWriter = await fresh();
  await assert.rejects(() => recordIntent(badWriter, {
    slug: "foldlock",
    op: "health",
    payload: {},
    payloadText: "{}",
    writerId: "\u200b\u200b",
  }, T), (err) => err.code === "WRITER-ID-INVALID");
  assert.equal(badWriter.receipts.some((r) => r.event === "exec"), false);
  assert.equal(s.receipts.length, n0);
  assert.equal(bare.receipts.length, n1);
  n++;
}

// Distinct names count. Repeats and case folds do not. Confusables do. The runtime sets result.
{
  const s = await fresh();
  const act = await work(s, "agent-a");
  const row = await applyVerify(s, T, {
    target_receipt_hash: act.hash,
    verifier_id: "lab-b",
    verifier_tier: "open",
    result: "fail",
    checked_at: "1999-01-01T00:00:00.000Z",
  });
  const body = row.payload.verification;
  assert.equal(body.result, "pass");
  assert.equal(body.checked_at, T);
  assert.equal(body.names_differ, true);
  assert.equal(body.verifier_identity, "unauthenticated-name");
  assert.equal(body.verifier_ids_authenticated, false);
  assert.equal(body.counts, "names");
  assert.equal(body.confusable_skeleton, false);
  assert.equal(body.signed, false);
  assert.match(body.note, /name strings/);
  let v = await verifyChainStrict(s.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.equal(statusOf(v, act.hash), "verified-by-1-names");
  await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: " Lab-B ", verifier_tier: "permissioned" });
  v = await verifyChainStrict(s.receipts);
  assert.equal(statusOf(v, act.hash), "verified-by-1-names");
  const extra = ["l\u0430b-b", "lab-\u0432", "\u03b1ab-c"];
  for (const name of extra) {
    assert.equal(sameParty(name, "lab-b"), false, name);
    await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: name, verifier_tier: "open" });
  }
  v = await verifyChainStrict(s.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.equal(statusOf(v, act.hash), "verified-by-4-names");
  assert.equal(countIndependent([
    { verifier_id: "Lab-B", result: "pass" },
    { verifier_id: "lab-b", result: "pass" },
    { verifier_id: "l\u0430b-b", result: "pass" },
  ], ["agent-a"]), 2);
  n++;
}

// A spliced row in any sealed writer name does not upgrade the status.
{
  const s = await fresh();
  const act = await work(s, "agent-a");
  await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "open" });
  const cloned = JSON.parse(JSON.stringify(s.receipts));
  const row = cloned.find((r) => r.event === "verify");
  const core = {
    target_receipt_hash: act.hash,
    verifier_id: "Agent-A",
    verifier_tier: "open",
    result: "pass",
    checked_at: T,
  };
  row.payload.verification = {
    ...row.payload.verification,
    ...core,
    link: await sha256Hex(canonicalize(core)),
    names_differ: true,
    verifier_ids_authenticated: false,
  };
  const spliced = await reseal(cloned);
  const v = await verifyChainStrict(spliced);
  assert.ok(codes(v).includes(SELF_CERTIFY_REFUSED), JSON.stringify(v.independent_verify.errors));
  const exec = spliced.find((r) => r.event === "exec");
  assert.equal(statusOf(v, exec.hash), "unverified");
  n++;
}

// An edited target fails. A result that disagrees with the bytes is VERIFY-RESULT.
{
  const s = await fresh();
  const act = await work(s, "agent-a");
  await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "open" });
  const edited = await reseal(s.receipts.map((r) => {
    if (r.event !== "exec") return r;
    return { ...r, payload: { ...r.payload, result: { ...r.payload.result, status: 500 } } };
  }));
  const v = await verifyChainStrict(edited);
  assert.equal(v.ok, false);
  assert.ok(codes(v).includes("VERIFY-TARGET-MISMATCH"), JSON.stringify(v.independent_verify.errors));
  const exec = edited.find((r) => r.event === "exec");
  assert.equal(statusOf(v, exec.hash), "unverified");

  const lied = JSON.parse(JSON.stringify(s.receipts));
  const verifyRow = lied.find((r) => r.event === "verify");
  const liedCore = {
    target_receipt_hash: act.hash,
    verifier_id: "lab-b",
    verifier_tier: "open",
    result: "fail",
    checked_at: T,
  };
  verifyRow.payload.verification = {
    ...verifyRow.payload.verification,
    ...liedCore,
    link: await sha256Hex(canonicalize(liedCore)),
    names_differ: false,
    verifier_ids_authenticated: false,
  };
  const liedChain = await reseal(lied);
  const liedView = await verifyChainStrict(liedChain);
  assert.ok(codes(liedView).includes("VERIFY-RESULT"), JSON.stringify(liedView.independent_verify.errors));
  assert.equal(liedView.independent_verify.errors.some((e) => e.code === "VERIFY-TARGET-MISMATCH" && e.seq === verifyRow.seq), false);
  n++;
}

// A broken target body cannot be recorded as a pass. A later target does not count. A bad refusal hash fails.
{
  const s = await fresh();
  const act = await work(s, "agent-a");
  act.payload = { ...act.payload, marker: "edited" };
  const row = await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "open", result: "pass" });
  assert.equal(row.payload.verification.result, "fail");
  const broken = await verifyChainStrict(s.receipts);
  assert.ok(codes(broken).includes("VERIFY-TARGET-MISMATCH"));
  assert.equal(statusOf(broken, act.hash), "unverified");

  const ordered = await fresh();
  const good = await work(ordered, "agent-a");
  await applyVerify(ordered, T, { target_receipt_hash: good.hash, verifier_id: "lab-b", verifier_tier: "open" });
  const moved = JSON.parse(JSON.stringify(ordered.receipts));
  const execAt = moved.findIndex((r) => r.event === "exec");
  const verAt = moved.findIndex((r) => r.event === "verify");
  const swap = moved[execAt];
  moved[execAt] = moved[verAt];
  moved[verAt] = swap;
  const forward = await realVerify.verifyIndependent(moved);
  assert.ok(forward.errors.some((e) => e.code === "VERIFY-TARGET-MISMATCH"));
  assert.equal(forward.receipts.find((r) => r.target_receipt_hash === good.hash).status, "unverified");

  const refusedSession = await fresh();
  const refusedAct = await work(refusedSession, "agent-a");
  await assert.rejects(() => applyVerify(refusedSession, T, { target_receipt_hash: refusedAct.hash, verifier_id: "agent-a", verifier_tier: "open" }), (err) => err.code === SELF_CERTIFY_REFUSED);
  const host = JSON.parse(JSON.stringify(refusedSession.receipts));
  host.find((r) => r.event === "refused").payload.refusal.hash = "ab".repeat(32);
  const tamper = await reseal(host);
  const tv = await verifyChainStrict(tamper);
  assert.ok(codes(tv).includes("REFUSAL-HASH-MISMATCH"), JSON.stringify(tv.independent_verify.errors));
  n++;
}

// The refusal stays on the Durable Object after the 403.
{
  assert.equal(isSessionMutatePath("/v1/session/" + "sess_" + "a".repeat(32) + "/verify", "POST"), true);
  const handler = (await import("../src/index.js")).default.fetch;
  const TOKEN = "rib072-operator-token";
  const env = { SESSION: memorySessionNamespace({}), RUNTIME_TOKEN: TOKEN };
  const call = (method, path, body) => handler(new Request("https://rt.example" + path, {
    method,
    headers: { "content-type": "application/json", Authorization: "Bearer " + TOKEN },
    ...(method === "POST" ? { body: JSON.stringify(body || {}) } : {}),
  }), env);
  const open = await (await call("POST", "/v1/session/open", {})).json();
  const sid = open.session.id;
  const ran = await (await call("POST", `/v1/session/${sid}/exec`, { slug: "foldlock", op: "health", payload: {}, writer_id: "agent-a", confirm: true })).json();
  assert.equal(ran.ok, true, JSON.stringify(ran).slice(0, 400));
  const self = await call("POST", `/v1/session/${sid}/verify`, {
    target_receipt_hash: ran.receipt.hash,
    verifier_id: "AGENT-A",
    verifier_tier: "open",
  });
  const selfBody = await self.json();
  assert.equal(self.status, 403);
  assert.equal(selfBody.code, SELF_CERTIFY_REFUSED);
  assert.equal(selfBody.refusal_receipt.sealed, true);
  const stored = await (await call("GET", `/v1/session/${sid}/receipts`)).json();
  assert.ok(stored.receipts.some((r) => r.event === "refused" && r.payload.refusal && r.payload.refusal.code === SELF_CERTIFY_REFUSED));
  const spec = await (await handler(new Request("https://rt.example/openapi.json"), {})).json();
  const summary = spec.paths["/v1/session/{id}/verify"].post.summary;
  assert.match(summary, /SELF-CERTIFY-REFUSED/);
  assert.match(summary, /unauthenticated-name/);
  assert.match(summary, /name strings/);
  assert.equal(summary.includes("immutable"), false);
  n++;
}

// Wording. Correction 2026-12-10 is in the design. No key is minted.
{
  const src = readFileSync(join(root, "src/independent-verify.js"), "utf8");
  const design = readFileSync(join(root, "docs/designs/AZRT-INDEPENDENT-VERIFY-1.0.md"), "utf8");
  const paper = readFileSync(join(root, "docs/INDEPENDENT-VERIFY.md"), "utf8");
  const schema = readFileSync(join(root, "docs/2.0/RECEIPT-SCHEMA.md"), "utf8");
  const contract = readFileSync(join(root, "docs/2.0/REFUSAL-CONTRACT.md"), "utf8");
  assert.equal(src.includes("immutable"), false);
  assert.equal(design.includes("immutable"), false);
  assert.match(src, /tamper-evident/);
  assert.match(design, /2026-12-10/);
  assert.match(design, /unauthenticated-name/);
  assert.match(design, /name strings/);
  assert.match(paper, /unauthenticated-name/);
  assert.match(schema, /verified-by-N-names/);
  assert.match(contract, /attribution\.agent_id/);
  assert.equal(VERIFY_NOTE.includes("signed"), false);
  assert.equal(src.includes("generateKey"), false);
  assert.match(design, /Aziel Eliab/);
  assert.match(design, /not live/i);
  n++;
}

function cloningNamespace(Session) {
  return {
    getByName() {
      const store = new Map();
      const storage = {
        get: async (k) => {
          const v = store.get(k);
          return v == null ? v : JSON.parse(JSON.stringify(v));
        },
        put: async (k, v) => {
          store.set(k, JSON.parse(JSON.stringify(v)));
        },
        setAlarm: async () => {},
        deleteAlarm: async () => {},
      };
      return new Session({ storage }, {});
    },
  };
}

async function refusalStored(ns) {
  const id = newSessionId();
  const stub = ns.getByName(id);
  const send = async (action, body, method = "POST") => {
    const res = await stub.fetch(new Request("https://session/" + action, {
      method,
      headers: { "content-type": "application/json" },
      ...(method === "GET" ? {} : { body: JSON.stringify(body || {}) }),
    }));
    return { status: res.status, body: await res.json() };
  };
  const opened = await send("open", { id, version: "2.0.0-rc1", source: "worker" });
  if (!opened.body.ok) return false;
  const intent = await send("intent", { slug: "foldlock", op: "health", payload: {}, payload_text: "{}", writer_id: "agent-a" });
  if (!intent.body.ok) return false;
  const committed = await send("commit", {
    intent: intent.body.intent,
    status: 200,
    latency_ms: 1,
    request_digest: "a",
    response_digest: "b",
    engine: ENGINE,
  });
  if (!committed.body.ok || !committed.body.receipt) return false;
  const denied = await send("verify", { target_receipt_hash: committed.body.receipt.hash, verifier_id: "agent-a", verifier_tier: "open" });
  if (denied.status !== 403) return false;
  const listed = await send("receipts", null, "GET");
  const rows = listed.body.receipts || [];
  return rows.some((r) => r.event === "refused" && r.payload && r.payload.refusal && r.payload.refusal.code === SELF_CERTIFY_REFUSED);
}

const holds = {
  "drop-case": async (mod) => (mod ? mod.sameParty : sameParty)("Agent-A", "agent-a") === true,
  "drop-space": async (mod) => (mod ? mod.sameParty : sameParty)("agent a", "agenta") === true,
  "drop-nfkc": async (mod) => (mod ? mod.sameParty : sameParty)("\uff41gent-a", "agent-a") === true,
  "drop-ignorables": async (mod) => (mod ? mod.sameParty : sameParty)("agent-\u200ba", "agent-a") === true,
  "count-repeats": async (mod) => (mod ? mod.countIndependent : countIndependent)([
    { verifier_id: "lab-b", result: "pass" },
    { verifier_id: "Lab-B", result: "pass" },
  ], ["agent-a"]) === 1,
};

await kill("drop-case", "src/independent-verify.js", [
  ["  let out = String(value)\n    .toLowerCase()\n    .replace(/\\u00df/g, \"ss\")", "  let out = String(value)\n    .replace(/\\u00df/g, \"ss\")"],
], holds["drop-case"]);

await kill("drop-space", "src/independent-verify.js", [
  ["      .replace(/\\p{White_Space}/gu, \"\"), // RIB072-SPACE\n", ""],
], holds["drop-space"]);

await kill("drop-nfkc", "src/independent-verify.js", [
  ["      .normalize(\"NFKC\") // RIB072-NFKC\n", ""],
], holds["drop-nfkc"]);

await kill("drop-ignorables", "src/independent-verify.js", [
  ["      .replace(/\\p{Default_Ignorable_Code_Point}/gu, \"\") // RIB072-IGNORABLE\n", ""],
], holds["drop-ignorables"]);

await kill("count-repeats", "src/independent-verify.js", [
  ["const keys = new Set(); // RIB072-NAME-SET", "const keys = []; // RIB072-NAME-SET"],
  ["keys.add(key);", "keys.push(key);"],
  ["return keys.size; // RIB072-NAME-COUNT", "return keys.length; // RIB072-NAME-COUNT"],
], holds["count-repeats"]);

await kill("caller-writer-fallback", "src/independent-verify.js", [
  ["return out; // RIB072-ALL-WRITERS", "return out.slice(0, 1); // RIB072-ALL-WRITERS"],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "decoy", { agent_id: "agent-x", caller_identity: "agent:agent-x", issuer_kind: "agent" });
  const plan = mod ? mod.planVerification : planVerification;
  const out = await plan(s.receipts, { target_receipt_hash: act.hash, verifier_id: "agent-x", verifier_tier: "open" }, T);
  return out.code === SELF_CERTIFY_REFUSED;
});

await kill("REFUSAL-HASH-MISMATCH", "src/independent-verify.js", [
  ["if (again !== hash) errors.push({ seq: r.seq, code: \"REFUSAL-HASH-MISMATCH\" }); // RIB072-REFUSAL-HASH", "if (false && again !== hash) errors.push({ seq: r.seq, code: \"REFUSAL-HASH-MISMATCH\" }); // RIB072-REFUSAL-HASH"],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "agent-a");
  try { await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "agent-a", verifier_tier: "open" }); } catch { /* sealed */ }
  const host = JSON.parse(JSON.stringify(s.receipts));
  host.find((r) => r.event === "refused").payload.refusal.hash = "ab".repeat(32);
  const view = await (mod ? mod.verifyIndependent : realVerify.verifyIndependent)(await reseal(host));
  return view.errors.some((e) => e.code === "REFUSAL-HASH-MISMATCH");
});

await kill("targetIndex<i", "src/independent-verify.js", [
  ["targetIndex >= 0 && targetIndex < i ? list[targetIndex] : null; // RIB072-BEFORE", "targetIndex >= 0 ? list[targetIndex] : null; // RIB072-BEFORE"],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "agent-a");
  await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "open" });
  const moved = JSON.parse(JSON.stringify(s.receipts));
  const execAt = moved.findIndex((r) => r.event === "exec");
  const verAt = moved.findIndex((r) => r.event === "verify");
  const swap = moved[execAt];
  moved[execAt] = moved[verAt];
  moved[verAt] = swap;
  const view = await (mod ? mod.verifyIndependent : realVerify.verifyIndependent)(moved);
  const status = view.receipts.find((r) => r.target_receipt_hash === act.hash).status;
  return status === "unverified" && view.errors.some((e) => e.code === "VERIFY-TARGET-MISMATCH");
});

await kill("tier-check", "src/independent-verify.js", [
  ["if (!TIERS.has(tier)) return fail(400, \"VERIFY-TIER\", \"verifier_tier must be open or permissioned\"); // RIB072-TIER", "if (false && !TIERS.has(tier)) return fail(400, \"VERIFY-TIER\", \"verifier_tier must be open or permissioned\"); // RIB072-TIER"],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "agent-a");
  const plan = mod ? mod.planVerification : planVerification;
  const out = await plan(s.receipts, { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "root" }, T);
  return out.code === "VERIFY-TIER";
});

await kill("WRITER-ID-INVALID", "src/session-core.js", [
  ["if (!got.ok) { // RIB072-WRITER-INVALID", "if (false && !got.ok) { // RIB072-WRITER-INVALID"],
], async (mod) => {
  const s = (mod ? mod.openSession : openSession)({ id: newSessionId(), now: T, version: "2.0.0-rc1" });
  await (mod ? mod.applyOpen : applyOpen)(s, T, {});
  let code = null;
  try {
    await (mod ? mod.recordIntent : recordIntent)(s, { slug: "foldlock", op: "health", payload: {}, payloadText: "{}", writerId: "\u200b" }, T);
  } catch (err) {
    code = err.code;
  }
  return code === "WRITER-ID-INVALID";
});

await kill("VERIFY-RESULT", "src/independent-verify.js", [
  ["if (body.result !== expected) errors.push({ seq: r.seq, code: \"VERIFY-RESULT\" }); // RIB072-RESULT\n", ""],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "agent-a");
  await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "open" });
  const lied = JSON.parse(JSON.stringify(s.receipts));
  const verifyRow = lied.find((r) => r.event === "verify");
  const core = { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "open", result: "fail", checked_at: T };
  verifyRow.payload.verification = { ...verifyRow.payload.verification, ...core, link: await sha256Hex(canonicalize(core)), verifier_ids_authenticated: false };
  const view = await (mod ? mod.verifyIndependent : realVerify.verifyIndependent)(await reseal(lied));
  return view.errors.some((e) => e.code === "VERIFY-RESULT");
});

await kill("writer-key", "src/independent-verify.js", [
  ["if (refusal.writer_key !== partyId(refusal.writer_id)) errors.push({ seq: r.seq, code: \"REFUSAL-WRITER-KEY\" }); // RIB072-WRITER-KEY\n", ""],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "agent-a");
  try { await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "agent-a", verifier_tier: "open" }); } catch { /* sealed */ }
  const host = JSON.parse(JSON.stringify(s.receipts));
  const refusal = host.find((r) => r.event === "refused").payload.refusal;
  refusal.writer_key = "not-the-writer";
  const { hash: _h, ...rest } = refusal;
  refusal.hash = await sha256Hex(canonicalize(rest));
  const view = await (mod ? mod.verifyIndependent : realVerify.verifyIndependent)(await reseal(host));
  return view.errors.some((e) => e.code === "REFUSAL-WRITER-KEY");
});

await kill("sessionDirty", "src/session-core.js", [
  ["err.sessionDirty = true; // RIB072-DIRTY", "err.sessionDirty = false; // RIB072-DIRTY"],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "agent-a");
  const apply = mod ? mod.applyVerify : applyVerify;
  let dirty = false;
  try {
    await apply(s, T, { target_receipt_hash: act.hash, verifier_id: "agent-a", verifier_tier: "open" });
  } catch (err) {
    dirty = err.sessionDirty === true;
  }
  return dirty;
});

async function loneReceipt(assign) {
  const rec = { kind: "aziel-runtime.receipt", event: "exec", seq: 1, prev_hash: "0".repeat(64), payload: {} };
  assign(rec);
  rec.hash = await realVerify.receiptBodyHash(rec);
  return rec;
}

const singleFields = [
  ["drop-receipt-writer", "  pushFolded(receipt.writer_id, out, seen); // RIB072-F-RECEIPT-WRITER\n", (r) => { r.writer_id = "solo-writer"; }, "solo-writer"],
  ["drop-receipt-agent", "  pushFolded(receipt.agent_id, out, seen); // RIB072-F-RECEIPT-AGENT\n", (r) => { r.agent_id = "solo-agent"; }, "solo-agent"],
  ["drop-payload-writer", "  pushFolded(payload.writer_id, out, seen); // RIB072-F-PAYLOAD-WRITER\n", (r) => { r.payload.writer_id = "solo-payload-writer"; }, "solo-payload-writer"],
  ["drop-payload-agent", "  pushFolded(payload.agent_id, out, seen); // RIB072-F-PAYLOAD-AGENT\n", (r) => { r.payload.agent_id = "solo-payload-agent"; }, "solo-payload-agent"],
  ["drop-intent-writer", "  pushFolded(intent.writer_id, out, seen); // RIB072-F-INTENT-WRITER\n", (r) => { r.payload.intent = { writer_id: "solo-intent" }; }, "solo-intent"],
  ["drop-attr-agent", "  pushFolded(attribution.agent_id, out, seen); // RIB072-F-ATTR-AGENT\n", (r) => { r.payload.attribution = { agent_id: "solo-attr" }; }, "solo-attr"],
  ["drop-intent-attr-agent", "  pushFolded(intentAttribution.agent_id, out, seen); // RIB072-F-INTENT-ATTR-AGENT\n", (r) => { r.payload.intent = { attribution: { agent_id: "solo-intent-attr" } }; }, "solo-intent-attr"],
  ["drop-receipt-caller", "  pushCaller(receipt.caller_identity, out, seen); // RIB072-F-RECEIPT-CALLER\n", (r) => { r.caller_identity = "agent:solo-receipt"; }, "agent:solo-receipt"],
  ["drop-payload-caller", "  pushCaller(payload.caller_identity, out, seen); // RIB072-F-PAYLOAD-CALLER\n", (r) => { r.payload.caller_identity = "agent:solo-payload"; }, "agent:solo-payload"],
  ["drop-attr-caller", "  pushCaller(attribution.caller_identity, out, seen); // RIB072-F-ATTR-CALLER\n", (r) => { r.payload.attribution = { caller_identity: "agent:solo-attr-caller" }; }, "agent:solo-attr-caller"],
];
for (const [id, anchor, assign, name] of singleFields) {
  await kill(id, "src/independent-verify.js", [[anchor, ""]], async (mod) => {
    const rec = await loneReceipt(assign);
    const plan = mod ? mod.planVerification : planVerification;
    const out = await plan([rec], { target_receipt_hash: rec.hash, verifier_id: name, verifier_tier: "open" }, T);
    return out.code === SELF_CERTIFY_REFUSED;
  });
}

await kill("colon-tail", "src/independent-verify.js", [
  ["  pushFolded(raw.slice(cut + 1).trim(), out, seen); // RIB072-COLON-TAIL\n", ""],
], async (mod) => {
  const rec = await loneReceipt((r) => { r.payload.caller_identity = "agent:agent-x"; });
  const plan = mod ? mod.planVerification : planVerification;
  const out = await plan([rec], { target_receipt_hash: rec.hash, verifier_id: "agent-x", verifier_tier: "open" }, T);
  return out.code === SELF_CERTIFY_REFUSED;
});

await kill("normalize-before-slice", "src/independent-verify.js", [
  ["  const folded = partyId(raw); // RIB072-NORMALIZE-FIRST", "  const folded = partyId(String(raw).trim().slice(0, 128)); // RIB072-NORMALIZE-FIRST"],
], async (mod) => {
  const fn = mod ? mod.takePartyName : realVerify.takePartyName;
  const padded = "\u200b".repeat(200) + "agent-z";
  const got = fn(padded);
  return got.ok === true && (mod ? mod.sameParty : sameParty)(got.value, "agent-z");
});

await kill("80-char-cap", "src/independent-verify.js", [
  ["  if (clipped.length > 80) return { ok: false }; // RIB072-CAP\n", ""],
], async (mod) => {
  const fn = mod ? mod.takePartyName : realVerify.takePartyName;
  return fn("a".repeat(81)).ok === false;
});

await kill("refusal-verifier-id", "src/independent-verify.js", [
  ["    verifier_id, // RIB072-REFUSAL-VERIFIER-FIELD", "    verifier_id: \"not-the-caller\", // RIB072-REFUSAL-VERIFIER-FIELD"],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "agent-a");
  const plan = mod ? mod.planVerification : planVerification;
  const out = await plan(s.receipts, { target_receipt_hash: act.hash, verifier_id: "agent-a", verifier_tier: "open" }, T);
  return out.refusal && partyId(out.refusal.verifier_id) === partyId("agent-a");
});

await kill("refuse-while-paused", "src/session-core.js", [
  ["  refuseWhilePaused(session, \"verify\"); // RIB072-PAUSED\n", ""],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "agent-a");
  s.paused = true;
  const apply = mod ? mod.applyVerify : applyVerify;
  let code = null;
  try {
    await apply(s, T, { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "open" });
  } catch (err) {
    code = err.code;
  }
  return code === "SESSION-PAUSED";
});

await kill("writer-keys-list", "src/independent-verify.js", [
  ["if (target) { // RIB072-WRITER-KEYS", "if (false && target) { // RIB072-WRITER-KEYS"],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "decoy", { agent_id: "agent-x", caller_identity: "agent:agent-x", issuer_kind: "agent" });
  try { await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "agent-x", verifier_tier: "open" }); } catch { /* sealed */ }
  const host = JSON.parse(JSON.stringify(s.receipts));
  const refusal = host.find((r) => r.event === "refused").payload.refusal;
  assert.ok(refusal.writer_keys.length > 1);
  refusal.writer_keys = refusal.writer_keys.slice(0, 1);
  const { hash: _h, ...rest } = refusal;
  refusal.hash = await sha256Hex(canonicalize(rest));
  const view = await (mod ? mod.verifyIndependent : realVerify.verifyIndependent)(await reseal(host));
  return view.errors.some((e) => e.code === "REFUSAL-WRITER-KEY");
});

await kill("not-self-flag", "src/independent-verify.js", [
  ["writers.length > 0 && !self && link === body.link", "writers.length > 0 && link === body.link"],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "agent-a");
  await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "open" });
  const cloned = JSON.parse(JSON.stringify(s.receipts));
  const row = cloned.find((r) => r.event === "verify");
  const core = { target_receipt_hash: act.hash, verifier_id: "agent-a", verifier_tier: "open", result: "pass", checked_at: T };
  row.payload.verification = { ...row.payload.verification, ...core, link: await sha256Hex(canonicalize(core)), verifier_ids_authenticated: false };
  const view = await (mod ? mod.verifyIndependent : realVerify.verifyIndependent)(await reseal(cloned));
  const selfRow = view.rows.find((r) => sameParty(r.verifier_id, "agent-a"));
  return selfRow && selfRow.counts === false;
});

await kill("count-skip-writer", "src/independent-verify.js", [
  ["    if (matchesAnyWriter(row.verifier_id, list)) continue; // RIB072-SKIP-WRITER\n", ""],
], async (mod) => {
  const fn = mod ? mod.countIndependent : countIndependent;
  return fn([{ verifier_id: "agent-a", result: "pass" }], ["agent-a"]) === 0;
});

await kill("sessionDirty-persistence", "src/session-do.js", [
  ["if (err && err.sessionDirty) await this.save(session); // RIB072-SAVE\n", ""],
], async (mod) => {
  const Session = mod ? mod.RuntimeSession : RuntimeSession;
  return refusalStored(cloningNamespace(Session));
});

function localJson(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", ...headers } });
}

async function sessionCall(mod, method, path, body) {
  const TOKEN = "rib072-operator-token";
  const handler = mod ? mod.handleSessionRequest : handleSessionRequest;
  const res = await handler(new Request("https://rt.example" + path, {
    method,
    headers: { "content-type": "application/json", Authorization: "Bearer " + TOKEN },
    ...(method === "POST" ? { body: JSON.stringify(body || {}) } : {}),
  }), { SESSION: memorySessionNamespace({}), RUNTIME_TOKEN: TOKEN }, {
    json: localJson,
    extra: () => ({}),
    PRODUCTS: [],
    BY_SLUG: {},
    upstreamFetch: async () => { throw new Error("upstream"); },
  });
  return { status: res.status, body: await res.json() };
}

async function forgedVerify(mutate) {
  const s = await fresh();
  const act = await work(s, "agent-a");
  await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "open" });
  const cloned = JSON.parse(JSON.stringify(s.receipts));
  const row = cloned.find((r) => r.event === "verify");
  await mutate(row, act);
  return { act, viewOf: async (mod) => (mod ? mod.verifyIndependent : realVerify.verifyIndependent)(await reseal(cloned)) };
}

await kill("chain-link", "src/independent-verify.js", [
  ["if (link !== body.link) errors.push({ seq: r.seq, code: \"VERIFY-LINK\" }); // RIB072-LINK", "if (false && link !== body.link) errors.push({ seq: r.seq, code: \"VERIFY-LINK\" }); // RIB072-LINK"],
], async (mod) => {
  const forged = await forgedVerify((row) => { row.payload.verification.verifier_tier = "permissioned"; });
  const view = await forged.viewOf(mod);
  return view.ok === false && view.errors.some((e) => e.code === "VERIFY-LINK");
});

await kill("chain-tier", "src/independent-verify.js", [
  ["if (!TIERS.has(body.verifier_tier)) errors.push({ seq: r.seq, code: \"VERIFY-TIER\" }); // RIB072-TIER-ROW", "if (false && !TIERS.has(body.verifier_tier)) errors.push({ seq: r.seq, code: \"VERIFY-TIER\" }); // RIB072-TIER-ROW"],
], async (mod) => {
  const forged = await forgedVerify(async (row, act) => {
    const core = { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "root", result: "pass", checked_at: T };
    row.payload.verification = { ...row.payload.verification, ...core, link: await sha256Hex(canonicalize(core)) };
  });
  const view = await forged.viewOf(mod);
  return view.ok === false && view.errors.some((e) => e.code === "VERIFY-TIER");
});

await kill("chain-hash-only", "src/independent-verify.js", [
  ["if (!infoOk) errors.push({ seq: r.seq, code: \"VERIFY-HASH-ONLY\" }); // RIB072-HASH-ONLY", "if (false && !infoOk) errors.push({ seq: r.seq, code: \"VERIFY-HASH-ONLY\" }); // RIB072-HASH-ONLY"],
], async (mod) => {
  const forged = await forgedVerify((row) => { row.payload.verification.signed = true; });
  const view = await forged.viewOf(mod);
  return view.ok === false && view.errors.some((e) => e.code === "VERIFY-HASH-ONLY");
});

await kill("chain-spec", "src/independent-verify.js", [
  ["if (!body || body.spec !== VERIFY_SPEC) { // RIB072-SPEC", "if (false && (!body || body.spec !== VERIFY_SPEC)) { // RIB072-SPEC"],
], async (mod) => {
  const forged = await forgedVerify((row) => { row.payload.verification.spec = "OTHER"; });
  const view = await forged.viewOf(mod);
  return view.ok === false && view.errors.some((e) => e.code === "VERIFY-SPEC");
});

await kill("chain-refusal-verifier-key", "src/independent-verify.js", [
  ["if (refusal.verifier_key !== partyId(refusal.verifier_id)) errors.push({ seq: r.seq, code: \"REFUSAL-VERIFIER-ID\" }); // RIB072-REFUSAL-VERIFIER\n", ""],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "agent-a");
  try { await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "agent-a", verifier_tier: "open" }); } catch { /* sealed */ }
  const host = JSON.parse(JSON.stringify(s.receipts));
  const refusal = host.find((r) => r.event === "refused").payload.refusal;
  refusal.verifier_key = "not-the-verifier";
  const { hash: _h, ...rest } = refusal;
  refusal.hash = await sha256Hex(canonicalize(rest));
  const view = await (mod ? mod.verifyIndependent : realVerify.verifyIndependent)(await reseal(host));
  return view.ok === false && view.errors.some((e) => e.code === "REFUSAL-VERIFIER-ID");
});

await kill("chain-self-error", "src/independent-verify.js", [
  ["if (!writers.length || matchesAnyWriter(body.verifier_id, writers)) errors.push({ seq: r.seq, code: SELF_CERTIFY_REFUSED }); // RIB072-SELF-ERROR", "if (false && (!writers.length || matchesAnyWriter(body.verifier_id, writers))) errors.push({ seq: r.seq, code: SELF_CERTIFY_REFUSED }); // RIB072-SELF-ERROR"],
], async (mod) => {
  const forged = await forgedVerify(async (row, act) => {
    const core = { target_receipt_hash: act.hash, verifier_id: "agent-a", verifier_tier: "open", result: "pass", checked_at: T };
    row.payload.verification = { ...row.payload.verification, ...core, link: await sha256Hex(canonicalize(core)), names_differ: true, verifier_ids_authenticated: false };
  });
  const view = await forged.viewOf(mod);
  return view.ok === false && view.errors.some((e) => e.code === "SELF-CERTIFY-REFUSED");
});

await kill("colon-first", "src/independent-verify.js", [
  ["const cut = raw.indexOf(\":\"); // RIB072-COLON-FIRST", "const cut = raw.lastIndexOf(\":\"); // RIB072-COLON-FIRST"],
], async (mod) => {
  const rec = await loneReceipt((r) => { r.payload.caller_identity = "runtime:agent:agent-x"; });
  const ids = (mod ? mod.sealedWriterIds : sealedWriterIds)(rec);
  return ids.some((id) => sameParty(id, "agent:agent-x")) && !ids.some((id) => sameParty(id, "agent-x") && !sameParty(id, "agent:agent-x"));
});

await kill("drop-intent-caller", "src/independent-verify.js", [
  ["  pushCaller(intent.caller_identity, out, seen); // RIB072-F-INTENT-CALLER\n", ""],
], async (mod) => {
  const rec = await loneReceipt((r) => { r.payload.intent = { caller_identity: "agent:solo-intent-caller" }; });
  const plan = mod ? mod.planVerification : planVerification;
  const out = await plan([rec], { target_receipt_hash: rec.hash, verifier_id: "agent:solo-intent-caller", verifier_tier: "open" }, T);
  return out.code === SELF_CERTIFY_REFUSED;
});

await kill("drop-intent-attr-caller", "src/independent-verify.js", [
  ["  pushCaller(intentAttribution.caller_identity, out, seen); // RIB072-F-INTENT-ATTR-CALLER\n", ""],
], async (mod) => {
  const rec = await loneReceipt((r) => { r.payload.intent = { attribution: { caller_identity: "agent:solo-intent-attr-caller" } }; });
  const plan = mod ? mod.planVerification : planVerification;
  const out = await plan([rec], { target_receipt_hash: rec.hash, verifier_id: "agent:solo-intent-attr-caller", verifier_tier: "open" }, T);
  return out.code === SELF_CERTIFY_REFUSED;
});

await kill("closed-guard", "src/session-core.js", [
  ["  if (session.closed) throw sessionError(409, \"session_closed\", \"session is sealed; no further stamps\", { session_id: session.id }); // RIB072-CLOSED\n", ""],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "agent-a");
  s.closed = true;
  const apply = mod ? mod.applyVerify : applyVerify;
  let code = null;
  try { await apply(s, T, { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "open" }); } catch (err) { code = err.code; }
  return code === "session_closed";
});

await kill("stopped-guard", "src/session-core.js", [
  ["  refuseStopped(session); // RIB072-STOPPED\n", ""],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "agent-a");
  s.writer_stopped = true;
  const apply = mod ? mod.applyVerify : applyVerify;
  let code = null;
  try { await apply(s, T, { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "open" }); } catch (err) { code = err.code; }
  return code === "SESSION-STOPPED";
});

await kill("room-guard", "src/session-core.js", [
  ["  requireReceiptRoom(session); // RIB072-ROOM\n", ""],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "agent-a");
  while (s.receipts.length < 64) s.receipts.push({ hash: "0".repeat(64), event: "pad" });
  const apply = mod ? mod.applyVerify : applyVerify;
  let code = null;
  try { await apply(s, T, {}); } catch (err) { code = err.code; }
  return code === "receipt_cap";
});

await kill("body-token", "src/session-http.js", [
  ["    if (bodyHasOperatorToken(body)) return bodyTokenRefuse(json); // RIB072-BODY-TOKEN\n", ""],
], async (mod) => {
  const sid = "sess_" + "a".repeat(32);
  const got = await sessionCall(mod, "POST", `/v1/session/${sid}/verify`, { runtime_token: "rt_secret", verifier_id: "lab-b", verifier_tier: "open" });
  return got.status === 400 && got.body.code === "TOKEN-BODY-REFUSED";
});

await kill("event-bind", "src/independent-verify.js", [
  ["if (r.event !== \"verify\") continue; // RIB072-EVENT", "if (r.event !== \"verify\" && !(r.payload && r.payload.verification)) continue; // RIB072-EVENT"],
], async (mod) => {
  const forged = await forgedVerify((row) => { row.event = "note"; });
  const view = await forged.viewOf(mod);
  const status = view.receipts.find((r) => r.event === "exec").status;
  return view.ok === true && status === "unverified";
});

await kill("writer-keys-not-array", "src/independent-verify.js", [
  ["if (target) { // RIB072-WRITER-KEYS", "if (target && Array.isArray(refusal.writer_keys)) { // RIB072-WRITER-KEYS"],
], async (mod) => {
  const s = await fresh();
  const act = await work(s, "agent-a");
  try { await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "agent-a", verifier_tier: "open" }); } catch { /* sealed */ }
  const host = JSON.parse(JSON.stringify(s.receipts));
  const refusal = host.find((r) => r.event === "refused").payload.refusal;
  refusal.writer_keys = "not-an-array";
  const { hash: _h, ...rest } = refusal;
  refusal.hash = await sha256Hex(canonicalize(rest));
  const view = await (mod ? mod.verifyIndependent : realVerify.verifyIndependent)(await reseal(host));
  return view.errors.some((e) => e.code === "REFUSAL-WRITER-KEY");
});

await kill("count-info-gate", "src/independent-verify.js", [
  ["&& TIERS.has(body.verifier_tier) && infoOk; // RIB072-NOT-SELF", "; // RIB072-NOT-SELF"],
], async (mod) => {
  const flags = [
    ["live", true],
    ["verifier_identity", "authenticated-party"],
    ["counts", "parties"],
    ["confusable_skeleton", true],
    ["names_differ", false],
    ["verifier_ids_authenticated", true],
    ["signature", "ab"],
    ["cryptographically_bound", true],
  ];
  for (const [key, value] of flags) {
    const forged = await forgedVerify((row) => { row.payload.verification[key] = value; });
    const view = await forged.viewOf(mod);
    const status = view.receipts.find((r) => r.event === "exec").status;
    if (status === "verified-by-1-names") return false;
  }
  return true;
});

await kill("infoOk-signature", "src/independent-verify.js", [
  ["body.signature == null && ", ""],
], async (mod) => {
  const forged = await forgedVerify((row) => { row.payload.verification.signature = "ab"; });
  const view = await forged.viewOf(mod);
  const status = view.receipts.find((r) => r.event === "exec").status;
  return !(view.ok === true && status === "verified-by-1-names");
});

await kill("infoOk-bound", "src/independent-verify.js", [
  ["body.cryptographically_bound === false && ", ""],
], async (mod) => {
  const forged = await forgedVerify((row) => { row.payload.verification.cryptographically_bound = true; });
  const view = await forged.viewOf(mod);
  const status = view.receipts.find((r) => r.event === "exec").status;
  return !(view.ok === true && status === "verified-by-1-names");
});

const digest = createHash("sha256").update(readFileSync(join(root, "src/independent-verify.js"))).digest("hex");
console.log(`verify-rib-072: ${n} checks ok`);
console.log(`digest ${digest}`);
console.log("mutant table");
for (const row of table) console.log(`${row.mutant}\tkilled`);
assert.equal(verificationLabel(1), "verified-by-1-names");
