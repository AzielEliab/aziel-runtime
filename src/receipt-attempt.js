/**
 * Attempt linkage for new receipts.
 *
 * Groups several attempts under one logical request. Each attempt is its own
 * receipt. parent_receipt_id points at the prior attempt's receipt hash.
 * FragGate ledger prev stays call-order only — it is not the retry parent.
 *
 * Additive on new receipts. Receipts sealed without these fields keep the
 * previous canonical body. This is not a court filing and not a forensic finding.
 *
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 * SPDX-License-Identifier: Apache-2.0
 */

export const ATTEMPT_FIELDS = Object.freeze([
  "request_id",
  "attempt_n",
  "parent_receipt_id",
  "correlation_id",
]);

export const OUTCOMES = Object.freeze(["retry", "failed", "completed"]);

const ID_RE = /^[A-Za-z0-9_.:-]{1,128}$/;

export function newRequestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return "req_" + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function sourcesOf(input) {
  const sources = [];
  if (!input || typeof input !== "object") return sources;
  sources.push(input);
  if (input.attempt_link && typeof input.attempt_link === "object") sources.push(input.attempt_link);
  if (input.attempt && typeof input.attempt === "object") sources.push(input.attempt);
  if (input.context && typeof input.context === "object") sources.push(input.context);
  if (input.payload && typeof input.payload === "object") sources.push(input.payload);
  return sources;
}

function hasOwn(sources, key) {
  return sources.some(
    (src) => src && typeof src === "object" && Object.prototype.hasOwnProperty.call(src, key) && src[key] !== undefined,
  );
}

function first(sources, key) {
  for (const src of sources) {
    if (!src || typeof src !== "object") continue;
    if (!Object.prototype.hasOwnProperty.call(src, key)) continue;
    if (src[key] === undefined) continue;
    return src[key];
  }
  return undefined;
}

/**
 * Normalize caller attempt fields.
 * generate:true mints request_id when the caller omitted one.
 * Does not look up prior receipts — callers that have a chain pass parent_receipt_id
 * or use linkSessionAttempt.
 */
export function normalizeAttemptLink(input, opts = {}) {
  const sources = sourcesOf(input);
  const attemptSupplied = hasOwn(sources, "attempt_n");
  const parentSupplied = hasOwn(sources, "parent_receipt_id");
  const correlationSupplied = hasOwn(sources, "correlation_id");
  const outcomeSupplied = hasOwn(sources, "outcome");
  const requestSupplied = hasOwn(sources, "request_id");

  let request_id = null;
  if (requestSupplied) {
    const raw = first(sources, "request_id");
    request_id = raw == null || raw === "" ? "" : String(raw).trim();
  }
  if (!request_id) {
    if (requestSupplied) {
      return { ok: false, error: "request_id must be 1-128 chars [A-Za-z0-9_.:-]", status: 400 };
    }
    request_id = opts.generate === false ? null : newRequestId();
  }
  if (request_id && !ID_RE.test(request_id)) {
    return { ok: false, error: "request_id must be 1-128 chars [A-Za-z0-9_.:-]", status: 400 };
  }

  let attempt_n = 1;
  if (attemptSupplied) {
    const raw = first(sources, "attempt_n");
    if (raw == null || raw === "") {
      attempt_n = 1;
    } else {
      const n = typeof raw === "number" ? raw : Number(raw);
      if (!Number.isInteger(n) || n < 1 || n > 100000) {
        return { ok: false, error: "attempt_n must be an integer >= 1", status: 400 };
      }
      attempt_n = n;
    }
  }

  let parent_receipt_id = null;
  if (parentSupplied) {
    const raw = first(sources, "parent_receipt_id");
    if (raw != null && raw !== "") {
      parent_receipt_id = String(raw).trim();
      if (!ID_RE.test(parent_receipt_id)) {
        return { ok: false, error: "parent_receipt_id must be a prior receipt hash or id", status: 400 };
      }
    }
  }
  if (parent_receipt_id != null && attempt_n === 1) {
    return { ok: false, error: "attempt_n 1 cannot carry a parent_receipt_id", status: 400 };
  }

  let correlation_id = null;
  if (correlationSupplied) {
    const raw = first(sources, "correlation_id");
    if (raw != null && raw !== "") {
      correlation_id = String(raw).trim();
      if (!ID_RE.test(correlation_id)) {
        return { ok: false, error: "correlation_id must be 1-128 chars [A-Za-z0-9_.:-]", status: 400 };
      }
    }
  }

  let outcome = opts.defaultOutcome || "completed";
  if (outcomeSupplied) {
    const raw = first(sources, "outcome");
    if (raw != null && raw !== "") {
      outcome = String(raw).trim().toLowerCase();
      if (!OUTCOMES.includes(outcome)) {
        return { ok: false, error: "outcome must be retry, failed, or completed", status: 400 };
      }
    }
  }

  return {
    ok: true,
    linked: true,
    request_id,
    attempt_n,
    parent_receipt_id,
    correlation_id,
    outcome,
    request_supplied: requestSupplied,
    attempt_supplied: attemptSupplied,
    parent_supplied: parentSupplied,
    correlation_supplied: correlationSupplied,
    outcome_supplied: outcomeSupplied,
  };
}

export function priorAttemptReceipt(receipts, requestId) {
  if (!requestId) return null;
  const list = Array.isArray(receipts) ? receipts : [];
  for (let i = list.length - 1; i >= 0; i--) {
    const rec = list[i];
    if (rec && rec.request_id === requestId) return rec;
  }
  return null;
}

const ATTEMPT_INDEX_CAP = 512;
const attemptIndex = new Map();

export function resetAttemptIndex() {
  attemptIndex.clear();
}

const ATTEMPT_DURABLE_PREFIX = "fraggate:attempt:";
const ATTEMPT_DURABLE_TTL = 6 * 60 * 60;
const PARENT_HASH_RE = /^[0-9a-f]{64}$/i;

function durableAttemptStore(env) {
  const kv = env && typeof env === "object" ? env.USES : null;
  return kv && typeof kv.get === "function" && typeof kv.put === "function" ? kv : null;
}

function pushAttempt(index, requestId, entry) {
  let list = index.get(requestId);
  if (!list) {
    if (index.size >= ATTEMPT_INDEX_CAP) {
      const oldest = index.keys().next().value;
      if (oldest !== undefined) index.delete(oldest);
    }
    list = [];
    index.set(requestId, list);
  }
  list.push(entry);
  if (list.length > 64) list.shift();
  return list;
}

/**
 * Record one attempt's own receipt ids (never the FragGate ledger tip, which is call order only).
 * An attempt that minted no receipt is still recorded, with no ids, so it cannot parent a retry.
 * Mirrored to the durable RUNTIME_KV store when the request env binds one, so a retry that lands
 * on another isolate can still be checked.
 */
export async function recordAttemptReceipt(requestId, attemptN, receiptIds, env = null, meta = {}) {
  if (!requestId || !Number.isInteger(attemptN) || attemptN < 1) return;
  const ids = new Set((Array.isArray(receiptIds) ? receiptIds : [receiptIds]).filter((x) => typeof x === "string" && x.length > 0));
  const entry = { attempt_n: attemptN, ids, ok: meta && meta.ok === false ? false : true };
  pushAttempt(attemptIndex, requestId, entry);
  const kv = durableAttemptStore(env);
  if (!kv) return;
  try {
    const key = ATTEMPT_DURABLE_PREFIX + requestId;
    const prior = parseDurableAttempts(await kv.get(key));
    prior.push({ attempt_n: attemptN, ids: [...ids], ok: entry.ok });
    await kv.put(key, JSON.stringify(prior.slice(-64)), { expirationTtl: ATTEMPT_DURABLE_TTL });
  } catch {
    // Durable mirror is best effort; the in-isolate index still applies.
  }
}

function parseDurableAttempts(raw) {
  if (raw == null) return [];
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e) => e && Number.isInteger(e.attempt_n))
      .map((e) => ({ attempt_n: e.attempt_n, ids: Array.isArray(e.ids) ? e.ids.filter((x) => typeof x === "string") : [], ok: e.ok !== false }));
  } catch {
    return [];
  }
}

function checkAgainstList(list, attempt) {
  const parent = attempt.parent_receipt_id;
  if (list.some((e) => e.attempt_n === attempt.attempt_n)) {
    return { ok: false, error: "attempt_n " + attempt.attempt_n + " is already recorded for this request_id", status: 400 };
  }
  let matched = null;
  for (let i = list.length - 1; i >= 0; i--) {
    const ids = list[i].ids;
    const has = ids instanceof Set ? ids.has(parent) : ids.includes(parent);
    if (has) {
      matched = list[i];
      break;
    }
  }
  if (!matched) {
    return { ok: false, error: "parent_receipt_id does not match a recorded prior attempt for this request_id", status: 400 };
  }
  if (matched.ok === false) {
    return { ok: false, error: "parent_receipt_id names a refused attempt, which minted no receipt", status: 400 };
  }
  if (attempt.attempt_n !== matched.attempt_n + 1) {
    return { ok: false, error: "attempt_n must be " + (matched.attempt_n + 1) + " for this parent_receipt_id", status: 400 };
  }
  return { ok: true, prior: matched };
}

/**
 * AUD-043: parent_receipt_id must name the prior attempt's receipt for the same request_id.
 * 1. A supplied parent on attempt_n > 1 must be a 64-hex receipt hash and not the request_id.
 * 2. If this isolate recorded the request_id, the parent is checked against that record.
 * 3. Otherwise the durable attempt mirror is checked when the env binds one and holds the request_id.
 * 4. If neither knows the request_id (unseen request_id, cold isolate with no durable mirror, a
 *    durable read that throws, or a missing / corrupt durable record), the parent is unproven, so
 *    the retry is refused (fail closed). A valid retry from another isolate still passes when the
 *    durable mirror recorded its prior attempt.
 */
export async function verifyParentAttempt(attempt, env = null) {
  if (!attempt) return { ok: true };
  if (attempt.parent_receipt_id == null) {
    if (attempt.attempt_n > 1 && attempt.parent_supplied) {
      return { ok: false, error: "attempt_n > 1 requires a parent_receipt_id", status: 400 };
    }
    return { ok: true };
  }
  if (attempt.attempt_n === 1) {
    return { ok: false, error: "attempt_n 1 cannot carry a parent_receipt_id", status: 400 };
  }
  const parent = String(attempt.parent_receipt_id);
  if (!PARENT_HASH_RE.test(parent)) {
    return { ok: false, error: "parent_receipt_id must be a prior receipt hash (64 hex)", status: 400 };
  }
  if (parent === attempt.request_id) {
    return { ok: false, error: "parent_receipt_id cannot equal request_id", status: 400 };
  }
  const local = attemptIndex.get(attempt.request_id);
  if (local && local.length) return checkAgainstList(local, attempt);
  const kv = durableAttemptStore(env);
  if (kv) {
    let rows = [];
    try {
      rows = parseDurableAttempts(await kv.get(ATTEMPT_DURABLE_PREFIX + attempt.request_id));
    } catch {
      rows = [];
    }
    if (rows.length) return { ...checkAgainstList(rows, attempt), durable: true };
  }
  return {
    ok: false,
    error: "parent_receipt_id does not match a recorded prior attempt for this request_id",
    status: 400,
    unproven: true,
  };
}

/** Fill omitted attempt_n / parent_receipt_id from the latest session receipt with the same request_id. */
export function linkSessionAttempt(session, explicit = {}, opts = {}) {
  const norm = normalizeAttemptLink(explicit, {
    generate: opts.generate !== false,
    defaultOutcome: opts.defaultOutcome || "completed",
  });
  if (!norm.ok) return norm;
  const receipts = Array.isArray(session && session.receipts) ? session.receipts : [];
  if (norm.parent_supplied && norm.parent_receipt_id != null) {
    const matched = receipts.find((r) => r && r.request_id === norm.request_id && r.hash === norm.parent_receipt_id);
    if (!matched) {
      return { ok: false, error: "parent_receipt_id does not match a prior session receipt for this request_id", status: 400 };
    }
    const prevN = Number(matched.attempt_n);
    const expectedN = Number.isInteger(prevN) && prevN >= 1 ? prevN + 1 : 2;
    if (norm.attempt_supplied && norm.attempt_n !== expectedN) {
      return { ok: false, error: `attempt_n must be ${expectedN} for this parent_receipt_id`, status: 400 };
    }
    norm.attempt_n = expectedN;
    return norm;
  }
  const prior = priorAttemptReceipt(receipts, norm.request_id);
  if (prior && !norm.attempt_supplied) {
    const prevN = Number(prior.attempt_n);
    norm.attempt_n = Number.isInteger(prevN) && prevN >= 1 ? prevN + 1 : 2;
  }
  if (prior && !norm.parent_supplied) {
    norm.parent_receipt_id = prior.hash || null;
  }
  return norm;
}

export function attemptLinkView(link) {
  if (!link || link.ok === false || !link.request_id) return null;
  return {
    request_id: link.request_id,
    attempt_n: link.attempt_n,
    parent_receipt_id: link.parent_receipt_id == null ? null : link.parent_receipt_id,
    correlation_id: link.correlation_id == null ? null : link.correlation_id,
    outcome: link.outcome || "completed",
    hash_covers_attempt: true,
    parent_is_prior_attempt_receipt: true,
    ledger_prev_is_call_order_only: true,
    ledger_prev_is_retry_parent: false,
    forensic_claim: false,
    court_filing: false,
  };
}

export function attachAttemptEnvelope(envelope, link) {
  if (!envelope || typeof envelope !== "object") return envelope;
  const view = attemptLinkView(link);
  if (!view) return envelope;
  envelope.request_id = view.request_id;
  envelope.attempt_n = view.attempt_n;
  envelope.parent_receipt_id = view.parent_receipt_id;
  envelope.correlation_id = view.correlation_id;
  envelope.outcome = view.outcome;
  envelope.attempt = view;
  envelope.ledger_prev_is_call_order_only = true;
  envelope.ledger_prev_is_retry_parent = false;
  if (envelope.ledger_tip && typeof envelope.ledger_tip === "object") {
    envelope.ledger_tip.prev_role = "call-order";
    envelope.ledger_tip.prev_is_retry_parent = false;
  }
  return envelope;
}

/** Fields safe to copy onto an ACT event. Omitted when the caller did not send them. */
export function actEventAttempt(meta) {
  const src = meta && typeof meta === "object" ? meta : {};
  const linked =
    hasOwn([src], "request_id") ||
    hasOwn([src], "attempt_n") ||
    hasOwn([src], "parent_receipt_id") ||
    hasOwn([src], "correlation_id") ||
    hasOwn([src], "outcome");
  if (!linked) return null;
  const norm = normalizeAttemptLink(src, { generate: false, defaultOutcome: src.outcome || "completed" });
  if (!norm.ok) return { error: norm.error };
  if (!norm.request_id && !norm.attempt_supplied && !norm.parent_supplied && !norm.correlation_id && !norm.outcome_supplied) {
    return null;
  }
  const event = {};
  if (norm.request_id) event.request_id = norm.request_id;
  if (norm.attempt_supplied || norm.request_id) event.attempt_n = norm.attempt_n;
  if (norm.parent_supplied || norm.request_id || norm.attempt_supplied) {
    event.parent_receipt_id = norm.parent_receipt_id;
  }
  if (norm.correlation_id) event.correlation_id = norm.correlation_id;
  if (norm.outcome_supplied || norm.request_id) event.outcome = norm.outcome;
  return event;
}
