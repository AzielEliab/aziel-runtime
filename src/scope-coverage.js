/**
 * RIB-076 / AZRT-SCOPE-COVERAGE-1.0 — evaluated scope and target coverage on audit/check receipts.
 *
 * Source post: @WahlSteve. "Zero issues" only means something if the target was reached.
 *
 * An audit or check call may declare its evaluated scope and the targets it required:
 *   scope_coverage: { declared_scope, required_targets?, targets_checked?, targets_missing?, targets_skipped? }
 * The runtime stamps a normalized copy into the hash-linked receipt (FragGate ledger row or
 * session exec receipt):
 *   { spec, declared_scope, required_targets, targets_checked, targets_missing, targets_skipped,
 *     checked_count, coverage_status, truncated? }
 * coverage_status is computed by the runtime, never taken from the caller:
 *   vacuous  — checked_count is 0 (a declared scope_coverage object over zero checked targets)
 *   partial  — some targets were checked, but a required target is missing or was skipped,
 *              or the declaration was truncated (truncated: true)
 *   complete — every required target was checked and none is missing or skipped
 * truncated: true is stamped when a target list held more than MAX_COVERAGE_TARGETS distinct
 * targets, when a target name or declared_scope was longer than its cap, or when the derived
 * targets_missing list overflowed the cap. A truncated stamp is never complete.
 * verify flags a passing ("zero issues") receipt whose coverage is vacuous, and fails closed
 * when a stamped coverage_status or checked_count does not match the stamped lists.
 * Receipts without scope_coverage are unchanged.
 *
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { AsyncLocalStorage } from "node:async_hooks";

export const SCOPE_COVERAGE_SPEC = "AZRT-SCOPE-COVERAGE-1.0";
export const SCOPE_COVERAGE_BACKLOG = "RIB-076";
export const SCOPE_COVERAGE_LIVE = false;
export const SCOPE_COVERAGE_VACUOUS = "SCOPE-COVERAGE-VACUOUS";
export const SCOPE_COVERAGE_MISMATCH = "SCOPE-COVERAGE-MISMATCH";
export const SCOPE_COVERAGE_INVALID = "SCOPE-COVERAGE-INVALID";
export const COVERAGE_STATUSES = Object.freeze(["complete", "partial", "vacuous"]);
export const MAX_COVERAGE_TARGETS = 64;
export const MAX_TARGET_CHARS = 200;
export const MAX_DECLARED_SCOPE_CHARS = 512;

const coverageAls = new AsyncLocalStorage();
const CHECK_OP = /(^|[_-])(audit|check)([_-]|$)/i;
const NAMED_CHECK_TOOLS = new Set(["decisiongate_check"]);

function cleanText(value, max) {
  if (typeof value !== "string") return null;
  const text = value.normalize("NFKC").trim();
  if (!text) return null;
  return text.length > max ? text.slice(0, max) : text;
}

/** True when a string is non-empty after NFKC + trim and longer than max (it would be clipped). */
function overCap(value, max) {
  if (typeof value !== "string") return false;
  return value.normalize("NFKC").trim().length > max;
}

/**
 * Distinct cleaned names, capped at MAX_COVERAGE_TARGETS. Scans the whole list (no early break)
 * so overflow past the cap is detected: truncated is true when more than the cap distinct names
 * exist or any name is longer than MAX_TARGET_CHARS.
 */
function cleanListInfo(value) {
  if (!Array.isArray(value)) return { list: [], truncated: false };
  const out = [];
  let truncated = false;
  for (const item of value) {
    if (overCap(item, MAX_TARGET_CHARS)) truncated = true;
    const text = cleanText(item, MAX_TARGET_CHARS);
    if (!text || out.includes(text)) continue;
    if (out.length >= MAX_COVERAGE_TARGETS) {
      truncated = true;
      continue;
    }
    out.push(text);
  }
  return { list: out, truncated };
}

function cleanList(value) {
  return cleanListInfo(value).list;
}

/** declared_scope is kept as a non-empty string or a list of names. Anything else is null. */
function cleanDeclaredScopeInfo(value) {
  if (Array.isArray(value)) {
    const info = cleanListInfo(value);
    return { value: info.list.length ? info.list : null, truncated: info.truncated };
  }
  return { value: cleanText(value, MAX_DECLARED_SCOPE_CHARS), truncated: overCap(value, MAX_DECLARED_SCOPE_CHARS) };
}

function cleanDeclaredScope(value) {
  return cleanDeclaredScopeInfo(value).value;
}

/** True for audit/check tools and ops (decisiongate_check, *_check, check-*, audit, ...). */
export function isAuditOrCheckCall({ tool = null, op = null } = {}) {
  if (tool && NAMED_CHECK_TOOLS.has(String(tool))) return true;
  if (op && CHECK_OP.test(String(op))) return true;
  if (tool && CHECK_OP.test(String(tool))) return true;
  return false;
}

function statusOf({ required, checked, missing, skipped, checkedCount, truncated }) {
  // RIB-076 P3-3: zero checked targets is never evidence, whatever was declared.
  if (checkedCount === 0) return "vacuous";
  const checkedSet = new Set(checked);
  const requiredUnmet = required.some((t) => !checkedSet.has(t));
  if (missing.length > 0 || skipped.length > 0 || requiredUnmet) return "partial";
  // RIB-076 P2: a truncated declaration can never claim complete.
  if (truncated) return "partial";
  return "complete";
}

/**
 * Normalize a caller declaration. Returns null when absent or not an object.
 * coverage_status and checked_count from the caller are ignored and recomputed.
 */
export function normalizeScopeCoverage(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const declaredInfo = cleanDeclaredScopeInfo(raw.declared_scope);
  const declared_scope = declaredInfo.value;
  const requiredInfo = cleanListInfo(raw.required_targets);
  const checkedInfo = cleanListInfo(raw.targets_checked);
  const missingInfo = cleanListInfo(raw.targets_missing);
  const skippedInfo = cleanListInfo(raw.targets_skipped);
  const required_targets = requiredInfo.list;
  const targets_checked = checkedInfo.list;
  const checkedSet = new Set(targets_checked);
  const targets_missing = missingInfo.list.filter((t) => !checkedSet.has(t));
  let missingOverflow = false;
  for (const t of required_targets) {
    if (!checkedSet.has(t) && !targets_missing.includes(t)) {
      if (targets_missing.length >= MAX_COVERAGE_TARGETS) {
        missingOverflow = true;
        continue;
      }
      targets_missing.push(t);
    }
  }
  const targets_skipped = skippedInfo.list.filter((t) => !checkedSet.has(t));
  const checked_count = targets_checked.length;
  // A stamped truncated: true is carried forward, so re-normalizing a stamp stays truncated
  // (the dropped targets are not in the stamp). A caller value can only make a stamp stricter.
  const truncated =
    raw.truncated === true ||
    declaredInfo.truncated ||
    requiredInfo.truncated ||
    checkedInfo.truncated ||
    missingInfo.truncated ||
    skippedInfo.truncated ||
    missingOverflow;
  const coverage_status = statusOf({
    required: required_targets,
    checked: targets_checked,
    missing: targets_missing,
    skipped: targets_skipped,
    checkedCount: checked_count,
    truncated,
  });
  return {
    spec: SCOPE_COVERAGE_SPEC,
    declared_scope,
    required_targets,
    targets_checked,
    targets_missing,
    targets_skipped,
    checked_count,
    coverage_status,
    ...(truncated ? { truncated: true } : {}),
  };
}

/** Pick the declaration from call args: top-level scope_coverage, else payload.scope_coverage. */
export function scopeCoverageFromArgs(args) {
  if (!args || typeof args !== "object") return null;
  if (args.scope_coverage !== undefined) return args.scope_coverage;
  const p = args.payload;
  if (p && typeof p === "object" && !Array.isArray(p) && p.scope_coverage !== undefined) return p.scope_coverage;
  return null;
}

/** Run fn with the normalized stamp bound to this call. Non-audit/check calls bind nothing. */
export function runWithScopeCoverage(raw, meta, fn) {
  const stamp = raw !== undefined && raw !== null && isAuditOrCheckCall(meta) ? normalizeScopeCoverage(raw) : null;
  return coverageAls.run(stamp, fn);
}

/** The stamp for the current call, or null. */
export function currentScopeCoverage() {
  const s = coverageAls.getStore();
  return s ? JSON.parse(JSON.stringify(s)) : null;
}

/** Stamp for a session exec receipt, only for audit/check ops. */
export function sessionScopeCoverage(raw, intent) {
  if (raw === undefined || raw === null) return null;
  if (!isAuditOrCheckCall({ op: intent && intent.op, tool: intent && intent.slug })) return null;
  return normalizeScopeCoverage(raw);
}

function sameList(a, b) {
  return Array.isArray(a) && a.length === b.length && a.every((v, i) => v === b[i]);
}

function shapeOk(sc) {
  if (!sc || typeof sc !== "object" || Array.isArray(sc)) return false;
  for (const k of ["required_targets", "targets_checked", "targets_missing", "targets_skipped"]) {
    if (!Array.isArray(sc[k]) || !sc[k].every((v) => typeof v === "string")) return false;
  }
  if (!(sc.declared_scope == null || typeof sc.declared_scope === "string" || Array.isArray(sc.declared_scope))) return false;
  if ("truncated" in sc && sc.truncated !== true) return false;
  return Number.isInteger(sc.checked_count) && COVERAGE_STATUSES.includes(sc.coverage_status);
}

function sameDeclared(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) return sameList(a, b);
  return (a ?? null) === (b ?? null);
}

function ledgerPass(row) {
  return row.refused !== true && row.code === "FG-OK";
}

function sessionPass(rec) {
  if (rec.event !== "exec") return false;
  const result = rec.payload && rec.payload.result;
  const status = result && Number(result.status);
  if (result && result.error) return false;
  if (rec.outcome === "failed") return false;
  return Number.isFinite(status) ? status >= 200 && status < 400 : true;
}

/**
 * Walk hash-linked rows. Rows without scope_coverage are skipped (legacy).
 * errors: malformed stamp, or stamped checked_count / coverage_status that does not recompute.
 * flags: a passing receipt with vacuous coverage.
 */
export function checkScopeCoverage(rows, { kind = "ledger" } = {}) {
  const errors = [];
  const flags = [];
  const counts = { stamped: 0, complete: 0, partial: 0, vacuous: 0 };
  for (const row of rows || []) {
    if (!row || row.scope_coverage == null) continue;
    const sc = row.scope_coverage;
    counts.stamped += 1;
    if (!shapeOk(sc)) {
      errors.push({ seq: row.seq, error: SCOPE_COVERAGE_INVALID });
      continue;
    }
    const again = normalizeScopeCoverage(sc);
    // RIB-076 P3-2: every normalized field must recompute exactly. A truncated stamp that
    // claims complete fails here (recomputed status is never complete when truncated).
    if (
      !again ||
      sc.spec !== again.spec ||
      !sameDeclared(sc.declared_scope, again.declared_scope) ||
      !sameList(sc.required_targets, again.required_targets) ||
      !sameList(sc.targets_checked, again.targets_checked) ||
      !sameList(sc.targets_missing, again.targets_missing) ||
      !sameList(sc.targets_skipped, again.targets_skipped) ||
      again.checked_count !== sc.checked_count ||
      again.coverage_status !== sc.coverage_status ||
      (sc.truncated === true) !== (again.truncated === true) ||
      (sc.truncated === true && sc.coverage_status === "complete")
    ) {
      errors.push({
        seq: row.seq,
        error: SCOPE_COVERAGE_MISMATCH,
        stamped: sc.coverage_status,
        recomputed: again ? again.coverage_status : null,
      });
      continue;
    }
    counts[sc.coverage_status] += 1;
    const pass = kind === "session" ? sessionPass(row) : ledgerPass(row);
    if (sc.coverage_status === "vacuous" && pass) {
      flags.push({
        seq: row.seq,
        flag: SCOPE_COVERAGE_VACUOUS,
        declared_scope: sc.declared_scope,
        required_targets: sc.required_targets,
        checked_count: 0,
        note: "This receipt reports a pass, but no declared target was checked. A zero-issues result over zero checked targets is not evidence.",
      });
    }
  }
  return {
    spec: SCOPE_COVERAGE_SPEC,
    backlog: SCOPE_COVERAGE_BACKLOG,
    live: SCOPE_COVERAGE_LIVE,
    ok: errors.length === 0 && flags.length === 0,
    status: errors.length ? "invalid" : flags.length ? "vacuous" : counts.stamped ? "covered" : "none",
    ...counts,
    errors,
    flags,
  };
}
