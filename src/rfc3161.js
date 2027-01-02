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
export function encodeMockTimeStampToken(rootHex, { genTime = "2026-12-22T00:00:00Z", status = 0 } = {}) {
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
  const statusInfo = derSeq([derInt(status)]);
  return derSeq([statusInfo, token]);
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

function childrenOf(tlv) {
  if (!tlv || !tlv.body) return null;
  const out = [];
  let off = 0;
  while (off < tlv.body.length) {
    const child = readTlv(tlv.body, off);
    if (!child) return null;
    out.push(child);
    off = child.next;
  }
  return out;
}

function oidEquals(tlv, oidTlv) {
  if (!tlv || tlv.tag !== 0x06 || !oidTlv || oidTlv[0] !== 0x06) return false;
  const oidBody = oidTlv.subarray(2);
  if (tlv.body.length !== oidBody.length) return false;
  for (let i = 0; i < oidBody.length; i++) if (tlv.body[i] !== oidBody[i]) return false;
  return true;
}

function intValue(tlv) {
  if (!tlv || tlv.tag !== 0x02 || tlv.body.length < 1 || tlv.body.length > 4) return null;
  let n = 0;
  for (let i = 0; i < tlv.body.length; i++) n = (n << 8) | tlv.body[i];
  return n;
}

function genTimeOf(tlv) {
  if (!tlv || tlv.tag !== 0x18) return null;
  const text = new TextDecoder().decode(tlv.body);
  if (!/^\d{14}Z$/.test(text)) return null;
  return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)}T${text.slice(8, 10)}:${text.slice(10, 12)}:${text.slice(12, 14)}Z`;
}

function parseTstInfo(bytes) {
  const top = readTlv(bytes, 0);
  if (!top || top.tag !== 0x30 || top.next !== bytes.length) return { ok: false, code: "TSA-TSTINFO-MALFORMED" };
  const kids = childrenOf(top);
  if (!kids || kids.length < 5) return { ok: false, code: "TSA-TSTINFO-MALFORMED" };
  const imprint = kids[2];
  if (!imprint || imprint.tag !== 0x30) return { ok: false, code: "TSA-IMPRINT-MISSING" };
  const parts = childrenOf(imprint);
  if (!parts || parts.length < 2) return { ok: false, code: "TSA-IMPRINT-MISSING" };
  const alg = childrenOf(parts[0]);
  if (!alg || !oidEquals(alg[0], SHA256_OID)) return { ok: false, code: "TSA-IMPRINT-ALG" };
  if (!parts[1] || parts[1].tag !== 0x04 || parts[1].body.length !== 32) return { ok: false, code: "TSA-IMPRINT-MISSING" };
  return {
    ok: true,
    imprint_alg: "sha256",
    imprint_hex: bytesToHex(parts[1].body),
    gen_time: genTimeOf(kids[4]),
  };
}

function parseSignedDataToken(tokenTlv) {
  if (!tokenTlv || tokenTlv.tag !== 0x30) return { ok: false, code: "TSA-TOKEN-MALFORMED" };
  const kids = childrenOf(tokenTlv);
  if (!kids || kids.length < 2 || !oidEquals(kids[0], SIGNED_DATA_OID)) return { ok: false, code: "TSA-TOKEN-MALFORMED" };
  if (kids[1].tag !== 0xa0) return { ok: false, code: "TSA-TOKEN-MALFORMED" };
  const signedWrap = readTlv(kids[1].body, 0);
  if (!signedWrap || signedWrap.tag !== 0x30 || signedWrap.next !== kids[1].body.length) return { ok: false, code: "TSA-TOKEN-MALFORMED" };
  const signed = childrenOf(signedWrap);
  if (!signed || signed.length < 3) return { ok: false, code: "TSA-TOKEN-MALFORMED" };
  const encap = signed[2];
  if (!encap || encap.tag !== 0x30) return { ok: false, code: "TSA-TOKEN-MALFORMED" };
  const encapKids = childrenOf(encap);
  if (!encapKids || encapKids.length < 2 || !oidEquals(encapKids[0], TST_OID)) return { ok: false, code: "TSA-TOKEN-MALFORMED" };
  if (encapKids[1].tag !== 0xa0) return { ok: false, code: "TSA-TOKEN-MALFORMED" };
  const octet = readTlv(encapKids[1].body, 0);
  if (!octet || octet.tag !== 0x04 || octet.next !== encapKids[1].body.length) return { ok: false, code: "TSA-TSTINFO-MALFORMED" };
  return parseTstInfo(octet.body);
}

export function parseTimeStampToken(der) {
  const buf = der instanceof Uint8Array ? der : new Uint8Array(der || []);
  if (buf.length < 16) return { ok: false, code: "TSA-TOKEN-SHORT", signature_verified: false };
  const top = readTlv(buf, 0);
  if (!top || top.tag !== 0x30 || top.next !== buf.length) {
    return { ok: false, code: "TSA-TOKEN-MALFORMED", signature_verified: false };
  }
  const kids = childrenOf(top);
  if (!kids || kids.length < 1) return { ok: false, code: "TSA-TOKEN-MALFORMED", signature_verified: false };

  let tokenTlv = null;
  let pki_status = null;
  if (kids[0].tag === 0x30) {
    const statusKids = childrenOf(kids[0]);
    pki_status = statusKids && statusKids[0] ? intValue(statusKids[0]) : null;
    if (pki_status !== 0 && pki_status !== 1) {
      return { ok: false, code: "TSA-PKI-STATUS", pki_status, signature_verified: false };
    }
    if (kids.length < 2) return { ok: false, code: "TSA-TOKEN-ABSENT", pki_status, signature_verified: false };
    tokenTlv = kids[1];
  } else if (kids[0].tag === 0x06) {
    tokenTlv = top;
  } else {
    return { ok: false, code: "TSA-TOKEN-MALFORMED", signature_verified: false };
  }

  const parsed = parseSignedDataToken(tokenTlv);
  if (!parsed.ok) return { ...parsed, pki_status, signature_verified: false };
  return {
    ok: true,
    pki_status,
    imprint_alg: parsed.imprint_alg,
    imprint_hex: parsed.imprint_hex,
    gen_time: parsed.gen_time,
    bytes: buf.length,
    signature_verified: false,
    scope: "structural ASN.1 imprint match; CMS signature and TSA certificate are not verified",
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
  if (stored && typeof stored === "object" && stored.imprint_hex && String(stored.imprint_hex).toLowerCase() !== parsed.imprint_hex) {
    return { ok: false, code: "TSA-IMPRINT-MISMATCH", expected: parsed.imprint_hex, got: stored.imprint_hex };
  }
  return {
    ok: true,
    ...parsed,
    signature_verified: false,
    scope: "structural ASN.1 imprint match; CMS signature and TSA certificate are not verified",
  };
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

function hermeticNoNetwork() {
  return process.env.AZIEL_HERMETIC === "1";
}

export async function requestTimestamp(rootHex, { fetcher = null, url = DEFAULT_TSA_URL, timeoutMs = TSA_TIMEOUT_MS, session = null, force = false } = {}) {
  const req = encodeTimeStampReq(rootHex);
  if (!req) return { ok: false, status: TSA_PENDING, reason: "bad_root" };
  const fn = fetcher || injectedFetcher;
  const opted = force === true || tsaOptedIn(session) || Boolean(fn);
  if (!opted) return { ok: false, status: TSA_SKIPPED, reason: "tsa_opt_out" };
  if (!fn && hermeticNoNetwork()) return { ok: false, status: TSA_PENDING, reason: "hermetic_no_fetcher" };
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
  const stamped = await requestTimestamp(root, { ...opts, session: opts.session, force: opts.force === true || tsaOptedIn(opts.session) });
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
      signature_verified: false,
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
      signature_verified: false,
      live: false,
    };
  }
  return next;
}

export { sha256Hex };
