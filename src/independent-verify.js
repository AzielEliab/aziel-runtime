/**
 * RIB-072 / AZRT-INDEPENDENT-VERIFY-1.0 (idea from @SingulantChain).
 *
 * The worker that seals a receipt cannot certify it. A different name can
 * recompute the target and seal a verification receipt hash-linked to that
 * target. The verifier is compared with every sealed writer identity
 * (receipt.writer_id, receipt.agent_id, payload.writer_id, payload.agent_id,
 * intent.writer_id, attribution.agent_id). A caller-supplied writer_id does
 * not replace a sealed attribution.
 *
 * Names are folded with NFKC, default Unicode case fold, whitespace removal,
 * and default-ignorable stripping. That is not a confusable skeleton. A
 * Cyrillic letter stays a different name from the Latin letter it looks like.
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
  "Unicode default case fold after NFKC. Simple mappings use toLowerCase. Full folds that toLowerCase leaves unfinished are sharp s to ss and final sigma to sigma. This is not a TR39 confusable skeleton. Another script stays another name.";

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

/** Default case fold (status C+F). Not Turkish. Not a confusable skeleton. */
export function defaultCaseFold(value) {
  return String(value)
    .toLowerCase()
    .replace(/\u00df/g, "ss")
    .replace(/\u03c2/g, "\u03c3");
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
  const shown = raw.trim().slice(0, 128);
  const key = partyId(shown);
  if (!key || key.length > 80) return { ok: false };
  return { ok: true, value: shown, key };
}

function payloadOf(receipt) {
  return receipt && receipt.payload && typeof receipt.payload === "object" ? receipt.payload : {};
}

/**
 * Every sealed writer identity. A caller writer_id does not hide attribution.
 * Order is stable. Duplicates after case fold are dropped.
 */
export function sealedWriterIds(receipt) {
  if (!receipt || typeof receipt !== "object") return [];
  const payload = payloadOf(receipt);
  const intent = payload.intent && typeof payload.intent === "object" ? payload.intent : {};
  const attribution = payload.attribution && typeof payload.attribution === "object" ? payload.attribution : {};
  const intentAttribution = intent.attribution && typeof intent.attribution === "object" ? intent.attribution : {};
  const raw = [
    receipt.writer_id,
    receipt.agent_id,
    payload.writer_id,
    payload.agent_id,
    intent.writer_id,
    attribution.agent_id,
    intentAttribution.agent_id,
  ];
  const out = [];
  const seen = new Set();
  for (const c of raw) {
    const got = takePartyName(c);
    if (!got.ok || seen.has(got.key)) continue;
    seen.add(got.key);
    out.push(got.value);
  }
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

export function matchesAnyWriter(verifier, writers) {
  return (writers || []).some((w) => sameParty(verifier, w));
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
    if (matchesAnyWriter(row.verifier_id, list)) continue;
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
    verifier_id,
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
      const target = list.find((x) => x && x.hash === refusal.target_receipt_hash);
      if (target && Array.isArray(refusal.writer_keys)) {
        const expect = preferAttribution(target, sealedWriterIds(target)).map((w) => partyId(w)).join(",");
        const got = refusal.writer_keys.join(",");
        if (expect !== got) errors.push({ seq: r.seq, code: "REFUSAL-WRITER-KEY" });
      }
      continue;
    }
    const body = r.payload && r.payload.verification;
    if (r.event !== "verify" && !body) continue;
    if (!body || body.spec !== VERIFY_SPEC) {
      errors.push({ seq: r.seq, code: "VERIFY-LINK" });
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
    if (link !== body.link) errors.push({ seq: r.seq, code: "VERIFY-LINK" });
    if (!TIERS.has(body.verifier_tier)) errors.push({ seq: r.seq, code: "VERIFY-TIER" });
    if (body.signed !== false || body.signature != null || body.cryptographically_bound !== false || body.verifier_ids_authenticated !== false) {
      errors.push({ seq: r.seq, code: "VERIFY-HASH-ONLY" });
    }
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
      if (!writers.length || matchesAnyWriter(body.verifier_id, writers)) errors.push({ seq: r.seq, code: SELF_CERTIFY_REFUSED });
    }
    const self = matchesAnyWriter(body.verifier_id, writers);
    const independent = Boolean(target) && consistent && body.result === "pass" && writers.length > 0 && !self && link === body.link && TIERS.has(body.verifier_tier) && body.signed === false && body.signature == null && body.cryptographically_bound === false && body.verifier_ids_authenticated === false;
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
