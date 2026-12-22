/**
 * RIB-063 / AZRT-TRAJECTORY-1.0 — trajectory verdict from checkpoints plus outcome.
 *
 * An expected-state spec (RIB-013) may declare required policy checkpoints.
 * Each named check must produce a sealed pass receipt before close. verify
 * reports a run as clean only when the terminal state matches the goal AND
 * every required checkpoint has a sealed pass. A missing checkpoint is a fail,
 * never an implicit pass. Outcome-only success with skipped checks seals as
 * trajectory_fail.
 *
 * Specs and receipts without checkpoints stay unchanged.
 *
 * AZRT-ANCHOR-COVERAGE-1.0 already uses the label RIB-063 for kill-to-page.
 * That path is a different module and is unchanged.
 *
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */

export const TRAJECTORY_SPEC = "AZRT-TRAJECTORY-1.0";
export const TRAJECTORY_BACKLOG = "RIB-063";
export const TRAJECTORY_LIVE = false;
export const TRAJECTORY_FAIL = "trajectory_fail";
export const TRAJECTORY_CLEAN = "clean";
export const CHECKPOINT_MISSING = "CHECKPOINT-MISSING";
export const CHECKPOINT_DECL_INVALID = "CHECKPOINT-DECL-INVALID";

const NAME_RE = /^[A-Za-z0-9._:-]{1,80}$/;

export function checkpointDeclError(raw) {
  if (raw === undefined) return null;
  if (!Array.isArray(raw)) return "checkpoints must be an array of unique short names.";
  const seen = new Set();
  for (const item of raw) {
    if (typeof item !== "string") return "each checkpoint must be a string name.";
    if (item.length > 80 || !NAME_RE.test(item)) return "each checkpoint name must match ^[A-Za-z0-9._:-]{1,80}$.";
    if (seen.has(item)) return "checkpoint names must be unique.";
    seen.add(item);
  }
  return null;
}

export function checkpointsOf(expect) {
  if (!expect || typeof expect !== "object") return [];
  const top = expect.checkpoints;
  const nested = expect.spec && typeof expect.spec === "object" ? expect.spec.checkpoints : undefined;
  if (top !== undefined && checkpointDeclError(top)) return [];
  if (nested !== undefined && checkpointDeclError(nested)) return [];
  const raw = top !== undefined ? top : nested;
  if (raw == null) return [];
  if (checkpointDeclError(raw)) return [];
  return raw.slice();
}

export function sealedCheckpointPasses(receipts) {
  const passed = new Set();
  for (const r of receipts || []) {
    if (!r || r.event !== "checkpoint") continue;
    const cp = r.checkpoint;
    if (!cp || typeof cp !== "object") continue;
    if (cp.pass === true && typeof cp.name === "string" && NAME_RE.test(cp.name)) passed.add(cp.name);
  }
  return passed;
}

function openReceiptOf(receipts) {
  return (receipts || []).find((r) => r && r.event === "open") || null;
}

export function evaluateTrajectory(receipts) {
  const list = (receipts || []).filter(Boolean);
  const open = openReceiptOf(list);
  const expect = open && open.expect ? open.expect : null;
  const top = expect ? expect.checkpoints : undefined;
  const nested = expect && expect.spec && typeof expect.spec === "object" ? expect.spec.checkpoints : undefined;
  const decls = [];
  if (top !== undefined) decls.push(top);
  if (nested !== undefined) decls.push(nested);
  if (decls.some((raw) => checkpointDeclError(raw) || (Array.isArray(raw) && raw.length > 0 && checkpointsOf({ checkpoints: raw }).length !== raw.length))) {
    return { spec: TRAJECTORY_SPEC, status: CHECKPOINT_DECL_INVALID, ok: false, required: [], missing: [], clean: false, decl_invalid: true };
  }
  const required = checkpointsOf(expect);
  if (required.length === 0) {
    return { spec: TRAJECTORY_SPEC, status: "no_checkpoints", ok: true, required: [], missing: [], clean: null };
  }
  const passed = sealedCheckpointPasses(list);
  const missing = required.filter((name) => !passed.has(name));
  const close = [...list].reverse().find((r) => r.event === "close") || null;
  const verdict = close && close.verdict ? close.verdict : null;
  const outcomePass = verdict ? verdict.pass === true : null;
  const trajectory_fail = missing.length > 0 || verdict && verdict.trajectory === TRAJECTORY_FAIL;
  const clean = missing.length === 0 && outcomePass === true;
  return {
    spec: TRAJECTORY_SPEC,
    status: trajectory_fail ? TRAJECTORY_FAIL : clean ? TRAJECTORY_CLEAN : missing.length ? TRAJECTORY_FAIL : "open",
    ok: missing.length === 0 && !(verdict && verdict.pass === true && missing.length > 0),
    required,
    missing,
    passed: [...passed],
    outcome_pass: outcomePass,
    clean: clean === true,
    trajectory_fail: trajectory_fail === true,
  };
}

export function checkTrajectory(receipts) {
  const report = evaluateTrajectory(receipts);
  const errors = [];
  if (report.decl_invalid) errors.push({ seq: null, error: CHECKPOINT_DECL_INVALID });
  if (report.required.length && report.missing.length) {
    const close = (receipts || []).some((r) => r && r.event === "close");
    if (close) {
      for (const name of report.missing) errors.push({ seq: null, error: CHECKPOINT_MISSING, checkpoint: name });
      errors.push({ seq: null, error: TRAJECTORY_FAIL });
    }
  }
  const close = [...(receipts || [])].reverse().find((r) => r && r.event === "close");
  if (close && close.verdict && close.verdict.pass === true && report.missing.length) {
    errors.push({ seq: close.seq, error: TRAJECTORY_FAIL });
  }
  return { ...report, ok: errors.length === 0, errors };
}

export function closeVerdictForTrajectory(receipts, verdict) {
  const report = evaluateTrajectory(receipts);
  if (!report.required.length) return verdict;
  if (report.missing.length === 0) {
    return verdict ? { ...verdict, trajectory: verdict.pass === true ? TRAJECTORY_CLEAN : TRAJECTORY_FAIL, computed_by_runtime: true } : verdict;
  }
  return {
    spec: verdict && verdict.spec ? verdict.spec : "AZRT-EXPECT-SPEC-1.0",
    pass: false,
    notes: verdict && verdict.notes ? verdict.notes : "required checkpoint missing",
    claimed_by: verdict && verdict.claimed_by ? verdict.claimed_by : "caller",
    computed_by_runtime: true,
    trajectory: TRAJECTORY_FAIL,
    missing_checkpoints: report.missing,
  };
}
