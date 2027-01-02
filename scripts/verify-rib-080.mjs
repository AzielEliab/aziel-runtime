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
  listProvenanceReceipts,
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

// Round 2: dry_run does not write; sha256 must match bytes; caps and URL checks.
{
  resetProvenanceSoftBindForTests();
  const before = listProvenanceReceipts().length;
  const previewTrue = await registerProvenanceReceipt({
    bytes: originalPng,
    receipt_id: "prv_dry_true",
    dry_run: true,
  });
  assert.equal(previewTrue.ok, true);
  assert.equal(previewTrue.written, false);
  assert.equal(previewTrue.dry_run, true);
  const previewStr = await registerProvenanceReceipt({
    bytes: originalPng,
    receipt_id: "prv_dry_str",
    dry_run: "true",
  });
  assert.equal(previewStr.written, false);
  assert.equal(previewStr.dry_run, true);
  assert.equal(listProvenanceReceipts().length, before);
  n++;
}

{
  resetProvenanceSoftBindForTests();
  const hello = new TextEncoder().encode("hello world");
  const mismatch = await registerProvenanceReceipt({
    sha256: "bb".repeat(32),
    bytes_b64: b64(hello),
    receipt_id: "prv_mismatch",
  });
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.code, "PROVENANCE-SHA256-MISMATCH");
  assert.equal(listProvenanceReceipts().length, 0);
  const badUrl = await registerProvenanceReceipt({
    bytes: originalPng,
    provenance_url: "javascript:alert(1)",
    receipt_id: "prv_js",
  });
  assert.equal(badUrl.ok, false);
  assert.equal(badUrl.code, "PROVENANCE-URL-INVALID");
  const badFp = await registerProvenanceReceipt({
    bytes: originalPng,
    perceptual_fingerprint: { algorithm: "ahash-8x8", digest: "zz", bit_length: 64 },
    receipt_id: "prv_badfp",
  });
  assert.equal(badFp.ok, false);
  assert.equal(badFp.code, "PROVENANCE-FINGERPRINT-INVALID");
  const first = await registerProvenanceReceipt({ bytes: originalPng, receipt_id: "prv_dup" });
  assert.equal(first.ok, true);
  const dup = await registerProvenanceReceipt({ bytes: originalPng, receipt_id: "prv_dup" });
  assert.equal(dup.ok, false);
  assert.equal(dup.status, 409);
  const huge = new Uint8Array(512 * 1024 + 1);
  const tooBig = await registerProvenanceReceipt({ bytes: huge, receipt_id: "prv_huge" });
  assert.equal(tooBig.ok, false);
  assert.equal(tooBig.code, "PROVENANCE-BYTES-TOO-LARGE");
  const badPath = await registerProvenanceReceipt({
    bytes: originalPng,
    provenance_url: "/v1/provenance/\nreceipts",
    receipt_id: "prv_ctrl",
  });
  assert.equal(badPath.ok, false);
  assert.equal(badPath.code, "PROVENANCE-URL-INVALID");
  n++;
}

{
  resetProvenanceSoftBindForTests();
  const jobs = [];
  for (let i = 0; i < 6; i++) {
    jobs.push(registerProvenanceReceipt({ bytes: originalPng, receipt_id: "prv_race_" + i }));
  }
  jobs.push(registerProvenanceReceipt({ bytes: originalPng, receipt_id: "prv_race_dup" }));
  jobs.push(registerProvenanceReceipt({ bytes: originalPng, receipt_id: "prv_race_dup" }));
  const outs = await Promise.all(jobs);
  const written = outs.filter((row) => row.ok && row.written);
  const dups = outs.filter((row) => row.code === "PROVENANCE-RECEIPT-DUPLICATE");
  assert.equal(written.length, 7);
  assert.equal(dups.length, 1);
  const chain = await verifyProvenanceChain();
  assert.equal(chain.ok, true, JSON.stringify(chain));
  const listed = listProvenanceReceipts();
  assert.equal(listed.length, 7);
  const lookup = await provenanceLookup({ sha256: originalFp.sha256 });
  assert.notEqual(lookup.code, "PROVENANCE-CHAIN-CORRUPT");
  n++;
}

{
  const handler = (await import("../src/index.js")).default.fetch;
  resetProvenanceSoftBindForTests();
  const post = async (body) => {
    const res = await handler(new Request("https://aziel-runtime.example/v1/provenance/receipts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }), {});
    return { status: res.status, data: await res.json() };
  };
  const dry = await post({ confirm: true, dry_run: true, bytes_b64: b64(originalPng), receipt_id: "prv_http_dry" });
  assert.equal(dry.data.written, false);
  assert.equal(dry.data.dry_run, true);
  const dryStr = await post({ confirm: true, dry_run: "true", bytes_b64: b64(originalPng), receipt_id: "prv_http_dry2" });
  assert.equal(dryStr.data.written, false);
  const listed = await handler(new Request("https://aziel-runtime.example/v1/provenance/receipts"), {});
  const listedBody = await listed.json();
  assert.equal((listedBody.receipts || []).length, 0);
  n++;
}

{
  const handler = (await import("../src/index.js")).default.fetch;
  const mcp = async (name, args) => {
    const res = await handler(new Request("https://aziel-runtime.example/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    }), {});
    return res.json();
  };
  const listed = await handler(new Request("https://aziel-runtime.example/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
  }), {});
  const listBody = await listed.json();
  assert.equal(listBody.result.tools.length, 37);
  const looked = await mcp("provenance_lookup", { sha256: originalFp.sha256 });
  const sc = looked.result && (looked.result.structuredContent || JSON.parse(looked.result.content[0].text));
  assert.equal(looked.error == null, true, JSON.stringify(looked));
  assert.notEqual(sc && sc.code, "SCHEMA-INPUT-ABORT");
  n++;
}

console.log(`verify-rib-080: ${n} checks ok (RIB-080; hash-linked; not LIVE)`);
