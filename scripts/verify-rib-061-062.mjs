/**
 * RIB-061 log-rebuilt caps and RIB-062 non-bypassable harness controls.
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import {
  applyOpen,
  applyPolicy,
  commitExec,
  newSessionId,
  openSession,
  recordIntent,
  verifyChainStrict,
} from "../src/session-core.js";
import { rebuildCapsFromLog, simulateRestart, CAP_LOG_CORRUPT } from "../src/log-caps.js";
import { appendReceipt } from "../src/session-core.js";
import { CONTROL_BYPASSED, harnessPreExecCheck } from "../src/harness-controls.js";
import { memorySessionNamespace } from "../src/session-do.js";
import { memoryChainWriterNamespace } from "../src/chainlock/writer-do.js";

let n = 0;
const T = "2026-12-22T00:00:00Z";

async function exec(s, { slug = "foldlock", op = "health", payload = {}, extra = {} } = {}) {
  const { intent } = await recordIntent(s, { slug, op, payload, payloadText: JSON.stringify(payload), ...extra }, T);
  return commitExec(s, { intent, status: 200, latencyMs: 1, requestDigest: "a", responseDigest: "b" }, T);
}

async function fresh() {
  const s = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(s, T, {});
  return s;
}

// Sessions with no caps configured behave as today: no cap_journal, execs succeed.
{
  const s = await fresh();
  const r = await exec(s);
  assert.equal("cap_journal" in r, false);
  assert.equal((await verifyChainStrict(s.receipts)).ok, true);
  n++;
}

// After N counted ops, restart leaves remaining quota unchanged.
{
  const s = await fresh();
  await applyPolicy(s, { write_ahead_limit: { key: "send", limit: 3, windowMs: 60_000, cooldownMs: 0 } }, T);
  await exec(s);
  await exec(s);
  const before = await rebuildCapsFromLog(s, { now: Date.parse(T) });
  assert.equal(before.ok, true);
  assert.equal(before.remaining, 1);
  simulateRestart(s);
  assert.equal(s.exec_count, 0);
  const after = await rebuildCapsFromLog(s, { now: Date.parse(T) });
  assert.equal(after.remaining, before.remaining);
  await exec(s);
  simulateRestart(s);
  let blocked = null;
  try {
    await exec(s);
  } catch (err) {
    blocked = err;
  }
  assert.ok(blocked, "restart must not restore a full quota");
  assert.equal(blocked.code === "RATE-LIMIT-BEFORE" || blocked.code === "max_ops", true, blocked && blocked.code);
  n++;
}

// Unreadable or corrupted log blocks exec.
{
  const s = await fresh();
  await applyPolicy(s, { write_ahead_limit: { key: "send", limit: 5, windowMs: 60_000, cooldownMs: 0 } }, T);
  await exec(s);
  s.receipts[1] = { ...s.receipts[1], hash: "0".repeat(64) };
  let blocked = null;
  try {
    await recordIntent(s, { slug: "foldlock", op: "health", payload: {}, payloadText: "{}" }, T);
  } catch (err) {
    blocked = err;
  }
  assert.ok(blocked);
  assert.equal(blocked.code === "CAP-LOG-CORRUPT" || blocked.code === "CAP-LOG-UNREADABLE", true, blocked && blocked.code);
  n++;
}

// Ordinary execs behave as today.
{
  const gate = harnessPreExecCheck({ slug: "foldlock", op: "health", payload: {} });
  assert.equal(gate.ok, true);
  const s = await fresh();
  await exec(s, { op: "health" });
  n++;
}

// Honest harness-side scan pass still succeeds.
{
  const gate = harnessPreExecCheck({ slug: "foldlock", op: "fold-append", payload: { note: "ok" } });
  assert.equal(gate.ok, true);
  assert.equal(gate.scanned, true);
  n++;
}

// --no-verify does not land a secret-bearing write and records CONTROL-BYPASSED.
{
  const s = await fresh();
  let refused = null;
  try {
    await recordIntent(s, {
      slug: "foldlock",
      op: "fold-append",
      payload: { api_key: "sk-abcdefghijkl", command: "git push --no-verify" },
      payloadText: JSON.stringify({ api_key: "sk-abcdefghijkl", command: "git push --no-verify" }),
      no_verify: true,
    }, T);
  } catch (err) {
    refused = err;
  }
  assert.ok(refused);
  assert.equal(refused.code, CONTROL_BYPASSED);
  const row = s.receipts[s.receipts.length - 1];
  assert.equal(row.event, "refused");
  assert.equal(row.payload.refusal.code, CONTROL_BYPASSED);
  assert.equal(JSON.stringify(row).includes("sk-abcdefghijkl"), false);
  n++;
}

// Honest scan observes a secret-bearing payload; without a skip the write is not CONTROL-BYPASSED.
{
  const gate = harnessPreExecCheck({ slug: "foldlock", op: "fold-append", payload: { api_key: "sk-abcdefghijkl" } });
  assert.equal(gate.ok, true);
  assert.equal(gate.scanned, true);
  assert.equal(gate.secrets_found > 0, true);
  n++;
}

// MCP: --no-verify refuses CONTROL-BYPASSED with a sealed receipt; honest scan path is unchanged for a read.
{
  const handler = (await import("../src/index.js")).default.fetch;
  const env = { SESSION: memorySessionNamespace({}), CHAINLOCK: memoryChainWriterNamespace({}) };
  async function mcp(name, args) {
    const res = await handler(
      new Request("https://aziel-runtime.example/mcp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
      }),
      env,
    );
    return res.json();
  }
  const sc = (r) => r.result.structuredContent || JSON.parse(r.result.content[0].text);
  const skipped = sc(await mcp("fraggate_call", {
    slug: "foldlock",
    op: "fold-append",
    confirm: true,
    no_verify: true,
    payload: { api_key: "sk-abcdefghijkl" },
  }));
  assert.equal(skipped.code, CONTROL_BYPASSED);
  assert.ok(skipped.refusal_receipt);
  const listed = sc(await mcp("fraggate_list", {}));
  assert.notEqual(listed.code, CONTROL_BYPASSED);
  n++;
}

// Tail-truncated receipts fail closed.
{
  const s = await fresh();
  await applyPolicy(s, { write_ahead_limit: { key: "send", limit: 5, windowMs: 60_000, cooldownMs: 0 } }, T);
  await exec(s);
  s.receipts = s.receipts.slice(0, -1);
  const rebuilt = await rebuildCapsFromLog(s, { now: Date.parse(T) });
  assert.equal(rebuilt.ok, false);
  assert.equal(rebuilt.code, CAP_LOG_CORRUPT);
  n++;
}

// Emptied receipts fail closed.
{
  const s = await fresh();
  await applyPolicy(s, { write_ahead_limit: { key: "send", limit: 5, windowMs: 60_000, cooldownMs: 0 } }, T);
  s.receipts = [];
  const rebuilt = await rebuildCapsFromLog(s, { now: Date.parse(T) });
  assert.equal(rebuilt.ok, false);
  assert.equal(rebuilt.code, CAP_LOG_CORRUPT);
  n++;
}

// Rolled-back in-memory journal disagrees with the sealed log and fails closed.
{
  const s = await fresh();
  await applyPolicy(s, { write_ahead_limit: { key: "send", limit: 3, windowMs: 60_000, cooldownMs: 0 } }, T);
  await exec(s);
  s._limit_journal.entries = [];
  let blocked = null;
  try {
    await recordIntent(s, { slug: "foldlock", op: "health", payload: {}, payloadText: "{}" }, T);
  } catch (err) {
    blocked = err;
  }
  assert.ok(blocked);
  assert.equal(blocked.code, CAP_LOG_CORRUPT);
  n++;
}

// Uncommitted intent still consumes a slot after restart.
{
  const s = await fresh();
  await applyPolicy(s, { write_ahead_limit: { key: "send", limit: 2, windowMs: 60_000, cooldownMs: 0 } }, T);
  await exec(s);
  await recordIntent(s, { slug: "foldlock", op: "health", payload: {}, payloadText: "{}" }, T);
  simulateRestart(s);
  let blocked = null;
  try {
    await exec(s);
  } catch (err) {
    blocked = err;
  }
  assert.ok(blocked, "uncommitted intent must still occupy a slot after restart");
  n++;
}

// Malformed cap stamps fail closed.
{
  const s = await fresh();
  await applyPolicy(s, { write_ahead_limit: { key: "send", limit: 5, windowMs: 60_000, cooldownMs: 0 } }, T);
  await appendReceipt(s, "intent", { intent_id: "bad" }, T, { cap_journal: [{ type: "nope", key: "send", at: 1 }] });
  const rebuilt = await rebuildCapsFromLog(s, { now: Date.parse(T) });
  assert.equal(rebuilt.ok, false);
  assert.equal(rebuilt.code, CAP_LOG_CORRUPT);
  n++;
}

// Skip-flag variants are observed.
{
  assert.equal(harnessPreExecCheck({ slug: "foldlock", op: "fold-append", payload: { no_verify: "1" } }).code, CONTROL_BYPASSED);
  assert.equal(harnessPreExecCheck({ slug: "foldlock", op: "fold-append", payload: { no_verify: "yes" } }).code, CONTROL_BYPASSED);
  assert.equal(harnessPreExecCheck({ slug: "foldlock", op: "fold-append", payload: { NO_VERIFY: true } }).code, CONTROL_BYPASSED);
  assert.equal(harnessPreExecCheck({ slug: "foldlock", op: "fold-append", payload: { cmd: "git push --no-verify" } }).code, CONTROL_BYPASSED);
  assert.equal(harnessPreExecCheck({ slug: "foldlock", op: "fold-append", payload: { args: ["--no-verify"] } }).code, CONTROL_BYPASSED);
  assert.equal(harnessPreExecCheck({ slug: "foldlock", op: "fold-append", payload: { options: { no_verify: true } } }).code, CONTROL_BYPASSED);
  assert.equal(harnessPreExecCheck({ slug: "foldlock", op: "fold-append", payload: { opts: { no_verify: true } } }).code, CONTROL_BYPASSED);
  n++;
}

// #428 P2-1: unwired witness + caps + sync cadence. Exec 2+ must not fail CAP-LOG-CORRUPT.
{
  const { resetAnchorTierState } = await import("../src/anchor-tier.js");
  resetAnchorTierState();
  const s = await fresh();
  await applyPolicy(s, { write_ahead_limit: { key: "send", limit: 8, windowMs: 60_000, cooldownMs: 0 }, anchor_cadence: true }, T);
  for (let i = 0; i < 3; i++) {
    const r = await exec(s, { op: "fold-append", payload: { note: "p2-sync-" + i } });
    assert.equal(r.event, "exec");
    const rebuilt = await rebuildCapsFromLog(s, { now: Date.parse(T) });
    assert.equal(rebuilt.ok, true, JSON.stringify(rebuilt));
  }
  const v = await verifyChainStrict(s.receipts);
  assert.equal(v.errors.some((e) => e.error === "SYNC-ANCHOR-PENDING"), true);
  n++;
}

// #428 P2-2: capped sync-tier call with 2 free slots fails receipt_cap and leaves no orphan intent.
{
  const { resetAnchorTierState } = await import("../src/anchor-tier.js");
  const { RECEIPT_CAP } = await import("../src/production.js");
  resetAnchorTierState();
  const s = await fresh();
  await applyPolicy(s, { write_ahead_limit: { key: "p2", limit: 40, windowMs: 60_000, cooldownMs: 0 }, anchor_cadence: true }, T);
  while (s.receipts.length < RECEIPT_CAP - 2 - 2) {
    await appendReceipt(s, "note", { fill: s.receipts.length }, T);
  }
  assert.equal(s.receipts.length, 60);
  const before = s.receipts.length;
  let blocked = null;
  try {
    await recordIntent(s, { slug: "foldlock", op: "fold-append", payload: { note: "boundary" }, payloadText: "{\"note\":\"boundary\"}" }, T);
  } catch (err) {
    blocked = err;
  }
  assert.ok(blocked, "boundary must fail closed");
  assert.equal(blocked.code, "receipt_cap");
  assert.equal(s.receipts.length, before);
  assert.equal(s.receipts.some((r) => r.event === "intent" && r.payload && r.payload.op === "fold-append" && r.payload.slug === "foldlock" && String(r.payload.intent_id || "").includes("boundary")), false);
  assert.equal(s.receipts.filter((r) => r.event === "intent").length, 0);
  n++;
}

console.log(`verify-rib-061-062: ${n} checks ok (RIB-061 + RIB-062; hash-linked; not LIVE)`);
