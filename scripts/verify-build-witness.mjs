/**
 * RIB-041 / AZRT-BUILD-WITNESS-1.0: newest witnessed build vs live build. Mismatch (incl. unknown live)
 * fails closed (409); a strict pending window gives ok:null/503, never 200; no witness -> not_checked.
 */
import assert from "node:assert/strict";
import * as A from "../src/anchor.js";
import { FUTURE_SKEW_MS, PENDING_MAX_MS, PENDING_MIN_BOUND_MS, PENDING_MAX_BOUND_MS, checkBuildWitness, liveBuildOf, pendingMaxMsOf, pendingWindow, witnessedBuildOf } from "../src/build-witness.js";
import { softwareMeta } from "../src/software-catalog.js";
import { memoryChainWriterNamespace } from "../src/chainlock/writer-do.js";
import { append } from "../src/chainlock/ops.js";
import { storeFor } from "../src/chainlock/store.js";

let n = 0;
const SHA = "3221bbe47c04873575957d4f6220133e65039111";
const SHA2 = "fe340841daabb2e65368622e1667c56bee8b51c1";
const VID = "38a05023-5835-4ce0-a203-a53fb11382e6";
const VID2 = "11111111-2222-4333-8444-555555555555";
const NOW = Date.parse("2026-10-13T16:00:00Z");
const OBS = "2026-10-13T15:50:00Z";
const row = (n, statement) => ({ statement: { n, observed_at: OBS, ...statement }, statement_hash: String(n).padStart(64, "0") });
const log = (...rows) => ({ ok: true, n: rows.length, latest: rows.at(-1), entries: rows });
const both = (sha = SHA, vid = VID) => ({ git_sha: sha, build: { git_sha: sha, version_id: vid } });
const cfLive = (sha, vid, ts) => liveBuildOf({ git_sha: sha, version_id: vid, version_id_source: "cf_version_metadata" }, { versionTimestamp: ts });
const chk = (anchors, live) => checkBuildWitness(anchors, live, { now: NOW });

// not_checked only when there is no verified log or no statement ever carried a build.
{
  for (const a of [null, { ok: false, code: "ANCHOR-UNREACHABLE" }, log(row(1, { heads: {} }))]) {
    const r = chk(a, liveBuildOf({ git_sha: SHA, version_id: VID }));
    assert.equal(r.status, "not_checked"); assert.equal(r.ok, null);
  }
  n++;
}
// (1) partial only when the WITNESS lacks a field; witness has it and live doesn't -> mismatch.
{
  const legacy = chk(log(row(1, { git_sha: SHA })), liveBuildOf({ git_sha: SHA, version_id: VID }));
  assert.equal(legacy.status, "partial"); assert.equal(legacy.ok, true); assert.deepEqual(legacy.not_compared, ["version_id"]);
  const liveLacks = chk(log(row(1, both())), liveBuildOf({ git_sha: SHA }));
  assert.equal(liveLacks.status, "failed"); assert.equal(liveLacks.code, "BUILD-WITNESS-MISMATCH");
  assert.deepEqual(liveLacks.diffs, [{ field: "version_id", witnessed: VID, live: null }]);
  const full = chk(log(row(1, both())), liveBuildOf({ git_sha: SHA.toUpperCase(), version_id: VID }));
  assert.equal(full.status, "self_consistent"); assert.equal(full.ok, true); assert.equal(full.independent, false); n++;
}
// (2) once a statement carries a build, an unknown live build is a mismatch, never 200.
{
  for (const live of [liveBuildOf({}), liveBuildOf({ git_sha: "junk" })]) {
    const r = chk(log(row(1, both())), live);
    assert.equal(r.ok, false); assert.equal(r.code, "BUILD-WITNESS-MISMATCH");
  }
  n++;
}
// (3) newest statement only: a build-less newest does not fall back to an older matching one.
{
  const r = chk(log(row(1, both()), row(2, { heads: {} })), liveBuildOf({ git_sha: SHA, version_id: VID }));
  assert.equal(r.ok, false); assert.equal(r.code, "BUILD-WITNESS-MISMATCH"); assert.match(r.reason, /newest/);
  const older = chk(log(row(1, both()), row(2, both(SHA2, VID2))), liveBuildOf({ git_sha: SHA, version_id: VID }));
  assert.equal(older.ok, false, "older matching statement never rescues the newest"); n++;
}
// (5) pending: all conditions hold -> pending, ok null.
{
  const fresh = new Date(NOW - 5 * 60_000).toISOString(); // after OBS, within window
  const r = chk(log(row(1, both())), cfLive(SHA2, VID2, fresh));
  assert.equal(r.status, "pending"); assert.equal(r.ok, null); assert.equal(r.code, "BUILD-WITNESS-PENDING");
  assert.equal(r.pending_since, fresh); assert.equal(r.last_witnessed.version_id, VID); n++;
  // Each failing condition is a hard mismatch.
  const cases = [
    ["var, not metadata", liveBuildOf({ git_sha: SHA2, version_id: VID2, version_id_source: "version_id_var" }, { versionTimestamp: fresh }), /cf_version_metadata/],
    ["rollback / old upload (older than observed_at)", cfLive(SHA2, VID2, "2026-10-13T15:00:00Z"), /rollback|old upload/],
    ["window expired", cfLive(SHA2, VID2, new Date(Date.parse(OBS) + 60_000).toISOString()), null],
    ["future timestamp", cfLive(SHA2, VID2, new Date(NOW + 10 * 60_000).toISOString()), /future/],
    ["no timestamp", cfLive(SHA2, VID2, null), /cf_version_metadata/],
  ];
  // window-expired needs now far past ts:
  for (const [why, live, re] of cases) {
    const now = why === "window expired" ? Date.parse(OBS) + 60_000 + PENDING_MAX_MS + 1 : NOW;
    const r2 = checkBuildWitness(log(row(1, both())), live, { now });
    assert.equal(r2.status, "failed", why); assert.equal(r2.ok, false, why);
    if (re) assert.match(r2.pending_rejected, re, why);
  }
  assert.equal(PENDING_MAX_MS, 4 * 60 * 60_000, "default window covers the real 2-3 h witness cadence");
  // Future skew is tight (5 s): 10 s ahead is not pending; 2 s ahead (clock jitter) still is.
  assert.equal(FUTURE_SKEW_MS, 5_000);
  const ahead10 = checkBuildWitness(log(row(1, both())), cfLive(SHA2, VID2, new Date(NOW + 10_000).toISOString()), { now: NOW });
  assert.equal(ahead10.status, "failed"); assert.match(ahead10.pending_rejected, /future/);
  const ahead2 = checkBuildWitness(log(row(1, both())), cfLive(SHA2, VID2, new Date(NOW + 2_000).toISOString()), { now: NOW });
  assert.equal(ahead2.status, "pending");
  const noObs = pendingWindow(cfLive(SHA2, VID2, new Date(NOW).toISOString()), { n: 1 }, NOW);
  assert.equal(noObs.pending, false); n++;
}
// Window vs the real schedule (AZBot live probe of 22ba95e / f50445ee): the witness runs every 2-3 h,
// not every 15 min. The exact live case was a hard 409; now it is pending (503), never a pass.
{
  const n34 = { n: 34, observed_at: "2026-10-17T00:25:21.080Z", git_sha: "cbb350992c4ab7b9f204c92b409d144a42c31545", build: { spec: "AZRT-BUILD-WITNESS-1.0", git_sha: "cbb350992c4ab7b9f204c92b409d144a42c31545", version_id: null } };
  const live = cfLive("22ba95e126410302ed85ebbdaaa314264de63f0a", "f50445ee-0fc3-42d8-9bfe-3cace58ab715", "2026-10-17T01:08:00Z");
  const L = { ok: true, n: 1, latest: { statement: n34 }, entries: [{ statement: n34 }] };
  const at = (iso, opts = {}) => checkBuildWitness(L, live, { now: Date.parse(iso), ...opts });
  const probe = at("2026-10-17T01:32:00Z");
  assert.equal(probe.status, "pending"); assert.equal(probe.ok, null); assert.equal(probe.code, "BUILD-WITNESS-PENDING");
  assert.equal(probe.pending_until, "2026-10-17T05:08:00.000Z"); assert.equal(probe.pending_max_minutes, 240); assert.equal(probe.pending_max_source, "default");
  assert.equal(at("2026-10-17T04:00:00Z").status, "pending", "3 h after deploy: still pending");
  const late = at("2026-10-17T05:08:00.001Z");
  assert.equal(late.status, "failed"); assert.equal(late.code, "BUILD-WITNESS-MISMATCH"); assert.match(late.pending_rejected, /expired/);
  // Rollback / stale-upload / var-sourced rules are unchanged by the wider window.
  const old = checkBuildWitness(L, cfLive("22ba95e126410302ed85ebbdaaa314264de63f0a", "f50445ee-0fc3-42d8-9bfe-3cace58ab715", "2026-10-17T00:20:00Z"), { now: Date.parse("2026-10-17T01:32:00Z") });
  assert.equal(old.status, "failed"); assert.match(old.pending_rejected, /rollback|old upload/); n++;
  // Configurable: BUILD_WITNESS_PENDING_MAX_MIN, clamped to [22 min, 12 h]; junk falls back to 4 h.
  assert.deepEqual(pendingMaxMsOf({}), { ms: PENDING_MAX_MS, source: "default" });
  assert.deepEqual(pendingMaxMsOf({ BUILD_WITNESS_PENDING_MAX_MIN: "60" }), { ms: 60 * 60_000, source: "BUILD_WITNESS_PENDING_MAX_MIN" });
  assert.equal(pendingMaxMsOf({ BUILD_WITNESS_PENDING_MAX_MIN: "1" }).ms, PENDING_MIN_BOUND_MS);
  assert.equal(PENDING_MIN_BOUND_MS, 22 * 60_000);
  assert.equal(pendingMaxMsOf({ BUILD_WITNESS_PENDING_MAX_MIN: "0" }).ms, PENDING_MIN_BOUND_MS, "0 never disables the window");
  assert.equal(pendingMaxMsOf({ BUILD_WITNESS_PENDING_MAX_MIN: "999999" }).ms, PENDING_MAX_BOUND_MS);
  // A bad value never widens the window to the 4 h default: it clamps to the 22 min minimum.
  for (const junk of ["abc", "-5", "-300", "NaN", "1e3", "0x10", "1.5", "Infinity", "10m", NaN, -5]) {
    const r = pendingMaxMsOf({ BUILD_WITNESS_PENDING_MAX_MIN: junk });
    assert.equal(r.ms, PENDING_MIN_BOUND_MS, String(junk)); assert.match(r.source, /minimum/, String(junk));
  }
  for (const unset of [undefined, null, "", " "]) assert.equal(pendingMaxMsOf({ BUILD_WITNESS_PENDING_MAX_MIN: unset }).ms, PENDING_MAX_MS, `unset ${JSON.stringify(unset)}`);
  assert.equal(pendingMaxMsOf({ BUILD_WITNESS_PENDING_MAX_MIN: 90 }).ms, 90 * 60_000, "numeric var");
  const p60 = pendingMaxMsOf({ BUILD_WITNESS_PENDING_MAX_MIN: "60" });
  assert.equal(at("2026-10-17T01:32:00Z", { pendingMaxMs: p60.ms }).status, "pending");
  assert.equal(at("2026-10-17T02:09:00Z", { pendingMaxMs: p60.ms }).status, "failed");
  assert.equal(pendingWindow(live, n34, Date.parse("2026-10-17T03:00:00Z")).pending, true, "pendingWindow default is 4 h"); n++;
}
// HTTP: heads publish build; verify 409 on mismatch, 503 + Retry-After on pending, never 200 unless matched.
{
  const handler = (await import("../src/index.js")).default.fetch;
  // One real chain head so the anchored-heads check passes and only the build check decides.
  const CL = memoryChainWriterNamespace({});
  await append(storeFor({ CHAINLOCK: CL }), { c: "acts", s: "a", f: "first" });
  const realHeads = await A.collectHeads({ CHAINLOCK: CL }, { storeFor });
  const call = async (env, statement, audits) => {
    A.seedAnchorMemo("anchors", log(row(1, { heads: { chains: realHeads.chains, stores: {} }, ...statement })));
    A.seedAnchorMemo("audits", audits || { ok: false, code: "ANCHOR-MISSING" });
    const res = await handler(new Request("https://rt.example/v1/anchor/verify"), env);
    return { status: res.status, retry: res.headers.get("retry-after"), body: await res.json() };
  };
  const auditFail = { ok: true, n: 9, latest: { statement: { n: 9, verdict: "AUDIT-FAIL", audited_at: "2026-12-09T21:36:34.967Z" } } };
  function assertBlocking(body, blocking) {
    assert.equal(body.ok, blocking.length === 0);
    assert.deepEqual(body.blocking, blocking);
    assert.equal(body.code, blocking.length ? blocking[0] : "ANCHOR-OK");
    if (blocking.includes("ANCHOR-AUDIT-FAIL")) assert.equal(body.audit_gate.blocks, true);
    if (blocking.length) assert.equal(JSON.stringify(body).includes("ANCHOR-OK"), false);
  }
  function verdictSource(body) {
    const logOk = Boolean(body.witness && body.witness.log_verified);
    const checkOk = Boolean(body.latest && body.latest.runtime_check && body.latest.runtime_check.ok);
    return {
      primaryOk: logOk && checkOk,
      anchors: logOk ? { ok: true } : { ok: false, code: (body.witness && body.witness.log_code) || "ANCHOR-MISSING" },
      buildBlocks: Boolean(body.build_witness && (body.build_witness.status === "failed" || body.build_witness.status === "pending")),
      buildWitness: body.build_witness,
      witnessQuorum: body.witness_quorum,
      auditGate: body.audit_gate,
    };
  }
  function withoutGate(source, code) {
    const slot1 = source.primaryOk ? null : (source.anchors && source.anchors.ok ? "ANCHOR-MISMATCH" : (source.anchors && source.anchors.code) || "ANCHOR-MISSING");
    const build = source.buildBlocks ? ((source.buildWitness && source.buildWitness.code) || "BUILD-WITNESS-MISMATCH") : null;
    const quorum = !source.witnessQuorum || source.witnessQuorum.ok !== true ? ((source.witnessQuorum && source.witnessQuorum.code) || "WITNESS-QUORUM-NOT-MET") : null;
    const audit = source.auditGate && source.auditGate.blocks ? "ANCHOR-AUDIT-FAIL" : null;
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
  function assertDropFails(body, blocking) {
    const source = verdictSource(body);
    const full = A.anchorGateVerdict(source);
    assert.deepEqual(full.blocking, body.blocking, "live blocking must come from anchorGateVerdict");
    assert.deepEqual(full.blocking, blocking);
    for (const code of blocking) {
      const got = A.anchorGateVerdict(withoutGate(source, code));
      assert.equal(got.blocking.includes(code), false, code);
      assert.deepEqual(got.blocking, blocking.filter((c) => c !== code), code);
      const mutant = { ...body, ok: got.ok, code: got.code, blocking: got.blocking, audit_gate: code === "ANCHOR-AUDIT-FAIL" ? { ...(body.audit_gate || {}), blocks: false } : body.audit_gate };
      assert.throws(() => assertBlocking(mutant, blocking), (err) => err instanceof assert.AssertionError);
    }
  }
  const env = { CHAINLOCK: CL, GIT_SHA: SHA, CF_VERSION_METADATA: { id: VID, tag: "", timestamp: "2026-10-01T00:00:00Z" } };
  const meta = softwareMeta(env);
  const heads = await (await handler(new Request("https://rt.example/v1/anchor/heads"), env)).json();
  assert.equal(heads.build.git_sha, meta.git_sha); assert.equal(heads.build.version_id, meta.version_id);
  const good = await call(env, both(meta.git_sha, meta.version_id));
  assert.equal(good.body.build_witness.status, "self_consistent", JSON.stringify(good.body.build_witness));
  assert.equal(good.body.latest.runtime_check.ok, true, JSON.stringify(good.body.latest.runtime_check));
  assert.equal(good.status, 200); assert.equal(good.body.code, "ANCHOR-OK"); assert.deepEqual(good.body.blocking, []);
  assert.equal(JSON.stringify({ ...good.body, code: "HEAD-MATCH" }).includes("ANCHOR-OK"), false);
  assert.equal(good.body.witness_quorum.witnesses[0].code, "HEAD-MATCH");
  assert.ok(good.body.latest.runtime_check.results.every((row) => row.code === "HEAD-MATCH"));
  const bad = await call(env, both(SHA2, VID2));
  assert.equal(bad.status, 409); assert.equal(bad.body.code, "BUILD-WITNESS-MISMATCH");
  const unknown = await call({}, both());
  assert.equal(unknown.status, 409); assert.equal(unknown.body.build_witness.code, "BUILD-WITNESS-MISMATCH");
  const freshEnv = { CHAINLOCK: CL, GIT_SHA: SHA2, CF_VERSION_METADATA: { id: VID2, tag: "", timestamp: new Date(Date.now() - 60_000).toISOString() } };
  const pend = await call(freshEnv, { ...both(), observed_at: new Date(Date.now() - 10 * 60_000).toISOString() });
  assert.equal(pend.status, 503); assert.ok(Number(pend.retry) >= 30); assert.equal(pend.body.ok, false); assert.notEqual(pend.body.code, "ANCHOR-OK");
  assertBlocking(pend.body, ["BUILD-WITNESS-PENDING"]);
  assert.equal(pend.body.audit_gate.blocks, false);
  assert.equal(pend.body.build_witness.status, "pending"); assert.ok(pend.body.build_witness.pending_since);
  // Pending stays 503 when the auditor is also failing. blocking lists both. Dropping either fails.
  const pendingAudit = await call(freshEnv, { ...both(), observed_at: new Date(Date.now() - 10 * 60_000).toISOString() }, auditFail);
  assert.equal(pendingAudit.status, 503);
  assertBlocking(pendingAudit.body, ["BUILD-WITNESS-PENDING", "ANCHOR-AUDIT-FAIL"]);
  assert.equal(pendingAudit.body.audit_gate.blocks, true);
  assertDropFails(pendingAudit.body, ["BUILD-WITNESS-PENDING", "ANCHOR-AUDIT-FAIL"]);
  assert.equal(JSON.stringify(pendingAudit.body).includes("ANCHOR-OK"), false);
  // 3 h after deploy (the real witness gap): still 503 + Retry-After (capped 30..600 s), never 200.
  const threeH = { CHAINLOCK: CL, GIT_SHA: SHA2, CF_VERSION_METADATA: { id: VID2, tag: "", timestamp: new Date(Date.now() - 3 * 3600_000).toISOString() } };
  const p3 = await call(threeH, { ...both(), observed_at: new Date(Date.now() - 4 * 3600_000).toISOString() });
  assert.equal(p3.status, 503); assert.equal(p3.retry, "600"); assert.equal(p3.body.ok, false); assert.equal(p3.body.build_witness.code, "BUILD-WITNESS-PENDING");
  // A shorter operator window turns the same case into a hard 409.
  const p3short = await call({ ...threeH, BUILD_WITNESS_PENDING_MAX_MIN: "60" }, { ...both(), observed_at: new Date(Date.now() - 4 * 3600_000).toISOString() });
  assert.equal(p3short.status, 409); assert.equal(p3short.body.build_witness.code, "BUILD-WITNESS-MISMATCH"); assert.equal(p3short.body.build_witness.pending_max_minutes, 60);
  // Past the window: 409, even though the build is unwitnessed rather than wrong.
  const fiveH = { CHAINLOCK: CL, GIT_SHA: SHA2, CF_VERSION_METADATA: { id: VID2, tag: "", timestamp: new Date(Date.now() - 5 * 3600_000).toISOString() } };
  const p5 = await call(fiveH, { ...both(), observed_at: new Date(Date.now() - 6 * 3600_000).toISOString() });
  assert.equal(p5.status, 409); assert.equal(p5.retry, null);
  const none = await call(env, {});
  assert.equal(none.body.build_witness.status, "not_checked"); assert.equal(none.body.build_witness.ok, null);
  A.resetAnchorMemo(); n++;
}
assert.equal(witnessedBuildOf({ n: 1 }), null);
console.log(`ok build witness (RIB-041): ${n} checks`);
