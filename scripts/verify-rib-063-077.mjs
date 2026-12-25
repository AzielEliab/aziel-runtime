/**
 * RIB-063 trajectory verdict and RIB-077 two-tier witness anchoring cadence.
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { expectSpecOf } from "../src/receipt-guard.js";
import {
  applyClose,
  applyOpen,
  applyPolicy,
  commitExec,
  newSessionId,
  openSession,
  recordIntent,
  sealCheckpoint,
  verifyChainStrict,
} from "../src/session-core.js";
import { TRAJECTORY_FAIL, CHECKPOINT_DECL_INVALID } from "../src/trajectory.js";
import { merkleRootOf } from "../src/anchor-tier.js";
import {
  STATUS_PENDING,
  TIER_ASYNC,
  TIER_SYNC,
  resetAnchorTierState,
  setWitnessPublisher,
} from "../src/anchor-tier.js";

let n = 0;
const T = "2026-12-22T00:00:00Z";

async function exec(s, op = "health") {
  const { intent } = await recordIntent(s, { slug: "foldlock", op, payload: {}, payloadText: "{}" }, T);
  return commitExec(s, { intent, status: 200, latencyMs: 1, requestDigest: "a", responseDigest: "b" }, T);
}

// Old fixture without checkpoints or anchor tiers still verifies.
{
  const session = JSON.parse(fs.readFileSync(new URL("../fixtures/session-receipt-chain.json", import.meta.url), "utf8"));
  const rows = Array.isArray(session) ? session : session.receipts;
  const v = await verifyChainStrict(rows);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.equal(v.trajectory.status, "no_checkpoints");
  assert.equal(v.anchor_tier.status, "none");
  n++;
}

const refundExpect = await expectSpecOf({
  spec: { state: "refund issued", balance: 0 },
  verdict_criteria: "balance is 0 and refund receipt exists",
  checkpoints: ["policy_limit", "human_ack"],
});
assert.equal(refundExpect.ok, true);

// Refund-like fixture: correct end state, skipped checkpoint => trajectory_fail.
{
  const s = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(s, T, { expect: refundExpect.expect, expect_hash: refundExpect.expect_hash });
  await exec(s, "health");
  await sealCheckpoint(s, "policy_limit", T);
  const closed = await applyClose(s, T, {
    additive: { verdict: { spec: "AZRT-EXPECT-SPEC-1.0", pass: true, notes: "balance 0", claimed_by: "caller", computed_by_runtime: false } },
  });
  const close = closed.receipt;
  assert.equal(close.verdict.pass, false);
  assert.equal(close.verdict.trajectory, TRAJECTORY_FAIL);
  const v = await verifyChainStrict(closed.session.receipts);
  assert.equal(v.ok, false);
  assert.equal(v.errors.some((e) => e.error === TRAJECTORY_FAIL || e.error === "CHECKPOINT-MISSING"), true, JSON.stringify(v.errors));
  n++;
}

// All checkpoints + correct end state passes.
{
  const s = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(s, T, { expect: refundExpect.expect, expect_hash: refundExpect.expect_hash });
  await exec(s, "health");
  await sealCheckpoint(s, "policy_limit", T);
  await sealCheckpoint(s, "human_ack", T);
  const closed = await applyClose(s, T, {
    additive: { verdict: { spec: "AZRT-EXPECT-SPEC-1.0", pass: true, notes: "balance 0", claimed_by: "caller", computed_by_runtime: false } },
  });
  assert.equal(closed.receipt.verdict.pass, true);
  const v = await verifyChainStrict(closed.session.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.equal(v.trajectory.clean, true);
  n++;
}

// Old spec without checkpoints still verifies.
{
  const plain = await expectSpecOf({ spec: { state: "ok" }, verdict_criteria: "status 200" });
  const s = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(s, T, { expect: plain.expect, expect_hash: plain.expect_hash });
  await exec(s);
  const closed = await applyClose(s, T, {
    additive: { verdict: { spec: "AZRT-EXPECT-SPEC-1.0", pass: true, notes: null, claimed_by: "caller", computed_by_runtime: false } },
  });
  const v = await verifyChainStrict(closed.session.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  n++;
}

// RIB-077 (a) high_risk + witness reject => anchor_pending, flagged by verify.
{
  resetAnchorTierState();
  setWitnessPublisher(async () => ({ ok: false, reason: "witness_rejected" }));
  const s = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(s, T, {});
  await applyPolicy(s, { anchor_cadence: true }, T);
  const r = await exec(s, "fold-append");
  assert.equal(r.anchor_tier, TIER_SYNC);
  assert.equal(r.anchor_status, STATUS_PENDING);
  const v = await verifyChainStrict(s.receipts);
  assert.equal(v.ok, false);
  assert.equal(v.errors.some((e) => e.error === "SYNC-ANCHOR-PENDING"), true);
  n++;
}

// RIB-077 (b) routine read_only does not block on sync anchor; close merkle verifies.
{
  resetAnchorTierState();
  let syncCalls = 0;
  setWitnessPublisher(async () => {
    syncCalls += 1;
    return { ok: true };
  });
  const s = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(s, T, {});
  await applyPolicy(s, { anchor_cadence: true }, T);
  const before = syncCalls;
  const r = await exec(s, "health");
  assert.equal(r.anchor_tier, TIER_ASYNC);
  assert.equal(syncCalls, before, "routine read must not wait on sync anchor");
  const closed = await applyClose(s, T, {});
  assert.ok(closed.receipt.merkle_checkpoint && closed.receipt.merkle_checkpoint.merkle_root);
  const v = await verifyChainStrict(closed.session.receipts);
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  n++;
}

// RIB-077 (c) dropping or altering a routine step breaks verify.
{
  resetAnchorTierState();
  setWitnessPublisher(async () => ({ ok: true }));
  const s = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(s, T, {});
  await applyPolicy(s, { anchor_cadence: true }, T);
  await exec(s, "health");
  await exec(s, "health");
  const closed = await applyClose(s, T, {});
  const dropped = closed.session.receipts.filter((r) => r.seq !== 3);
  const vDrop = await verifyChainStrict(dropped);
  assert.equal(vDrop.ok, false);
  const altered = closed.session.receipts.map((r) => (r.seq === 3 ? { ...r, hash: "0".repeat(64) } : r));
  const vAlt = await verifyChainStrict(altered);
  assert.equal(vAlt.ok, false);
  n++;
}

// Malformed checkpoint declarations refuse at expectSpecOf and at verify.
{
  assert.equal((await expectSpecOf({ spec: { state: "x" }, verdict_criteria: "y", checkpoints: "nope" })).code, "EXPECT-SPEC-INVALID");
  assert.equal((await expectSpecOf({ spec: { state: "x" }, verdict_criteria: "y", checkpoints: [1] })).code, "EXPECT-SPEC-INVALID");
  assert.equal((await expectSpecOf({ spec: { state: "x" }, verdict_criteria: "y", checkpoints: ["ok", "ok"] })).code, "EXPECT-SPEC-INVALID");
  assert.equal((await expectSpecOf({ spec: { state: "x" }, verdict_criteria: "y", checkpoints: ["bad name"] })).code, "EXPECT-SPEC-INVALID");
  assert.equal((await expectSpecOf({ spec: { state: "x", checkpoints: ["ok", "ok"] }, verdict_criteria: "y" })).code, "EXPECT-SPEC-INVALID");
  assert.equal((await expectSpecOf({ spec: { state: "x", checkpoints: "nope" }, verdict_criteria: "y" })).code, "EXPECT-SPEC-INVALID");
  assert.equal((await expectSpecOf({ spec: { state: "x", checkpoints: null }, verdict_criteria: "y" })).code, "EXPECT-SPEC-INVALID");
  assert.equal((await expectSpecOf({ spec: { state: "x", checkpoints: "nope" }, verdict_criteria: "y", checkpoints: ["ok"] })).code, "EXPECT-SPEC-INVALID");
  const nestedNull = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(nestedNull, T, { expect: { spec: { state: "x", checkpoints: null }, verdict_criteria: "y" }, expect_hash: "00".repeat(32) });
  assert.equal((await verifyChainStrict(nestedNull.receipts)).errors.some((e) => e.error === CHECKPOINT_DECL_INVALID), true);
  const s = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(s, T, { expect: { spec: { state: "x" }, verdict_criteria: "y", checkpoints: ["ok", "ok"] }, expect_hash: "00".repeat(32) });
  const v = await verifyChainStrict(s.receipts);
  assert.equal(v.errors.some((e) => e.error === CHECKPOINT_DECL_INVALID), true, JSON.stringify(v.errors));
  n++;
}

// Sync anchor publishes the receipt's own hash, not prev_hash.
{
  resetAnchorTierState();
  const published = [];
  setWitnessPublisher(async (head) => {
    published.push(head);
    return { ok: true };
  });
  const s = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(s, T, {});
  await applyPolicy(s, { anchor_cadence: true }, T);
  const r = await exec(s, "fold-append");
  assert.equal(r.anchor_tier, TIER_SYNC);
  assert.equal(published.includes(r.hash), true);
  assert.equal(published.includes(r.prev_hash), false);
  const result = s.receipts.find((row) => row.event === "anchor_result" && row.anchor_result && row.anchor_result.target_hash === r.hash);
  assert.ok(result);
  assert.equal(result.anchor_result.anchored_hash, r.hash);
  assert.equal(result.anchor_result.anchor_status, "anchored");
  n++;
}

// Hanging publisher times out to anchor_pending.
{
  resetAnchorTierState();
  setWitnessPublisher(() => new Promise(() => {}));
  const s = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(s, T, {});
  await applyPolicy(s, { anchor_cadence: true }, T);
  const started = Date.now();
  const r = await exec(s, "fold-append");
  assert.equal(r.anchor_status, STATUS_PENDING);
  assert.equal(Date.now() - started < 5000, true);
  n++;
}

// Non-hex merkle leaves are rejected.
{
  let threw = false;
  try {
    await merkleRootOf(["not-a-hash"]);
  } catch (err) {
    threw = err && err.code === "MERKLE-CHECKPOINT-MISMATCH";
  }
  assert.equal(threw, true);
  n++;
}

// Tampering a sealed pending receipt's anchor fields fails hash verification.
{
  resetAnchorTierState();
  setWitnessPublisher(async () => ({ ok: false, reason: "witness_rejected" }));
  const s = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(s, T, {});
  await applyPolicy(s, { anchor_cadence: true }, T);
  const r = await exec(s, "fold-append");
  assert.equal(r.anchor_status, STATUS_PENDING);
  const tampered = s.receipts.map((row) => (row.hash === r.hash ? { ...row, anchor_status: "anchored", anchored_hash: r.hash } : row));
  const v = await verifyChainStrict(tampered);
  assert.equal(v.ok, false);
  assert.equal(v.errors.some((e) => e.error === "hash_mismatch" || e.error === "SYNC-ANCHOR-PENDING"), true, JSON.stringify(v.errors));
  n++;
}

// Sync exec at the 1-slot-left boundary fails before seal or witness publish.
{
  resetAnchorTierState();
  let published = 0;
  setWitnessPublisher(async () => {
    published += 1;
    return { ok: true };
  });
  const s = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(s, T, {});
  await applyPolicy(s, { anchor_cadence: true }, T);
  while (s.receipts.length < 61) {
    await exec(s, "health");
  }
  assert.equal(s.receipts.length, 61);
  const before = s.receipts.map((r) => r.hash);
  const head = s.head_hash;
  let blocked = null;
  try {
    await exec(s, "fold-append");
  } catch (err) {
    blocked = err;
  }
  assert.ok(blocked);
  assert.equal(blocked.code, "receipt_cap");
  assert.equal(published, 0, "witness publisher must not run");
  assert.equal(s.receipts.length, 61);
  assert.equal(s.head_hash, head);
  assert.deepEqual(s.receipts.map((r) => r.hash), before);
  assert.equal((await verifyChainStrict(s.receipts)).ok, true, JSON.stringify((await verifyChainStrict(s.receipts)).errors));
  n++;
}

console.log(`verify-rib-063-077: ${n} checks ok (RIB-063 + RIB-077; hash-linked; not LIVE)`);
