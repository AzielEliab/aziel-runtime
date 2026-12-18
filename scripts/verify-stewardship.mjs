/**
 * STEWARDSHIP-1.0. Constitution check, local lattice receipts, interop refusal,
 * and stub ensemble compare. Real model adapters stay unwired.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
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
  scanIdentity,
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
  delete bad.nothing_live_without_code.status;
  bad.nothing_live_without_code.live = true;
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
  bad.guardian.code = "src/no-such-steward-file.js";
}, "STEWARD-LIVE-CODE-MISSING");
fails((bad) => {
  bad.guardian.test = "scripts/no-such-steward-test.mjs";
}, "STEWARD-LIVE-TEST-MISSING");
fails((bad) => {
  bad.guardian.code = "src/../src/operator-surfaces.js";
}, "STEWARD-PATH");
fails((bad) => {
  bad.fork.mirrors[0].public_append = true;
}, "STEWARD-PUBLIC-APPEND");
fails((bad) => {
  bad.lattice.corpus_append.public_append = true;
}, "STEWARD-PUBLIC-APPEND");
fails((bad) => {
  bad.threshold.slots[0].holds_all = true;
}, "STEWARD-THRESHOLD");
fails((bad) => {
  for (const slot of bad.threshold.slots) slot.kind = "human";
}, "STEWARD-THRESHOLD");
fails((bad) => {
  bad.ensemble.adapters[0].id = "gpt-renamed";
}, "STEWARD-ADAPTER-NOT-LIVE");
fails((bad) => {
  bad.guardian.off_switch = true;
}, "STEWARD-GUARDIAN");
fails((bad) => {
  bad.cap7.public_icann_registrar = true;
}, "STEWARD-CAP7");
fails((bad) => {
  bad.spend.owner_ok_path = true;
}, "STEWARD-SPEND");
fails((bad) => {
  bad.lamb_lens.order = ["Peace", "Clarity", "Service"];
}, "STEWARD-LAMB");
fails((bad) => {
  bad.succession.activation = "active";
}, "STEWARD-SHAPE");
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
fails((bad) => {
  bad.steward_may_disable = true;
}, "STEWARD-SCHEMA");
fails((bad) => {
  bad.legalName = "stored";
}, "STEWARD-NO-KEY-CUSTODY");
fails((bad) => {
  bad.heir = "creator";
}, "STEWARD-SCHEMA");
assert.throws(() => reviewConstitution(clone(doc), {
  root,
  readText: (_root, rel) => (rel === "src/steward-constitution.js"
    ? ["STEWARD-LIVE-WITHOUT-CODE", "authority_moved: false", "STEWARD-ACTION-1.0", "STEWARD-INTEROP-UNTRUSTED", "STEWARD-ENSEMBLE-OUTCOME-1.0", "STEWARD-ADAPTER-NOT-LIVE"].map((marker) => `// ${marker}`).join("\n") + "\nexport const kept = 1;\n"
    : read(rel)),
}), (err) => err instanceof StewardError && err.code === "STEWARD-LIVE-MARKER-MISSING");
fails((bad) => {
  bad.guardian.public_append = true;
}, "STEWARD-PUBLIC-APPEND");
fails((bad) => {
  bad.guardian.off_switch = true;
}, "STEWARD-GUARDIAN");
fails((bad) => {
  bad.guardian.audits_others = true;
}, "STEWARD-GUARDIAN");
fails((bad) => {
  bad.spend.paid_satellite = "OPEN";
}, "STEWARD-SPEND");
fails((bad) => {
  bad.interop.external_may_write_constitution = true;
}, "STEWARD-INTEROP-UNTRUSTED");
fails((bad) => {
  bad.ensemble.majority_vote = true;
}, "STEWARD-ADAPTER-NOT-LIVE");
fails((bad) => {
  bad.ensemble.real_adapters_live = true;
}, "STEWARD-ADAPTER-NOT-LIVE");
fails((bad) => {
  bad.fork.mirrors[1].listing = ["contact heir", "example.com"].join("@");
}, "STEWARD-IDENTITY");
fails((bad) => {
  bad.identity.public_identity = "not-aziel";
}, "STEWARD-IDENTITY");
fails((bad) => {
  bad.guardian.live = "true";
}, "STEWARD-LIVE-WITHOUT-CODE");
fails((bad) => {
  bad.lamb_lens.order = [["heir", "example.com"].join("@"), "Clarity", "Peace"];
}, "STEWARD-IDENTITY");
fails((bad) => {
  bad.ensemble.adapters[0].calls_network = "true";
}, "STEWARD-ADAPTER-NOT-LIVE");
fails((bad) => {
  bad.ensemble.adapters[2].calls_network = 1;
}, "STEWARD-ADAPTER-NOT-LIVE");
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
for (const badTime of ["Jan 1 2026", "2026", "12/04/2026"]) {
  assert.throws(() => evaluateLapse({ last_checkin: badTime, now: AT, lapse_days: 90 }), (err) => err.code === "STEWARD-LAPSE-TIME");
  assert.throws(() => evaluateLapse({ last_checkin: last, now: badTime, lapse_days: 90 }), (err) => err.code === "STEWARD-LAPSE-TIME");
  await assert.rejects(
    () => sealStewardAction({
      action: "rule_change",
      actor: { id: "creator", kind: "human" },
      detail: "Time probe.",
      at: badTime,
    }),
    (err) => err.code === "STEWARD-TIME",
  );
}
let deepBox = { ok: true };
for (let i = 0; i < 8; i += 1) deepBox = { nest: deepBox };
await assert.rejects(
  () => sealStewardAction({
    action: "rule_change",
    actor: { id: "creator", kind: "human" },
    detail: "Depth probe.",
    at: AT,
    box: deepBox,
  }),
  (err) => err.code === "STEWARD-NO-KEY-CUSTODY",
);
await assert.rejects(
  () => sealStewardAction({
    action: "rule_change",
    actor: { id: "creator" },
    detail: "Missing kind.",
    at: AT,
  }),
  (err) => err.code === "STEWARD-ACTOR",
);
await assert.rejects(
  () => sealStewardAction({
    action: "rule_change",
    actor: { id: "creator", kind: "human", extra: 1 },
    detail: "Extra actor key.",
    at: AT,
  }),
  (err) => err.code === "STEWARD-ACTOR",
);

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
assert.equal(inspectExternal({ live: true }).refused, true);
assert.equal(inspectExternal({ live: "true" }).code, "STEWARD-INTEROP-UNTRUSTED");
assert.equal(inspectExternal({ mark_live: "yes" }).applied, false);
assert.equal(inspectExternal({ status: "LIVE" }).refused, true);
assert.equal(inspectExternal({ Constitution: { note: 1 } }).refused, true);
assert.equal(inspectExternal({ constitution: { note: 1 } }).code, "STEWARD-INTEROP-UNTRUSTED");
let deepEnvelope = { task: "cite" };
for (let i = 0; i < 20000; i += 1) deepEnvelope = { nest: deepEnvelope };
const deepView = inspectExternal(deepEnvelope);
assert.equal(deepView.refused, true);
assert.equal(deepView.applied, false);
assert.equal(deepView.constitution_write, false);
assert.equal(deepView.code, "STEWARD-INTEROP-DEPTH");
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
await assert.rejects(
  () => sealInteropExchange({
    peer: "other-runtime",
    direction: "sideways",
    envelope: { task: "cite" },
    at: AT,
  }),
  (err) => err.code === "STEWARD-INTEROP-DIRECTION",
);
await assert.rejects(
  () => sealInteropExchange({
    peer: "other-runtime",
    direction: "in",
    envelope: deepEnvelope,
    at: AT,
  }),
  (err) => err instanceof StewardError && err.code === "STEWARD-INTEROP-DEPTH",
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
const tooMany = [];
for (let i = 0; i < 9; i += 1) tooMany.push({ local: i === 0, maker: `maker-${i}` });
assert.throws(() => assertDiversity(tooMany), (err) => err.code === "STEWARD-ENSEMBLE-CORRELATED");
await assert.rejects(
  () => runEnsemble({
    task: "same task",
    at: AT,
    models: [
      stubAdapter({ id: "local-a", maker: "maker-local", local: true, output: "yes" }),
      { id: "remote-b", maker: "maker-other", local: false, kind: "bridge", live: false, wired: false, version: "stub-0", calls_network: false, run() { return "yes"; } },
    ],
  }),
  (err) => err.code === "STEWARD-ADAPTER-NOT-LIVE",
);
await assert.rejects(
  () => runEnsemble({
    task: "same task",
    at: AT,
    models: [
      stubAdapter({ id: "local-a", maker: "maker-local", local: true, output: "yes" }),
      { id: "remote-b", maker: "maker-other", local: false, kind: "stub", live: false, wired: false, version: "stub-0", calls_network: true, run() { return "yes"; } },
    ],
  }),
  (err) => err.code === "STEWARD-ADAPTER-NOT-LIVE",
);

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
  (err) => err instanceof StewardError && err.code === "STEWARD-HEURISTIC",
);
await assert.rejects(
  () => sealStewardAction({
    action: "rule_change",
    actor: { id: "creator", kind: "human" },
    detail: "legal name: " + "Jane Doe",
    at: AT,
  }),
  (err) => err instanceof StewardError && err.code === "STEWARD-IDENTITY",
);

async function reseal(rowOrSpec, bodyOrTips, maybeTips) {
  if (rowOrSpec && typeof rowOrSpec === "object") {
    const row = rowOrSpec;
    const tips = bodyOrTips;
    const hash = await latticeDocumentHash(row.body);
    const lattice = await planLattice({
      document_hash: hash,
      tips: tips || undefined,
      rows: tips ? null : [],
    });
    return { ...row, hash, lattice };
  }
  const body = bodyOrTips;
  const tips = maybeTips;
  const hash = await latticeDocumentHash(body);
  const lattice = await planLattice({ document_hash: hash, tips: tips || undefined, rows: tips ? null : [] });
  return { spec: rowOrSpec, live: false, public_append: false, hash, body, lattice };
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

const succession = await sealStewardAction({
  action: "succession_witness",
  actor: { id: "creator", kind: "human" },
  detail: "Witness only. Authority stays.",
  at: AT,
});
const activeSuccession = await reseal({ ...succession, body: { ...succession.body, activation: "active" } });
const activeCheck = await verifyStewardReceipt(activeSuccession);
assert.equal(activeCheck.reason, "validation");
assert.equal(activeCheck.code, "STEWARD-SHAPE");
const moved = await reseal({ ...first, body: { ...first.body, authority_moved: true } });
assert.equal((await verifyStewardReceipt(moved)).reason, "authority");
const otherId = await reseal({ ...first, body: { ...first.body, identity: "Other" } });
assert.equal((await verifyStewardReceipt(otherId)).reason, "identity");
const extraActor = await reseal({
  ...first,
  body: { ...first.body, actor: { id: "creator", kind: "human", extra: 1 } },
});
const extraCheck = await verifyStewardReceipt(extraActor);
assert.equal(extraCheck.reason, "validation");
assert.equal(extraCheck.code, "STEWARD-ACTOR");
const trusted = await reseal({ ...data, body: { ...data.body, trust: "trusted" } });
assert.equal((await verifyStewardReceipt(trusted)).reason, "interop");
const brokenPrev = await reseal({
  ...second,
  body: { ...second.body, prev_hash: LATTICE_GENESIS },
}, { primary: first.lattice.primary, secondary: first.lattice.secondary });
assert.equal((await verifyStewardChain([first, brokenPrev])).reason, "prev");
const weakReview = clone(split.outcome);
weakReview.body = { ...weakReview.body, human_review: false };
const weakLast = split.runs[split.runs.length - 1];
const weakSealed = await reseal(weakReview, { primary: weakLast.lattice.primary, secondary: weakLast.lattice.secondary });
assert.equal((await verifyStewardReceipt(weakSealed)).reason, "review");
const badRef = clone(agreed.outcome);
badRef.body = { ...badRef.body, run_hashes: [agreed.runs[1].hash, agreed.runs[0].hash] };
const badRefLast = agreed.runs[agreed.runs.length - 1];
const badRefSealed = await reseal(badRef, { primary: badRefLast.lattice.primary, secondary: badRefLast.lattice.secondary });
assert.equal((await verifyEnsembleBundle([...agreed.runs, badRefSealed])).reason, "run-ref");
assert.equal((await verifyEnsembleBundle([agreed.outcome, ...agreed.runs])).reason, "outcome-order");
const badLattice = clone(second);
badLattice.lattice = { ...badLattice.lattice, primary: "ab".repeat(32) };
assert.equal((await verifyStewardChain([first, badLattice])).reason, "lattice");
assert.throws(() => scanProse("legal name: " + "Ada Lovelace", "note"), (err) => err.code === "STEWARD-IDENTITY");
const legalKey = ["legal", "name"].join("_");
assert.throws(() => scanProse(`{"${legalKey}":"Ada"}`, "note"), (err) => err.code === "STEWARD-IDENTITY");
const outside = mkdtempSync(join(tmpdir(), "steward-out-"));
const linkRel = "steward-symlink-probe";
const linkAbs = join(root, linkRel);
writeFileSync(join(outside, "secret"), "GUARDIAN-ALWAYS-ON\n");
symlinkSync(join(outside, "secret"), linkAbs);
try {
  const linked = clone(doc);
  linked.guardian.code = linkRel;
  assert.throws(() => reviewConstitution(linked, { root }), (err) => err instanceof StewardError && err.code === "STEWARD-PATH");
} finally {
  rmSync(linkAbs, { force: true });
  rmSync(outside, { recursive: true, force: true });
}

const source = read("src/steward-constitution.js");
assert.equal(source.includes("fetch("), false);
assert.equal(source.includes("generateKey"), false);
assert.equal(source.includes("api.openai"), false);
assert.equal(read("src/index.js").includes("steward-constitution"), false);
assert.equal(read("src/mcp-surface.js").includes("steward-constitution"), false);
for (const rel of ["docs/STEWARDSHIP.md", "docs/steward-constitution.json"]) {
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

const forgedHandle = await reseal(first.spec, { ...first.body, actor: { id: "bad id", kind: "human" } });
const actorCheck = await verifyStewardReceipt(forgedHandle);
assert.equal(actorCheck.ok, false);
assert.equal(actorCheck.reason, "validation");
assert.equal(actorCheck.code, "STEWARD-ACTOR");
const forgedTime = await reseal(first.spec, { ...first.body, at: "not-a-time" });
assert.equal((await verifyStewardReceipt(forgedTime)).code, "STEWARD-TIME");
const forgedActivation = await reseal(first.spec, { ...first.body, activation: "live" });
assert.equal((await verifyStewardReceipt(forgedActivation)).code, "STEWARD-SHAPE");

const mail = ["person", "example.com"].join("@");
const given = ["Given", "Family"].join(" ");
const phone = ["555", "123", "4567"].join("-");
const poBox = ["PO", "Box", "12"].join(" ");
const boulevard = ["12 baker", "boulevard"].join(" ");
const dotted = ["jane", "doe"].join(".");
async function sealDetail(detail) {
  return sealStewardAction({
    action: "rule_change",
    actor: { id: "creator", kind: "human" },
    detail,
    at: AT,
  });
}
await assert.rejects(() => sealDetail(`Write ${mail} today`), (err) => err.code === "STEWARD-IDENTITY");
await assert.rejects(() => sealDetail("Meet at 12 high street"), (err) => err.code === "STEWARD-HEURISTIC");
await assert.rejects(() => sealDetail(`The note names ${given}`), (err) => err.code === "STEWARD-HEURISTIC");
await assert.rejects(() => sealDetail(`Rotate at ${phone} then confirm.`), (err) => err.code === "STEWARD-IDENTITY");
await assert.rejects(() => sealDetail(`Send it to ${poBox} today`), (err) => err.code === "STEWARD-HEURISTIC");
await assert.rejects(() => sealDetail(`Leave it on ${boulevard}`), (err) => err.code === "STEWARD-HEURISTIC");
await assert.rejects(() => sealDetail(`Reach ${dotted} later`), (err) => err.code === "STEWARD-HEURISTIC");
await assert.throws(() => scanProse(mail), (err) => err.code === "STEWARD-IDENTITY");
await assert.throws(() => scanProse(boulevard), (err) => err.code === "STEWARD-HEURISTIC");
await assert.throws(() => scanProse(given), (err) => err.code === "STEWARD-HEURISTIC");
await assert.throws(() => scanProse(phone), (err) => err.code === "STEWARD-IDENTITY");
for (const detail of [
  "Digital Guardian stays on.",
  "Deposit at Software Heritage later.",
  "Lamb Lens order is unchanged.",
  "Primary Secondary lattice tips advance.",
  "Deploy after Dual Lock.",
  "Rotate the Domain Key.",
  "Write the 90 day road map.",
  "Lamb Lens order checked",
  "Paid Satellite stays HELD",
  "Reviewed Pull Request 403",
  "Deploy Worker to Cloudflare",
  "10 Dr checks",
  "Step 5 Way forward",
  "Service Clarity Peace stays the order.",
]) {
  const sealed = await sealDetail(detail);
  assert.equal((await verifyStewardReceipt(sealed)).ok, true, detail);
}
await assert.rejects(() => sealDetail("Meet at 12 high street today"), (err) => err.code === "STEWARD-HEURISTIC");
for (const abbr of ["st", "rd", "ave", "dr", "ln", "way", "blvd"]) {
  await assert.rejects(() => sealDetail(`Meet at 12 high ${abbr} today`), (err) => err.code === "STEWARD-HEURISTIC");
}
await assert.rejects(() => sealDetail("Meet at 12 high-street today"), (err) => err.code === "STEWARD-HEURISTIC");
for (const detail of ["350 5th Avenue", "123 42nd street", "2 way street", "Meet at 12 high-st today"]) {
  await assert.rejects(() => sealDetail(detail), (err) => err.code === "STEWARD-HEURISTIC");
}
for (const detail of [
  "Meet at 44 abbey road",
  "Meet at 44 maple street",
  "Meet at 44 newton street",
  "Meet at 12 oak-hill road",
  "12 route 66 road",
  "44 anderson street",
  "44 adams street",
  "44 orange rd",
  "44 tower ave",
]) {
  await assert.rejects(() => sealDetail(detail), (err) => err.code === "STEWARD-HEURISTIC", detail);
}
for (const phoneForm of ["(555)123-4567", "+44 20 7946 0958", "5551234567"]) {
  await assert.rejects(() => sealDetail(`Call ${phoneForm} now`), (err) => err.code === "STEWARD-IDENTITY");
}
const longEmail = `${"x ".repeat(995)}heir@example.com`;
assert.ok(longEmail.length > 2000);
assert.equal(scanIdentity(longEmail), "STEWARD-IDENTITY");
assert.throws(() => scanProse(`${read("docs/STEWARDSHIP.md")}\nheir@example.com\n`), (err) => err.code === "STEWARD-IDENTITY");
const million = `${"x".repeat(1_000_000)}heir@example.com`;
const started = performance.now();
assert.equal(scanIdentity(million), "STEWARD-IDENTITY");
assert.ok(performance.now() - started < 1000, "email scan of 1M chars stays under a second");
await assert.rejects(() => sealDetail(`Call ${["(555)", "123-4567"].join(" ")} now`), (err) => err.code === "STEWARD-IDENTITY");
await assert.rejects(() => sealDetail("Report GIVEN FAMILY today"), (err) => err.code === "STEWARD-HEURISTIC");
await assert.rejects(() => sealDetail("my name is given family"), (err) => err.code === "STEWARD-HEURISTIC");
await assert.rejects(() => sealStewardAction({
  action: "rule_change",
  actor: { id: "creator", kind: "human" },
  detail: "Record a constitution check in the local lattice.",
  at: AT,
  notes: [[ "heir", "example.com" ].join("@")],
}), (err) => err.code === "STEWARD-IDENTITY");
const named = await sealStewardAction({
  action: "rule_change",
  actor: { id: "creator", kind: "human" },
  detail: "Public identity Aziel Eliab stays on the receipt.",
  at: AT,
});
assert.equal((await verifyStewardReceipt(named)).ok, true);

const splitTips = { primary: split.runs[2].lattice.primary, secondary: split.runs[2].lattice.secondary };
const unanimousLie = await reseal(ENSEMBLE_OUTCOME_SPEC, {
  ...split.outcome.body,
  agreement: "agree",
  disagreement: false,
  human_review: false,
  decision: "unanimous",
  outcome_hash: await sha256Hex("yes"),
}, splitTips);
const unanimousCheck = await verifyEnsembleBundle([...split.runs, unanimousLie]);
assert.equal(unanimousCheck.ok, false);
assert.equal(unanimousCheck.reason, "agreement");
const inputLie = await reseal(ENSEMBLE_OUTCOME_SPEC, {
  ...split.outcome.body,
  input_hash: "ab".repeat(32),
}, splitTips);
const inputCheck = await verifyEnsembleBundle([...split.runs, inputLie]);
assert.equal(inputCheck.ok, false);
assert.equal(inputCheck.reason, "input");

let tips = null;
const relinked = [];
for (const row of agreed.runs) {
  const body = {
    ...row.body,
    model: { ...row.body.model, maker: "maker-local", local: true },
    prev_hash: relinked.length ? relinked[relinked.length - 1].hash : row.body.prev_hash,
  };
  const next = await reseal(row.spec, body, tips);
  relinked.push(next);
  tips = { primary: next.lattice.primary, secondary: next.lattice.secondary };
}
const sameMakerOutcome = await reseal(ENSEMBLE_OUTCOME_SPEC, {
  ...agreed.outcome.body,
  prev_hash: relinked[relinked.length - 1].hash,
  run_hashes: relinked.map((row) => row.hash),
}, tips);
const diversityCheck = await verifyEnsembleBundle([...relinked, sameMakerOutcome]);
assert.equal(diversityCheck.ok, false);
assert.equal(diversityCheck.reason, "diversity");

async function rehashed(patch) {
  return reseal(first.spec, { ...first.body, ...patch });
}
async function expectValidation(patch, code) {
  const got = await verifyStewardReceipt(await rehashed(patch));
  assert.equal(got.ok, false);
  assert.equal(got.reason, "validation");
  assert.equal(got.code, code);
}
await expectValidation({ detail: "Meet at 12 high street" }, "STEWARD-HEURISTIC");
await expectValidation({ detail: `Write ${mail} today` }, "STEWARD-IDENTITY");
await expectValidation({ detail: `The note names ${given}` }, "STEWARD-HEURISTIC");
await expectValidation({ actor: { id: "creator", kind: "admin" } }, "STEWARD-ACTOR");
await expectValidation({ at: "" }, "STEWARD-TIME");
await expectValidation({ at: "2026-13-40" }, "STEWARD-TIME");
await expectValidation({ witnesses: ["not a handle"] }, "STEWARD-ACTOR");
await expectValidation({ action: "mint" }, "STEWARD-ACTION");
await expectValidation({ legalName: "stored" }, "STEWARD-NO-KEY-CUSTODY");
await expectValidation({ heir: "creator" }, "STEWARD-SHAPE");

async function expectAuthority(patch) {
  const got = await verifyStewardReceipt(await rehashed(patch));
  assert.equal(got.ok, false);
  assert.equal(got.reason, "authority");
}
async function expectReason(patch, reason) {
  const got = await verifyStewardReceipt(await rehashed(patch));
  assert.equal(got.ok, false);
  assert.equal(got.reason, reason);
}
await expectReason({ identity: "Other Name" }, "identity");
await expectReason({ author: "Other Name" }, "identity");
await expectReason({ live: true }, "identity");
await expectReason({ public_append: true }, "identity");
await expectAuthority({ authority_moved: true });
await expectAuthority({ quorum: "met" });
await expectAuthority({ signatures_checked: true });

const voteLie = await reseal(ENSEMBLE_OUTCOME_SPEC, { ...split.outcome.body, majority_vote: true }, splitTips);
assert.equal((await verifyEnsembleBundle([...split.runs, voteLie])).reason, "vote");
const winnerLie = await reseal(ENSEMBLE_OUTCOME_SPEC, {
  ...split.outcome.body,
  outcome_hash: await sha256Hex("yes"),
}, splitTips);
const winnerReceipt = await verifyStewardReceipt(winnerLie);
assert.equal(winnerReceipt.ok, false);
assert.equal(winnerReceipt.reason, "review");
const winnerChain = await verifyStewardChain([...split.runs, winnerLie]);
assert.equal(winnerChain.ok, false);
assert.equal(winnerChain.reason, "review");
assert.equal((await verifyEnsembleBundle([...split.runs, winnerLie])).reason, "agreement");
const reviewLie = await reseal(ENSEMBLE_OUTCOME_SPEC, { ...split.outcome.body, human_review: false }, splitTips);
assert.equal((await verifyEnsembleBundle([...split.runs, reviewLie])).ok, false);

let inputTips = null;
const mixedInputs = [];
for (let i = 0; i < split.runs.length; i += 1) {
  const body = {
    ...split.runs[i].body,
    prev_hash: mixedInputs.length ? mixedInputs[mixedInputs.length - 1].hash : split.runs[i].body.prev_hash,
  };
  if (i === 1) body.input_hash = "cd".repeat(32);
  const next = await reseal(split.runs[i].spec, body, inputTips);
  mixedInputs.push(next);
  inputTips = { primary: next.lattice.primary, secondary: next.lattice.secondary };
}
const mixedOutcome = await reseal(ENSEMBLE_OUTCOME_SPEC, {
  ...split.outcome.body,
  input_hash: mixedInputs[0].body.input_hash,
  prev_hash: mixedInputs[mixedInputs.length - 1].hash,
  run_hashes: mixedInputs.map((row) => row.hash),
}, inputTips);
assert.equal((await verifyEnsembleBundle([...mixedInputs, mixedOutcome])).reason, "input");

const badPeer = await reseal(data.spec, { ...data.body, peer: "bad peer" });
assert.equal((await verifyStewardReceipt(badPeer)).code, "STEWARD-ACTOR");
const trustRow = await reseal(data.spec, { ...data.body, trust: "trusted" });
assert.equal((await verifyStewardReceipt(trustRow)).reason, "interop");
const gptRow = await reseal(split.runs[0].spec, {
  ...split.runs[0].body,
  model: { ...split.runs[0].body.model, id: "gpt" },
});
assert.equal((await verifyStewardReceipt(gptRow)).code, "STEWARD-ADAPTER-NOT-LIVE");
const netRow = await reseal(split.runs[0].spec, { ...split.runs[0].body, calls_network: true });
assert.equal((await verifyStewardReceipt(netRow)).reason, "model");
const netString = await reseal(split.runs[0].spec, { ...split.runs[0].body, calls_network: "true" });
assert.equal((await verifyStewardReceipt(netString)).reason, "model");
const netNumber = await reseal(split.runs[0].spec, { ...split.runs[0].body, calls_network: 1 });
assert.equal((await verifyStewardReceipt(netNumber)).reason, "model");
const agreeBase = { ...agreed.outcome.body };
for (const [label, patch] of [
  ["agree disagreement", { ...agreeBase, disagreement: true }],
  ["agree human_review", { ...agreeBase, human_review: true }],
  ["agree outcome_hash", { ...agreeBase, outcome_hash: null }],
  ["disagree human_review", { ...split.outcome.body, human_review: false }],
  ["disagree decision", { ...split.outcome.body, decision: "unanimous" }],
]) {
  const row = await reseal(ENSEMBLE_OUTCOME_SPEC, patch, splitTips);
  const one = await verifyStewardReceipt(row);
  assert.equal(one.ok, false, label);
}
const looseDisagree = await reseal(ENSEMBLE_OUTCOME_SPEC, { ...split.outcome.body, disagreement: 1 }, splitTips);
assert.equal((await verifyStewardReceipt(looseDisagree)).ok, false);
assert.equal((await verifyStewardChain([...split.runs, looseDisagree])).ok, false);
for (const disagreement of [false, undefined, "true", 1]) {
  const body = { ...split.outcome.body, agreement: "disagree", human_review: false, decision: "unanimous", outcome_hash: "ab".repeat(32) };
  if (disagreement === undefined) delete body.disagreement;
  else body.disagreement = disagreement;
  const row = await reseal(ENSEMBLE_OUTCOME_SPEC, body, splitTips);
  const one = await verifyStewardReceipt(row);
  assert.equal(one.ok, false, `disagreement ${disagreement}`);
  const chain = await verifyStewardChain([...split.runs, row]);
  assert.equal(chain.ok, false);
}
const agreeLie = await reseal(ENSEMBLE_OUTCOME_SPEC, { ...agreed.outcome.body, decision: "human-review" }, {
  primary: agreed.runs[1].lattice.primary,
  secondary: agreed.runs[1].lattice.secondary,
});
assert.equal((await verifyStewardReceipt(agreeLie)).reason, "agreement");
const hashLie = await reseal(ENSEMBLE_OUTCOME_SPEC, { ...agreed.outcome.body, outcome_hash: "cd".repeat(32) }, {
  primary: agreed.runs[1].lattice.primary,
  secondary: agreed.runs[1].lattice.secondary,
});
assert.equal((await verifyStewardReceipt(hashLie)).ok, true);
assert.equal((await verifyEnsembleBundle([...agreed.runs, hashLie])).reason, "agreement");
await assert.rejects(() => sealStewardAction({
  action: "liveness_checkin",
  actor: { id: "creator", kind: "human" },
  witnesses: ["jane.doe"],
  detail: "Creator check-in. Authority stays where it was.",
  at: AT,
}), (err) => err.code === "STEWARD-HEURISTIC");
const dottedWitness = await reseal(first.spec, { ...first.body, witnesses: ["jane.doe"] });
assert.equal((await verifyStewardReceipt(dottedWitness)).code, "STEWARD-ACTOR");
for (const flag of ["true", 1]) {
  await assert.rejects(() => runEnsemble({
    task: "same task",
    at: AT,
    models: [
      stubAdapter({ id: "local-a", maker: "maker-local", local: true, output: "yes" }),
      { id: "remote-z", maker: "maker-other", local: false, kind: "stub", live: flag, wired: false, version: "stub-0", calls_network: false, run() { return "yes"; } },
    ],
  }), (err) => err.code === "STEWARD-ADAPTER-NOT-LIVE");
  await assert.rejects(() => runEnsemble({
    task: "same task",
    at: AT,
    models: [
      stubAdapter({ id: "local-a", maker: "maker-local", local: true, output: "yes" }),
      { id: "remote-z", maker: "maker-other", local: false, kind: "stub", live: false, wired: flag, version: "stub-0", calls_network: false, run() { return "yes"; } },
    ],
  }), (err) => err.code === "STEWARD-ADAPTER-NOT-LIVE");
}
await assert.rejects(() => runEnsemble({
  task: "same task",
  at: AT,
  models: [
    stubAdapter({ id: "local-a", maker: "maker-local", local: true, output: "yes" }),
    { id: "remote-z", maker: "maker-other", local: false, kind: "stub", live: false, wired: false, version: "stub-0", calls_network: "true", run() { return "yes"; } },
  ],
}), (err) => err.code === "STEWARD-ADAPTER-NOT-LIVE");
assert.equal(inspectExternal({ LIVE: true }).refused, true);
assert.equal(inspectExternal({ Constitution: { a: 1 } }).code, "STEWARD-INTEROP-UNTRUSTED");
assert.equal(inspectExternal({ Mark_Live: true }).refused, true);
assert.equal(inspectExternal({ status: "LIVE" }).refused, true);
assert.equal(inspectExternal({ live: "true" }).refused, true);
assert.equal(inspectExternal({ live: 1 }).refused, true);
assert.equal(inspectExternal({ live: "1" }).refused, true);
assert.equal(inspectExternal({ task: "cite" }).refused, false);
assert.throws(() => evaluateLapse(), (err) => err instanceof StewardError && err.code === "STEWARD-LAPSE-TIME");
assert.throws(() => evaluateLapse({ lapse_days: 99999, last_checkin: AT, now: AT }), (err) => err.code === "STEWARD-LAPSE-RANGE");
const throwing = {};
Object.defineProperty(throwing, "detail", { enumerable: true, get() { throw new Error("boom"); } });
await assert.rejects(() => sealStewardAction(throwing), (err) => err instanceof StewardError && err.code === "STEWARD-SHAPE");

function without(body, key) {
  const next = { ...body };
  delete next[key];
  return next;
}
const hex = "ab".repeat(32);
async function expectOutcome(patch, reason, code) {
  const got = await verifyStewardReceipt(await reseal(ENSEMBLE_OUTCOME_SPEC, { ...split.outcome.body, ...patch }, splitTips));
  assert.equal(got.ok, false);
  assert.equal(got.reason, reason);
  if (code) assert.equal(got.code, code);
}
await expectOutcome({ agreement: "maybe" }, "validation", "STEWARD-ENSEMBLE-AGREEMENT");
await expectOutcome({ agreement: "majority" }, "validation", "STEWARD-ENSEMBLE-AGREEMENT");
const missingAgreement = await verifyStewardReceipt(await reseal(ENSEMBLE_OUTCOME_SPEC, without(split.outcome.body, "agreement"), splitTips));
assert.equal(missingAgreement.ok, false);
assert.equal(missingAgreement.reason, "validation");
assert.equal(missingAgreement.code, "STEWARD-SHAPE");
await expectOutcome({ agreement: "disagree", disagreement: false, outcome_hash: hex }, "validation", "STEWARD-ENSEMBLE-AGREEMENT");
await expectOutcome({ agreement: "agree", disagreement: false, human_review: false, decision: "human-review", outcome_hash: hex }, "agreement");
const chainMaybe = await verifyStewardChain([await reseal(ENSEMBLE_OUTCOME_SPEC, { ...split.outcome.body, agreement: "maybe" })]);
assert.equal(chainMaybe.ok, false);
assert.equal(chainMaybe.code, "STEWARD-ENSEMBLE-AGREEMENT");
for (const runHashes of [[], [hex], Array.from({ length: 20 }, () => hex), [hex, 1]]) {
  const badRuns = await verifyStewardReceipt(await reseal(ENSEMBLE_OUTCOME_SPEC, { ...split.outcome.body, run_hashes: runHashes }, splitTips));
  assert.equal(badRuns.ok, false);
  assert.equal(badRuns.reason, "validation");
  assert.equal(badRuns.code, "STEWARD-SHAPE");
}
for (const [spec, body, key] of [
  [first.spec, first.body, "witnesses"],
  [data.spec, data.body, "refused"],
  [data.spec, data.body, "code"],
  [split.outcome.spec, split.outcome.body, "outcome_hash"],
]) {
  const tips = spec === split.outcome.spec ? splitTips : undefined;
  const row = await reseal(spec, without(body, key), tips);
  const missing = await verifyStewardReceipt(row);
  assert.equal(missing.ok, false, key);
  assert.equal(missing.reason, "validation");
  assert.equal(missing.code, "STEWARD-SHAPE");
  const prior = spec === split.outcome.spec ? split.runs : [];
  const chain = await verifyStewardChain([...prior, row]);
  assert.equal(chain.ok, false, `${key} chain`);
  assert.equal(chain.reason, "validation", `${key} chain`);
  assert.equal(chain.code, "STEWARD-SHAPE", `${key} chain`);
}
const nullWitnesses = await reseal(first.spec, { ...first.body, witnesses: null });
const nullWitnessReceipt = await verifyStewardReceipt(nullWitnesses);
assert.equal(nullWitnessReceipt.ok, false);
assert.equal(nullWitnessReceipt.reason, "validation");
assert.equal(nullWitnessReceipt.code, "STEWARD-SHAPE");
const nullWitnessChain = await verifyStewardChain([nullWitnesses]);
assert.equal(nullWitnessChain.ok, false);
assert.equal(nullWitnessChain.reason, "validation");
assert.equal(nullWitnessChain.code, "STEWARD-SHAPE");
for (const refused of ["yes", 1]) {
  const row = await verifyStewardReceipt(await reseal(data.spec, { ...data.body, refused }));
  assert.equal(row.ok, false);
  assert.equal(row.reason, "validation");
  assert.equal(row.code, "STEWARD-INTEROP-UNTRUSTED");
}
for (const code of [12345, "", "   "]) {
  const row = await verifyStewardReceipt(await reseal(data.spec, { ...data.body, code }));
  assert.equal(row.ok, false);
  assert.equal(row.reason, "validation");
  assert.equal(row.code, "STEWARD-INTEROP-UNTRUSTED");
}

console.log("ok stewardship: constitution, local receipts, interop refusal, stub ensemble");
