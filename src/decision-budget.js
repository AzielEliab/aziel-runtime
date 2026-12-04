/**
 * RIB-069 / AZRT-DECISION-BUDGET-1.0 — decision-level error budget.
 *
 * Source: https://x.com/davidd_ai/status/2126202196740182147
 *
 * A read-only report walks this hash-linked chain and counts, per agent
 * version and per window, total actions, refusals, rollbacks, policy-checkpoint
 * misses, and reversed actions. The counts come from sealed decision receipts.
 * A caller-supplied tally is not a count. A configurable budget (a max rate
 * per class, for example a max checkpoint-miss rate) marks a version over
 * budget. The canary holds on any doubt: an over-budget window at or before
 * the seal clock, a missing budget, an empty chain, a forged report, or a tip
 * that was not supplied or does not match. The budget report is itself sealed
 * as a receipt on the same chain.
 *
 * A rollback row records that an agent action was rolled back. It does not
 * remove, rewrite, or reorder any receipt. The chain stays append-only.
 *
 * Not live. Not a Softwares card. Not an MCP tool. Not a public door.
 * Cap-7 and `.aziel` values are names only. Cap-7 is not ICANN.
 * Paid satellite stays HELD.
 *
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 * SPDX-License-Identifier: Apache-2.0
 */
import { canonicalize, sha256Hex } from "./session-core.js";
import { CAP7_LOCKS, PAID_SATELLITE_HELD, TRAFFIC_PATHS } from "./qnm-honesty.js";
import { RF_BANDS, SATELLITE_RELAY_SWITCH } from "./mesh-channel-plane.js";

export const DECISION_BUDGET_SPEC = "AZRT-DECISION-BUDGET-1.0";
export const DECISION_BUDGET_KIND = "aziel-runtime.decision-budget";
export const DECISION_BUDGET_LIVE = false;
export const DECISION_BUDGET_RIB = "RIB-069";
export const DECISION_BUDGET_SOURCE = "https://x.com/davidd_ai/status/2126202196740182147";
export const SPEC_STATUS = "not-live";
export const ZERO_HASH = "0".repeat(64);
export const CLASSES = Object.freeze(["action", "refusal", "rollback", "checkpoint_miss", "reversed"]);

const CLASS_SET = new Set(CLASSES);
const VERSION_RE = /^[A-Za-z0-9._:+-]{1,64}$/;
const ID_RE = /^[A-Za-z0-9_.:-]{1,80}$/;
const PPM_MAX = 1_000_000;
const MAX_WINDOW_MS = 366 * 24 * 60 * 60 * 1000;
/** A decision time may sit this far ahead of the seal clock. Farther is BUDGET-BAD-TIME. */
export const CLOCK_SKEW_MS = 5_000;
/** Largest millisecond `Date` can render. Larger values are BUDGET-BAD-TIME, not a thrown range error. */
export const MAX_TIME_MS = 8_640_000_000_000_000;
/** Append-only cap for one in-process ledger. Past this, seals are refused. */
export const DECISION_CHAIN_CAP = 180;
/**
 * Per-minute seal cap for this ledger, same shape as REFUSAL_CAP: a total,
 * a per-version share, and a per-class share. The minute is the seal clock,
 * not a hidden wall clock. Identical version + class + time is a dedupe.
 */
export const DECISION_SEAL_CAP = Object.freeze({
  total: 400,
  per_version: 130,
  per_class: 250,
});

const COUNT_FIELD = Object.freeze({
  action: "actions",
  refusal: "refusals",
  rollback: "rollbacks",
  checkpoint_miss: "checkpoint_misses",
  reversed: "reversed",
});

const RATE_FIELDS = Object.freeze([
  ["refusal", "refusals", "max_refusal_rate_ppm"],
  ["rollback", "rollbacks", "max_rollback_rate_ppm"],
  ["checkpoint_miss", "checkpoint_misses", "max_checkpoint_miss_rate_ppm"],
  ["reversed", "reversed", "max_reversed_rate_ppm"],
]);

const BUDGET_KEYS = Object.freeze([
  "max_refusal_rate",
  "max_refusal_rate_ppm",
  "max_rollback_rate",
  "max_rollback_rate_ppm",
  "max_checkpoint_miss_rate",
  "max_checkpoint_miss_rate_ppm",
  "max_reversed_rate",
  "max_reversed_rate_ppm",
]);

function fail(code, message, extra = {}) {
  return {
    ok: false,
    code,
    message,
    spec: DECISION_BUDGET_SPEC,
    rib: DECISION_BUDGET_RIB,
    live: false,
    written: false,
    promote: false,
    canary: true,
    canary_hold: true,
    ...extra,
  };
}

export function decisionBudgetBoundary() {
  return {
    spec: DECISION_BUDGET_SPEC,
    spec_status: SPEC_STATUS,
    rib: DECISION_BUDGET_RIB,
    source: DECISION_BUDGET_SOURCE,
    live: DECISION_BUDGET_LIVE,
    hash_linked: true,
    sealed: true,
    tamper_evident: true,
    cap7_is_icann: false,
    cap7_names_only: true,
    public_icann: CAP7_LOCKS.public_icann === true,
    cap7_public_icann: CAP7_LOCKS.cap7_public_icann === true,
    public_egress_ip: CAP7_LOCKS.public_egress_ip === true,
    paid_sat: "HELD",
    paid_satellite_held: PAID_SATELLITE_HELD.held === true,
    paid_satellite_enabled: PAID_SATELLITE_HELD.enabled === true,
    paid_satellite_live: PAID_SATELLITE_HELD.live === true,
    xm_sdars_held: TRAFFIC_PATHS.paths.xm_sdars.held === true && RF_BANDS.xm_sdars.held === true,
    xm_sdars_enabled: TRAFFIC_PATHS.paths.xm_sdars.enabled === true,
    satellite_relay_held: SATELLITE_RELAY_SWITCH.held === true,
    satellite_relay_enabled: SATELLITE_RELAY_SWITCH.enabled === true,
    satellite_relay_live: SATELLITE_RELAY_SWITCH.live === true,
  };
}

function boundarySeal() {
  return {
    cap7_is_icann: false,
    cap7_names_only: true,
    public_icann: false,
    cap7_public_icann: false,
    public_egress_ip: false,
    paid_sat: "HELD",
  };
}

export function createLedger() {
  return {
    spec: DECISION_BUDGET_SPEC,
    spec_status: SPEC_STATUS,
    kind: DECISION_BUDGET_KIND,
    rib: DECISION_BUDGET_RIB,
    live: false,
    hash_linked: true,
    sealed: true,
    tamper_evident: true,
    receipts: [],
  };
}

function parseTime(now) {
  let ms = null;
  if (typeof now === "number") {
    if (!Number.isSafeInteger(now)) return null;
    ms = now;
  } else if (typeof now === "string" && now.trim()) {
    const parsed = Date.parse(now);
    if (!Number.isSafeInteger(parsed)) return null;
    ms = parsed;
  }
  if (ms == null || ms < 0 || ms > MAX_TIME_MS) return null;
  return ms;
}

function isoTime(ms) {
  if (parseTime(ms) == null) return null;
  try {
    return new Date(ms).toISOString();
  } catch {
    return null;
  }
}

export function cleanVersion(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!VERSION_RE.test(text)) return null;
  if (text.includes("..")) return null;
  if (text.includes("://")) return null;
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(text)) return null;
  return text;
}

function normalizeClass(value) {
  if (typeof value !== "string") return null;
  const key = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (key === "policy_checkpoint_miss") return "checkpoint_miss";
  if (CLASS_SET.has(key)) return key;
  return null;
}

function rateToPpm(value) {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0 || value > 1) return null;
    const ppm = Math.round(value * PPM_MAX);
    if (!Number.isInteger(ppm) || ppm < 0 || ppm > PPM_MAX) return null;
    return ppm;
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const { num, den } = value;
    if (!Number.isInteger(num) || !Number.isInteger(den) || den < 1 || num < 0 || num > den) return null;
    return Math.floor((num * PPM_MAX) / den);
  }
  return null;
}

function ppmValue(value) {
  if (!Number.isInteger(value) || value < 0 || value > PPM_MAX) return null;
  return value;
}

/** Configurable caps. Human rates and ppm integers normalize to ppm. Unknown keys are refused. */
export function normalizeBudget(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  for (const key of Object.keys(input)) {
    if (!BUDGET_KEYS.includes(key)) return null;
  }
  const pairs = [
    ["max_refusal_rate", "max_refusal_rate_ppm"],
    ["max_rollback_rate", "max_rollback_rate_ppm"],
    ["max_checkpoint_miss_rate", "max_checkpoint_miss_rate_ppm"],
    ["max_reversed_rate", "max_reversed_rate_ppm"],
  ];
  const out = {};
  for (const [human, ppmKey] of pairs) {
    const hasHuman = input[human] != null && input[human] !== "";
    const hasPpm = input[ppmKey] != null && input[ppmKey] !== "";
    if (!hasHuman && !hasPpm) continue;
    if (hasHuman && hasPpm) {
      const fromHuman = rateToPpm(input[human]);
      const fromPpm = ppmValue(input[ppmKey]);
      if (fromHuman == null || fromPpm == null || fromHuman !== fromPpm) return null;
      out[ppmKey] = fromHuman;
      continue;
    }
    if (hasPpm) {
      const ppm = ppmValue(input[ppmKey]);
      if (ppm == null) return null;
      out[ppmKey] = ppm;
      continue;
    }
    const ppm = rateToPpm(input[human]);
    if (ppm == null) return null;
    out[ppmKey] = ppm;
  }
  if (Object.keys(out).length === 0) return null;
  return out;
}

function windowOf(value) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1 || value > MAX_WINDOW_MS) return null;
  return value;
}

function emptyCounts() {
  return { actions: 0, refusals: 0, rollbacks: 0, checkpoint_misses: 0, reversed: 0 };
}

/**
 * Read-only counts from decision receipts. Budget-report receipts are not actions.
 * @param {object[]} receipts
 * @param {number} windowMs
 * @param {object} budget normalized ppm caps
 */
export function computeBudgetRows(receipts, windowMs, budget) {
  const groups = new Map();
  for (const rec of receipts || []) {
    if (!rec || rec.event !== "decision") continue;
    const version = cleanVersion(rec.agent_version);
    const field = COUNT_FIELD[rec.decision_class];
    if (!version || version !== rec.agent_version || !field) continue;
    if (!Number.isInteger(rec.ts_ms) || rec.ts_ms < 0) continue;
    const start = Math.floor(rec.ts_ms / windowMs) * windowMs;
    const key = `${version}\0${start}`;
    let row = groups.get(key);
    if (!row) {
      row = { agent_version: version, window_start: start, window_end: start + windowMs, ...emptyCounts() };
      groups.set(key, row);
    }
    row[field] += 1;
  }
  const rows = [];
  for (const row of groups.values()) {
    const total_actions =
      row.actions + row.refusals + row.rollbacks + row.checkpoint_misses + row.reversed;
    const rates_ppm = {};
    const breaches = [];
    for (const [name, field, ppmKey] of RATE_FIELDS) {
      rates_ppm[name] =
        total_actions === 0 ? 0 : Math.floor((row[field] * PPM_MAX) / total_actions);
      const cap = budget[ppmKey];
      if (Number.isInteger(cap) && total_actions > 0 && row[field] * PPM_MAX > cap * total_actions) {
        breaches.push(name);
      }
    }
    breaches.sort();
    const over_budget = breaches.length > 0;
    rows.push({
      agent_version: row.agent_version,
      window_start: row.window_start,
      window_end: row.window_end,
      total_actions,
      actions: row.actions,
      refusals: row.refusals,
      rollbacks: row.rollbacks,
      checkpoint_misses: row.checkpoint_misses,
      reversed: row.reversed,
      rates_ppm,
      breaches,
      over_budget,
      rollout: "canary",
      canary: over_budget,
      promote: over_budget === false,
    });
  }
  rows.sort((a, b) => {
    if (a.agent_version < b.agent_version) return -1;
    if (a.agent_version > b.agent_version) return 1;
    return a.window_start - b.window_start;
  });
  return rows;
}

async function hashBody(rec) {
  const { hash, ...body } = rec;
  return sha256Hex(canonicalize(body));
}

const verifiedCache = new WeakMap();
const sealState = new WeakMap();
const writeQueue = new WeakMap();

function receiptHashes(receipts) {
  return receipts.map((rec) => (rec && typeof rec.hash === "string" ? rec.hash : "")).join("\n");
}

function cacheSnapshot(receipts, tip) {
  return { length: receipts.length, tip, hashes: receiptHashes(receipts) };
}

function cacheHit(ledger) {
  const cached = verifiedCache.get(ledger);
  const receipts = ledger.receipts;
  if (!cached || !cached.ok) return null;
  const tip = receipts.length ? receipts[receipts.length - 1].hash : ZERO_HASH;
  if (cached.length !== receipts.length || cached.tip !== tip) return null;
  if (cached.hashes !== receiptHashes(receipts)) return null;
  return { ok: true, errors: [], tip, length: receipts.length, live: false, spec: DECISION_BUDGET_SPEC, cached: true };
}

function rememberVerified(ledger) {
  const receipts = ledger.receipts;
  const tip = receipts.length ? receipts[receipts.length - 1].hash : ZERO_HASH;
  verifiedCache.set(ledger, { ok: true, ...cacheSnapshot(receipts, tip) });
}

function serial(ledger, fn) {
  const prev = writeQueue.get(ledger) || Promise.resolve();
  const run = prev.then(fn, fn);
  writeQueue.set(ledger, run.then(() => undefined, () => undefined));
  return run;
}

function decisionShapeError(rec) {
  if (!rec || rec.event !== "decision") return "event";
  if (!CLASS_SET.has(rec.decision_class)) return "decision_class";
  const version = cleanVersion(rec.agent_version);
  if (!version || version !== rec.agent_version) return "agent_version";
  if (!Number.isInteger(rec.ts_ms) || rec.ts_ms < 0) return "ts_ms";
  if (rec.name_resolved !== false) return "name_resolved";
  if (rec.policy_checkpoint !== (rec.decision_class === "checkpoint_miss")) return "policy_checkpoint";
  if (rec.decision_id != null && (typeof rec.decision_id !== "string" || !ID_RE.test(rec.decision_id))) {
    return "decision_id";
  }
  return null;
}

export async function verifyDecisionChain(ledger, { useCache = false } = {}) {
  const errors = [];
  if (!ledger || !Array.isArray(ledger.receipts)) {
    return { ok: false, errors: [{ seq: null, error: "BUDGET-BAD-INPUT" }], tip: ZERO_HASH, length: 0, live: false };
  }
  if (useCache) {
    const hit = cacheHit(ledger);
    if (hit) return hit;
  }
  const receipts = ledger.receipts;
  const seenIds = new Set();
  let prev = ZERO_HASH;
  for (let i = 0; i < receipts.length; i++) {
    const rec = receipts[i];
    const seq = rec && rec.seq;
    if (!rec || rec.kind !== DECISION_BUDGET_KIND) errors.push({ seq, error: "kind" });
    if (!rec || rec.spec !== DECISION_BUDGET_SPEC) errors.push({ seq, error: "spec" });
    if (!rec || rec.live !== false) errors.push({ seq, error: "live" });
    if (!rec || rec.seq !== i + 1) errors.push({ seq, error: "seq" });
    if (!rec || rec.prev_hash !== prev) errors.push({ seq, error: "prev_hash_mismatch" });
    if (!rec || (rec.event !== "decision" && rec.event !== "budget_report")) {
      errors.push({ seq, error: "event" });
    }
    let expect = null;
    if (rec && typeof rec.hash === "string") {
      try {
        expect = await hashBody(rec);
      } catch {
        expect = null;
      }
    }
    if (!rec || rec.hash !== expect) errors.push({ seq, error: "hash_mismatch" });
    if (rec && rec.event === "decision") {
      const shape = decisionShapeError(rec);
      if (shape) errors.push({ seq, error: shape });
      if (rec.decision_id) {
        if (seenIds.has(rec.decision_id)) errors.push({ seq, error: "DECISION-DUP-ID" });
        seenIds.add(rec.decision_id);
      }
    }
    if (rec && rec.event === "budget_report" && rec.hash === expect) {
      const budget = normalizeBudget(rec.budget);
      const windowMs = windowOf(rec.window_ms);
      if (!budget || windowMs == null || !Array.isArray(rec.rows)) {
        errors.push({ seq, error: "BUDGET-REPORT-SHAPE" });
      } else if (canonicalize(budget) !== canonicalize(rec.budget)) {
        errors.push({ seq, error: "BUDGET-REPORT-SHAPE" });
      } else {
        const rows = computeBudgetRows(receipts.slice(0, i), windowMs, budget);
        if (canonicalize(rows) !== canonicalize(rec.rows)) {
          errors.push({ seq, error: "BUDGET-REPORT-DIVERGE" });
        }
      }
    }
    prev = rec && typeof rec.hash === "string" ? rec.hash : prev;
  }
  const tip = receipts.length && typeof receipts[receipts.length - 1].hash === "string" ? receipts[receipts.length - 1].hash : ZERO_HASH;
  const result = {
    ok: errors.length === 0,
    errors,
    tip,
    length: receipts.length,
    live: false,
    spec: DECISION_BUDGET_SPEC,
    cached: false,
  };
  if (result.ok) verifiedCache.set(ledger, { ok: true, ...cacheSnapshot(receipts, tip) });
  else verifiedCache.delete(ledger);
  return result;
}

async function append(ledger, fields) {
  const prev = ledger.receipts.length ? ledger.receipts[ledger.receipts.length - 1] : null;
  const body = {
    kind: DECISION_BUDGET_KIND,
    spec: DECISION_BUDGET_SPEC,
    spec_status: SPEC_STATUS,
    rib: DECISION_BUDGET_RIB,
    author: "Aziel Eliab",
    identity: "Aziel Eliab",
    hash_linked: true,
    sealed: true,
    tamper_evident: true,
    boundary: boundarySeal(),
    ...fields,
    name_resolved: false,
    seq: prev ? prev.seq + 1 : 1,
    prev_hash: prev ? prev.hash : ZERO_HASH,
    live: false,
  };
  const hash = await sha256Hex(canonicalize(body));
  const rec = { ...body, hash };
  ledger.receipts.push(rec);
  return rec;
}

function decisionStamp(input) {
  const clock = parseTime(input.now);
  if (clock == null) return { error: "clock" };
  const raw = input.ts != null ? input.ts : input.at != null ? input.at : input.now;
  const ts = parseTime(raw);
  if (ts == null) return { error: "ts" };
  if (ts > clock + CLOCK_SKEW_MS) return { error: "future" };
  const iso = isoTime(ts);
  if (!iso) return { error: "ts" };
  return { clock, ts, iso };
}

function bumpSeal(ledger, clock, version, decision_class) {
  const minute = Math.floor(clock / 60000);
  const prev = sealState.get(ledger);
  const state = prev && prev.minute === minute ? prev : { minute, total: 0, version: new Map(), cls: new Map() };
  const versionCount = state.version.get(version) || 0;
  const classCount = state.cls.get(decision_class) || 0;
  if (state.total >= DECISION_SEAL_CAP.total) return { refuse: "total" };
  if (version && versionCount >= DECISION_SEAL_CAP.per_version) return { refuse: "version" };
  if (decision_class && classCount >= DECISION_SEAL_CAP.per_class) return { refuse: "class" };
  state.total += 1;
  if (version) state.version.set(version, versionCount + 1);
  if (decision_class) state.cls.set(decision_class, classCount + 1);
  sealState.set(ledger, state);
  return { refuse: null };
}

async function recordDecisionLocked(ledger, input) {
  if (!ledger || !Array.isArray(ledger.receipts)) return fail("BUDGET-BAD-INPUT", "ledger is required");
  const stamp = decisionStamp(input);
  if (stamp.error) return fail("BUDGET-BAD-TIME", "decision time must be within the seal clock, inside the time range");
  const agent_version = cleanVersion(input.agent_version);
  if (!agent_version) return fail("BUDGET-BAD-VERSION", "agent_version must be a name, 1-64 chars [A-Za-z0-9._:+-]");
  const decision_class = normalizeClass(input.class != null ? input.class : input.decision_class);
  if (!decision_class) return fail("BUDGET-BAD-CLASS", "class must be action, refusal, rollback, checkpoint_miss, or reversed");
  let decision_id;
  if (input.decision_id != null && input.decision_id !== "") {
    if (typeof input.decision_id !== "string" || !ID_RE.test(input.decision_id) || input.decision_id.trim() !== input.decision_id) {
      return fail("BUDGET-BAD-ID", "decision_id must be 1-80 chars [A-Za-z0-9_.:-]");
    }
    decision_id = input.decision_id;
  }
  if (ledger.receipts.length >= DECISION_CHAIN_CAP) {
    return fail("BUDGET-CHAIN-CAP", "the sealed chain is at its cap", { chain_ok: true });
  }
  const verified = await verifyDecisionChain(ledger, { useCache: true });
  if (!verified.ok) {
    return fail("BUDGET-CHAIN", "sealed chain does not verify", { chain_ok: false, errors: verified.errors });
  }
  for (const rec of ledger.receipts) {
    if (!rec || rec.event !== "decision") continue;
    if (decision_id && rec.decision_id === decision_id) {
      return fail("BUDGET-DUP-ID", "decision_id is already sealed", { chain_ok: true });
    }
    if (rec.agent_version === agent_version && rec.decision_class === decision_class && rec.ts_ms === stamp.ts) {
      return fail("BUDGET-DEDUPE", "this decision is already sealed", { chain_ok: true });
    }
  }
  const cap = bumpSeal(ledger, stamp.clock, agent_version, decision_class);
  if (cap.refuse) {
    return fail("BUDGET-SEAL-CAP", "the seal cap for this minute is spent", { chain_ok: true, cap: cap.refuse });
  }
  const fields = {
    event: "decision",
    decision_class,
    agent_version,
    ts: stamp.iso,
    ts_ms: stamp.ts,
    policy_checkpoint: decision_class === "checkpoint_miss",
  };
  if (decision_id) fields.decision_id = decision_id;
  const receipt = await append(ledger, fields);
  rememberVerified(ledger);
  return {
    ok: true,
    spec: DECISION_BUDGET_SPEC,
    live: false,
    written: true,
    receipt,
    chain_ok: true,
  };
}

export function recordDecision(ledger, input = {}) {
  if (!ledger || !Array.isArray(ledger.receipts)) return Promise.resolve(fail("BUDGET-BAD-INPUT", "ledger is required"));
  return serial(ledger, () => recordDecisionLocked(ledger, input));
}

function reportView(rows, extra) {
  const over = rows.some((row) => row.over_budget === true);
  const empty = rows.length === 0;
  return {
    ok: true,
    spec: DECISION_BUDGET_SPEC,
    spec_status: SPEC_STATUS,
    rib: DECISION_BUDGET_RIB,
    live: false,
    written: false,
    chain_ok: true,
    source: "sealed-chain",
    hash_linked: true,
    sealed: true,
    tamper_evident: true,
    rows,
    over_budget: over,
    canary: over || empty,
    canary_hold: over || empty,
    promote: over === false && empty === false,
    ...extra,
  };
}

function requireBudget(input) {
  if (!input || input.budget == null) return null;
  return normalizeBudget(input.budget);
}

/**
 * Read-only report. Walks the sealed chain. Does not append.
 * Caller totals on `input` are ignored.
 */
async function readBudgetLocked(ledger, input) {
  if (!ledger || !Array.isArray(ledger.receipts)) return fail("BUDGET-BAD-INPUT", "ledger is required");
  const windowMs = windowOf(input.window_ms);
  if (windowMs == null) return fail("BUDGET-BAD-WINDOW", "window_ms must be a positive integer millisecond count");
  const budget = requireBudget(input);
  if (!budget) return fail("BUDGET-BAD-BUDGET", "a budget needs at least one rate cap");
  const verified = await verifyDecisionChain(ledger, { useCache: true });
  if (!verified.ok) {
    return fail("BUDGET-CHAIN", "sealed chain does not verify", {
      chain_ok: false,
      errors: verified.errors,
      rows: [],
      source: "sealed-chain",
    });
  }
  const rows = computeBudgetRows(ledger.receipts, windowMs, budget);
  return reportView(rows, { window_ms: windowMs, budget, tip: verified.tip, length: verified.length });
}

export function readBudget(ledger, input = {}) {
  if (!ledger || !Array.isArray(ledger.receipts)) return Promise.resolve(fail("BUDGET-BAD-INPUT", "ledger is required"));
  return serial(ledger, () => readBudgetLocked(ledger, input));
}

async function sealBudgetReportLocked(ledger, input) {
  if (!ledger || !Array.isArray(ledger.receipts)) return fail("BUDGET-BAD-INPUT", "ledger is required");
  const stamp = decisionStamp({ now: input.now });
  if (stamp.error) return fail("BUDGET-BAD-TIME", "report time must be inside the time range");
  const windowMs = windowOf(input.window_ms);
  if (windowMs == null) return fail("BUDGET-BAD-WINDOW", "window_ms must be a positive integer millisecond count");
  const budget = requireBudget(input);
  if (!budget) return fail("BUDGET-BAD-BUDGET", "a budget needs at least one rate cap");
  if (ledger.receipts.length >= DECISION_CHAIN_CAP) {
    return fail("BUDGET-CHAIN-CAP", "the sealed chain is at its cap", { chain_ok: true });
  }
  const verified = await verifyDecisionChain(ledger, { useCache: true });
  if (!verified.ok) {
    return fail("BUDGET-CHAIN", "sealed chain does not verify", { chain_ok: false, errors: verified.errors, rows: [] });
  }
  const cap = bumpSeal(ledger, stamp.clock, null, null);
  if (cap.refuse) {
    return fail("BUDGET-SEAL-CAP", "the seal cap for this minute is spent", { chain_ok: true, cap: cap.refuse });
  }
  const rows = computeBudgetRows(ledger.receipts, windowMs, budget);
  const decisions = ledger.receipts.filter((rec) => rec && rec.event === "decision");
  const receipt = await append(ledger, {
    event: "budget_report",
    ts: stamp.iso,
    ts_ms: stamp.ts,
    window_ms: windowMs,
    budget,
    source: "sealed-chain",
    decision_count: decisions.length,
    decision_tip: decisions.length ? decisions[decisions.length - 1].hash : ZERO_HASH,
    rows,
  });
  rememberVerified(ledger);
  const over = rows.some((row) => row.over_budget === true);
  const empty = rows.length === 0;
  return {
    ok: true,
    spec: DECISION_BUDGET_SPEC,
    live: false,
    written: true,
    chain_ok: true,
    source: "sealed-chain",
    receipt,
    rows,
    over_budget: over,
    canary: over || empty,
    canary_hold: over || empty,
    promote: over === false && empty === false,
  };
}

/** Seal the read-only report as a receipt. Rows are recomputed here. Caller rows are ignored. */
export function sealBudgetReport(ledger, input = {}) {
  if (!ledger || !Array.isArray(ledger.receipts)) return Promise.resolve(fail("BUDGET-BAD-INPUT", "ledger is required"));
  return serial(ledger, () => sealBudgetReportLocked(ledger, input));
}

function gateHold(extra = {}) {
  return {
    ok: false,
    spec: DECISION_BUDGET_SPEC,
    rib: DECISION_BUDGET_RIB,
    live: false,
    written: false,
    promote: false,
    canary: true,
    canary_hold: true,
    over_budget: null,
    rollout: "canary",
    ...extra,
  };
}

/**
 * Fail closed. Promotion needs a verified chain, a seal clock, a non-empty
 * budget, the window that contains that clock, no over-budget window at or
 * before that clock, and an expected tip + length that match the ledger.
 * A caller-supplied report is recomputed from the chain. An empty row list holds.
 * Without the expected tip, a dropped tail or a rewritten chain cannot be
 * ruled out, so the gate holds.
 */
export async function canaryGate(report, agentVersion, options = {}) {
  if (!report || report.ok !== true || report.chain_ok === false || !Array.isArray(report.rows)) {
    return gateHold({ reason: "report" });
  }
  const version = cleanVersion(agentVersion);
  if (!version) return fail("BUDGET-BAD-VERSION", "agent_version must be a name, 1-64 chars [A-Za-z0-9._:+-]");
  const opts = options && typeof options === "object" ? options : {};
  const ledger = opts.ledger;
  if (!ledger || !Array.isArray(ledger.receipts)) return gateHold({ reason: "no_ledger", agent_version: version });
  const now = parseTime(opts.now);
  if (now == null) return gateHold({ reason: "no_clock", code: "BUDGET-BAD-TIME", agent_version: version });
  const windowMs = windowOf(opts.window_ms != null ? opts.window_ms : report.window_ms);
  if (windowMs == null) return gateHold({ reason: "window", code: "BUDGET-BAD-WINDOW", agent_version: version });
  const budget = normalizeBudget(opts.budget != null ? opts.budget : report.budget);
  if (!budget) return gateHold({ reason: "budget", code: "BUDGET-BAD-BUDGET", agent_version: version });
  if (opts.expected_tip == null || opts.expected_length == null) {
    return gateHold({
      reason: "tip_unanchored",
      tip_unanchored: true,
      agent_version: version,
      note: "Without an expected tip and length, a dropped tail or a fully rewritten chain still hash-links. The gate holds.",
    });
  }
  if (typeof opts.expected_tip !== "string" || !Number.isSafeInteger(opts.expected_length) || opts.expected_length < 0) {
    return gateHold({ reason: "tip_mismatch", code: "BUDGET-TIP-MISMATCH", agent_version: version });
  }
  const verified = await verifyDecisionChain(ledger, { useCache: true });
  if (!verified.ok) {
    return gateHold({ reason: "chain", code: "BUDGET-CHAIN", chain_ok: false, errors: verified.errors, agent_version: version });
  }
  if (verified.tip !== opts.expected_tip || verified.length !== opts.expected_length) {
    return gateHold({
      reason: "tip_mismatch",
      code: "BUDGET-TIP-MISMATCH",
      chain_ok: false,
      tip: verified.tip,
      length: verified.length,
      agent_version: version,
    });
  }
  const rows = computeBudgetRows(ledger.receipts, windowMs, budget);
  if (canonicalize(rows) !== canonicalize(report.rows)) {
    return gateHold({ reason: "forged_report", code: "BUDGET-REPORT-DIVERGE", chain_ok: false, agent_version: version });
  }
  const versionRows = rows.filter((row) => row.agent_version === version);
  if (!versionRows.length) {
    return gateHold({ reason: "no_sealed_decisions", agent_version: version, tip: verified.tip, length: verified.length });
  }
  const currentStart = Math.floor(now / windowMs) * windowMs;
  const current = versionRows.find((row) => row.window_start === currentStart);
  const rangeOver = versionRows.some((row) => row.window_start <= currentStart && row.over_budget === true);
  const futureOver = versionRows.some((row) => row.window_start > currentStart && row.over_budget === true);
  if (!current || rangeOver || futureOver) {
    const determined = rangeOver || futureOver || (current && current.over_budget === true);
    return gateHold({
      ok: determined === true,
      reason: !current ? "no_current_window" : "over_budget",
      over_budget: determined ? true : null,
      agent_version: version,
      window_start: current ? current.window_start : currentStart,
      window_end: current ? current.window_end : currentStart + windowMs,
      breaches: current && Array.isArray(current.breaches) ? current.breaches.slice() : [],
      tip: verified.tip,
      length: verified.length,
      total_actions: current ? current.total_actions : 0,
      refusals: current ? current.refusals : 0,
      rollbacks: current ? current.rollbacks : 0,
      checkpoint_misses: current ? current.checkpoint_misses : 0,
      reversed: current ? current.reversed : 0,
    });
  }
  return {
    ok: true,
    spec: DECISION_BUDGET_SPEC,
    live: false,
    agent_version: version,
    window_start: current.window_start,
    window_end: current.window_end,
    canary: false,
    canary_hold: false,
    promote: true,
    over_budget: false,
    breaches: current.breaches.slice(),
    rollout: "canary",
    tip: verified.tip,
    length: verified.length,
    tip_unanchored: false,
    total_actions: current.total_actions,
    refusals: current.refusals,
    rollbacks: current.rollbacks,
    checkpoint_misses: current.checkpoint_misses,
    reversed: current.reversed,
  };
}

/**
 * Synthetic run used by tests: seal each decision, then read the budget.
 * `seal: true` also seals the report receipt.
 */
export async function syntheticRun({ decisions, window_ms, budget, seal = false, now } = {}) {
  const ledger = createLedger();
  const list = Array.isArray(decisions) ? decisions : [];
  for (const decision of list) {
    const recorded = await recordDecision(ledger, decision);
    if (!recorded.ok) return { ...recorded, ledger };
  }
  const report = await readBudget(ledger, { window_ms, budget });
  if (!seal) return { ...report, ledger, sealed: null };
  if (!report.ok) return { ...report, ledger, sealed: null };
  const stamp = now != null ? now : list.length ? list[list.length - 1].now : 0;
  const sealed = await sealBudgetReport(ledger, { window_ms, budget, now: stamp });
  if (!sealed.ok) return { ...sealed, ledger, report };
  return { ...report, ledger, sealed, written: true };
}
