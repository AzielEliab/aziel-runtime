/**
 * RIB-083 — RFC 3161 TimeStampToken helpers for Merkle checkpoint roots.
 *
 * Free public TSA only. Tests inject a mock responder so npm test makes no
 * network call. TSA failure never blocks a write.
 *
 * Tokens are stored beside checkpoint rows. They are not a runtime signature
 * of our own receipts. Receipts stay hash-linked, sealed, and tamper-evident.
 * Not LIVE. Author: Aziel Eliab. Identity is Aziel Eliab only.
 */

import { sha256Hex } from "./session-core.js";

export const RFC3161_SPEC = "AZRT-RFC3161-CHECKPOINT-1.0";
export const RFC3161_BACKLOG = "RIB-083";
export const RFC3161_LIVE = false;
export const DEFAULT_TSA_URL = "https://freetsa.org/tsr";
export const TSA_TIMEOUT_MS = 1500;
export const TSA_PENDING = "pending";
export const TSA_STAMPED = "stamped";
export const TSA_SKIPPED = "skipped";

const SHA256_OID = Uint8Array.of(0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01);
const TST_OID = Uint8Array.of(0x06, 0x0b, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x09, 0x10, 0x01, 0x04);
const SIGNED_DATA_OID = Uint8Array.of(0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x07, 0x02);

let injectedFetcher = null;
let tsaEnabled = false;

export function setTsaFetcher(fn) {
  injectedFetcher = typeof fn === "function" ? fn : null;
}

export function setTsaEnabled(on) {
  tsaEnabled = on === true;
}

export function resetTsaState() {
  injectedFetcher = null;
  tsaEnabled = false;
}

export function tsaOptedIn(sessionOrFlag) {
  if (sessionOrFlag === true) return true;
  if (sessionOrFlag && sessionOrFlag.policy && sessionOrFlag.policy.rfc3161 === true) return true;
  return tsaEnabled === true;
}

function derLen(n) {
  if (n < 128) return Uint8Array.of(n);
  if (n < 256) return Uint8Array.of(0x81, n);
  return Uint8Array.of(0x82, (n >> 8) & 255, n & 255);
}

function derConcat(parts) {
  let n = 0;
  for (const p of parts) n += p.length;
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function derTlv(tag, body) {
  const b = body instanceof Uint8Array ? body : new Uint8Array(body || []);
  return derConcat([Uint8Array.of(tag), derLen(b.length), b]);
}

function derSeq(parts) {
  return derTlv(0x30, derConcat(parts));
}

function derInt(n) {
  if (n === 0) return derTlv(0x02, Uint8Array.of(0));
  const bytes = [];
  let v = n;
  while (v > 0) {
    bytes.unshift(v & 255);
    v >>= 8;
  }
  if (bytes[0] & 0x80) bytes.unshift(0);
  return derTlv(0x02, Uint8Array.from(bytes));
}

function derOctet(bytes) {
  return derTlv(0x04, bytes);
}

function derOidRaw(raw) {
  return raw;
}

function hexToBytes(hex) {
  const raw = String(hex || "").toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(raw)) return null;
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) out[i] = Number.parseInt(raw.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function bytesToHex(u8) {
  return [...u8].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function bytesToB64(u8) {
  let s = "";
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return btoa(s);
}

function b64ToBytes(b64) {
  const bin = atob(String(b64 || "").replace(/\s+/g, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function encodeTimeStampReq(rootHex) {
  const hash = hexToBytes(rootHex);
  if (!hash) return null;
  const alg = derSeq([derOidRaw(SHA256_OID), derTlv(0x05, new Uint8Array(0))]);
  const imprint = derSeq([alg, derOctet(hash)]);
  return derSeq([derInt(1), imprint, derTlv(0x01, Uint8Array.of(0xff))]);
}

function generalizedTime(iso) {
  const d = iso ? new Date(iso) : new Date("2026-12-22T00:00:00Z");
  const pad = (n) => String(n).padStart(2, "0");
  const text = `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
  return derTlv(0x18, new TextEncoder().encode(text));
}

/** Deterministic mock token for hermetic tests. Structure is RFC 3161-shaped. */
export function encodeMockTimeStampToken(rootHex, { genTime = "2026-12-22T00:00:00Z" } = {}) {
  const hash = hexToBytes(rootHex);
  if (!hash) return null;
  const alg = derSeq([derOidRaw(SHA256_OID), derTlv(0x05, new Uint8Array(0))]);
  const imprint = derSeq([alg, derOctet(hash)]);
  const tstInfo = derSeq([
    derInt(1),
    derTlv(0x06, Uint8Array.of(0x2a, 0x03, 0x04, 0x05)),
    imprint,
    derInt(1),
    generalizedTime(genTime),
  ]);
  const encap = derSeq([derOidRaw(TST_OID), derTlv(0xa0, derOctet(tstInfo))]);
  const signed = derSeq([derInt(3), derTlv(0x31, new Uint8Array(0)), encap, derTlv(0x31, new Uint8Array(0))]);
  const token = derSeq([derOidRaw(SIGNED_DATA_OID), derTlv(0xa0, signed)]);
  const status = derSeq([derInt(0)]);
  return derSeq([status, token]);
}

function readLen(buf, off) {
  if (off >= buf.length) return null;
  const first = buf[off];
  if (first < 128) return { len: first, next: off + 1 };
  const n = first & 0x7f;
  if (n === 0 || n > 3 || off + 1 + n > buf.length) return null;
  let len = 0;
  for (let i = 0; i < n; i++) len = (len << 8) | buf[off + 1 + i];
  return { len, next: off + 1 + n };
}

function readTlv(buf, off) {
  if (off >= buf.length) return null;
  const tag = buf[off];
  const lr = readLen(buf, off + 1);
  if (!lr) return null;
  const start = lr.next;
  const end = start + lr.len;
  if (end > buf.length) return null;
  return { tag, start, end, body: buf.subarray(start, end), next: end };
}

function findSha256Imprint(buf) {
  const oid = SHA256_OID;
  for (let i = 0; i + oid.length + 2 < buf.length; i++) {
    let match = true;
    for (let j = 0; j < oid.length; j++) {
      if (buf[i + j] !== oid[j]) {
        match = false;
        break;
      }
    }
    if (!match) continue;
    for (let k = i + oid.length; k + 34 <= buf.length && k < i + oid.length + 16; k++) {
      if (buf[k] === 0x04 && buf[k + 1] === 0x20) {
        return bytesToHex(buf.subarray(k + 2, k + 34));
      }
    }
  }
  return null;
}

function findGenTime(buf) {
  for (let i = 0; i + 16 < buf.length; i++) {
    if (buf[i] !== 0x18) continue;
    const lr = readLen(buf, i + 1);
    if (!lr || lr.len < 13 || lr.len > 20) continue;
    const text = new TextDecoder().decode(buf.subarray(lr.next, lr.next + lr.len));
    if (/^\d{14}Z$/.test(text)) {
      return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)}T${text.slice(8, 10)}:${text.slice(10, 12)}:${text.slice(12, 14)}Z`;
    }
  }
  return null;
}

export function parseTimeStampToken(der) {
  const buf = der instanceof Uint8Array ? der : new Uint8Array(der || []);
  if (buf.length < 16) return { ok: false, code: "TSA-TOKEN-SHORT" };
  const top = readTlv(buf, 0);
  if (!top || top.tag !== 0x30) return { ok: false, code: "TSA-TOKEN-MALFORMED" };
  const imprint = findSha256Imprint(buf);
  if (!imprint) return { ok: false, code: "TSA-IMPRINT-MISSING" };
  return {
    ok: true,
    imprint_alg: "sha256",
    imprint_hex: imprint,
    gen_time: findGenTime(buf),
    bytes: buf.length,
  };
}

export function tokenBytesOf(stored) {
  if (!stored) return null;
  if (stored instanceof Uint8Array) return stored;
  if (typeof stored === "string") {
    if (/^[a-f0-9]+$/i.test(stored) && stored.length % 2 === 0) {
      const out = new Uint8Array(stored.length / 2);
      for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(stored.slice(i * 2, i * 2 + 2), 16);
      return out;
    }
    try {
      return b64ToBytes(stored);
    } catch {
      return null;
    }
  }
  if (stored.der_b64 || stored.token_b64) {
    try {
      return b64ToBytes(stored.der_b64 || stored.token_b64);
    } catch {
      return null;
    }
  }
  if (stored.der_hex || stored.token_hex) return tokenBytesOf(stored.der_hex || stored.token_hex);
  return null;
}

export async function verifyRfc3161Imprint(rootHex, stored) {
  const bytes = tokenBytesOf(stored);
  if (!bytes) return { ok: false, code: "TSA-TOKEN-ABSENT" };
  const parsed = parseTimeStampToken(bytes);
  if (!parsed.ok) return parsed;
  if (parsed.imprint_hex !== String(rootHex || "").toLowerCase()) {
    return { ok: false, code: "TSA-IMPRINT-MISMATCH", expected: rootHex, got: parsed.imprint_hex };
  }
  return { ok: true, ...parsed };
}

async function defaultFetcher(url, reqBytes) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/timestamp-query" },
    body: reqBytes,
  });
  if (!res.ok) throw new Error("tsa_http_" + res.status);
  return new Uint8Array(await res.arrayBuffer());
}

export async function requestTimestamp(rootHex, { fetcher = null, url = DEFAULT_TSA_URL, timeoutMs = TSA_TIMEOUT_MS } = {}) {
  const req = encodeTimeStampReq(rootHex);
  if (!req) return { ok: false, status: TSA_PENDING, reason: "bad_root" };
  const fn = fetcher || injectedFetcher;
  if (!fn && !tsaEnabled) return { ok: false, status: TSA_SKIPPED, reason: "tsa_opt_out" };
  const run = fn || ((u, body) => defaultFetcher(u, body));
  try {
    const out = await Promise.race([
      Promise.resolve().then(() => run(url, req, rootHex)),
      new Promise((resolve) => setTimeout(() => resolve({ timeout: true }), timeoutMs)),
    ]);
    if (out && out.timeout) return { ok: false, status: TSA_PENDING, reason: "timeout" };
    let der = null;
    if (out instanceof Uint8Array) der = out;
    else if (out && out.der) der = out.der instanceof Uint8Array ? out.der : tokenBytesOf(out.der);
    else if (out && (out.der_b64 || out.token_b64)) der = tokenBytesOf(out.der_b64 || out.token_b64);
    else if (typeof out === "string") der = tokenBytesOf(out);
    if (!der) return { ok: false, status: TSA_PENDING, reason: "empty_token" };
    const parsed = parseTimeStampToken(der);
    if (!parsed.ok || parsed.imprint_hex !== rootHex) {
      return { ok: false, status: TSA_PENDING, reason: parsed.code || "imprint_mismatch" };
    }
    return {
      ok: true,
      status: TSA_STAMPED,
      der_b64: bytesToB64(der),
      der_hex: bytesToHex(der),
      imprint_hex: parsed.imprint_hex,
      gen_time: parsed.gen_time,
      tsa_url: url,
      rfc: 3161,
    };
  } catch {
    return { ok: false, status: TSA_PENDING, reason: "tsa_unavailable" };
  }
}

export async function stampCheckpointRoot(checkpoint, opts = {}) {
  if (!checkpoint || typeof checkpoint !== "object") return checkpoint;
  const root = checkpoint.merkle_root;
  if (!tsaOptedIn(opts.session) && opts.force !== true && !opts.fetcher && !injectedFetcher) {
    return checkpoint;
  }
  const stamped = await requestTimestamp(root, opts);
  const next = { ...checkpoint };
  if (stamped.ok) {
    next.tsa_status = TSA_STAMPED;
    next.rfc3161 = {
      spec: RFC3161_SPEC,
      rfc: 3161,
      tsa_status: TSA_STAMPED,
      der_b64: stamped.der_b64,
      der_hex: stamped.der_hex,
      imprint_hex: stamped.imprint_hex,
      gen_time: stamped.gen_time,
      tsa_url: stamped.tsa_url,
      live: false,
    };
  } else if (stamped.status === TSA_SKIPPED) {
    return checkpoint;
  } else {
    next.tsa_status = TSA_PENDING;
    next.rfc3161 = {
      spec: RFC3161_SPEC,
      rfc: 3161,
      tsa_status: TSA_PENDING,
      der_b64: null,
      imprint_hex: root,
      reason: stamped.reason || "tsa_unavailable",
      live: false,
    };
  }
  return next;
}

export { sha256Hex };
