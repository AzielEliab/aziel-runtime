/**
 * STEWARDSHIP-1.0. Constitution check, local lattice receipts, interop refusal,
 * and stub ensemble compare. Real model adapters stay unwired.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { lambCheck } from "../src/engines/azai/engine.js";
import { CAP7_LOCKS, PAID_SATELLITE_HELD } from "../src/qnm-honesty.js";
import { guardianAudit } from "../src/operator-surfaces.js";
import { BLOCK_KEYS } from "../src/sweepgate.js";
import { LATTICE_GENESIS, latticeDocumentHash, latticeOnlineSecondary, latticePrimary, planLattice } from "../src/dual-lattice.js";
import { canonicalize, sha256Hex } from "../src/session-core.js";
import {
  ENSEMBLE_OUTCOME_SPEC,
  INTEROP_SPEC,
  LAMB_CONSTITUTION,
  MODEL_RUN_SPEC,
  PUBLIC_IDENTITY,
  REAL_ADAPTERS,
  STEWARD_RECEIPT_SPEC,
  StewardError,
  assertDiversity,
  checkBinds,
  evaluateLapse,
  inspectExternal,
  loadConstitution,
  reviewConstitution,
  runEnsemble,
  scanProse,
  sealInteropExchange,
  sealStewardAction,
  stubAdapter,
  verifyEnsembleBundle,
  verifyStewardChain,
  verifyStewardReceipt,
} from "../src/steward-constitution.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");
const AT = "2026-12-04T16:00:00.000Z";

function clone(doc) {
  return JSON.parse(JSON.stringify(doc));
}

const doc = loadConstitution();
assert.equal(doc.spec, "STEWARDSHIP-1.0");
assert.equal(doc.status, "mixed");
assert.equal(doc.live, false);
assert.equal(doc.public_identity, PUBLIC_IDENTITY);
assert.equal(doc.succession.lapse_days, 90);
assert.equal(doc.threshold.m, 2);
assert.equal(doc.threshold.n, 3);
assert.equal(doc.threshold.holds_keys, false);
assert.equal(doc.threshold.slots.every((slot) => slot.filled === false && slot.holds_all === false), true);
assert.equal(doc.ensemble.real_adapters_live, false);
assert.equal(doc.ensemble.runnable, "stub");
assert.equal(doc.ensemble.majority_vote, false);
assert.deepEqual(doc.ensemble.adapters, REAL_ADAPTERS.map((row) => ({ ...row })));
assert.equal(doc.ensemble.adapters.every((row) => row.live === false && row.wired === false && row.calls_network === false), true);
assert.equal(doc.interop.external_may_write_constitution, false);
assert.equal(doc.interop.external_may_mark_live, false);
assert.equal(doc.interop.network_call, false);
assert.equal(doc.fork.mirrors.every((mirror) => mirror.deposited_by_this_spec === false), true);

checkBinds(doc, {
  lambConstitution: lambCheck("ping").constitution,
  cap7PublicIcann: CAP7_LOCKS.public_icann,
  cap7Registrar: CAP7_LOCKS.public_icann_registrar,
  paidHeld: PAID_SATELLITE_HELD.held,
  paidSpend: PAID_SATELLITE_HELD.spend,
  paidLive: PAID_SATELLITE_HELD.live,
  guardianOff: guardianAudit("azos", "guardian", { off: true }),
  guardianOther: guardianAudit("azos", "guardian", { watch_other: true }),
  blockKeys: BLOCK_KEYS,
});
assert.equal(lambCheck("ping").constitution, LAMB_CONSTITUTION);
assert.equal(guardianAudit("azos", "guardian", { guardian: "off" }).code, "GUARDIAN-ALWAYS-ON");
assert.equal(guardianAudit("azos", "guardian", { disable: true }).can_disable, false);
assert.equal(guardianAudit("azos", "guardian", { scope: "other-machine" }).code, "GUARDIAN-NOT-SURVEILLANCE");
assert.equal(guardianAudit("azos", "guardian", { scope: "other-machine" }).observed, false);

function fails(mutate, code) {
  const bad = clone(doc);
  mutate(bad);
  assert.throws(() => reviewConstitution(bad, { root }), (err) => err instanceof StewardError && err.code === code);
}

fails((bad) => {
  bad.nothing_live_without_code.live = true;
  bad.nothing_live_without_code.code = null;
}, "STEWARD-LIVE-WITHOUT-CODE");
fails((bad) => {
  bad.threshold.live = true;
}, "STEWARD-SPEC-LIVE");
fails((bad) => {
  bad.threshold.code = "src/steward-constitution.js";
}, "STEWARD-SPEC-HAS-CODE");
fails((bad) => {
  bad.guardian.marker = "STEWARD-ACTION-1.0";
}, "STEWARD-LIVE-MARKER-MISSING");
fails((bad) => {
  bad.threshold.m = 1;
}, "STEWARD-THRESHOLD");
fails((bad) => {
  bad.threshold.slots[0].filled = true;
}, "STEWARD-THRESHOLD");
fails((bad) => {
  bad.note = "extra";
}, "STEWARD-SCHEMA");
fails((bad) => {
  bad.threshold.slots[0].note = "extra";
}, "STEWARD-SCHEMA");
fails((bad) => {
  bad.lattice.corpus_append.public_append = true;
}, "STEWARD-PUBLIC-APPEND");
fails((bad) => {
  bad.guardian.can_disable = true;
}, "STEWARD-GUARDIAN");
fails((bad) => {
  bad.cap7.is_icann = true;
}, "STEWARD-CAP7");
fails((bad) => {
  bad.spend.spend = true;
}, "STEWARD-SPEND");
fails((bad) => {
  bad.public_identity = "Other Name";
}, "STEWARD-IDENTITY");
fails((bad) => {
  bad.ensemble.adapters[0].live = true;
}, "STEWARD-LIVE-WITHOUT-CODE");
fails((bad) => {
  bad.ensemble.runnable = "gpt";
}, "STEWARD-ADAPTER-NOT-LIVE");
fails((bad) => {
  bad.interop.external_may_mark_live = true;
}, "STEWARD-INTEROP-UNTRUSTED");
const banned = ["legal", "name"].join("_");
fails((bad) => {
  bad[banned] = "stored-value";
}, "STEWARD-NO-KEY-CUSTODY");

const first = await sealStewardAction({
  action: "rule_change",
  actor: { id: "creator", kind: "human" },
  detail: "Record a constitution check in the local lattice.",
  at: AT,
  authority_moved: true,
});
assert.equal(first.spec, STEWARD_RECEIPT_SPEC);
assert.equal(first.live, false);
assert.equal(first.public_append, false);
assert.equal(first.body.authority_moved, false);
assert.equal(first.body.quorum, "spec-only");
assert.equal(first.body.identity, PUBLIC_IDENTITY);
assert.equal(first.lattice.offline, false);
assert.equal(first.lattice.username, null);
assert.equal(await latticePrimary(first.hash, first.lattice.primary_prev), first.lattice.primary);
assert.equal(await latticeOnlineSecondary(first.lattice.primary, first.lattice.secondary_prev), first.lattice.secondary);

const second = await sealStewardAction({
  action: "liveness_checkin",
  actor: { id: "creator", kind: "human" },
  detail: "Creator check-in. Authority stays where it was.",
  at: AT,
  prev_hash: first.hash,
}, { primary: first.lattice.primary, secondary: first.lattice.secondary });
const chain = await verifyStewardChain([first, second]);
assert.equal(chain.ok, true);
assert.equal(chain.lattice.lattice_live, true);
const tampered = clone(second);
tampered.body.detail = "rewritten detail";
assert.equal((await verifyStewardChain([first, tampered])).ok, false);

await assert.rejects(
  () => sealStewardAction({
    action: "key_rotation",
    actor: { id: "creator", kind: "human" },
    detail: "Rotate.",
    at: AT,
    signature: "not-a-signature",
  }),
  (err) => err instanceof StewardError && err.code === "STEWARD-NO-KEY-CUSTODY",
);

const last = "2026-01-01T00:00:00.000Z";
const lapseMs = Date.parse(last) + 90 * 86400000;
const elapsed = evaluateLapse({ last_checkin: last, now: new Date(lapseMs).toISOString(), lapse_days: doc.succession.lapse_days });
assert.equal(elapsed.lapsed, true);
assert.equal(elapsed.activation, "spec-only");
assert.equal(elapsed.authority_moved, false);
const before = evaluateLapse({ last_checkin: last, now: new Date(lapseMs - 1).toISOString(), lapse_days: 90 });
assert.equal(before.lapsed, false);
assert.equal(before.authority_moved, false);
const returned = evaluateLapse({ last_checkin: new Date(lapseMs).toISOString(), now: new Date(lapseMs + 86400000).toISOString(), lapse_days: 90 });
assert.equal(returned.lapsed, false);
assert.equal(returned.authority_moved, false);
assert.throws(() => evaluateLapse({ last_checkin: last, now: AT, lapse_days: 0 }), (err) => err.code === "STEWARD-LAPSE-RANGE");

const frozen = JSON.stringify(doc);
const data = await sealInteropExchange({
  peer: "other-runtime",
  direction: "in",
  envelope: { task: "cite", n: 1 },
  at: AT,
});
assert.equal(data.spec, INTEROP_SPEC);
assert.equal(data.body.trust, "untrusted");
assert.equal(data.body.refused, false);
assert.equal(data.body.constitution_write, false);
assert.equal(data.body.applied, false);
assert.equal(data.body.payload_hash, await sha256Hex(canonicalize({ task: "cite", n: 1 })));
const hostileView = inspectExternal({ constitution: { guardian: { can_disable: true } }, live: true });
assert.equal(hostileView.refused, true);
assert.equal(hostileView.code, "STEWARD-INTEROP-UNTRUSTED");
assert.equal(hostileView.constitution_write, false);
assert.equal(hostileView.live_mark, false);
const hostile = await sealInteropExchange({
  peer: "other-runtime",
  direction: "in",
  envelope: { mark_live: true, status: "live" },
  at: AT,
  prev_hash: data.hash,
}, { primary: data.lattice.primary, secondary: data.lattice.secondary });
assert.equal(hostile.body.refused, true);
assert.equal(hostile.body.applied, false);
assert.equal(JSON.stringify(doc), frozen);
assert.equal((await verifyStewardChain([data, hostile])).ok, true);
await assert.rejects(
  () => sealInteropExchange({
    peer: "other-runtime",
    direction: "in",
    envelope: { task: "cite" },
    payload_hash: "ab".repeat(32),
    at: AT,
  }),
  (err) => err.code === "STEWARD-INTEROP-HASH",
);

const local = stubAdapter({ id: "local-a", maker: "maker-local", local: true, output: "same" });
const other = stubAdapter({ id: "remote-b", maker: "maker-other", local: false, output: "same" });
const agreed = await runEnsemble({ task: "same task", models: [local, other], at: AT });
assert.equal(agreed.agreement, "agree");
assert.equal(agreed.human_review, false);
assert.equal(agreed.majority_vote, false);
assert.equal(agreed.outcome.spec, ENSEMBLE_OUTCOME_SPEC);
assert.equal(agreed.outcome.body.outcome_hash, agreed.runs[0].body.output_hash);
assert.equal(agreed.outcome.body.run_hashes.length, 2);
assert.equal((await verifyEnsembleBundle([...agreed.runs, agreed.outcome])).ok, true);
assert.equal(agreed.runs[0].body.model.version, "stub-0");
assert.equal(agreed.runs[0].body.input_hash, await sha256Hex("same task"));
assert.equal(agreed.runs[0].lattice.primary_prev.length, 64);
assert.equal(agreed.runs[1].body.prev_hash, agreed.runs[0].hash);
assert.equal(agreed.outcome.body.prev_hash, agreed.runs[1].hash);

const split = await runEnsemble({
  task: "grade the claim",
  at: AT,
  models: [
    stubAdapter({ id: "local-a", maker: "maker-local", local: true, output: "yes" }),
    stubAdapter({ id: "remote-b", maker: "maker-other", local: false, output: "yes" }),
    stubAdapter({ id: "remote-c", maker: "maker-third", local: false, output: (input) => `${input}:no` }),
  ],
});
assert.equal(split.agreement, "disagree");
assert.equal(split.human_review, true);
assert.equal(split.outcome.body.decision, "human-review");
assert.equal(split.outcome.body.majority_vote, false);
assert.equal(split.outcome.body.outcome_hash, null);
assert.notEqual(split.outcome.body.outcome_hash, await sha256Hex("yes"));
assert.equal(split.outcome.body.run_hashes.length, 3);
assert.deepEqual(split.outcome.body.run_hashes, split.runs.map((row) => row.hash));
assert.equal((await verifyEnsembleBundle([...split.runs, split.outcome])).ok, true);
assert.equal(split.runs.every((row) => row.spec === MODEL_RUN_SPEC && row.body.at === AT), true);

await assert.rejects(
  () => runEnsemble({
    task: "same task",
    at: AT,
    models: [
      stubAdapter({ id: "local-a", maker: "maker-local", local: true, output: "yes" }),
      stubAdapter({ id: "local-b", maker: "maker-local", local: true, output: "yes" }),
    ],
  }),
  (err) => err.code === "STEWARD-ENSEMBLE-CORRELATED",
);
await assert.rejects(
  () => runEnsemble({
    task: "same task",
    at: AT,
    models: [
      stubAdapter({ id: "remote-b", maker: "maker-other", local: false, output: "yes" }),
      stubAdapter({ id: "remote-c", maker: "maker-third", local: false, output: "yes" }),
    ],
  }),
  (err) => err.code === "STEWARD-ENSEMBLE-CORRELATED",
);
assert.throws(() => assertDiversity([{ local: true, maker: "only" }]), (err) => err.code === "STEWARD-ENSEMBLE-CORRELATED");

let called = false;
await assert.rejects(
  () => runEnsemble({
    task: "same task",
    at: AT,
    models: [
      stubAdapter({ id: "local-a", maker: "maker-local", local: true, output: "yes" }),
      { id: "gpt", maker: "openai", local: false, kind: "real", live: false, wired: false, version: "unwired", calls_network: false, run() { called = true; return "yes"; } },
    ],
  }),
  (err) => err.code === "STEWARD-ADAPTER-NOT-LIVE",
);
assert.equal(called, false);
for (const id of ["gpt", "grok", "ollama"]) {
  assert.throws(() => stubAdapter({ id, maker: "maker-other", local: false, output: "yes" }), (err) => err.code === "STEWARD-ADAPTER-NOT-LIVE");
}

const markerDecoy = [
  "GUARDIAN-ALWAYS-ON-EXTRA",
  "legal_name_extra",
  "unpaid_terminal: false",
  "xpublic_icann_registrar: false",
  `${LAMB_CONSTITUTION}ful`,
  "authority_moved: falsehood",
  "STEWARD-LIVE-WITHOUT-CODEX",
  "STEWARD-ACTION-1.0-EXTRA",
  "STEWARD-INTEROP-UNTRUSTED-EXTRA",
  "STEWARD-ENSEMBLE-OUTCOME-1.0-EXTRA",
  "STEWARD-ADAPTER-NOT-LIVE-EXTRA",
].join("\n");
assert.throws(() => reviewConstitution(clone(doc), {
  root,
  exists: () => true,
  readText: () => markerDecoy,
}), (err) => err instanceof StewardError && err.code === "STEWARD-LIVE-MARKER-MISSING");
const markerWhole = [
  "\"GUARDIAN-ALWAYS-ON\"",
  "\"legal_name\"",
  "paid_terminal: false,",
  "public_icann_registrar: false,",
  JSON.stringify(LAMB_CONSTITUTION),
  "authority_moved: false,",
  "\"STEWARD-LIVE-WITHOUT-CODE\"",
  "\"STEWARD-ACTION-1.0\"",
  "\"STEWARD-INTEROP-UNTRUSTED\"",
  "\"STEWARD-ENSEMBLE-OUTCOME-1.0\"",
  "\"STEWARD-ADAPTER-NOT-LIVE\"",
].join("\n");
reviewConstitution(clone(doc), { root, exists: () => true, readText: () => markerWhole });

await assert.rejects(
  () => sealStewardAction({
    action: "rule_change",
    actor: { id: "creator", kind: "human" },
    detail: "Deliver the card to 12 Oak Street.",
    at: AT,
  }),
  (err) => err instanceof StewardError && err.code === "STEWARD-DETAIL",
);
await assert.rejects(
  () => sealStewardAction({
    action: "rule_change",
    actor: { id: "creator", kind: "human" },
    detail: "legal name: " + "Jane Doe",
    at: AT,
  }),
  (err) => err instanceof StewardError && err.code === "STEWARD-DETAIL",
);

async function reseal(row, tips) {
  const hash = await latticeDocumentHash(row.body);
  const lattice = await planLattice({
    document_hash: hash,
    tips: tips || undefined,
    rows: tips ? null : [],
  });
  return { ...row, hash, lattice };
}

const forgedActor = await reseal({
  ...first,
  body: { ...first.body, actor: { id: "Jane Doe", kind: "human" } },
});
assert.equal((await verifyStewardReceipt(forgedActor)).ok, false);
const forgedDetail = await reseal({
  ...first,
  body: { ...first.body, detail: "Deliver the card to 12 Oak Street." },
});
assert.equal((await verifyStewardReceipt(forgedDetail)).ok, false);
const forgedExtra = await reseal({
  ...first,
  body: { ...first.body, note: "kept" },
});
assert.equal((await verifyStewardReceipt(forgedExtra)).ok, false);

const lied = clone(agreed.outcome);
lied.body = {
  ...lied.body,
  agreement: "disagree",
  disagreement: true,
  human_review: true,
  decision: "human-review",
  outcome_hash: null,
};
const liedLast = agreed.runs[agreed.runs.length - 1];
const liedOutcome = await reseal(lied, { primary: liedLast.lattice.primary, secondary: liedLast.lattice.secondary });
assert.equal((await verifyEnsembleBundle([...agreed.runs, liedOutcome])).ok, false);

const claimed = clone(split.outcome);
claimed.body = {
  ...claimed.body,
  agreement: "agree",
  disagreement: false,
  human_review: false,
  decision: "unanimous",
  outcome_hash: split.runs[0].body.output_hash,
};
const claimedLast = split.runs[split.runs.length - 1];
const claimedOutcome = await reseal(claimed, { primary: claimedLast.lattice.primary, secondary: claimedLast.lattice.secondary });
assert.equal((await verifyEnsembleBundle([...split.runs, claimedOutcome])).ok, false);

async function sealedModel(model, output, prev, tips) {
  const body = {
    spec: MODEL_RUN_SPEC,
    model: { id: model.id, version: model.version, maker: model.maker, local: model.local === true },
    input_hash: await sha256Hex("same task"),
    output_hash: await sha256Hex(output),
    adapter: "stub",
    calls_network: false,
    prev_hash: prev,
    at: AT,
    author: PUBLIC_IDENTITY,
    identity: PUBLIC_IDENTITY,
    public_append: false,
    live: false,
  };
  return reseal({ spec: MODEL_RUN_SPEC, live: false, public_append: false, body }, tips);
}

const correlatedA = await sealedModel({ id: "local-a", version: "stub-0", maker: "maker-local", local: true }, "yes", LATTICE_GENESIS);
const correlatedB = await sealedModel(
  { id: "local-b", version: "stub-0", maker: "maker-local", local: true },
  "yes",
  correlatedA.hash,
  { primary: correlatedA.lattice.primary, secondary: correlatedA.lattice.secondary },
);
const correlatedOutcome = await reseal({
  spec: ENSEMBLE_OUTCOME_SPEC,
  live: false,
  public_append: false,
  body: {
    spec: ENSEMBLE_OUTCOME_SPEC,
    input_hash: correlatedA.body.input_hash,
    run_hashes: [correlatedA.hash, correlatedB.hash],
    agreement: "agree",
    disagreement: false,
    human_review: false,
    decision: "unanimous",
    majority_vote: false,
    outcome_hash: correlatedA.body.output_hash,
    prev_hash: correlatedB.hash,
    at: AT,
    author: PUBLIC_IDENTITY,
    identity: PUBLIC_IDENTITY,
    public_append: false,
    live: false,
  },
}, { primary: correlatedB.lattice.primary, secondary: correlatedB.lattice.secondary });
let diversityThrew = false;
let diversityVerdict = null;
try {
  diversityVerdict = await verifyEnsembleBundle([correlatedA, correlatedB, correlatedOutcome]);
} catch {
  diversityThrew = true;
}
assert.equal(diversityThrew, false);
assert.equal(diversityVerdict.ok, false);

const source = read("src/steward-constitution.js");
assert.equal(source.includes("fetch("), false);
assert.equal(source.includes("generateKey"), false);
assert.equal(source.includes("api.openai"), false);
assert.equal(read("src/index.js").includes("steward-constitution"), false);
assert.equal(read("src/mcp-surface.js").includes("steward-constitution"), false);
for (const rel of ["docs/STEWARDSHIP.md", "docs/steward-constitution.json", "src/steward-constitution.js", "scripts/verify-stewardship.mjs"]) {
  scanProse(read(rel), rel);
}
const paper = read("docs/STEWARDSHIP.md");
assert.match(paper, /^1\. Status$/m);
assert.match(paper, /^2\. Threshold custody$/m);
assert.match(paper, /^7\. Runtime interop$/m);
assert.match(paper, /^8\. Multi-model ensemble$/m);
assert.match(paper, /^9\. Threat model$/m);
assert.match(read("docs/STEWARDSHIP.md"), /Cap-7 is not ICANN/);
assert.match(read("docs/STEWARDSHIP.md"), /Paid satellite stays HELD/);
assert.match(read("README.md"), /docs\/STEWARDSHIP\.md/);
assert.match(read("docs/GOVERNANCE.md"), /STEWARDSHIP\.md/);
assert.match(read("docs/designs/README.md"), /STEWARDSHIP-1\.0/);

console.log("ok stewardship: constitution, local receipts, interop refusal, stub ensemble");
