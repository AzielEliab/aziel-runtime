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
 * budget. While that version is over budget, the canary flag stops promoting
 * it. The budget report is itself sealed as a receipt on the same chain.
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
  if (typeof now === "number" && Number.isInteger(now) && now >= 0) return now;
  if (typeof now === "string" && now.trim()) {
    const ms = Date.parse(now);
    if (Number.isInteger(ms) && ms >= 0) return ms;
  }
  return null;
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
  return out;
}

function windowOf(value) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < 1 || n > MAX_WINDOW_MS) return null;
  return n;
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
    return { ok: false, errors: [{ seq: null, error: "BUDGET-BAD-INPUT" }], tip: ZERO_HASH, live: false };
  }
  const receipts = ledger.receipts;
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
  return {
    ok: errors.length === 0,
    errors,
    tip: receipts.length && typeof receipts[receipts.length - 1].hash === "string" ? receipts[receipts.length - 1].hash : ZERO_HASH,
    live: false,
    spec: DECISION_BUDGET_SPEC,
  };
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

export async function recordDecision(ledger, input = {}) {
  if (!ledger || !Array.isArray(ledger.receipts)) return fail("BUDGET-BAD-INPUT", "ledger is required");
  const now = parseTime(input.now);
  if (now == null) return fail("BUDGET-BAD-TIME", "now must be an integer millisecond time or an ISO timestamp");
  const agent_version = cleanVersion(input.agent_version);
  if (!agent_version) return fail("BUDGET-BAD-VERSION", "agent_version must be a name, 1-64 chars [A-Za-z0-9._:+-]");
  const decision_class = normalizeClass(input.class != null ? input.class : input.decision_class);
  if (!decision_class) return fail("BUDGET-BAD-CLASS", "class must be action, refusal, rollback, checkpoint_miss, or reversed");
  let decision_id;
  if (input.decision_id != null && input.decision_id !== "") {
    if (typeof input.decision_id !== "string" || !ID_RE.test(input.decision_id.trim()) || input.decision_id.trim() !== input.decision_id) {
      return fail("BUDGET-BAD-ID", "decision_id must be 1-80 chars [A-Za-z0-9_.:-]");
    }
    decision_id = input.decision_id;
  }
  const verified = await verifyDecisionChain(ledger);
  if (!verified.ok) {
    return fail("BUDGET-CHAIN", "sealed chain does not verify", { chain_ok: false, errors: verified.errors });
  }
  const fields = {
    event: "decision",
    decision_class,
    agent_version,
    ts: new Date(now).toISOString(),
    ts_ms: now,
    policy_checkpoint: decision_class === "checkpoint_miss",
  };
  if (decision_id) fields.decision_id = decision_id;
  const receipt = await append(ledger, fields);
  return {
    ok: true,
    spec: DECISION_BUDGET_SPEC,
    live: false,
    written: true,
    receipt,
    chain_ok: true,
  };
}

function reportView(rows, extra) {
  const over = rows.some((row) => row.over_budget === true);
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
    canary: over,
    promote: over === false,
    ...extra,
  };
}

/**
 * Read-only report. Walks the sealed chain. Does not append.
 * Caller totals on `input` are ignored.
 */
export async function readBudget(ledger, input = {}) {
  if (!ledger || !Array.isArray(ledger.receipts)) return fail("BUDGET-BAD-INPUT", "ledger is required");
  const windowMs = windowOf(input.window_ms);
  if (windowMs == null) return fail("BUDGET-BAD-WINDOW", "window_ms must be a positive integer");
  const budget = normalizeBudget(input.budget == null ? {} : input.budget);
  if (!budget) return fail("BUDGET-BAD-BUDGET", "budget caps must be rates from 0 to 1");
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
  return reportView(rows, { window_ms: windowMs, budget, tip: verified.tip });
}

/** Seal the read-only report as a receipt. Rows are recomputed here. Caller rows are ignored. */
export async function sealBudgetReport(ledger, input = {}) {
  if (!ledger || !Array.isArray(ledger.receipts)) return fail("BUDGET-BAD-INPUT", "ledger is required");
  const now = parseTime(input.now);
  if (now == null) return fail("BUDGET-BAD-TIME", "now must be an integer millisecond time or an ISO timestamp");
  const windowMs = windowOf(input.window_ms);
  if (windowMs == null) return fail("BUDGET-BAD-WINDOW", "window_ms must be a positive integer");
  const budget = normalizeBudget(input.budget == null ? {} : input.budget);
  if (!budget) return fail("BUDGET-BAD-BUDGET", "budget caps must be rates from 0 to 1");
  const verified = await verifyDecisionChain(ledger);
  if (!verified.ok) {
    return fail("BUDGET-CHAIN", "sealed chain does not verify", { chain_ok: false, errors: verified.errors, rows: [] });
  }
  const rows = computeBudgetRows(ledger.receipts, windowMs, budget);
  const decisions = ledger.receipts.filter((rec) => rec && rec.event === "decision");
  const receipt = await append(ledger, {
    event: "budget_report",
    ts: new Date(now).toISOString(),
    ts_ms: now,
    window_ms: windowMs,
    budget,
    source: "sealed-chain",
    decision_count: decisions.length,
    decision_tip: decisions.length ? decisions[decisions.length - 1].hash : ZERO_HASH,
    rows,
  });
  const over = rows.some((row) => row.over_budget === true);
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
    canary: over,
    promote: over === false,
  };
}

/** Latest window for one version. A broken report holds the canary and does not promote. */
export function canaryGate(report, agentVersion, windowStart) {
  if (!report || report.ok !== true || report.chain_ok === false) {
    return {
      ok: false,
      spec: DECISION_BUDGET_SPEC,
      live: false,
      canary: true,
      canary_hold: true,
      promote: false,
      over_budget: null,
      rollout: "canary",
    };
  }
  const version = cleanVersion(agentVersion);
  if (!version) return fail("BUDGET-BAD-VERSION", "agent_version must be a name, 1-64 chars [A-Za-z0-9._:+-]");
  let rows = (report.rows || []).filter((row) => row.agent_version === version);
  if (windowStart != null) rows = rows.filter((row) => row.window_start === windowStart);
  if (!rows.length) {
    return {
      ok: true,
      spec: DECISION_BUDGET_SPEC,
      live: false,
      agent_version: version,
      canary: false,
      canary_hold: false,
      promote: true,
      over_budget: false,
      rollout: "canary",
      reason: "no_sealed_decisions",
    };
  }
  const latest = rows.reduce((a, b) => (a.window_start >= b.window_start ? a : b));
  return {
    ok: true,
    spec: DECISION_BUDGET_SPEC,
    live: false,
    agent_version: version,
    window_start: latest.window_start,
    window_end: latest.window_end,
    canary: latest.canary === true,
    canary_hold: latest.canary === true,
    promote: latest.promote === true,
    over_budget: latest.over_budget === true,
    breaches: latest.breaches.slice(),
    rollout: "canary",
    total_actions: latest.total_actions,
    refusals: latest.refusals,
    rollbacks: latest.rollbacks,
    checkpoint_misses: latest.checkpoint_misses,
    reversed: latest.reversed,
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
