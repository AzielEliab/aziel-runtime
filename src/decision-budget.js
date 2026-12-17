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
 * the seal clock, a missing budget, an empty chain, a forged report, a tip
 * that was not stored with the ledger, or a chain or seal cap that is spent.
 * Gates recompute every body hash. The budget report is itself sealed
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
/** Largest tumbling window. A wider value is BUDGET-BAD-WINDOW. */
export const MAX_WINDOW_MS = 366 * 24 * 60 * 60 * 1000;
/** A decision time may sit this far ahead of the seal clock. Farther is BUDGET-BAD-TIME. */
export const CLOCK_SKEW_MS = 5_000;
/** Largest millisecond `Date` can render. Larger values are BUDGET-BAD-TIME, not a thrown range error. */
export const MAX_TIME_MS = 8_640_000_000_000_000;
/** Append-only cap for one in-process ledger. Past this, seals are refused. */
export const DECISION_CHAIN_CAP = 180;
/**
 * Per-minute seal cap, counted from the sealed receipts (seal_ms), not from
 * the ledger object. total and per_class sit under the chain cap so each one
 * can refuse while the chain still has room. A copied ledger sees the same
 * counts because they live on the receipts.
 * budget_report seals spend the total, the budget_report class, and each
 * version named in the report. A decision_id is not scoped to one version.
 * An exact replay (same id, class, version, and ts_ms) is idempotent. Any
 * other reuse is a collision. A numerator collision seals one marker for that
 * id and version. Repeats do not append. clearCapDrop names that marker seq
 * and must present the stored tip. The same report (window, budget, decision
 * tip) is a dedupe.
 */
export const DECISION_SEAL_CAP = Object.freeze({
  total: 170,
  per_version: 130,
  per_class: 160,
});

/** Rate numerators. A dropped record of any of these seals a cap_drop marker. An action does not. */
const NUMERATOR = new Set(["refusal", "rollback", "checkpoint_miss", "reversed"]);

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
    tip: ZERO_HASH,
    sealed_length: 0,
    receipts: [],
  };
}

/** Stored tip is a same-object record. An append is allowed only when it matches a fresh verify. */
function anchorGap(ledger, verified) {
  if (!verified || verified.ok !== true) return "BUDGET-CHAIN";
  if (typeof ledger.tip !== "string" || !Number.isSafeInteger(ledger.sealed_length)) return "BUDGET-TIP-UNANCHORED";
  if (ledger.tip !== verified.tip || ledger.sealed_length !== verified.length) return "BUDGET-TIP-MISMATCH";
  return null;
}

function hasExplicitZone(text) {
  return /(?:Z|[+-]\d{2}:\d{2})$/.test(text);
}

function parseTime(now) {
  let ms = null;
  if (typeof now === "number") {
    if (!Number.isSafeInteger(now)) return null;
    ms = now;
  } else if (typeof now === "string") {
    const text = now.trim();
    // A string with no zone is not UTC and is not local. It is refused.
    if (!hasExplicitZone(text)) return null;
    const parsed = Date.parse(text);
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

function foldDecision(groups, rec, windowMs) {
  if (!rec || rec.event !== "decision") return false;
  const version = cleanVersion(rec.agent_version);
  const field = COUNT_FIELD[rec.decision_class];
  if (!version || version !== rec.agent_version || !field) return false;
  if (!Number.isInteger(rec.ts_ms) || rec.ts_ms < 0) return false;
  const start = Math.floor(rec.ts_ms / windowMs) * windowMs;
  const key = `${version}\0${start}`;
  let row = groups.get(key);
  if (!row) {
    row = { agent_version: version, window_start: start, window_end: start + windowMs, ...emptyCounts() };
    groups.set(key, row);
  }
  row[field] += 1;
  return true;
}

function rowsFromGroups(groups, budget) {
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

/**
 * Read-only counts from decision receipts. Budget-report receipts are not actions.
 * @param {object[]} receipts
 * @param {number} windowMs
 * @param {object} budget normalized ppm caps
 */
export function computeBudgetRows(receipts, windowMs, budget) {
  const groups = new Map();
  for (const rec of receipts || []) foldDecision(groups, rec, windowMs);
  return rowsFromGroups(groups, budget);
}

async function hashBody(rec) {
  const { hash, ...body } = rec;
  return sha256Hex(canonicalize(body));
}

const writeQueue = new WeakMap();

function minuteOf(ms) {
  return Math.floor(ms / 60000);
}

function sealStamp(rec) {
  if (!rec) return null;
  if (Number.isInteger(rec.seal_ms)) return rec.seal_ms;
  if (Number.isInteger(rec.ts_ms)) return rec.ts_ms;
  return null;
}

function sealMinuteCounts(receipts) {
  const byMinute = new Map();
  for (const rec of receipts || []) {
    if (!rec || (rec.event !== "decision" && rec.event !== "budget_report")) continue;
    const ms = sealStamp(rec);
    if (!Number.isInteger(ms)) continue;
    const minute = minuteOf(ms);
    let bucket = byMinute.get(minute);
    if (!bucket) {
      bucket = { total: 0, version: new Map(), cls: new Map() };
      byMinute.set(minute, bucket);
    }
    bucket.total += 1;
    const cls = rec.event === "budget_report" ? "budget_report" : rec.decision_class;
    if (cls) bucket.cls.set(cls, (bucket.cls.get(cls) || 0) + 1);
    if (rec.event === "decision" && rec.agent_version) {
      bucket.version.set(rec.agent_version, (bucket.version.get(rec.agent_version) || 0) + 1);
    }
    if (rec.event === "budget_report" && Array.isArray(rec.rows)) {
      const seen = new Set();
      for (const row of rec.rows) {
        const version = row && row.agent_version;
        if (!version || seen.has(version)) continue;
        seen.add(version);
        bucket.version.set(version, (bucket.version.get(version) || 0) + 1);
      }
    }
  }
  return byMinute;
}

function capExhausted(receipts) {
  for (const bucket of sealMinuteCounts(receipts).values()) {
    if (bucket.total >= DECISION_SEAL_CAP.total) return "total";
    for (const count of bucket.cls.values()) {
      if (count >= DECISION_SEAL_CAP.per_class) return "class";
    }
    for (const count of bucket.version.values()) {
      if (count >= DECISION_SEAL_CAP.per_version) return "version";
    }
  }
  return null;
}

function capRefuse(receipts, minute, versions, decisionClass) {
  const bucket = sealMinuteCounts(receipts).get(minute) || { total: 0, version: new Map(), cls: new Map() };
  if (bucket.total >= DECISION_SEAL_CAP.total) return "total";
  if (decisionClass && (bucket.cls.get(decisionClass) || 0) >= DECISION_SEAL_CAP.per_class) return "class";
  for (const version of versions || []) {
    if (version && (bucket.version.get(version) || 0) >= DECISION_SEAL_CAP.per_version) return "version";
  }
  return null;
}

function duplicateReport(receipts, windowMs, budget, decisionTip) {
  let body;
  try {
    body = canonicalize(budget);
  } catch {
    return false;
  }
  return (receipts || []).some((rec) => {
    if (!rec || rec.event !== "budget_report" || rec.window_ms !== windowMs || rec.decision_tip !== decisionTip) return false;
    try {
      return canonicalize(rec.budget) === body;
    } catch {
      return false;
    }
  });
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

export async function verifyDecisionChain(ledger) {
  const errors = [];
  if (!ledger || !Array.isArray(ledger.receipts)) {
    return { ok: false, errors: [{ seq: null, error: "BUDGET-BAD-INPUT" }], tip: ZERO_HASH, length: 0, live: false };
  }
  const receipts = ledger.receipts;
  if (receipts.length > DECISION_CHAIN_CAP) {
    return {
      ok: false,
      errors: [{ seq: null, error: "BUDGET-CHAIN-CAP" }],
      tip: ZERO_HASH,
      length: receipts.length,
      live: false,
      spec: DECISION_BUDGET_SPEC,
      cached: false,
      folds: 0,
    };
  }
  const seenIds = new Set();
  const decisions = [];
  const windows = new Map();
  let folds = 0;
  let prev = ZERO_HASH;
  for (let i = 0; i < receipts.length; i++) {
    const rec = receipts[i];
    const seq = rec && rec.seq;
    if (!rec || rec.kind !== DECISION_BUDGET_KIND) errors.push({ seq, error: "kind" });
    if (!rec || rec.spec !== DECISION_BUDGET_SPEC) errors.push({ seq, error: "spec" });
    if (!rec || rec.live !== false) errors.push({ seq, error: "live" });
    if (!rec || rec.seq !== i + 1) errors.push({ seq, error: "seq" });
    if (!rec || rec.prev_hash !== prev) errors.push({ seq, error: "prev_hash_mismatch" });
    if (!rec || (rec.event !== "decision" && rec.event !== "budget_report" && rec.event !== "cap_drop" && rec.event !== "cap_clear")) {
      errors.push({ seq, error: "event" });
    }
    if (rec && rec.event === "cap_clear") {
      const target = receipts.find((row) => row && row.seq === rec.clears_seq);
      const targetOk = target && target.event === "cap_drop" && target.seq < rec.seq;
      const labelOk =
        typeof rec.actor === "string" &&
        rec.actor.length > 0 &&
        typeof rec.reason === "string" &&
        rec.reason.length > 0 &&
        rec.caller_asserted === true &&
        rec.operator_identity === "none";
      if (!Number.isInteger(rec.clears_seq) || rec.clears_seq < 1 || !targetOk || !labelOk) {
        errors.push({ seq, error: "CAP-CLEAR-SHAPE" });
      }
    }
    if (rec && rec.event === "cap_drop") {
      const version = cleanVersion(rec.agent_version);
      if (
        !Number.isInteger(rec.drop_count) ||
        rec.drop_count < 0 ||
        !version ||
        version !== rec.agent_version ||
        !NUMERATOR.has(rec.decision_class) ||
        (rec.cap !== "class" && rec.cap !== "version" && rec.cap !== "total" && rec.cap !== "id") ||
        rec.hold_all !== false ||
        !Number.isInteger(rec.ts_ms) ||
        rec.ts_ms < 0 ||
        !Number.isInteger(rec.seal_ms) ||
        rec.seal_ms < 0
      ) {
        errors.push({ seq, error: "CAP-DROP-SHAPE" });
      }
    }
    const hashOk = rec && typeof rec.hash === "string" && /^[0-9a-f]{64}$/.test(rec.hash) && rec.hash !== ZERO_HASH;
    let expect = null;
    if (hashOk) {
      try {
        expect = await hashBody(rec);
      } catch {
        expect = null;
      }
    }
    if (!hashOk || rec.hash !== expect) errors.push({ seq, error: "hash_mismatch" });
    if (rec && rec.event === "decision") {
      const shape = decisionShapeError(rec);
      if (shape) errors.push({ seq, error: shape });
      if (rec.decision_id) {
        const dupKey = `${rec.agent_version}\0${rec.decision_class}\0${rec.decision_id}`;
        if (seenIds.has(dupKey)) errors.push({ seq, error: "DECISION-DUP-ID" });
        seenIds.add(dupKey);
      }
      decisions.push(rec);
    }
    if (rec && rec.event === "budget_report" && rec.hash === expect) {
      const budget = normalizeBudget(rec.budget);
      const windowMs = windowOf(rec.window_ms);
      // N26: this budget check is load-bearing. A truthy but un-normalized budget is not a cap.
      if (!budget || windowMs == null || !Array.isArray(rec.rows)) {
        errors.push({ seq, error: "BUDGET-REPORT-SHAPE" });
      } else if (canonicalize(budget) !== canonicalize(rec.budget)) {
        errors.push({ seq, error: "BUDGET-REPORT-SHAPE" });
      } else {
        let state = windows.get(windowMs);
        if (!state) {
          state = { next: 0, groups: new Map() };
          windows.set(windowMs, state);
        }
        for (; state.next < decisions.length; state.next += 1) {
          foldDecision(state.groups, decisions[state.next], windowMs);
          folds += 1;
        }
        const rows = rowsFromGroups(state.groups, budget);
        if (canonicalize(rows) !== canonicalize(rec.rows)) {
          errors.push({ seq, error: "BUDGET-REPORT-DIVERGE" });
        }
      }
    }
    prev = rec && typeof rec.hash === "string" ? rec.hash : prev;
  }
  const lastHash = receipts.length ? receipts[receipts.length - 1].hash : ZERO_HASH;
  if (receipts.length > 0 && lastHash === ZERO_HASH) errors.push({ seq: receipts.length, error: "hash_mismatch" });
  const tip = receipts.length && typeof lastHash === "string" && /^[0-9a-f]{64}$/.test(lastHash) && lastHash !== ZERO_HASH ? lastHash : ZERO_HASH;
  return {
    ok: errors.length === 0,
    errors,
    tip,
    length: receipts.length,
    live: false,
    spec: DECISION_BUDGET_SPEC,
    cached: false,
    folds,
  };
}

async function append(ledger, fields, verified) {
  const gap = anchorGap(ledger, verified);
  if (gap) return fail(gap, "the stored tip does not match the verified chain", { chain_ok: gap === "BUDGET-CHAIN" ? false : true });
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
  ledger.tip = rec.hash;
  ledger.sealed_length = ledger.receipts.length;
  return { ok: true, receipt: rec };
}

function idMarkerFor(ledger, agent_version, decision_id) {
  const cleared = clearedSeqs(ledger.receipts);
  return (ledger.receipts || []).find(
    (rec) =>
      rec &&
      rec.event === "cap_drop" &&
      rec.cap === "id" &&
      rec.agent_version === agent_version &&
      rec.decision_id === decision_id &&
      !cleared.has(rec.seq),
  );
}

/**
 * A numerator that reuses an id (different class, version, or ts_ms) seals one
 * cap-exempt marker for that id and version. A repeat does not append. An
 * action reuse writes nothing.
 */
async function sealIdMarker(ledger, verified, stamp, agent_version, decision_class, decision_id) {
  if (!NUMERATOR.has(decision_class)) {
    return fail("BUDGET-DUP-ID", "decision_id is already sealed", { chain_ok: true });
  }
  const prior = idMarkerFor(ledger, agent_version, decision_id);
  if (prior) {
    return fail("BUDGET-DUP-ID", "this id already holds this version", {
      chain_ok: true,
      cap: "id",
      drop_sealed: false,
      marker_reused: true,
      drop_count: 1,
      seq: prior.seq,
    });
  }
  if (ledger.receipts.length >= DECISION_CHAIN_CAP) {
    return fail("BUDGET-CHAIN-CAP", "the sealed chain is at its cap", { chain_ok: true });
  }
  const marked = await append(ledger, {
    event: "cap_drop",
    drop_count: 1,
    agent_version,
    decision_class,
    decision_id,
    cap: "id",
    hold_all: false,
    ts: stamp.iso,
    ts_ms: stamp.ts,
    seal_ms: stamp.clock,
  }, verified);
  if (marked.ok !== true) return marked;
  return fail("BUDGET-DUP-ID", "decision_id collides and a marker holds this version", {
    chain_ok: true,
    cap: "id",
    drop_sealed: true,
    drop_count: 1,
  });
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
  const verified = await verifyDecisionChain(ledger);
  if (!verified.ok) {
    return fail("BUDGET-CHAIN", "sealed chain does not verify", { chain_ok: false, errors: verified.errors });
  }
  const gap = anchorGap(ledger, verified);
  if (gap) return fail(gap, "the stored tip does not match the verified chain", { chain_ok: true });
  if (decision_id) {
    let exact = null;
    let collided = false;
    for (const rec of ledger.receipts) {
      if (!rec || rec.event !== "decision" || rec.decision_id !== decision_id) continue;
      if (rec.agent_version === agent_version && rec.decision_class === decision_class && rec.ts_ms === stamp.ts) exact = rec;
      else collided = true;
    }
    if (exact) {
      return {
        ok: true,
        spec: DECISION_BUDGET_SPEC,
        live: false,
        written: false,
        idempotent: true,
        receipt: exact,
        chain_ok: true,
      };
    }
    if (collided) return sealIdMarker(ledger, verified, stamp, agent_version, decision_class, decision_id);
  }
  const cap = capRefuse(ledger.receipts, minuteOf(stamp.clock), [agent_version], decision_class);
  if (cap) {
    if (NUMERATOR.has(decision_class) && ledger.receipts.length < DECISION_CHAIN_CAP) {
      const marked = await append(ledger, {
        event: "cap_drop",
        drop_count: 1,
        agent_version,
        decision_class,
        cap,
        hold_all: false,
        ts: stamp.iso,
        ts_ms: stamp.ts,
        seal_ms: stamp.clock,
      }, verified);
      if (marked.ok !== true) return marked;
      return fail("BUDGET-SEAL-CAP", "the seal cap for this minute is spent", {
        chain_ok: true,
        cap,
        drop_sealed: true,
        drop_count: 1,
      });
    }
    return fail("BUDGET-SEAL-CAP", "the seal cap for this minute is spent", { chain_ok: true, cap });
  }
  const fields = {
    event: "decision",
    decision_class,
    agent_version,
    ts: stamp.iso,
    ts_ms: stamp.ts,
    seal_ms: stamp.clock,
    policy_checkpoint: decision_class === "checkpoint_miss",
  };
  if (decision_id) fields.decision_id = decision_id;
  const appended = await append(ledger, fields, verified);
  if (appended.ok !== true) return appended;
  const receipt = appended.receipt;
  return {
    ok: true,
    spec: DECISION_BUDGET_SPEC,
    live: false,
    written: true,
    receipt,
    chain_ok: true,
  };
}

export function recordDecision(ledger, input) {
  if (input == null || typeof input !== "object" || Array.isArray(input)) {
    return Promise.resolve(fail("BUDGET-BAD-INPUT", "input is required"));
  }
  if (!ledger || typeof ledger !== "object" || !Array.isArray(ledger.receipts)) {
    return Promise.resolve(fail("BUDGET-BAD-INPUT", "ledger is required"));
  }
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
    promotion_decision: false,
    note: "readBudget().promote is a row summary. It is not a promotion decision. canaryGate decides promotion.",
    ...extra,
  };
}

function requireBudget(input) {
  if (!input || input.budget == null) return null;
  return normalizeBudget(input.budget);
}

function promotionBlock(ledger, verified) {
  if (!verified || verified.ok !== true) return { code: "BUDGET-CHAIN" };
  if (verified.length >= DECISION_CHAIN_CAP) return { code: "BUDGET-CHAIN-CAP" };
  if (typeof ledger.tip !== "string" || !Number.isSafeInteger(ledger.sealed_length)) return { tip_unanchored: true, code: "BUDGET-TIP-UNANCHORED" };
  if (ledger.tip !== verified.tip || ledger.sealed_length !== verified.length) return { code: "BUDGET-TIP-MISMATCH" };
  return null;
}

function holdReport(view, block) {
  return {
    ...view,
    promote: false,
    canary: true,
    canary_hold: true,
    tip_unanchored: block.tip_unanchored === true,
    code: block.code,
    cap: block.cap,
  };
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
  const verified = await verifyDecisionChain(ledger);
  if (!verified.ok) {
    return fail("BUDGET-CHAIN", "sealed chain does not verify", {
      chain_ok: false,
      errors: verified.errors,
      rows: [],
      source: "sealed-chain",
    });
  }
  const rows = computeBudgetRows(ledger.receipts, windowMs, budget);
  const view = reportView(rows, { window_ms: windowMs, budget, tip: verified.tip, length: verified.length });
  const block = promotionBlock(ledger, verified);
  if (block) return holdReport(view, block);
  return view;
}

export function readBudget(ledger, input) {
  if (input == null || typeof input !== "object" || Array.isArray(input)) {
    return Promise.resolve(fail("BUDGET-BAD-INPUT", "input is required"));
  }
  if (!ledger || typeof ledger !== "object" || !Array.isArray(ledger.receipts)) {
    return Promise.resolve(fail("BUDGET-BAD-INPUT", "ledger is required"));
  }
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
  const verified = await verifyDecisionChain(ledger);
  if (!verified.ok) {
    return fail("BUDGET-CHAIN", "sealed chain does not verify", { chain_ok: false, errors: verified.errors, rows: [] });
  }
  const gap = anchorGap(ledger, verified);
  if (gap) return fail(gap, "the stored tip does not match the verified chain", { chain_ok: true, rows: [] });
  const rows = computeBudgetRows(ledger.receipts, windowMs, budget);
  const decisions = ledger.receipts.filter((rec) => rec && rec.event === "decision");
  const decisionTip = decisions.length ? decisions[decisions.length - 1].hash : ZERO_HASH;
  if (duplicateReport(ledger.receipts, windowMs, budget, decisionTip)) {
    return fail("BUDGET-DEDUPE", "this budget report is already sealed", { chain_ok: true });
  }
  const versions = [];
  const seenVersions = new Set();
  for (const row of rows) {
    if (!row || seenVersions.has(row.agent_version)) continue;
    seenVersions.add(row.agent_version);
    versions.push(row.agent_version);
  }
  const cap = capRefuse(ledger.receipts, minuteOf(stamp.clock), versions, "budget_report");
  if (cap) {
    return fail("BUDGET-SEAL-CAP", "the seal cap for this minute is spent", { chain_ok: true, cap });
  }
  const appended = await append(ledger, {
    event: "budget_report",
    ts: stamp.iso,
    ts_ms: stamp.ts,
    seal_ms: stamp.clock,
    window_ms: windowMs,
    budget,
    source: "sealed-chain",
    decision_count: decisions.length,
    decision_tip: decisionTip,
    rows,
  }, verified);
  if (appended.ok !== true) return appended;
  const receipt = appended.receipt;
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
export function sealBudgetReport(ledger, input) {
  if (input == null || typeof input !== "object" || Array.isArray(input)) {
    return Promise.resolve(fail("BUDGET-BAD-INPUT", "input is required"));
  }
  if (!ledger || typeof ledger !== "object" || !Array.isArray(ledger.receipts)) {
    return Promise.resolve(fail("BUDGET-BAD-INPUT", "ledger is required"));
  }
  return serial(ledger, () => sealBudgetReportLocked(ledger, input));
}

const HIDDEN_TEXT = /[\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/;

function assertedText(value) {
  if (typeof value !== "string") return null;
  if (value.length < 1 || value.length > 80) return null;
  if (value.trim() !== value) return null;
  if (/[\u0000-\u001f]/.test(value)) return null;
  if (HIDDEN_TEXT.test(value)) return null;
  return value;
}

/**
 * Tip-guarded ledger-holder clear. Names one marker seq. The caller must
 * present the tip and length already stored on the ledger. actor and reason
 * are caller-asserted and are stored on the receipt. operator_identity is
 * none. This runtime holds no separate key. A wrong tip writes nothing. A
 * clear whose clock is before the marker is refused. A chain at
 * DECISION_CHAIN_CAP cannot take the clear; rotate by opening a new ledger.
 * The old ledger stays hash-linked.
 */
async function clearCapDropLocked(ledger, input) {
  if (!ledger || !Array.isArray(ledger.receipts)) return fail("BUDGET-BAD-INPUT", "ledger is required");
  if (!Number.isSafeInteger(input.seq) || input.seq < 1) return fail("BUDGET-BAD-INPUT", "seq must name a marker");
  const actor = assertedText(input.actor);
  const reason = assertedText(input.reason);
  if (!actor || !reason) return fail("BUDGET-BAD-INPUT", "actor and reason are required and stay caller-asserted");
  const stamp = decisionStamp({ now: input.now });
  if (stamp.error) return fail("BUDGET-BAD-TIME", "clear time must be inside the time range");
  if (typeof input.expected_tip !== "string" || !/^[0-9a-f]{64}$/.test(input.expected_tip) || !Number.isSafeInteger(input.expected_length)) {
    return fail("BUDGET-TIP-REQUIRED", "expected_tip and expected_length are required");
  }
  if (ledger.receipts.length >= DECISION_CHAIN_CAP) {
    return fail("BUDGET-CHAIN-CAP", "the sealed chain is at its cap", { chain_ok: true });
  }
  const verified = await verifyDecisionChain(ledger);
  if (!verified.ok) return fail("BUDGET-CHAIN", "sealed chain does not verify", { chain_ok: false, errors: verified.errors });
  const gap = anchorGap(ledger, verified);
  if (gap) return fail(gap, "the stored tip does not match the verified chain", { chain_ok: true });
  if (input.expected_tip !== ledger.tip || input.expected_length !== ledger.sealed_length) {
    return fail("BUDGET-TIP-MISMATCH", "the caller tip does not match the stored tip", { chain_ok: true });
  }
  const marker = ledger.receipts.find((rec) => rec && rec.seq === input.seq && rec.event === "cap_drop");
  if (!marker) return fail("BUDGET-BAD-INPUT", "seq is not a cap_drop marker", { chain_ok: true });
  if (stamp.clock < marker.seal_ms) return fail("BUDGET-BAD-TIME", "a clear cannot predate its marker", { chain_ok: true });
  const already = ledger.receipts.find((rec) => rec && rec.event === "cap_clear" && rec.clears_seq === input.seq);
  if (already) {
    return { ok: true, spec: DECISION_BUDGET_SPEC, live: false, written: false, idempotent: true, receipt: already, chain_ok: true, seq: input.seq };
  }
  const appended = await append(ledger, {
    event: "cap_clear",
    clears_seq: input.seq,
    actor,
    reason,
    caller_asserted: true,
    operator_identity: "none",
    ts: stamp.iso,
    ts_ms: stamp.ts,
    seal_ms: stamp.clock,
  }, verified);
  if (appended.ok !== true) return appended;
  return {
    ok: true,
    spec: DECISION_BUDGET_SPEC,
    live: false,
    written: true,
    chain_ok: true,
    receipt: appended.receipt,
    seq: input.seq,
  };
}

export function clearCapDrop(ledger, input) {
  if (input == null || typeof input !== "object" || Array.isArray(input)) {
    return Promise.resolve(fail("BUDGET-BAD-INPUT", "input is required"));
  }
  if (!ledger || typeof ledger !== "object" || !Array.isArray(ledger.receipts)) {
    return Promise.resolve(fail("BUDGET-BAD-INPUT", "ledger is required"));
  }
  return serial(ledger, () => clearCapDropLocked(ledger, input));
}

function budgetFromSealedPresent(receipts, windowMs) {
  return (receipts || []).some((rec) => rec && rec.event === "budget_report" && rec.window_ms === windowMs && normalizeBudget(rec.budget));
}

/** Per-key minimum of the caller caps and every sealed report for this window. A later lax report does not loosen an earlier cap. */
function strictestBudget(receipts, windowMs, callerBudget) {
  const sources = [];
  if (callerBudget) sources.push(callerBudget);
  for (const rec of receipts || []) {
    if (!rec || rec.event !== "budget_report" || rec.window_ms !== windowMs) continue;
    const normalized = normalizeBudget(rec.budget);
    if (normalized) sources.push(normalized);
  }
  if (!sources.length) return null;
  const out = {};
  for (const source of sources) {
    for (const key of Object.keys(source)) {
      const ppm = source[key];
      if (!Number.isInteger(ppm)) continue;
      out[key] = out[key] == null ? ppm : Math.min(out[key], ppm);
    }
  }
  return Object.keys(out).length ? out : null;
}

/**
 * A drop holds only the version that lost the record. The window is the decision
 * time (`ts_ms`), not the seal time. A later minute does not clear an earlier drop.
 * A marker dated ahead of the gate, within the seal skew, still holds this window.
 * `drop_count` below 1 does not hold.
 */
function clearedSeqs(receipts) {
  const cleared = new Set();
  for (const rec of receipts || []) {
    if (rec && rec.event === "cap_clear" && Number.isInteger(rec.clears_seq)) cleared.add(rec.clears_seq);
  }
  return cleared;
}

function capDropHold(receipts, version, windowMs, currentStart, now) {
  const cleared = clearedSeqs(receipts);
  for (const rec of receipts || []) {
    if (!rec || rec.event !== "cap_drop" || rec.agent_version !== version || cleared.has(rec.seq)) continue;
    if (!Number.isInteger(rec.drop_count) || rec.drop_count < 1) continue;
    if (!Number.isInteger(rec.ts_ms) || rec.ts_ms < 0) continue;
    const start = Math.floor(rec.ts_ms / windowMs) * windowMs;
    const legalLead = Number.isInteger(rec.seal_ms) && rec.ts_ms <= rec.seal_ms + CLOCK_SKEW_MS;
    const futureWithinSkew = start > currentStart && legalLead && Number.isInteger(now) && now <= rec.ts_ms;
    if (start > currentStart && !futureWithinSkew) continue;
    return rec;
  }
  return null;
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
    promotion_decision: true,
    ...extra,
  };
}

/**
 * Fail closed. The caller must pass expected_tip and expected_length.
 * They have to match the stored anchor and a fresh verify of the chain.
 * ledger.tip and sealed_length are fields on the ledger object. They are not an
 * independent shelf. A caller who can write those fields can point them at a
 * chain. The gate still requires that caller to pass the same tip again.
 * Omitting the caller tip does not promote. A wrong caller tip or length holds.
 * The gate caps are the per-key minimum of the caller caps and every sealed
 * budget_report for this window_ms. A later or looser report does not win.
 * opts.budget, when present, has to normalize. NaN, a string, a negative
 * rate, Infinity, or an unknown key is BUDGET-BAD-BUDGET. The report budget
 * is not a substitute. When the caller omits opts.budget, the gate uses the
 * report budget. The evaluation clock stays caller-asserted either way.
 * readBudget().promote is not this decision.
 * A dropped refusal, rollback, checkpoint miss, or reversed record seals a
 * cap-exempt cap_drop marker for that version only, including a total-cap
 * drop and an id collision (cap "id"). It does not hold every version.
 * The marker window is the decision time. A later minute does not clear it.
 * clearCapDrop is a tip-guarded ledger-holder clear. It names one marker seq.
 * actor and reason on that receipt are caller-asserted. operator_identity is
 * none. A cleared id marker does not count, so the next collision seals a
 * new marker and holds again. The first retry that omits ts is a new
 * collision: it seals one marker and holds. Only a later repeat of that same
 * id and version appends nothing, and that repeat still holds.
 * A marker dated ahead of the gate, within the seal skew, holds the current
 * window. The chain cap holds every version.
 */
export async function canaryGate(report, agentVersion, options = {}) {
  try {
    return await decideCanary(report, agentVersion, options);
  } catch {
    return gateHold({ reason: "threw", code: "BUDGET-GATE-HOLD" });
  }
}

async function decideCanary(report, agentVersion, options = {}) {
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
  let callerBudget = null;
  if (Object.prototype.hasOwnProperty.call(opts, "budget")) {
    callerBudget = normalizeBudget(opts.budget);
    if (!callerBudget) {
      return gateHold({
        reason: "budget",
        code: "BUDGET-BAD-BUDGET",
        agent_version: version,
        note: "opts.budget is present and does not normalize. The report budget is not a substitute.",
      });
    }
  } else {
    callerBudget = normalizeBudget(report.budget);
  }
  const budget = strictestBudget(ledger.receipts, windowMs, callerBudget);
  const sealedBudget = budgetFromSealedPresent(ledger.receipts, windowMs);
  if (!budget) return gateHold({ reason: "budget", code: "BUDGET-BAD-BUDGET", agent_version: version });
  if (typeof opts.expected_tip !== "string" || !/^[0-9a-f]{64}$/.test(opts.expected_tip) || !Number.isSafeInteger(opts.expected_length)) {
    return gateHold({
      reason: "tip_required",
      code: "BUDGET-TIP-REQUIRED",
      tip_unanchored: true,
      agent_version: version,
      note: "expected_tip and expected_length are required. ledger.tip is not an external shelf.",
    });
  }
  if (typeof ledger.tip !== "string" || !Number.isSafeInteger(ledger.sealed_length)) {
    return gateHold({ reason: "tip_unanchored", code: "BUDGET-TIP-UNANCHORED", tip_unanchored: true, agent_version: version });
  }
  if (opts.expected_tip !== ledger.tip) {
    return gateHold({ reason: "caller_tip", code: "BUDGET-TIP-MISMATCH", agent_version: version });
  }
  if (opts.expected_length !== ledger.sealed_length) {
    return gateHold({ reason: "caller_length", code: "BUDGET-TIP-MISMATCH", agent_version: version });
  }
  const verified = await verifyDecisionChain(ledger);
  if (!verified.ok) {
    return gateHold({ reason: "chain", code: "BUDGET-CHAIN", chain_ok: false, errors: verified.errors, agent_version: version });
  }
  if (verified.tip !== ledger.tip || verified.length !== ledger.sealed_length) {
    return gateHold({
      reason: "tip_mismatch",
      code: "BUDGET-TIP-MISMATCH",
      chain_ok: false,
      tip: verified.tip,
      length: verified.length,
      agent_version: version,
    });
  }
  if (verified.length >= DECISION_CHAIN_CAP) {
    return gateHold({ reason: "chain_cap", code: "BUDGET-CHAIN-CAP", agent_version: version, tip: verified.tip, length: verified.length });
  }
  const minuteBucket = sealMinuteCounts(ledger.receipts).get(minuteOf(now));
  const versionSpent = minuteBucket && (minuteBucket.version.get(version) || 0) >= DECISION_SEAL_CAP.per_version;
  const totalSpent = minuteBucket && minuteBucket.total >= DECISION_SEAL_CAP.total;
  if (versionSpent || totalSpent) {
    return gateHold({
      reason: "seal_cap",
      code: "BUDGET-SEAL-CAP",
      cap: totalSpent ? "total" : "version",
      agent_version: version,
      tip: verified.tip,
      length: verified.length,
      note: "This hold is the evaluation minute. The next minute can promote. Another version is not held by this version's cap.",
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
  const drop = capDropHold(ledger.receipts, version, windowMs, currentStart, now);
  if (drop) {
    return gateHold({
      reason: "cap_drop",
      code: "BUDGET-CAP-DROP",
      cap: drop.cap,
      drop_count: drop.drop_count,
      drop_class: drop.decision_class,
      agent_version: version,
      tip: verified.tip,
      length: verified.length,
      note: "A refusal was dropped by a seal cap. The next minute does not clear it.",
    });
  }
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
    promotion_decision: true,
    budget_source: sealedBudget ? "strictest" : "caller",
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
