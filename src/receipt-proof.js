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
import { anchoredThrough, anchorsKnown, ROW_WALK_MAX, WITNESS_LOG_URL, recomputeRowHash, rowHash, rowPrev } from "./anchor.js";
import { hasTokenText, isTaintedKey, normalizeTaintKey } from "./taint-key.js";
import { sessionMutateAuth } from "./production.js";

export { isTaintedKey, normalizeTaintKey };

export const PROOF_SPEC = "AZRT-RECEIPT-PROOF-1.0";
export const PROOF_LIVE = false;
export const PROOF_RIB = "RIB-068";
export const PROOF_PROVES = "internal consistency of this bundle. No later edit holds only when head_hash matches an independently published or witnessed value the verifier compares against";
export const PROOF_DOES_NOT_PROVE = "that the original entry was honest";
export const PROOF_RIB_NOTE = "Receipt proof from @interchained (2026-12-02). Not the model-provenance use of RIB-068.";
export const TIME_ROLES = Object.freeze(["", "caller supplied", "witness observed_at"]);
export const PROOF_MAX_DEPTH = 24;
export const PROOF_MAX_NODES = 2000;

const HEX64 = /^[a-f0-9]{64}$/;
const PREV_LINK = /^(?:GENESIS|[a-f0-9]{64})$/;
const ISO_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?Z$/;
const FUTURE_SKEW_MS = 5000;

function fail(status, code, error) {
  return { ok: false, status, code, error, live: false };
}

function limited(value, fn) {
  const state = { nodes: 0, overflow: false };
  function rec(node, depth, path) {
    if (state.overflow) return undefined;
    state.nodes += 1;
    if (state.nodes > PROOF_MAX_NODES || depth > PROOF_MAX_DEPTH) {
      state.overflow = true;
      return undefined;
    }
    try {
      return fn(node, depth, rec, path || []);
    } catch {
      state.overflow = true;
      return undefined;
    }
  }
  const built = rec(value, 0, []);
  return { overflow: state.overflow, built };
}

const HEX64_SHAPE = /^[a-f0-9]{64}$/;
const CLASS_NAME = /^(password|secret|api_key|private_key|bearer|token|pii|gated|scope:[a-z][a-z0-9_.:-]{0,63})$/;
const SCHEMA_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
function secretText(value) {
  if (typeof value === "string") return hasTokenText(value);
  if (Array.isArray(value)) return value.some(secretText);
  if (value && typeof value === "object") return Object.values(value).some(secretText);
  return false;
}

function classList(value) {
  return Array.isArray(value) && value.length > 0 && value.length <= 32 && value.every((item) => typeof item === "string" && CLASS_NAME.test(item));
}

function exactKeys(value, names) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const got = Object.keys(value).sort();
  const want = names.slice().sort();
  return got.length === want.length && got.every((key, i) => key === want[i]);
}

function baselineShape(value) {
  return exactKeys(value, ["spec", "identity_hash", "classes", "established"])
    && value.spec === "AZRT-CREDENTIAL-BASELINE-1.0"
    && typeof value.identity_hash === "string" && HEX64_SHAPE.test(value.identity_hash)
    && value.established === true
    && classList(value.classes)
    && !secretText(value);
}

function anomalyShape(value) {
  return exactKeys(value, ["spec", "identity_hash", "baseline", "touched", "out_of_baseline", "finding_hash"])
    && value.spec === "AZRT-CREDENTIAL-BASELINE-1.0"
    && typeof value.identity_hash === "string" && HEX64_SHAPE.test(value.identity_hash)
    && typeof value.finding_hash === "string" && HEX64_SHAPE.test(value.finding_hash)
    && classList(value.baseline)
    && classList(value.touched)
    && classList(value.out_of_baseline)
    && !secretText(value);
}

function authEffectiveShape(value) {
  if (value === null) return true;
  return exactKeys(value, ["writer_epoch", "policy_hash"])
    && (value.writer_epoch === null || (Number.isInteger(value.writer_epoch) && value.writer_epoch >= 0))
    && (value.policy_hash === null || (typeof value.policy_hash === "string" && HEX64_SHAPE.test(value.policy_hash)))
    && !secretText(value);
}

function epochShape(value) {
  return value === null || (Number.isInteger(value) && value >= 0);
}

function timeShape(value) {
  return value === null || (typeof value === "string" && SCHEMA_TIME.test(value) && !secretText(value));
}

const SCHEMA_FIELDS = [
  { name: "authorizationeffective", paths: ["buildattest.authorizationeffective"], shape: authEffectiveShape },
  { name: "authorizationepoch", paths: ["buildattest.authorizationepoch"], shape: epochShape },
  { name: "credentialbaseline", paths: ["payload.intent.credentialbaseline"], shape: baselineShape },
  { name: "credentialanomaly", paths: ["payload.intent.credentialanomaly"], shape: anomalyShape },
  { name: "lastlogin", paths: ["payload.lastlogin", "payload.result.lastlogin"], shape: timeShape },
  { name: "loginat", paths: ["payload.loginat", "payload.result.loginat"], shape: timeShape },
];

function schemaKept(path, value) {
  const body = path[0] === "record" ? path.slice(1) : path;
  const full = body.join(".");
  const name = body[body.length - 1];
  const rule = SCHEMA_FIELDS.find((row) => row.name === name && row.paths.includes(full));
  return Boolean(rule && rule.shape(value));
}

export function redactRecord(value) {
  const result = limited(value, (node, depth, rec, path) => {
    if (Array.isArray(node)) return node.map((item) => rec(item, depth + 1, path));
    if (!node || typeof node !== "object") return node;
    const out = {};
    for (const key of Object.keys(node)) {
      const next = path.concat(normalizeTaintKey(key));
      if (isTaintedKey(key) && node[key] != null && !schemaKept(next, node[key])) continue;
      out[key] = rec(node[key], depth + 1, next);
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
  const result = limited(value, (node, depth, rec, path) => {
    if (typeof node === "string") {
      if (hasTokenText(node)) bag.secret = "value";
      return null;
    }
    if (Array.isArray(node)) {
      for (const item of node) rec(item, depth + 1, path);
      return null;
    }
    if (!node || typeof node !== "object") return null;
    for (const key of Object.keys(node)) {
      if (hasTokenText(key)) bag.secret = key;
      const next = path.concat(normalizeTaintKey(key));
      if (node[key] != null) {
        const norm = next[next.length - 1];
        const kept = schemaKept(next, node[key]);
        if (norm === "username" || norm === "submittinguser" || norm === "offlineusername") bag.username = key;
        else if (isTaintedKey(key) && !kept) bag.secret = key;
      }
      rec(node[key], depth + 1, next);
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

function ipv4Parts(host) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return null;
  const parts = m.slice(1).map((x) => Number(x));
  if (parts.some((n) => n > 255)) return null;
  return parts;
}

function ipv4Private(parts) {
  if (!parts) return false;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224 && a <= 239) return true;
  if (a === 198 && b >= 18 && b <= 19) return true;
  return false;
}

function parseIpv6(host) {
  let text = host.toLowerCase();
  if (text.startsWith("[") && text.endsWith("]")) text = text.slice(1, -1);
  if (!text.includes(":")) return null;
  let v4tail = null;
  const lastColon = text.lastIndexOf(":");
  const tail = text.slice(lastColon + 1);
  if (tail.includes(".")) {
    const parts = ipv4Parts(tail);
    if (!parts) return null;
    v4tail = [(parts[0] << 8) | parts[1], (parts[2] << 8) | parts[3]];
    text = text.slice(0, lastColon + 1);
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const side = (chunk) => {
    if (!chunk) return [];
    return chunk.split(":").filter((part) => part !== "").map((part) => {
      if (!/^[0-9a-f]{1,4}$/.test(part)) return NaN;
      return Number.parseInt(part, 16);
    });
  };
  const left = side(halves[0]);
  let right = halves.length === 2 ? side(halves[1]) : [];
  if (v4tail) right = right.concat(v4tail);
  if (left.some((n) => !Number.isInteger(n)) || right.some((n) => !Number.isInteger(n))) return null;
  if (halves.length === 1) return left.length === 8 ? left : null;
  const missing = 8 - (left.length + right.length);
  if (missing < 0) return null;
  return [...left, ...Array(missing).fill(0), ...right];
}

function embeddedIpv4(hextets) {
  const zero = (from, to) => hextets.slice(from, to).every((n) => n === 0);
  const fromPair = (hi, lo) => [(hi >> 8) & 255, hi & 255, (lo >> 8) & 255, lo & 255];
  if (zero(0, 5) && hextets[5] === 0xffff) return fromPair(hextets[6], hextets[7]);
  if (zero(0, 6) && !(hextets[6] === 0 && hextets[7] <= 1)) return fromPair(hextets[6], hextets[7]);
  if (hextets[0] === 0x64 && hextets[1] === 0xff9b && zero(2, 6)) return fromPair(hextets[6], hextets[7]);
  if (hextets[0] === 0x64 && hextets[1] === 0xff9b && hextets[2] === 0x1 && (hextets[4] >> 8) === 0) {
    return [(hextets[3] >> 8) & 255, hextets[3] & 255, hextets[4] & 255, (hextets[5] >> 8) & 255];
  }
  return null;
}

function ipv6LiteralRefused(host) {
  const hextets = parseIpv6(host);
  if (!hextets) return true;
  if (hextets.every((n) => n === 0) || (hextets.slice(0, 7).every((n) => n === 0) && hextets[7] === 1)) return true;
  if ((hextets[0] & 0xffc0) === 0xfe80) return true;
  if ((hextets[0] & 0xfe00) === 0xfc00) return true;
  if ((hextets[0] & 0xffc0) === 0xfec0) return true;
  if (hextets[0] === 0x2002) return true;
  if (hextets[0] === 0x2001 && hextets[1] === 0) return true;
  if (hextets[0] >= 0xff00) return true;
  return ipv4Private(embeddedIpv4(hextets));
}

function metadataHost(host) {
  return host === "metadata" || host === "instance-data" || host === "metadata.google.internal" || host.endsWith(".internal") || host.endsWith(".local");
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
  for (const [key, value] of url.searchParams) {
    if (isTaintedKey(key) || hasTokenText(key) || hasTokenText(value)) return false;
  }
  let pathText = url.pathname;
  let fragText = url.hash.startsWith("#") ? url.hash.slice(1) : "";
  try {
    pathText = decodeURIComponent(pathText);
    fragText = decodeURIComponent(fragText);
  } catch {
    return false;
  }
  if (hasTokenText(pathText) || hasTokenText(fragText)) return false;
  let host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  while (host.endsWith(".")) host = host.slice(0, -1);
  if (!host || host === "localhost" || host.endsWith(".localhost") || metadataHost(host)) return false;
  if (host.includes(":")) return !ipv6LiteralRefused(host);
  if (ipv4Private(ipv4Parts(host))) return false;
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
  if (year < 1 || month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59 || second > 60) return false;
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

async function readChainPage(store, from, limit) {
  if (store && typeof store.chainRows === "function") {
    const got = await store.chainRows("session", from, limit).catch(() => null);
    if (!got || !got.ok || !Array.isArray(got.rows)) return null;
    return got.rows.map((item) => ({ seq: item.seq, row: item.row }));
  }
  if (store && typeof store.loadRecords === "function") {
    const rows = await store.loadRecords("session").catch(() => null);
    if (!Array.isArray(rows)) return null;
    const out = [];
    for (let i = 0; i < rows.length && out.length < limit; i++) {
      const seq = i + 1;
      if (seq >= from) out.push({ seq, row: rows[i] });
    }
    return out;
  }
  return null;
}

async function walkStampToWitness(store, from, to, firstHash, lastHash) {
  if (to - from + 1 > ROW_WALK_MAX) return { ok: false, reason: "witnessed head is too far past the freeze stamp" };
  let prev = null;
  let seq = from;
  while (seq <= to) {
    const page = await readChainPage(store, seq, Math.min(100, to - seq + 1));
    if (!page || !page.length) return { ok: false, reason: "freeze stamp could not be read" };
    for (const item of page) {
      if (item.seq !== seq) return { ok: false, reason: "chain gap while walking to the witness" };
      const h = rowHash(item.row);
      const again = await recomputeRowHash(item.row);
      if (!h || again !== h) return { ok: false, reason: "stamp hash does not recompute" };
      if (prev === null ? h !== firstHash : rowPrev(item.row) !== prev) return { ok: false, reason: "stamp link does not reach the witness" };
      prev = h;
      seq += 1;
      if (seq > to) break;
    }
  }
  if (prev !== lastHash) return { ok: false, reason: "walked head does not equal the witnessed head" };
  return { ok: true };
}

/**
 * HTTP export: the sealed tip is the session freeze head. The witness log is
 * cited only after the freeze stamp is recomputed and a bounded walk reaches
 * a verified witness head that covers it. A stored stamp hash is not trusted.
 */
export async function anchorForProofExport(body, { store = null } = {}) {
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
  const freezeCl = queue && parseSeq(queue.cl_seq);
  if (!queue || queue.queued !== true || !best || freezeCl == null || best.seq < freezeCl || !store) {
    return fail(409, "PROOF-WITNESS-UNCOVERED", "no verified witness entry covers this sealed tip");
  }
  const page = await readChainPage(store, freezeCl, 1);
  const stampRow = page && page[0] && page[0].seq === freezeCl ? page[0].row : null;
  const recomputed = stampRow ? await recomputeRowHash(stampRow) : null;
  const { parseFreezeFact } = await import("./resume-anchor.js");
  const parsed = stampRow ? parseFreezeFact(stampRow.fact) : null;
  if (!recomputed || recomputed !== rowHash(stampRow) || !parsed || parsed.chain !== tip.chain || parsed.seq !== tip.seq || parsed.hash !== tip.hash) {
    return fail(409, "PROOF-WITNESS-UNCOVERED", "freeze stamp does not recompute to this sealed tip");
  }
  if (best.seq === freezeCl) {
    if (best.h !== recomputed) return fail(409, "PROOF-WITNESS-UNCOVERED", "witness head is not this freeze stamp");
  } else {
    const walked = await walkStampToWitness(store, freezeCl, best.seq, recomputed, best.h);
    if (!walked.ok) return fail(409, "PROOF-WITNESS-UNCOVERED", walked.reason || "witness walk did not cover this freeze stamp");
  }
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
    stamp_sha256: recomputed,
    head_seq: best.seq,
    head_hash: best.h,
    walked: best.seq > freezeCl,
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
  if (!knownKeys(head, HEAD_KEYS)) return null;
  const required = ["spec", "chain_id", "record_count", "end_hash", "tip_hash", "tip_seq", "tip_chain", "merkle_root", "link_commitment", "index", "anchor_location", "anchor_time", "witness_n", "witness_stamp", "witness_covers_tip", "time_role", "witness_source", "head_hash"];
  if (required.some((key) => !Object.prototype.hasOwnProperty.call(head, key))) return null;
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
    witness_covers_tip: head.witness_covers_tip,
    time_role: head.time_role,
    witness_source: head.witness_source,
  };
}

const HEAD_KEYS = new Set([
  "spec", "chain_id", "record_count", "end_hash", "tip_hash", "tip_seq", "tip_chain",
  "merkle_root", "link_commitment", "index", "anchor_location", "anchor_time",
  "witness_n", "witness_stamp", "witness_covers_tip", "time_role", "witness_source", "head_hash",
]);
const ANCHOR_KEYS = new Set(["location", "time", "head_hash", "witness_covers_tip", "time_role", "witness_source"]);
const BUNDLE_KEYS = new Set(["spec", "live", "rib", "rib_note", "proves", "does_not_prove", "cap7_is_icann", "paid_sat", "record", "record_hash", "links", "merkle", "head", "anchor", "rfc3161", "checkpoint_proof", "checkpoint_root", "close_receipt", "close_record_hash", "close_merkle"]);
const LINKS_KEYS = new Set(["prev", "next"]);
const MERKLE_KEYS = new Set(["index", "leaf", "root", "path"]);
const PATH_STEP_KEYS = new Set(["side", "hash"]);

function knownKeys(obj, allowed) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
  return Object.keys(obj).every((key) => allowed.has(key));
}

/**
 * Build a proof bundle for one receipt in a sealed chain.
 * The head hash commits to the real tip hash plus the anchor location and time.
 * A witness log URL is cited only when witnessAuthority is "runtime" and `witness` covers that tip.
 * Caller-supplied witness data is labeled caller_asserted and cannot cite that log.
 */
export async function buildReceiptProof({ receipts, seq = null, hash = null, chain_id = "session", sealed = false, anchor = null, tip = null, witness = null, witnessAuthority = "caller" } = {}) {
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
    const runtimeWitness = witnessAuthority === "runtime";
    if (isWitnessLogLocation(location)) {
      if (!runtimeWitness || !witnessCoversTip(witness, tip) || location !== witnessLocation(witness.n) || witness.observed_at !== time) {
        return fail(409, "PROOF-WITNESS-UNCOVERED", runtimeWitness ? "witness location does not cover this sealed tip" : "caller-supplied witness data cannot cite the witness log");
      }
    }
    const citeWitness = runtimeWitness && isWitnessLogLocation(location);
    const timeRole = anchor.time_role ? String(anchor.time_role) : "";
    if (!TIME_ROLES.includes(timeRole)) return fail(400, "PROOF-ANCHOR-ABSENT", "anchor time role is not one of the allowed labels");
    const covers = citeWitness ? true : "not_claimed";
    const witnessSource = citeWitness ? "runtime" : (witness ? "caller_asserted" : "");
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
      witness_n: citeWitness ? witness.n : null,
      witness_stamp: citeWitness ? witness.stamp_sha256 : null,
      witness_covers_tip: covers,
      time_role: timeRole,
      witness_source: witnessSource,
    };
    const headHash = await sha256Hex(canonicalize(headBody));
    const bundle = {
      spec: PROOF_SPEC,
      live: false,
      rib: PROOF_RIB,
      rib_note: PROOF_RIB_NOTE,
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
        witness_covers_tip: covers,
        time_role: timeRole,
        witness_source: witnessSource,
      },
    };
    const close = [...receipts].reverse().find((row) => row && row.event === "close" && row.merkle_checkpoint);
    if (close && close.merkle_checkpoint && close.merkle_checkpoint.rfc3161) {
      let closeRecord;
      try {
        closeRecord = redactRecord(close);
      } catch (err) {
        return fail(400, err && err.code === "PROOF-LIMIT" ? "PROOF-LIMIT" : "PROOF-REDACT", "close receipt could not be reduced safely");
      }
      const closeAgain = await chainHashOf(closeRecord);
      if (closeAgain !== close.hash) return fail(400, "PROOF-REDACT", "close receipt redaction would drop a hashed field");
      const closeIndex = receipts.findIndex((row) => row && row.hash === close.hash);
      const closeTree = await merkleProof(leaves, closeIndex);
      if (!closeTree.ok) return fail(400, "PROOF-MERKLE-MISMATCH", "close receipt Merkle path could not be built");
      bundle.rfc3161 = close.merkle_checkpoint.rfc3161;
      bundle.checkpoint_root = close.merkle_checkpoint.merkle_root;
      bundle.close_receipt = closeRecord;
      bundle.close_record_hash = close.hash;
      bundle.close_merkle = { index: closeIndex, leaf: close.hash, root: closeTree.root, path: closeTree.proof };
      const { buildCheckpointProof } = await import("./checkpoint-tsa.js");
      const built = await buildCheckpointProof({
        hashes: close.merkle_checkpoint.hashes,
        index: 0,
        checkpoint: close.merkle_checkpoint,
      });
      if (built && built.ok) bundle.checkpoint_proof = built;
    }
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
    if (!knownKeys(bundle, BUNDLE_KEYS)) return emptyVerdict("bundle contains an unknown field");
    if (bundle.rib !== PROOF_RIB || bundle.rib_note !== PROOF_RIB_NOTE) return emptyVerdict("bundle claim text was edited");
    if (!knownKeys(bundle.links, LINKS_KEYS)) return emptyVerdict("bundle links contain an unknown field");
    if (!knownKeys(bundle.merkle, MERKLE_KEYS) || !Array.isArray(bundle.merkle.path) || bundle.merkle.path.some((step) => !knownKeys(step, PATH_STEP_KEYS))) {
      return emptyVerdict("bundle merkle path contains an unknown field");
    }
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
    else if (bundle.proves !== PROOF_PROVES || bundle.does_not_prove !== PROOF_DOES_NOT_PROVE) steps.push(step("record", false, "bundle claim text was edited"));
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
    if (!anchor || !knownKeys(anchor, ANCHOR_KEYS) || !body || !TIME_ROLES.includes(body.time_role) || !validAnchorLocation(anchor.location) || !validAnchorTime(anchor.time)) {
      anchorReason = "sealed head does not match its anchor";
    } else if (anchor.location !== body.anchor_location || anchor.time !== body.anchor_time || anchor.time_role !== body.time_role || anchor.witness_covers_tip !== body.witness_covers_tip || anchor.witness_source !== body.witness_source) {
      anchorReason = "sealed head does not match its anchor";
    } else if (!again || again !== anchor.head_hash || again !== head.head_hash) {
      anchorReason = "sealed head does not match its anchor";
    } else if (body.witness_covers_tip === true && (!isWitnessLogLocation(anchor.location) || anchor.location !== witnessLocation(body.witness_n) || body.witness_source !== "runtime")) {
      anchorReason = "sealed head does not match its anchor";
    } else if (body.witness_covers_tip !== true && (body.witness_covers_tip !== "not_claimed" || isWitnessLogLocation(anchor.location) || body.witness_n != null)) {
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

    if (bundle.checkpoint_proof || bundle.rfc3161 || bundle.checkpoint_root || bundle.close_receipt || bundle.close_merkle) {
      const { verifyBoundCheckpointTsa } = await import("./checkpoint-tsa.js");
      const checked = await verifyBoundCheckpointTsa(bundle);
      steps.push(checked.ok
        ? step("rfc3161", true, "RFC 3161 imprint matches the checkpoint root")
        : step("rfc3161", false, checked.reason || "RFC 3161 checkpoint proof failed"));
    }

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
 * Operator token gate, the same privileged check as the other session private
 * reads. A missing token is token_required whether or not REQUIRE_TOKEN is set.
 * A token in the query is refused. A presented token must match. Usernames stay
 * omitted either way.
 */
export function proofExportAuth(request, env) {
  const auth = sessionMutateAuth(request, env);
  if (!auth.ok) {
    const body = auth.body && typeof auth.body === "object" ? { ...auth.body, live: false } : auth.body;
    return { ...auth, body };
  }
  return { ok: true, presented: true };
}
