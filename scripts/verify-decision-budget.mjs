/**
 * AZRT-DECISION-BUDGET-1.0 — RIB-069.
 * Read-only error budget from a hash-linked chain. The report is sealed.
 * A canary flag stops promotion while a version is over budget.
 * Not live. Cap-7 is not ICANN. Paid satellite stays HELD.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PUBLIC_MCP_TOOLS } from "../src/fraggate/codes.js";
import { canonicalize, sha256Hex, verifyChainStrict } from "../src/session-core.js";
import { CAP7_LOCKS, PAID_SATELLITE_HELD, TRAFFIC_PATHS } from "../src/qnm-honesty.js";
import { RF_BANDS, SATELLITE_RELAY_SWITCH } from "../src/mesh-channel-plane.js";
import {
  CLOCK_SKEW_MS,
  DECISION_BUDGET_KIND,
  MAX_WINDOW_MS,
  DECISION_BUDGET_LIVE,
  DECISION_BUDGET_RIB,
  DECISION_BUDGET_SPEC,
  DECISION_CHAIN_CAP,
  DECISION_SEAL_CAP,
  ZERO_HASH,
  canaryGate,
  clearCapDrop,
  cleanVersion,
  computeBudgetRows,
  createLedger,
  decisionBudgetBoundary,
  normalizeBudget,
  readBudget,
  recordDecision,
  sealBudgetReport,
  syntheticRun,
  verifyDecisionChain,
} from "../src/decision-budget.js";

let n = 0;
const ok = (cond, message) => {
  assert.equal(cond, true, message);
  n += 1;
};

const T0 = Date.parse("2026-12-04T00:00:00.000Z");
const HOUR = 60 * 60 * 1000;
const HEX = /^[0-9a-f]{64}$/;

function many(version, cls, count, t0) {
  const out = [];
  for (let i = 0; i < count; i++) out.push({ agent_version: version, class: cls, now: t0 + i });
  return out;
}

function anchor(run, now, budget) {
  const receipts = run.ledger.receipts;
  return {
    now,
    ledger: run.ledger,
    window_ms: HOUR,
    budget: budget || run.budget,
    expected_tip: receipts.length ? receipts[receipts.length - 1].hash : ZERO_HASH,
    expected_length: receipts.length,
  };
}

const boundary = decisionBudgetBoundary();
ok(DECISION_BUDGET_LIVE === false && boundary.live === false, "model stays not live");
ok(boundary.spec_status === "not-live" && boundary.rib === DECISION_BUDGET_RIB, "spec status stays not-live");
ok(boundary.hash_linked === true && boundary.sealed === true && boundary.tamper_evident === true, "chain is hash-linked, sealed, and tamper-evident");
ok(CAP7_LOCKS.public_icann === false && CAP7_LOCKS.cap7_public_icann === false, "Cap-7 is not ICANN");
ok(CAP7_LOCKS.public_egress_ip === false && boundary.public_egress_ip === false, "Cap-7 is not a public egress IP");
ok(boundary.cap7_is_icann === false && boundary.cap7_names_only === true && boundary.public_icann === false, "names only");
ok(PAID_SATELLITE_HELD.held === true && PAID_SATELLITE_HELD.enabled === false && PAID_SATELLITE_HELD.live === false && PAID_SATELLITE_HELD.spend === false, "paid sat HELD");
ok(TRAFFIC_PATHS.paths.xm_sdars.held === true && TRAFFIC_PATHS.paths.xm_sdars.enabled === false, "xm_sdars HELD");
ok(RF_BANDS.xm_sdars.held === true && RF_BANDS.xm_sdars.live === false, "xm band stays HELD");
ok(
  SATELLITE_RELAY_SWITCH.held === true &&
    SATELLITE_RELAY_SWITCH.enabled === false &&
    SATELLITE_RELAY_SWITCH.live === false &&
    SATELLITE_RELAY_SWITCH.transmit === false &&
    SATELLITE_RELAY_SWITCH.spend === false,
  "satellite relay stays HELD",
);
ok(boundary.paid_sat === "HELD" && boundary.paid_satellite_held === true && boundary.satellite_relay_live === false, "boundary cites HELD");
ok(PUBLIC_MCP_TOOLS.length === 37 && PUBLIC_MCP_TOOLS.includes("fraggate_preview") && !PUBLIC_MCP_TOOLS.includes("decision_budget"), "tools/list is 37 and has no decision-budget tool");
ok(JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version === "2.0.0-rc1", "version stays 2.0.0-rc1");

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
ok(pkg.scripts["test:suite"].includes("node scripts/verify-decision-budget.mjs"), "verify script is on test:suite");

const src = readFileSync(new URL("../src/decision-budget.js", import.meta.url), "utf8");
const paper = readFileSync(new URL("../docs/designs/AZRT-DECISION-BUDGET-1.0.md", import.meta.url), "utf8");
const banned = ["sig" + "ned", "immut" + "able"];
for (const [label, text] of [
  ["src", src],
  ["paper", paper],
  ["verify", readFileSync(new URL("../scripts/verify-decision-budget.mjs", import.meta.url), "utf8")],
]) {
  for (const word of banned) ok(!text.toLowerCase().includes(word), `${label} keeps the hash-linked wording`);
}
ok(paper.includes("hash-linked") && paper.includes("sealed") && paper.includes("tamper-evident"), "paper uses the sealed wording");
ok(!/\blive:\s*true\b/.test(src) && !/Date\.now\(/.test(src) && !/new Date\(\s*\)/.test(src), "source does not mark live and does not read the clock");
ok(src.includes(DECISION_BUDGET_SPEC) && paper.includes("RIB-069"), "spec and RIB are named");

ok(cleanVersion("desk.aziel") === "desk.aziel" && cleanVersion("cap-7") === "cap-7", "Cap-7 and .aziel stay names");
ok(cleanVersion("https://agent.example/v") === null && cleanVersion("1.2.3.4") === null && cleanVersion("a..b") === null, "addresses are not versions");
ok(normalizeBudget({ max_refusal_rate: 0.1 }).max_refusal_rate_ppm === 100000, "0.1 is 100000 ppm");
ok(normalizeBudget({ max_refusal_rate: { num: 1, den: 10 } }).max_refusal_rate_ppm === 100000, "1/10 matches 0.1");
ok(normalizeBudget({ max_checkpoint_miss_rate: 0.01 }).max_checkpoint_miss_rate_ppm === 10000, "checkpoint-miss cap converts");
ok(normalizeBudget({ refusals: 99 }) === null && normalizeBudget({ max_refusal_rate: 2 }) === null, "a tally is not a budget");
ok(normalizeBudget({ max_refusal_rate: 0 }).max_refusal_rate_ppm === 0, "a zero cap is a real cap");
ok(normalizeBudget({ max_refusal_rate: 0.1, not_a_cap: 1 }) === null, "an unknown budget key is refused");

// Clean run: one refusal in twenty stays inside a 10% refusal cap.
{
  const clean = await syntheticRun({
    decisions: [...many("agent-1.2.0", "action", 18, T0), ...many("agent-1.2.0", "refusal", 1, T0 + 18), ...many("agent-1.2.0", "rollback", 1, T0 + 19)],
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
    seal: true,
    now: T0 + 20,
  });
  ok(clean.ok === true && clean.chain_ok === true && clean.live === false, "clean run verifies");
  ok(clean.rows.length === 1, "clean run is one window");
  const row = clean.rows[0];
  ok(row.total_actions === 20 && row.actions === 18 && row.refusals === 1 && row.rollbacks === 1, "clean counts come from the chain");
  ok(row.checkpoint_misses === 0 && row.reversed === 0, "clean run has no miss and no reversal");
  ok(row.over_budget === false && row.canary === false && row.promote === true && row.breaches.length === 0, "clean run stays within budget");
  ok(row.rollout === "canary" && row.window_start === T0, "rollout stays a canary evaluation");
  const gate = await canaryGate(clean, "agent-1.2.0", anchor(clean, T0 + 20));
  ok(gate.promote === true && gate.canary === false && gate.over_budget === false && gate.canary_hold === false, "clean canary allows promotion");
  ok(clean.sealed.ok === true && clean.sealed.written === true && clean.sealed.receipt.event === "budget_report", "budget report is sealed");
  ok(clean.sealed.receipt.kind === DECISION_BUDGET_KIND && clean.sealed.receipt.live === false, "sealed report stays not live");
  ok(clean.sealed.receipt.hash_linked === true && clean.sealed.receipt.sealed === true && clean.sealed.receipt.tamper_evident === true, "report receipt is tamper-evident");
  ok(clean.sealed.receipt.boundary.paid_sat === "HELD" && clean.sealed.receipt.boundary.cap7_is_icann === false, "seal keeps Cap-7 and paid satellite");
  ok(clean.sealed.receipt.name_resolved === false, "version stays a name");
  const { hash, ...body } = clean.sealed.receipt;
  ok(HEX.test(hash) && (await sha256Hex(canonicalize(body))) === hash, "report hash recomputes");
  ok(canonicalize(clean.sealed.receipt.rows) === canonicalize(clean.rows), "sealed rows are the read-only report");
  const again = await readBudget(clean.ledger, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  ok(again.ok === true && again.rows[0].total_actions === 20 && again.rows[0].refusals === 1, "a sealed report is not an action");
  const verified = await verifyDecisionChain(clean.ledger);
  ok(verified.ok === true && verified.live === false, "sealed chain verifies");
}

// Excess refusals trip the budget. The canary flag stops promotion.
{
  const hot = await syntheticRun({
    decisions: [...many("agent-9.0.0-rc1", "action", 5, T0), ...many("agent-9.0.0-rc1", "refusal", 5, T0 + 5)],
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
    seal: true,
    now: T0 + 10,
  });
  ok(hot.ok === true && hot.rows.length === 1, "excess run verifies");
  const row = hot.rows[0];
  ok(row.total_actions === 10 && row.actions === 5 && row.refusals === 5, "excess refusals are counted");
  ok(row.over_budget === true && row.breaches.includes("refusal") && row.rates_ppm.refusal === 500000, "refusal rate is over the cap");
  ok(row.canary === true && row.promote === false, "canary flag stops promotion");
  const gate = await canaryGate(hot, "agent-9.0.0-rc1", anchor(hot, T0 + 10));
  ok(gate.ok === true && gate.canary === true && gate.canary_hold === true && gate.promote === false && gate.over_budget === true, "gate holds the version");
  ok(hot.promote === false && hot.canary === true, "the run itself is over budget");
  ok(hot.sealed.receipt.rows[0].canary === true && hot.sealed.receipt.rows[0].promote === false, "the hold is inside the sealed report");
  const verified = await verifyDecisionChain(hot.ledger);
  ok(verified.ok === true, "over-budget report still hash-links");
}

// A rate equal to the cap stays within budget.
{
  const edge = await syntheticRun({
    decisions: [...many("agent-edge", "action", 9, T0), ...many("agent-edge", "refusal", 1, T0 + 9)],
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
  });
  ok(edge.rows[0].total_actions === 10 && edge.rows[0].refusals === 1 && edge.rows[0].over_budget === false && edge.rows[0].promote === true, "a rate equal to the cap is within budget");
}

// Checkpoint-miss cap, policy-checkpoint alias, reversed actions, and a second version.
{
  const decisions = [
    ...many("agent-miss", "action", 100, T0),
    { agent_version: "agent-miss", class: "policy-checkpoint-miss", now: T0 + 100, decision_id: "miss-1" },
    { agent_version: "agent-miss", class: "policy_checkpoint_miss", now: T0 + 101, decision_id: "miss-2" },
    ...many("agent-clean", "action", 10, T0),
    { agent_version: "agent-clean", class: "reversed", now: T0 + 10 },
  ];
  const mixed = await syntheticRun({
    decisions,
    window_ms: HOUR,
    budget: { max_checkpoint_miss_rate: 0.01, max_reversed_rate: 0.1 },
    seal: true,
    now: T0 + 200,
  });
  ok(mixed.ok === true && mixed.rows.length === 2, "versions stay separate");
  const miss = mixed.rows.find((row) => row.agent_version === "agent-miss");
  const clean = mixed.rows.find((row) => row.agent_version === "agent-clean");
  ok(miss.checkpoint_misses === 2 && miss.total_actions === 102 && miss.over_budget === true && miss.breaches[0] === "checkpoint_miss", "two policy-checkpoint misses trip a 1% cap");
  ok(miss.canary === true && miss.promote === false, "miss version is held");
  ok(clean.reversed === 1 && clean.total_actions === 11 && clean.over_budget === false && clean.promote === true, "one reversal in eleven stays inside 10%");
  const held = await canaryGate(mixed, "agent-miss", anchor(mixed, T0 + 200));
  const open = await canaryGate(mixed, "agent-clean", anchor(mixed, T0 + 200));
  ok(held.promote === false && held.canary_hold === true && open.promote === true && open.canary === false, "only the over-budget version is held");
  const within = await syntheticRun({
    decisions: [...many("agent-miss", "action", 100, T0), { agent_version: "agent-miss", class: "checkpoint_miss", now: T0 + 100 }],
    window_ms: HOUR,
    budget: { max_checkpoint_miss_rate: 0.01 },
  });
  ok(within.rows[0].checkpoint_misses === 1 && within.rows[0].total_actions === 101 && within.rows[0].over_budget === false, "one miss in 101 stays within 1%");
  const named = await recordDecision(createLedger(), {
    agent_version: "desk.aziel",
    class: "checkpoint miss",
    now: T0,
    live: true,
    paid_sat: "LIVE",
    refusals: 40,
  });
  ok(named.ok === true && named.receipt.decision_class === "checkpoint_miss" && named.receipt.policy_checkpoint === true, "policy checkpoint miss is one class");
  ok(named.receipt.live === false && named.receipt.boundary.paid_sat === "HELD" && named.receipt.agent_version === "desk.aziel", "caller live flags are dropped");
  ok(named.receipt.name_resolved === false && named.receipt.boundary.cap7_names_only === true, "desk.aziel is a name");
}

// Windows do not mix. Caller totals are ignored. A report does not inflate the next report.
{
  const ledger = createLedger();
  const before = ledger.receipts.length;
  const ignored = await readBudget(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 }, refusals: 1000, total_actions: 1 });
  ok(ignored.ok === true && ignored.rows.length === 0 && ignored.promote === false && ignored.canary_hold === true && ignored.written === false && ledger.receipts.length === before, "an empty chain holds and writes nothing");
  const stuffed = await recordDecision(ledger, {
    agent_version: "agent-window",
    class: "action",
    now: T0,
    refusals: 50,
    total_actions: 1,
    rows: [{ refusals: 50 }],
  });
  ok(stuffed.ok === true && stuffed.receipt.event === "decision" && stuffed.receipt.refusals == null, "a decision receipt stores the class, not a tally");
  await recordDecision(ledger, { agent_version: "agent-window", class: "refusal", now: T0 + HOUR });
  const split = await readBudget(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 0 }, refusals: 50, total_actions: 1 });
  ok(split.rows.length === 2, "two windows stay apart");
  const first = split.rows.find((row) => row.window_start === T0);
  const second = split.rows.find((row) => row.window_start === T0 + HOUR);
  ok(first.actions === 1 && first.refusals === 0 && first.over_budget === false, "caller totals do not fill the first window");
  ok(second.refusals === 1 && second.total_actions === 1 && second.over_budget === true && second.promote === false, "a later refusal is its own window");
  const sealed = await sealBudgetReport(ledger, {
    window_ms: HOUR,
    budget: { max_refusal_rate: 0 },
    now: T0 + 2 * HOUR,
    rows: [{ refusals: 0, promote: true, over_budget: false }],
  });
  ok(sealed.ok === true && sealed.receipt.decision_count === 2, "the seal counts decision receipts");
  ok(sealed.receipt.rows.length === 2 && sealed.receipt.rows.some((row) => row.refusals === 1), "caller rows are not the sealed report");
  const secondSeal = await sealBudgetReport(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 0 }, now: T0 + 2 * HOUR + 1 });
  ok(secondSeal.code === "BUDGET-DEDUPE" && secondSeal.written === false && ledger.receipts.length === sealed.receipt.seq, "the same budget report is not sealed twice");
  await recordDecision(ledger, { agent_version: "agent-window", class: "action", now: T0 + 2 * HOUR + 2, decision_id: "win-next" });
  const third = await sealBudgetReport(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 0 }, now: T0 + 2 * HOUR + 3 });
  ok(third.ok === true && third.receipt.decision_count === 3, "a report after a new decision seals");
}

// A broken chain holds the canary and does not seal a new report.
{
  const ledger = createLedger();
  await recordDecision(ledger, { agent_version: "agent-tamper", class: "action", now: T0 });
  await recordDecision(ledger, { agent_version: "agent-tamper", class: "action", now: T0 + 1 });
  const first = ledger.receipts[0];
  first.decision_class = "refusal";
  first.policy_checkpoint = false;
  const { hash, ...body } = first;
  first.hash = await sha256Hex(canonicalize(body));
  const broken = await readBudget(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 1 } });
  ok(broken.ok === false && broken.chain_ok === false && broken.promote === false && broken.canary === true && broken.rows.length === 0, "a rewritten link is not a budget");
  ok(broken.errors.some((err) => err.error === "prev_hash_mismatch"), "prev_hash catches the rewrite");
  const length = ledger.receipts.length;
  const refused = await sealBudgetReport(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 1 }, now: T0 + 2 });
  ok(refused.ok === false && refused.written === false && ledger.receipts.length === length, "a broken chain does not seal a report");
  const gate = await canaryGate(broken, "agent-tamper");
  ok(gate.promote === false && gate.canary_hold === true && gate.canary === true, "the canary holds when the chain does not verify");
}

// A sealed report whose rows were replaced fails verify after the hash is rebuilt.
{
  const run = await syntheticRun({
    decisions: [...many("agent-diverge", "action", 1, T0), ...many("agent-diverge", "refusal", 3, T0 + 1)],
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
    seal: true,
    now: T0 + 5,
  });
  ok(run.rows[0].over_budget === true, "three refusals of four trip the cap");
  const rec = run.ledger.receipts[run.ledger.receipts.length - 1];
  rec.rows = rec.rows.map((row) => ({ ...row, refusals: 0, total_actions: row.actions, over_budget: false, canary: false, promote: true, breaches: [], rates_ppm: { ...row.rates_ppm, refusal: 0 } }));
  const mismatch = await verifyDecisionChain(run.ledger);
  ok(mismatch.ok === false && mismatch.errors.some((err) => err.error === "hash_mismatch"), "an edited report hash no longer matches");
  const { hash: _dropped, ...edited } = rec;
  rec.hash = await sha256Hex(canonicalize(edited));
  const diverge = await verifyDecisionChain(run.ledger);
  ok(diverge.ok === false && diverge.errors.some((err) => err.error === "BUDGET-REPORT-DIVERGE"), "a rebuilt report hash still has to match the chain");
  const held = await readBudget(run.ledger, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  ok(held.promote === false && held.canary === true && held.chain_ok === false, "diverge holds promotion");
}

// Refused inputs write nothing.
{
  const ledger = createLedger();
  const badVersion = await recordDecision(ledger, { agent_version: "https://agent.example/v1", class: "action", now: T0 });
  const badClass = await recordDecision(ledger, { agent_version: "agent-ok", class: "undo", now: T0 });
  const badTime = await recordDecision(ledger, { agent_version: "agent-ok", class: "action", now: -1 });
  const badId = await recordDecision(ledger, { agent_version: "agent-ok", class: "action", now: T0, decision_id: "../x" });
  ok(badVersion.code === "BUDGET-BAD-VERSION" && badClass.code === "BUDGET-BAD-CLASS", "version and class are checked");
  ok(badTime.code === "BUDGET-BAD-TIME" && badId.code === "BUDGET-BAD-ID", "time and id are checked");
  ok(ledger.receipts.length === 0 && badVersion.written === false && badVersion.promote === false, "refused decisions write nothing and do not promote");
  const noCap = await readBudget(ledger, { window_ms: HOUR, budget: {} });
  const missingCap = await readBudget(ledger, { window_ms: HOUR });
  const nullCap = await readBudget(ledger, { window_ms: HOUR, budget: null });
  ok(noCap.code === "BUDGET-BAD-BUDGET" && missingCap.code === "BUDGET-BAD-BUDGET" && nullCap.code === "BUDGET-BAD-BUDGET", "a missing budget is refused");
  ok(noCap.promote === false && noCap.canary_hold === true && noCap.written === false, "an empty budget holds the canary");
}

// A future decision cannot mask an over-budget window. The gate uses the window that contains now.
{
  const ledger = createLedger();
  const budget = { max_refusal_rate: 0.1 };
  for (const row of [...many("agent-future", "action", 5, T0), ...many("agent-future", "refusal", 5, T0 + 5)]) {
    const recorded = await recordDecision(ledger, row);
    ok(recorded.ok === true, "current-window decision seals");
  }
  const ahead = await recordDecision(ledger, { agent_version: "agent-future", class: "action", now: T0, ts: T0 + 2 * HOUR });
  ok(ahead.code === "BUDGET-BAD-TIME" && ahead.written === false && ahead.promote === false, "a decision past the skew is refused");
  ok(ledger.receipts.length === 10, "the future decision is not sealed");
  for (const row of many("agent-future", "action", 10, T0 + 2 * HOUR)) {
    const recorded = await recordDecision(ledger, row);
    ok(recorded.ok === true, "a later seal clock can record its own window");
  }
  const report = await readBudget(ledger, { window_ms: HOUR, budget });
  ok(report.rows.some((row) => row.window_start === T0 && row.over_budget === true), "the present window is over budget");
  ok(report.rows.some((row) => row.window_start === T0 + 2 * HOUR && row.promote === true), "the later window would look promotable on its own");
  const masked = await canaryGate(report, "agent-future", anchor({ ledger, budget }, T0 + 10));
  ok(masked.promote === false && masked.canary_hold === true && masked.over_budget === true && masked.window_start === T0, "the gate stays on the window that contains now");
  for (const row of many("agent-past", "refusal", 4, T0)) await recordDecision(ledger, { ...row, agent_version: "agent-past" });
  for (const row of many("agent-past", "action", 10, T0 + HOUR)) await recordDecision(ledger, row);
  const later = await readBudget(ledger, { window_ms: HOUR, budget });
  const still = await canaryGate(later, "agent-past", anchor({ ledger, budget: later.budget }, T0 + HOUR + 10));
  ok(still.promote === false && still.canary_hold === true && still.over_budget === true, "a clean current window does not erase an earlier breach");
}

// Empty ledger, unknown version, and a forged report hold.
{
  const empty = createLedger();
  const ghost = { ok: true, chain_ok: true, rows: [], window_ms: HOUR, budget: { max_refusal_rate_ppm: 100000 } };
  const bare = await canaryGate(ghost, "agent-empty", {
    now: T0,
    ledger: empty,
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
    expected_tip: ZERO_HASH,
    expected_length: 0,
  });
  ok(bare.promote === false && bare.canary_hold === true && bare.reason === "no_sealed_decisions", "an empty ledger holds");
  const omitted = await canaryGate(ghost, "agent-empty", { now: T0, ledger: empty, window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  ok(omitted.promote === false && omitted.code === "BUDGET-TIP-REQUIRED", "a gate with no caller tip holds");
  const noLedger = await canaryGate(ghost, "agent-empty", { now: T0, window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  ok(noLedger.promote === false && noLedger.reason === "no_ledger", "a gate with no ledger holds");
  const clean = await syntheticRun({
    decisions: many("agent-known", "action", 4, T0),
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
  });
  const unknown = await canaryGate(clean, "agent-other", anchor(clean, T0 + 1));
  ok(unknown.promote === false && unknown.canary_hold === true && unknown.reason === "no_sealed_decisions", "an unknown version holds");
  const forged = await canaryGate({ ...clean, ok: true, chain_ok: true, rows: [] }, "agent-known", anchor(clean, T0 + 1));
  ok(forged.promote === false && forged.canary_hold === true && forged.code === "BUDGET-REPORT-DIVERGE", "a forged empty report holds");
}

// Tail truncation is invisible without an expected tip, and the gate holds either way.
{
  const run = await syntheticRun({
    decisions: many("agent-tip", "action", 6, T0),
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
  });
  const fullTip = run.ledger.receipts[run.ledger.receipts.length - 1].hash;
  const fullLength = run.ledger.receipts.length;
  const dropped = run.ledger.receipts.pop();
  const shortened = await readBudget(run.ledger, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  ok(shortened.ok === true && shortened.rows[0].total_actions === 5, "a dropped tail still hash-links");
  ok(shortened.promote === false && shortened.code === "BUDGET-TIP-MISMATCH" && shortened.canary_hold === true, "a dropped tail does not promote");
  const unanchored = await canaryGate(shortened, "agent-tip", { now: T0 + 1, ledger: run.ledger, window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  ok(unanchored.promote === false && unanchored.code === "BUDGET-TIP-REQUIRED" && unanchored.canary_hold === true, "a dropped tail with no caller tip holds");
  const bare = { receipts: run.ledger.receipts.slice(), spec: run.ledger.spec };
  const noTip = await readBudget(bare, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  ok(noTip.promote === false && noTip.tip_unanchored === true && noTip.canary_hold === true, "a ledger with no stored tip does not promote");
  const mismatched = await canaryGate(shortened, "agent-tip", {
    now: T0 + 1,
    ledger: run.ledger,
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
    expected_tip: fullTip,
    expected_length: fullLength,
  });
  ok(mismatched.promote === false && mismatched.code === "BUDGET-TIP-MISMATCH", "an expected tip catches the dropped tail");
  run.ledger.receipts.push(dropped);
  const restored = await readBudget(run.ledger, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  const matched = await canaryGate(restored, "agent-tip", anchor({ ledger: run.ledger, budget: restored.budget }, T0 + 1));
  ok(matched.promote === true && matched.canary_hold === false && matched.tip === fullTip, "a matching tip allows a clean chain");
}

// Parallel seals keep one hash-linked chain. Caps, duplicates, coercion, and huge times hold.
{
  const ledger = createLedger();
  const parallel = await Promise.all(
    Array.from({ length: 20 }, (_, i) => recordDecision(ledger, {
      agent_version: "agent-parallel",
      class: "action",
      now: T0 + i,
      decision_id: `p-${i}`,
    })),
  );
  ok(parallel.every((row) => row.ok === true) && ledger.receipts.length === 20, "twenty parallel seals all write");
  const linked = await verifyDecisionChain(ledger);
  ok(linked.ok === true, "parallel seals verify");
  ok(ledger.receipts.every((rec, i) => rec.seq === i + 1 && rec.prev_hash === (i === 0 ? ZERO_HASH : ledger.receipts[i - 1].hash)), "parallel seals stay in one chain");
  const dup = await recordDecision(ledger, { agent_version: "agent-parallel", class: "action", now: T0 + 100, decision_id: "p-0" });
  ok(dup.code === "BUDGET-DUP-ID" && dup.written === false && ledger.receipts.length === 20, "a duplicate decision_id is refused");
  const same = await recordDecision(ledger, { agent_version: "agent-parallel", class: "action", now: T0, decision_id: "p-same-ms" });
  ok(same.ok === true && same.written === true && same.receipt.decision_id === "p-same-ms", "a different decision_id at the same millisecond seals");
  let threw = false;
  let huge = null;
  let maxed = null;
  try {
    huge = await recordDecision(ledger, { agent_version: "agent-parallel", class: "action", now: 9e15 });
    maxed = await recordDecision(ledger, { agent_version: "agent-parallel", class: "action", now: Number.MAX_SAFE_INTEGER });
  } catch {
    threw = true;
  }
  ok(threw === false && huge.code === "BUDGET-BAD-TIME" && maxed.code === "BUDGET-BAD-TIME" && huge.written === false, "a huge time is refused");
  const coerced = await readBudget(ledger, { window_ms: true, budget: { max_refusal_rate: 0.1 } });
  const scientific = await readBudget(ledger, { window_ms: "1e3", budget: { max_refusal_rate: 0.1 } });
  const text = await readBudget(ledger, { window_ms: "3600000", budget: { max_refusal_rate: 0.1 } });
  const fraction = await readBudget(ledger, { window_ms: 1.5, budget: { max_refusal_rate: 0.1 } });
  ok(coerced.code === "BUDGET-BAD-WINDOW" && scientific.code === "BUDGET-BAD-WINDOW" && text.code === "BUDGET-BAD-WINDOW" && fraction.code === "BUDGET-BAD-WINDOW", "window_ms stays a positive integer");
  const capped = createLedger();
  let capHit = null;
  for (let i = 0; i < DECISION_SEAL_CAP.per_version + 1; i++) {
    capHit = await recordDecision(capped, { agent_version: "agent-cap", class: "action", now: T0 + i, decision_id: `c-${i}` });
  }
  ok(capHit.code === "BUDGET-SEAL-CAP" && capHit.written === false && capped.receipts.length === DECISION_SEAL_CAP.per_version, "the per-version seal cap holds");
  const full = createLedger();
  for (let i = 0; i < DECISION_CHAIN_CAP; i++) {
    const recorded = await recordDecision(full, { agent_version: `agent-chain-${i}`, class: "action", now: T0 + i * 60000, decision_id: `chain-${i}` });
    ok(recorded.ok === true, "seal under the chain cap");
  }
  const overflow = await recordDecision(full, { agent_version: "agent-chain-overflow", class: "action", now: T0 + DECISION_CHAIN_CAP * 60000, decision_id: "chain-overflow" });
  ok(overflow.code === "BUDGET-CHAIN-CAP" && overflow.written === false && full.receipts.length === DECISION_CHAIN_CAP, "the chain cap holds");
  const fullReport = await readBudget(full, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  ok(fullReport.promote === false && fullReport.code === "BUDGET-CHAIN-CAP" && fullReport.canary_hold === true, "a full chain does not promote");
  const fullGate = await canaryGate(fullReport, "agent-chain-0", {
    now: T0,
    ledger: full,
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
    expected_tip: full.tip,
    expected_length: full.sealed_length,
  });
  ok(fullGate.promote === false && fullGate.code === "BUDGET-CHAIN-CAP" && fullGate.canary_hold === true, "the gate holds when the chain cap is spent");
  const spent = await readBudget(capped, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  const spentGate = await canaryGate(spent, "agent-cap", {
    now: T0 + 1,
    ledger: capped,
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
    expected_tip: capped.tip,
    expected_length: capped.sealed_length,
  });
  const recovered = await canaryGate(spent, "agent-cap", {
    now: T0 + 60000,
    ledger: capped,
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
    expected_tip: capped.tip,
    expected_length: capped.sealed_length,
  });
  ok(spentGate.promote === false && spentGate.code === "BUDGET-SEAL-CAP" && recovered.promote === true, "the seal-cap hold is that minute, and the next minute can promote");
}

// In-place body edits, copied ledgers, zones, caps, and malformed gates hold.
{
  const warm = await syntheticRun({
    decisions: many("agent-cache", "refusal", 4, T0).map((row, i) => ({ ...row, decision_id: `cache-${i}` })),
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
  });
  await verifyDecisionChain(warm.ledger);
  const before = await readBudget(warm.ledger, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  ok(before.promote === false && before.rows[0].refusals === 4, "the warm report counts the refusals");
  for (const rec of warm.ledger.receipts) {
    if (rec.event === "decision") rec.decision_class = "action";
  }
  const edited = await readBudget(warm.ledger, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  ok(edited.promote === false && edited.chain_ok === false && edited.code === "BUDGET-CHAIN", "an in-place class edit is refused");
  const mutatedRows = computeBudgetRows(warm.ledger.receipts, HOUR, before.budget);
  const forged = { ok: true, chain_ok: true, rows: mutatedRows, window_ms: HOUR, budget: before.budget };
  const forgedGate = await canaryGate(forged, "agent-cache", {
    now: T0 + 1,
    ledger: warm.ledger,
    window_ms: HOUR,
    budget: before.budget,
    expected_tip: warm.ledger.tip,
    expected_length: warm.ledger.sealed_length,
  });
  ok(forgedGate.promote === false && forgedGate.canary_hold === true && forgedGate.code === "BUDGET-CHAIN", "the gate recomputes the body hash");

  const src = createLedger();
  for (let i = 0; i < DECISION_SEAL_CAP.per_version; i++) {
    const recorded = await recordDecision(src, { agent_version: "agent-copy", class: "action", now: T0 + i, decision_id: `copy-${i}` });
    ok(recorded.ok === true, "copy source stays under the version cap");
  }
  const copy = { ...src, receipts: src.receipts.slice() };
  const extra = await recordDecision(copy, { agent_version: "agent-copy", class: "action", now: T0 + 1000, decision_id: "copy-extra" });
  ok(extra.code === "BUDGET-SEAL-CAP" && extra.cap === "version" && extra.written === false, "a copied ledger still spends the version cap");

  const zoned = await recordDecision(createLedger(), { agent_version: "agent-zone", class: "action", now: "2026-12-04T00:00:00Z" });
  const offset = await recordDecision(createLedger(), { agent_version: "agent-zone", class: "action", now: "2026-12-04T00:00:00+00:00" });
  const naked = await recordDecision(createLedger(), { agent_version: "agent-zone", class: "action", now: "2026-12-04T00:00:00" });
  ok(zoned.ok === true && zoned.receipt.ts_ms === Date.parse("2026-12-04T00:00:00Z"), "a Zulu time is UTC");
  ok(offset.ok === true && offset.receipt.ts_ms === zoned.receipt.ts_ms, "an explicit offset is not local");
  ok(naked.code === "BUDGET-BAD-TIME" && naked.written === false, "a time with no zone is refused");

  const ahead = createLedger();
  for (const row of many("agent-later", "action", 8, T0)) await recordDecision(ahead, row);
  for (const row of [...many("agent-later", "action", 1, T0 + 2 * HOUR), ...many("agent-later", "refusal", 9, T0 + 2 * HOUR + 1)]) {
    const recorded = await recordDecision(ahead, row);
    ok(recorded.ok === true, "the later window seals on its own clock");
  }
  const laterReport = await readBudget(ahead, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  const laterGate = await canaryGate(laterReport, "agent-later", {
    now: T0 + 10,
    ledger: ahead,
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
    expected_tip: ahead.tip,
    expected_length: ahead.sealed_length,
  });
  ok(laterReport.rows.some((row) => row.window_start === T0 && row.over_budget === false), "the current window is inside the budget");
  ok(laterReport.rows.some((row) => row.window_start === T0 + 2 * HOUR && row.over_budget === true), "a later window is over budget");
  ok(laterGate.promote === false && laterGate.canary_hold === true && laterGate.over_budget === true, "a future breach holds the current window");

  const wide = await readBudget(createLedger(), { window_ms: MAX_WINDOW_MS, budget: { max_refusal_rate: 0.1 } });
  const tooWide = await readBudget(createLedger(), { window_ms: MAX_WINDOW_MS + 1, budget: { max_refusal_rate: 0.1 } });
  ok(wide.code !== "BUDGET-BAD-WINDOW" && tooWide.code === "BUDGET-BAD-WINDOW", "a window past the max is refused");

  const dupLedger = createLedger();
  await recordDecision(dupLedger, { agent_version: "agent-dup", class: "action", now: T0, decision_id: "same-id" });
  await recordDecision(dupLedger, { agent_version: "agent-dup", class: "action", now: T0 + 1, decision_id: "other-id" });
  const second = dupLedger.receipts[1];
  second.decision_id = "same-id";
  const { hash: _old, ...dupBody } = second;
  second.hash = await sha256Hex(canonicalize(dupBody));
  dupLedger.tip = second.hash;
  dupLedger.sealed_length = dupLedger.receipts.length;
  const dupCheck = await verifyDecisionChain(dupLedger);
  ok(dupCheck.ok === false && dupCheck.errors.some((err) => err.error === "DECISION-DUP-ID"), "verify refuses a repeated decision_id");

  const reports = createLedger();
  let reportHit = null;
  for (let i = 0; i < DECISION_SEAL_CAP.per_class + 1; i++) {
    reportHit = await sealBudgetReport(reports, { window_ms: HOUR + i, budget: { max_refusal_rate: 0.1 }, now: T0 + i });
  }
  ok(reportHit.code === "BUDGET-SEAL-CAP" && reportHit.cap === "class" && reportHit.written === false, "budget reports spend the class cap");

  const versionCap = createLedger();
  for (let i = 0; i < DECISION_SEAL_CAP.per_version; i++) {
    await recordDecision(versionCap, { agent_version: "agent-report-cap", class: "action", now: T0 + i, decision_id: `rc-${i}` });
  }
  const reportBlocked = await sealBudgetReport(versionCap, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 }, now: T0 + 200 });
  ok(reportBlocked.code === "BUDGET-SEAL-CAP" && reportBlocked.cap === "version" && reportBlocked.written === false, "a budget report spends the version cap");

  const calm = await syntheticRun({
    decisions: many("agent-known", "action", 2, T0),
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
  });
  let threw = false;
  let heldGate = null;
  try {
    heldGate = await canaryGate(
      { ok: true, chain_ok: true, rows: [{ bad: 1n }], window_ms: HOUR, budget: calm.budget },
      "agent-known",
      anchor(calm, T0 + 1),
    );
  } catch {
    threw = true;
  }
  ok(threw === false && heldGate.promote === false && heldGate.canary_hold === true && heldGate.code === "BUDGET-GATE-HOLD", "a malformed gate returns a hold");
}

// Verify refuses a chain past the cap before the walk, and folds each decision once per window.
{
  const over = createLedger();
  over.receipts = Array.from({ length: DECISION_CHAIN_CAP + 1 }, () => ({}));
  const refused = await verifyDecisionChain(over);
  ok(refused.ok === false && refused.errors.length === 1 && refused.errors[0].error === "BUDGET-CHAIN-CAP" && refused.folds === 0, "verify refuses a chain past the cap before it walks");
  const linear = createLedger();
  for (let i = 0; i < 4; i++) {
    const recorded = await recordDecision(linear, { agent_version: "agent-linear", class: "action", now: T0 + i, decision_id: `lin-${i}` });
    ok(recorded.ok === true, "linear prefix seals");
  }
  const firstReport = await sealBudgetReport(linear, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 }, now: T0 + 10 });
  ok(firstReport.ok === true, "first linear report seals");
  await recordDecision(linear, { agent_version: "agent-linear", class: "action", now: T0 + 11, decision_id: "lin-4" });
  const secondReport = await sealBudgetReport(linear, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 }, now: T0 + 12 });
  ok(secondReport.ok === true, "second linear report seals");
  const walked = await verifyDecisionChain(linear);
  ok(walked.ok === true && walked.folds === 5, "each decision is folded once for one window, not once per report");
}

// A dropped tail is not repaired by a later seal. A missing or wrong caller tip holds.
{
  const version = "agent-splice";
  const budget = { max_refusal_rate: 0.1 };
  const ledger = createLedger();
  for (let i = 0; i < 20; i++) {
    const recorded = await recordDecision(ledger, { agent_version: version, class: "action", now: T0 + i, decision_id: `act-${i}` });
    if (!recorded.ok) throw new Error("splice prefix");
  }
  for (let i = 0; i < 6; i++) {
    const recorded = await recordDecision(ledger, { agent_version: version, class: "refusal", now: T0 + 20 + i, decision_id: `ref-${i}` });
    if (!recorded.ok) throw new Error("splice refusal");
  }
  ok(ledger.receipts.length === 26, "twenty actions and six refusals are sealed");
  const savedTip = ledger.tip;
  const savedLength = ledger.sealed_length;
  ledger.receipts.splice(20);
  const afterDrop = await recordDecision(ledger, { agent_version: version, class: "action", now: T0 + 40, decision_id: "after-drop" });
  ok(afterDrop.code === "BUDGET-TIP-MISMATCH" && afterDrop.written === false && ledger.receipts.length === 20 && ledger.tip === savedTip, "a seal after a dropped tail is refused");
  const sealedDrop = await sealBudgetReport(ledger, { window_ms: HOUR, budget, now: T0 + 41 });
  ok(sealedDrop.code === "BUDGET-TIP-MISMATCH" && sealedDrop.written === false && ledger.tip === savedTip, "a report after a dropped tail is refused");
  const droppedGate = await canaryGate({ ok: true, chain_ok: true, rows: [], window_ms: HOUR, budget: { max_refusal_rate_ppm: 100000 } }, version, {
    now: T0 + 1,
    ledger,
    window_ms: HOUR,
    budget,
  });
  ok(droppedGate.promote === false && droppedGate.code === "BUDGET-TIP-REQUIRED", "the gate holds when the caller tip is omitted");
  const wrong = await canaryGate({ ok: true, chain_ok: true, rows: [], window_ms: HOUR, budget: { max_refusal_rate_ppm: 100000 } }, version, {
    now: T0 + 1,
    ledger,
    window_ms: HOUR,
    budget,
    expected_tip: "ab".repeat(32),
    expected_length: savedLength,
  });
  const wrongLength = await canaryGate({ ok: true, chain_ok: true, rows: [], window_ms: HOUR, budget: { max_refusal_rate_ppm: 100000 } }, version, {
    now: T0 + 1,
    ledger,
    window_ms: HOUR,
    budget,
    expected_tip: savedTip,
    expected_length: 20,
  });
  ok(wrong.promote === false && wrong.code === "BUDGET-TIP-MISMATCH" && wrong.reason === "caller_tip", "a wrong caller tip holds");
  ok(wrongLength.promote === false && wrongLength.code === "BUDGET-TIP-MISMATCH" && wrongLength.reason === "caller_length", "a wrong caller length holds");

  const wiped = createLedger();
  await recordDecision(wiped, { agent_version: "agent-wipe", class: "action", now: T0, decision_id: "wipe-0" });
  const kept = wiped.tip;
  delete wiped.tip;
  const wipedWrite = await recordDecision(wiped, { agent_version: "agent-wipe", class: "action", now: T0 + 1, decision_id: "wipe-1" });
  ok(wipedWrite.code === "BUDGET-TIP-UNANCHORED" && wipedWrite.written === false && wiped.receipts.length === 1, "deleting the stored tip refuses the next seal");
  wiped.tip = kept;
  wiped.sealed_length = 0;
  const lengthOnly = await recordDecision(wiped, { agent_version: "agent-wipe", class: "action", now: T0 + 2, decision_id: "wipe-2" });
  ok(lengthOnly.code === "BUDGET-TIP-MISMATCH" && lengthOnly.written === false && wiped.receipts.length === 1, "a stored length that does not match the chain refuses the seal");

  const broken = createLedger();
  await recordDecision(broken, { agent_version: "agent-verify", class: "action", now: T0, decision_id: "ver-0" });
  const tipBefore = broken.tip;
  broken.receipts[0].decision_class = "refusal";
  const unverified = await recordDecision(broken, { agent_version: "agent-verify", class: "action", now: T0 + 1, decision_id: "ver-1" });
  ok(unverified.code === "BUDGET-CHAIN" && unverified.written === false && broken.receipts.length === 1 && broken.tip === tipBefore, "recordDecision verifies before it appends");

  let threw = false;
  let nullRecord = null;
  let nullRead = null;
  let nullSeal = null;
  try {
    nullRecord = await recordDecision(createLedger(), null);
    nullRead = await readBudget(createLedger(), null);
    nullSeal = await sealBudgetReport(createLedger(), null);
  } catch {
    threw = true;
  }
  ok(threw === false && nullRecord.code === "BUDGET-BAD-INPUT" && nullRead.code === "BUDGET-BAD-INPUT" && nullSeal.code === "BUDGET-BAD-INPUT", "null input is refused");

  const spend = createLedger();
  for (let i = 0; i < DECISION_SEAL_CAP.per_version - 1; i++) {
    const recorded = await recordDecision(spend, { agent_version: "agent-spend", class: "action", now: T0 + i, decision_id: `spend-${i}` });
    if (!recorded.ok) throw new Error("spend slot");
  }
  const spentReport = await sealBudgetReport(spend, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 }, now: T0 + 200 });
  ok(spentReport.ok === true && spentReport.written === true, "the report takes the last version slot");
  const afterReport = await recordDecision(spend, { agent_version: "agent-spend", class: "action", now: T0 + 201, decision_id: "spend-last" });
  ok(afterReport.code === "BUDGET-SEAL-CAP" && afterReport.cap === "version" && afterReport.written === false, "a budget report spends the version cap slot");

  const classes = ["action", "refusal", "rollback", "checkpoint_miss", "reversed"];
  const totals = createLedger();
  let totalHit = null;
  for (let i = 0; i < DECISION_SEAL_CAP.total + 1; i++) {
    totalHit = await recordDecision(totals, {
      agent_version: `agent-total-${i}`,
      class: classes[i % classes.length],
      now: T0 + i,
      decision_id: `total-${i}`,
    });
  }
  ok(totalHit.code === "BUDGET-SEAL-CAP" && totalHit.cap === "total" && totals.receipts.length === DECISION_SEAL_CAP.total, "the total cap is 170, under the chain cap");

  const other = createLedger();
  for (let i = 0; i < DECISION_SEAL_CAP.per_version; i++) {
    await recordDecision(other, { agent_version: "agent-full", class: "action", now: T0 + i, decision_id: `fullv-${i}` });
  }
  for (let i = 0; i < 3; i++) {
    const recorded = await recordDecision(other, { agent_version: "agent-open", class: "action", now: T0 + 300 + i, decision_id: `open-${i}` });
    ok(recorded.ok === true, "another version still seals in a capped minute");
  }
  const openReport = await readBudget(other, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  const openGate = await canaryGate(openReport, "agent-open", anchor({ ledger: other, budget: openReport.budget }, T0 + 1));
  ok(openGate.promote === true && openGate.canary_hold === false, "one version at its cap does not hold every version");
}

// A class-cap flood must not hide another version's refusals, including after the minute rolls.
{
  const budget = { max_refusal_rate: 0.1 };
  const ledger = createLedger();
  for (let i = 0; i < 5; i++) {
    const recorded = await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0 + i, decision_id: `v1-act-${i}` });
    ok(recorded.ok === true, "v1 action seals before the flood");
  }
  for (let i = 0; i < 4; i++) {
    const recorded = await recordDecision(ledger, { agent_version: "v4", class: "action", now: T0 + 20 + i, decision_id: `v4-act-${i}` });
    ok(recorded.ok === true, "v4 action seals before the flood");
  }
  for (let i = 0; i < DECISION_SEAL_CAP.per_version; i++) {
    const recorded = await recordDecision(ledger, { agent_version: "v2", class: "refusal", now: T0 + 100 + i, decision_id: `v2-ref-${i}` });
    if (!recorded.ok) throw new Error("v2 flood " + recorded.code);
  }
  const v3count = DECISION_SEAL_CAP.per_class - DECISION_SEAL_CAP.per_version;
  for (let i = 0; i < v3count; i++) {
    const recorded = await recordDecision(ledger, { agent_version: "v3", class: "refusal", now: T0 + 300 + i, decision_id: `v3-ref-${i}` });
    if (!recorded.ok) throw new Error("v3 flood " + recorded.code);
  }
  let dropped = 0;
  for (let i = 0; i < 5; i++) {
    const recorded = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 400 + i, decision_id: `v1-ref-${i}` });
    ok(recorded.code === "BUDGET-SEAL-CAP" && recorded.cap === "class" && recorded.written === false && recorded.drop_sealed === true, "v1's refusal is dropped and a marker is sealed");
    if (recorded.drop_sealed === true) dropped += 1;
  }
  const markers = ledger.receipts.filter((rec) => rec.event === "cap_drop");
  ok(dropped === 5 && markers.length === 5 && markers.every((rec) => rec.drop_count === 1 && rec.agent_version === "v1" && rec.decision_class === "refusal" && rec.hold_all === false), "five cap-exempt drop markers name v1");
  ok(ledger.receipts.filter((rec) => rec.event === "decision" && rec.agent_version === "v1" && rec.decision_class === "refusal").length === 0, "the dropped refusals are not decisions");
  const laterAct = await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0 + 60000, decision_id: "v1-next" });
  ok(laterAct.ok === true, "v1 can seal in the next minute");
  const report = await readBudget(ledger, { window_ms: 60000, budget });
  const v1row = report.rows.find((row) => row.agent_version === "v1" && row.window_start === T0);
  const gate = await canaryGate(report, "v1", {
    now: T0 + 1,
    ledger,
    window_ms: 60000,
    budget,
    expected_tip: ledger.tip,
    expected_length: ledger.sealed_length,
  });
  const nextMinute = await canaryGate(report, "v1", {
    now: T0 + 60000,
    ledger,
    window_ms: 60000,
    budget,
    expected_tip: ledger.tip,
    expected_length: ledger.sealed_length,
  });
  ok(report.promotion_decision === false && v1row && v1row.refusals === 0 && v1row.over_budget === false, "readBudget().promote is not a promotion decision");
  const other = await canaryGate(report, "v4", {
    now: T0 + 1,
    ledger,
    window_ms: 60000,
    budget,
    expected_tip: ledger.tip,
    expected_length: ledger.sealed_length,
  });
  ok(gate.promote === false && gate.code === "BUDGET-CAP-DROP" && gate.promotion_decision === true, "a class-cap flood holds v1");
  ok(other.promote === true && other.canary_hold === false, "a dropped refusal does not hold every version");
  ok(nextMinute.promote === false && nextMinute.code === "BUDGET-CAP-DROP", "the next minute does not clear a dropped refusal");
}

// M11 / N11b: the total seal cap holds the gate for that minute.
{
  const classes = ["action", "refusal", "rollback", "checkpoint_miss", "reversed"];
  const ledger = createLedger();
  for (let i = 0; i < DECISION_SEAL_CAP.total; i++) {
    const recorded = await recordDecision(ledger, {
      agent_version: `agent-m11-${i}`,
      class: classes[i % classes.length],
      now: T0 + i,
      decision_id: `m11-${i}`,
    });
    if (!recorded.ok) throw new Error("m11 fill " + recorded.code);
  }
  const report = await readBudget(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 1 } });
  const gate = await canaryGate(report, "agent-m11-0", anchor({ ledger, budget: report.budget }, T0 + 1));
  const later = await canaryGate(report, "agent-m11-0", anchor({ ledger, budget: report.budget }, T0 + 60000));
  ok(gate.promote === false && gate.code === "BUDGET-SEAL-CAP" && gate.cap === "total", "the total seal cap holds the gate");
  ok(later.promote === true && later.canary_hold === false, "a full minute of sealed rows can promote the next minute");
}

// The stored length is a field on the ledger object, not an independent shelf.
{
  const ledger = createLedger();
  await recordDecision(ledger, { agent_version: "agent-mirror", class: "action", now: T0, decision_id: "mirror-0" });
  await recordDecision(ledger, { agent_version: "agent-mirror", class: "action", now: T0 + 1, decision_id: "mirror-1" });
  const tip = ledger.tip;
  ledger.sealed_length = ledger.receipts.length - 1;
  const report = await readBudget(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 } });
  const gate = await canaryGate(report, "agent-mirror", {
    now: T0 + 2,
    ledger,
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
    expected_tip: tip,
    expected_length: ledger.sealed_length,
  });
  ok(gate.promote === false && gate.code === "BUDGET-TIP-MISMATCH" && gate.reason === "tip_mismatch", "the stored length is a field on the ledger object");
  ok(paper.includes("not an independent shelf"), "the paper states the anchor limit");
ok(paper.includes("clearCapDrop") && paper.includes("not scoped to a version") && paper.includes("one `cap_drop` marker"), "the paper matches the collision writer");
}

// N26: verifyDecisionChain refuses a budget that does not normalize.
{
  const run = await syntheticRun({
    decisions: many("agent-n26", "action", 2, T0),
    window_ms: HOUR,
    budget: { max_refusal_rate: 0.1 },
    seal: true,
    now: T0 + 5,
  });
  const rec = run.ledger.receipts[run.ledger.receipts.length - 1];
  rec.budget = { max_refusal_rate: 0.1 };
  const { hash: _hash, ...body } = rec;
  rec.hash = await sha256Hex(canonicalize(body));
  const checked = await verifyDecisionChain(run.ledger);
  ok(checked.ok === false && checked.errors.some((err) => err.error === "BUDGET-REPORT-SHAPE"), "verify refuses a report whose budget does not normalize");
}

// N6'': a sealed budget_report beats a looser caller budget.
{
  const ledger = createLedger();
  for (const row of [...many("agent-n6", "action", 10, T0), ...many("agent-n6", "refusal", 2, T0 + 20)]) {
    const recorded = await recordDecision(ledger, row);
    ok(recorded.ok === true, "n6 prefix seals");
  }
  const tight = await sealBudgetReport(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 0.1 }, now: T0 + 30 });
  ok(tight.ok === true && tight.over_budget === true, "the sealed report is over the tight budget");
  const loose = await readBudget(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 0.5 } });
  const gate = await canaryGate(loose, "agent-n6", anchor({ ledger, budget: { max_refusal_rate: 0.5 } }, T0 + 1));
  ok(loose.promote === true && loose.promotion_decision === false, "a loose read is not the promotion decision");
  ok(gate.promote === false && gate.code === "BUDGET-REPORT-DIVERGE", "the gate uses the sealed report budget");
}

// A dropped rollback, checkpoint miss, or reversed record seals a marker. The next minute does not clear it.
{
  const wide = { max_refusal_rate: 1, max_rollback_rate: 1, max_checkpoint_miss_rate: 1, max_reversed_rate: 1 };
  for (const cls of ["rollback", "checkpoint_miss", "reversed"]) {
    const ledger = createLedger();
    for (let i = 0; i < DECISION_SEAL_CAP.per_version; i++) {
      const recorded = await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0 + i, decision_id: `${cls}-a-${i}` });
      if (!recorded.ok) throw new Error(cls + " fill " + recorded.code);
    }
    const dropped = await recordDecision(ledger, { agent_version: "v1", class: cls, now: T0 + 200, ts: T0 + 200, decision_id: `${cls}-drop` });
    ok(dropped.code === "BUDGET-SEAL-CAP" && dropped.cap === "version" && dropped.drop_sealed === true, `a dropped ${cls} seals a marker`);
    const marker = ledger.receipts.find((rec) => rec.event === "cap_drop");
    ok(marker && marker.decision_class === cls && marker.hold_all === false && marker.ts_ms === T0 + 200, `the ${cls} marker names that class`);
    const later = await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0 + 60000, decision_id: `${cls}-later` });
    ok(later.ok === true, `${cls} can seal in the next minute`);
    const report = await readBudget(ledger, { window_ms: 60000, budget: wide });
    const gate = await canaryGate(report, "v1", {
      now: T0 + 60000,
      ledger,
      window_ms: 60000,
      budget: wide,
      expected_tip: ledger.tip,
      expected_length: ledger.sealed_length,
    });
    ok(gate.promote === false && gate.code === "BUDGET-CAP-DROP" && gate.drop_class === cls, `the next minute does not clear a dropped ${cls}`);
  }
}

// A marker dated within the skew, in the next minute, holds this minute. A 1s window earlier in the skew holds too.
{
  const ledger = createLedger();
  for (let i = 0; i < 5; i++) {
    const recorded = await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0 + i, decision_id: `skew-v1-${i}` });
    if (!recorded.ok) throw new Error("skew v1 " + recorded.code);
  }
  for (let i = 0; i < DECISION_SEAL_CAP.per_version; i++) {
    const recorded = await recordDecision(ledger, { agent_version: "v2", class: "refusal", now: T0 + 100 + i, decision_id: `skew-v2-${i}` });
    if (!recorded.ok) throw new Error("skew v2 " + recorded.code);
  }
  for (let i = 0; i < DECISION_SEAL_CAP.per_class - DECISION_SEAL_CAP.per_version; i++) {
    const recorded = await recordDecision(ledger, { agent_version: "v3", class: "refusal", now: T0 + 300 + i, decision_id: `skew-v3-${i}` });
    if (!recorded.ok) throw new Error("skew v3 " + recorded.code);
  }
  const sealAt = T0 + 59999;
  const dropped = await recordDecision(ledger, {
    agent_version: "v1",
    class: "refusal",
    now: sealAt,
    ts: sealAt + CLOCK_SKEW_MS,
    decision_id: "skew-drop",
  });
  ok(dropped.drop_sealed === true && dropped.cap === "class", "a refusal at the skew edge is dropped");
  const marker = ledger.receipts.find((rec) => rec.event === "cap_drop" && rec.agent_version === "v1");
  ok(marker.ts_ms === sealAt + CLOCK_SKEW_MS && marker.seal_ms === sealAt, "the marker decision time is the next minute");
  const budget = { max_refusal_rate: 1 };
  const report = await readBudget(ledger, { window_ms: 60000, budget });
  const gate = await canaryGate(report, "v1", {
    now: sealAt,
    ledger,
    window_ms: 60000,
    budget,
    expected_tip: ledger.tip,
    expected_length: ledger.sealed_length,
  });
  const fine = await readBudget(ledger, { window_ms: 1000, budget });
  const earlier = await canaryGate(fine, "v1", {
    now: sealAt - 4000,
    ledger,
    window_ms: 1000,
    budget,
    expected_tip: ledger.tip,
    expected_length: ledger.sealed_length,
  });
  ok(gate.promote === false && gate.code === "BUDGET-CAP-DROP", "a future marker within the skew holds the current window");
  ok(earlier.promote === false && earlier.code === "BUDGET-CAP-DROP", "an earlier gate inside the skew holds too");
}

// M12: the marker window is the decision time, not the seal time.
{
  const ledger = createLedger();
  const seeded = await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0, decision_id: "m12-seed" });
  ok(seeded.ok === true, "m12 seed seals");
  for (let i = 0; i < DECISION_SEAL_CAP.per_version; i++) {
    const recorded = await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0 + 60000 + i, decision_id: `m12-a-${i}` });
    if (!recorded.ok) throw new Error("m12 fill " + recorded.code);
  }
  const dropped = await recordDecision(ledger, {
    agent_version: "v1",
    class: "rollback",
    now: T0 + 60000 + 200,
    ts: T0,
    decision_id: "m12-drop",
  });
  ok(dropped.drop_sealed === true, "m12 drop seals");
  const marker = ledger.receipts.find((rec) => rec.event === "cap_drop");
  ok(marker.ts_ms === T0 && marker.seal_ms === T0 + 60000 + 200, "the marker keeps decision time and seal time apart");
  const budget = { max_rollback_rate: 1, max_refusal_rate: 1 };
  const report = await readBudget(ledger, { window_ms: 60000, budget });
  const gate = await canaryGate(report, "v1", {
    now: T0 + 1000,
    ledger,
    window_ms: 60000,
    budget,
    expected_tip: ledger.tip,
    expected_length: ledger.sealed_length,
  });
  ok(gate.promote === false && gate.code === "BUDGET-CAP-DROP", "a marker window follows the decision time, not the seal time");
}

// M7 shape, and M11 drop_count. A zero count verifies and does not hold.
{
  const ledger = createLedger();
  const opener = await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0 + 60000, decision_id: "shape-next" });
  ok(opener.ok === true, "shape opener seals in the next minute");
  for (let i = 0; i < DECISION_SEAL_CAP.per_version; i++) {
    const recorded = await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0 + i, decision_id: `shape-a-${i}` });
    if (!recorded.ok) throw new Error("shape fill " + recorded.code);
  }
  const dropped = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 200, decision_id: "shape-drop" });
  ok(dropped.drop_sealed === true, "shape drop seals");
  const shaped = createLedger();
  shaped.receipts = structuredClone(ledger.receipts);
  shaped.tip = ledger.tip;
  shaped.sealed_length = ledger.sealed_length;
  const bad = shaped.receipts.find((rec) => rec.event === "cap_drop");
  bad.decision_class = "action";
  const { hash: _badHash, ...badBody } = bad;
  bad.hash = await sha256Hex(canonicalize(badBody));
  const shape = await verifyDecisionChain(shaped);
  ok(shape.ok === false && shape.errors.some((err) => err.error === "CAP-DROP-SHAPE"), "verify refuses a marker with the wrong class");
  const quiet = createLedger();
  quiet.receipts = structuredClone(ledger.receipts);
  quiet.tip = ledger.tip;
  quiet.sealed_length = ledger.sealed_length;
  const zero = quiet.receipts.find((rec) => rec.event === "cap_drop");
  zero.drop_count = 0;
  const { hash: _zeroHash, ...zeroBody } = zero;
  zero.hash = await sha256Hex(canonicalize(zeroBody));
  quiet.tip = zero.hash;
  const verified = await verifyDecisionChain(quiet);
  ok(verified.ok === true, "a zero drop count still verifies");
  const budget = { max_refusal_rate: 1 };
  const report = await readBudget(quiet, { window_ms: 60000, budget });
  const gate = await canaryGate(report, "v1", {
    now: T0 + 60000,
    ledger: quiet,
    window_ms: 60000,
    budget,
    expected_tip: quiet.tip,
    expected_length: quiet.sealed_length,
  });
  ok(gate.promote === true && gate.canary_hold === false, "a zero drop count does not hold the gate");
}

// The strictest cap wins, whether it was sealed first or last. Another window does not.
{
  const decisions = [...many("agent-strict", "action", 10, T0), ...many("agent-strict", "refusal", 2, T0 + 20)];
  async function sealedPair(firstRate, secondRate) {
    const ledger = createLedger();
    for (const row of decisions) {
      const recorded = await recordDecision(ledger, row);
      if (!recorded.ok) throw new Error(recorded.code);
    }
    const first = await sealBudgetReport(ledger, { window_ms: HOUR, budget: { max_refusal_rate: firstRate }, now: T0 + 40 });
    const second = await sealBudgetReport(ledger, { window_ms: HOUR, budget: { max_refusal_rate: secondRate }, now: T0 + 41 });
    return { ledger, first, second };
  }
  const strictThenLax = await sealedPair(0.1, 1);
  ok(strictThenLax.first.ok === true && strictThenLax.second.ok === true, "a later budget is a second report");
  const looseRows = await readBudget(strictThenLax.ledger, { window_ms: HOUR, budget: { max_refusal_rate: 1 } });
  const holdFirst = await canaryGate(looseRows, "agent-strict", anchor({ ledger: strictThenLax.ledger, budget: { max_refusal_rate: 1 } }, T0 + 1));
  ok(holdFirst.promote === false && holdFirst.code === "BUDGET-REPORT-DIVERGE", "an earlier strict report beats a later lax one");
  const laxThenStrict = await sealedPair(1, 0.1);
  const looseAgain = await readBudget(laxThenStrict.ledger, { window_ms: HOUR, budget: { max_refusal_rate: 1 } });
  const holdLast = await canaryGate(looseAgain, "agent-strict", anchor({ ledger: laxThenStrict.ledger, budget: { max_refusal_rate: 1 } }, T0 + 1));
  ok(holdLast.promote === false && holdLast.code === "BUDGET-REPORT-DIVERGE", "a later strict report beats an earlier lax one");

  const other = createLedger();
  for (const row of decisions) await recordDecision(other, row);
  const hour = await sealBudgetReport(other, { window_ms: HOUR, budget: { max_refusal_rate: 1 }, now: T0 + 40 });
  const tiny = await sealBudgetReport(other, { window_ms: 1000, budget: { max_refusal_rate: 0.01 }, now: T0 + 41 });
  ok(hour.ok === true && tiny.ok === true, "a different window can seal its own report");
  const hourRows = await readBudget(other, { window_ms: HOUR, budget: { max_refusal_rate: 1 } });
  const hourGate = await canaryGate(hourRows, "agent-strict", anchor({ ledger: other, budget: { max_refusal_rate: 1 } }, T0 + 1));
  ok(hourGate.promote === true && hourGate.canary_hold === false, "a report for another window is not this window's cap");
}

// Honest ids at a 20% cap are 2/6 and hold. A collision is 0/4, which would promote, so a marker holds.
{
  const budget = { max_refusal_rate: 0.2 };
  const honest = createLedger();
  for (let i = 0; i < 4; i++) {
    const recorded = await recordDecision(honest, { agent_version: "v1", class: "action", now: T0 + i, decision_id: `h-a-${i}` });
    ok(recorded.ok === true, "honest action seals");
  }
  for (let i = 0; i < 2; i++) {
    const recorded = await recordDecision(honest, { agent_version: "v1", class: "refusal", now: T0 + 10 + i, decision_id: `h-r-${i}` });
    ok(recorded.ok === true, "honest refusal seals");
  }
  const honestReport = await readBudget(honest, { window_ms: HOUR, budget });
  const honestRow = honestReport.rows.find((item) => item.agent_version === "v1");
  const honestGate = await canaryGate(honestReport, "v1", anchor({ ledger: honest, budget }, T0 + 1));
  ok(honestRow && honestRow.refusals === 2 && honestRow.total_actions === 6 && honestRow.over_budget === true, "honest ids are 2/6 against a 20% cap");
  ok(honestGate.promote === false && honestGate.over_budget === true, "honest ids hold");

  const same = createLedger();
  for (let i = 0; i < 4; i++) {
    const recorded = await recordDecision(same, { agent_version: "v1", class: "action", now: T0 + i, decision_id: `c-${i}` });
    ok(recorded.ok === true, "same-version action seals");
  }
  for (let i = 0; i < 2; i++) {
    const recorded = await recordDecision(same, { agent_version: "v1", class: "refusal", now: T0 + 10 + i, decision_id: `c-${i}` });
    ok(recorded.code === "BUDGET-DUP-ID" && recorded.drop_sealed === true && recorded.cap === "id" && recorded.written === false, "a same-version class collision seals a marker");
  }
  const replay = await recordDecision(same, { agent_version: "v1", class: "action", now: T0, decision_id: "c-0" });
  ok(replay.ok === true && replay.idempotent === true && replay.written === false, "an exact replay is idempotent");
  ok(same.receipts.filter((rec) => rec.event === "decision").length === 4, "an exact replay does not append");
  const sameReport = await readBudget(same, { window_ms: HOUR, budget });
  const sameRow = sameReport.rows.find((item) => item.agent_version === "v1");
  const sameGate = await canaryGate(sameReport, "v1", anchor({ ledger: same, budget }, T0 + 1));
  ok(sameRow && sameRow.refusals === 0 && sameRow.actions === 4 && sameRow.total_actions === 4 && sameRow.over_budget === false, "a same-version collision counts as 0/4");
  ok(sameGate.promote === false && sameGate.code === "BUDGET-CAP-DROP" && sameGate.cap === "id", "a same-version collision holds");
  const laterAct = await recordDecision(same, { agent_version: "v1", class: "action", now: T0 + 60000, decision_id: "c-later" });
  ok(laterAct.ok === true, "the next minute can still seal");
  const laterReport = await readBudget(same, { window_ms: 60000, budget });
  const laterGate = await canaryGate(laterReport, "v1", {
    now: T0 + 60000,
    ledger: same,
    window_ms: 60000,
    budget,
    expected_tip: same.tip,
    expected_length: same.sealed_length,
  });
  ok(laterGate.promote === false && laterGate.code === "BUDGET-CAP-DROP", "a marker hold does not clear on the next minute");

  const crossed = createLedger();
  for (let i = 0; i < 2; i++) {
    const recorded = await recordDecision(crossed, { agent_version: "v2", class: "action", now: T0 + i, decision_id: `x-${i}` });
    ok(recorded.ok === true, "v2 seals the shared id");
  }
  for (let i = 0; i < 4; i++) {
    const recorded = await recordDecision(crossed, { agent_version: "v1", class: "action", now: T0 + 10 + i, decision_id: `v1-${i}` });
    ok(recorded.ok === true, "v1 action seals beside v2");
  }
  for (let i = 0; i < 2; i++) {
    const recorded = await recordDecision(crossed, { agent_version: "v1", class: "refusal", now: T0 + 20 + i, decision_id: `x-${i}` });
    ok(recorded.code === "BUDGET-DUP-ID" && recorded.drop_sealed === true && recorded.cap === "id", "a cross-version collision seals a marker");
  }
  const shifted = await recordDecision(crossed, { agent_version: "v1", class: "refusal", now: T0 + 30, decision_id: "v1-0" });
  ok(shifted.code === "BUDGET-DUP-ID" && shifted.drop_sealed === true, "the same id at a different time seals a marker");
  const crossReport = await readBudget(crossed, { window_ms: HOUR, budget });
  const crossRow = crossReport.rows.find((item) => item.agent_version === "v1");
  const crossGate = await canaryGate(crossReport, "v1", anchor({ ledger: crossed, budget }, T0 + 1));
  const otherGate = await canaryGate(crossReport, "v2", anchor({ ledger: crossed, budget }, T0 + 1));
  ok(crossRow && crossRow.refusals === 0 && crossRow.total_actions === 4 && crossRow.over_budget === false, "a cross-version collision counts as 0/4");
  ok(crossGate.promote === false && crossGate.code === "BUDGET-CAP-DROP", "a cross-version collision holds");
  ok(otherGate.promote === true && otherGate.canary_hold === false, "the other version is not held by this marker");

  const before = same.receipts.length;
  const marker = same.receipts.find((rec) => rec.event === "cap_drop" && rec.cap === "id" && rec.decision_id === "c-0");
  ok(marker && Number.isInteger(marker.seq), "the first collision has one marker seq");
  for (let i = 0; i < 5; i++) {
    const retry = await recordDecision(same, { agent_version: "v1", class: "refusal", now: T0 + 100 + i, decision_id: "c-0" });
    ok(retry.code === "BUDGET-DUP-ID" && retry.marker_reused === true && retry.drop_sealed === false && retry.written === false, "a retry does not seal another marker");
  }
  ok(same.receipts.length === before, "repeats do not append");
  const holder = { actor: "ledger-holder", reason: "reviewed the collision" };
  const wrong = await clearCapDrop(same, { ...holder, seq: marker.seq, now: T0 + 200, expected_tip: "ab".repeat(32), expected_length: same.sealed_length });
  ok(wrong.code === "BUDGET-TIP-MISMATCH" && wrong.written === false && same.receipts.length === before, "a clear with the wrong tip writes nothing");
  const short = await clearCapDrop(same, { ...holder, seq: marker.seq, now: T0 + 200, expected_tip: same.tip, expected_length: same.sealed_length - 1 });
  ok(short.code === "BUDGET-TIP-MISMATCH" && short.written === false, "a clear with the wrong length writes nothing");
  const early = await clearCapDrop(same, { ...holder, seq: marker.seq, now: T0, expected_tip: same.tip, expected_length: same.sealed_length });
  ok(early.code === "BUDGET-BAD-TIME" && early.written === false, "a clear before the marker is refused");
  const notMarker = await clearCapDrop(same, { ...holder, seq: 1, now: T0 + 200, expected_tip: same.tip, expected_length: same.sealed_length });
  ok(notMarker.code === "BUDGET-BAD-INPUT" && notMarker.written === false && same.receipts.length === before, "a clear naming a non-marker seq is refused");
  const cleared = await clearCapDrop(same, { ...holder, seq: marker.seq, now: T0 + 200, expected_tip: same.tip, expected_length: same.sealed_length });
  ok(
    cleared.ok === true &&
      cleared.written === true &&
      cleared.receipt.event === "cap_clear" &&
      cleared.receipt.clears_seq === marker.seq &&
      cleared.receipt.actor === "ledger-holder" &&
      cleared.receipt.reason === "reviewed the collision" &&
      cleared.receipt.caller_asserted === true &&
      cleared.receipt.operator_identity === "none",
    "the tip-guarded ledger-holder clear names the marker seq",
  );
  const again = await clearCapDrop(same, { ...holder, seq: marker.seq, now: T0 + 201, expected_tip: same.tip, expected_length: same.sealed_length });
  ok(again.idempotent === true && again.written === false, "a second clear does not append");
  ok(paper.includes("rotate by opening a new ledger") && paper.includes("operator_identity") && paper.includes("caller-asserted"), "the paper states the clear and the 180 rotation");
  const fresh = createLedger();
  for (let i = 0; i < 4; i++) await recordDecision(fresh, { agent_version: "v1", class: "action", now: T0 + i, decision_id: `fresh-${i}` });
  const freshReport = await readBudget(fresh, { window_ms: HOUR, budget });
  const freshGate = await canaryGate(freshReport, "v1", anchor({ ledger: fresh, budget }, T0 + 1));
  ok(freshGate.promote === true, "a new ledger is not held by another ledger's marker");
}

function holderClear(ledger, seq, now, extra = {}) {
  return clearCapDrop(ledger, {
    seq,
    now,
    actor: "ledger-holder",
    reason: "reviewed the collision",
    expected_tip: ledger.tip,
    expected_length: ledger.sealed_length,
    ...extra,
  });
}

// A cleared id marker is ignored. The next collision seals a new marker and holds.
{
  const budget = { max_refusal_rate: 0.2 };
  const ledger = createLedger();
  for (let i = 0; i < 4; i++) {
    const recorded = await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0 + i, decision_id: `lift-${i}` });
    ok(recorded.ok === true, "lift action seals");
  }
  const collision = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 10, decision_id: "lift-0" });
  ok(collision.drop_sealed === true && collision.cap === "id", "the first collision seals a marker");
  const held = await canaryGate(await readBudget(ledger, { window_ms: HOUR, budget }), "v1", anchor({ ledger, budget }, T0 + 1));
  ok(held.promote === false && held.code === "BUDGET-CAP-DROP", "the marker holds before the clear");
  const marker = ledger.receipts.find((rec) => rec.event === "cap_drop" && rec.decision_id === "lift-0");
  const cleared = await holderClear(ledger, marker.seq, T0 + 20);
  ok(cleared.written === true, "the tip-guarded clear writes");
  const lifted = await canaryGate(await readBudget(ledger, { window_ms: HOUR, budget }), "v1", anchor({ ledger, budget }, T0 + 1));
  ok(lifted.promote === true && lifted.canary_hold === false, "the hold lifts after a clear");
  const again = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 30, decision_id: "lift-0" });
  ok(again.code === "BUDGET-DUP-ID" && again.drop_sealed === true && again.marker_reused !== true && again.written === false, "a re-collision seals a new marker");
  const reheld = await canaryGate(await readBudget(ledger, { window_ms: HOUR, budget }), "v1", anchor({ ledger, budget }, T0 + 1));
  ok(reheld.promote === false && reheld.code === "BUDGET-CAP-DROP", "a re-collision holds again");
}

// One version's clear leaves the other version held. An id marker is per version.
{
  const budget = { max_refusal_rate: 1 };
  const ledger = createLedger();
  await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0, decision_id: "own-v1" });
  await recordDecision(ledger, { agent_version: "v2", class: "action", now: T0 + 1, decision_id: "own-v2" });
  await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0 + 2, decision_id: "shared-id" });
  const v1hit = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 3, decision_id: "shared-id" });
  const v2hit = await recordDecision(ledger, { agent_version: "v2", class: "refusal", now: T0 + 4, decision_id: "shared-id" });
  const markers = ledger.receipts.filter((rec) => rec.event === "cap_drop" && rec.decision_id === "shared-id");
  ok(v1hit.drop_sealed === true && v2hit.drop_sealed === true && markers.length === 2 && markers[0].agent_version !== markers[1].agent_version, "the id marker respects the version");
  const v1marker = ledger.receipts.find((rec) => rec.event === "cap_drop" && rec.agent_version === "v1");
  const cleared = await holderClear(ledger, v1marker.seq, T0 + 10);
  ok(cleared.written === true, "v1's marker is cleared");
  const report = await readBudget(ledger, { window_ms: HOUR, budget });
  const v1gate = await canaryGate(report, "v1", anchor({ ledger, budget }, T0 + 1));
  const v2gate = await canaryGate(report, "v2", anchor({ ledger, budget }, T0 + 1));
  ok(v1gate.promote === true && v2gate.promote === false && v2gate.code === "BUDGET-CAP-DROP", "one version's clear leaves another version held");
}

// Verify refuses a clear that does not name an earlier marker.
{
  const budget = { max_refusal_rate: 1 };
  const ledger = createLedger();
  await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0, decision_id: "shape-a" });
  await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0 + 1, decision_id: "shape-b" });
  const hit = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 2, decision_id: "shape-a" });
  ok(hit.drop_sealed === true, "shape collision seals");
  const marker = ledger.receipts.find((rec) => rec.event === "cap_drop");
  const cleared = await holderClear(ledger, marker.seq, T0 + 5);
  ok(cleared.written === true, "shape clear writes");
  const decisionTarget = createLedger();
  decisionTarget.receipts = structuredClone(ledger.receipts);
  decisionTarget.tip = ledger.tip;
  decisionTarget.sealed_length = ledger.sealed_length;
  const badTarget = decisionTarget.receipts.find((rec) => rec.event === "cap_clear");
  badTarget.clears_seq = 1;
  const { hash: _t, ...targetBody } = badTarget;
  badTarget.hash = await sha256Hex(canonicalize(targetBody));
  decisionTarget.tip = badTarget.hash;
  const targetCheck = await verifyDecisionChain(decisionTarget);
  ok(targetCheck.ok === false && targetCheck.errors.some((err) => err.error === "CAP-CLEAR-SHAPE"), "verify refuses a clear whose target is not a marker");
  const later = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 6, decision_id: "shape-a" });
  ok(later.drop_sealed === true, "the re-collision is a later marker");
  const laterTarget = createLedger();
  laterTarget.receipts = structuredClone(ledger.receipts);
  const clearRow = laterTarget.receipts.find((rec) => rec.event === "cap_clear");
  const laterMarker = laterTarget.receipts.filter((rec) => rec.event === "cap_drop").at(-1);
  clearRow.clears_seq = laterMarker.seq;
  let prev = ZERO_HASH;
  for (let i = 0; i < laterTarget.receipts.length; i++) {
    const rec = laterTarget.receipts[i];
    rec.prev_hash = prev;
    rec.seq = i + 1;
    const { hash, ...body } = rec;
    rec.hash = await sha256Hex(canonicalize(body));
    prev = rec.hash;
  }
  laterTarget.tip = prev;
  laterTarget.sealed_length = laterTarget.receipts.length;
  const orderCheck = await verifyDecisionChain(laterTarget);
  ok(orderCheck.ok === false && orderCheck.errors.some((err) => err.error === "CAP-CLEAR-SHAPE"), "verify refuses a clear that does not name an earlier marker");
}

// A clear is refused when the chain does not verify, and when the chain is at its cap.
{
  const budget = { max_refusal_rate: 1 };
  const ledger = createLedger();
  await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0, decision_id: "gate-a" });
  const hit = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 1, decision_id: "gate-a" });
  const marker = ledger.receipts.find((rec) => rec.event === "cap_drop");
  const broken = createLedger();
  broken.receipts = structuredClone(ledger.receipts);
  broken.tip = ledger.tip;
  broken.sealed_length = ledger.sealed_length;
  broken.receipts[0].decision_class = "rollback";
  const { hash: _h, ...body } = broken.receipts[0];
  broken.receipts[0].hash = await sha256Hex(canonicalize(body));
  const unverified = await holderClear(broken, marker.seq, T0 + 5);
  ok(unverified.code === "BUDGET-CHAIN" && unverified.written === false, "a clear of a chain that does not verify is refused");
  ok(hit.drop_sealed === true, "the cap-path marker sealed");
  while (ledger.receipts.length < DECISION_CHAIN_CAP - 1) {
    const i = ledger.receipts.length;
    const recorded = await recordDecision(ledger, {
      agent_version: `pad-${i}`,
      class: "action",
      now: T0 + i * 60000,
      decision_id: `pad-${i}`,
    });
    if (!recorded.ok) throw new Error("pad " + recorded.code);
  }
  ok(ledger.receipts.length === DECISION_CHAIN_CAP - 1, "the chain is one receipt under the cap");
  const near = await holderClear(ledger, marker.seq, T0 + DECISION_CHAIN_CAP * 60000);
  ok(near.written === true && ledger.receipts.length === DECISION_CHAIN_CAP, "a clear near the 180-receipt cap writes the last receipt");
  const full = await holderClear(ledger, marker.seq, T0 + (DECISION_CHAIN_CAP + 1) * 60000);
  ok(full.code === "BUDGET-CHAIN-CAP" && full.written === false && ledger.receipts.length === DECISION_CHAIN_CAP, "a clear at the cap is refused");
}

// The first retry that omits ts seals one marker. Later repeats append nothing.
{
  const budget = { max_refusal_rate: 0.2 };
  const ledger = createLedger();
  for (let i = 0; i < 4; i++) {
    const recorded = await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0 + i, decision_id: i === 0 ? "omit" : `omit-a-${i}` });
    ok(recorded.ok === true, "omit-ts action seals");
  }
  const first = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 50, decision_id: "omit" });
  ok(first.drop_sealed === true && first.written === false && first.cap === "id", "the first retry that omits ts seals one marker");
  ok(ledger.receipts.filter((rec) => rec.event === "cap_drop" && rec.decision_id === "omit").length === 1, "one marker is sealed for that id");
  const held = await canaryGate(await readBudget(ledger, { window_ms: HOUR, budget }), "v1", anchor({ ledger, budget }, T0 + 1));
  ok(held.promote === false && held.code === "BUDGET-CAP-DROP", "the first retry that omits ts holds");
  const length = ledger.receipts.length;
  for (let i = 0; i < 3; i++) {
    const repeat = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 80 + i, decision_id: "omit" });
    ok(repeat.marker_reused === true && repeat.drop_sealed === false && repeat.written === false, "a later repeat appends nothing");
  }
  ok(ledger.receipts.length === length, "repeats do not grow the chain");
  const still = await canaryGate(await readBudget(ledger, { window_ms: HOUR, budget }), "v1", anchor({ ledger, budget }, T0 + 1));
  ok(still.promote === false && still.code === "BUDGET-CAP-DROP", "a later repeat still holds");
}

// actor and reason are required, bounded, and free of hidden characters.
{
  const ledger = createLedger();
  await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0, decision_id: "label-a" });
  const hit = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 1, decision_id: "label-a" });
  const marker = ledger.receipts.find((rec) => rec.event === "cap_drop");
  const base = { seq: marker.seq, now: T0 + 5, expected_tip: ledger.tip, expected_length: ledger.sealed_length, actor: "ledger-holder", reason: "reviewed" };
  const noActor = await clearCapDrop(ledger, { ...base, actor: undefined });
  const noReason = await clearCapDrop(ledger, { ...base, reason: "" });
  const longActor = await clearCapDrop(ledger, { ...base, actor: "a".repeat(81) });
  const control = await clearCapDrop(ledger, { ...base, reason: "bad\u0007reason" });
  const padded = await clearCapDrop(ledger, { ...base, actor: " ledger-holder" });
  ok(noActor.code === "BUDGET-BAD-INPUT" && noActor.written === false, "actor is required");
  ok(noReason.code === "BUDGET-BAD-INPUT" && noReason.written === false, "reason is required");
  ok(longActor.code === "BUDGET-BAD-INPUT" && longActor.written === false, "actor and reason stop at 80 characters");
  ok(control.code === "BUDGET-BAD-INPUT" && control.written === false, "a control character is refused");
  ok(padded.code === "BUDGET-BAD-INPUT" && padded.written === false, "leading or trailing space is refused");
  ok(hit.drop_sealed === true && ledger.receipts.length === 2, "a refused label writes nothing");
  for (const hidden of ["\u200b", "\u200e", "\u202a", "\u2060", "\u2066", "\ufeff", "\u007f", "\u009f"]) {
    const badActor = await clearCapDrop(ledger, { ...base, actor: `holder${hidden}` });
    const badReason = await clearCapDrop(ledger, { ...base, reason: `because${hidden}` });
    ok(badActor.code === "BUDGET-BAD-INPUT" && badReason.code === "BUDGET-BAD-INPUT" && ledger.receipts.length === 2, "bidi and zero-width characters are refused");
  }
}

// A clear of one id does not disable dedupe for a different id. A clear before seal time, when ts is earlier, is refused.
{
  const ledger = createLedger();
  await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0, decision_id: "keep" });
  await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0 + 1, decision_id: "drop" });
  const first = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 10000, ts: T0 + 1000, decision_id: "drop" });
  ok(first.drop_sealed === true, "the timed collision seals");
  const timed = ledger.receipts.find((rec) => rec.decision_id === "drop" && rec.event === "cap_drop");
  ok(timed.ts_ms === T0 + 1000 && timed.seal_ms === T0 + 10000, "the marker time is the decision time, not the seal clock");
  const between = await holderClear(ledger, timed.seq, T0 + 5000);
  ok(between.code === "BUDGET-BAD-TIME" && between.written === false, "a clear before the seal time is refused");
  const other = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 11000, decision_id: "keep" });
  ok(other.drop_sealed === true, "a second id seals its own marker");
  const keep = ledger.receipts.find((rec) => rec.decision_id === "keep" && rec.event === "cap_drop");
  const cleared = await holderClear(ledger, keep.seq, T0 + 12000);
  ok(cleared.written === true, "one id is cleared");
  const length = ledger.receipts.length;
  const reused = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 13000, decision_id: "drop" });
  ok(reused.marker_reused === true && reused.drop_sealed === false && ledger.receipts.length === length, "a clear does not disable dedupe for another id");
}

// Verify refuses a clear whose actor, reason, caller_asserted, or operator_identity is wrong.
{
  const ledger = createLedger();
  await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0, decision_id: "lab-a" });
  await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 1, decision_id: "lab-a" });
  const cleared = await holderClear(ledger, ledger.receipts.find((rec) => rec.event === "cap_drop").seq, T0 + 5);
  ok(cleared.written === true, "the label fixture clears");
  async function rewritten(mutate) {
    const copy = createLedger();
    copy.receipts = structuredClone(ledger.receipts);
    const row = copy.receipts.find((rec) => rec.event === "cap_clear");
    mutate(row);
    let prev = ZERO_HASH;
    for (let i = 0; i < copy.receipts.length; i++) {
      const rec = copy.receipts[i];
      rec.prev_hash = prev;
      rec.seq = i + 1;
      const { hash, ...body } = rec;
      rec.hash = await sha256Hex(canonicalize(body));
      prev = rec.hash;
    }
    copy.tip = prev;
    copy.sealed_length = copy.receipts.length;
    return verifyDecisionChain(copy);
  }
  const missing = await rewritten((row) => { delete row.actor; });
  const identity = await rewritten((row) => { row.operator_identity = "someone"; });
  const asserted = await rewritten((row) => { row.caller_asserted = false; });
  ok(missing.ok === false && missing.errors.some((err) => err.error === "CAP-CLEAR-SHAPE"), "verify refuses a clear with no actor");
  ok(identity.ok === false && identity.errors.some((err) => err.error === "CAP-CLEAR-SHAPE"), "verify refuses a clear whose operator_identity is not none");
  ok(asserted.ok === false && asserted.errors.some((err) => err.error === "CAP-CLEAR-SHAPE"), "verify refuses a clear that is not caller-asserted");
}

// A same-ts rollback is not an exact replay, across class or across version.
{
  const budget = { max_rollback_rate: 1, max_refusal_rate: 1 };
  const byClass = createLedger();
  for (let i = 0; i < 4; i++) {
    const recorded = await recordDecision(byClass, { agent_version: "v1", class: "action", now: T0, ts: T0, decision_id: i === 0 ? "exact" : `act-${i}` });
    ok(recorded.ok === true, "class-mutant prefix seals");
  }
  const rollback = await recordDecision(byClass, { agent_version: "v1", class: "rollback", now: T0, ts: T0, decision_id: "exact" });
  ok(rollback.idempotent !== true && rollback.code === "BUDGET-DUP-ID" && rollback.drop_sealed === true, "a same-ts rollback is not idempotent");
  const classReport = await readBudget(byClass, { window_ms: HOUR, budget });
  const classGate = await canaryGate(classReport, "v1", anchor({ ledger: byClass, budget }, T0 + 1));
  ok(classGate.promote === false && classGate.code === "BUDGET-CAP-DROP", "a same-ts rollback does not promote");

  const byVersion = createLedger();
  const first = await recordDecision(byVersion, { agent_version: "v1", class: "rollback", now: T0, ts: T0, decision_id: "exact" });
  ok(first.ok === true, "v1 rollback seals");
  for (let i = 0; i < 4; i++) {
    const recorded = await recordDecision(byVersion, { agent_version: "v2", class: "action", now: T0 + 1 + i, decision_id: `v2-${i}` });
    ok(recorded.ok === true, "v2 action seals");
  }
  const otherRollback = await recordDecision(byVersion, { agent_version: "v2", class: "rollback", now: T0, ts: T0, decision_id: "exact" });
  ok(otherRollback.idempotent !== true && otherRollback.code === "BUDGET-DUP-ID" && otherRollback.drop_sealed === true, "a same-ts rollback on another version is not idempotent");
  const versionReport = await readBudget(byVersion, { window_ms: HOUR, budget });
  const versionGate = await canaryGate(versionReport, "v2", anchor({ ledger: byVersion, budget }, T0 + 1));
  ok(versionGate.promote === false && versionGate.code === "BUDGET-CAP-DROP", "a same-ts rollback on another version does not promote");
}

// NEW37: a sealed lax report does not erase a stricter caller cap.
{
  const ledger = createLedger();
  for (const row of [...many("agent-caller", "action", 2, T0), ...many("agent-caller", "refusal", 1, T0 + 2)]) {
    const recorded = await recordDecision(ledger, row);
    ok(recorded.ok === true, "caller-cap prefix seals");
  }
  const sealed = await sealBudgetReport(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 1 }, now: T0 + 10 });
  ok(sealed.ok === true && sealed.over_budget === false, "the sealed report is under the lax cap");
  const loose = await readBudget(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 1 } });
  const gate = await canaryGate(loose, "agent-caller", anchor({ ledger, budget: { max_refusal_rate: 0.2 } }, T0 + 1));
  ok(loose.promote === true && gate.promote === false && gate.canary_hold === true, "a stricter caller cap still applies after a report is sealed");
}

// NEW12: cap 0 is over budget as soon as a numerator is sealed.
{
  const ledger = createLedger();
  await recordDecision(ledger, { agent_version: "agent-zero", class: "action", now: T0, decision_id: "z-a" });
  await recordDecision(ledger, { agent_version: "agent-zero", class: "refusal", now: T0 + 1, decision_id: "z-r" });
  const budget = { max_refusal_rate: 0 };
  const report = await readBudget(ledger, { window_ms: HOUR, budget });
  const gate = await canaryGate(report, "agent-zero", anchor({ ledger, budget }, T0 + 1));
  ok(report.rows[0].over_budget === true && gate.promote === false && gate.over_budget === true && gate.code !== "BUDGET-BAD-BUDGET", "a zero cap holds");
  const sealed = await sealBudgetReport(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 1 }, now: T0 + 5 });
  ok(sealed.ok === true && sealed.over_budget === false, "a lax report does not see the zero cap");
  const loose = await readBudget(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 1 } });
  const still = await canaryGate(loose, "agent-zero", anchor({ ledger, budget: { max_refusal_rate: 0 } }, T0 + 1));
  ok(still.promote === false && still.canary_hold === true, "a later cap does not erase a zero cap");
}

// NEW30: a refusal dropped by the total cap still seals a marker.
{
  const classes = ["action", "refusal", "rollback", "checkpoint_miss", "reversed"];
  const ledger = createLedger();
  for (let i = 0; i < DECISION_SEAL_CAP.total; i++) {
    const recorded = await recordDecision(ledger, {
      agent_version: `agent-total-${i}`,
      class: classes[i % classes.length],
      now: T0 + i,
      decision_id: `tot-${i}`,
    });
    if (!recorded.ok) throw new Error("total fill " + recorded.code);
  }
  const dropped = await recordDecision(ledger, { agent_version: "agent-total-0", class: "refusal", now: T0 + 200, decision_id: "tot-drop" });
  ok(dropped.code === "BUDGET-SEAL-CAP" && dropped.cap === "total" && dropped.drop_sealed === true && dropped.written === false, "a total-cap drop seals a marker");
  const later = await recordDecision(ledger, { agent_version: "agent-total-0", class: "action", now: T0 + 60000, decision_id: "tot-later" });
  ok(later.ok === true, "the next minute can still seal an action");
  const budget = { max_refusal_rate: 1 };
  const report = await readBudget(ledger, { window_ms: 60000, budget });
  const gate = await canaryGate(report, "agent-total-0", {
    now: T0 + 60000,
    ledger,
    window_ms: 60000,
    budget,
    expected_tip: ledger.tip,
    expected_length: ledger.sealed_length,
  });
  ok(gate.promote === false && gate.code === "BUDGET-CAP-DROP", "a total-cap marker holds the next minute");
}

// NEW39: an unknown key next to a real cap is refused.
{
  const bad = await readBudget(createLedger(), { window_ms: HOUR, budget: { max_refusal_rate: 0.1, not_a_cap: 1 } });
  ok(bad.code === "BUDGET-BAD-BUDGET" && bad.promote === false, "an unknown budget key does not reach the gate");
}

// A present but invalid opts.budget holds. It is not replaced by the report budget.
{
  const version = "agent-bad-budget";
  const ledger = createLedger();
  for (const row of many(version, "action", 10, T0)) {
    const recorded = await recordDecision(ledger, row);
    ok(recorded.ok === true, "invalid-budget prefix seals");
  }
  const sealed = await sealBudgetReport(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 1 }, now: T0 + 20 });
  ok(sealed.ok === true && sealed.over_budget === false, "the sealed report would allow promotion");
  const loose = await readBudget(ledger, { window_ms: HOUR, budget: { max_refusal_rate: 1 } });
  const open = await canaryGate(loose, version, anchor({ ledger, budget: { max_refusal_rate: 1 } }, T0 + 1));
  ok(open.promote === true && open.canary_hold === false, "a valid caller cap can promote");
  const invalid = [
    { max_refusal_rate: NaN },
    { max_refusal_rate: "0.01" },
    { max_refusal_rate: -1 },
    { max_refusal_rate: Infinity },
    { max_refusal_rate: 0.5, not_a_cap: 1 },
    null,
  ];
  for (const budget of invalid) {
    const held = await canaryGate(loose, version, anchor({ ledger, budget }, T0 + 1));
    ok(held.promote === false && held.code === "BUDGET-BAD-BUDGET", "a present invalid budget is a coded refusal");
  }
  const plain = createLedger();
  const seeded = await recordDecision(plain, { agent_version: version, class: "action", now: T0, decision_id: "bare-1" });
  ok(seeded.ok === true, "missing-budget seed seals");
  const readable = await readBudget(plain, { window_ms: HOUR, budget: { max_refusal_rate: 1 } });
  const { budget: _gone, ...noBudget } = readable;
  const missing = await canaryGate(noBudget, version, {
    now: T0 + 1,
    ledger: plain,
    window_ms: HOUR,
    expected_tip: plain.tip,
    expected_length: plain.sealed_length,
  });
  ok(missing.promote === false && missing.code === "BUDGET-BAD-BUDGET", "a missing budget is a coded refusal");
}

// A null hash on the tip receipt is not a verify, and the zero hash is not a tip.
{
  const ledger = createLedger();
  await recordDecision(ledger, { agent_version: "v1", class: "action", now: T0, decision_id: "null-a" });
  const refusal = await recordDecision(ledger, { agent_version: "v1", class: "refusal", now: T0 + 1, decision_id: "null-r" });
  ok(refusal.ok === true, "the tip refusal seals");
  const tip = ledger.receipts[ledger.receipts.length - 1];
  tip.decision_class = "action";
  tip.policy_checkpoint = false;
  tip.hash = null;
  ledger.tip = ZERO_HASH;
  const verified = await verifyDecisionChain(ledger);
  const rows = computeBudgetRows(ledger.receipts, HOUR, { max_refusal_rate_ppm: 200000 });
  const gate = await canaryGate(
    { ok: true, chain_ok: true, rows, window_ms: HOUR, budget: { max_refusal_rate_ppm: 200000 } },
    "v1",
    { now: T0 + 1, ledger, window_ms: HOUR, budget: { max_refusal_rate: 0.2 }, expected_tip: ZERO_HASH, expected_length: ledger.receipts.length },
  );
  ok(verified.ok === false && verified.errors.some((err) => err.error === "hash_mismatch") && verified.tip === ZERO_HASH, "a null tip hash does not verify");
  ok(gate.promote === false && gate.code === "BUDGET-CHAIN", "a null tip hash does not promote");
  tip.hash = ZERO_HASH;
  const zeroTip = await verifyDecisionChain(ledger);
  ok(zeroTip.ok === false && zeroTip.errors.some((err) => err.error === "hash_mismatch"), "the zero hash is not a tip");
  ok(paper.includes("caught only when the caller passes a tip saved outside the ledger object"), "a dropped last receipt is caught only by an externally saved tip");
  ok(paper.includes("caller-asserted"), "clearCapDrop actor stays caller-asserted");
}

// Session seals from before this kind still verify.
{
  const fixture = JSON.parse(readFileSync(new URL("../fixtures/session-receipt-chain.json", import.meta.url), "utf8"));
  const old = await verifyChainStrict(fixture.receipts);
  ok(old.ok === true, "session fixture still verifies");
  ok(fixture.receipts.every((rec) => rec.kind !== DECISION_BUDGET_KIND), "the session fixture is a different chain");
}

const readme = readFileSync(new URL("../docs/designs/README.md", import.meta.url), "utf8");
const schema = readFileSync(new URL("../docs/2.0/RECEIPT-SCHEMA.md", import.meta.url), "utf8");
const tests = readFileSync(new URL("../docs/2.0/TESTS.md", import.meta.url), "utf8");
const changelog = readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8");
ok(readme.includes("AZRT-DECISION-BUDGET-1.0") && readme.includes("RIB-069"), "design index names the budget");
ok(schema.includes("## 12. Decision-level error budget") && schema.includes(DECISION_BUDGET_KIND), "receipt schema names the kind");
ok(tests.includes("verify-decision-budget.mjs"), "test index names the script");
ok(changelog.includes("AZRT-DECISION-BUDGET-1.0") && changelog.includes("RIB-069"), "changelog names the budget");

console.log(`verify-decision-budget: ${n} checks ok (RIB-069 / AZRT-DECISION-BUDGET-1.0; hash-linked, sealed, tamper-evident; not live)`);
