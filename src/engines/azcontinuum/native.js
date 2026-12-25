/**
 * Native Runtime and 4DM-CARD hash adapters (prototype).
 * Never rehash legacy 4DM-CARD or Runtime receipts into an AZC event_id.
 * Runtime session receipts stay hash-linked, not signed.
 *
 * Author: Aziel Eliab only.
 */

import { canonicalize, sha256Hex } from "../../session-core.js";
import { CanonicalError, isHex64, scanValue } from "./canon.js";

export const FOURDMAP_CARD_FIELDS = Object.freeze(["delta", "gamma", "id", "note", "pi", "prev", "src", "t"]);
export const GENESIS_PREV = "0".repeat(64);
export const RUNTIME_KIND = "aziel-runtime.receipt";

function pyJson(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new CanonicalError("ADAPTER_REFUSE", "4DM-CARD contains a non-finite number");
    return JSON.stringify(value);
  }
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(pyJson).join(",")}]`;
  if (typeof value === "object") {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${pyJson(value[k])}`).join(",")}}`;
  }
  throw new CanonicalError("ADAPTER_REFUSE", "4DM-CARD contains an unsupported type");
}

function fourdmapCanonicalBytes(card) {
  const payload = {
    delta: card.delta,
    gamma: card.gamma,
    id: String(card.id || ""),
    note: String(card.note || ""),
    pi: card.pi,
    prev: String(card.prev || GENESIS_PREV),
    src: String(card.src || ""),
    t: card.t,
  };
  return new TextEncoder().encode(pyJson(payload));
}

export async function fourdmapCardDigest(card) {
  return sha256Hex(fourdmapCanonicalBytes(card));
}

export async function verifyFourdmapCard(card) {
  if (card === null || typeof card !== "object" || Array.isArray(card)) {
    throw new CanonicalError("ADAPTER_REFUSE", "4DM-CARD must be an object");
  }
  scanValue(card, "$card");
  const expected = await fourdmapCardDigest(card);
  const got = String(card.h || "");
  if (!isHex64(got) || got !== expected) {
    throw new CanonicalError("ADAPTER_REFUSE", "4DM-CARD native hash mismatch");
  }
  return {
    ok: true,
    adapter: "4dmap",
    native_schema: "4DM-CARD",
    native_digest: expected,
    rehashed_as_azc: false,
    status: "PROTOTYPE",
  };
}

export async function runtimeReceiptDigest(receipt) {
  const unsigned = {};
  for (const key of Object.keys(receipt)) {
    if (key !== "hash") unsigned[key] = receipt[key];
  }
  return sha256Hex(canonicalize(unsigned));
}

export async function verifyRuntimeReceipt(receipt) {
  if (receipt === null || typeof receipt !== "object" || Array.isArray(receipt)) {
    throw new CanonicalError("ADAPTER_REFUSE", "Runtime receipt must be an object");
  }
  scanValue(receipt, "$receipt");
  if (receipt.kind !== RUNTIME_KIND) {
    throw new CanonicalError("ADAPTER_REFUSE", "unknown Runtime receipt kind");
  }
  const expected = await runtimeReceiptDigest(receipt);
  const got = String(receipt.hash || "");
  if (!isHex64(got) || got !== expected) {
    throw new CanonicalError("ADAPTER_REFUSE", "Runtime native hash mismatch");
  }
  return {
    ok: true,
    adapter: "aziel-runtime",
    native_schema: RUNTIME_KIND,
    native_digest: expected,
    rehashed_as_azc: false,
    signed: false,
    hash_linked: true,
    sealed: true,
    note: "Runtime session receipts are hash-linked, not signed.",
    status: "PROTOTYPE",
  };
}

export async function verifyNative(software, native) {
  if (software === "4dmap") return verifyFourdmapCard(native);
  if (software === "aziel-runtime") return verifyRuntimeReceipt(native);
  if (software === "azcontinuum") {
    throw new CanonicalError("ADAPTER_REFUSE", "azcontinuum native events use the AZC verifier");
  }
  throw new CanonicalError("ADAPTER_REFUSE", "unknown adapter refused");
}
