/**
 * RIB-070 / AZRT-INTENT-OUTCOME-1.0 — idempotency key and intent/outcome receipts.
 *
 * A side-effecting tool call records an intent receipt before dispatch and an
 * outcome receipt after it. The outcome is ok, failed, or sent_no_ack, and it
 * is hash-linked to that intent. The hash is unkeyed. The log is in memory in
 * this isolate and is lost on restart. There is no downstream reconcile source.
 * A retry after sent_no_ack is refused RECONCILE-UNCONFIRMED unless the caller
 * supplies a reconcile report that says the call succeeded. Any other repeat
 * is refused DUPLICATE-INTENT. A key is bound to tool, slug, op, and the
 * rest of the argument object. A bad key writes no row. An auth refusal
 * writes no row when the intent is still the tail. Completed pairs roll
 * off the 64-row window so the cap cannot stick until restart.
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
export const IDEMPOTENCY_BINDING = "IDEMPOTENCY-BINDING";
export const RECONCILE_UNCONFIRMED = "RECONCILE-UNCONFIRMED";
export const INTENT_CHAIN_CAP = "INTENT-CHAIN-CAP";
export const BINDING_MISMATCH = "BINDING-MISMATCH";
export const OUTCOMES = Object.freeze(["ok", "failed", "sent_no_ack"]);
/** In-memory cap. A full log refuses the next row and does not dispatch. */
export const INTENT_OUTCOME_CAP = 64;
/** HTTP memory writes. observe/resolve/calibrate require confirm:true, matching MCP. recall is a read and stays off this chain. rebuild-index stays operator-only. */
export const MEMORY_HTTP_WRITES = Object.freeze({
  observe: "memory_observe",
  resolve: "memory_resolve",
  calibrate: "memory_calibrate",
  "rebuild-index": "memory_rebuild_index",
});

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
let settled = new Map();
let keyGates = new Map();
let chainLock = Promise.resolve();
let reserved = 0;
let windowAnchor = { seq: 0, prev_hash: ZERO_HASH };
const inFlight = new Set();

export function resetIntentOutcomes() {
  receipts = [];
  settlement = new Map();
  settled = new Map();
  keyGates = new Map();
  chainLock = Promise.resolve();
  reserved = 0;
  windowAnchor = { seq: 0, prev_hash: ZERO_HASH };
  inFlight.clear();
}

export function intentOutcomeAnchor() {
  return { seq: windowAnchor.seq, prev_hash: windowAnchor.prev_hash };
}

export function intentOutcomeReserved() {
  return reserved;
}

function scopeKey(scope, key) {
  return String(scope || "") + "\0" + String(key || "");
}

function flightId(scope, key) {
  return scopeKey(scope, key);
}

function rememberSettled(scope, key, info) {
  if (!key) return;
  const id = scopeKey(scope, key);
  settled.set(id, info);
}

function slotsLeft() {
  return INTENT_OUTCOME_CAP - receipts.length - reserved;
}

function noteDropped(row) {
  if (!row || !row.hash) return;
  windowAnchor = { seq: row.seq, prev_hash: row.hash };
}

function intentIsInFlight(row) {
  return row && row.type === "intent" && inFlight.has(flightId(row.caller_scope, row.idempotency_key));
}

function outcomeIndex(intentHash, from) {
  if (!intentHash) return -1;
  for (let i = from; i < receipts.length; i++) {
    if (receipts[i].type === "outcome" && receipts[i].intent_hash === intentHash) return i;
  }
  return -1;
}

/**
 * How many leading rows can leave together. A finished intent leaves with its
 * outcome even when another intent sits between them. A refusal that cites
 * any intent in that prefix leaves in the same prefix. Nothing is rewritten,
 * and a hole is not cut in the middle. An in-flight intent stops the prefix.
 * 0 means nothing can leave.
 */
function evictionSpan() {
  const head = receipts[0];
  if (!head || intentIsInFlight(head)) return 0;
  if (head.type === "outcome") return 1;
  if (head.type === "refusal") {
    const still = head.intent_hash && receipts.some((row, index) => index > 0 && row.type === "intent" && row.hash === head.intent_hash);
    return still ? 0 : 1;
  }
  if (head.type !== "intent") return 0;
  const own = outcomeIndex(head.hash, 1);
  if (own < 0) return 0;
  let lastCite = own;
  for (let i = own + 1; i < receipts.length; i++) {
    if (receipts[i].type === "refusal" && receipts[i].intent_hash === head.hash) lastCite = i;
  }
  let end = lastCite;
  let grew = true;
  while (grew) {
    grew = false;
    for (let i = 0; i <= end; i++) {
      const row = receipts[i];
      if (intentIsInFlight(row)) return 0;
      if (row.type === "intent") {
        const at = outcomeIndex(row.hash, i + 1);
        if (at < 0) return 0;
        if (at > end) {
          end = at;
          grew = true;
          break;
        }
      }
    }
    if (grew) continue;
    const inside = new Set();
    for (let i = 0; i <= end; i++) {
      if (receipts[i].type === "intent" && receipts[i].hash && receipts[i].hash !== head.hash) inside.add(receipts[i].hash);
    }
    for (let i = end + 1; i < receipts.length; i++) {
      const row = receipts[i];
      if (row.type === "refusal" && inside.has(row.intent_hash)) {
        end = i;
        grew = true;
        break;
      }
    }
  }
  return end + 1;
}

function dropPrefix(count) {
  for (let i = 0; i < count; i++) noteDropped(receipts.shift());
}

function leadingPairEnd() {
  const head = receipts[0];
  if (!head || head.type !== "intent" || intentIsInFlight(head)) return 0;
  const next = receipts[1];
  if (!next || next.type !== "outcome" || next.intent_hash !== head.hash) return 0;
  let end = 2;
  while (receipts[end] && receipts[end].type === "refusal" && receipts[end].intent_hash === head.hash) end += 1;
  return end;
}

function tailCiteCount(intentHash) {
  let count = 0;
  for (let i = receipts.length - 1; i >= 0; i--) {
    const row = receipts[i];
    if (row.type === "refusal" && row.intent_hash === intentHash) count += 1;
    else break;
  }
  return count;
}

/**
 * The citing refusal is the newest row, so a single prefix through it would
 * take the whole window and the next receipt would restart at seq 1. Drop the
 * head pair and remove that tail refusal. The finished pairs between them stay.
 * Their hashes are not rewritten.
 */
function trimTailRefusal() {
  const lead = leadingPairEnd();
  const head = receipts[0];
  if (!head || lead <= 0) return false;
  const tails = tailCiteCount(head.hash);
  if (tails <= 0) return false;
  const tailStart = receipts.length - tails;
  if (lead + tails >= receipts.length) return false;
  for (let i = lead; i < tailStart; i++) {
    if (intentIsInFlight(receipts[i])) return false;
    if (receipts[i].type === "refusal" && receipts[i].intent_hash === head.hash) return false;
  }
  dropPrefix(lead);
  for (let i = 0; i < tails; i++) receipts.pop();
  return receipts.length > 0;
}

/**
 * Drop a prefix until `need` slots are free. Finished pairs, including
 * sent_no_ack, leave from the front. The anchor remembers the last dropped
 * hash that the new head still links to. In-flight intents stay.
 */
function evictCompleted(need) {
  while (slotsLeft() < need && receipts.length) {
    const span = evictionSpan();
    if (span <= 0) return false;
    if (span < receipts.length) {
      dropPrefix(span);
      continue;
    }
    if (trimTailRefusal()) continue;
    dropPrefix(span);
  }
  return slotsLeft() >= need;
}

function releaseHold(opened) {
  if (!opened || opened.hold !== true) return;
  if (opened.released === true) return;
  opened.released = true;
  if (reserved > 0) reserved -= 1;
}

function dropTailIntent(intent) {
  if (!intent || !intent.hash) return false;
  const last = receipts[receipts.length - 1];
  if (!last || last.hash !== intent.hash || last.type !== "intent") return false;
  receipts.pop();
  return true;
}

export function intentOutcomeInFlight(key) {
  if (inFlight.has(key)) return true;
  const tail = "\0" + String(key || "");
  for (const id of inFlight) {
    if (id === key || id.endsWith(tail)) return true;
  }
  return false;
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
    tamper_evident: false,
    unkeyed_hash: true,
    store: "memory",
    per_isolate: true,
    durable: false,
    lost_on_restart: true,
    downstream_reconcile: false,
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
export function isSideEffectingCall(tool, args, { resolveOp, admitWithoutConfirm = false } = {}) {
  const name = String(tool || "");
  const httpWrite = Object.values(MEMORY_HTTP_WRITES).includes(name);
  if (!isMutatingMcpTool(name) && !httpWrite) return false;
  const src = args && typeof args === "object" && !Array.isArray(args) ? args : {};
  if (isTruthyFlag(src.dry_run)) return false;
  if (!admitWithoutConfirm && !isTruthyFlag(src.confirm)) return false;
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

function layersOf(result) {
  const layers = [];
  const seen = new Set();
  const push = (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value) || seen.has(value)) return;
    seen.add(value);
    layers.push(value);
    for (const key of ["envelope", "result", "body", "output"]) push(value[key]);
    if (typeof value.text === "string" && value.text.trim().startsWith("{")) {
      try {
        push(JSON.parse(value.text));
      } catch {
        /* display text is not a JSON object */
      }
    }
  };
  push(result);
  return layers;
}

/** The call's own status, including a refusal nested under an accepted door envelope. */
export function callStatusOf(result, err) {
  if (err) {
    return {
      call_ok: false,
      call_code: isTimeoutError(err) ? "ETIMEDOUT" : "CALL-ERROR",
      call_status: null,
    };
  }
  let call_ok = true;
  let call_code = null;
  let call_status = null;
  for (const layer of layersOf(result)) {
    if (typeof layer.status === "number" && (call_status == null || layer.status >= 400)) call_status = layer.status;
    const refused = layer.ok === false || layer.refused === true || (typeof layer.status === "number" && layer.status >= 400);
    if (refused) {
      call_ok = false;
      if (typeof layer.code === "string" && layer.code) call_code = layer.code;
    }
  }
  if (result && result.sent_no_ack === true) {
    return { call_ok: false, call_code: call_code || "sent_no_ack", call_status };
  }
  return { call_ok, call_code, call_status };
}

/** Auth and operator refusals are not kept when the intent is still the tail. */
export function isAuthRefusal(result, err) {
  if (err) return false;
  const recorded = callStatusOf(result, null);
  if (recorded.call_status === 401 || recorded.call_status === 403) return true;
  const code = String(recorded.call_code || "");
  if (!code) return false;
  if (code === "AKM-OPERATOR" || code === "token_mismatch" || code === "token_required" || code === "token_not_configured" || code === "TOKEN-QUERY-REFUSED") return true;
  return /UNAUTHOR|FORBIDDEN|(?:^|[-_])AUTH(?:$|[-_])/.test(code);
}

function outcomeOf(result, err) {
  if (err) return isTimeoutError(err) ? "sent_no_ack" : "failed";
  if (result && result.sent_no_ack === true) return "sent_no_ack";
  if (callStatusOf(result, null).call_ok === false) return "failed";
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
    return Object.freeze({ action: "refuse", redispatch: false, code: "RECONCILE-UNCONFIRMED" });
  }
  if (prior && (prior.intent || outcome)) {
    return Object.freeze({ action: "refuse", redispatch: false, code: "DUPLICATE-INTENT" });
  }
  return Object.freeze({ action: "dispatch", redispatch: true, code: null });
}

function priorFor(key, scope) {
  const want = scope || null;
  let intent = null;
  let outcome = null;
  for (const row of receipts) {
    if (!row || row.idempotency_key !== key) continue;
    if ((row.caller_scope || null) !== want) continue;
    if (row.type === "intent") intent = row;
    if (row.type === "outcome") outcome = row;
  }
  if (intent || outcome) {
    return {
      intent: Boolean(intent),
      intent_hash: intent ? intent.hash : null,
      intent_row: intent,
      binding_hash: intent ? intent.binding_hash : outcome && outcome.binding_hash,
      outcome: outcome ? outcome.outcome : null,
    };
  }
  const kept = settled.get(scopeKey(want, key));
  if (!kept) return null;
  return {
    intent: true,
    intent_hash: kept.intent_hash,
    intent_row: null,
    binding_hash: kept.binding_hash,
    outcome: kept.outcome,
    settled_only: true,
  };
}

const BINDING_STRIP = new Set(["idempotency_key", "slug", "name", "product", "op", "verb", "tool", "confirm", "dry_run"]);

/** Every argument except the key and the routing fields already covered by tool, slug, and op. */
export function bindingArgs(args) {
  const src = args && typeof args === "object" && !Array.isArray(args) ? args : {};
  const rest = {};
  for (const key of Object.keys(src)) {
    if (BINDING_STRIP.has(key)) continue;
    if (src[key] === undefined) continue;
    rest[key] = src[key];
  }
  return rest;
}

export async function callBindingHash({ tool, slug, op, args }) {
  return sha256Hex(canonicalize({
    tool: tool || null,
    slug: slug || null,
    op: op || null,
    args: args === undefined ? null : args,
  }));
}

/** Production has no downstream to ask. An unconfirmed retry must not dispatch. */
export async function productionReconcile() {
  return { success: false, found: false, downstream: "none" };
}

export async function hashReceiptBody(body) {
  const rest = { ...body };
  delete rest.hash;
  return sha256Hex(canonicalize(rest));
}

async function appendReceipt(fields, opts = {}) {
  const using = opts.fromReserve === true ? 1 : 0;
  const hold = reserved - using;
  if (receipts.length + hold >= INTENT_OUTCOME_CAP) return { capped: true, code: INTENT_CHAIN_CAP };
  const seq = (receipts.length ? receipts[receipts.length - 1].seq : windowAnchor.seq) + 1;
  const prev = receipts.length ? receipts[receipts.length - 1].hash : windowAnchor.prev_hash;
  await Promise.resolve();
  const body = {
    kind: INTENT_OUTCOME_KIND,
    ...stamp(),
    seq,
    prev_hash: prev,
    ...fields,
  };
  const hash = await hashReceiptBody(body);
  const row = { ...body, hash };
  receipts.push(row);
  return row;
}

function rowFields(fields) {
  return {
    tool: token(fields.tool),
    slug: token(fields.slug),
    op: token(fields.op),
    idempotency_key: fields.idempotency_key,
    caller_scope: fields.caller_scope || null,
    binding_hash: fields.binding_hash || null,
    side_effecting: true,
    at: fields.at,
  };
}

export async function sealIntentReceipt({ tool, slug, op, idempotency_key, caller_scope, binding_hash, at }) {
  return appendReceipt({
    type: "intent",
    ...rowFields({ tool, slug, op, idempotency_key, caller_scope, binding_hash, at }),
    intent_hash: null,
    outcome: null,
    code: null,
    reconciled: false,
  });
}

export async function sealOutcomeReceipt({ tool, slug, op, idempotency_key, caller_scope, binding_hash, intent_hash, outcome, reconciled, at, call_ok, call_code, call_status, fromReserve = false }) {
  return appendReceipt({
    type: "outcome",
    ...rowFields({ tool, slug, op, idempotency_key, caller_scope, binding_hash, at }),
    intent_hash,
    outcome,
    call_ok: call_ok === false ? false : call_ok === true ? true : null,
    call_code: call_code || null,
    call_status: Number.isFinite(call_status) ? call_status : null,
    code: null,
    reconciled: reconciled === true,
  }, { fromReserve });
}

export async function sealRefusalReceipt({ tool, slug, op, idempotency_key, caller_scope, binding_hash, intent_hash, code, at }) {
  return appendReceipt({
    type: "refusal",
    ...rowFields({ tool, slug, op, idempotency_key, caller_scope, binding_hash, at }),
    intent_hash: intent_hash || null,
    outcome: null,
    code,
    reconciled: false,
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
  const row = settlement.get(idempotency_key) || settlement.get(scopeKey(null, idempotency_key));
  if (row) return { success: row.success === true, found: true, downstream: "local" };
  const tail = "\0" + String(idempotency_key || "");
  for (const [id, value] of settlement) {
    if (id.endsWith(tail)) return { success: value.success === true, found: true, downstream: "local" };
  }
  return { success: false, found: false, downstream: "local" };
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

function badKeyResult() {
  return {
    refused: true,
    reconciled: false,
    dispatched: false,
    appended: false,
    idempotency_key: null,
    refusal: {
      code: IDEMPOTENCY_KEY_REJECTED,
      type: "refusal",
      idempotency_key: null,
      hash: null,
      recorded: false,
      message: "The idempotency key is not usable. Nothing was dispatched.",
    },
    result: null,
    error: null,
  };
}

function unrecordedRefusal(key, code, intent_hash) {
  return {
    code,
    type: "refusal",
    idempotency_key: key,
    intent_hash: intent_hash || null,
    hash: null,
    recorded: false,
    message: code === IDEMPOTENCY_BINDING
      ? "This idempotency key is bound to a different call. Nothing was dispatched."
      : code === RECONCILE_UNCONFIRMED
        ? "No downstream reported success for this key after sent_no_ack. Nothing was dispatched again."
        : "This idempotency key already has an intent. Nothing was dispatched again.",
  };
}

async function runLocked(opts) {
  const names = callNames(opts.tool, opts.args);
  const scope = null;
  const parsed = normalizeIdempotencyKey(opts.args && opts.args.idempotency_key);
  const at = nowIso(opts.now);
  if (parsed.rejected) return badKeyResult();
  const key = parsed.key || generateIdempotencyKey();
  const binding_hash = await callBindingHash({ ...names, args: bindingArgs(opts.args) });
  const prior = await withChain(async () => priorFor(key, scope));
  // One turn so a same-key caller that skipped the key lock can observe this gap.
  await new Promise((resolve) => setImmediate(resolve));
  if (prior && prior.binding_hash && prior.binding_hash !== binding_hash) {
    const refusal = await withChain(() => {
      const live = priorFor(key, scope);
      if (!live || !live.intent_row) return unrecordedRefusal(key, IDEMPOTENCY_BINDING, live && live.intent_hash);
      return sealRefusalReceipt({
        ...names,
        idempotency_key: key,
        caller_scope: scope,
        binding_hash,
        intent_hash: live.intent_hash,
        code: IDEMPOTENCY_BINDING,
        at,
      });
    });
    if (refusal && refusal.capped) {
      return {
        refused: true,
        reconciled: false,
        dispatched: false,
        appended: false,
        idempotency_key: key,
        code: IDEMPOTENCY_BINDING,
        refusal: unrecordedRefusal(key, IDEMPOTENCY_BINDING, prior.intent_hash),
        result: null,
        error: null,
      };
    }
    return {
      refused: true,
      reconciled: false,
      dispatched: false,
      idempotency_key: key,
      code: IDEMPOTENCY_BINDING,
      refusal,
      intent: prior.intent_row,
      result: null,
      error: null,
    };
  }
  let report = null;
  if (prior && prior.outcome === "sent_no_ack") {
    const reconcile = typeof opts.reconcile === "function" ? opts.reconcile : defaultReconcile;
    report = await reconcile({ idempotency_key: key, intent_hash: prior.intent_hash, tool: names.tool, binding_hash });
    if (report && report.success === true) settlement.set(scopeKey(scope, key), { success: true });
  }
  const opened = await withChain(async () => {
    const decision = decideSideEffect(prior, report);
    const live = priorFor(key, scope);
    if (decision.action === "refuse") {
      if (!live || !live.intent_row) {
        return { phase: "refuse", key, prior: live, refusal: unrecordedRefusal(key, decision.code, live && live.intent_hash) };
      }
      const refusal = await sealRefusalReceipt({
        ...names,
        idempotency_key: key,
        caller_scope: scope,
        binding_hash,
        intent_hash: live.intent_hash,
        code: decision.code,
        at,
      });
      if (refusal && refusal.capped) {
        return { phase: "refuse", key, prior: live, refusal: unrecordedRefusal(key, decision.code, live && live.intent_hash) };
      }
      return { phase: "refuse", key, prior: live, refusal };
    }
    if (decision.action === "reconcile" && decision.redispatch === false) {
      if (slotsLeft() < 1) evictCompleted(1);
      if (slotsLeft() < 1) return { phase: "cap" };
      const cited = priorFor(key, scope);
      if (!cited || !cited.intent_row) {
        return { phase: "reconcile", key, prior: cited, outcome: null };
      }
      const outcome = await sealOutcomeReceipt({
        ...names,
        idempotency_key: key,
        caller_scope: scope,
        binding_hash,
        intent_hash: cited.intent_hash,
        outcome: "ok",
        call_ok: true,
        call_code: "RECONCILED",
        reconciled: true,
        at,
      });
      if (outcome && !outcome.capped) {
        rememberSettled(scope, key, { binding_hash, outcome: "ok", intent_hash: cited.intent_hash });
      }
      return { phase: outcome && outcome.capped ? "cap" : "reconcile", key, prior: cited, outcome };
    }
    const reuse = Boolean(prior && prior.intent_row && prior.outcome === "sent_no_ack");
    const need = reuse ? 1 : 2;
    if (slotsLeft() < need) evictCompleted(need);
    if (slotsLeft() < (reuse ? 1 : 2)) return { phase: "cap" };
    const intent = reuse
      ? prior.intent_row
      : await sealIntentReceipt({ ...names, idempotency_key: key, caller_scope: scope, binding_hash, at });
    if (!reuse && intent && intent.capped) return { phase: "cap" };
    reserved += 1;
    return { phase: "dispatch", key, intent, hold: true };
  });
  if (opened.phase === "cap") return capResult(key);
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
  const flight = flightId(scope, key);
  inFlight.add(flight);
  let result = null;
  let error = null;
  let outcome = null;
  try {
    const invoked = await invokeDispatch(opts);
    result = invoked.result;
    error = invoked.error;
    if (isAuthRefusal(result, error)) {
      const dropped = await withChain(() => dropTailIntent(opened.intent));
      if (dropped) {
        outcome = { auth_dropped: true, outcome: "failed", call_ok: false, call_code: callStatusOf(result, null).call_code };
        return {
          refused: false,
          reconciled: false,
          dispatched: true,
          appended: false,
          retained: false,
          idempotency_key: key,
          intent: null,
          outcome: null,
          result,
          error,
        };
      }
    }
    const kind = outcomeOf(result, error);
    const recorded = callStatusOf(result, error);
    outcome = await withChain(async () => {
      if (kind === "ok") settlement.set(scopeKey(scope, key), { success: true });
      else if (kind === "failed") settlement.set(scopeKey(scope, key), { success: false });
      else if (error && error.settled === true) settlement.set(scopeKey(scope, key), { success: true });
      const row = await sealOutcomeReceipt({
        ...names,
        idempotency_key: key,
        caller_scope: scope,
        binding_hash,
        intent_hash: opened.intent.hash,
        outcome: kind,
        call_ok: kind === "ok" ? true : false,
        call_code: recorded.call_code,
        call_status: recorded.call_status,
        reconciled: false,
        at: nowIso(opts.now),
        fromReserve: true,
      });
      if (row && !row.capped) {
        rememberSettled(scope, key, { binding_hash, outcome: kind, intent_hash: opened.intent.hash });
      }
      return row;
    });
  } finally {
    inFlight.delete(flight);
    releaseHold(opened);
  }
  if (outcome && outcome.capped) {
    return {
      refused: false,
      reconciled: false,
      dispatched: true,
      appended: true,
      idempotency_key: key,
      code: "INTENT-OUTCOME-UNRECORDED",
      intent: opened.intent,
      result,
      error,
      message: "The call was dispatched and the intent row was appended. The outcome row was not recorded.",
    };
  }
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

function capResult(key) {
  const message = "The in-memory log cannot hold the intent row and the outcome row. Nothing was dispatched and nothing was appended.";
  return {
    refused: true,
    reconciled: false,
    dispatched: false,
    appended: false,
    capped: true,
    idempotency_key: key || null,
    code: INTENT_CHAIN_CAP,
    message,
    refusal: {
      code: INTENT_CHAIN_CAP,
      idempotency_key: key || null,
      hash: null,
      recorded: false,
      durable: false,
      dispatched: false,
      appended: false,
      message,
    },
    result: null,
    error: null,
  };
}

/**
 * Record, then dispatch, then record. A sent_no_ack retry dispatches again only
 * when reconcile reports success. Otherwise it is refused. This module does not dial out.
 */
export async function runSideEffectingCall(opts) {
  const src = opts && typeof opts === "object" ? opts : {};
  const parsed = normalizeIdempotencyKey(src.args && src.args.idempotency_key);
  if (!parsed.key) return runLocked(src);
  return withKey(scopeKey(src.caller || null, parsed.key), () => runLocked(src));
}

/**
 * Production wrapper. Non-side-effecting calls return the dispatch result
 * with no receipt. A side-effecting failure is rethrown after the outcome
 * receipt is sealed, so the caller still sees the failure.
 */
export function attachIdempotencyKey(result, key) {
  if (!key || !result || typeof result !== "object") return result;
  result.idempotency_key = key;
  if (result.envelope && typeof result.envelope === "object" && !Array.isArray(result.envelope)) {
    result.envelope.idempotency_key = key;
  }
  if (typeof result.text === "string") {
    try {
      const parsed = JSON.parse(result.text);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        parsed.idempotency_key = key;
        result.text = JSON.stringify(parsed);
      }
    } catch {
      /* the body is not JSON; the key still sits on the result object */
    }
  }
  return result;
}

/**
 * Production wrapper. Non-side-effecting calls return the dispatch result
 * with no receipt. A side-effecting failure is rethrown after the outcome
 * receipt is recorded, so the caller still sees the failure. The idempotency
 * key, generated or supplied, is returned on the result.
 */
export async function encloseSideEffect(opts) {
  const src = opts && typeof opts === "object" ? opts : {};
  if (!isSideEffectingCall(src.tool, src.args, { resolveOp: src.resolveOp, admitWithoutConfirm: src.admitWithoutConfirm === true })) {
    return { engaged: false, refused: false, reconciled: false, result: await src.dispatch() };
  }
  const ran = await runSideEffectingCall(src);
  if (ran.error) {
    if (ran.idempotency_key && ran.error && typeof ran.error === "object") ran.error.idempotency_key = ran.idempotency_key;
    throw ran.error;
  }
  if (ran.result) attachIdempotencyKey(ran.result, ran.idempotency_key);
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
      recorded: Boolean(refusal.hash),
      durable: false,
      hash: refusal.hash || null,
      seq: refusal.seq || null,
      code: refusal.code || null,
      type: "refusal",
    },
    message: refusal.message
      ? refusal.message
      : refusal.code === IDEMPOTENCY_KEY_REJECTED
      ? "The idempotency key is not usable. Nothing was dispatched."
      : refusal.code === RECONCILE_UNCONFIRMED
        ? "No downstream reported success for this key after sent_no_ack. Nothing was dispatched again."
        : refusal.code === IDEMPOTENCY_BINDING
          ? "This idempotency key is bound to a different call. Nothing was dispatched."
          : refusal.code === INTENT_CHAIN_CAP
            ? "The in-memory log cannot hold the intent row and the outcome row. Nothing was dispatched and nothing was appended."
            : "This idempotency key already has an intent. Nothing was dispatched again.",
    hash_linked: true,
    tamper_evident: false,
    unkeyed_hash: true,
    store: "memory",
    per_isolate: true,
    durable: false,
    lost_on_restart: true,
    recorded: refusal.hash ? true : false,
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
      recorded: Boolean(outcome.hash),
      durable: false,
      hash: outcome.hash || null,
      seq: outcome.seq || null,
      outcome: outcome.outcome || "ok",
    },
    message: "The reconcile report said this idempotency key already succeeded. Nothing was dispatched again.",
    hash_linked: true,
    tamper_evident: false,
    unkeyed_hash: true,
    store: "memory",
    per_isolate: true,
    durable: false,
    lost_on_restart: true,
    sigil: INTENT_OUTCOME_SIGIL.mark,
    sigil_path: INTENT_OUTCOME_SIGIL.path,
  };
}

/**
 * Recompute every receipt in one pass. An intent that this isolate is still
 * dispatching is not INTENT-NO-OUTCOME, however long the call runs. A
 * sent_no_ack outcome is a linked outcome, so the window does not fire for it.
 * Production does not start a second dispatch after sent_no_ack.
 * An empty list is not a pass and it does not fail the caller.
 * The hash is unkeyed: a rewritten row that is re-hashed, with later prev_hash
 * links rewritten to match, still recomputes. That is not a seal. The live
 * window passes anchor from intentOutcomeAnchor(). A copy that drops a
 * leading pair without that anchor does not recompute.
 */
export async function verifyIntentOutcomes(rows, { now = null, timeout_ms = INTENT_OUTCOME_TIMEOUT_MS, anchor = null } = {}) {
  const list = Array.isArray(rows) ? rows.filter((row) => row && row.kind === INTENT_OUTCOME_KIND) : [];
  const base = {
    ...stamp(),
    timeout_ms,
    cap: INTENT_OUTCOME_CAP,
  };
  if (!list.length) {
    return {
      ...base,
      ok: null,
      status: "not_checked",
      checked: 0,
      receipts: Array.isArray(rows) ? rows.length : 0,
      errors: [],
      note: "Intent/outcome not checked: no side-effecting intent receipts in this window. Non-side-effecting calls omit them. The log is in memory, per isolate, and lost on restart. The hash is unkeyed. This spec is not LIVE.",
    };
  }
  const errors = [];
  const intentByHash = new Map();
  const linked = new Set();
  const tip = anchor && typeof anchor === "object" ? anchor : { seq: 0, prev_hash: ZERO_HASH };
  const origin = (Number(tip.seq) || 0) + 1;
  let prev = tip.prev_hash || ZERO_HASH;
  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    const seq = row.seq ?? origin + i;
    if (row.prev_hash !== prev) errors.push({ seq, error: "prev_hash_mismatch" });
    if (row.seq !== origin + i) errors.push({ seq, error: "seq_mismatch" });
    const expected = await hashReceiptBody(row);
    if (row.hash !== expected) errors.push({ seq, error: "hash_mismatch" });
    if (row.type === "intent" && row.hash) intentByHash.set(row.hash, row);
    if (row.type === "outcome" && row.intent_hash && OUTCOMES.includes(row.outcome)) linked.add(row.intent_hash);
    prev = row.hash;
  }
  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    const seq = row.seq ?? i + 1;
    if (row.type === "outcome" && !row.intent_hash) errors.push({ seq, error: "INTENT-LINK-BROKEN" });
    if (row.type === "outcome" && !OUTCOMES.includes(row.outcome)) errors.push({ seq, error: "OUTCOME-BAD" });
    if (row.type === "refusal" && row.code === DUPLICATE_INTENT && !row.intent_hash) {
      errors.push({ seq, error: "INTENT-LINK-BROKEN" });
    }
    if ((row.type === "outcome" || row.type === "refusal") && row.intent_hash) {
      const target = intentByHash.get(row.intent_hash);
      if (!target) errors.push({ seq, error: "INTENT-LINK-BROKEN" });
      else if (row.type === "outcome" && (target.tool !== row.tool || target.slug !== row.slug || target.op !== row.op || target.binding_hash !== row.binding_hash)) {
        errors.push({ seq, error: BINDING_MISMATCH, tool: row.tool, slug: row.slug, op: row.op });
      }
    }
  }
  const nowMs = typeof now === "number" ? now : Date.parse(now || new Date().toISOString());
  const windowMs = Number.isFinite(timeout_ms) ? timeout_ms : INTENT_OUTCOME_TIMEOUT_MS;
  for (const intent of list) {
    if (!intent || intent.type !== "intent") continue;
    if (linked.has(intent.hash)) continue;
    if (inFlight.has(flightId(intent.caller_scope, intent.idempotency_key))) continue;
    const at = Date.parse(intent.at);
    if (Number.isFinite(at) && Number.isFinite(nowMs) && nowMs - at >= windowMs) {
      errors.push({ seq: intent.seq, error: INTENT_NO_OUTCOME, idempotency_key: intent.idempotency_key });
    }
  }
  const flagged = errors.length > 0;
  const checked = list.reduce((n, row) => n + (row.type === "intent" ? 1 : 0), 0);
  return {
    ...base,
    ok: flagged ? false : true,
    status: flagged ? "flagged" : "recomputed",
    checked,
    receipts: list.length,
    errors,
    note: flagged
      ? "Intent/outcome recompute failed. Rows are hash-linked. The hash is unkeyed, so this check is not tamper-evident. The log is in memory in this isolate and is lost on restart. This spec is not LIVE."
      : "Intent/outcome recomputed over " + checked + " intent receipt(s). The hash is unkeyed, so this check is not tamper-evident. The log is in memory in this isolate and is lost on restart. This spec is not LIVE.",
  };
}
