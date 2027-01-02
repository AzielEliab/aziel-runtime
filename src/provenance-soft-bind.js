/**
 * RIB-080 — perceptual fingerprint soft-binding lookup.
 *
 * Media/artifact provenance receipts keep the primary SHA-256 byte digest.
 * An optional perceptual_fingerprint { algorithm, digest, bit_length } is a
 * soft binding for re-encoded copies. Lookup returns match_confidence and
 * suppresses creator attribution below a configurable threshold.
 *
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */

import { canonicalize, sha256Hex, ZERO_HASH } from "./session-core.js";
import {
  DEFAULT_SOFT_BIND_THRESHOLD,
  fingerprintFromB64,
  fingerprintFromBytes,
  matchConfidence,
  normalizeFingerprint,
  PERCEPTUAL_BACKLOG,
  PERCEPTUAL_LIVE,
  PERCEPTUAL_SPEC,
} from "./perceptual-fingerprint.js";

export const SOFT_BIND_SPEC = "AZRT-PROVENANCE-SOFT-BIND-1.0";
export const SOFT_BIND_BACKLOG = PERCEPTUAL_BACKLOG;
export const SOFT_BIND_LIVE = PERCEPTUAL_LIVE;
export const SOFT_BIND_KIND = "aziel-runtime.provenance-receipt";

const HEX64 = /^[a-f0-9]{64}$/;

let receipts = [];

export function resetProvenanceSoftBindForTests() {
  receipts = [];
}

export function listProvenanceReceipts() {
  return receipts.map((row) => ({ ...row }));
}

export function tamperProvenanceReceiptForTests(seq, patch) {
  const idx = receipts.findIndex((row) => row.seq === seq);
  if (idx < 0) return false;
  receipts[idx] = { ...receipts[idx], ...patch };
  return true;
}

async function receiptHash(row) {
  const { hash: _h, ...unsigned } = row;
  return sha256Hex(canonicalize(unsigned));
}

export async function verifyProvenanceChain(rows = receipts) {
  const errors = [];
  let prev = ZERO_HASH;
  for (let i = 0; i < (rows || []).length; i++) {
    const rec = rows[i];
    if (!rec || rec.kind !== SOFT_BIND_KIND) {
      errors.push({ seq: rec && rec.seq, error: "bad_kind" });
      continue;
    }
    if (rec.prev_hash !== prev) errors.push({ seq: rec.seq, error: "prev_hash_mismatch" });
    if (rec.seq !== i + 1) errors.push({ seq: rec.seq, error: "seq_mismatch" });
    const expect = await receiptHash(rec);
    if (rec.hash !== expect) errors.push({ seq: rec.seq, error: "hash_mismatch" });
    prev = rec.hash;
  }
  return { ok: errors.length === 0, errors, count: (rows || []).length, head: prev === ZERO_HASH ? null : prev };
}

export async function registerProvenanceReceipt(input = {}) {
  const src = input && typeof input === "object" ? input : {};
  let sha256 = typeof src.sha256 === "string" ? src.sha256.trim().toLowerCase() : "";
  let fingerprint = normalizeFingerprint(src.perceptual_fingerprint);
  if (src.bytes_b64) {
    const fp = await fingerprintFromB64(src.bytes_b64);
    if (!sha256) sha256 = fp.sha256;
    if (!fingerprint) fingerprint = fp.perceptual_fingerprint;
  } else if (src.bytes) {
    const fp = await fingerprintFromBytes(src.bytes);
    if (!sha256) sha256 = fp.sha256;
    if (!fingerprint) fingerprint = fp.perceptual_fingerprint;
  }
  if (!HEX64.test(sha256)) {
    return { ok: false, code: "PROVENANCE-SHA256-REQUIRED", message: "sha256 (64 hex) is required. Nothing was written.", written: false };
  }
  const prev = receipts.length ? receipts[receipts.length - 1].hash : ZERO_HASH;
  const receipt_id = src.receipt_id || `prv_${sha256.slice(0, 16)}`;
  const unsigned = {
    kind: SOFT_BIND_KIND,
    spec: SOFT_BIND_SPEC,
    seq: receipts.length + 1,
    prev_hash: prev,
    receipt_id,
    sha256,
    perceptual_fingerprint: fingerprint,
    creator_attribution: src.creator_attribution ? String(src.creator_attribution).slice(0, 160) : "Aziel Eliab",
    provenance_url: src.provenance_url ? String(src.provenance_url).slice(0, 240) : `/v1/provenance/receipts/${receipt_id}`,
    author: "Aziel Eliab",
    identity: "Aziel Eliab",
    live: false,
  };
  const hash = await sha256Hex(canonicalize(unsigned));
  const row = { ...unsigned, hash };
  receipts.push(row);
  return { ok: true, written: true, receipt: { ...row }, live: false, spec: SOFT_BIND_SPEC };
}

function thresholdOf(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return DEFAULT_SOFT_BIND_THRESHOLD;
  return Math.max(0, Math.min(1, n));
}

function noMatch(extra = {}) {
  return {
    ok: true,
    match: false,
    match_confidence: 0,
    matched_receipt_id: null,
    provenance_url: null,
    creator_attribution: null,
    match_kind: null,
    live: false,
    spec: SOFT_BIND_SPEC,
    ...extra,
  };
}

export async function provenanceLookup(input = {}) {
  const src = input && typeof input === "object" ? input : {};
  const chain = await verifyProvenanceChain(receipts);
  if (!chain.ok) {
    return {
      ok: false,
      code: "PROVENANCE-CHAIN-CORRUPT",
      match: false,
      errors: chain.errors,
      live: false,
      spec: SOFT_BIND_SPEC,
    };
  }
  const threshold = thresholdOf(src.confidence_threshold ?? src.threshold);
  let sha256 = typeof src.sha256 === "string" ? src.sha256.trim().toLowerCase() : "";
  let fingerprint = normalizeFingerprint(src.perceptual_fingerprint);
  if (src.bytes_b64) {
    const fp = await fingerprintFromB64(src.bytes_b64);
    if (!sha256) sha256 = fp.sha256;
    if (!fingerprint) fingerprint = fp.perceptual_fingerprint;
  } else if (src.bytes) {
    const fp = await fingerprintFromBytes(src.bytes);
    if (!sha256) sha256 = fp.sha256;
    if (!fingerprint) fingerprint = fp.perceptual_fingerprint;
  }

  if (HEX64.test(sha256)) {
    const exact = receipts.find((row) => row.sha256 === sha256);
    if (exact) {
      const hit = {
        ok: true,
        match: true,
        match_confidence: 1,
        matched_receipt_id: exact.receipt_id,
        provenance_url: exact.provenance_url,
        creator_attribution: exact.creator_attribution,
        match_kind: "exact_sha256",
        live: false,
        spec: SOFT_BIND_SPEC,
      };
      if (src.include_sidecar === true) {
        hit.sidecar = sidecarOf(exact, "exact_sha256", 1);
      }
      return hit;
    }
  }

  if (!fingerprint) return noMatch({ threshold });

  let best = null;
  let bestScore = 0;
  for (const row of receipts) {
    if (!row.perceptual_fingerprint) continue;
    const score = matchConfidence(fingerprint, row.perceptual_fingerprint);
    if (score > bestScore) {
      bestScore = score;
      best = row;
    }
  }
  if (!best || bestScore < threshold) {
    return noMatch({ threshold, match_confidence: bestScore });
  }
  const hit = {
    ok: true,
    match: true,
    match_confidence: bestScore,
    matched_receipt_id: best.receipt_id,
    provenance_url: best.provenance_url,
    creator_attribution: best.creator_attribution,
    match_kind: "perceptual_soft_binding",
    live: false,
    spec: SOFT_BIND_SPEC,
    note: "Re-encoded bytes are soft-bound, not bit-identical. Exact SHA-256 remains the primary digest.",
  };
  if (src.include_sidecar === true) {
    hit.sidecar = sidecarOf(best, "perceptual_soft_binding", bestScore);
  }
  return hit;
}

function sidecarOf(row, match_kind, match_confidence) {
  return {
    spec: SOFT_BIND_SPEC,
    receipt_id: row.receipt_id,
    sha256: row.sha256,
    perceptual_fingerprint: row.perceptual_fingerprint,
    match_kind,
    match_confidence,
    bit_identical: match_kind === "exact_sha256",
    note: match_kind === "exact_sha256"
      ? "Primary SHA-256 byte digest matched."
      : "Re-encoded bytes are soft-bound, not bit-identical.",
    live: false,
  };
}

export async function dispatchProvenanceHttp(method, pathname, payload) {
  const m = String(method || "GET").toUpperCase();
  const path = String(pathname || "").split("?")[0].replace(/\/+$/, "") || "/";
  if (path === "/v1/provenance/lookup" && (m === "GET" || m === "POST" || m === "HEAD")) {
    const body = await provenanceLookup(payload || {});
    return { status: body.ok === false ? 409 : 200, body };
  }
  if (path === "/v1/provenance/receipts" && m === "POST") {
    const body = await registerProvenanceReceipt(payload || {});
    return { status: body.ok === false ? 400 : 200, body };
  }
  if (path === "/v1/provenance/receipts" && (m === "GET" || m === "HEAD")) {
    const chain = await verifyProvenanceChain(receipts);
    return {
      status: chain.ok ? 200 : 409,
      body: { ok: chain.ok, receipts: listProvenanceReceipts(), chain, live: false, spec: SOFT_BIND_SPEC },
    };
  }
  return { status: 404, body: { ok: false, code: "PROVENANCE-NOT-FOUND", live: false } };
}

export { PERCEPTUAL_SPEC };
