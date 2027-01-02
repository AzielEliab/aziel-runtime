/**
 * RIB-080 — opt-in perceptual fingerprint beside the primary SHA-256 byte digest.
 *
 * Exact SHA-256 remains the primary check. A perceptual digest is a soft
 * binding for re-encoded or resized copies. It is not bit-identity.
 *
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */

import { decodePng } from "./engines/spectrallock/overlay.js";
import { sha256Hex } from "./session-core.js";

export const PERCEPTUAL_SPEC = "AZRT-PERCEPTUAL-FP-1.0";
export const PERCEPTUAL_BACKLOG = "RIB-080";
export const PERCEPTUAL_LIVE = false;
export const AHASH_ALG = "ahash-8x8";
export const AHASH_BITS = 64;
export const DEFAULT_SOFT_BIND_THRESHOLD = 0.75;

const HEX = /^[a-f0-9]+$/i;

export function normalizeFingerprint(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const algorithm = String(raw.algorithm || "").trim();
  const digest = String(raw.digest || "").trim().toLowerCase();
  const bit_length = Number(raw.bit_length);
  if (!algorithm || algorithm.length > 40) return null;
  if (!Number.isInteger(bit_length) || bit_length < 8 || bit_length > 256 || bit_length % 8 !== 0) return null;
  if (!HEX.test(digest) || digest.length !== bit_length / 4) return null;
  return { algorithm, digest, bit_length };
}

export function hammingDistance(aHex, bHex) {
  const a = String(aHex || "").toLowerCase();
  const b = String(bHex || "").toLowerCase();
  if (!HEX.test(a) || !HEX.test(b) || a.length !== b.length) return null;
  let dist = 0;
  for (let i = 0; i < a.length; i += 2) {
    let x = Number.parseInt(a.slice(i, i + 2), 16) ^ Number.parseInt(b.slice(i, i + 2), 16);
    while (x) {
      dist += x & 1;
      x >>= 1;
    }
  }
  return dist;
}

export function matchConfidence(a, b) {
  const left = normalizeFingerprint(a);
  const right = normalizeFingerprint(b);
  if (!left || !right) return 0;
  if (left.algorithm !== right.algorithm || left.bit_length !== right.bit_length) return 0;
  const dist = hammingDistance(left.digest, right.digest);
  if (dist == null) return 0;
  return Math.max(0, Math.min(1, 1 - dist / left.bit_length));
}

function grayAt(buf, w, h, x, y) {
  const sx = Math.min(w - 1, Math.max(0, x));
  const sy = Math.min(h - 1, Math.max(0, y));
  const p = (sy * w + sx) * 3;
  return 0.299 * buf[p] + 0.587 * buf[p + 1] + 0.114 * buf[p + 2];
}

function resizeGray8(buf, w, h) {
  const out = new Float64Array(64);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const x0 = (x * w) / 8;
      const x1 = ((x + 1) * w) / 8;
      const y0 = (y * h) / 8;
      const y1 = ((y + 1) * h) / 8;
      let sum = 0;
      let n = 0;
      const ix0 = Math.floor(x0);
      const ix1 = Math.max(ix0 + 1, Math.ceil(x1));
      const iy0 = Math.floor(y0);
      const iy1 = Math.max(iy0 + 1, Math.ceil(y1));
      for (let yy = iy0; yy < iy1; yy++) {
        for (let xx = ix0; xx < ix1; xx++) {
          sum += grayAt(buf, w, h, xx, yy);
          n += 1;
        }
      }
      out[y * 8 + x] = n ? sum / n : 0;
    }
  }
  return out;
}

export function ahashFromGray8(pixels) {
  let mean = 0;
  for (let i = 0; i < 64; i++) mean += pixels[i];
  mean /= 64;
  const bytes = new Uint8Array(8);
  for (let i = 0; i < 64; i++) {
    if (pixels[i] >= mean) bytes[i >> 3] |= 1 << (7 - (i & 7));
  }
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function fingerprintFromBytes(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  const sha256 = await sha256Hex(u8);
  let perceptual = null;
  try {
    const decoded = await decodePng(u8);
    const gray = resizeGray8(decoded.buf, decoded.w, decoded.h);
    perceptual = { algorithm: AHASH_ALG, digest: ahashFromGray8(gray), bit_length: AHASH_BITS };
  } catch {
    perceptual = null;
  }
  return { sha256, perceptual_fingerprint: perceptual, bytes: u8.length };
}

export async function fingerprintFromB64(b64) {
  const raw = String(b64 || "").replace(/\s+/g, "");
  if (!raw) return { sha256: null, perceptual_fingerprint: null, bytes: 0 };
  const bin = atob(raw);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return fingerprintFromBytes(u8);
}
