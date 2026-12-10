/**
 * RIB-072 / AZRT-INDEPENDENT-VERIFY-1.0 (idea from @SingulantChain).
 *
 * The worker that seals a receipt cannot certify it. A different named verifier
 * recomputes the target and seals a verification receipt hash-linked to that
 * target. verifier_id and writer_id are compared after Unicode NFKC, case fold,
 * whitespace removal, and stripping default-ignorable characters, so an alias
 * cannot pass as someone else.
 *
 * A match is SELF-CERTIFY-REFUSED. The verification is not sealed. A refusal
 * receipt is. Status stays unverified until distinct independent verifiers
 * record a pass. A repeat from one verifier counts once. The writer's own
 * say-so never upgrades the status.
 *
 * verifier_id is a name. It is not bound to an Ed25519 key. A held receipt key,
 * when one is provisioned, covers the receipt hash only. No key is minted.
 * Not live. Tamper-evident and independently checked.
 * Author: Aziel Eliab.
 */
import { canonicalize, sha256Hex } from "./session-core.js";
import { validTimestamp } from "./aer1-receipt.js";
import { activeReceiptSigner } from "./receipt-signing.js";

export const VERIFY_SPEC = "AZRT-INDEPENDENT-VERIFY-1.0";
export const VERIFY_RIB = "RIB-072";
export const SELF_CERTIFY_REFUSED = "SELF-CERTIFY-REFUSED";
const TIERS = new Set(["open", "permissioned"]);
const HEX64 = /^[a-f0-9]{64}$/;

export const VERIFY_NOTE =
  "A verification receipt is hash-linked to its target. It is tamper-evident and independently checked. " +
  "Status is unverified until distinct independent verifiers pass, and a repeat from one verifier counts once. " +
  "The writer's own say-so does not upgrade it. verifier_id is a name. It is not bound to an Ed25519 key. " +
  "A held receipt key, when one is provisioned, covers the receipt hash only and does not bind verifier_id. " +
  "No key is minted. Not live.";

function fail(status, code, message, extra = {}) {
  return { ok: false, status, code, message, written: false, seal: false, live: false, ...extra };
}

/** NFKC, drop default-ignorable characters, drop whitespace, then case-fold. */
export function partyId(value) {
  if (value == null) return "";
  return String(value)
    .normalize("NFKC")
    .replace(/\p{Default_Ignorable_Code_Point}/gu, "")
    .replace(/\p{White_Space}/gu, "")
    .toLowerCase();
}

export function sameParty(a, b) {
  const left = partyId(a);
  const right = partyId(b);
  return left.length > 0 && left === right;
}

export function takePartyName(raw) {
  if (typeof raw !== "string") return { ok: false };
  const shown = raw.trim().slice(0, 128);
  const key = partyId(shown);
  if (!key || key.length > 80) return { ok: false };
  return { ok: true, value: shown, key };
}

export function writerIdOf(receipt) {
  if (!receipt || typeof receipt !== "object") return "";
  const payload = receipt.payload && typeof receipt.payload === "object" ? receipt.payload : {};
  const intent = payload.intent && typeof payload.intent === "object" ? payload.intent : {};
  const attribution = payload.attribution && typeof payload.attribution === "object" ? payload.attribution : {};
  const candidates = [receipt.writer_id, payload.writer_id, intent.writer_id, payload.agent_id, attribution.agent_id];
  for (const c of candidates) {
    const got = takePartyName(c);
    if (got.ok) return got.value;
  }
  return "";
}

export function verifierBinding(held = activeReceiptSigner()) {
  const keyHeld = Boolean(held && held.ok);
  return {
    cryptographically_bound: false,
    verifier_id_binding: "name",
    ed25519_verifier_path: false,
    receipt_hash_key_held: keyHeld,
    live: false,
    reason: keyHeld
      ? "A receipt hash key is held. It covers the receipt hash only. It does not bind verifier_id. No verifier Ed25519 path exists. No key is minted."
      : "No Ed25519 verifier path is held. verifier_id is a name. No key is minted.",
  };
}

export function verificationLabel(count) {
  const n = Number(count) || 0;
  return n > 0 ? `verified-by-${n}` : "unverified";
}

/** Distinct independent passes. The writer is never counted. One verifier key counts once. */
export function countIndependent(rows, writer) {
  const keys = new Set();
  for (const row of rows || []) {
    if (!row || row.result !== "pass") continue;
    if (sameParty(row.verifier_id, writer)) continue;
    const key = partyId(row.verifier_id);
    if (key) keys.add(key);
  }
  return keys.size;
}

export async function receiptBodyHash(receipt) {
  if (!receipt || typeof receipt !== "object") return null;
  const { hash: _hash, signature: _sig, ...unsigned } = receipt;
  return sha256Hex(canonicalize(unsigned));
}

async function refusalBody({ target_receipt_hash, verifier_id, writer_id, checked_at }) {
  const binding = verifierBinding();
  const body = {
    spec: "AZRT-REFUSAL-RECEIPT-1.0",
    rib: VERIFY_RIB,
    code: SELF_CERTIFY_REFUSED,
    kind: "refusal",
    target_receipt_hash,
    verifier_id,
    writer_id,
    verifier_key: partyId(verifier_id),
    writer_key: partyId(writer_id),
    checked_at,
    signature: null,
    signed: false,
    live: false,
    cryptographically_bound: false,
    binding,
    note: "The writer cannot certify this receipt. A refusal receipt is sealed. The verification is not. Tamper-evident. Not live.",
  };
  const hash = await sha256Hex(canonicalize(body));
  return { ...body, hash };
}

export async function planVerification(receipts, raw, nowIso) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail(400, "VERIFY-INVALID", "verification receipt must be an object");
  if (!validTimestamp(nowIso)) return fail(400, "VERIFY-INVALID", "checked_at is not a valid timestamp");
  const verifier = takePartyName(raw.verifier_id);
  if (!verifier.ok) return fail(400, "VERIFY-INVALID", "verifier_id must be a name of 1 to 80 characters after NFKC");
  const tier = typeof raw.verifier_tier === "string" ? raw.verifier_tier.trim().toLowerCase() : "";
  if (!TIERS.has(tier)) return fail(400, "VERIFY-TIER", "verifier_tier must be open or permissioned");
  const targetHash = typeof raw.target_receipt_hash === "string" ? raw.target_receipt_hash.toLowerCase() : "";
  if (!HEX64.test(targetHash)) return fail(400, "VERIFY-INVALID", "target_receipt_hash must be 64 hex characters");
  const list = receipts || [];
  const targetIndex = list.findIndex((r) => r && r.hash === targetHash);
  if (targetIndex < 0) return fail(409, "VERIFY-NO-TARGET", "no sealed receipt has that hash. Nothing was sealed.");
  const target = list[targetIndex];
  const writer = writerIdOf(target);
  if (!writer) {
    return fail(409, "VERIFY-WRITER-ABSENT", "This receipt has no sealed writer id. An independent check cannot be counted, and the writer's own say-so cannot upgrade it. Nothing was sealed.");
  }
  if (raw.writer_id != null && !sameParty(raw.writer_id, writer)) {
    return fail(400, "VERIFY-WRITER-MISMATCH", "writer_id is taken from the sealed target. A different name was not sealed. Nothing was sealed.");
  }
  if (sameParty(verifier.value, writer)) {
    const refusal = await refusalBody({
      target_receipt_hash: targetHash,
      verifier_id: verifier.value,
      writer_id: writer,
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
  const result = consistent ? "pass" : "fail";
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
    writer_id: writer,
    signature: null,
    signed: false,
    live: false,
    independently_checked: result === "pass",
    cryptographically_bound: false,
    binding,
    note: VERIFY_NOTE,
  };
  return { ok: true, verification, writer_id: verifier.value };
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
      if (again !== hash) errors.push({ seq: r.seq, code: "REFUSAL-HASH-MISMATCH" });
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
    if (body.signed !== false || body.signature != null || body.cryptographically_bound !== false) {
      errors.push({ seq: r.seq, code: "VERIFY-HASH-ONLY" });
    }
    const targetIndex = list.findIndex((x) => x && x.hash === body.target_receipt_hash);
    const target = targetIndex >= 0 && targetIndex < i ? list[targetIndex] : null;
    let consistent = false;
    let writer = "";
    if (!target) {
      errors.push({ seq: r.seq, code: "VERIFY-TARGET-MISMATCH" });
    } else {
      writer = writerIdOf(target);
      const again = await receiptBodyHash(target);
      consistent = again === target.hash && again === body.target_body_hash && target.hash === body.target_receipt_hash;
      if (!consistent) errors.push({ seq: r.seq, code: "VERIFY-TARGET-MISMATCH" });
      const expected = consistent ? "pass" : "fail";
      if (body.result !== expected) errors.push({ seq: r.seq, code: "VERIFY-RESULT" });
      if (!writer || sameParty(body.verifier_id, writer)) errors.push({ seq: r.seq, code: SELF_CERTIFY_REFUSED });
    }
    const independent = Boolean(target) && consistent && body.result === "pass" && writer && !sameParty(body.verifier_id, writer) && link === body.link && body.signed === false && body.signature == null && body.cryptographically_bound === false;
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
  const receiptStatus = list.map((r) => {
    const writer = writerIdOf(r);
    const n = countIndependent(passes.get(r.hash) || [], writer);
    return {
      target_receipt_hash: r.hash,
      seq: r.seq,
      event: r.event,
      writer_id: writer || null,
      verifiers: n,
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
    binding: verifierBinding(),
    receipts: receiptStatus,
    rows,
    errors,
    note: VERIFY_NOTE,
  };
}
