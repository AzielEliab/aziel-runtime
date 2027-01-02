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

import { isTruthyFlag } from "./mcp-safeguard.js";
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
export const PROVENANCE_BYTES_CAP = 512 * 1024;

let receipts = [];

function provenanceUrlOk(url) {
  if (url == null || url === "") return true;
  const s = String(url).trim();
  if (!s) return true;
  if (/[\u0000-\u001f\u007f\\]/.test(s)) return false;
  if (s.startsWith("/") && !s.startsWith("//")) return true;
  try {
    const parsed = new URL(s);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function decodeB64(b64) {
  const raw = String(b64 || "").replace(/\s+/g, "");
  if (!raw) return null;
  try {
    const bin = atob(raw);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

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

let registerTail = Promise.resolve();

export async function registerProvenanceReceipt(input = {}) {
  const run = registerTail.then(() => registerProvenanceReceiptUnlocked(input), () => registerProvenanceReceiptUnlocked(input));
  registerTail = run.then(() => undefined, () => undefined);
  return run;
}

async function registerProvenanceReceiptUnlocked(input = {}) {
  const src = input && typeof input === "object" ? input : {};
  let sha256 = typeof src.sha256 === "string" ? src.sha256.trim().toLowerCase() : "";
  if (src.perceptual_fingerprint != null && !normalizeFingerprint(src.perceptual_fingerprint)) {
    return { ok: false, status: 400, code: "PROVENANCE-FINGERPRINT-INVALID", message: "perceptual_fingerprint is malformed. Nothing was written.", written: false };
  }
  let fingerprint = normalizeFingerprint(src.perceptual_fingerprint);
  let suppliedBytes = null;
  if (src.bytes_b64) {
    suppliedBytes = decodeB64(src.bytes_b64);
    if (!suppliedBytes) {
      return { ok: false, status: 400, code: "PROVENANCE-BYTES-INVALID", message: "bytes_b64 could not be decoded. Nothing was written.", written: false };
    }
  } else if (src.bytes) {
    suppliedBytes = src.bytes instanceof Uint8Array ? src.bytes : new Uint8Array(src.bytes);
  }
  if (suppliedBytes && suppliedBytes.length > PROVENANCE_BYTES_CAP) {
    return { ok: false, status: 400, code: "PROVENANCE-BYTES-TOO-LARGE", message: `bytes exceed ${PROVENANCE_BYTES_CAP} bytes. Nothing was written.`, written: false };
  }
  if (suppliedBytes) {
    const fp = await fingerprintFromBytes(suppliedBytes);
    if (sha256 && sha256 !== fp.sha256) {
      return { ok: false, status: 400, code: "PROVENANCE-SHA256-MISMATCH", message: "supplied sha256 does not match the supplied bytes. Nothing was written.", written: false };
    }
    if (!sha256) sha256 = fp.sha256;
    if (!fingerprint) fingerprint = fp.perceptual_fingerprint;
  }
  if (!HEX64.test(sha256)) {
    return { ok: false, status: 400, code: "PROVENANCE-SHA256-REQUIRED", message: "sha256 (64 hex) is required. Nothing was written.", written: false };
  }
  if (src.provenance_url != null && src.provenance_url !== "" && !provenanceUrlOk(src.provenance_url)) {
    return { ok: false, status: 400, code: "PROVENANCE-URL-INVALID", message: "provenance_url must be http(s) or a local path. Nothing was written.", written: false };
  }
  const receipt_id = src.receipt_id || `prv_${sha256.slice(0, 16)}`;
  if (receipts.some((row) => row.receipt_id === receipt_id)) {
    return { ok: false, status: 409, code: "PROVENANCE-RECEIPT-DUPLICATE", message: "receipt_id is already registered. Nothing was written.", written: false };
  }
  const preview = {
    receipt_id,
    sha256,
    perceptual_fingerprint: fingerprint,
    creator_attribution: src.creator_attribution ? String(src.creator_attribution).slice(0, 160) : "Aziel Eliab",
    provenance_url: src.provenance_url ? String(src.provenance_url).slice(0, 240) : `/v1/provenance/receipts/${receipt_id}`,
  };
  if (isTruthyFlag(src.dry_run)) {
    return {
      ok: true,
      dry_run: true,
      written: false,
      mutated: false,
      preview,
      live: false,
      spec: SOFT_BIND_SPEC,
    };
  }
  const prev = receipts.length ? receipts[receipts.length - 1].hash : ZERO_HASH;
  const unsigned = {
    kind: SOFT_BIND_KIND,
    spec: SOFT_BIND_SPEC,
    seq: receipts.length + 1,
    prev_hash: prev,
    receipt_id,
    sha256,
    perceptual_fingerprint: fingerprint,
    creator_attribution: preview.creator_attribution,
    provenance_url: preview.provenance_url,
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
    const status = body.ok === false ? (body.status || 400) : 200;
    return { status, body };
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
