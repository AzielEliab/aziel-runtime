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
  DECISION_BUDGET_KIND,
  DECISION_BUDGET_LIVE,
  DECISION_BUDGET_RIB,
  DECISION_BUDGET_SPEC,
  canaryGate,
  cleanVersion,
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
ok(PUBLIC_MCP_TOOLS.length === 36 && !PUBLIC_MCP_TOOLS.includes("decision_budget"), "tools/list stays 36");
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
  const gate = canaryGate(clean, "agent-1.2.0");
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
  const gate = canaryGate(hot, "agent-9.0.0-rc1");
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
  const held = canaryGate(mixed, "agent-miss");
  const open = canaryGate(mixed, "agent-clean");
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
  ok(ignored.ok === true && ignored.rows.length === 0 && ignored.written === false && ledger.receipts.length === before, "readBudget writes nothing");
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
  ok(secondSeal.ok === true && secondSeal.receipt.decision_count === 2 && secondSeal.receipt.seq === sealed.receipt.seq + 1, "a later report does not count the earlier report");
  ok(canonicalize(secondSeal.rows) === canonicalize(sealed.rows), "the same decisions produce the same rows");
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
  const gate = canaryGate(broken, "agent-tamper");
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
  const noCap = await syntheticRun({
    decisions: many("agent-open", "refusal", 4, T0),
    window_ms: HOUR,
    budget: {},
  });
  ok(noCap.rows[0].refusals === 4 && noCap.rows[0].over_budget === false && noCap.rows[0].promote === true, "with no cap configured, refusals are counted and do not trip");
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
