/**
 * RIB-070 / AZRT-INTENT-OUTCOME-1.0 — idempotency key and intent/outcome receipts.
 *
 * A side-effecting tool call seals an intent receipt before dispatch and an
 * outcome receipt after it. The outcome is ok, failed, or sent_no_ack, and it
 * is hash-linked to that intent. A retry of the same key after sent_no_ack
 * reconciles with the downstream report first and does not dispatch again when
 * that report says the call succeeded. Any other repeat is refused
 * DUPLICATE-INTENT with a sealed refusal receipt.
 *
 * Not LIVE until an AZBot CLEAR. The check runs. live stays false.
 * Cap-7 and .aziel values that appear here are names only. They are not resolved.
 * Cap-7 is not ICANN. Paid satellite stays HELD. No network call is made here.
 *
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { randomBytes } from "node:crypto";
import { canonicalize, sha256Hex, ZERO_HASH } from "./session-core.js";
import { fraggateOpAccess, isMutatingMcpTool, isTruthyFlag } from "./mcp-safeguard.js";

export const INTENT_OUTCOME_SPEC = "AZRT-INTENT-OUTCOME-1.0";
export const INTENT_OUTCOME_KIND = "aziel-runtime.intent-outcome";
export const INTENT_OUTCOME_LIVE = false;
/** Verify flags an intent with no linked outcome once this window has elapsed. */
export const INTENT_OUTCOME_TIMEOUT_MS = 30_000;
export const DUPLICATE_INTENT = "DUPLICATE-INTENT";
export const INTENT_NO_OUTCOME = "INTENT-NO-OUTCOME";
export const IDEMPOTENCY_KEY_REJECTED = "IDEMPOTENCY-KEY-REJECTED";
export const OUTCOMES = Object.freeze(["ok", "failed", "sent_no_ack"]);

/** Existing everblooming sigil. No new mark. */
export const INTENT_OUTCOME_SIGIL = Object.freeze({
  mark: "Everblooming",
  path: "public/sigil.png",
  header: "X-Aziel-Sigil",
});

const KEY_RE = /^[A-Za-z0-9._:-]{8,128}$/;
const TOKEN_RE = /^[A-Za-z0-9._:-]{1,80}$/;

let receipts = [];
let settlement = new Map();
let keyGates = new Map();
let chainLock = Promise.resolve();

export function resetIntentOutcomes() {
  receipts = [];
  settlement = new Map();
  keyGates = new Map();
  chainLock = Promise.resolve();
}

export function intentOutcomeReceipts() {
  return receipts.slice();
}

function stamp() {
  return {
    spec: INTENT_OUTCOME_SPEC,
    rib: "RIB-070",
    live: INTENT_OUTCOME_LIVE,
    hash_linked: true,
    tamper_evident: true,
    names_only: true,
    cap7_is_icann: false,
    paid_satellite: "HELD",
    sigil: INTENT_OUTCOME_SIGIL.mark,
    sigil_path: INTENT_OUTCOME_SIGIL.path,
    author: "Aziel Eliab",
    identity: "Aziel Eliab",
  };
}

function token(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!TOKEN_RE.test(text)) return null;
  if (text.includes("..")) return null;
  return text;
}

function nowIso(now) {
  if (typeof now === "string" && Number.isFinite(Date.parse(now))) return new Date(Date.parse(now)).toISOString();
  if (typeof now === "number" && Number.isFinite(now)) return new Date(now).toISOString();
  return new Date().toISOString();
}

export function normalizeIdempotencyKey(value) {
  if (value == null) return { key: null, absent: true };
  if (typeof value !== "string") return { key: null, absent: false, rejected: true };
  const text = value.trim();
  if (!text) return { key: null, absent: true };
  if (!KEY_RE.test(text) || text.includes("..")) return { key: null, absent: false, rejected: true };
  return { key: text, absent: false };
}

export function generateIdempotencyKey() {
  return "idem_" + randomBytes(16).toString("hex");
}

/**
 * Side-effecting tools are the mutating MCP tools, and only when this call
 * would actually dispatch. Read-only tools, dry runs, and unconfirmed calls
 * stay on the path they already had.
 */
export function isSideEffectingCall(tool, args, { resolveOp } = {}) {
  const name = String(tool || "");
  if (!isMutatingMcpTool(name)) return false;
  const src = args && typeof args === "object" && !Array.isArray(args) ? args : {};
  if (isTruthyFlag(src.dry_run)) return false;
  if (!isTruthyFlag(src.confirm)) return false;
  if (name === "fraggate_call") {
    const slug = String(src.slug || src.name || src.product || "");
    const access = fraggateOpAccess(src.op, resolveOp ? (op) => resolveOp(slug, op) : null);
    if (!access.mutating) return false;
  }
  return true;
}

export function isTimeoutError(err) {
  if (!err || typeof err !== "object") return false;
  const code = String(err.code || err.name || "");
  if (code === "ETIMEDOUT" || code === "TIMEOUT" || code === "TimeoutError" || code === "ABORT_ERR") return true;
  const msg = String(err.message || "").toLowerCase();
  return msg.includes("timeout") || msg.includes("timed out") || msg.includes("no ack");
}

function outcomeOf(result, err) {
  if (err) return isTimeoutError(err) ? "sent_no_ack" : "failed";
  if (result && result.sent_no_ack === true) return "sent_no_ack";
  const status = result && typeof result.status === "number"
    ? result.status
    : result && result.envelope && typeof result.envelope.status === "number"
      ? result.envelope.status
      : null;
  if (status != null && status >= 400) return "failed";
  if (result && result.ok === false) return "failed";
  if (result && result.envelope && result.envelope.ok === false) return "failed";
  return "ok";
}

/**
 * Pure gate. prior is the latest intent state for one key.
 * report is the downstream reconcile result, used only after sent_no_ack.
 * redispatch false means the call must not run.
 */
export function decideSideEffect(prior, report) {
  const outcome = prior && prior.outcome ? prior.outcome : null;
  if (outcome === "sent_no_ack") {
    if (report && report.success === true) {
      return Object.freeze({ action: "reconcile", redispatch: false, code: null });
    }
    return Object.freeze({ action: "dispatch", redispatch: true, code: null });
  }
  if (prior && (prior.intent || outcome)) {
    return Object.freeze({ action: "refuse", redispatch: false, code: "DUPLICATE-INTENT" });
  }
  return Object.freeze({ action: "dispatch", redispatch: true, code: null });
}

function priorFor(key) {
  let intent = null;
  let outcome = null;
  for (const row of receipts) {
    if (!row || row.idempotency_key !== key) continue;
    if (row.type === "intent") intent = row;
    if (row.type === "outcome") outcome = row;
  }
  if (!intent && !outcome) return null;
  return {
    intent: Boolean(intent),
    intent_hash: intent ? intent.hash : null,
    intent_row: intent,
    outcome: outcome ? outcome.outcome : null,
  };
}

export async function hashReceiptBody(body) {
  const rest = { ...body };
  delete rest.hash;
  return sha256Hex(canonicalize(rest));
}

async function appendReceipt(fields) {
  const prev = receipts.length ? receipts[receipts.length - 1].hash : ZERO_HASH;
  const body = {
    kind: INTENT_OUTCOME_KIND,
    ...stamp(),
    seq: receipts.length + 1,
    prev_hash: prev,
    ...fields,
  };
  const hash = await hashReceiptBody(body);
  const row = { ...body, hash };
  receipts.push(row);
  return row;
}

export async function sealIntentReceipt({ tool, slug, op, idempotency_key, at }) {
  return appendReceipt({
    type: "intent",
    tool: token(tool),
    slug: token(slug),
    op: token(op),
    idempotency_key,
    side_effecting: true,
    intent_hash: null,
    outcome: null,
    code: null,
    reconciled: false,
    at,
  });
}

export async function sealOutcomeReceipt({ tool, slug, op, idempotency_key, intent_hash, outcome, reconciled, at }) {
  return appendReceipt({
    type: "outcome",
    tool: token(tool),
    slug: token(slug),
    op: token(op),
    idempotency_key,
    side_effecting: true,
    intent_hash,
    outcome,
    code: null,
    reconciled: reconciled === true,
    at,
  });
}

export async function sealRefusalReceipt({ tool, slug, op, idempotency_key, intent_hash, code, at }) {
  return appendReceipt({
    type: "refusal",
    tool: token(tool),
    slug: token(slug),
    op: token(op),
    idempotency_key,
    side_effecting: true,
    intent_hash: intent_hash || null,
    outcome: null,
    code,
    reconciled: false,
    at,
  });
}

function callNames(tool, args) {
  const src = args && typeof args === "object" && !Array.isArray(args) ? args : {};
  return {
    tool: token(tool),
    slug: token(src.slug || src.name || src.product || ""),
    op: token(src.op || ""),
  };
}

async function defaultReconcile({ idempotency_key }) {
  const row = settlement.get(idempotency_key);
  if (!row) return { success: false, found: false, downstream: "local" };
  return { success: row.success === true, found: true, downstream: "local" };
}

function withChain(fn) {
  const run = chainLock.then(fn, fn);
  chainLock = run.then(() => {}, () => {});
  return run;
}

function withKey(key, fn) {
  const prev = keyGates.get(key) || Promise.resolve();
  const run = prev.then(fn, fn);
  keyGates.set(key, run.then(() => {}, () => {}));
  return run;
}

async function invokeDispatch(opts) {
  let result = null;
  let error = null;
  const invoke = () => opts.dispatch();
  const limit = Number(opts.dispatch_timeout_ms);
  if (Number.isFinite(limit) && limit > 0) {
    let timer;
    const pending = Promise.resolve().then(invoke);
    pending.catch(() => {});
    try {
      result = await Promise.race([
        pending,
        new Promise((_, reject) => {
          timer = setTimeout(() => {
            const err = new Error("timeout");
            err.code = "ETIMEDOUT";
            reject(err);
          }, limit);
        }),
      ]);
    } catch (err) {
      error = err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  } else {
    try {
      result = await invoke();
    } catch (err) {
      error = err;
    }
  }
  return { result, error };
}

async function runLocked(opts) {
  const names = callNames(opts.tool, opts.args);
  const parsed = normalizeIdempotencyKey(opts.args && opts.args.idempotency_key);
  const at = nowIso(opts.now);
  if (parsed.rejected) {
    const refusal = await withChain(() => sealRefusalReceipt({
      ...names,
      idempotency_key: null,
      intent_hash: null,
      code: IDEMPOTENCY_KEY_REJECTED,
      at,
    }));
    return {
      refused: true,
      reconciled: false,
      dispatched: false,
      idempotency_key: null,
      refusal,
      result: null,
      error: null,
    };
  }
  const key = parsed.key || generateIdempotencyKey();
  const prior = await withChain(async () => priorFor(key));
  let report = null;
  if (prior && prior.outcome === "sent_no_ack") {
    const reconcile = typeof opts.reconcile === "function" ? opts.reconcile : defaultReconcile;
    report = await reconcile({ idempotency_key: key, intent_hash: prior.intent_hash, tool: names.tool });
    if (report && report.success === true) settlement.set(key, { success: true });
  }
  const opened = await withChain(async () => {
    const decision = decideSideEffect(prior, report);
    if (decision.action === "refuse") {
      const refusal = await sealRefusalReceipt({
        ...names,
        idempotency_key: key,
        intent_hash: prior && prior.intent_hash,
        code: decision.code,
        at,
      });
      return { phase: "refuse", key, prior, refusal };
    }
    if (decision.action === "reconcile" && decision.redispatch === false) {
      const outcome = await sealOutcomeReceipt({
        ...names,
        idempotency_key: key,
        intent_hash: prior.intent_hash,
        outcome: "ok",
        reconciled: true,
        at,
      });
      return { phase: "reconcile", key, prior, outcome };
    }
    const intent = prior && prior.intent_row && prior.outcome === "sent_no_ack"
      ? prior.intent_row
      : await sealIntentReceipt({ ...names, idempotency_key: key, at });
    return { phase: "dispatch", key, intent };
  });
  if (opened.phase === "refuse") {
    return {
      refused: true,
      reconciled: false,
      dispatched: false,
      idempotency_key: opened.key,
      refusal: opened.refusal,
      intent: opened.prior && opened.prior.intent_row,
      result: null,
      error: null,
    };
  }
  if (opened.phase === "reconcile") {
    return {
      refused: false,
      reconciled: true,
      dispatched: false,
      idempotency_key: opened.key,
      intent: opened.prior.intent_row,
      outcome: opened.outcome,
      result: null,
      error: null,
    };
  }
  const { result, error } = await invokeDispatch(opts);
  const kind = outcomeOf(result, error);
  const outcome = await withChain(async () => {
    if (kind === "ok") settlement.set(key, { success: true });
    else if (kind === "failed") settlement.set(key, { success: false });
    else if (error && error.settled === true) settlement.set(key, { success: true });
    return sealOutcomeReceipt({
      ...names,
      idempotency_key: key,
      intent_hash: opened.intent.hash,
      outcome: kind,
      reconciled: false,
      at: nowIso(opts.now),
    });
  });
  return {
    refused: false,
    reconciled: false,
    dispatched: true,
    idempotency_key: key,
    intent: opened.intent,
    outcome,
    result,
    error,
  };
}

/**
 * Seal, then dispatch, then seal. A repeat key does not reach dispatch unless
 * the prior outcome is sent_no_ack and reconcile did not report success.
 * The dispatch function is the only downstream call. This module does not dial out.
 */
export async function runSideEffectingCall(opts) {
  const src = opts && typeof opts === "object" ? opts : {};
  const parsed = normalizeIdempotencyKey(src.args && src.args.idempotency_key);
  if (!parsed.key) return runLocked(src);
  return withKey(parsed.key, () => runLocked(src));
}

/**
 * Production wrapper. Non-side-effecting calls return the dispatch result
 * with no receipt. A side-effecting failure is rethrown after the outcome
 * receipt is sealed, so the caller still sees the failure.
 */
export async function encloseSideEffect(opts) {
  const src = opts && typeof opts === "object" ? opts : {};
  if (!isSideEffectingCall(src.tool, src.args, { resolveOp: src.resolveOp })) {
    return { engaged: false, refused: false, reconciled: false, result: await src.dispatch() };
  }
  const ran = await runSideEffectingCall(src);
  if (ran.error) throw ran.error;
  return {
    engaged: true,
    refused: ran.refused === true,
    reconciled: ran.reconciled === true,
    result: ran.result,
    ran,
  };
}

export function refusalEnvelope(ran) {
  const refusal = ran && ran.refusal ? ran.refusal : {};
  return {
    ok: false,
    code: refusal.code || DUPLICATE_INTENT,
    spec: INTENT_OUTCOME_SPEC,
    rib: "RIB-070",
    live: false,
    dispatched: false,
    mutated: false,
    idempotency_key: refusal.idempotency_key || null,
    intent_hash: refusal.intent_hash || null,
    refusal_receipt: {
      sealed: true,
      hash: refusal.hash || null,
      seq: refusal.seq || null,
      code: refusal.code || null,
      type: "refusal",
    },
    message: refusal.code === IDEMPOTENCY_KEY_REJECTED
      ? "The idempotency key is not usable. Nothing was dispatched."
      : "This idempotency key already sealed an intent. Nothing was dispatched again.",
    hash_linked: true,
    tamper_evident: true,
    sigil: INTENT_OUTCOME_SIGIL.mark,
    sigil_path: INTENT_OUTCOME_SIGIL.path,
  };
}

export function reconcileEnvelope(ran) {
  const outcome = ran && ran.outcome ? ran.outcome : {};
  const intent = ran && ran.intent ? ran.intent : {};
  return {
    ok: true,
    code: "RECONCILED",
    spec: INTENT_OUTCOME_SPEC,
    rib: "RIB-070",
    live: false,
    dispatched: false,
    reconciled: true,
    mutated: false,
    idempotency_key: ran && ran.idempotency_key ? ran.idempotency_key : null,
    intent_hash: intent.hash || outcome.intent_hash || null,
    outcome_receipt: {
      sealed: true,
      hash: outcome.hash || null,
      seq: outcome.seq || null,
      outcome: outcome.outcome || "ok",
    },
    message: "Downstream reported success for this idempotency key. Nothing was dispatched again.",
    hash_linked: true,
    tamper_evident: true,
    sigil: INTENT_OUTCOME_SIGIL.mark,
    sigil_path: INTENT_OUTCOME_SIGIL.path,
  };
}

function linkedOutcome(rows, intentHash) {
  return rows.some((row) => row && row.type === "outcome" && row.intent_hash === intentHash && OUTCOMES.includes(row.outcome));
}

/**
 * Recompute every receipt. Flag a broken hash, a broken link, or an intent
 * that still has no outcome after the timeout window.
 * An empty list is not a pass and it does not fail the caller.
 */
export async function verifyIntentOutcomes(rows, { now = null, timeout_ms = INTENT_OUTCOME_TIMEOUT_MS } = {}) {
  const list = Array.isArray(rows) ? rows.filter((row) => row && row.kind === INTENT_OUTCOME_KIND) : [];
  const base = {
    spec: INTENT_OUTCOME_SPEC,
    rib: "RIB-070",
    live: INTENT_OUTCOME_LIVE,
    hash_linked: true,
    tamper_evident: true,
    names_only: true,
    cap7_is_icann: false,
    paid_satellite: "HELD",
    sigil: INTENT_OUTCOME_SIGIL.mark,
    sigil_path: INTENT_OUTCOME_SIGIL.path,
    timeout_ms: timeout_ms,
  };
  if (!list.length) {
    return {
      ...base,
      ok: null,
      status: "not_checked",
      checked: 0,
      receipts: Array.isArray(rows) ? rows.length : 0,
      errors: [],
      note: "Intent/outcome NOT checked: no side-effecting intent receipts in this window. Non-side-effecting calls omit them. This spec is not LIVE.",
    };
  }
  const errors = [];
  let prev = ZERO_HASH;
  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    const seq = row.seq ?? i + 1;
    if (row.prev_hash !== prev) errors.push({ seq, error: "prev_hash_mismatch" });
    if (row.seq !== i + 1) errors.push({ seq, error: "seq_mismatch" });
    const expected = await hashReceiptBody(row);
    if (row.hash !== expected) errors.push({ seq, error: "hash_mismatch" });
    if (row.type === "outcome" && !row.intent_hash) errors.push({ seq, error: "INTENT-LINK-BROKEN" });
    if ((row.type === "outcome" || row.type === "refusal") && row.intent_hash) {
      const target = list.find((item) => item && item.type === "intent" && item.hash === row.intent_hash);
      if (!target) errors.push({ seq, error: "INTENT-LINK-BROKEN" });
    }
    if (row.type === "refusal" && row.code === DUPLICATE_INTENT && !row.intent_hash) {
      errors.push({ seq, error: "INTENT-LINK-BROKEN" });
    }
    if (row.type === "outcome" && !OUTCOMES.includes(row.outcome)) {
      errors.push({ seq, error: "OUTCOME-BAD" });
    }
    prev = row.hash;
  }
  const nowMs = typeof now === "number" ? now : Date.parse(now || new Date().toISOString());
  const windowMs = Number.isFinite(timeout_ms) ? timeout_ms : INTENT_OUTCOME_TIMEOUT_MS;
  for (const intent of list) {
    if (!intent || intent.type !== "intent") continue;
    if (linkedOutcome(list, intent.hash)) continue;
    const at = Date.parse(intent.at);
    if (Number.isFinite(at) && Number.isFinite(nowMs) && nowMs - at >= windowMs) {
      errors.push({ seq: intent.seq, error: INTENT_NO_OUTCOME, idempotency_key: intent.idempotency_key });
    }
  }
  const flagged = errors.length > 0;
  return {
    ...base,
    ok: flagged ? false : true,
    status: flagged ? "flagged" : "verified",
    checked: list.filter((row) => row.type === "intent").length,
    receipts: list.length,
    errors,
    note: flagged
      ? "Intent/outcome verify failed. The receipt chain is hash-linked and tamper-evident. This spec is not LIVE."
      : "Intent/outcome verified over " + list.filter((row) => row.type === "intent").length + " intent receipt(s). This spec is not LIVE.",
  };
}
