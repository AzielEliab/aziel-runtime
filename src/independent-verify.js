/**
 * RIB-072 / AZRT-INDEPENDENT-VERIFY-1.0 (idea from @SingulantChain).
 *
 * The worker that seals a receipt cannot certify it. A different name can
 * recompute the target and seal a verification receipt hash-linked to that
 * target. The verifier is compared with every sealed writer identity
 * The seven id fields are receipt.writer_id, receipt.agent_id, payload.writer_id,
 * payload.agent_id, intent.writer_id, attribution.agent_id, and
 * intent.attribution.agent_id. caller_identity on the receipt, the payload, and
 * attribution is included too, plus the name after the first colon.
 * A caller-supplied writer_id does not replace a sealed attribution.
 *
 * Names are folded with NFKC, default Unicode case fold, whitespace removal,
 * and default-ignorable stripping. That is not a confusable skeleton. A
 * Cyrillic letter stays a different name from the Latin letter it looks like.
 *
 * Correction 2026-12-17: the lines above that say a different name can
 * recompute the target, and that the fold is the default Unicode case fold,
 * stay as written. The runtime recomputes the target. The verifier name does
 * not. The fold is partial. See CASE_FOLD_LIMIT. The sealed caller set also
 * includes intent.caller_identity and intent.attribution.caller_identity.
 *
 * A match is SELF-CERTIFY-REFUSED. The verification is not sealed. A refusal
 * receipt is. Status stays unverified until distinct name strings pass.
 * N counts names, not authenticated parties. One token can present several
 * names. A repeat of one name counts once.
 *
 * The runtime recomputes pass or fail. The verifier does not.
 * verifier_identity is unauthenticated-name. verifier_ids_authenticated is false.
 * No key is minted. Not live. Tamper-evident.
 * Author: Aziel Eliab.
 */
import { canonicalize, sha256Hex } from "./session-core.js";
import { validTimestamp } from "./aer1-receipt.js";
import { activeReceiptSigner } from "./receipt-signing.js";

export const VERIFY_SPEC = "AZRT-INDEPENDENT-VERIFY-1.0";
export const VERIFY_RIB = "RIB-072";
export const SELF_CERTIFY_REFUSED = "SELF-CERTIFY-REFUSED";
export const VERIFIER_IDENTITY = "unauthenticated-name";
const TIERS = new Set(["open", "permissioned"]);
const HEX64 = /^[a-f0-9]{64}$/;

export const CASE_FOLD_LIMIT =
  "After NFKC, simple mappings use toLowerCase. Full folds applied here are sharp s to ss, final sigma to sigma, Greek iota subscript (ᾳ to αι, ῃ to ηι, ῳ to ωι, plus the accented ypogegrammeni forms), combining ypogegrammeni U+0345 to iota, and Cyrillic extended U+1C80–U+1C88 to their case-fold letters. This is not every row of Unicode CaseFolding.txt and not a TR39 confusable skeleton. Another script stays another name. Sealed ids are stored in this folded form.";

export const VERIFY_NOTE =
  "A verification receipt is hash-linked to its target and is tamper-evident. " +
  "The runtime recomputes pass or fail. The verifier does not. " +
  "Status is unverified, or verified-by-N-names. N counts distinct name strings, not authenticated parties. " +
  "One token can present several names. A confusable letter from another script counts as its own name. " +
  "A repeat of one name counts once. A name that matches any sealed writer identity does not count. " +
  "verifier_identity is unauthenticated-name. verifier_ids_authenticated is false. " +
  CASE_FOLD_LIMIT + " " +
  "verifier_id is not bound to an Ed25519 key. No key is minted. Not live.";

function fail(status, code, message, extra = {}) {
  return { ok: false, status, code, message, written: false, seal: false, live: false, ...extra };
}

/** Full folds for Greek iota subscript (ypogegrammeni) after toLowerCase. Capitals already lower to these. */
const IOTA_SUBSCRIPT = [
  ["\u1f80", "\u1f00\u03b9"],
  ["\u1f81", "\u1f01\u03b9"],
  ["\u1f82", "\u1f02\u03b9"],
  ["\u1f83", "\u1f03\u03b9"],
  ["\u1f84", "\u1f04\u03b9"],
  ["\u1f85", "\u1f05\u03b9"],
  ["\u1f86", "\u1f06\u03b9"],
  ["\u1f87", "\u1f07\u03b9"],
  ["\u1f90", "\u1f20\u03b9"],
  ["\u1f91", "\u1f21\u03b9"],
  ["\u1f92", "\u1f22\u03b9"],
  ["\u1f93", "\u1f23\u03b9"],
  ["\u1f94", "\u1f24\u03b9"],
  ["\u1f95", "\u1f25\u03b9"],
  ["\u1f96", "\u1f26\u03b9"],
  ["\u1f97", "\u1f27\u03b9"],
  ["\u1fa0", "\u1f60\u03b9"],
  ["\u1fa1", "\u1f61\u03b9"],
  ["\u1fa2", "\u1f62\u03b9"],
  ["\u1fa3", "\u1f63\u03b9"],
  ["\u1fa4", "\u1f64\u03b9"],
  ["\u1fa5", "\u1f65\u03b9"],
  ["\u1fa6", "\u1f66\u03b9"],
  ["\u1fa7", "\u1f67\u03b9"],
  ["\u1fb2", "\u1f70\u03b9"],
  ["\u1fb3", "\u03b1\u03b9"],
  ["\u1fb4", "\u03ac\u03b9"],
  ["\u1fb7", "\u03b1\u0342\u03b9"],
  ["\u1fc2", "\u1f74\u03b9"],
  ["\u1fc3", "\u03b7\u03b9"],
  ["\u1fc4", "\u03ae\u03b9"],
  ["\u1fc7", "\u03b7\u0342\u03b9"],
  ["\u1ff2", "\u1f7c\u03b9"],
  ["\u1ff3", "\u03c9\u03b9"],
  ["\u1ff4", "\u03ce\u03b9"],
  ["\u1ff7", "\u03c9\u0342\u03b9"],
];

/** Default case fold for the folds this module actually applies. Not Turkish. Not a confusable skeleton. */
export function defaultCaseFold(value) {
  let out = String(value)
    .toLowerCase()
    .replace(/\u00df/g, "ss")
    .replace(/\u03c2/g, "\u03c3");
  for (const [from, to] of IOTA_SUBSCRIPT) out = out.split(from).join(to);
  out = out.replace(/\u0345/g, "\u03b9");
  out = out
    .replace(/\u1c80/g, "\u0432")
    .replace(/\u1c81/g, "\u0434")
    .replace(/\u1c82/g, "\u043e")
    .replace(/\u1c83/g, "\u0441")
    .replace(/\u1c84/g, "\u0442")
    .replace(/\u1c85/g, "\u0442")
    .replace(/\u1c86/g, "\u044a")
    .replace(/\u1c87/g, "\u0463")
    .replace(/\u1c88/g, "\ua64b");
  return out;
}

/** NFKC, drop default-ignorable characters, drop whitespace, then default case fold. */
export function partyId(value) {
  if (value == null) return "";
  return defaultCaseFold(
    String(value)
      .normalize("NFKC") // RIB072-NFKC
      .replace(/\p{Default_Ignorable_Code_Point}/gu, "") // RIB072-IGNORABLE
      .replace(/\p{White_Space}/gu, ""), // RIB072-SPACE
  );
}

export function sameParty(a, b) {
  const left = partyId(a);
  const right = partyId(b);
  return left.length > 0 && left === right;
}

export function nameScripts(value) {
  const scripts = new Set();
  for (const ch of String(value || "")) {
    const cp = ch.codePointAt(0);
    if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a) || (cp >= 0xc0 && cp <= 0x024f)) scripts.add("Latin");
    else if ((cp >= 0x0400 && cp <= 0x04ff) || (cp >= 0x0500 && cp <= 0x052f)) scripts.add("Cyrillic");
    else if (cp >= 0x0370 && cp <= 0x03ff) scripts.add("Greek");
    else if (cp >= 0x0590 && cp <= 0x05ff) scripts.add("Hebrew");
    else if (cp >= 0x0600 && cp <= 0x06ff) scripts.add("Arabic");
    else if (/\p{L}/u.test(ch)) scripts.add("Other");
  }
  return [...scripts];
}

export function takePartyName(raw) {
  if (typeof raw !== "string") return { ok: false };
  const folded = partyId(raw); // RIB072-NORMALIZE-FIRST
  if (!folded) return { ok: false };
  const clipped = folded.slice(0, 128); // RIB072-SLICE
  if (clipped.length > 80) return { ok: false }; // RIB072-CAP
  return { ok: true, value: clipped, key: clipped };
}

function payloadOf(receipt) {
  return receipt && receipt.payload && typeof receipt.payload === "object" ? receipt.payload : {};
}

function pushFolded(raw, out, seen) {
  const got = takePartyName(raw);
  if (!got.ok || seen.has(got.key)) return;
  seen.add(got.key);
  out.push(got.value);
}

function pushCaller(raw, out, seen) {
  pushFolded(raw, out, seen);
  if (typeof raw !== "string") return;
  const cut = raw.indexOf(":"); // RIB072-COLON-FIRST
  if (cut < 0) return;
  pushFolded(raw.slice(cut + 1).trim(), out, seen); // RIB072-COLON-TAIL
}

/**
 * Every sealed writer identity. A caller writer_id does not hide attribution.
 * Order is stable. Duplicates after case fold are dropped.
 * Seven id fields, then caller_identity on the receipt, the payload, and attribution.
 * Correction 2026-12-17: also intent.caller_identity and intent.attribution.caller_identity.
 */
export function sealedWriterIds(receipt) {
  if (!receipt || typeof receipt !== "object") return [];
  const payload = payloadOf(receipt);
  const intent = payload.intent && typeof payload.intent === "object" ? payload.intent : {};
  const attribution = payload.attribution && typeof payload.attribution === "object" ? payload.attribution : {};
  const intentAttribution = intent.attribution && typeof intent.attribution === "object" ? intent.attribution : {};
  const out = [];
  const seen = new Set();
  pushFolded(receipt.writer_id, out, seen); // RIB072-F-RECEIPT-WRITER
  pushFolded(receipt.agent_id, out, seen); // RIB072-F-RECEIPT-AGENT
  pushFolded(payload.writer_id, out, seen); // RIB072-F-PAYLOAD-WRITER
  pushFolded(payload.agent_id, out, seen); // RIB072-F-PAYLOAD-AGENT
  pushFolded(intent.writer_id, out, seen); // RIB072-F-INTENT-WRITER
  pushFolded(attribution.agent_id, out, seen); // RIB072-F-ATTR-AGENT
  pushFolded(intentAttribution.agent_id, out, seen); // RIB072-F-INTENT-ATTR-AGENT
  pushCaller(receipt.caller_identity, out, seen); // RIB072-F-RECEIPT-CALLER
  pushCaller(payload.caller_identity, out, seen); // RIB072-F-PAYLOAD-CALLER
  pushCaller(attribution.caller_identity, out, seen); // RIB072-F-ATTR-CALLER
  pushCaller(intent.caller_identity, out, seen); // RIB072-F-INTENT-CALLER
  pushCaller(intentAttribution.caller_identity, out, seen); // RIB072-F-INTENT-ATTR-CALLER
  return out; // RIB072-ALL-WRITERS
}

/** Attribution wins over a caller-supplied writer_id when both are sealed. */
export function primaryWriterId(receipt) {
  const payload = payloadOf(receipt);
  const intent = payload.intent && typeof payload.intent === "object" ? payload.intent : {};
  const attribution = payload.attribution && typeof payload.attribution === "object" ? payload.attribution : {};
  const intentAttribution = intent.attribution && typeof intent.attribution === "object" ? intent.attribution : {};
  const preferred = [attribution.agent_id, intentAttribution.agent_id, payload.agent_id, receipt.agent_id];
  for (const c of preferred) {
    const got = takePartyName(c);
    if (got.ok) return got.value;
  }
  const all = sealedWriterIds(receipt);
  return all[0] || "";
}

function edgePunct(raw) {
  return String(raw == null ? "" : raw).replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, "");
}

/** Folded keys for a name, plus the verifier-side tail after the first colon. */
export function nameKeys(value) {
  const keys = [];
  const push = (raw) => {
    const key = partyId(edgePunct(raw));
    if (key && !keys.includes(key)) keys.push(key);
  };
  push(value);
  if (typeof value === "string") {
    const cut = value.indexOf(":"); // RIB072-VERIFIER-COLON
    if (cut >= 0) push(value.slice(cut + 1));
  }
  return keys;
}

export function matchesAnyWriter(verifier, writers) {
  const left = nameKeys(verifier);
  for (const writer of writers || []) {
    const key = partyId(writer);
    if (key && left.includes(key)) return true;
  }
  return false;
}

export function verifierBinding(held = activeReceiptSigner()) {
  const keyHeld = Boolean(held && held.ok);
  return {
    cryptographically_bound: false,
    verifier_id_binding: "name",
    verifier_identity: VERIFIER_IDENTITY,
    verifier_ids_authenticated: false,
    ed25519_verifier_path: false,
    receipt_hash_key_held: keyHeld,
    confusable_skeleton: false,
    live: false,
    reason: keyHeld
      ? "A receipt hash key is held. It covers the receipt hash only. It does not bind verifier_id. No verifier Ed25519 path exists. Names are not authenticated. No key is minted."
      : "No Ed25519 verifier path is held. verifier_id is an unauthenticated name. No key is minted.",
  };
}

export function verificationLabel(count) {
  const n = Number(count) || 0;
  return n > 0 ? `verified-by-${n}-names` : "unverified";
}

/** Distinct passing name strings. Any sealed writer name is excluded. One name counts once. */
export function countIndependent(rows, writers) {
  const list = Array.isArray(writers) ? writers : writers ? [writers] : [];
  const keys = new Set(); // RIB072-NAME-SET
  for (const row of rows || []) {
    if (!row || row.result !== "pass") continue;
    if (matchesAnyWriter(row.verifier_id, list)) continue; // RIB072-SKIP-WRITER
    const key = partyId(row.verifier_id);
    if (key) keys.add(key);
  }
  return keys.size; // RIB072-NAME-COUNT
}

export async function receiptBodyHash(receipt) {
  if (!receipt || typeof receipt !== "object") return null;
  const { hash: _hash, signature: _sig, ...unsigned } = receipt;
  return sha256Hex(canonicalize(unsigned));
}

async function refusalBody({ target_receipt_hash, verifier_id, writers, checked_at }) {
  const binding = verifierBinding();
  const writer_id = primaryFromList(writers);
  const writer_ids = writers.slice();
  const writer_keys = writers.map((w) => partyId(w));
  const body = {
    spec: "AZRT-REFUSAL-RECEIPT-1.0",
    rib: VERIFY_RIB,
    code: SELF_CERTIFY_REFUSED,
    kind: "refusal",
    target_receipt_hash,
    verifier_id, // RIB072-REFUSAL-VERIFIER-FIELD
    writer_id,
    writer_ids,
    verifier_key: partyId(verifier_id),
    writer_key: partyId(writer_id),
    writer_keys,
    checked_at,
    signature: null,
    signed: false,
    live: false,
    cryptographically_bound: false,
    verifier_identity: VERIFIER_IDENTITY,
    verifier_ids_authenticated: false,
    binding,
    note: "The writer cannot certify this receipt. Every sealed writer name was checked. A refusal receipt is sealed. The verification is not. Tamper-evident. Not live.",
  };
  const hash = await sha256Hex(canonicalize(body));
  return { ...body, hash };
}

function primaryFromList(writers) {
  return writers && writers.length ? writers[0] : "";
}

export async function planVerification(receipts, raw, nowIso) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail(400, "VERIFY-INVALID", "verification receipt must be an object");
  if (!validTimestamp(nowIso)) return fail(400, "VERIFY-INVALID", "checked_at is not a valid timestamp");
  const verifier = takePartyName(raw.verifier_id);
  if (!verifier.ok) return fail(400, "VERIFY-INVALID", "verifier_id must be a name of 1 to 80 characters after NFKC");
  const tier = typeof raw.verifier_tier === "string" ? raw.verifier_tier.trim().toLowerCase() : "";
  if (!TIERS.has(tier)) return fail(400, "VERIFY-TIER", "verifier_tier must be open or permissioned"); // RIB072-TIER
  const targetHash = typeof raw.target_receipt_hash === "string" ? raw.target_receipt_hash.toLowerCase() : "";
  if (!HEX64.test(targetHash)) return fail(400, "VERIFY-INVALID", "target_receipt_hash must be 64 hex characters");
  const list = receipts || [];
  const targetIndex = list.findIndex((r) => r && r.hash === targetHash);
  if (targetIndex < 0) return fail(409, "VERIFY-NO-TARGET", "no sealed receipt has that hash. Nothing was sealed.");
  const target = list[targetIndex];
  const writers = sealedWriterIds(target);
  if (!writers.length) {
    return fail(409, "VERIFY-WRITER-ABSENT", "This receipt has no sealed writer id. A caller cannot supply one. Nothing was sealed.");
  }
  // A caller writer_id is not a writer identity. It cannot hide or replace the sealed set.
  if (raw.writer_id != null && !matchesAnyWriter(raw.writer_id, writers)) {
    return fail(400, "VERIFY-WRITER-MISMATCH", "writer_id is taken from the sealed receipt. A different name was not sealed. Nothing was sealed.");
  }
  const primary = primaryWriterId(target);
  if (matchesAnyWriter(verifier.value, writers)) {
    const refusal = await refusalBody({
      target_receipt_hash: targetHash,
      verifier_id: verifier.value,
      writers: preferAttribution(target, writers),
      checked_at: nowIso,
    });
    return {
      ok: false,
      status: 403,
      code: SELF_CERTIFY_REFUSED,
      message: "The writer cannot certify this receipt. A refusal receipt is sealed. The verification is not.",
      written: false,
      seal: true,
      live: false,
      refusal,
    };
  }
  const bodyHash = await receiptBodyHash(target);
  const consistent = bodyHash === target.hash;
  const result = consistent ? "pass" : "fail"; // runtime computes this; the caller result is ignored
  const checked_at = nowIso;
  const core = {
    target_receipt_hash: targetHash,
    verifier_id: verifier.value,
    verifier_tier: tier,
    result,
    checked_at,
  };
  const link = await sha256Hex(canonicalize(core));
  const binding = verifierBinding();
  const verification = {
    spec: VERIFY_SPEC,
    rib: VERIFY_RIB,
    ...core,
    link,
    target_body_hash: bodyHash,
    writer_id: primary,
    writer_ids: preferAttribution(target, writers),
    signature: null,
    signed: false,
    live: false,
    names_differ: result === "pass",
    counts: "names",
    verifier_identity: VERIFIER_IDENTITY,
    verifier_ids_authenticated: false,
    name_scripts: nameScripts(partyId(verifier.value)),
    confusable_skeleton: false,
    cryptographically_bound: false,
    binding,
    note: VERIFY_NOTE,
  };
  return { ok: true, verification, writer_id: verifier.value };
}

function preferAttribution(receipt, writers) {
  const primary = primaryWriterId(receipt);
  if (!primary) return writers.slice();
  const rest = writers.filter((w) => !sameParty(w, primary));
  return [primary, ...rest];
}

export async function verifyIndependent(receipts) {
  const list = (receipts || []).filter(Boolean);
  const errors = [];
  const rows = [];
  const passes = new Map();
  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    const refusal = r.event === "refused" && r.payload && r.payload.refusal;
    if (refusal && refusal.rib === VERIFY_RIB) {
      const { hash, ...rest } = refusal;
      const again = await sha256Hex(canonicalize(rest));
      if (again !== hash) errors.push({ seq: r.seq, code: "REFUSAL-HASH-MISMATCH" }); // RIB072-REFUSAL-HASH
      if (refusal.writer_key !== partyId(refusal.writer_id)) errors.push({ seq: r.seq, code: "REFUSAL-WRITER-KEY" }); // RIB072-WRITER-KEY
      if (refusal.verifier_key !== partyId(refusal.verifier_id)) errors.push({ seq: r.seq, code: "REFUSAL-VERIFIER-ID" }); // RIB072-REFUSAL-VERIFIER
      const target = list.find((x) => x && x.hash === refusal.target_receipt_hash);
      if (target) { // RIB072-WRITER-KEYS
        const expect = preferAttribution(target, sealedWriterIds(target)).map((w) => partyId(w)).join(",");
        const got = Array.isArray(refusal.writer_keys) ? refusal.writer_keys.join(",") : null;
        if (!Array.isArray(refusal.writer_keys) || got !== expect) errors.push({ seq: r.seq, code: "REFUSAL-WRITER-KEY" });
      }
      continue;
    }
    if (r.event !== "verify") continue; // RIB072-EVENT
    const body = r.payload && r.payload.verification;
    if (!body || body.spec !== VERIFY_SPEC) { // RIB072-SPEC
      errors.push({ seq: r.seq, code: "VERIFY-SPEC" });
      rows.push({ seq: r.seq, target_receipt_hash: null, status: "unverified", counts: false });
      continue;
    }
    const core = {
      target_receipt_hash: body.target_receipt_hash,
      verifier_id: body.verifier_id,
      verifier_tier: body.verifier_tier,
      result: body.result,
      checked_at: body.checked_at,
    };
    const link = await sha256Hex(canonicalize(core));
    if (link !== body.link) errors.push({ seq: r.seq, code: "VERIFY-LINK" }); // RIB072-LINK
    if (!TIERS.has(body.verifier_tier)) errors.push({ seq: r.seq, code: "VERIFY-TIER" }); // RIB072-TIER-ROW
    const infoOk = body.signed === false && body.signature == null && body.cryptographically_bound === false && body.verifier_ids_authenticated === false && body.verifier_identity === VERIFIER_IDENTITY && body.counts === "names" && body.live === false && body.confusable_skeleton === false && body.names_differ === (body.result === "pass");
    if (!infoOk) errors.push({ seq: r.seq, code: "VERIFY-HASH-ONLY" }); // RIB072-HASH-ONLY
    const targetIndex = list.findIndex((x) => x && x.hash === body.target_receipt_hash);
    const target = targetIndex >= 0 && targetIndex < i ? list[targetIndex] : null; // RIB072-BEFORE
    let consistent = false;
    let writers = [];
    if (!target) {
      errors.push({ seq: r.seq, code: "VERIFY-TARGET-MISMATCH" });
    } else {
      writers = sealedWriterIds(target);
      const again = await receiptBodyHash(target);
      consistent = again === target.hash && again === body.target_body_hash && target.hash === body.target_receipt_hash;
      if (!consistent) errors.push({ seq: r.seq, code: "VERIFY-TARGET-MISMATCH" });
      const expected = consistent ? "pass" : "fail";
      if (body.result !== expected) errors.push({ seq: r.seq, code: "VERIFY-RESULT" }); // RIB072-RESULT
      if (!writers.length || matchesAnyWriter(body.verifier_id, writers)) errors.push({ seq: r.seq, code: SELF_CERTIFY_REFUSED }); // RIB072-SELF-ERROR
    }
    const self = matchesAnyWriter(body.verifier_id, writers);
    const independent = Boolean(target) && consistent && body.result === "pass" && writers.length > 0 && !self && link === body.link && TIERS.has(body.verifier_tier) && infoOk; // RIB072-NOT-SELF
    if (independent) {
      const bucket = passes.get(body.target_receipt_hash) || [];
      bucket.push({ verifier_id: body.verifier_id, result: "pass" });
      passes.set(body.target_receipt_hash, bucket);
    }
    rows.push({
      seq: r.seq,
      target_receipt_hash: body.target_receipt_hash,
      verifier_id: body.verifier_id,
      verifier_key: partyId(body.verifier_id),
      result: body.result,
      counts: independent,
      status: "unverified",
    });
  }
  const receiptStatus = list.map((rec) => {
    const writers = sealedWriterIds(rec);
    const n = countIndependent(passes.get(rec.hash) || [], writers);
    return {
      target_receipt_hash: rec.hash,
      seq: rec.seq,
      event: rec.event,
      writer_id: primaryWriterId(rec) || null,
      writer_ids: writers,
      verifiers: n,
      counts: "names",
      verifier_identity: VERIFIER_IDENTITY,
      verifier_ids_authenticated: false,
      status: verificationLabel(n),
    };
  });
  for (const row of rows) {
    const found = receiptStatus.find((s) => s.target_receipt_hash === row.target_receipt_hash);
    if (found) row.status = found.status;
  }
  return {
    spec: VERIFY_SPEC,
    rib: VERIFY_RIB,
    ok: errors.length === 0,
    live: false,
    signed: false,
    cryptographically_bound: false,
    counts: "names",
    verifier_identity: VERIFIER_IDENTITY,
    verifier_ids_authenticated: false,
    binding: verifierBinding(),
    receipts: receiptStatus,
    rows,
    errors,
    note: VERIFY_NOTE,
  };
}
