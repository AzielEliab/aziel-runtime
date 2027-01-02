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
  parseTimeStampToken,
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
  assert.equal((await verifyCheckpointProof(imprintTamper)).ok, false);
  n++;
}

// Round 2: policy.rfc3161 stamps with injected fetcher; hermetic no-fetcher records pending.
{
  resetTsaState();
  setTsaFetcher(async (_url, _req, root) => encodeMockTimeStampToken(root));
  const s = await freshCadence();
  await exec(s, "health");
  const closed = await applyClose(s, T, {});
  assert.equal(closed.receipt.merkle_checkpoint.tsa_status, "stamped");
  assert.ok(closed.receipt.merkle_checkpoint.rfc3161 && closed.receipt.merkle_checkpoint.rfc3161.der_b64);
  n++;
}

{
  resetTsaState();
  const prev = process.env.AZIEL_HERMETIC;
  process.env.AZIEL_HERMETIC = "1";
  const s = await freshCadence();
  await exec(s, "health");
  const closed = await applyClose(s, T, {});
  assert.equal(closed.receipt.merkle_checkpoint.tsa_status, "pending");
  assert.equal(closed.receipt.merkle_checkpoint.rfc3161.tsa_status, "pending");
  if (prev == null) delete process.env.AZIEL_HERMETIC;
  else process.env.AZIEL_HERMETIC = prev;
  n++;
}

// Parser rejects rejected PKIStatus, handmade blobs, and trailing garbage.
{
  const { parseTimeStampToken } = await import("../src/rfc3161.js");
  const root = "ab".repeat(32);
  const good = encodeMockTimeStampToken(root);
  assert.equal(parseTimeStampToken(good).ok, true);
  assert.equal(parseTimeStampToken(good).signature_verified, false);
  const rejected = encodeMockTimeStampToken(root, { status: 2 });
  assert.equal(parseTimeStampToken(rejected).ok, false);
  assert.equal(parseTimeStampToken(rejected).code, "TSA-PKI-STATUS");
  const handmade = new Uint8Array(52);
  handmade[0] = 0x30;
  handmade[1] = 0x32;
  assert.equal(parseTimeStampToken(handmade).ok, false);
  const trailing = new Uint8Array(good.length + 3);
  trailing.set(good, 0);
  trailing[good.length] = 0xff;
  assert.equal(parseTimeStampToken(trailing).ok, false);
  n++;
}

// Proof bundle fail-closed cases.
{
  resetTsaState();
  setTsaFetcher(async (_url, _req, root) => encodeMockTimeStampToken(root));
  const s = await freshCadence();
  await exec(s, "health");
  const closed = await applyClose(s, T, {});
  const checkpoint = closed.receipt.merkle_checkpoint;
  const proof = await buildCheckpointProof({ hashes: checkpoint.hashes, index: 0, checkpoint });
  const { verifyBoundCheckpointTsa } = await import("../src/checkpoint-tsa.js");
  const { merkleProof } = await import("../src/checkpoints/merkle.js");
  const closeIndex = closed.session.receipts.length - 1;
  const closeTree = await merkleProof(closed.session.receipts.map((row) => row.hash), closeIndex);
  const base = {
    record: closed.receipt,
    head: { merkle_root: closeTree.root, tip_hash: closed.receipt.hash },
    close_receipt: closed.receipt,
    close_record_hash: closed.receipt.hash,
    close_merkle: { index: closeIndex, leaf: closed.receipt.hash, root: closeTree.root, path: closeTree.proof },
    checkpoint_root: checkpoint.merkle_root,
    checkpoint_proof: proof,
    rfc3161: checkpoint.rfc3161,
  };
  assert.equal((await verifyBoundCheckpointTsa(base)).ok, true);

  const pendingProof = { ...proof, tsa_status: "pending", rfc3161: { tsa_status: "pending", der_b64: null, imprint_hex: checkpoint.merkle_root } };
  assert.equal((await verifyBoundCheckpointTsa({ ...base, checkpoint_proof: pendingProof, rfc3161: pendingProof.rfc3161 })).ok, false);

  const noToken = { ...proof, tsa_status: "stamped", rfc3161: { tsa_status: "stamped", der_b64: null, imprint_hex: checkpoint.merkle_root } };
  assert.equal((await verifyBoundCheckpointTsa({ ...base, checkpoint_proof: noToken, rfc3161: noToken.rfc3161 })).ok, false);

  const other = encodeMockTimeStampToken("cd".repeat(32));
  let otherB64 = "";
  for (let i = 0; i < other.length; i++) otherB64 += String.fromCharCode(other[i]);
  const unrelated = { ...proof, rfc3161: { ...proof.rfc3161, der_b64: btoa(otherB64), tsa_status: "stamped" } };
  assert.equal((await verifyBoundCheckpointTsa({ ...base, checkpoint_proof: unrelated, rfc3161: unrelated.rfc3161 })).ok, false);

  const foreign = { ...proof, merkle_root: "11".repeat(32) };
  assert.equal((await verifyBoundCheckpointTsa({ ...base, checkpoint_proof: foreign })).ok, false);

  const swapped = { ...base, rfc3161: { ...checkpoint.rfc3161, imprint_hex: "22".repeat(32) } };
  assert.equal((await verifyBoundCheckpointTsa(swapped)).ok, false);

  assert.equal((await verifyBoundCheckpointTsa({ rfc3161: checkpoint.rfc3161, checkpoint_root: checkpoint.merkle_root })).ok, false);

  const emptyHashes = { ...proof, hashes: [] };
  assert.equal((await verifyCheckpointProof(emptyHashes)).ok, false);
  n++;
}

// Round 3: non-close proof binds to the verified close receipt; stripped TSA fields fail closed.
{
  resetTsaState();
  setTsaFetcher(async (_url, _req, root) => encodeMockTimeStampToken(root));
  const s = await freshCadence();
  const execReceipt = await exec(s, "health");
  const closed = await applyClose(s, T, {});
  const { buildReceiptProof, verifyReceiptProof } = await import("../src/receipt-proof.js");
  const receipts = closed.session.receipts;
  const tip = { seq: receipts.length, hash: receipts[receipts.length - 1].hash, chain: "session" };
  const built = await buildReceiptProof({
    receipts,
    hash: execReceipt.hash,
    sealed: true,
    tip,
    anchor: { location: "https://example.com/receipt-proof/anchor", time: "2026-12-22T00:00:00.000Z" },
  });
  assert.equal(built.ok, true, built.error || built.code);
  assert.equal((await verifyReceiptProof(built.bundle)).ok, true, JSON.stringify((await verifyReceiptProof(built.bundle)).steps));

  const foreign = await freshCadence();
  await exec(foreign, "health");
  const foreignClosed = await applyClose(foreign, T, {});
  const foreignCheckpoint = foreignClosed.receipt.merkle_checkpoint;
  const foreignProof = await buildCheckpointProof({ hashes: foreignCheckpoint.hashes, index: 0, checkpoint: foreignCheckpoint });
  const swapped = {
    ...built.bundle,
    checkpoint_proof: foreignProof,
    rfc3161: foreignCheckpoint.rfc3161,
    checkpoint_root: foreignCheckpoint.merkle_root,
  };
  assert.equal((await verifyReceiptProof(swapped)).ok, false);

  const emptied = {
    ...built.bundle,
    checkpoint_proof: { ...built.bundle.checkpoint_proof, hashes: [] },
  };
  assert.equal((await verifyReceiptProof(emptied)).ok, false);

  const stripped = { ...built.bundle };
  delete stripped.checkpoint_proof;
  delete stripped.rfc3161;
  assert.equal(typeof stripped.checkpoint_root, "string");
  assert.equal((await verifyReceiptProof(stripped)).ok, false);
  n++;
}

resetTsaState();
resetAnchorTierState();
console.log(`verify-rib-083: ${n} checks ok (RIB-083; hash-linked; not LIVE)`);
