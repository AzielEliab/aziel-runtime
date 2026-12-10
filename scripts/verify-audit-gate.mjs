/**
 * AZRT-AUDIT-GATE-1.0 offline checks. GET /v1/anchor must not report ANCHOR-OK while the newest
 * verified auditor receipt is AUDIT-FAIL (2026-12-07..: AUDIT-TSA-BAD on witness statements 248/250/251
 * left the runtime answering ANCHOR-OK). Pure gate + source wiring; no network.
 * Run: node scripts/verify-audit-gate.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { ANCHOR_CODES, auditGate } from "../src/anchor.js";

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
function assertDropFails(body, blocking) {
  for (const code of blocking) {
    const mutant = {
      ...body,
      blocking: body.blocking.filter((c) => c !== code),
      audit_gate: code === "ANCHOR-AUDIT-FAIL" ? { ...(body.audit_gate || {}), blocks: false } : body.audit_gate,
    };
    assert.throws(() => assertBlocking(mutant, null, blocking), code);
  }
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
  const realHeads = await A.collectHeads({ CHAINLOCK: CL }, { storeFor });
  const SHA = "3221bbe47c04873575957d4f6220133e65039111";
  const VID = "38a05023-5835-4ce0-a203-a53fb11382e6";
  const VID2 = "11111111-2222-4333-8444-555555555555";
  const auditFail = { ok: true, n: 9, latest: { statement: { n: 9, verdict: "AUDIT-FAIL", audited_at: "2026-12-09T21:36:34.967Z" } } };
  const auditPass = { ok: true, n: 9, latest: { statement: { n: 9, verdict: "AUDIT-PASS", audited_at: "2026-12-09T21:36:34.967Z" } } };
  const call = async (env, statement, audits) => {
    A.seedAnchorMemo("anchors", { ok: true, n: 1, latest: { statement: { n: 1, observed_at: statement.observed_at, heads: { chains: realHeads.chains, stores: {} }, git_sha: SHA, build: { git_sha: SHA, version_id: VID } }, statement_hash: "1".padStart(64, "0") }, entries: [] });
    A.seedAnchorMemo("audits", audits);
    const res = await handler(new Request("https://rt.example/v1/anchor"), env);
    return { status: res.status, body: await res.json() };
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
  assertDropFails(auditOnly.body, ["ANCHOR-AUDIT-FAIL"]);
  const pendingOnly = await call(fresh, { observed_at: observed }, auditPass);
  assert.equal(pendingOnly.status, 503);
  assertBlocking(pendingOnly.body, 503, ["BUILD-WITNESS-PENDING"]);
  assert.equal(pendingOnly.body.audit_gate.blocks, false);
  const both = await call(fresh, { observed_at: observed }, auditFail);
  assert.equal(both.status, 503);
  assertBlocking(both.body, 503, ["BUILD-WITNESS-PENDING", "ANCHOR-AUDIT-FAIL"]);
  assert.equal(both.body.audit_gate.blocks, true);
  assertDropFails(both.body, ["BUILD-WITNESS-PENDING", "ANCHOR-AUDIT-FAIL"]);
  assert.equal(JSON.stringify(both.body).includes("ANCHOR-OK"), false);
  const spec = await (await handler(new Request("https://rt.example/openapi.json"), {})).json();
  assert.match(spec.paths["/v1/anchor"].get.summary, /blocking/);
  assert.match(spec.paths["/v1/anchor"].get.summary, /HEAD-MATCH/);
  assert.match(spec.paths["/v1/anchor"].get.summary, /does not stay 409 ANCHOR-AUDIT-FAIL/);
  A.resetAnchorMemo();
  n++;
}
console.log(`audit-gate: ${n} passed`);
