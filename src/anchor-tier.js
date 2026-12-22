/**
 * RIB-077 / AZRT-ANCHOR-TIER-1.0 — two-tier external witness anchoring cadence.
 *
 * Each receipt may carry anchor_tier:
 *   sync_external           high_risk / irreversible calls and refusals
 *   async_merkle_checkpoint routine steps
 * sync_external attempts an external head publish before returning and stamps
 * anchor_status anchored | anchor_pending. verify flags unanchored sync_external
 * receipts. Routine session receipts batch into a Merkle-root checkpoint at
 * session close. No paid provider or satellite spend.
 *
 * Cadence is opt-in per session (`anchor_cadence: true`) so existing receipts
 * without these fields stay unchanged.
 *
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { canonicalize, sha256Hex } from "./session-core.js";
import { PAID_SATELLITE_HELD } from "./qnm-honesty.js";

export const ANCHOR_TIER_SPEC = "AZRT-ANCHOR-TIER-1.0";
export const ANCHOR_TIER_BACKLOG = "RIB-077";
export const ANCHOR_TIER_LIVE = false;
export const TIER_SYNC = "sync_external";
export const TIER_ASYNC = "async_merkle_checkpoint";
export const STATUS_ANCHORED = "anchored";
export const STATUS_PENDING = "anchor_pending";
export const SYNC_UNANCHORED = "SYNC-ANCHOR-PENDING";
export const MERKLE_MISMATCH = "MERKLE-CHECKPOINT-MISMATCH";
export const ANCHOR_PUBLISH_TIMEOUT_MS = 1500;
const HEX64 = /^[a-f0-9]{64}$/;

let witnessPublisher = null;

export function setWitnessPublisher(fn) {
  witnessPublisher = typeof fn === "function" ? fn : null;
}

export function resetAnchorTierState() {
  witnessPublisher = null;
}

export function cadenceEnabled(session) {
  return Boolean(session && session.policy && session.policy.anchor_cadence === true);
}

export function tierFor({ event = null, risk_tier = null, refused = false } = {}) {
  if (refused || event === "refused") return TIER_SYNC;
  if (risk_tier === "high_risk") return TIER_SYNC;
  return TIER_ASYNC;
}

export async function publishSyncHead(head, { timeoutMs = ANCHOR_PUBLISH_TIMEOUT_MS } = {}) {
  if (PAID_SATELLITE_HELD && PAID_SATELLITE_HELD.spend === true) {
    return { ok: false, status: STATUS_PENDING, reason: "paid_satellite_held" };
  }
  if (!witnessPublisher) return { ok: false, status: STATUS_PENDING, reason: "witness_unwired" };
  if (typeof head !== "string" || !HEX64.test(head)) {
    return { ok: false, status: STATUS_PENDING, reason: "bad_head" };
  }
  try {
    const out = await Promise.race([
      Promise.resolve().then(() => witnessPublisher(head)),
      new Promise((resolve) => setTimeout(() => resolve({ ok: false, reason: "timeout" }), timeoutMs)),
    ]);
    if (out && out.ok === true) return { ok: true, status: STATUS_ANCHORED, anchored_hash: head };
    return { ok: false, status: STATUS_PENDING, reason: (out && out.reason) || "witness_rejected" };
  } catch {
    return { ok: false, status: STATUS_PENDING, reason: "witness_rejected" };
  }
}

export async function stampAnchorTier(session, receipt, { risk_tier = null, refused = false } = {}) {
  if (!cadenceEnabled(session) || !receipt) return receipt;
  const tier = tierFor({ event: receipt.event, risk_tier: risk_tier || receipt.risk_tier, refused: refused || receipt.event === "refused" });
  receipt.anchor_tier = tier;
  if (tier === TIER_SYNC) {
    const published = await publishSyncHead(receipt.hash || receipt.prev_hash);
    receipt.anchor_status = published.status;
  } else {
    receipt.anchor_status = STATUS_PENDING;
  }
  return receipt;
}

export async function merkleRootOf(hashes) {
  const leaves = [];
  for (const h of hashes || []) {
    if (typeof h !== "string" || !HEX64.test(h)) {
      const err = new Error("merkle leaf must be 64 hex");
      err.code = MERKLE_MISMATCH;
      throw err;
    }
    leaves.push(h);
  }
  if (leaves.length === 0) return sha256Hex(canonicalize({ spec: ANCHOR_TIER_SPEC, leaves: [] }));
  let level = leaves.slice();
  while (level.length > 1) {
    const next = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = level[i + 1] || left;
      next.push(await sha256Hex(canonicalize({ spec: ANCHOR_TIER_SPEC, left, right })));
    }
    level = next;
  }
  return level[0];
}

export function routineHashes(receipts) {
  return (receipts || [])
    .filter((r) => r && r.anchor_tier === TIER_ASYNC && typeof r.hash === "string")
    .map((r) => r.hash);
}

export async function sessionMerkleCheckpoint(receipts) {
  const hashes = routineHashes(receipts);
  return {
    spec: ANCHOR_TIER_SPEC,
    tier: TIER_ASYNC,
    leaf_count: hashes.length,
    merkle_root: await merkleRootOf(hashes),
    hashes,
  };
}

export async function checkAnchorTier(receipts) {
  const list = (receipts || []).filter(Boolean);
  const errors = [];
  let stamped = 0;
  for (const r of list) {
    if (r.anchor_tier == null && r.anchor_status == null && r.merkle_checkpoint == null) continue;
    stamped += 1;
    if (r.anchor_tier === TIER_SYNC) {
      const result = list.find((row) => row && row.event === "anchor_result" && row.anchor_result && row.anchor_result.target_hash === r.hash);
      if (!result || result.anchor_result.anchor_status !== STATUS_ANCHORED || result.anchor_result.anchored_hash !== r.hash) {
        errors.push({ seq: r.seq, error: SYNC_UNANCHORED });
      }
    }
  }
  const close = [...list].reverse().find((r) => r.event === "close") || null;
  if (close && close.merkle_checkpoint) {
    let want;
    try {
      want = await sessionMerkleCheckpoint(list.filter((r) => r.event !== "close"));
    } catch {
      errors.push({ seq: close.seq, error: MERKLE_MISMATCH });
      want = null;
    }
    if (want) {
      const gotHashes = Array.isArray(close.merkle_checkpoint.hashes) ? close.merkle_checkpoint.hashes : [];
      const hashesMatch = gotHashes.length === want.hashes.length && gotHashes.every((h, i) => h === want.hashes[i]);
      if (close.merkle_checkpoint.merkle_root !== want.merkle_root || close.merkle_checkpoint.leaf_count !== want.leaf_count || !hashesMatch) {
        errors.push({ seq: close.seq, error: MERKLE_MISMATCH });
      }
    }
  } else if (list.some((r) => r.anchor_tier === TIER_ASYNC) && close) {
    errors.push({ seq: close.seq, error: MERKLE_MISMATCH });
  }
  return {
    spec: ANCHOR_TIER_SPEC,
    ok: errors.length === 0,
    status: errors.length ? "failed" : stamped ? "verified" : "none",
    stamped,
    errors,
    paid_satellite_spend: false,
  };
}
