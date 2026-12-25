/**
 * Domain-separated SHA-256 and Ed25519 verify helpers for AZContinuum v0.1.
 * Uses Web Crypto so the Worker isolate and Node tests share one path.
 * Signature ID inputs are raw 32-byte ids, not hexadecimal ASCII.
 *
 * Author: Aziel Eliab only.
 */

import { CanonicalError, canonicalBytes, isHex128, isHex64, requireHex64 } from "./canon.js";

const encoder = new TextEncoder();

export function domainLabel(label) {
  const ascii = encoder.encode(label);
  const out = new Uint8Array(ascii.length + 1);
  out.set(ascii, 0);
  out[ascii.length] = 0;
  return out;
}

function concatBytes(parts) {
  let total = 0;
  for (const part of parts) total += part.byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
}

export function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function bytesToHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return bytesToHex(digest);
}

export async function nodeFromPublic(publicHex) {
  if (!isHex64(publicHex)) throw new CanonicalError("CANON_HEX", "public key must be 64 lowercase hex");
  return sha256Hex(hexToBytes(publicHex));
}

export async function commitmentHex(saltHex, payload) {
  if (!isHex64(saltHex)) throw new CanonicalError("CANON_HEX", "salt must be 64 lowercase hex");
  return sha256Hex(concatBytes([domainLabel("AZC-PAYLOAD-V1"), hexToBytes(saltHex), canonicalBytes(payload)]));
}

export async function eventIdHex(core) {
  return sha256Hex(concatBytes([domainLabel("AZC-EVENT-ID-V1"), canonicalBytes(core)]));
}

export async function setRoot(ids) {
  const sorted = [...ids].sort();
  for (const id of sorted) requireHex64(id, "event id");
  if (new Set(sorted).size !== sorted.length) {
    throw new CanonicalError("SET_REFUSE", "set_root ids must be unique");
  }
  return sha256Hex(concatBytes([domainLabel("AZC-EVENT-SET-V1"), canonicalBytes(sorted)]));
}

export async function checkpointId(core) {
  return sha256Hex(concatBytes([domainLabel("AZC-CHECKPOINT-ID-V1"), canonicalBytes(core)]));
}

export async function verifySig(publicHex, domain, idHex, sigHex) {
  if (!isHex64(publicHex)) throw new CanonicalError("KEY_REFUSE", "public key must be 64 lowercase hex");
  if (!isHex64(idHex)) throw new CanonicalError("CANON_HEX", "malformed 64-hex digest");
  if (!isHex128(sigHex)) throw new CanonicalError("SIG_REFUSE", "malformed signature hex");
  const message = concatBytes([domainLabel(domain), hexToBytes(idHex)]);
  const key = await crypto.subtle.importKey("raw", hexToBytes(publicHex), { name: "Ed25519" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("Ed25519", key, hexToBytes(sigHex), message);
  if (!ok) throw new CanonicalError("SIG_REFUSE", "invalid signature");
  return true;
}
