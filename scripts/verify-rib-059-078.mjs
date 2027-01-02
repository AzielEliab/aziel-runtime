/**
 * RIB-059 per-call authorization snapshot and RIB-078 delegated token sid revocation.
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  AUTHZ_SNAPSHOT_SPEC,
  checkAuthzSnapshot,
  receiptHasSecret,
  snapshotAuthz,
} from "../src/authz-snapshot.js";
import {
  DELEGATED_TOKEN_MISSING_SID,
  SESSION_REVOKED,
  backchannelLogout,
  mintDelegatedToken,
  memoryDelegatedSidStore,
  bindDelegatedSidStore,
  resetDelegatedSidState,
  reloadDelegatedSidRegistry,
  sessionBindingDigest,
  verifyRevocationLog,
  SID_STORE_UNAVAILABLE,
  isSessionRevoked,
} from "../src/delegated-sid.js";
import {
  applyOpen,
  applyPolicy,
  commitExec,
  newSessionId,
  openSession,
  recordIntent,
  verifyChainStrict,
} from "../src/session-core.js";
import { memorySessionNamespace } from "../src/session-do.js";
import { memoryChainWriterNamespace } from "../src/chainlock/writer-do.js";

let n = 0;
const T = "2026-12-22T00:00:00Z";
const SECRET = "rib-059-078-test-operator-token";

async function exec(s, op = "health") {
  const { intent } = await recordIntent(s, { slug: "foldlock", op, payload: {}, payloadText: "{}" }, T);
  return commitExec(s, { intent, status: 200, latencyMs: 1, requestDigest: "a", responseDigest: "b" }, T);
}

async function fresh() {
  const s = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(s, T, {});
  return s;
}

// Old session fixture without the new fields still verifies.
{
  const session = JSON.parse(fs.readFileSync(new URL("../fixtures/session-receipt-chain.json", import.meta.url), "utf8"));
  const rows = Array.isArray(session) ? session : session.receipts;
  const v = await verifyChainStrict(rows);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.equal(v.authz_snapshot.status, "none");
  n++;
}

// Exec receipts carry skill hashes, scopes hash, allow, and policy_hash. Secrets stay off.
{
  const s = await fresh();
  const r = await exec(s);
  assert.equal(r.authz_decision, "allow");
  assert.match(r.skill_hash, /^[a-f0-9]{64}$/);
  assert.match(r.effective_scopes_hash, /^[a-f0-9]{64}$/);
  assert.equal(typeof r.skill_revision, "string");
  assert.match(r.policy_hash, /^[a-f0-9]{64}$/);
  assert.equal(receiptHasSecret(r, SECRET), false);
  assert.equal(JSON.stringify(r).includes("allow_slugs"), false, "scope body must not land on the receipt");
  const v = await verifyChainStrict(s.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  n++;
}

// Mid-session scope change is visible on later receipts. Two calls can differ.
{
  const s = await fresh();
  const r1 = await exec(s);
  await applyPolicy(s, { allow_ops: ["health"] }, T);
  const r2 = await exec(s);
  assert.notEqual(r1.effective_scopes_hash, r2.effective_scopes_hash);
  assert.equal(r1.authz_decision, "allow");
  assert.equal(r2.authz_decision, "allow");
  const v = await verifyChainStrict(s.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  n++;
}

// Mid-session skill revision change is visible on later receipts.
{
  const s = await fresh();
  const r1 = await exec(s);
  await applyPolicy(s, { skill_revision: "skill-rev-2" }, T);
  const r2 = await exec(s);
  assert.equal(r2.skill_revision, "skill-rev-2");
  assert.notEqual(r1.skill_hash, r2.skill_hash);
  n++;
}

// Refused receipt carries deny. A planted secret in policy note does not appear as a raw token field.
{
  const s = await fresh();
  await applyPolicy(s, { allow_ops: ["health"] }, T);
  let refused = null;
  try {
    await recordIntent(s, { slug: "foldlock", op: "fold-append", payload: { token: SECRET }, payloadText: JSON.stringify({ token: SECRET }) }, T);
  } catch (err) {
    refused = s.receipts[s.receipts.length - 1];
    assert.equal(err.code, "op_not_allowed");
  }
  assert.ok(refused);
  assert.equal(refused.event, "refused");
  assert.equal(refused.authz_decision, "deny");
  assert.equal(JSON.stringify(refused).includes(SECRET), false);
  n++;
}

// Snapshot helper never copies secret-bearing bodies.
{
  const snap = await snapshotAuthz({
    session: { policy: { allow_slugs: ["*"], allow_ops: ["*"], skill_revision: "runtime-default" } },
    decision: "allow",
    extra: { tool_scope: "public" },
  });
  assert.equal(snap.spec, AUTHZ_SNAPSHOT_SPEC);
  assert.equal(checkAuthzSnapshot([{ seq: 1, ...snap }]).ok, true);
  n++;
}

// MCP door: delegated sid, revocation, strict missing sid.
{
  resetDelegatedSidState();
  const handler = (await import("../src/index.js")).default.fetch;
  const env = {
    SESSION: memorySessionNamespace({}),
    CHAINLOCK: memoryChainWriterNamespace({}),
    RUNTIME_TOKEN: SECRET,
  };
  env.SESSION = memorySessionNamespace(env);
  async function mcp(args, headers = {}) {
    const res = await handler(
      new Request("https://aziel-runtime.example/mcp", {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "fraggate_list", arguments: args } }),
      }),
      env,
    );
    return res.json();
  }
  const sc = (r) => r.result.structuredContent || JSON.parse(r.result.content[0].text);

  const sidStore = memoryDelegatedSidStore();
  bindDelegatedSidStore(sidStore);
  env.__delegated_sid_store = sidStore;

  // Non-delegated caller stays backward compatible.
  const plain = sc(await mcp({}));
  assert.equal(plain.ok !== false || plain.code === "FG-OK" || Array.isArray(plain.products) || plain.door === "fraggate", true);
  n++;

  const sid = "delegsid01";
  const token = await mintDelegatedToken({
    sid,
    agent_id: "agent.one",
    grantor_id: "grantor.one",
    grant_snapshot_hash: "ab".repeat(32),
  }, SECRET);

  // (a) active delegated token with sid executes and stamps session binding.
  const active = await mcp({}, { "X-Aziel-Delegated-Token": token });
  const activeBody = sc(active);
  assert.equal(active.result.isError === true && activeBody.code === SESSION_REVOKED, false, JSON.stringify(activeBody).slice(0, 400));
  const digest = await sessionBindingDigest(sid);
  assert.equal(activeBody.session_binding_digest, digest);
  assert.equal(JSON.stringify(active).includes(token), false);
  assert.equal(JSON.stringify(active).includes(SECRET), false);
  n++;

  // (b) back-channel logout, next call refused SESSION_REVOKED with sealed receipt.
  const logged = await backchannelLogout({ session_id: sid, reason: "backchannel_logout", at: T, env });
  assert.equal(logged.ok, true);
  assert.equal((await verifyRevocationLog()).ok, true);
  const revoked = sc(await mcp({}, { "X-Aziel-Delegated-Token": token }));
  assert.equal(revoked.code, SESSION_REVOKED);
  assert.equal(revoked.executed, false);
  assert.ok(revoked.refusal_receipt, "sealed refusal receipt missing");
  assert.equal(JSON.stringify(revoked).includes(token), false);
  n++;

  // HTTP intake also records revocation.
  const sid2 = "delegsid02";
  const token2 = await mintDelegatedToken({ sid: sid2 }, SECRET);
  const http = await handler(new Request("https://aziel-runtime.example/v1/delegated/backchannel-logout", {
    method: "POST",
    headers: { "content-type": "application/json", Authorization: "Bearer " + SECRET },
    body: JSON.stringify({ session_id: sid2, reason: "operator_logout" }),
  }), env);
  assert.equal(http.status, 200);
  const afterHttp = sc(await mcp({}, { "X-Aziel-Delegated-Token": token2 }));
  assert.equal(afterHttp.code, SESSION_REVOKED);
  n++;

  // (c) strict mode refuses delegated token lacking sid.
  const missing = await mintDelegatedToken({ agent_id: "agent.one" }, SECRET);
  const strictEnv = { ...env, DELEGATED_TOKEN_REQUIRE_SID: "1" };
  const strictRes = await handler(
    new Request("https://aziel-runtime.example/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", "X-Aziel-Delegated-Token": missing },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "fraggate_list", arguments: {} } }),
    }),
    strictEnv,
  );
  const strictBody = sc(await strictRes.json());
  assert.equal(strictBody.code, DELEGATED_TOKEN_MISSING_SID);
  assert.equal(strictBody.executed, false);
  n++;

  // Default (non-strict) still accepts a delegated token without sid.
  const loose = sc(await mcp({}, { "X-Aziel-Delegated-Token": missing }));
  assert.notEqual(loose.code, DELEGATED_TOKEN_MISSING_SID);
  n++;
}

// (a) HTTP session door: mid-session policy/skill_revision updates later receipts.
{
  const handler = (await import("../src/index.js")).default.fetch;
  const OPERATOR = SECRET;
  const env = { RUNTIME_TOKEN: OPERATOR };
  env.SESSION = memorySessionNamespace(env);
  const post = async (path, body) => {
    const res = await handler(new Request("https://aziel-runtime.example" + path, {
      method: "POST",
      headers: { "content-type": "application/json", Authorization: "Bearer " + OPERATOR },
      body: JSON.stringify(body),
    }), env);
    return { status: res.status, data: await res.json() };
  };
  const opened = await post("/v1/session/open", {});
  const sid = opened.data.session.id;
  const first = await post("/v1/session/" + sid + "/exec", { slug: "foldlock", op: "health", confirm: true, payload: {} });
  assert.equal(first.data.receipt.skill_revision, "runtime-default");
  const hash1 = first.data.receipt.effective_scopes_hash;
  const policy = await post("/v1/session/" + sid + "/policy", { allow_slugs: ["foldlock"], skill_revision: "skill-rev-http" });
  assert.equal(policy.status, 200, JSON.stringify(policy.data).slice(0, 300));
  const second = await post("/v1/session/" + sid + "/exec", { slug: "foldlock", op: "health", confirm: true, payload: {} });
  assert.equal(second.data.receipt.skill_revision, "skill-rev-http");
  assert.notEqual(second.data.receipt.effective_scopes_hash, hash1);
  n++;
}

// (b) durable revocation survives isolate reload; missing store fails closed.
{
  resetDelegatedSidState();
  bindDelegatedSidStore(null);
  const unbound = await backchannelLogout({ session_id: "delegsid99", reason: "x" });
  assert.equal(unbound.ok, false);
  assert.equal(unbound.sealed, false);
  assert.equal(unbound.code, SID_STORE_UNAVAILABLE);
  const store = memoryDelegatedSidStore();
  bindDelegatedSidStore(store);
  const logged = await backchannelLogout({ session_id: "delegsid99", reason: "reload", at: T });
  assert.equal(logged.sealed, true);
  resetDelegatedSidState();
  const reloaded = await reloadDelegatedSidRegistry();
  assert.equal(reloaded.ok, true);
  const { isSessionRevoked } = await import("../src/delegated-sid.js");
  assert.equal(await isSessionRevoked("delegsid99"), true);
  bindDelegatedSidStore({
    async get() { throw new Error("unreadable"); },
    async put() { throw new Error("unreadable"); },
  });
  const bad = await backchannelLogout({ session_id: "delegsid98", reason: "x" });
  assert.equal(bad.sealed, false);
  n++;
}

// (c) 25 concurrent logouts keep a verifying hash-linked log.
{
  resetDelegatedSidState();
  bindDelegatedSidStore(memoryDelegatedSidStore());
  const jobs = [];
  for (let i = 0; i < 25; i++) {
    jobs.push(backchannelLogout({ session_id: "concursid" + String(i).padStart(2, "0"), reason: "concurrent", at: T }));
  }
  const outs = await Promise.all(jobs);
  assert.equal(outs.every((o) => o.ok && o.sealed), true);
  const v = await verifyRevocationLog();
  assert.equal(v.ok, true, JSON.stringify(v));
  assert.equal(v.count, 25);
  n++;
}

// (d) two revoked sids in the same minute seal distinct refusal receipts.
{
  resetDelegatedSidState();
  const store = memoryDelegatedSidStore();
  bindDelegatedSidStore(store);
  const handler = (await import("../src/index.js")).default.fetch;
  const env = {
    SESSION: memorySessionNamespace({}),
    CHAINLOCK: memoryChainWriterNamespace({}),
    RUNTIME_TOKEN: SECRET,
    __delegated_sid_store: store,
  };
  async function mcp(token) {
    const res = await handler(
      new Request("https://aziel-runtime.example/mcp", {
        method: "POST",
        headers: { "content-type": "application/json", "X-Aziel-Delegated-Token": token },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "fraggate_list", arguments: {} } }),
      }),
      env,
    );
    const body = await res.json();
    return body.result.structuredContent || JSON.parse(body.result.content[0].text);
  }
  const sidA = "revokeaaa1";
  const sidB = "revokebbb2";
  const tokA = await mintDelegatedToken({ sid: sidA, agent_id: "agent.aaa" }, SECRET);
  const tokB = await mintDelegatedToken({ sid: sidB, agent_id: "agent.bbb" }, SECRET);
  await backchannelLogout({ session_id: sidA, reason: "a", at: T, env });
  await backchannelLogout({ session_id: sidB, reason: "b", at: T, env });
  const a = await mcp(tokA);
  const b = await mcp(tokB);
  assert.equal(a.code, SESSION_REVOKED);
  assert.equal(b.code, SESSION_REVOKED);
  assert.ok(a.refusal_receipt && b.refusal_receipt);
  assert.notEqual(a.refusal_receipt.hash || a.refusal_receipt.h, b.refusal_receipt.hash || b.refusal_receipt.h);
  assert.equal(a.session_binding_digest, await sessionBindingDigest(sidA));
  assert.equal(b.session_binding_digest, await sessionBindingDigest(sidB));
  n++;
}

// Caller-controlled session ids cannot stamp another session's skill_revision.
{
  const handler = (await import("../src/index.js")).default.fetch;
  const OPERATOR = SECRET;
  const env = { RUNTIME_TOKEN: OPERATOR, CHAINLOCK: memoryChainWriterNamespace({}) };
  env.SESSION = memorySessionNamespace(env);
  const post = async (path, body) => {
    const res = await handler(new Request("https://aziel-runtime.example" + path, {
      method: "POST",
      headers: { "content-type": "application/json", Authorization: "Bearer " + OPERATOR },
      body: JSON.stringify(body),
    }), env);
    return { status: res.status, data: await res.json() };
  };
  const a = await post("/v1/session/open", {});
  const b = await post("/v1/session/open", {});
  const sidA = a.data.session.id;
  const sidB = b.data.session.id;
  await post("/v1/session/" + sidB + "/policy", { skill_revision: "skill-from-b" });
  const crossed = await post("/v1/session/" + sidA + "/exec", {
    slug: "foldlock",
    op: "health",
    confirm: true,
    payload: {},
    session_id: sidB,
  });
  assert.notEqual(crossed.data.receipt && crossed.data.receipt.skill_revision, "skill-from-b");
  if (crossed.data.receipt) assert.equal(crossed.data.receipt.skill_revision, "runtime-default");
  const refused = await post("/v1/session/" + sidA + "/exec", {
    slug: "foldlock",
    op: "no-such-op",
    confirm: true,
    payload: {},
    session_id: sidB,
  });
  const refusedBlob = JSON.stringify(refused.data);
  assert.equal(refusedBlob.includes("skill-from-b"), false);
  n++;

  const store = memoryDelegatedSidStore();
  bindDelegatedSidStore(store);
  env.__delegated_sid_store = store;
  const mcp = await handler(new Request("https://aziel-runtime.example/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "fraggate_list", arguments: { id: sidB, session_id: sidB } },
    }),
  }), env);
  const mcpBody = await mcp.json();
  const scBody = mcpBody.result.structuredContent || JSON.parse(mcpBody.result.content[0].text);
  assert.notEqual(scBody.skill_revision, "skill-from-b");
  n++;
}

// Cross-isolate concurrent logouts sharing a CAS store lose none.
{
  const store = memoryDelegatedSidStore();
  const mods = await Promise.all([
    import("../src/delegated-sid.js?iso=a"),
    import("../src/delegated-sid.js?iso=b"),
    import("../src/delegated-sid.js?iso=c"),
  ]);
  for (const mod of mods) {
    mod.resetDelegatedSidState();
    mod.bindDelegatedSidStore(store);
  }
  const outs = await Promise.all([
    mods[0].backchannelLogout({ session_id: "isolatesidA1", reason: "a", at: T }),
    mods[1].backchannelLogout({ session_id: "isolatesidB2", reason: "b", at: T }),
    mods[2].backchannelLogout({ session_id: "isolatesidC3", reason: "c", at: T }),
  ]);
  assert.equal(outs.every((o) => o.ok && o.sealed), true, JSON.stringify(outs));
  mods[0].resetDelegatedSidState();
  mods[0].bindDelegatedSidStore(store);
  assert.equal((await mods[0].reloadDelegatedSidRegistry()).ok, true);
  assert.equal(await mods[0].isSessionRevoked("isolatesidA1"), true);
  assert.equal(await mods[0].isSessionRevoked("isolatesidB2"), true);
  assert.equal(await mods[0].isSessionRevoked("isolatesidC3"), true);
  n++;
}

// CAS conflict exhaustion fails closed.
{
  resetDelegatedSidState();
  let nCas = 0;
  bindDelegatedSidStore({
    async get() { return null; },
    async put() {},
    async cas() { nCas += 1; return { ok: false, conflict: true }; },
  });
  const exhausted = await backchannelLogout({ session_id: "conflictsid1", reason: "x", at: T });
  assert.equal(exhausted.sealed, false);
  assert.equal(exhausted.ok, false);
  assert.equal(nCas >= 1, true);
  n++;
}

// Damaged stored registry fails closed; emptied revoked rebuilds from the verified log.
{
  resetDelegatedSidState();
  const store = memoryDelegatedSidStore();
  bindDelegatedSidStore(store);
  await backchannelLogout({ session_id: "damagesid01", reason: "keep", at: T });
  await store.put("delegated-sid|registry", {});
  const damaged = await reloadDelegatedSidRegistry();
  assert.equal(damaged.ok, false);
  const logged = await backchannelLogout({ session_id: "damagesid02", reason: "x", at: T });
  assert.equal(logged.sealed, false);

  resetDelegatedSidState();
  bindDelegatedSidStore(store);
  // restore a valid log with emptied revoked array
  const fresh = memoryDelegatedSidStore();
  bindDelegatedSidStore(fresh);
  const first = await backchannelLogout({ session_id: "rebuildsid1", reason: "r", at: T });
  const raw = await fresh.get("delegated-sid|registry");
  raw.revoked = [];
  await fresh.put("delegated-sid|registry", raw);
  resetDelegatedSidState();
  bindDelegatedSidStore(fresh);
  assert.equal((await reloadDelegatedSidRegistry()).ok, true);
  assert.equal(await isSessionRevoked("rebuildsid1"), true);
  assert.equal(first.sealed, true);
  n++;
}

// RIB-078 regression: the very next MCP call after back-channel logout is SESSION_REVOKED
// with a verifiable sealed refusal receipt.
{
  resetDelegatedSidState();
  const handler = (await import("../src/index.js")).default.fetch;
  const store = memoryDelegatedSidStore();
  bindDelegatedSidStore(store);
  const env = {
    SESSION: memorySessionNamespace({}),
    CHAINLOCK: memoryChainWriterNamespace({}),
    RUNTIME_TOKEN: SECRET,
    __delegated_sid_store: store,
  };
  env.SESSION = memorySessionNamespace(env);
  const sid = "rib078next1";
  const token = await mintDelegatedToken({ sid, agent_id: "agent.next" }, SECRET);
  const call = async () => {
    const res = await handler(new Request("https://aziel-runtime.example/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", "X-Aziel-Delegated-Token": token },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "fraggate_list", arguments: {} } }),
    }), env);
    return res.json();
  };
  const sc = (r) => r.result.structuredContent || JSON.parse(r.result.content[0].text);
  const before = sc(await call());
  assert.notEqual(before.code, SESSION_REVOKED);
  const logged = await backchannelLogout({ session_id: sid, reason: "backchannel_logout", at: T, env });
  assert.equal(logged.ok, true);
  const next = sc(await call());
  assert.equal(next.code, SESSION_REVOKED);
  assert.equal(next.executed, false);
  assert.ok(next.refusal_receipt, "sealed refusal receipt missing");
  assert.equal(next.refusal_receipt.sealed, true);
  const refusalHash = next.refusal_receipt.hash || next.refusal_receipt.h;
  assert.equal(typeof refusalHash, "string");
  assert.match(refusalHash, /^[a-f0-9]{64}$/);
  const { verifyRevocationLog } = await import("../src/delegated-sid.js");
  assert.equal((await verifyRevocationLog()).ok, true);
  n++;
}

console.log(`verify-rib-059-078: ${n} checks ok (RIB-059 + RIB-078; hash-linked; not LIVE)`);
