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
import { TRAJECTORY_FAIL } from "../src/trajectory.js";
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

console.log(`verify-rib-063-077: ${n} checks ok (RIB-063 + RIB-077; hash-linked; not LIVE)`);
