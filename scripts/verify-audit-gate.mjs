/**
 * AZRT-AUDIT-GATE-1.0 offline checks. GET /v1/anchor must not report ANCHOR-OK while the newest
 * verified auditor receipt is AUDIT-FAIL (2026-12-07..: AUDIT-TSA-BAD on witness statements 248/250/251
 * left the runtime answering ANCHOR-OK). Pure gate + source wiring; no network.
 * Run: node scripts/verify-audit-gate.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { ANCHOR_CODES, HEAD_MATCH, auditGate, anchorGateVerdict, checkStatementAgainstRuntime } from "../src/anchor.js";

const aud = (verdict) => ({ ok: true, n: 9, latest: { statement: { n: 9, verdict, audited_at: "2026-12-09T21:36:34.967Z" } } });
let n = 0;
const t = (f) => { f(); n++; };
t(() => assert.deepEqual(auditGate(aud("AUDIT-FAIL")), { blocks: true, verdict: "AUDIT-FAIL", n: 9, at: "2026-12-09T21:36:34.967Z" }));
t(() => assert.equal(auditGate(aud("AUDIT-PASS")).blocks, false));
t(() => assert.equal(auditGate(aud("AUDIT-EMPTY")).blocks, false));
// an unverified or unreachable audit log is reported by log_verified, it does not block here
t(() => assert.equal(auditGate({ ok: false, code: "ANCHOR-UNREACHABLE" }).blocks, false));
t(() => assert.equal(auditGate(null).blocks, false));
t(() => assert.equal(auditGate({ ok: true, latest: { statement: {} } }).blocks, false));
t(() => assert.equal(ANCHOR_CODES.auditFail, "ANCHOR-AUDIT-FAIL"));

// Wiring: the endpoint must feed every gate into one verdict. Dropping the audit gate fails this.
const src = fs.readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const anchorSrc = fs.readFileSync(new URL("../src/anchor.js", import.meta.url), "utf8");
const at = src.indexOf("const audit_gate = anchor.auditGate(audits)");
assert.ok(at > 0, "gate is wired into GET /v1/anchor");
const block = src.slice(at, at + 4500);
t(() => assert.match(block, /const audit_gate = anchor\.auditGate\(audits\)/));
t(() => assert.match(block, /auditGate: audit_gate/));
t(() => assert.match(block, /blocking: verdict\.blocking/));
t(() => assert.match(block, /code: verdict\.code/));
t(() => assert.match(block, /^\s+audit_gate,$/m));
t(() => assert.match(block, /json\(body, 503,/));
t(() => assert.doesNotMatch(block, /blocking:\s*\[.*BUILD-WITNESS-PENDING.*\]/));
t(() => assert.match(anchorSrc, /if \(gate && gate\.blocks\) blocking\.push\(ANCHOR_CODES\.auditFail\)/));
t(() => assert.match(anchorSrc, /code: ok \? "ANCHOR-OK" : blocking\[0\]/));
t(() => assert.match(anchorSrc, /if \(seen\.has\(blocking\[i\]\)\) continue/));

// Same code from slot-1 and quorum is listed once, first-seen. Pending stays ahead of quorum.
t(() => {
  const dup = anchorGateVerdict({
    primaryOk: false,
    anchors: { ok: false, code: "ANCHOR-MISSING" },
    buildBlocks: false,
    witnessQuorum: { ok: false, code: "ANCHOR-MISSING" },
    auditGate: { blocks: false },
  });
  assert.deepEqual(dup.blocking, ["ANCHOR-MISSING"]);
  assert.equal(dup.code, "ANCHOR-MISSING");
  assert.equal(dup.ok, false);
});
t(() => {
  const ordered = anchorGateVerdict({
    primaryOk: false,
    anchors: { ok: true },
    buildBlocks: true,
    buildWitness: { code: "BUILD-WITNESS-PENDING" },
    witnessQuorum: { ok: false, code: "ANCHOR-MISMATCH" },
    auditGate: { blocks: true },
  });
  assert.deepEqual(ordered.blocking, ["ANCHOR-MISMATCH", "BUILD-WITNESS-PENDING", "ANCHOR-AUDIT-FAIL"]);
  assert.equal(ordered.blocking.filter((c) => c === "ANCHOR-MISMATCH").length, 1);
});
t(() => {
  const pendingThenQuorum = anchorGateVerdict({
    primaryOk: true,
    anchors: { ok: true },
    buildBlocks: true,
    buildWitness: { code: "BUILD-WITNESS-PENDING" },
    witnessQuorum: { ok: false, code: "WITNESS-QUORUM-NOT-MET" },
    auditGate: { blocks: false },
  });
  assert.deepEqual(pendingThenQuorum.blocking, ["BUILD-WITNESS-PENDING", "WITNESS-QUORUM-NOT-MET"]);
  assert.equal(pendingThenQuorum.code, "BUILD-WITNESS-PENDING");
  assert.equal(pendingThenQuorum.ok, false);
});
t(() => {
  const distinct = anchorGateVerdict({
    primaryOk: false,
    anchors: { ok: false, code: "ANCHOR-UNREACHABLE" },
    buildBlocks: true,
    buildWitness: { code: "BUILD-WITNESS-PENDING" },
    witnessQuorum: { ok: false, code: "WITNESS-QUORUM-BAD-POLICY" },
    auditGate: { blocks: true },
  });
  assert.deepEqual(distinct.blocking, ["ANCHOR-UNREACHABLE", "BUILD-WITNESS-PENDING", "WITNESS-QUORUM-BAD-POLICY", "ANCHOR-AUDIT-FAIL"]);
});
t(() => {
  const pass = anchorGateVerdict({
    primaryOk: true,
    anchors: { ok: true },
    buildBlocks: false,
    witnessQuorum: { ok: true, code: "WITNESS-QUORUM-OK" },
    auditGate: { blocks: false },
  });
  assert.deepEqual(pass, { ok: true, code: "ANCHOR-OK", blocking: [] });
});
t(() => {
  const start = anchorSrc.indexOf("export async function checkStatementAgainstRuntime");
  const end = anchorSrc.indexOf("export function anchoredThrough");
  const fn = anchorSrc.slice(start, end);
  const store = fn.slice(fn.indexOf('[["aznews", aznewsCall], ["4dmap", mapCall]]'));
  assert.ok(store.includes("aznews") && store.includes("4dmap"));
  assert.match(store, /code: ok \? HEAD_MATCH : ANCHOR_CODES\.mismatch/);
  assert.doesNotMatch(store, /ANCHOR-OK/);
});

{
  const hashA = "aa".repeat(32);
  const hashB = "bb".repeat(32);
  const statement = { heads: { stores: { aznews: { n: 2, cp_hash: hashA }, "4dmap": { n: 3, cp_hash: hashB } } } };
  const aznewsCall = async () => ({ checkpoints: [{ n: 2, cp_hash: hashA }] });
  const mapCall = async () => ({ checkpoints: [{ n: 3, cp_hash: hashB }] });
  const matched = await checkStatementAgainstRuntime({}, statement, { aznewsCall, mapCall });
  assert.equal(matched.ok, true);
  assert.deepEqual(matched.results.map((row) => row.c), ["aznews", "4dmap"]);
  assert.deepEqual(matched.results.map((row) => row.code), [HEAD_MATCH, HEAD_MATCH]);
  assert.equal(JSON.stringify(matched).includes("ANCHOR-OK"), false);
  const split = await checkStatementAgainstRuntime({}, statement, {
    aznewsCall: async () => ({ checkpoints: [{ n: 2, cp_hash: "cc".repeat(32) }] }),
    mapCall,
  });
  assert.equal(split.ok, false);
  assert.equal(split.results.find((row) => row.c === "aznews").code, ANCHOR_CODES.mismatch);
  assert.equal(split.results.find((row) => row.c === "4dmap").code, HEAD_MATCH);
  assert.equal(JSON.stringify(split).includes("ANCHOR-OK"), false);
  n++;
}

// A dropped gate must fail the same check the live body has to pass.
function assertBlocking(body, status, blocking) {
  assert.equal(body.ok, blocking.length === 0);
  assert.deepEqual(body.blocking, blocking);
  assert.equal(body.code, blocking.length ? blocking[0] : "ANCHOR-OK");
  if (blocking.includes("ANCHOR-AUDIT-FAIL")) assert.equal(body.audit_gate.blocks, true);
  if (blocking.length) assert.equal(JSON.stringify(body).includes("ANCHOR-OK"), false, JSON.stringify(body).slice(0, 500));
  if (status === 503) {
    assert.equal(body.build_witness.status, "pending");
    assert.equal(body.code, "BUILD-WITNESS-PENDING");
  }
}
function verdictSource(body) {
  const logOk = Boolean(body.witness && body.witness.log_verified);
  const checkOk = Boolean(body.latest && body.latest.runtime_check && body.latest.runtime_check.ok);
  return {
    primaryOk: logOk && checkOk,
    anchors: logOk ? { ok: true } : { ok: false, code: (body.witness && body.witness.log_code) || ANCHOR_CODES.missing },
    buildBlocks: Boolean(body.build_witness && (body.build_witness.status === "failed" || body.build_witness.status === "pending")),
    buildWitness: body.build_witness,
    witnessQuorum: body.witness_quorum,
    auditGate: body.audit_gate,
  };
}
function withoutGate(source, code) {
  const slot1 = source.primaryOk ? null : (source.anchors && source.anchors.ok ? ANCHOR_CODES.mismatch : (source.anchors && source.anchors.code) || ANCHOR_CODES.missing);
  const build = source.buildBlocks ? ((source.buildWitness && source.buildWitness.code) || "BUILD-WITNESS-MISMATCH") : null;
  const quorum = !source.witnessQuorum || source.witnessQuorum.ok !== true ? ((source.witnessQuorum && source.witnessQuorum.code) || "WITNESS-QUORUM-NOT-MET") : null;
  const audit = source.auditGate && source.auditGate.blocks ? ANCHOR_CODES.auditFail : null;
  const next = {
    ...source,
    witnessQuorum: source.witnessQuorum ? { ...source.witnessQuorum } : source.witnessQuorum,
    auditGate: source.auditGate ? { ...source.auditGate } : source.auditGate,
  };
  if (slot1 === code) next.primaryOk = true;
  if (build === code) next.buildBlocks = false;
  if (quorum === code) next.witnessQuorum = { ...(source.witnessQuorum || {}), ok: true, code: "WITNESS-QUORUM-OK" };
  if (audit === code) next.auditGate = { ...(source.auditGate || {}), blocks: false };
  return next;
}
function assertDropFails(body, status, blocking) {
  const source = verdictSource(body);
  const full = anchorGateVerdict(source);
  assert.deepEqual(full.blocking, body.blocking, "live blocking must come from anchorGateVerdict");
  assert.deepEqual(full.blocking, blocking);
  for (const code of blocking) {
    const dropped = withoutGate(source, code);
    const got = anchorGateVerdict(dropped);
    assert.equal(got.blocking.includes(code), false, code);
    assert.deepEqual(got.blocking, blocking.filter((c) => c !== code), code);
    const mutant = {
      ...body,
      ok: got.ok,
      code: got.code,
      blocking: got.blocking,
      audit_gate: dropped.auditGate,
      build_witness: buildCodeOf(source) === code ? { ...body.build_witness, status: "self_consistent" } : body.build_witness,
    };
    assert.throws(() => assertBlocking(mutant, status, blocking), (err) => err instanceof assert.AssertionError);
  }
}
function buildCodeOf(source) {
  return source.buildBlocks ? ((source.buildWitness && source.buildWitness.code) || "BUILD-WITNESS-MISMATCH") : null;
}

// HTTP: both gates, each gate alone, and all passing. The 503 branch must keep the audit gate.
{
  const { HEAD_MATCH } = await import("../src/anchor.js");
  const { memoryChainWriterNamespace } = await import("../src/chainlock/writer-do.js");
  const { append } = await import("../src/chainlock/ops.js");
  const { storeFor } = await import("../src/chainlock/store.js");
  const A = await import("../src/anchor.js");
  const handler = (await import("../src/index.js")).default.fetch;
  const { softwareMeta } = await import("../src/software-catalog.js");
  const CL = memoryChainWriterNamespace({});
  await append(storeFor({ CHAINLOCK: CL }), { c: "acts", s: "a", f: "first" });
  await append(storeFor({ CHAINLOCK: CL }), { c: "session", s: "s", f: "second" });
  const realHeads = await A.collectHeads({ CHAINLOCK: CL }, { storeFor });
  const SHA = "3221bbe47c04873575957d4f6220133e65039111";
  const VID = "38a05023-5835-4ce0-a203-a53fb11382e6";
  const VID2 = "11111111-2222-4333-8444-555555555555";
  const auditFail = { ok: true, n: 9, latest: { statement: { n: 9, verdict: "AUDIT-FAIL", audited_at: "2026-12-09T21:36:34.967Z" } } };
  const auditPass = { ok: true, n: 9, latest: { statement: { n: 9, verdict: "AUDIT-PASS", audited_at: "2026-12-09T21:36:34.967Z" } } };
  const call = async (env, statement, audits, query = "") => {
    A.seedAnchorMemo("anchors", { ok: true, n: 1, latest: { statement: { n: 1, observed_at: statement.observed_at, heads: statement.heads || { chains: realHeads.chains, stores: {} }, git_sha: statement.git_sha || SHA, build: statement.build || { git_sha: SHA, version_id: VID } }, statement_hash: "1".padStart(64, "0") }, entries: [] });
    A.seedAnchorMemo("audits", audits);
    const res = await handler(new Request("https://rt.example/v1/anchor" + query), env);
    return { status: res.status, retry: res.headers.get("retry-after"), body: await res.json() };
  };
  const matched = { CHAINLOCK: CL, GIT_SHA: SHA, CF_VERSION_METADATA: { id: VID, tag: "", timestamp: "2026-10-01T00:00:00Z" } };
  const meta = softwareMeta(matched);
  const fresh = { CHAINLOCK: CL, GIT_SHA: "fe340841daabb2e65368622e1667c56bee8b51c1", CF_VERSION_METADATA: { id: VID2, tag: "", timestamp: new Date(Date.now() - 60_000).toISOString() } };
  const observed = new Date(Date.now() - 10 * 60_000).toISOString();
  const pass = await call({ ...matched, GIT_SHA: meta.git_sha }, { observed_at: observed, git_sha: meta.git_sha, build: { git_sha: meta.git_sha, version_id: meta.version_id } }, auditPass);
  assert.equal(pass.status, 200);
  assertBlocking(pass.body, 200, []);
  assert.equal(pass.body.latest.runtime_check.results.every((row) => row.code === HEAD_MATCH), true);
  assert.equal(pass.body.witness_quorum.witnesses[0].code, HEAD_MATCH);
  const rest = JSON.parse(JSON.stringify(pass.body));
  delete rest.code;
  assert.equal(JSON.stringify(rest).includes("ANCHOR-OK"), false);
  const auditOnly = await call({ ...matched, GIT_SHA: meta.git_sha }, { observed_at: observed, git_sha: meta.git_sha, build: { git_sha: meta.git_sha, version_id: meta.version_id } }, auditFail);
  assert.equal(auditOnly.status, 409);
  assertBlocking(auditOnly.body, 409, ["ANCHOR-AUDIT-FAIL"]);
  assertDropFails(auditOnly.body, 409, ["ANCHOR-AUDIT-FAIL"]);
  const pendingOnly = await call(fresh, { observed_at: observed }, auditPass);
  assert.equal(pendingOnly.status, 503);
  assert.ok(Number(pendingOnly.retry) >= 30);
  assertBlocking(pendingOnly.body, 503, ["BUILD-WITNESS-PENDING"]);
  assert.equal(pendingOnly.body.audit_gate.blocks, false);
  const both = await call(fresh, { observed_at: observed }, auditFail);
  assert.equal(both.status, 503);
  assert.ok(Number(both.retry) >= 30);
  assertBlocking(both.body, 503, ["BUILD-WITNESS-PENDING", "ANCHOR-AUDIT-FAIL"]);
  assert.equal(both.body.audit_gate.blocks, true);
  assertDropFails(both.body, 503, ["BUILD-WITNESS-PENDING", "ANCHOR-AUDIT-FAIL"]);
  assert.equal(JSON.stringify(both.body).includes("ANCHOR-OK"), false);
  const quorum = await call({ ...matched, GIT_SHA: meta.git_sha }, { observed_at: observed, git_sha: meta.git_sha, build: { git_sha: meta.git_sha, version_id: meta.version_id } }, auditPass, "?require_quorum=2");
  assert.equal(quorum.status, 409);
  assertBlocking(quorum.body, 409, ["WITNESS-QUORUM-NOT-MET"]);
  assert.equal(quorum.body.witness_quorum.quorum.required, 2);
  assert.equal(quorum.body.witness_quorum.witnesses[0].code, HEAD_MATCH);
  assert.equal(quorum.body.latest.runtime_check.results.every((row) => row.code === HEAD_MATCH), true);
  assert.equal(JSON.stringify(quorum.body.latest.runtime_check).includes("ANCHOR-OK"), false);
  assert.equal(JSON.stringify(quorum.body.witness_quorum.witnesses).includes("ANCHOR-OK"), false);
  assertDropFails(quorum.body, 409, ["WITNESS-QUORUM-NOT-MET"]);
  const pendingQuorum = await call(fresh, { observed_at: observed }, auditPass, "?require_quorum=2");
  assert.equal(pendingQuorum.status, 503);
  assert.ok(Number(pendingQuorum.retry) >= 30);
  assertBlocking(pendingQuorum.body, 503, ["BUILD-WITNESS-PENDING", "WITNESS-QUORUM-NOT-MET"]);
  assert.equal(pendingQuorum.body.blocking[0], "BUILD-WITNESS-PENDING");
  assert.equal(pendingQuorum.body.witness_quorum.witnesses[0].code, HEAD_MATCH);
  assert.equal(pendingQuorum.body.latest.runtime_check.results.every((row) => row.code === HEAD_MATCH), true);
  assertDropFails(pendingQuorum.body, 503, ["BUILD-WITNESS-PENDING", "WITNESS-QUORUM-NOT-MET"]);
  const pendingQuorumAudit = await call(fresh, { observed_at: observed }, auditFail, "?require_quorum=2");
  assert.equal(pendingQuorumAudit.status, 503);
  assertBlocking(pendingQuorumAudit.body, 503, ["BUILD-WITNESS-PENDING", "WITNESS-QUORUM-NOT-MET", "ANCHOR-AUDIT-FAIL"]);
  assert.equal(pendingQuorumAudit.body.code, "BUILD-WITNESS-PENDING");
  assertDropFails(pendingQuorumAudit.body, 503, ["BUILD-WITNESS-PENDING", "WITNESS-QUORUM-NOT-MET", "ANCHOR-AUDIT-FAIL"]);
  const mixedHeads = {
    chains: realHeads.chains.map((h, i) => (i === realHeads.chains.length - 1 ? { ...h, h: "ab".repeat(32) } : { ...h })),
    stores: {},
  };
  const mixed = await call({ ...matched, GIT_SHA: meta.git_sha }, { observed_at: observed, git_sha: meta.git_sha, build: { git_sha: meta.git_sha, version_id: meta.version_id }, heads: mixedHeads }, auditPass);
  assert.equal(mixed.status, 409);
  assertBlocking(mixed.body, 409, ["ANCHOR-MISMATCH"]);
  assert.equal(mixed.body.blocking.filter((c) => c === "ANCHOR-MISMATCH").length, 1);
  const nested = mixed.body.latest.runtime_check.results.map((row) => row.code);
  assert.ok(nested.includes(HEAD_MATCH), nested.join(","));
  assert.ok(nested.includes("ANCHOR-MISMATCH"), nested.join(","));
  assert.equal(nested.includes("ANCHOR-OK"), false);
  assert.equal(mixed.body.witness_quorum.witnesses[0].code, "ANCHOR-MISMATCH");
  assert.equal(JSON.stringify(mixed.body).includes("ANCHOR-OK"), false);
  assertDropFails(mixed.body, 409, ["ANCHOR-MISMATCH"]);
  const spec = await (await handler(new Request("https://rt.example/openapi.json"), {})).json();
  assert.match(spec.paths["/v1/anchor"].get.summary, /blocking/);
  assert.match(spec.paths["/v1/anchor"].get.summary, /HEAD-MATCH/);
  assert.match(spec.paths["/v1/anchor"].get.summary, /does not stay 409 ANCHOR-AUDIT-FAIL/);
  A.resetAnchorMemo();
  n++;
}
console.log(`audit-gate: ${n} passed`);
