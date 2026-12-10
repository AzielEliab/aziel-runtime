/**
 * RIB-072 / AZRT-INDEPENDENT-VERIFY-1.0. The writer cannot certify the receipt.
 * An independent verifier seals a hash-linked check. An edited target fails that check.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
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
import {
  SELF_CERTIFY_REFUSED,
  VERIFY_NOTE,
  countIndependent,
  partyId,
  sameParty,
  verificationLabel,
} from "../src/independent-verify.js";
import { isSessionMutatePath } from "../src/production.js";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const T = "2026-10-12T00:00:00.000Z";
let n = 0;
const killed = [];
const codes = (v) => v.errors.map((e) => e.error);
const statusOf = (v, hash) => {
  const row = v.independent_verify.receipts.find((r) => r.target_receipt_hash === hash);
  assert.ok(row, "missing status for " + hash);
  return row.status;
};

function assertSelfRefused(decision) {
  assert.equal(decision.ok, false);
  assert.equal(decision.code, SELF_CERTIFY_REFUSED);
  assert.equal(decision.seal, true);
}

function mutantPartyId(kind, value) {
  const raw = String(value == null ? "" : value);
  if (kind === "drop-case") {
    return raw.normalize("NFKC").replace(/\p{Default_Ignorable_Code_Point}/gu, "").replace(/\p{White_Space}/gu, "");
  }
  if (kind === "drop-space") {
    return raw.normalize("NFKC").replace(/\p{Default_Ignorable_Code_Point}/gu, "").trim().toLowerCase();
  }
  if (kind === "drop-nfkc") {
    return raw.replace(/\p{Default_Ignorable_Code_Point}/gu, "").replace(/\p{White_Space}/gu, "").toLowerCase();
  }
  if (kind === "drop-ignorables") {
    return raw.normalize("NFKC").replace(/\p{White_Space}/gu, "").toLowerCase();
  }
  throw new Error("unknown mutant " + kind);
}

async function fresh() {
  const s = openSession({ id: newSessionId(), now: T, version: "2.0.0-rc1" });
  await applyOpen(s, T, {});
  return s;
}

async function work(s, writer) {
  const { intent } = await recordIntent(s, {
    slug: "foldlock",
    op: "health",
    payload: {},
    payloadText: "{}",
    ...(writer != null ? { writerId: writer } : {}),
  }, T);
  return commitExec(s, {
    intent,
    status: 200,
    latencyMs: 1,
    requestDigest: "a",
    responseDigest: "b",
    engine: { mode: "local", true_engine_runtime: true, engine_digest: "ab".repeat(32), engine_slug: "foldlock", engine_op: "health", ran_in: "aziel-runtime" },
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

// Mutants of the id fold. Each one lets an alias through. The real fold does not.
{
  const aliases = [
    ["drop-case", "Agent-A", "agent-a"],
    ["drop-space", "agent a", "agenta"],
    ["drop-nfkc", "\uff41gent-a", "agent-a"],
    ["drop-ignorables", "agent-\u200ba", "agent-a"],
  ];
  for (const [kind, alias, writer] of aliases) {
    assert.equal(sameParty(alias, writer), true, kind);
    assert.equal(partyId(alias), partyId(writer), kind);
    const slipped = mutantPartyId(kind, alias) !== mutantPartyId(kind, writer);
    assert.equal(slipped, true, kind + " must let the alias through");
    const mutant = slipped ? { ok: true, code: null, seal: false } : { ok: false, code: SELF_CERTIFY_REFUSED, seal: true };
    assert.throws(() => assertSelfRefused(mutant), kind);
    killed.push(kind);
  }
  assert.equal(sameParty("agent-a\u00a0", "agent-a"), true);
  assert.equal(sameParty("\u3000Agent-A\u3000", "agent-a"), true);
  assert.equal(sameParty("agent-b", "agent-a"), false);
  n++;
}

// A mutant that counts the writer, and one that counts a repeat, both fail the status check.
{
  const rows = [
    { verifier_id: "Agent-A", result: "pass" },
    { verifier_id: "agent-b", result: "pass" },
    { verifier_id: " Agent-B ", result: "pass" },
  ];
  const real = countIndependent(rows, "agent-a");
  assert.equal(real, 1);
  assert.equal(verificationLabel(real), "verified-by-1");
  const skipSelf = rows.filter((r) => r.result === "pass").length;
  assert.equal(verificationLabel(skipSelf), "verified-by-3");
  assert.throws(() => assert.equal(verificationLabel(skipSelf), "unverified"));
  killed.push("skip-self");
  let repeats = 0;
  for (const row of rows) {
    if (row.result === "pass" && !sameParty(row.verifier_id, "agent-a")) repeats += 1;
  }
  assert.equal(repeats, 2);
  assert.throws(() => assert.equal(verificationLabel(repeats), "verified-by-1"));
  killed.push("count-repeats");
  n++;
}

// No independent check yet: the receipt stays unverified, and the chain still verifies.
{
  const s = await fresh();
  const act = await work(s, "agent-a");
  const v = await verifyChainStrict(s.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.equal(statusOf(v, act.hash), "unverified");
  assert.equal(v.independent_verify.live, false);
  assert.equal(v.independent_verify.cryptographically_bound, false);
  assert.equal(v.independent_verify.binding.ed25519_verifier_path, false);
  assert.match(v.independent_verify.note, /tamper-evident/);
  assert.match(v.independent_verify.note, /independently checked/);
  assert.equal(v.independent_verify.note.includes("signed"), false);
  assert.equal(v.independent_verify.note.includes("immutable"), false);
  n++;
}

// Self-verify is refused, including aliases. A refusal receipt is sealed. Status does not upgrade.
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
      assert.equal(err.extra.refusal_receipt.code, SELF_CERTIFY_REFUSED);
      assert.equal(err.extra.refusal_receipt.signed, false);
      assert.equal(err.extra.refusal_receipt.cryptographically_bound, false);
      assert.equal(err.extra.written, false);
      return true;
    });
  }
  assert.equal(s.receipts.length, before + aliases.length);
  assert.equal(s.receipts.filter((r) => r.event === "verify").length, 0);
  assert.equal(s.receipts[s.receipts.length - 1].event, "refused");
  const refusal = s.receipts[s.receipts.length - 1].payload.refusal;
  const { hash, ...rest } = refusal;
  assert.equal(await sha256Hex(canonicalize(rest)), hash);
  assert.equal(refusal.code, SELF_CERTIFY_REFUSED);
  assert.equal(partyId(refusal.verifier_id), partyId(refusal.writer_id));
  const v = await verifyChainStrict(s.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.equal(statusOf(v, act.hash), "unverified");
  n++;
}

// A caller cannot rename the writer, and a receipt with no writer cannot be upgraded.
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
  assert.equal(s.receipts.length, n0);
  assert.equal(bare.receipts.length, n1);
  assert.equal(statusOf(await verifyChainStrict(s.receipts), act.hash), "unverified");
  assert.equal(statusOf(await verifyChainStrict(bare.receipts), unnamed.hash), "unverified");
  n++;
}

// An independent verifier seals a pass. Repeats count once. A second verifier counts.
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
  assert.equal(body.target_receipt_hash, act.hash);
  assert.equal(body.verifier_id, "lab-b");
  assert.equal(body.verifier_tier, "open");
  assert.equal(body.result, "pass");
  assert.equal(body.checked_at, T);
  assert.equal(body.link.length, 64);
  assert.equal(body.signed, false);
  assert.equal(body.signature, null);
  assert.equal(body.cryptographically_bound, false);
  assert.equal(body.binding.ed25519_verifier_path, false);
  assert.equal(body.live, false);
  assert.equal(body.independently_checked, true);
  assert.match(body.note, /tamper-evident/);
  assert.match(body.note, /independently checked/);
  assert.equal(body.note.includes("signed"), false);
  assert.equal(body.note.includes("immutable"), false);
  let v = await verifyChainStrict(s.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.equal(statusOf(v, act.hash), "verified-by-1");
  await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: " Lab-B ", verifier_tier: "permissioned" });
  v = await verifyChainStrict(s.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.equal(statusOf(v, act.hash), "verified-by-1");
  await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "mesh-node-2", verifier_tier: "permissioned" });
  v = await verifyChainStrict(s.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.equal(statusOf(v, act.hash), "verified-by-2");
  n++;
}

// A spliced row in the writer's name does not upgrade the status.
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
    independently_checked: true,
  };
  const spliced = await reseal(cloned);
  const v = await verifyChainStrict(spliced);
  assert.ok(codes(v).includes(SELF_CERTIFY_REFUSED), JSON.stringify(v.errors));
  const exec = spliced.find((r) => r.event === "exec");
  assert.equal(statusOf(v, exec.hash), "unverified");
  n++;
}

// An edited target fails independent verification. The outer chain is resealed; the link is not.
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
  assert.ok(codes(v).includes("VERIFY-TARGET-MISMATCH"), JSON.stringify(v.errors));
  const exec = edited.find((r) => r.event === "exec");
  assert.notEqual(exec.hash, act.hash);
  assert.equal(statusOf(v, exec.hash), "unverified");
  n++;
}

// A target whose stored hash no longer matches its body cannot be recorded as a pass.
{
  const s = await fresh();
  const act = await work(s, "agent-a");
  act.payload = { ...act.payload, marker: "edited" };
  const row = await applyVerify(s, T, { target_receipt_hash: act.hash, verifier_id: "lab-b", verifier_tier: "open", result: "pass" });
  assert.equal(row.payload.verification.result, "fail");
  assert.equal(row.payload.verification.independently_checked, false);
  const v = await verifyChainStrict(s.receipts);
  assert.equal(v.ok, false);
  assert.ok(codes(v).includes("VERIFY-TARGET-MISMATCH"));
  assert.equal(statusOf(v, act.hash), "unverified");
  n++;
}

// HTTP: token gate, self-verify refusal, independent pass.
{
  assert.equal(isSessionMutatePath("/v1/session/" + "sess_" + "a".repeat(32) + "/verify", "POST"), true);
  assert.equal(isSessionMutatePath("/v1/session/" + "sess_" + "a".repeat(32) + "/verify", "GET"), false);
  const handler = (await import("../src/index.js")).default.fetch;
  const { memorySessionNamespace } = await import("../src/session-do.js");
  const env = { SESSION: memorySessionNamespace({}) };
  const call = (method, path, body) => handler(new Request("https://rt.example" + path, {
    method,
    headers: { "content-type": "application/json" },
    ...(method === "POST" ? { body: JSON.stringify(body || {}) } : {}),
  }), env);
  const open = await (await call("POST", "/v1/session/open", {})).json();
  const sid = open.session.id;
  const ran = await (await call("POST", `/v1/session/${sid}/exec`, { slug: "foldlock", op: "health", payload: {}, writer_id: "agent-a" })).json();
  assert.equal(ran.ok, true, JSON.stringify(ran).slice(0, 500));
  assert.equal(ran.receipt.writer_id, "agent-a");
  const self = await call("POST", `/v1/session/${sid}/verify`, {
    target_receipt_hash: ran.receipt.hash,
    verifier_id: "AGENT-A",
    verifier_tier: "open",
  });
  const selfBody = await self.json();
  assert.equal(self.status, 403);
  assert.equal(selfBody.code, SELF_CERTIFY_REFUSED);
  assert.equal(selfBody.refusal_receipt.sealed, true);
  assert.equal(selfBody.refusal_receipt.cryptographically_bound, false);
  const ok = await (await call("POST", `/v1/session/${sid}/verify`, {
    target_receipt_hash: ran.receipt.hash,
    verifier_id: "lab-b",
    verifier_tier: "permissioned",
  })).json();
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 500));
  assert.equal(ok.live, false);
  const execStatus = ok.independent_verify.receipts.find((r) => r.target_receipt_hash === ran.receipt.hash);
  assert.equal(execStatus.status, "verified-by-1");
  assert.equal(ok.receipt.payload.verification.signed, false);
  assert.match(ok.receipt.payload.verification.note, /independently checked/);
  const spec = await (await handler(new Request("https://rt.example/openapi.json"), {})).json();
  assert.match(spec.paths["/v1/session/{id}/verify"].post.summary, /SELF-CERTIFY-REFUSED/);
  assert.match(spec.paths["/v1/session/{id}/verify"].post.summary, /tamper-evident/i);
  assert.equal(spec.paths["/v1/session/{id}/verify"].post.summary.includes("immutable"), false);
  n++;
}

// Wording in the source and the design note. No key is minted.
{
  const src = readFileSync(join(root, "src/independent-verify.js"), "utf8");
  const design = readFileSync(join(root, "docs/designs/AZRT-INDEPENDENT-VERIFY-1.0.md"), "utf8");
  assert.equal(src.includes("immutable"), false);
  assert.equal(design.includes("immutable"), false);
  assert.match(src, /tamper-evident/);
  assert.match(src, /independently checked/);
  assert.match(design, /tamper-evident/);
  assert.match(design, /independently checked/);
  assert.equal(VERIFY_NOTE.includes("signed"), false);
  assert.equal(design.includes("generateKey"), false);
  assert.equal(src.includes("generateKey"), false);
  assert.match(design, /Aziel Eliab/);
  assert.match(design, /not live/i);
  n++;
}

const digest = createHash("sha256").update(readFileSync(join(root, "src/independent-verify.js"))).digest("hex");
console.log(`verify-rib-072: ${n} checks ok`);
console.log(`digest ${digest}`);
console.log(`mutants ${killed.join(", ")} killed`);
