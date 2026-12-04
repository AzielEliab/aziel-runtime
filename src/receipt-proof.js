/**
 * AZRT-RECEIPT-PROOF-1.0 — one receipt, one offline proof bundle.
 *
 * RIB-068 from @interchained (2026-12-02). This is not AZRT-MODEL-PROVENANCE-1.0,
 * which uses the same RIB label for a different gate (@datachad).
 *
 * The bundle holds the exported record, the prev and next link hashes, a Merkle
 * path to a sealed head, and the place and time that head was anchored.
 * Offline usernames and secret fields are left out before the record is hashed.
 * The verifier recomputes each step on the laptop. It does not open a network
 * connection. A pass shows inclusion in that sealed head and no later edit of
 * the exported record. It does not show that the original entry was honest.
 *
 * Not LIVE. No key is created here. Cap-7 is not ICANN. Paid satellite stays HELD.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */

import { canonicalize, sha256Hex } from "./session-core.js";
import { merkleProof, verifyMerkleInclusion } from "./checkpoints/merkle.js";
import {
  extractRuntimeToken,
  requireTokenFlag,
  timingSafeEqualString,
  tokenConfigured,
  tokenPresentedInQuery,
  tokenSecret,
} from "./production.js";

export const PROOF_SPEC = "AZRT-RECEIPT-PROOF-1.0";
export const PROOF_LIVE = false;
export const PROOF_RIB = "RIB-068";
export const PROOF_PROVES = "inclusion of this exported record in the sealed head, and no later edit of that exported record";
export const PROOF_DOES_NOT_PROVE = "that the original entry was honest";

const HEX64 = /^[a-f0-9]{64}$/;
const PREV_LINK = /^(?:GENESIS|[a-f0-9]{64})$/;
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

const USERNAME_KEYS = new Set(["username", "submitting_user", "offline_username"]);
const SECRET_KEYS = new Set([
  "issuer_key",
  "runtime_token",
  "operator_token",
  "aziel_runtime_token",
  "password",
  "secret",
  "seed",
  "private_key",
  "authorization",
  "signature",
  "sig",
  "signing_key",
  "pkcs8",
]);

function fail(status, code, error) {
  return { ok: false, status, code, error, live: false };
}

function dropKey(key) {
  const name = String(key);
  if (USERNAME_KEYS.has(name) || SECRET_KEYS.has(name)) return true;
  if (/(?:^|_)(?:token|secret|seed|password)$/.test(name)) return true;
  if (name === "private_key" || name.endsWith("_private_key")) return true;
  return false;
}

export function redactRecord(value) {
  if (Array.isArray(value)) return value.map((item) => redactRecord(item));
  if (!value || typeof value !== "object") return value;
  const out = {};
  for (const key of Object.keys(value)) {
    if (dropKey(key)) continue;
    out[key] = redactRecord(value[key]);
  }
  return out;
}

function forbiddenKey(value, bag) {
  if (Array.isArray(value)) {
    for (const item of value) forbiddenKey(item, bag);
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const key of Object.keys(value)) {
    if (USERNAME_KEYS.has(key)) bag.username = key;
    else if (dropKey(key)) bag.secret = key;
    forbiddenKey(value[key], bag);
  }
}

function chainPrev(record) {
  if (!record || typeof record !== "object") return null;
  if (typeof record.prev_hash === "string") return record.prev_hash;
  if (typeof record.prev === "string") return record.prev;
  return null;
}

function chainHash(record) {
  if (!record || typeof record !== "object") return null;
  if (typeof record.hash === "string" && HEX64.test(record.hash)) return record.hash;
  if (typeof record.stamp_sha256 === "string" && HEX64.test(record.stamp_sha256)) return record.stamp_sha256;
  return null;
}

export function validAnchorLocation(location) {
  const text = typeof location === "string" ? location.trim() : "";
  if (!text || text.length > 400) return false;
  if (/[\r\n]/.test(text)) return false;
  if (/bearer\s+/i.test(text) || /token=/i.test(text)) return false;
  return true;
}

export function validAnchorTime(time) {
  if (typeof time !== "string" || !ISO_TIME.test(time)) return false;
  return Number.isFinite(Date.parse(time));
}

async function linkCommitment(recordHash, links) {
  return sha256Hex(canonicalize({
    record_hash: recordHash,
    prev: links.prev,
    next: links.next,
  }));
}

function headBodyOf(head) {
  if (!head || typeof head !== "object") return null;
  return {
    spec: head.spec,
    chain_id: head.chain_id,
    record_count: head.record_count,
    end_hash: head.end_hash,
    merkle_root: head.merkle_root,
    link_commitment: head.link_commitment,
    index: head.index,
  };
}

function selectIndex(receipts, seq, hash) {
  const hasSeq = seq != null && String(seq) !== "";
  const hasHash = hash != null && String(hash) !== "";
  if (!hasSeq && !hasHash) return fail(400, "PROOF-BAD-QUERY", "seq or hash is required");
  let bySeq = -1;
  if (hasSeq) {
    const n = Number(seq);
    if (!Number.isInteger(n) || n < 1) return fail(400, "PROOF-BAD-QUERY", "seq must be an integer starting at 1");
    bySeq = receipts.findIndex((row) => row && Number(row.seq) === n);
    if (bySeq < 0 && n <= receipts.length) bySeq = n - 1;
    if (bySeq < 0 || bySeq >= receipts.length) return fail(404, "PROOF-NOT-FOUND", "no receipt at that seq");
  }
  let byHash = -1;
  if (hasHash) {
    const want = String(hash);
    byHash = receipts.findIndex((row) => row && (row.hash === want || row.stamp_sha256 === want));
    if (byHash < 0) return fail(404, "PROOF-NOT-FOUND", "no receipt with that hash");
  }
  if (hasSeq && hasHash && bySeq !== byHash) return fail(400, "PROOF-BAD-QUERY", "seq and hash name different receipts");
  return { ok: true, index: hasSeq ? bySeq : byHash };
}

/**
 * Build a proof bundle for one receipt in a sealed chain.
 * receipts stay on the caller side; the bundle keeps one redacted record.
 */
export async function buildReceiptProof({ receipts, seq = null, hash = null, chain_id = "session", sealed = false, anchor = null } = {}) {
  if (sealed !== true) return fail(409, "PROOF-HEAD-UNSEALED", "the head is not sealed");
  if (!anchor || !validAnchorLocation(anchor.location) || !validAnchorTime(anchor.time)) {
    return fail(400, "PROOF-ANCHOR-ABSENT", "anchor location and time are required");
  }
  const list = Array.isArray(receipts) ? receipts : [];
  if (!list.length) return fail(404, "PROOF-NOT-FOUND", "no receipt");
  const picked = selectIndex(list, seq, hash);
  if (!picked.ok) return picked;
  const index = picked.index;
  const exported = list.map((row) => redactRecord(row));
  const recordHashes = [];
  for (const row of exported) recordHashes.push(await sha256Hex(canonicalize(row)));
  const record = exported[index];
  const recordHash = recordHashes[index];
  const prev = chainPrev(record);
  if (!prev || !PREV_LINK.test(prev)) return fail(400, "PROOF-LINK-MISMATCH", "record has no prev link hash");
  const nextRecord = index + 1 < exported.length ? exported[index + 1] : null;
  const next = nextRecord ? (chainHash(nextRecord) || recordHashes[index + 1]) : null;
  if (next != null && !HEX64.test(next)) return fail(400, "PROOF-LINK-MISMATCH", "neighbouring next link is not a hash");
  const links = { prev, next };
  const tree = await merkleProof(recordHashes, index);
  if (!tree.ok) return fail(400, "PROOF-MERKLE-MISMATCH", "Merkle path could not be built");
  const commitment = await linkCommitment(recordHash, links);
  const headBody = {
    spec: PROOF_SPEC,
    chain_id: String(chain_id || "session"),
    record_count: exported.length,
    end_hash: recordHashes[recordHashes.length - 1],
    merkle_root: tree.root,
    link_commitment: commitment,
    index,
  };
  const headHash = await sha256Hex(canonicalize(headBody));
  const bundle = {
    spec: PROOF_SPEC,
    live: false,
    rib: PROOF_RIB,
    rib_note: "Receipt proof from @interchained (2026-12-02). Not the model-provenance use of RIB-068.",
    proves: PROOF_PROVES,
    does_not_prove: PROOF_DOES_NOT_PROVE,
    cap7_is_icann: false,
    paid_sat: "HELD",
    record,
    record_hash: recordHash,
    links,
    merkle: { index, leaf: recordHash, root: tree.root, path: tree.proof },
    head: { ...headBody, head_hash: headHash },
    anchor: {
      location: String(anchor.location).trim(),
      time: anchor.time,
      head_hash: headHash,
      ...(anchor.time_role ? { time_role: String(anchor.time_role).slice(0, 160) } : {}),
    },
  };
  const leaked = {};
  forbiddenKey(bundle, leaked);
  if (leaked.username || leaked.secret) return fail(400, "PROOF-REDACT", "export still held a username or a secret field");
  return { ok: true, live: false, bundle };
}

function step(name, ok, reason) {
  return { step: name, ok, reason };
}

/**
 * Check one bundle with no network. Each step is pass or fail on its own.
 * A pass is inclusion and no later edit. It is not a claim that the original entry was honest.
 */
export async function verifyReceiptProof(bundle) {
  const steps = [];
  const record = bundle && bundle.record;
  const claimed = bundle && bundle.record_hash;
  let recomputed = null;
  try {
    recomputed = record && typeof record === "object" ? await sha256Hex(canonicalize(record)) : null;
  } catch {
    recomputed = null;
  }
  const bag = {};
  forbiddenKey(bundle, bag);
  if (bag.username) steps.push(step("record", false, "bundle contains an offline username"));
  else if (bag.secret) steps.push(step("record", false, "bundle contains a secret field"));
  else if (!recomputed || recomputed !== claimed) steps.push(step("record", false, "record was edited; the hash does not recompute"));
  else if (!bundle || bundle.spec !== PROOF_SPEC) steps.push(step("record", false, "bundle spec does not match this verifier"));
  else if (bundle.live !== false) steps.push(step("record", false, "live is not claimed for this bundle"));
  else if (bundle.cap7_is_icann !== false) steps.push(step("record", false, "Cap-7 is not ICANN"));
  else if (bundle.paid_sat !== "HELD") steps.push(step("record", false, "paid satellite stays HELD"));
  else steps.push(step("record", true, "exported record hash recomputes"));

  const links = bundle && bundle.links;
  const head = bundle && bundle.head;
  const prev = chainPrev(record);
  let linkReason = null;
  if (!links || prev == null || links.prev !== prev || !PREV_LINK.test(String(links.prev || ""))) {
    linkReason = "neighbouring prev link does not match the record";
  } else if (!(links.next == null || HEX64.test(String(links.next)))) {
    linkReason = "neighbouring next link is not a hash";
  } else if (!head || typeof head.link_commitment !== "string" || !HEX64.test(head.end_hash || "")) {
    linkReason = "neighbouring link does not match the sealed head";
  } else {
    let commitment = null;
    try {
      commitment = await linkCommitment(claimed, { prev: links.prev, next: links.next });
    } catch {
      commitment = null;
    }
    const tip = links.next == null;
    if (commitment !== head.link_commitment) linkReason = "neighbouring link does not match the sealed head";
    else if (tip && claimed !== head.end_hash) linkReason = "neighbouring next link does not match the sealed head";
    else if (!tip && claimed === head.end_hash) linkReason = "neighbouring next link does not match the sealed head";
  }
  steps.push(linkReason ? step("links", false, linkReason) : step("links", true, "prev and next links match the sealed head"));

  const merkle = bundle && bundle.merkle;
  let merkleReason = null;
  if (!merkle || merkle.leaf !== claimed || !head || merkle.root !== head.merkle_root) {
    merkleReason = "Merkle path does not reach the sealed head";
  } else {
    const included = await verifyMerkleInclusion(head.merkle_root, claimed, merkle.index, merkle.path);
    if (!included.ok || included.root !== head.merkle_root) merkleReason = "Merkle path does not reach the sealed head";
  }
  steps.push(merkleReason ? step("merkle", false, merkleReason) : step("merkle", true, "Merkle path reaches the sealed head"));

  const anchor = bundle && bundle.anchor;
  let anchorReason = null;
  const body = headBodyOf(head);
  let again = null;
  try {
    again = body ? await sha256Hex(canonicalize(body)) : null;
  } catch {
    again = null;
  }
  if (!anchor || !validAnchorLocation(anchor.location) || !validAnchorTime(anchor.time)) {
    anchorReason = "sealed head does not match its anchor";
  } else if (!again || again !== anchor.head_hash || again !== (head && head.head_hash)) {
    anchorReason = "sealed head does not match its anchor";
  }
  steps.push(anchorReason ? step("anchor", false, anchorReason) : step("anchor", true, "sealed head matches its anchor"));

  const ok = steps.every((row) => row.ok === true);
  return {
    ok,
    live: false,
    network: false,
    spec: PROOF_SPEC,
    proves: PROOF_PROVES,
    does_not_prove: PROOF_DOES_NOT_PROVE,
    steps,
  };
}

/**
 * Same header rules as a lattice entry pull and a session receipt read.
 * No token: the export is allowed, and usernames stay omitted.
 * A token in the query is refused. A presented token must match.
 * Aggregate-style username listing is not this route.
 */
export function proofExportAuth(request, env) {
  if (tokenPresentedInQuery(request)) {
    return {
      ok: false,
      status: 400,
      body: {
        ok: false,
        live: false,
        code: "TOKEN-QUERY-REFUSED",
        error: "operator token is header-only",
        hint: "Authorization: Bearer … or X-Aziel-Runtime-Token",
      },
    };
  }
  const presented = extractRuntimeToken(request);
  if (!presented) return { ok: true, presented: false };
  if (requireTokenFlag(env) && !tokenConfigured(env)) {
    return {
      ok: false,
      status: 503,
      body: {
        ok: false,
        live: false,
        code: "token_not_configured",
        error: "REQUIRE_TOKEN=1 but RUNTIME_TOKEN secret is missing",
      },
    };
  }
  const secret = tokenSecret(env);
  if (!secret) {
    return {
      ok: false,
      status: 503,
      body: {
        ok: false,
        live: false,
        code: "token_not_configured",
        error: "RUNTIME_TOKEN secret is missing",
      },
    };
  }
  if (!timingSafeEqualString(presented, secret)) {
    return {
      ok: false,
      status: 401,
      body: {
        ok: false,
        live: false,
        code: "token_mismatch",
        error: "runtime token mismatch",
      },
    };
  }
  return { ok: true, presented: true };
}
