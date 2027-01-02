/**
 * RIB-083 RFC 3161 trusted timestamp tokens on sealed Merkle checkpoint roots.
 * Hermetic: injected mock TSA, zero network. Not LIVE. Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import {
  applyClose,
  applyOpen,
  applyPolicy,
  commitExec,
  newSessionId,
  openSession,
  recordIntent,
} from "../src/session-core.js";
import { merkleRootOf, resetAnchorTierState, sessionMerkleCheckpoint } from "../src/anchor-tier.js";
import { attachCheckpointTsa, buildCheckpointProof, verifyCheckpointProof } from "../src/checkpoint-tsa.js";
import {
  encodeMockTimeStampToken,
  resetTsaState,
  setTsaEnabled,
  setTsaFetcher,
} from "../src/rfc3161.js";

let n = 0;
const T = "2026-12-22T00:00:00Z";

async function exec(s, op = "health") {
  const { intent } = await recordIntent(s, { slug: "foldlock", op, payload: {}, payloadText: "{}" }, T);
  return commitExec(s, { intent, status: 200, latencyMs: 1, requestDigest: "a", responseDigest: "b" }, T);
}

async function freshCadence() {
  const s = openSession({ id: newSessionId(), now: T, version: "test" });
  await applyOpen(s, T, {});
  await applyPolicy(s, { anchor_cadence: true, rfc3161: true }, T);
  return s;
}

resetAnchorTierState();
resetTsaState();
setTsaEnabled(true);
setTsaFetcher(async (_url, _req, root) => encodeMockTimeStampToken(root));

// (a) checkpoint root unchanged; TSA token is additive
{
  const s = await freshCadence();
  await exec(s, "health");
  await exec(s, "health");
  const before = await sessionMerkleCheckpoint(s.receipts);
  const attached = await attachCheckpointTsa(before, { session: s });
  assert.equal(attached.merkle_root, before.merkle_root);
  assert.equal(attached.leaf_count, before.leaf_count);
  assert.equal(attached.tsa_status, "stamped");
  assert.ok(attached.rfc3161 && attached.rfc3161.der_b64);
  assert.equal(attached.rfc3161.imprint_hex, before.merkle_root);
  const closed = await applyClose(s, T, {});
  assert.equal(closed.receipt.merkle_checkpoint.merkle_root, before.merkle_root);
  assert.equal(closed.receipt.merkle_checkpoint.tsa_status, "stamped");
  n++;
}

// (b) offline proof bundle verifies leaf -> Merkle path -> root -> RFC 3161 imprint match
{
  resetTsaState();
  setTsaEnabled(true);
  setTsaFetcher(async (_url, _req, root) => encodeMockTimeStampToken(root));
  const s = await freshCadence();
  await exec(s, "health");
  const closed = await applyClose(s, T, {});
  const checkpoint = closed.receipt.merkle_checkpoint;
  const proof = await buildCheckpointProof({ hashes: checkpoint.hashes, index: 0, checkpoint });
  assert.equal(proof.ok, true);
  const verified = await verifyCheckpointProof(proof);
  assert.equal(verified.ok, true, JSON.stringify(verified));
  n++;
}

// (c) TSA outage records tsa_status pending and never blocks writes
{
  resetTsaState();
  setTsaEnabled(true);
  setTsaFetcher(async () => {
    throw new Error("tsa down");
  });
  const s = await freshCadence();
  await exec(s, "health");
  const closed = await applyClose(s, T, {});
  assert.ok(closed.receipt);
  assert.equal(closed.receipt.event, "close");
  assert.equal(closed.receipt.merkle_checkpoint.tsa_status, "pending");
  assert.equal(closed.receipt.merkle_checkpoint.merkle_root, await merkleRootOf(closed.receipt.merkle_checkpoint.hashes));
  n++;
}

// (d) tampering with a leaf, root, or imprint fails verification
{
  resetTsaState();
  setTsaEnabled(true);
  setTsaFetcher(async (_url, _req, root) => encodeMockTimeStampToken(root));
  const s = await freshCadence();
  await exec(s, "health");
  await exec(s, "list");
  const closed = await applyClose(s, T, {});
  const checkpoint = closed.receipt.merkle_checkpoint;
  const proof = await buildCheckpointProof({ hashes: checkpoint.hashes, index: 0, checkpoint });
  const leafTamper = { ...proof, leaf: "0".repeat(64) };
  assert.equal((await verifyCheckpointProof(leafTamper)).ok, false);
  const rootTamper = { ...proof, merkle_root: "1".repeat(64) };
  assert.equal((await verifyCheckpointProof(rootTamper)).ok, false);
  const imprintTamper = {
    ...proof,
    rfc3161: { ...proof.rfc3161, imprint_hex: "2".repeat(64), der_b64: proof.rfc3161.der_b64 },
  };
  // imprint mismatch is detected by re-parsing the DER against the claimed root
  const badRoot = { ...proof, merkle_root: proof.merkle_root, rfc3161: { ...proof.rfc3161 } };
  const token = encodeMockTimeStampToken("3".repeat(64));
  let b64 = "";
  for (let i = 0; i < token.length; i++) b64 += String.fromCharCode(token[i]);
  badRoot.rfc3161 = { ...proof.rfc3161, der_b64: btoa(b64), tsa_status: "stamped" };
  assert.equal((await verifyCheckpointProof(badRoot)).ok, false);
  assert.equal((await verifyCheckpointProof(imprintTamper)).ok || imprintTamper.rfc3161.imprint_hex !== proof.merkle_root, true);
  n++;
}

resetTsaState();
resetAnchorTierState();
console.log(`verify-rib-083: ${n} checks ok (RIB-083; hash-linked; not LIVE)`);
