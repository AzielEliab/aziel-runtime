/**
 * AZConsequence hash-chain lattice receipts (stateless, caller-held).
 *
 * Reuses the Runtime canonicalization and SHA-256 primitives from
 * src/session-core.js (canonicalize / sha256Hex). No competing hash
 * algorithm. Receipts are hash-linked, sealed, and tamper-evident.
 * They are not a signature and not a truth claim: a hash checks bytes.
 *
 * The engine keeps no state. A caller who wants a chain passes the prior
 * receipt (prev_receipt); the new receipt links to it by prev_hash.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { canonicalize, sha256Hex } from "../../session-core.js";

export const RECEIPT_SCHEMA = "azconsequence.receipt.v1";
export const RECEIPT_DOMAIN = "AZC:runtime:receipt:v1\u0000";
export const GENESIS_PREV = "0".repeat(64);
export const MAX_CHAIN = 256;
const HEX64 = /^[a-f0-9]{64}$/;

const BODY_KEYS = Object.freeze([
  "schema",
  "product",
  "engine_version",
  "seq",
  "op",
  "case_id",
  "status",
  "input_digest",
  "output_digest",
  "prev_hash",
  "hash_linked",
  "sealed",
  "tamper_evident",
  "author",
]);

export async function digestOf(value) {
  return sha256Hex(canonicalize(value === undefined ? null : value));
}

function receiptBody(fields) {
  const body = {};
  for (const key of BODY_KEYS) body[key] = fields[key];
  return body;
}

export async function receiptHash(body) {
  return sha256Hex(RECEIPT_DOMAIN + canonicalize(receiptBody(body)));
}

/**
 * Seal one receipt. prev is the prior receipt (or null for genesis).
 */
export async function sealReceipt({ op, case_id, status, input, output, engine_version, prev = null }) {
  let seq = 0;
  let prev_hash = GENESIS_PREV;
  if (prev != null) {
    if (typeof prev !== "object" || Array.isArray(prev) || !HEX64.test(String(prev.hash || ""))) {
      const err = new Error("prev_receipt must be a prior AZConsequence receipt");
      err.code = "AZC-PREV-RECEIPT-INVALID";
      throw err;
    }
    const check = await verifyReceipt(prev);
    if (!check.ok) {
      const err = new Error("prev_receipt does not recompute");
      err.code = "AZC-PREV-RECEIPT-TAMPERED";
      throw err;
    }
    seq = Number(prev.seq) + 1;
    prev_hash = prev.hash;
  }
  const body = {
    schema: RECEIPT_SCHEMA,
    product: "azconsequence",
    engine_version,
    seq,
    op,
    case_id: case_id == null ? null : String(case_id),
    status: status == null ? null : String(status),
    input_digest: await digestOf(input),
    output_digest: await digestOf(output),
    prev_hash,
    hash_linked: true,
    sealed: true,
    tamper_evident: true,
    author: "Aziel Eliab",
  };
  return { ...body, hash: await receiptHash(body) };
}

const RECEIPT_FIELD_SET = Object.freeze([...BODY_KEYS, "hash"].sort());

export async function verifyReceipt(receipt) {
  if (!receipt || typeof receipt !== "object" || Array.isArray(receipt)) return { ok: false, reason: "receipt_not_object" };
  const proto = Object.getPrototypeOf(receipt);
  if (proto !== Object.prototype && proto !== null) return { ok: false, reason: "non_plain_object" };
  if (Object.getOwnPropertySymbols(receipt).length) return { ok: false, reason: "symbol_key" };
  // Exact key set (own names, enumerable or not): an added live/signed flag or a missing field fails closed.
  if (Object.getOwnPropertyNames(receipt).sort().join(",") !== RECEIPT_FIELD_SET.join(",")) return { ok: false, reason: "receipt_key_set" };
  if (receipt.schema !== RECEIPT_SCHEMA) return { ok: false, reason: "schema" };
  if (!HEX64.test(String(receipt.hash || ""))) return { ok: false, reason: "hash_format" };
  if (!HEX64.test(String(receipt.prev_hash || ""))) return { ok: false, reason: "prev_hash_format" };
  for (const key of Object.keys(receipt)) {
    if (key !== "hash" && !BODY_KEYS.includes(key)) return { ok: false, reason: "unknown_field:" + key };
  }
  const expected = await receiptHash(receipt);
  return expected === receipt.hash ? { ok: true, reason: null } : { ok: false, reason: "hash_mismatch" };
}

/** Verify an ordered receipt chain: each link recomputes and links to the prior hash. */
export async function verifyChain(receipts) {
  if (!Array.isArray(receipts) || receipts.length === 0) return { ok: false, length: 0, errors: [{ index: 0, reason: "empty_chain" }] };
  if (receipts.length > MAX_CHAIN) return { ok: false, length: receipts.length, errors: [{ index: 0, reason: "chain_too_long" }] };
  const errors = [];
  for (let i = 0; i < receipts.length; i += 1) {
    const rec = receipts[i];
    const v = await verifyReceipt(rec);
    if (!v.ok) errors.push({ index: i, reason: v.reason });
    const wantPrev = i === 0 ? rec && rec.prev_hash : receipts[i - 1] && receipts[i - 1].hash;
    if (i > 0 && rec && rec.prev_hash !== wantPrev) errors.push({ index: i, reason: "prev_hash_link" });
    if (rec && Number(rec.seq) !== (i === 0 ? Number(receipts[0].seq) : Number(receipts[i - 1].seq) + 1)) {
      errors.push({ index: i, reason: "seq_gap" });
    }
  }
  return {
    ok: errors.length === 0,
    length: receipts.length,
    head: receipts[receipts.length - 1] && receipts[receipts.length - 1].hash,
    errors,
  };
}
