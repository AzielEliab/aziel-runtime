/**
 * RIB-080 perceptual fingerprint soft-binding lookup.
 * Exact SHA-256 stays primary. Re-encoded copies are soft-bound, not bit-identical.
 * Not LIVE. Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { encodePng } from "../src/engines/spectrallock/overlay.js";
import { fingerprintFromBytes } from "../src/perceptual-fingerprint.js";
import {
  provenanceLookup,
  registerProvenanceReceipt,
  resetProvenanceSoftBindForTests,
  tamperProvenanceReceiptForTests,
  verifyProvenanceChain,
} from "../src/provenance-soft-bind.js";

let n = 0;

function gradient(w, h, invert = false) {
  const buf = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = invert ? 1 - x / Math.max(1, w - 1) : x / Math.max(1, w - 1);
      const p = (y * w + x) * 3;
      buf[p] = v;
      buf[p + 1] = y / Math.max(1, h - 1);
      buf[p + 2] = 0.25;
    }
  }
  return buf;
}

function resizeNearest(buf, w, h, nw, nh) {
  const out = new Float32Array(nw * nh * 3);
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nw; x++) {
      const sx = Math.min(w - 1, Math.floor((x * w) / nw));
      const sy = Math.min(h - 1, Math.floor((y * h) / nh));
      const sp = (sy * w + sx) * 3;
      const dp = (y * nw + x) * 3;
      out[dp] = buf[sp];
      out[dp + 1] = buf[sp + 1];
      out[dp + 2] = buf[sp + 2];
    }
  }
  return out;
}

function b64(u8) {
  let s = "";
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return btoa(s);
}

resetProvenanceSoftBindForTests();

const originalBuf = gradient(16, 16);
const originalPng = await encodePng(originalBuf, 16, 16);
const originalFp = await fingerprintFromBytes(originalPng);
assert.equal(originalFp.sha256.length, 64);
assert.equal(originalFp.perceptual_fingerprint.algorithm, "ahash-8x8");

const registered = await registerProvenanceReceipt({
  bytes: originalPng,
  creator_attribution: "Aziel Eliab",
  provenance_url: "/v1/provenance/receipts/orig",
  receipt_id: "prv_orig",
});
assert.equal(registered.ok, true);
assert.equal((await verifyProvenanceChain()).ok, true);
n++;

// (a) exact SHA-256 match resolves as exact_sha256 with confidence 1.0
{
  const hit = await provenanceLookup({ sha256: originalFp.sha256 });
  assert.equal(hit.match, true);
  assert.equal(hit.match_kind, "exact_sha256");
  assert.equal(hit.match_confidence, 1);
  assert.equal(hit.matched_receipt_id, "prv_orig");
  assert.equal(hit.creator_attribution, "Aziel Eliab");
  n++;
}

// (b) re-encoded/resized copy resolves via perceptual_soft_binding
{
  const resized = resizeNearest(originalBuf, 16, 16, 32, 32);
  const resizedPng = await encodePng(resized, 32, 32);
  const resizedFp = await fingerprintFromBytes(resizedPng);
  assert.notEqual(resizedFp.sha256, originalFp.sha256);
  const hit = await provenanceLookup({ bytes_b64: b64(resizedPng), include_sidecar: true, confidence_threshold: 0.75 });
  assert.equal(hit.match, true, JSON.stringify(hit));
  assert.equal(hit.match_kind, "perceptual_soft_binding");
  assert.equal(hit.match_confidence >= 0.75, true);
  assert.equal(hit.creator_attribution, "Aziel Eliab");
  assert.equal(hit.provenance_url, "/v1/provenance/receipts/orig");
  assert.equal(hit.sidecar.bit_identical, false);
  assert.match(hit.sidecar.note, /soft-bound, not bit-identical/);
  n++;
}

// (c) unrelated artifact below threshold returns no match
{
  const otherPng = await encodePng(gradient(16, 16, true), 16, 16);
  const miss = await provenanceLookup({ bytes_b64: b64(otherPng), confidence_threshold: 0.9 });
  assert.equal(miss.match, false);
  assert.equal(miss.matched_receipt_id, null);
  assert.equal(miss.creator_attribution, null);
  n++;
}

// (d) tampering with stored receipt hash fails chain verification
{
  assert.equal(tamperProvenanceReceiptForTests(1, { hash: "0".repeat(64) }), true);
  const chain = await verifyProvenanceChain();
  assert.equal(chain.ok, false);
  const lookup = await provenanceLookup({ sha256: originalFp.sha256 });
  assert.equal(lookup.ok, false);
  assert.equal(lookup.code, "PROVENANCE-CHAIN-CORRUPT");
  n++;
}

console.log(`verify-rib-080: ${n} checks ok (RIB-080; hash-linked; not LIVE)`);
