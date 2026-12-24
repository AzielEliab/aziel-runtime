/**
 * 4DM-RECEIPT-V1 — additive JCS SHA-256 receipt rail.
 * h = hex(SHA256(UTF8("4DM-RECEIPT-V1") || 0x00 || JCS(core)))
 * Legacy 4DM-CARD hashes stay on sorted UTF-8 JSON with h excluded.
 * Author: Aziel Eliab.
 */
import { domainSeparatedHash, isHex64, payloadHash, JcsError } from "./jcs.js";

export const RECEIPT_SPEC = "4DM-RECEIPT-V1";
export const RECEIPT_SCHEMA = "4dm.receipt.v1";
export const RECEIPT_DOMAIN = "4DM-RECEIPT-V1";
export const GENESIS_PREV = "0".repeat(64);
export const RAILS = Object.freeze(["evidence", "derivation", "control", "legacy"]);

export const GOLDEN_PAYLOAD = Object.freeze({ event: "SYNTHETIC", unit: "count", value: "42" });
export const GOLDEN_PAYLOAD_HASH = "c31b7f289ccd67c4831f9dd01fe7389a6e52fe755512cdd36fb8832858346d6f";
export const GOLDEN_CORE = Object.freeze({
  actor_ref: "fixture",
  id: "fixture-1",
  kind: "fixture",
  parents: Object.freeze([]),
  payload_hash: GOLDEN_PAYLOAD_HASH,
  policy_version: "1",
  prev: GENESIS_PREV,
  rail: "evidence",
  recorded_at: "2026-12-23T00:00:00Z",
  schema: RECEIPT_SCHEMA,
  seq: "1",
});
export const GOLDEN_RECEIPT_H = "8046c30595941e10c93f398273e6b82876a5106629e30215caaa3c3117d7befb";

const CORE_KEYS = Object.freeze([
  "actor_ref",
  "id",
  "kind",
  "parents",
  "payload_hash",
  "policy_version",
  "prev",
  "rail",
  "recorded_at",
  "schema",
  "seq",
]);

function refuse(code, message) {
  const err = new JcsError(code, message);
  return err;
}

export function normalizeParents(parents) {
  const list = Array.isArray(parents) ? parents.map((h) => String(h || "").toLowerCase()) : [];
  for (const h of list) {
    if (!isHex64(h)) throw refuse("4DM-RECEIPT-PARENT", "parents must be 64-hex hashes");
  }
  return [...new Set(list)].sort();
}

export function receiptCore(input = {}) {
  const core = {
    actor_ref: String(input.actor_ref || ""),
    id: String(input.id || ""),
    kind: String(input.kind || ""),
    parents: normalizeParents(input.parents),
    payload_hash: String(input.payload_hash || "").toLowerCase(),
    policy_version: String(input.policy_version || ""),
    prev: String(input.prev || GENESIS_PREV).toLowerCase(),
    rail: String(input.rail || ""),
    recorded_at: String(input.recorded_at || ""),
    schema: String(input.schema || RECEIPT_SCHEMA),
    seq: String(input.seq || ""),
  };
  if (core.schema !== RECEIPT_SCHEMA) throw refuse("4DM-RECEIPT-SCHEMA", "schema must be 4dm.receipt.v1");
  if (!RAILS.includes(core.rail)) throw refuse("4DM-RECEIPT-RAIL", "rail must be evidence, derivation, control, or legacy");
  if (!core.id || !core.kind || !core.actor_ref || !core.policy_version) throw refuse("4DM-RECEIPT-CORE", "receipt core is incomplete");
  if (!isHex64(core.prev) || !isHex64(core.payload_hash)) throw refuse("4DM-RECEIPT-HASH", "prev and payload_hash must be 64-hex");
  if (!/^[0-9]+$/.test(core.seq)) throw refuse("4DM-RECEIPT-SEQ", "seq must be a string integer");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(core.recorded_at)) {
    throw refuse("4DM-RECEIPT-TIME", "recorded_at must be RFC3339 UTC with Z");
  }
  return core;
}

export async function hashReceipt(coreInput) {
  const core = receiptCore(coreInput);
  const h = await domainSeparatedHash(RECEIPT_DOMAIN, core);
  return { core, h, spec: RECEIPT_SPEC };
}

export async function mintReceipt({ payload, ...rest }) {
  const payload_hash = rest.payload_hash || (await payloadHash(payload == null ? {} : payload));
  return hashReceipt({ ...rest, payload_hash });
}

const RECEIPT_KEYS = new Set([...CORE_KEYS, "h", "payload", "core", "spec"]);

export async function verifyReceipt(receipt) {
  const src = receipt && typeof receipt === "object" && !Array.isArray(receipt) ? receipt : null;
  if (!src) return { ok: false, match: false, code: "4DM-RECEIPT-VERIFY", message: "receipt must be an object", spec: RECEIPT_SPEC };
  const extra = Object.keys(src).filter((key) => !RECEIPT_KEYS.has(key));
  if (extra.length) {
    return { ok: false, match: false, code: "4DM-RECEIPT-EXTRA", message: `unexpected receipt keys: ${extra.join(",")}`, spec: RECEIPT_SPEC };
  }
  const body = src.core && typeof src.core === "object" ? { ...src.core, h: src.h, payload: src.payload } : src;
  if (src.payload == null) {
    return { ok: false, match: false, code: "4DM-RECEIPT-PAYLOAD", message: "receipt payload missing", spec: RECEIPT_SPEC };
  }
  let recomputedPayload;
  try {
    recomputedPayload = await payloadHash(src.payload);
  } catch (err) {
    return { ok: false, match: false, code: err.code || "4DM-RECEIPT-PAYLOAD", message: err.message || String(err), spec: RECEIPT_SPEC };
  }
  const wantPayload = String(body.payload_hash || src.payload_hash || "").toLowerCase();
  if (recomputedPayload !== wantPayload) {
    return { ok: false, match: false, code: "4DM-RECEIPT-PAYLOAD", message: "payload hash mismatch", payload_hash: wantPayload, recomputed_payload_hash: recomputedPayload, spec: RECEIPT_SPEC };
  }
  const want = String(src.h || "").toLowerCase();
  if (!isHex64(want)) {
    return { ok: false, match: false, code: "4DM-RECEIPT-HASH", message: "receipt hash missing", spec: RECEIPT_SPEC };
  }
  try {
    const hashed = await hashReceipt(body);
    const match = want === hashed.h;
    return { ok: match, match, h: hashed.h, recomputed: hashed.h, core: hashed.core, payload_hash: recomputedPayload, spec: RECEIPT_SPEC };
  } catch (err) {
    return { ok: false, match: false, code: err.code || "4DM-RECEIPT-VERIFY", message: err.message || String(err), spec: RECEIPT_SPEC };
  }
}

export async function goldenReceipt() {
  const payload_hash = await payloadHash(GOLDEN_PAYLOAD);
  const minted = await hashReceipt({ ...GOLDEN_CORE, payload_hash });
  return {
    payload: { ...GOLDEN_PAYLOAD },
    payload_hash,
    core: minted.core,
    h: minted.h,
    payload_match: payload_hash === GOLDEN_PAYLOAD_HASH,
    receipt_match: minted.h === GOLDEN_RECEIPT_H,
  };
}

export { CORE_KEYS };
