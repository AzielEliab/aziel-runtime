/**
 * AZRT-RECEIPT-PROOF-1.0 — one receipt, one offline proof bundle.
 *
 * RIB-068 from @interchained (2026-12-02). This is not AZRT-MODEL-PROVENANCE-1.0,
 * which uses the same RIB label for a different gate (@datachad).
 *
 * The bundle holds the exported record, the prev and next link hashes, a Merkle
 * path, the sealed tip (freeze head), and the anchor location and time. Those
 * location and time bytes are inside the head hash. Offline usernames and secret
 * fields are left out. The proof route never returns them, including to an operator.
 *
 * verify proves internal consistency of the bundle. "No later edit" holds only
 * when head_hash matches an independently published or witnessed value the
 * verifier compares against (expectHead / --expect-head). It does not show that
 * the original entry was honest. The verifier does not open a network connection.
 *
 * Not LIVE. No key is created here. Cap-7 is not ICANN. Paid satellite stays HELD.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */

import { canonicalize, sha256Hex, ZERO_HASH } from "./session-core.js";
import { merkleProof, verifyMerkleInclusion } from "./checkpoints/merkle.js";
import { anchoredThrough, anchorsKnown, WITNESS_LOG_URL } from "./anchor.js";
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
export const PROOF_PROVES = "internal consistency of this bundle. No later edit holds only when head_hash matches an independently published or witnessed value the verifier compares against";
export const PROOF_DOES_NOT_PROVE = "that the original entry was honest";
export const PROOF_MAX_DEPTH = 24;
export const PROOF_MAX_NODES = 2000;

const HEX64 = /^[a-f0-9]{64}$/;
const PREV_LINK = /^(?:GENESIS|[a-f0-9]{64})$/;
const ISO_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?Z$/;
const FUTURE_SKEW_MS = 5000;

const TAINT = new Set([
  "username",
  "submittinguser",
  "offlineusername",
  "issuerkey",
  "runtimetoken",
  "operatortoken",
  "azielruntimetoken",
  "password",
  "secret",
  "seed",
  "privatekey",
  "authorization",
  "signature",
  "sig",
  "signingkey",
  "pkcs8",
  "apikey",
  "cookie",
  "setcookie",
  "jwt",
  "email",
  "accesstoken",
  "refreshtoken",
  "bearer",
  "credential",
  "credentials",
]);

function fail(status, code, error) {
  return { ok: false, status, code, error, live: false };
}

/** NFKC, drop combining marks and invisible characters, then lowercase with separators removed. */
export function normalizeTaintKey(key) {
  return String(key == null ? "" : key)
    .normalize("NFKC")
    .normalize("NFKD")
    .replace(/\p{Mn}/gu, "")
    .replace(/[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, "")
    .replace(/[\s_\-.]/g, "")
    .normalize("NFC")
    .toLowerCase();
}

export function isTaintedKey(key) {
  const name = normalizeTaintKey(key);
  if (!name) return false;
  if (TAINT.has(name)) return true;
  return /(token|secret|password|seed|apikey)$/.test(name);
}

function limited(value, fn) {
  const state = { nodes: 0, overflow: false };
  function rec(node, depth) {
    if (state.overflow) return undefined;
    state.nodes += 1;
    if (state.nodes > PROOF_MAX_NODES || depth > PROOF_MAX_DEPTH) {
      state.overflow = true;
      return undefined;
    }
    try {
      return fn(node, depth, rec);
    } catch {
      state.overflow = true;
      return undefined;
    }
  }
  const built = rec(value, 0);
  return { overflow: state.overflow, built };
}

export function redactRecord(value) {
  const result = limited(value, (node, depth, rec) => {
    if (Array.isArray(node)) return node.map((item) => rec(item, depth + 1));
    if (!node || typeof node !== "object") return node;
    const out = {};
    for (const key of Object.keys(node)) {
      if (isTaintedKey(key) && node[key] != null) continue;
      out[key] = rec(node[key], depth + 1);
    }
    return out;
  });
  if (result.overflow) {
    const err = new Error("PROOF-LIMIT");
    err.code = "PROOF-LIMIT";
    throw err;
  }
  return result.built;
}

function collectTaint(value) {
  const bag = { username: null, secret: null, overflow: false };
  const result = limited(value, (node, depth, rec) => {
    if (Array.isArray(node)) {
      for (const item of node) rec(item, depth + 1);
      return null;
    }
    if (!node || typeof node !== "object") return null;
    for (const key of Object.keys(node)) {
      if (node[key] != null) {
        const norm = normalizeTaintKey(key);
        if (norm === "username" || norm === "submittinguser" || norm === "offlineusername") bag.username = key;
        else if (isTaintedKey(key)) bag.secret = key;
      }
      rec(node[key], depth + 1);
    }
    return null;
  });
  if (result.overflow) bag.overflow = true;
  return bag;
}

function chainPrev(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  if (typeof record.prev_hash === "string") return record.prev_hash;
  if (typeof record.prev === "string") return record.prev;
  return null;
}

export function parseSeq(seq) {
  if (typeof seq === "number") {
    if (!Number.isInteger(seq) || seq < 1 || seq > Number.MAX_SAFE_INTEGER) return null;
    return seq;
  }
  if (typeof seq !== "string" || !/^[1-9][0-9]*$/.test(seq)) return null;
  const n = Number(seq);
  if (!Number.isInteger(n) || n < 1 || n > Number.MAX_SAFE_INTEGER || String(n) !== seq) return null;
  return n;
}

function ipv4Private(host) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const parts = m.slice(1).map((x) => Number(x));
  if (parts.some((n) => n > 255)) return false;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function ipv6Private(host) {
  const text = host.toLowerCase();
  if (text === "::" || text === "::1") return true;
  if (text.startsWith("fe80:") || text.startsWith("fc") || text.startsWith("fd")) return true;
  if (text.startsWith("::ffff:")) return ipv4Private(text.slice(7));
  return false;
}

export function validAnchorLocation(location) {
  if (typeof location !== "string" || !location || location.length > 400) return false;
  if (/[\s\u0000-\u001f]/.test(location) || location.startsWith("//")) return false;
  let url;
  try {
    url = new URL(location);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return false;
  if (ipv4Private(host) || ipv6Private(host)) return false;
  return true;
}

export function isWitnessLogLocation(location) {
  if (typeof location !== "string") return false;
  return location === WITNESS_LOG_URL || location.startsWith(WITNESS_LOG_URL + "#n=");
}

export function validAnchorTime(time, now = Date.now()) {
  if (typeof time !== "string") return false;
  const m = ISO_TIME.exec(time);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  const second = Number(m[6]);
  if (month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59 || second > 60) return false;
  const dim = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > dim) return false;
  const ms = Date.parse(time);
  if (!Number.isFinite(ms)) return false;
  const back = new Date(ms);
  if (back.getUTCFullYear() !== year || back.getUTCMonth() + 1 !== month || back.getUTCDate() !== day) return false;
  if (back.getUTCHours() !== hour || back.getUTCMinutes() !== minute || back.getUTCSeconds() !== second) return false;
  if (ms > now + FUTURE_SKEW_MS) return false;
  return true;
}

async function chainHashOf(record) {
  const { hash: _hash, signature: _signature, ...unsigned } = record;
  return sha256Hex(canonicalize(unsigned));
}

async function verifySourceChain(receipts) {
  if (!Array.isArray(receipts) || receipts.length === 0 || receipts.length > 64) {
    return fail(400, "PROOF-CHAIN-BROKEN", "receipt chain is missing or too long");
  }
  let prev = ZERO_HASH;
  for (let i = 0; i < receipts.length; i++) {
    const rec = receipts[i];
    if (!rec || typeof rec !== "object" || Array.isArray(rec)) return fail(400, "PROOF-CHAIN-BROKEN", "chain record is missing");
    const seq = parseSeq(rec.seq);
    if (seq !== i + 1) return fail(400, "PROOF-CHAIN-BROKEN", "chain seq is not a contiguous integer");
    const prevLink = chainPrev(rec);
    if (prevLink !== prev) return fail(400, "PROOF-CHAIN-BROKEN", "chain prev link does not match the previous hash");
    let again = null;
    try {
      again = await chainHashOf(rec);
    } catch {
      again = null;
    }
    if (!again || again !== rec.hash) return fail(400, "PROOF-CHAIN-BROKEN", "chain hash does not recompute");
    prev = rec.hash;
  }
  return { ok: true, tip_hash: prev };
}

function selectIndex(receipts, seq, hash) {
  const hasSeq = seq != null && seq !== "";
  const hasHash = hash != null && hash !== "";
  if (!hasSeq && !hasHash) return fail(400, "PROOF-BAD-QUERY", "seq or hash is required");
  let bySeq = -1;
  if (hasSeq) {
    const n = parseSeq(seq);
    if (n == null) return fail(400, "PROOF-BAD-QUERY", "seq must be a strict integer starting at 1");
    bySeq = receipts.findIndex((row) => row && parseSeq(row.seq) === n);
    if (bySeq < 0) return fail(404, "PROOF-NOT-FOUND", "no receipt at that seq");
  }
  let byHash = -1;
  if (hasHash) {
    const want = String(hash);
    if (!HEX64.test(want)) return fail(400, "PROOF-BAD-QUERY", "hash must be 64 hex characters");
    byHash = receipts.findIndex((row) => row && row.hash === want);
    if (byHash < 0) return fail(404, "PROOF-NOT-FOUND", "no receipt with that hash");
  }
  if (hasSeq && hasHash && bySeq !== byHash) return fail(400, "PROOF-BAD-QUERY", "seq and hash name different receipts");
  return { ok: true, index: hasSeq ? bySeq : byHash };
}

export function witnessCoversTip(witness, tip) {
  if (!witness || !tip || typeof witness !== "object" || typeof tip !== "object") return false;
  const seq = parseSeq(tip.seq);
  const freezeSeq = parseSeq(witness.freeze_cl_seq);
  const headSeq = parseSeq(witness.head_seq);
  const n = parseSeq(witness.n);
  if (witness.chain !== "session" || seq == null || freezeSeq == null || headSeq == null || n == null) return false;
  if (!HEX64.test(String(tip.hash || "")) || witness.receipt_hash !== tip.hash) return false;
  if (!HEX64.test(String(witness.stamp_sha256 || "")) || !HEX64.test(String(witness.head_hash || ""))) return false;
  if (headSeq < freezeSeq) return false;
  if (headSeq === freezeSeq && witness.head_hash !== witness.stamp_sha256) return false;
  if (headSeq > freezeSeq && witness.walked !== true) return false;
  if (typeof tip.chain !== "string" || !tip.chain.startsWith("session:")) return false;
  return true;
}

function witnessLocation(n) {
  return WITNESS_LOG_URL + "#n=" + n;
}

/**
 * HTTP export: the sealed tip is the session freeze head, and the witness log
 * is cited only when the already-verified witness view covers that tip.
 * No witness coverage means no witness URL.
 */
export function anchorForProofExport(body) {
  const session = body && body.session;
  if (!session || session.closed !== true) return fail(409, "PROOF-HEAD-UNSEALED", "the head is not sealed");
  const receipts = Array.isArray(body.receipts) ? body.receipts : [];
  const last = receipts[receipts.length - 1];
  const freeze = body.freeze && body.freeze.freeze_head;
  if (!last || !HEX64.test(String(last.hash || "")) || !freeze || freeze.hash !== last.hash) {
    return fail(409, "PROOF-TIP-ABSENT", "sealed tip does not match the freeze head");
  }
  if (session.head_hash && session.head_hash !== last.hash) {
    return fail(409, "PROOF-TIP-ABSENT", "session head does not match the freeze head");
  }
  const tipSeq = parseSeq(freeze.seq);
  if (tipSeq == null || tipSeq !== parseSeq(last.seq)) return fail(409, "PROOF-TIP-ABSENT", "freeze head seq does not match the sealed receipt");
  const chain = String(freeze.chain || "");
  if (!/^session:sess_[a-f0-9]{32}$/.test(chain) || !chain.endsWith(String(session.id || ""))) {
    return fail(409, "PROOF-TIP-ABSENT", "freeze head chain is not this session");
  }
  const tip = { chain, seq: tipSeq, hash: last.hash };
  const queue = body.freeze.queue;
  const known = anchorsKnown();
  const best = known && known.ok !== false ? anchoredThrough(known.entries, "session") : null;
  if (!queue || queue.queued !== true || !best || !HEX64.test(String(queue.stamp_sha256 || ""))) {
    return fail(409, "PROOF-WITNESS-UNCOVERED", "no verified witness entry covers this sealed tip");
  }
  const freezeCl = parseSeq(queue.cl_seq);
  if (freezeCl == null || best.seq < freezeCl || (best.seq === freezeCl && best.h !== queue.stamp_sha256)) {
    return fail(409, "PROOF-WITNESS-UNCOVERED", "no verified witness entry covers this sealed tip");
  }
  if (best.seq > freezeCl) return fail(409, "PROOF-WITNESS-UNCOVERED", "witness head is past the freeze stamp and this export did not walk that gap");
  let observed = null;
  for (const row of known.entries || []) {
    if (row && row.statement && Number(row.statement.n) === Number(best.n)) observed = row.statement.observed_at;
  }
  if (!validAnchorTime(observed)) return fail(409, "PROOF-WITNESS-UNCOVERED", "witness time is missing or not usable");
  const witness = {
    chain: "session",
    n: best.n,
    receipt_hash: tip.hash,
    freeze_cl_seq: freezeCl,
    stamp_sha256: queue.stamp_sha256,
    head_seq: best.seq,
    head_hash: best.h,
    walked: false,
    observed_at: observed,
  };
  if (!witnessCoversTip(witness, tip)) return fail(409, "PROOF-WITNESS-UNCOVERED", "no verified witness entry covers this sealed tip");
  return {
    ok: true,
    tip,
    witness,
    anchor: { location: witnessLocation(best.n), time: observed, time_role: "witness observed_at" },
  };
}

async function linkCommitment(recordHash, links, tipHash) {
  return sha256Hex(canonicalize({
    record_hash: recordHash,
    prev: links.prev,
    next: links.next,
    tip_hash: tipHash,
  }));
}

function headBodyOf(head) {
  if (!head || typeof head !== "object" || Array.isArray(head)) return null;
  return {
    spec: head.spec,
    chain_id: head.chain_id,
    record_count: head.record_count,
    end_hash: head.end_hash,
    tip_hash: head.tip_hash,
    tip_seq: head.tip_seq,
    tip_chain: head.tip_chain,
    merkle_root: head.merkle_root,
    link_commitment: head.link_commitment,
    index: head.index,
    anchor_location: head.anchor_location,
    anchor_time: head.anchor_time,
    witness_n: head.witness_n,
    witness_stamp: head.witness_stamp,
  };
}

/**
 * Build a proof bundle for one receipt in a sealed chain.
 * The head hash commits to the real tip hash plus the anchor location and time.
 * A witness log URL is accepted only when `witness` covers that tip.
 */
export async function buildReceiptProof({ receipts, seq = null, hash = null, chain_id = "session", sealed = false, anchor = null, tip = null, witness = null } = {}) {
  try {
    if (sealed !== true) return fail(409, "PROOF-HEAD-UNSEALED", "the head is not sealed");
    if (!anchor || !validAnchorLocation(anchor.location) || !validAnchorTime(anchor.time)) {
      return fail(400, "PROOF-ANCHOR-ABSENT", "anchor location and time are required");
    }
    const chain = await verifySourceChain(receipts);
    if (!chain.ok) return chain;
    const tipSeq = tip && parseSeq(tip.seq);
    if (!tip || tipSeq == null || !HEX64.test(String(tip.hash || "")) || typeof tip.chain !== "string") {
      return fail(400, "PROOF-TIP-ABSENT", "sealed tip is required");
    }
    if (tip.hash !== chain.tip_hash || tipSeq !== receipts.length) {
      return fail(400, "PROOF-TIP-ABSENT", "sealed tip does not match the chain head");
    }
    const location = String(anchor.location).trim();
    const time = anchor.time;
    if (isWitnessLogLocation(location)) {
      if (!witnessCoversTip(witness, tip) || location !== witnessLocation(witness.n) || witness.observed_at !== time) {
        return fail(409, "PROOF-WITNESS-UNCOVERED", "witness location does not cover this sealed tip");
      }
    } else if (witness) {
      return fail(400, "PROOF-WITNESS-UNCOVERED", "a witness object requires the witness log location");
    }
    const picked = selectIndex(receipts, seq, hash);
    if (!picked.ok) return picked;
    const index = picked.index;
    let record;
    try {
      record = redactRecord(receipts[index]);
    } catch (err) {
      return fail(400, err && err.code === "PROOF-LIMIT" ? "PROOF-LIMIT" : "PROOF-REDACT", "export could not be reduced safely");
    }
    let again = null;
    try {
      again = await chainHashOf(record);
    } catch {
      again = null;
    }
    if (again !== receipts[index].hash) return fail(400, "PROOF-REDACT", "redaction would drop a field that is inside the chain hash");
    const recordHash = receipts[index].hash;
    const prev = chainPrev(record);
    if (prev !== chainPrev(receipts[index]) || !PREV_LINK.test(String(prev || ""))) {
      return fail(400, "PROOF-LINK-MISMATCH", "record has no prev link hash");
    }
    const next = index + 1 < receipts.length ? receipts[index + 1].hash : null;
    if (next != null && !HEX64.test(next)) return fail(400, "PROOF-LINK-MISMATCH", "neighbouring next link is not a hash");
    const links = { prev, next };
    const leaves = receipts.map((row) => row.hash);
    const tree = await merkleProof(leaves, index);
    if (!tree.ok) return fail(400, "PROOF-MERKLE-MISMATCH", "Merkle path could not be built");
    const commitment = await linkCommitment(recordHash, links, tip.hash);
    const headBody = {
      spec: PROOF_SPEC,
      chain_id: String(chain_id || "session"),
      record_count: receipts.length,
      end_hash: tip.hash,
      tip_hash: tip.hash,
      tip_seq: tipSeq,
      tip_chain: tip.chain,
      merkle_root: tree.root,
      link_commitment: commitment,
      index,
      anchor_location: location,
      anchor_time: time,
      witness_n: witness ? witness.n : null,
      witness_stamp: witness ? witness.stamp_sha256 : null,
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
        location,
        time,
        head_hash: headHash,
        witness_covers_tip: Boolean(witness),
        ...(anchor.time_role ? { time_role: String(anchor.time_role).slice(0, 160) } : {}),
      },
    };
    const leaked = collectTaint(bundle);
    if (leaked.overflow) return fail(400, "PROOF-LIMIT", "bundle is too deep or too wide");
    if (leaked.username || leaked.secret) return fail(400, "PROOF-REDACT", "export still held a username or a secret field");
    return { ok: true, live: false, bundle };
  } catch {
    return fail(400, "PROOF-LIMIT", "export failed closed");
  }
}

function step(name, ok, reason) {
  return { step: name, ok, reason };
}

function emptyVerdict(reason) {
  const steps = ["record", "links", "merkle", "anchor", "expect"].map((name) => step(name, false, reason));
  return {
    ok: false,
    live: false,
    network: false,
    spec: PROOF_SPEC,
    consistency_only: true,
    later_edit: "not_claimed",
    proves: PROOF_PROVES,
    does_not_prove: PROOF_DOES_NOT_PROVE,
    code: "PROOF-BUNDLE",
    steps,
  };
}

/**
 * Check one bundle with no network. Each step is pass or fail on its own.
 * A pass without expectHead is internal consistency only.
 */
export async function verifyReceiptProof(bundle, { expectHead = undefined } = {}) {
  try {
    if (!bundle || typeof bundle !== "object" || Array.isArray(bundle)) return emptyVerdict("bundle is not an object");
    const limited = collectTaint(bundle);
    if (limited.overflow) return emptyVerdict("bundle is too deep or too wide");
    const steps = [];
    const record = bundle.record;
    let recomputed = null;
    try {
      recomputed = record && typeof record === "object" && !Array.isArray(record) ? await chainHashOf(record) : null;
    } catch {
      recomputed = null;
    }
    const claimed = bundle.record_hash;
    if (limited.username) steps.push(step("record", false, "bundle contains an offline username"));
    else if (limited.secret) steps.push(step("record", false, "bundle contains a secret field"));
    else if (!recomputed || recomputed !== claimed || !record || record.hash !== claimed) steps.push(step("record", false, "record was edited; the hash does not recompute"));
    else if (bundle.spec !== PROOF_SPEC) steps.push(step("record", false, "bundle spec does not match this verifier"));
    else if (bundle.live !== false) steps.push(step("record", false, "live is not claimed for this bundle"));
    else if (bundle.cap7_is_icann !== false) steps.push(step("record", false, "Cap-7 is not ICANN"));
    else if (bundle.paid_sat !== "HELD") steps.push(step("record", false, "paid satellite stays HELD"));
    else steps.push(step("record", true, "exported record hash recomputes"));

    const links = bundle.links;
    const head = bundle.head;
    const prev = chainPrev(record);
    let linkReason = null;
    let commitment = null;
    try {
      commitment = links && head ? await linkCommitment(claimed, { prev: links.prev, next: links.next }, head.tip_hash) : null;
    } catch {
      commitment = null;
    }
    if (!links || prev == null || links.prev !== prev || !PREV_LINK.test(String(links.prev || ""))) {
      linkReason = "neighbouring prev link does not match the record";
    } else if (!(links.next == null || HEX64.test(String(links.next)))) {
      linkReason = "neighbouring next link is not a hash";
    } else if (!head || commitment !== head.link_commitment || head.tip_hash !== head.end_hash) {
      linkReason = "neighbouring link does not match the sealed head";
    } else if (links.next == null && claimed !== head.tip_hash) {
      linkReason = "neighbouring next link does not match the sealed head";
    } else if (links.next != null && claimed === head.tip_hash) {
      linkReason = "neighbouring next link does not match the sealed head";
    }
    steps.push(linkReason ? step("links", false, linkReason) : step("links", true, "prev and next links match the sealed head"));

    const merkle = bundle.merkle;
    let merkleReason = null;
    const headIndex = head && Number.isInteger(head.index) && head.index >= 0 ? head.index : null;
    if (!merkle || merkle.leaf !== claimed || !head || merkle.root !== head.merkle_root || merkle.index !== headIndex) {
      merkleReason = "Merkle path does not reach the sealed head";
    } else {
      const included = await verifyMerkleInclusion(head.merkle_root, claimed, merkle.index, merkle.path);
      if (!included.ok || included.root !== head.merkle_root) merkleReason = "Merkle path does not reach the sealed head";
    }
    steps.push(merkleReason ? step("merkle", false, merkleReason) : step("merkle", true, "Merkle path reaches the sealed head"));

    const anchor = bundle.anchor;
    const body = headBodyOf(head);
    let again = null;
    try {
      again = body ? await sha256Hex(canonicalize(body)) : null;
    } catch {
      again = null;
    }
    let anchorReason = null;
    if (!anchor || !body || !validAnchorLocation(anchor.location) || !validAnchorTime(anchor.time)) {
      anchorReason = "sealed head does not match its anchor";
    } else if (anchor.location !== body.anchor_location || anchor.time !== body.anchor_time) {
      anchorReason = "sealed head does not match its anchor";
    } else if (!again || again !== anchor.head_hash || again !== head.head_hash) {
      anchorReason = "sealed head does not match its anchor";
    } else if (body.witness_n != null && (!isWitnessLogLocation(anchor.location) || anchor.location !== witnessLocation(body.witness_n) || anchor.witness_covers_tip !== true)) {
      anchorReason = "sealed head does not match its anchor";
    }
    steps.push(anchorReason ? step("anchor", false, anchorReason) : step("anchor", true, "sealed head matches its anchor"));

    const supplied = expectHead !== undefined && expectHead !== null;
    let expectReason = null;
    let later = "not_claimed";
    if (!supplied) {
      expectReason = null;
    } else if (typeof expectHead !== "string" || !HEX64.test(expectHead) || expectHead !== again) {
      expectReason = "head_hash does not match the independent value";
      later = "mismatch";
    } else {
      later = "checked";
    }
    steps.push(expectReason
      ? step("expect", false, expectReason)
      : step("expect", true, supplied ? "head_hash matches the independent value" : "no independent head was supplied; this pass is internal consistency only"));

    const ok = steps.every((row) => row.ok === true);
    return {
      ok,
      live: false,
      network: false,
      spec: PROOF_SPEC,
      consistency_only: later !== "checked",
      later_edit: later,
      proves: PROOF_PROVES,
      does_not_prove: PROOF_DOES_NOT_PROVE,
      steps,
    };
  } catch {
    return emptyVerdict("bundle could not be checked");
  }
}

/**
 * Header rules match a lattice entry pull and a session receipt read.
 * The bundle is stricter than that read: usernames are omitted even when the
 * operator token matches. A token in the query is refused. A presented token must match.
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
