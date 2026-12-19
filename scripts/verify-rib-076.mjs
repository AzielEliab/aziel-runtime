/**
 * RIB-076 / AZRT-SCOPE-COVERAGE-1.0 — evaluated scope and target coverage on audit/check receipts.
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import {
  SCOPE_COVERAGE_VACUOUS,
  checkScopeCoverage,
  isAuditOrCheckCall,
  normalizeScopeCoverage,
} from "../src/scope-coverage.js";
import { fraggateCall, namedDecisiongateCheck } from "../src/fraggate/door.js";
import { buildRegistry } from "../src/fraggate/registry.js";
import { PRODUCTS } from "../src/index.js";
const REG = buildRegistry(PRODUCTS);
import { appendLedger, currentLedger, resetLedger, verifyLedger } from "../src/fraggate/ledger.js";
import { canonicalize, newSessionId, openSession, sha256Hex, verifyChainStrict } from "../src/session-core.js";

let n = 0;
const clone = (v) => JSON.parse(JSON.stringify(v));

// Unit: status rules
assert.equal(normalizeScopeCoverage({ declared_scope: "checkout", targets_checked: [] }).coverage_status, "vacuous");
assert.equal(normalizeScopeCoverage({ required_targets: ["checkout"], targets_checked: [] }).coverage_status, "vacuous");
assert.equal(normalizeScopeCoverage({ required_targets: ["a", "b"], targets_checked: ["a"] }).coverage_status, "partial");
assert.equal(normalizeScopeCoverage({ required_targets: ["a"], targets_checked: ["a"], coverage_status: "vacuous" }).coverage_status, "complete");
assert.equal(normalizeScopeCoverage({ declared_scope: "x", targets_checked: ["x"], checked_count: 0 }).checked_count, 1);
assert.equal(normalizeScopeCoverage(null), null);
assert.equal(isAuditOrCheckCall({ op: "lamb_check" }), true);
assert.equal(isAuditOrCheckCall({ tool: "decisiongate_check" }), true);
assert.equal(isAuditOrCheckCall({ op: "fold-preview" }), false);
n += 1;

async function dg(scope) {
  resetLedger();
  const args = { statement: "Check the checkout page.", evidence: ["page loaded"], values: ["clarity"], confirm: true };
  if (scope !== undefined) args.scope_coverage = scope;
  const out = await namedDecisiongateCheck(args, {});
  return { out, rows: clone(currentLedger().entries), verdict: await verifyLedger() };
}

// (e) legacy: no scope_coverage, receipt unchanged, verifies cleanly
const legacy = await dg(undefined);
assert.equal(legacy.rows.length >= 1, true);
for (const r of legacy.rows) assert.equal("scope_coverage" in r, false, "legacy row gained scope_coverage");
assert.equal(legacy.verdict.ok, true, JSON.stringify(legacy.verdict.breaks));
assert.equal(legacy.verdict.scope_coverage_status, "none");
n += 1;

// (a) declared scope, 0 checked -> vacuous, flagged by verify when the check passes
const vac = await dg({ declared_scope: "checkout page", required_targets: ["checkout"], targets_checked: [] });
const vacRow = vac.rows.find((r) => r.scope_coverage);
assert.ok(vacRow, "vacuous row not stamped: " + JSON.stringify(vac.out).slice(0, 400));
assert.equal(vacRow.scope_coverage.coverage_status, "vacuous");
assert.equal(vacRow.scope_coverage.checked_count, 0);
assert.deepEqual(vacRow.scope_coverage.targets_missing, ["checkout"]);
if (vacRow.refused !== true && vacRow.code === "FG-OK") {
  assert.equal(vac.verdict.ok, false, "vacuous pass not flagged");
  assert.equal(vac.verdict.scope_coverage.flags.some((f) => f.flag === SCOPE_COVERAGE_VACUOUS && f.seq === vacRow.seq), true);
} else {
  assert.equal(vac.verdict.scope_coverage.flags.length, 0);
}
console.log("decisiongate row:", vacRow.refused, vacRow.code, vacRow.gate);
n += 1;

// direct ledger rows for deterministic pass/refuse outcomes
async function ledgerRow(scope, refused = false) {
  resetLedger();
  const { runWithScopeCoverage } = await import("../src/scope-coverage.js");
  await runWithScopeCoverage(scope, { op: "check" }, () =>
    appendLedger({ asked: true, refused, code: refused ? "FG-GATE-REFUSE" : "FG-OK", name: "DecisionGATE", op: "check" }),
  );
  return { rows: clone(currentLedger().entries), verdict: await verifyLedger() };
}
const a1 = await ledgerRow({ declared_scope: "checkout", targets_checked: [] });
assert.equal(a1.rows[0].scope_coverage.coverage_status, "vacuous");
assert.equal(a1.verdict.ok, false);
assert.equal(a1.verdict.scope_coverage.flags[0].flag, SCOPE_COVERAGE_VACUOUS);
const a2 = await ledgerRow({ declared_scope: "checkout", targets_checked: [] }, true);
assert.equal(a2.verdict.scope_coverage.flags.length, 0, "a refusal is not a zero-issues pass");
n += 1;

// (b) partial
const b = await ledgerRow({ declared_scope: "checkout", required_targets: ["cart", "checkout"], targets_checked: ["cart"] });
assert.equal(b.rows[0].scope_coverage.coverage_status, "partial");
assert.deepEqual(b.rows[0].scope_coverage.targets_missing, ["checkout"]);
assert.equal(b.verdict.ok, true);
const b2 = await ledgerRow({ required_targets: ["cart", "pay"], targets_checked: ["cart"], targets_skipped: ["pay"] });
assert.equal(b2.rows[0].scope_coverage.coverage_status, "partial");
n += 1;

// (c) complete with 0 issues passes verify
const c = await ledgerRow({ declared_scope: "checkout", required_targets: ["cart", "checkout"], targets_checked: ["cart", "checkout"] });
assert.equal(c.rows[0].scope_coverage.coverage_status, "complete");
assert.equal(c.rows[0].scope_coverage.checked_count, 2);
assert.equal(c.verdict.ok, true, JSON.stringify(c.verdict.scope_coverage));
assert.equal(c.verdict.scope_coverage_status, "covered");
n += 1;

// (d) tampering breaks hash-chain verify
for (const mutate of [
  (sc) => { sc.targets_checked = ["cart", "checkout"]; },
  (sc) => { sc.targets_missing = []; },
  (sc) => { sc.coverage_status = "complete"; },
  (sc) => { sc.checked_count = 2; },
]) {
  const t = clone(b.rows);
  mutate(t[0].scope_coverage);
  const v = await verifyLedger({ entries: t });
  assert.equal(v.ok, false, "tamper not detected");
  assert.equal(v.breaks.some((x) => x.reason === "hash-miss"), true, JSON.stringify(v.breaks));
}
// rehashed tamper: status no longer matches the lists
{
  const t = clone(a1.rows);
  t[0].scope_coverage.coverage_status = "complete";
  const { hash, idemp, ...body } = t[0];
  t[0].hash = await sha256Hex(canonicalize(body));
  const v = await verifyLedger({ entries: t });
  assert.equal(v.breaks.length, 0);
  assert.equal(v.ok, false);
  assert.equal(v.scope_coverage.errors[0].error, "SCOPE-COVERAGE-MISMATCH");
}
n += 1;

// non-audit/check op with a declaration is not stamped; planted record field is dropped
{
  resetLedger();
  const { runWithScopeCoverage } = await import("../src/scope-coverage.js");
  await runWithScopeCoverage({ declared_scope: "x" }, { op: "fold-preview" }, () =>
    appendLedger({ asked: true, refused: false, code: "FG-OK", name: "FoldLock", op: "fold-preview", scope_coverage: { coverage_status: "complete" } }),
  );
  assert.equal("scope_coverage" in currentLedger().entries[0], false);
  const out = await fraggateCall({ slug: "decisiongate", op: "check", payload: { statement: "x" }, scope_coverage: { declared_scope: "checkout", targets_checked: [] }, confirm: true }, REG, REG.bySlug, {});
  void out;
}
n += 1;

// fraggate_call decisiongate/check stamps the ledger row
{
  resetLedger();
  await fraggateCall({ slug: "decisiongate", op: "check", payload: { statement: "Check checkout.", evidence: ["ok"] }, scope_coverage: { declared_scope: "checkout", targets_checked: [] }, confirm: true }, REG, REG.bySlug, {});
  const rows = currentLedger().entries;
  const stamped = rows.filter((r) => r.scope_coverage);
  console.log("fraggate_call rows:", rows.map((r) => [r.op, r.code, r.refused, r.scope_coverage && r.scope_coverage.coverage_status]));
  assert.ok(stamped.length >= 1, "fraggate_call did not stamp");
  assert.equal(stamped[0].scope_coverage.coverage_status, "vacuous");
  const v = await verifyLedger();
  assert.equal(v.ok, false, "fraggate_call vacuous pass not flagged");
  assert.equal(v.scope_coverage.flags.length, 1);
  // payload-level declaration is read too, and is not forwarded to the engine
  resetLedger();
  await fraggateCall({ slug: "decisiongate", op: "check", payload: { statement: "Check checkout.", evidence: ["ok"], scope_coverage: { required_targets: ["cart", "checkout"], targets_checked: ["cart"] } }, confirm: true }, REG, REG.bySlug, {});
  const pr = currentLedger().entries.find((r) => r.scope_coverage);
  assert.ok(pr, "payload declaration not stamped");
  assert.equal(pr.scope_coverage.coverage_status, "partial");
  // a non-check op carrying a declaration is not stamped
  resetLedger();
  await fraggateCall({ slug: "foldlock", op: "health", payload: {}, scope_coverage: { declared_scope: "x", targets_checked: [] } }, REG, REG.bySlug, {});
  for (const row of currentLedger().entries) assert.equal("scope_coverage" in row, false, "non-check op stamped");
}
n += 1;

// session exec receipts
import { applyOpen, commitExec, recordIntent } from "../src/session-core.js";
const T0 = "2026-12-18T00:00:00Z";
async function sessionExec(op, scope, status = 200) {
  const session = openSession({ id: newSessionId(), now: T0, version: "2.0.0-rc1" });
  await applyOpen(session, T0, {});
  const { intent } = await recordIntent(session, { slug: "decisiongate", op, payload: {}, payloadText: "{}" }, T0);
  const additive = scope === undefined ? {} : { scope_coverage: scope };
  const rec = await commitExec(session, { intent, status, latencyMs: 1, requestDigest: "a", responseDigest: "b", additive }, T0);
  return { session, rec, verdict: await verifyChainStrict(session.receipts) };
}
const sLegacy = await sessionExec("check", undefined);
assert.equal("scope_coverage" in sLegacy.rec, false);
assert.equal(sLegacy.verdict.ok, true, JSON.stringify(sLegacy.verdict.errors));
assert.equal(sLegacy.verdict.scope_coverage_status, "none");
const sVac = await sessionExec("check", { declared_scope: "checkout", required_targets: ["checkout"], targets_checked: [] });
assert.equal(sVac.rec.scope_coverage.coverage_status, "vacuous");
assert.equal(sVac.verdict.ok, false);
assert.equal(sVac.verdict.errors.some((e) => e.error === SCOPE_COVERAGE_VACUOUS), true, JSON.stringify(sVac.verdict.errors));
const sPart = await sessionExec("check", { required_targets: ["cart", "checkout"], targets_checked: ["cart"] });
assert.equal(sPart.rec.scope_coverage.coverage_status, "partial");
assert.equal(sPart.verdict.ok, true, JSON.stringify(sPart.verdict.errors));
const sFull = await sessionExec("check", { required_targets: ["cart", "checkout"], targets_checked: ["checkout", "cart"] });
assert.equal(sFull.rec.scope_coverage.coverage_status, "complete");
assert.equal(sFull.verdict.ok, true, JSON.stringify(sFull.verdict.errors));
const sOther = await sessionExec("health", { declared_scope: "checkout", targets_checked: [] });
assert.equal("scope_coverage" in sOther.rec, false, "non-check exec stamped");
for (const key of ["targets_checked", "targets_missing", "coverage_status"]) {
  const t = clone(sPart.session.receipts);
  const sc = t[t.length - 1].scope_coverage;
  if (key === "targets_checked") sc.targets_checked = ["cart", "checkout"];
  else if (key === "targets_missing") sc.targets_missing = [];
  else sc.coverage_status = "complete";
  const v = await verifyChainStrict(t);
  assert.equal(v.ok, false, "session tamper not detected " + key);
  assert.equal(v.errors.some((e) => e.error === "hash_mismatch"), true, key + JSON.stringify(v.errors));
}
n += 1;

console.log("verify-rib-076: " + n + " checks ok (RIB-076 / AZRT-SCOPE-COVERAGE-1.0; hash-linked; not LIVE)");
