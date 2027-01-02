/**
 * RIB-083 — RFC 3161 tokens on RIB-077 async Merkle checkpoint roots,
 * included in the RIB-068 offline proof bundle.
 *
 * leaf -> Merkle path -> root -> RFC 3161 messageImprint == root.
 * TSA outage records tsa_status pending and never blocks writes.
 *
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */

import { canonicalize, sha256Hex } from "./session-core.js";
import { ANCHOR_TIER_SPEC, merkleRootOf } from "./anchor-tier.js";
import { verifyMerkleInclusion } from "./checkpoints/merkle.js";
import {
  RFC3161_SPEC,
  stampCheckpointRoot,
  verifyRfc3161Imprint,
} from "./rfc3161.js";

export const CHECKPOINT_TSA_SPEC = RFC3161_SPEC;
export const CHECKPOINT_PROOF_SPEC = "AZRT-CHECKPOINT-PROOF-1.0";

const HEX64 = /^[a-f0-9]{64}$/;

export async function merklePathOf(hashes, index) {
  const leaves = [];
  for (const h of hashes || []) {
    if (typeof h !== "string" || !HEX64.test(h)) return null;
    leaves.push(h);
  }
  if (!Number.isInteger(index) || index < 0 || index >= leaves.length) return null;
  const path = [];
  let level = leaves.slice();
  let idx = index;
  while (level.length > 1) {
    const sibling = idx % 2 === 0 ? (level[idx + 1] || level[idx]) : level[idx - 1];
    path.push({ side: idx % 2 === 0 ? "right" : "left", hash: sibling });
    const next = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = level[i + 1] || left;
      next.push(await sha256Hex(canonicalize({ spec: ANCHOR_TIER_SPEC, left, right })));
    }
    level = next;
    idx = Math.floor(idx / 2);
  }
  return { leaf: leaves[index], path, root: level[0] || (await merkleRootOf(leaves)) };
}

export async function attachCheckpointTsa(checkpoint, opts = {}) {
  return stampCheckpointRoot(checkpoint, opts);
}

export async function buildCheckpointProof({ hashes, index = 0, checkpoint = null } = {}) {
  const leaves = Array.isArray(hashes) ? hashes : (checkpoint && checkpoint.hashes) || [];
  const walked = await merklePathOf(leaves, index);
  if (!walked) return { ok: false, code: "CHECKPOINT-PROOF-LEAF" };
  const root = (checkpoint && checkpoint.merkle_root) || walked.root;
  return {
    ok: true,
    spec: CHECKPOINT_PROOF_SPEC,
    live: false,
    leaf: walked.leaf,
    index,
    merkle_path: walked.path,
    merkle_root: root,
    hashes: leaves.slice(),
    rfc3161: checkpoint && checkpoint.rfc3161 ? checkpoint.rfc3161 : null,
    tsa_status: checkpoint && checkpoint.tsa_status ? checkpoint.tsa_status : (checkpoint && checkpoint.rfc3161 && checkpoint.rfc3161.tsa_status) || null,
  };
}

async function walkPath(leaf, path) {
  let acc = leaf;
  let idx = 0;
  // Reconstruct using the same pairing as merklePathOf: side tells where the sibling sat.
  // We recompute from recorded sides.
  for (const step of path || []) {
    if (!step || !HEX64.test(step.hash)) return null;
    const left = step.side === "left" ? step.hash : acc;
    const right = step.side === "right" ? step.hash : acc;
    acc = await sha256Hex(canonicalize({ spec: ANCHOR_TIER_SPEC, left, right }));
    idx += 1;
  }
  return acc;
}

export async function verifyCheckpointProof(bundle) {
  const errors = [];
  if (!bundle || typeof bundle !== "object") return { ok: false, errors: ["bundle_missing"] };
  if (!HEX64.test(String(bundle.leaf || ""))) errors.push("leaf_invalid");
  if (!HEX64.test(String(bundle.merkle_root || ""))) errors.push("root_invalid");
  const leaves = Array.isArray(bundle.hashes) ? bundle.hashes : [];
  if (!leaves.length) {
    errors.push("hashes_empty");
  } else {
    let want;
    try {
      want = await merkleRootOf(leaves);
    } catch {
      want = null;
    }
    if (!want || want !== bundle.merkle_root) errors.push("root_mismatch");
    if (Number.isInteger(bundle.index) && leaves[bundle.index] !== bundle.leaf) errors.push("leaf_mismatch");
  }
  const walked = await walkPath(bundle.leaf, bundle.merkle_path || []);
  if (!walked || walked !== bundle.merkle_root) errors.push("path_mismatch");
  const status = bundle.tsa_status || (bundle.rfc3161 && bundle.rfc3161.tsa_status) || null;
  if (status === "pending") {
    errors.push("tsa_pending");
  } else if (status === "stamped" || (bundle.rfc3161 && (bundle.rfc3161.der_b64 || bundle.rfc3161.token_b64))) {
    if (!bundle.rfc3161 || !(bundle.rfc3161.der_b64 || bundle.rfc3161.der_hex || bundle.rfc3161.token_b64)) {
      errors.push("tsa_token_missing");
    } else {
      const tsa = await verifyRfc3161Imprint(bundle.merkle_root, bundle.rfc3161);
      if (!tsa.ok) errors.push(tsa.code || "tsa_invalid");
    }
  } else if (bundle.rfc3161) {
    errors.push("tsa_token_missing");
  }
  return { ok: errors.length === 0, errors, live: false, spec: CHECKPOINT_PROOF_SPEC, signature_verified: false };
}

function rfc3161Equal(a, b) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return String(a.tsa_status || "") === String(b.tsa_status || "")
    && String(a.der_b64 || "") === String(b.der_b64 || "")
    && String(a.imprint_hex || "") === String(b.imprint_hex || "");
}

async function closeReceiptHash(record) {
  if (!record || typeof record !== "object") return null;
  const { hash: _hash, signature: _signature, ...unsigned } = record;
  try {
    return await sha256Hex(canonicalize(unsigned));
  } catch {
    return null;
  }
}

export async function verifiedCloseCheckpointRoot(bundle) {
  const close = bundle && bundle.close_receipt;
  if (!close || close.event !== "close" || !close.merkle_checkpoint || typeof close.merkle_checkpoint !== "object") {
    return { ok: false, reason: "verified sealed close receipt is missing" };
  }
  const recomputed = await closeReceiptHash(close);
  if (!recomputed || recomputed !== close.hash || (bundle.close_record_hash && bundle.close_record_hash !== close.hash)) {
    return { ok: false, reason: "close receipt hash does not recompute" };
  }
  const head = bundle.head;
  const merkle = bundle.close_merkle;
  if (!head || !HEX64.test(String(head.merkle_root || "")) || !HEX64.test(String(head.tip_hash || ""))) {
    return { ok: false, reason: "bundle head is missing" };
  }
  if (close.hash !== head.tip_hash) {
    return { ok: false, reason: "close receipt is not the sealed session tip" };
  }
  if (!merkle || merkle.leaf !== close.hash || merkle.root !== head.merkle_root || !Number.isInteger(merkle.index) || !Array.isArray(merkle.path)) {
    return { ok: false, reason: "close receipt inclusion proof is missing or mismatched" };
  }
  const included = await verifyMerkleInclusion(head.merkle_root, close.hash, merkle.index, merkle.path);
  if (!included.ok || included.root !== head.merkle_root) {
    return { ok: false, reason: "close receipt is not included under the session head" };
  }
  const root = close.merkle_checkpoint.merkle_root;
  if (!HEX64.test(String(root || ""))) return { ok: false, reason: "close receipt merkle_checkpoint root is missing" };
  return { ok: true, root, close };
}

export async function verifyBoundCheckpointTsa(bundle) {
  if (!bundle || typeof bundle !== "object") return { ok: false, reason: "bundle missing" };
  if (!bundle.checkpoint_proof) return { ok: false, reason: "checkpoint_proof is required when rfc3161 is present" };
  const verified = await verifiedCloseCheckpointRoot(bundle);
  if (!verified.ok) return verified;
  const closeRoot = verified.root;
  if (bundle.checkpoint_proof.merkle_root !== closeRoot) {
    return { ok: false, reason: "checkpoint_proof.merkle_root does not match the close receipt merkle_checkpoint root" };
  }
  if (bundle.checkpoint_root != null && bundle.checkpoint_root !== closeRoot) {
    return { ok: false, reason: "top-level checkpoint_root does not match the verified close receipt" };
  }
  if (bundle.rfc3161 && !rfc3161Equal(bundle.rfc3161, bundle.checkpoint_proof.rfc3161)) {
    return { ok: false, reason: "top-level rfc3161 disagrees with checkpoint_proof" };
  }
  const status = bundle.checkpoint_proof.tsa_status
    || (bundle.checkpoint_proof.rfc3161 && bundle.checkpoint_proof.rfc3161.tsa_status)
    || (bundle.rfc3161 && bundle.rfc3161.tsa_status)
    || null;
  if (status === "pending") {
    return { ok: false, reason: "tsa_status is pending; checkpoint is not timestamped", pending: true };
  }
  if (status !== "stamped") {
    return { ok: false, reason: "tsa_status is not stamped" };
  }
  const checked = await verifyCheckpointProof(bundle.checkpoint_proof);
  if (!checked.ok) return { ok: false, reason: "checkpoint Merkle path or RFC 3161 imprint failed", errors: checked.errors };
  return { ok: true, reason: "RFC 3161 imprint matches the checkpoint root", signature_verified: false };
}
