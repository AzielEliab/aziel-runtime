/**
 * RIB-070 / AZRT-INTENT-OUTCOME-1.0: side-effecting calls seal an intent receipt
 * before dispatch and a hash-linked outcome after. A timeout then a retry does
 * not dispatch twice. Tampering with either receipt breaks verify. Not LIVE.
 * Network stays stubbed.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { CAP7_LOCKS, PAID_SATELLITE_HELD } from "../src/qnm-honesty.js";
import { MUTATING_MCP_TOOLS } from "../src/mcp-safeguard.js";
import { buildMcpToolList, runtimeHelperTools } from "../src/mcp-surface.js";
import { sessionMcpTools } from "../src/session-http.js";
import { verifyChainStrict } from "../src/session-core.js";
import { verifyLedger } from "../src/fraggate/ledger.js";
import {
  DUPLICATE_INTENT,
  IDEMPOTENCY_KEY_REJECTED,
  INTENT_NO_OUTCOME,
  INTENT_OUTCOME_LIVE,
  INTENT_OUTCOME_SIGIL,
  INTENT_OUTCOME_TIMEOUT_MS,
  encloseSideEffect,
  hashReceiptBody,
  intentOutcomeReceipts,
  isSideEffectingCall,
  resetIntentOutcomes,
  runSideEffectingCall,
  sealIntentReceipt,
  verifyIntentOutcomes,
} from "../src/intent-outcome.js";

let n = 0;
const check = (cond, why) => {
  assert.equal(cond, true, why || "check");
  n += 1;
};

resetIntentOutcomes();
assert.equal(INTENT_OUTCOME_LIVE, false);
assert.equal(INTENT_OUTCOME_TIMEOUT_MS, 30_000);
assert.equal(INTENT_OUTCOME_SIGIL.mark, "Everblooming");
assert.equal(INTENT_OUTCOME_SIGIL.path, "public/sigil.png");
assert.equal(CAP7_LOCKS.cap7_public_icann, false);
assert.equal(CAP7_LOCKS.public_icann, false);
assert.equal(PAID_SATELLITE_HELD.held, true);
assert.equal(PAID_SATELLITE_HELD.spend, false);
n += 1;

const tools = buildMcpToolList({ sessionTools: sessionMcpTools() });
const byName = Object.fromEntries(tools.map((tool) => [tool.name, tool]));
for (const name of MUTATING_MCP_TOOLS) {
  assert.equal(byName[name].annotations.side_effecting, true, name);
  assert.equal(byName[name].annotations.requiresConfirmation, true, name);
  assert.ok(byName[name].inputSchema.properties.idempotency_key, name);
  assert.equal((byName[name].inputSchema.required || []).includes("idempotency_key"), false, name);
}
for (const tool of runtimeHelperTools()) {
  if (MUTATING_MCP_TOOLS.includes(tool.name)) continue;
  assert.notEqual(byName[tool.name].annotations.side_effecting, true, tool.name);
}
assert.equal(tools.length, 37);
n += 1;

check(isSideEffectingCall("fraggate_list", {}) === false);
check(isSideEffectingCall("library_lookup", { confirm: true }) === false);
check(isSideEffectingCall("fraggate_call", { slug: "foldlock", op: "health", confirm: true }) === false);
check(isSideEffectingCall("fraggate_call", { slug: "azmail", op: "send", dry_run: true, confirm: true }) === false);
check(isSideEffectingCall("fraggate_call", { slug: "azmail", op: "send" }) === false);
check(isSideEffectingCall("fraggate_call", { slug: "azmail", op: "send", confirm: true }) === true);
check(isSideEffectingCall("memory_observe", { confirm: true }) === true);

{
  resetIntentOutcomes();
  const produced = { status: 200, text: "{\"ok\":true}" };
  const quiet = await encloseSideEffect({
    tool: "fraggate_list",
    args: {},
    dispatch: async () => produced,
  });
  assert.equal(quiet.engaged, false);
  assert.equal(quiet.result, produced);
  assert.equal(intentOutcomeReceipts().length, 0);
  const health = await encloseSideEffect({
    tool: "fraggate_call",
    args: { slug: "foldlock", op: "health", confirm: true },
    dispatch: async () => produced,
  });
  assert.equal(health.engaged, false);
  assert.equal(health.result, produced);
  assert.equal(intentOutcomeReceipts().length, 0);
  n += 1;
}

{
  resetIntentOutcomes();
  let seen = null;
  const produced = { status: 200, ok: true };
  const ran = await runSideEffectingCall({
    tool: "memory_observe",
    args: { confirm: true },
    dispatch: async () => {
      const rows = intentOutcomeReceipts();
      seen = rows[rows.length - 1];
      assert.equal(seen.type, "intent");
      assert.equal(rows.length, 1);
      return produced;
    },
  });
  assert.equal(ran.dispatched, true);
  assert.equal(ran.result, produced);
  assert.match(ran.idempotency_key, /^idem_[a-f0-9]{32}$/);
  assert.equal(ran.intent.idempotency_key, ran.idempotency_key);
  assert.equal(ran.outcome.idempotency_key, ran.idempotency_key);
  assert.equal(ran.outcome.type, "outcome");
  assert.equal(ran.outcome.outcome, "ok");
  assert.equal(ran.outcome.intent_hash, ran.intent.hash);
  assert.equal(ran.outcome.prev_hash, ran.intent.hash);
  assert.equal(ran.intent.side_effecting, true);
  assert.equal(ran.intent.live, false);
  assert.equal(ran.intent.hash_linked, true);
  assert.equal(ran.intent.tamper_evident, true);
  assert.equal(seen.hash, ran.intent.hash);
  const verified = await verifyIntentOutcomes(intentOutcomeReceipts());
  assert.equal(verified.ok, true, JSON.stringify(verified.errors));
  assert.equal(verified.live, false);
  assert.equal(verified.sigil, "Everblooming");
  n += 1;
}

{
  resetIntentOutcomes();
  const order = [];
  const args = { confirm: true, slug: "azmail", op: "send", idempotency_key: "charge-key-1" };
  const first = await runSideEffectingCall({
    tool: "fraggate_call",
    args,
    dispatch_timeout_ms: 20,
    dispatch: () => new Promise(() => {
      order.push("dispatch");
    }),
    reconcile: async () => {
      order.push("reconcile");
      return { success: true, found: true };
    },
  });
  assert.equal(first.dispatched, true);
  assert.equal(first.outcome.outcome, "sent_no_ack");
  assert.equal(first.error && first.error.code, "ETIMEDOUT");
  const second = await runSideEffectingCall({
    tool: "fraggate_call",
    args,
    dispatch: async () => {
      order.push("dispatch-again");
      return { ok: true };
    },
    reconcile: async () => {
      order.push("reconcile");
      return { success: true, found: true };
    },
  });
  assert.deepEqual(order, ["dispatch", "reconcile"]);
  assert.equal(second.dispatched, false);
  assert.equal(second.reconciled, true);
  assert.equal(second.outcome.outcome, "ok");
  assert.equal(second.outcome.reconciled, true);
  assert.equal(second.outcome.intent_hash, first.intent.hash);
  const again = await runSideEffectingCall({
    tool: "fraggate_call",
    args,
    dispatch: async () => {
      order.push("dispatch-again");
      return { ok: true };
    },
  });
  assert.equal(again.refused, true);
  assert.equal(again.refusal.code, DUPLICATE_INTENT);
  assert.equal(again.dispatched, false);
  assert.equal(order.includes("dispatch-again"), false);
  const chain = await verifyIntentOutcomes(intentOutcomeReceipts());
  assert.equal(chain.ok, true, JSON.stringify(chain.errors));
  n += 1;
}

{
  resetIntentOutcomes();
  let calls = 0;
  const args = { confirm: true, slug: "azmail", op: "send", idempotency_key: "charge-key-2" };
  const timeout = new Error("timeout");
  timeout.code = "ETIMEDOUT";
  timeout.settled = true;
  const first = await runSideEffectingCall({
    tool: "fraggate_call",
    args,
    dispatch: async () => {
      calls += 1;
      throw timeout;
    },
  });
  assert.equal(first.outcome.outcome, "sent_no_ack");
  const second = await runSideEffectingCall({
    tool: "fraggate_call",
    args,
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(calls, 1);
  assert.equal(second.reconciled, true);
  assert.equal(second.dispatched, false);
  n += 1;
}

{
  resetIntentOutcomes();
  let calls = 0;
  const args = { confirm: true, op: "write", slug: "chainlock", idempotency_key: "write-key-01" };
  const ok = await runSideEffectingCall({
    tool: "chainlock_append",
    args,
    dispatch: async () => {
      calls += 1;
      return { status: 200, ok: true };
    },
  });
  assert.equal(ok.outcome.outcome, "ok");
  const dup = await runSideEffectingCall({
    tool: "chainlock_append",
    args,
    dispatch: async () => {
      calls += 1;
      return { status: 200, ok: true };
    },
  });
  assert.equal(calls, 1);
  assert.equal(dup.refused, true);
  assert.equal(dup.refusal.code, DUPLICATE_INTENT);
  assert.equal(dup.refusal.type, "refusal");
  assert.equal(dup.refusal.intent_hash, ok.intent.hash);
  assert.equal(dup.refusal.prev_hash, ok.outcome.hash);
  assert.equal(await hashReceiptBody(dup.refusal), dup.refusal.hash);
  const open = await runSideEffectingCall({
    tool: "chainlock_append",
    args: { confirm: true, op: "write", idempotency_key: "write-key-02" },
    dispatch: () => new Promise(() => {}),
    dispatch_timeout_ms: 15,
  });
  assert.equal(open.outcome.outcome, "sent_no_ack");
  const inflight = await runSideEffectingCall({
    tool: "chainlock_append",
    args: { confirm: true, op: "write", idempotency_key: "write-key-02" },
    reconcile: async () => ({ success: false, found: false }),
    dispatch: async () => ({ ok: true }),
  });
  assert.equal(inflight.dispatched, true);
  assert.equal(inflight.outcome.outcome, "ok");
  assert.equal(inflight.outcome.intent_hash, open.intent.hash);
  n += 1;
}

{
  resetIntentOutcomes();
  let calls = 0;
  const bad = await runSideEffectingCall({
    tool: "memory_observe",
    args: { confirm: true, idempotency_key: "nope" },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(bad.refused, true);
  assert.equal(bad.refusal.code, IDEMPOTENCY_KEY_REJECTED);
  assert.equal(calls, 0);
  const failed = await runSideEffectingCall({
    tool: "memory_observe",
    args: { confirm: true, idempotency_key: "observe-key-1" },
    dispatch: async () => {
      throw new Error("downstream refused");
    },
  });
  assert.equal(failed.outcome.outcome, "failed");
  assert.equal(failed.dispatched, true);
  n += 1;
}

{
  resetIntentOutcomes();
  const args = { confirm: true, slug: "azmail", op: "send", idempotency_key: "tamper-key-1" };
  const ran = await runSideEffectingCall({
    tool: "fraggate_call",
    args,
    dispatch: async () => ({ ok: true, status: 200 }),
  });
  const intact = await verifyIntentOutcomes(intentOutcomeReceipts());
  assert.equal(intact.ok, true, JSON.stringify(intact.errors));
  const intentCopy = intentOutcomeReceipts().map((row) => ({ ...row }));
  intentCopy[0] = { ...intentCopy[0], tool: "other" };
  const intentBroken = await verifyIntentOutcomes(intentCopy);
  assert.equal(intentBroken.ok, false);
  assert.equal(intentBroken.errors.some((item) => item.error === "hash_mismatch" && item.seq === 1), true);
  const outcomeCopy = intentOutcomeReceipts().map((row) => ({ ...row }));
  outcomeCopy[1] = { ...outcomeCopy[1], outcome: "failed" };
  const outcomeBroken = await verifyIntentOutcomes(outcomeCopy);
  assert.equal(outcomeBroken.ok, false);
  assert.equal(outcomeBroken.errors.some((item) => item.error === "hash_mismatch" && item.seq === 2), true);
  const relinked = intentOutcomeReceipts().map((row) => ({ ...row }));
  relinked[1] = { ...relinked[1], intent_hash: "0".repeat(64) };
  relinked[1].hash = await hashReceiptBody(relinked[1]);
  const linkBroken = await verifyIntentOutcomes(relinked);
  assert.equal(linkBroken.ok, false);
  assert.equal(linkBroken.errors.some((item) => item.error === "INTENT-LINK-BROKEN"), true);
  assert.equal(ran.intent.hash.length, 64);
  n += 1;
}

{
  resetIntentOutcomes();
  const at = "2020-01-01T00:00:00.000Z";
  const intent = await sealIntentReceipt({
    tool: "fraggate_call",
    slug: "azmail",
    op: "send",
    idempotency_key: "dangling-key-1",
    at,
  });
  const open = await verifyIntentOutcomes(intentOutcomeReceipts(), { now: Date.parse(at) + 29_999 });
  assert.equal(open.ok, true, JSON.stringify(open.errors));
  assert.equal(open.errors.some((item) => item.error === INTENT_NO_OUTCOME), false);
  const late = await verifyIntentOutcomes(intentOutcomeReceipts(), { now: Date.parse(at) + INTENT_OUTCOME_TIMEOUT_MS });
  assert.equal(late.ok, false);
  assert.equal(late.errors.some((item) => item.error === INTENT_NO_OUTCOME && item.seq === intent.seq), true);
  const quiet = await verifyIntentOutcomes([]);
  assert.equal(quiet.ok, null);
  assert.equal(quiet.status, "not_checked");
  assert.equal(quiet.live, false);
  n += 1;
}

{
  resetIntentOutcomes();
  const session = await verifyChainStrict([]);
  assert.equal(session.intent_outcome.status, "not_checked");
  assert.equal(session.intent_outcome.ok, null);
  const ledger = await verifyLedger({ kind: "aziel-runtime.fraggate.ledger", seq: 0, tip: "0".repeat(64), entries: [] });
  assert.equal(ledger.intent_outcome.status, "not_checked");
  assert.equal(ledger.ok, true);
  n += 1;
}

const srcUrl = new URL("../src/intent-outcome.js", import.meta.url);
const source = readFileSync(srcUrl, "utf8");
assert.equal(source.includes("fetch("), false);
assert.equal(source.includes("http.request"), false);
assert.equal(source.includes("net.connect"), false);
assert.equal(/\bsigned\b/.test(source), false);
assert.equal(/immutable/i.test(source), false);
const paper = readFileSync(new URL("../docs/designs/AZRT-INTENT-OUTCOME-1.0.md", import.meta.url), "utf8");
const page = readFileSync(new URL("../docs/INTENT-OUTCOME.md", import.meta.url), "utf8");
assert.equal(paper.split(/\n/)[4].includes("RIB-070"), true);
assert.equal(paper.split(/\n/)[4].includes("2026-12-10"), true);
assert.match(paper, /public\/sigil\.png/);
assert.match(paper, /Everblooming/);
assert.equal(/\bsigned\b/.test(paper), false);
assert.equal(/immutable/i.test(paper), false);
assert.equal(/\bsigned\b/.test(page), false);
assert.equal(/immutable/i.test(page), false);
const gate = readFileSync(new URL("./verify-audit-gate.mjs", import.meta.url), "utf8");
assert.match(gate, /ANCHOR-AUDIT-FAIL/);
assert.match(gate, /assertDropFails/);
assert.match(gate, /auditGate/);
assert.match(gate, /blocks:\s*true/);
n += 1;

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const suite = pkg.scripts["test:suite"];
const scripts = suite.split("&&").map((part) => part.trim()).filter((part) => part.startsWith("node "));
const suiteDigest = createHash("sha256").update(suite).digest("hex");
assert.equal(scripts.some((part) => part.includes("verify-intent-outcome.mjs")), true);
assert.ok(suite.indexOf("verify-intent-outcome.mjs") < suite.indexOf("verify-audit-gate.mjs"));
assert.equal(scripts.at(-1).includes("verify-audit-gate.mjs"), true);
n += 1;

function relocate(text) {
  const core = new URL("../src/session-core.js", import.meta.url).href;
  const guard = new URL("../src/mcp-safeguard.js", import.meta.url).href;
  return text
    .replaceAll('from "./session-core.js"', `from ${JSON.stringify(core)}`)
    .replaceAll('from "./mcp-safeguard.js"', `from ${JSON.stringify(guard)}`);
}

async function probe(mod) {
  mod.resetIntentOutcomes();
  let calls = 0;
  const args = { confirm: true, slug: "azmail", op: "send", idempotency_key: "mutant-key-01" };
  const timeout = new Error("timeout");
  timeout.code = "ETIMEDOUT";
  const first = await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args,
    dispatch: async () => {
      calls += 1;
      throw timeout;
    },
    reconcile: async () => ({ success: true, found: true }),
  });
  assert.equal(first.outcome.outcome, "sent_no_ack");
  const second = await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args,
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
    reconcile: async () => ({ success: true, found: true }),
  });
  assert.equal(calls, 1, "retry dispatched again");
  assert.equal(second.dispatched, false);
  assert.equal(second.reconciled, true);
  mod.resetIntentOutcomes();
  let dupCalls = 0;
  const dupArgs = { confirm: true, op: "send", slug: "azmail", idempotency_key: "mutant-key-02" };
  await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: dupArgs,
    dispatch: async () => {
      dupCalls += 1;
      return { ok: true };
    },
  });
  const dup = await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: dupArgs,
    dispatch: async () => {
      dupCalls += 1;
      return { ok: true };
    },
  });
  assert.equal(dupCalls, 1, "duplicate dispatched");
  assert.equal(dup.refused, true);
  assert.equal(dup.refusal.code, "DUPLICATE-INTENT");
}

const mutants = [
  {
    id: "reconcile-success-ignored",
    from: "if (report && report.success === true)",
    to: "if (report && report.success === false)",
  },
  {
    id: "reconcile-still-dispatches",
    from: 'return Object.freeze({ action: "reconcile", redispatch: false, code: null });',
    to: 'return Object.freeze({ action: "reconcile", redispatch: true, code: null });',
  },
  {
    id: "reconcile-step-skipped",
    from: 'if (prior && prior.outcome === "sent_no_ack")',
    to: 'if (false && prior && prior.outcome === "sent_no_ack")',
  },
  {
    id: "refusal-becomes-dispatch",
    from: 'return Object.freeze({ action: "refuse", redispatch: false, code: "DUPLICATE-INTENT" });',
    to: 'return Object.freeze({ action: "dispatch", redispatch: true, code: "DUPLICATE-INTENT" });',
  },
  {
    id: "refusal-gate-skipped",
    from: "if (prior && (prior.intent || outcome))",
    to: "if (false && prior && (prior.intent || outcome))",
  },
];

const dir = mkdtempSync(join(tmpdir(), "rib070-mutants-"));
const cleanName = join(dir, "clean.mjs");
writeFileSync(cleanName, relocate(source));
const clean = await import(pathToFileURL(cleanName).href);
await probe(clean);
n += 1;

const killed = [];
const survived = [];
for (const mutant of mutants) {
  assert.equal(source.includes(mutant.from), true, mutant.id);
  const next = source.replace(mutant.from, mutant.to);
  assert.notEqual(next, source, mutant.id);
  const file = join(dir, mutant.id + ".mjs");
  writeFileSync(file, relocate(next));
  const mod = await import(pathToFileURL(file).href);
  try {
    await probe(mod);
    survived.push(mutant.id);
  } catch {
    killed.push(mutant.id);
  }
}
assert.deepEqual(survived, []);
assert.equal(killed.length, mutants.length);
n += 1;

console.log(`verify-intent-outcome: ${n} checks ok (RIB-070 / AZRT-INTENT-OUTCOME-1.0; hash-linked and sealed; tamper-evident; not LIVE)`);
console.log(`mutants: ${killed.length} killed, ${survived.length} survived (${killed.join(", ")})`);
console.log(`test:suite digest ${suiteDigest} scripts ${scripts.length}`);
