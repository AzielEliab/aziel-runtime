/**
 * RIB-070 / AZRT-INTENT-OUTCOME-1.0: side-effecting calls record an intent
 * receipt before dispatch and a hash-linked outcome after. The hash is unkeyed.
 * The log is in memory, per isolate, and lost on restart. A timeout then a
 * retry does not dispatch twice. Not LIVE. Network stays stubbed.
 */
import { withHttpConfirm } from "./http-confirm.mjs";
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
  BINDING_MISMATCH,
  DUPLICATE_INTENT,
  IDEMPOTENCY_BINDING,
  IDEMPOTENCY_KEY_REJECTED,
  INTENT_CHAIN_CAP,
  INTENT_NO_OUTCOME,
  INTENT_OUTCOME_CAP,
  INTENT_OUTCOME_LIVE,
  INTENT_OUTCOME_SIGIL,
  INTENT_OUTCOME_TIMEOUT_MS,
  RECONCILE_UNCONFIRMED,
  encloseSideEffect,
  hashReceiptBody,
  intentOutcomeAnchor,
  intentOutcomeInFlight,
  intentOutcomeReceipts,
  intentOutcomeReserved,
  isSideEffectingCall,
  productionReconcile,
  resetIntentOutcomes,
  runSideEffectingCall,
  sealIntentReceipt,
  sealOutcomeReceipt,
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
  assert.equal(ran.intent.seq, 1);
  assert.equal(ran.outcome.seq, 2);
  assert.equal(ran.intent.live, false);
  assert.equal(ran.intent.hash_linked, true);
  assert.equal(ran.intent.tamper_evident, false);
  assert.equal(ran.intent.unkeyed_hash, true);
  assert.equal(ran.intent.store, "memory");
  assert.equal(ran.intent.per_isolate, true);
  assert.equal(ran.intent.durable, false);
  assert.equal(ran.intent.lost_on_restart, true);
  assert.equal(ran.intent.downstream_reconcile, false);
  assert.equal(seen.hash, ran.intent.hash);
  const verified = await verifyIntentOutcomes(intentOutcomeReceipts());
  assert.equal(verified.ok, true, JSON.stringify(verified.errors));
  assert.equal(verified.status, "recomputed");
  assert.equal(verified.note.includes("verified"), false);
  assert.equal(verified.live, false);
  assert.equal(verified.sigil, "Everblooming");
  assert.equal(intentOutcomeReserved(), 0);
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
  let again = 0;
  const inflight = await runSideEffectingCall({
    tool: "chainlock_append",
    args: { confirm: true, op: "write", idempotency_key: "write-key-02" },
    reconcile: productionReconcile,
    dispatch: async () => {
      again += 1;
      return { ok: true };
    },
  });
  assert.equal(again, 0);
  assert.equal(inflight.dispatched, false);
  assert.equal(inflight.refused, true);
  assert.equal(inflight.refusal.code, RECONCILE_UNCONFIRMED);
  const linked = await verifyIntentOutcomes(intentOutcomeReceipts(), { now: Date.now() + 120_000 });
  assert.equal(linked.errors.some((item) => item.error === INTENT_NO_OUTCOME), false);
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
  assert.equal(Object.prototype.hasOwnProperty.call(session, "intent_outcome"), false);
  const ledger = await verifyLedger({ kind: "aziel-runtime.fraggate.ledger", seq: 0, tip: "0".repeat(64), entries: [] });
  assert.equal(ledger.intent_outcome.status, "not_checked");
  assert.equal(ledger.intent_outcome.store, "memory");
  assert.equal(ledger.intent_outcome.per_isolate, true);
  assert.equal(ledger.intent_outcome.lost_on_restart, true);
  assert.equal(ledger.ok, true);
  n += 1;
}

{
  resetIntentOutcomes();
  const produced = { status: 200, text: "{}", envelope: { ok: true } };
  const out = await encloseSideEffect({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", payload: { box: "a" } },
    reconcile: productionReconcile,
    dispatch: async () => produced,
  });
  assert.match(out.ran.idempotency_key, /^idem_[a-f0-9]{32}$/);
  assert.equal(out.result.idempotency_key, out.ran.idempotency_key);
  assert.equal(out.result.envelope.idempotency_key, out.ran.idempotency_key);
  assert.match(out.result.text, new RegExp(out.ran.idempotency_key));
  const failed = await runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "status-key-1", payload: { box: "a" } },
    dispatch: async () => ({ status: 400, ok: false }),
  });
  assert.equal(failed.outcome.outcome, "failed");
  const below = await runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "status-key-2", payload: { box: "a" } },
    dispatch: async () => ({ status: 399, ok: true }),
  });
  assert.equal(below.outcome.outcome, "ok");
  n += 1;
}

{
  resetIntentOutcomes();
  let calls = 0;
  const args = { confirm: true, slug: "azmail", op: "send", idempotency_key: "bind-key-01", payload: { amount: 1 } };
  await runSideEffectingCall({
    tool: "fraggate_call",
    args,
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  const other = await runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "vault", op: "delete_all", idempotency_key: "bind-key-01", payload: { amount: 1 } },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(calls, 1);
  assert.equal(other.refused, true);
  assert.equal(other.refusal.code, IDEMPOTENCY_BINDING);
  const rows = intentOutcomeReceipts().map((row) => ({ ...row }));
  const outcome = rows.find((row) => row.type === "outcome");
  outcome.op = "delete_all";
  outcome.slug = "vault";
  outcome.hash = await hashReceiptBody(outcome);
  const mismatch = await verifyIntentOutcomes(rows.map((row) => (row.seq === outcome.seq ? outcome : row)));
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.errors.some((item) => item.error === BINDING_MISMATCH), true);
  n += 1;
}

{
  resetIntentOutcomes();
  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  let entered = false;
  const running = runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "slow-key-01", payload: { n: 1 } },
    dispatch: async () => {
      entered = true;
      await hold;
      return { ok: true };
    },
  });
  while (!entered) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(intentOutcomeInFlight("slow-key-01"), true);
  const during = await verifyIntentOutcomes(intentOutcomeReceipts(), { now: Date.now() + 120_000 });
  assert.equal(during.ok, true, JSON.stringify(during.errors));
  assert.equal(during.errors.some((item) => item.error === INTENT_NO_OUTCOME), false);
  release({ ok: true });
  const done = await running;
  assert.equal(done.outcome.outcome, "ok");
  assert.equal(intentOutcomeInFlight("slow-key-01"), false);
  n += 1;
}

{
  async function plant(count) {
    resetIntentOutcomes();
    for (let i = 0; i < count; i++) {
      const row = await sealIntentReceipt({
        tool: "memory_observe",
        slug: "memory",
        op: "observe",
        idempotency_key: "plant-" + String(i).padStart(2, "0"),
        binding_hash: "ab".repeat(32),
        at: new Date().toISOString(),
      });
      assert.equal(row.type, "intent");
    }
    assert.equal(intentOutcomeReceipts().length, count);
  }
  const attempt = () => {
    let calls = 0;
    return runSideEffectingCall({
      tool: "fraggate_call",
      args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "room-key-01", payload: { n: 1 } },
      dispatch: async () => {
        calls += 1;
        return { ok: true };
      },
    }).then((row) => ({ row, calls }));
  };
  await plant(62);
  const fit = await attempt();
  assert.equal(fit.calls, 1);
  assert.equal(fit.row.dispatched, true);
  assert.equal(fit.row.outcome.outcome, "ok");
  assert.equal(intentOutcomeReceipts().length, 64);
  const fitted = await verifyIntentOutcomes(intentOutcomeReceipts());
  assert.equal(fitted.ok, true, JSON.stringify(fitted.errors));
  assert.equal(fitted.status, "recomputed");
  await plant(63);
  const almost = await attempt();
  assert.equal(almost.calls, 0);
  assert.equal(almost.row.dispatched, false);
  assert.equal(almost.row.appended, false);
  assert.equal(almost.row.code, INTENT_CHAIN_CAP);
  assert.match(almost.row.message, /Nothing was dispatched/);
  assert.match(almost.row.message, /nothing was appended/);
  assert.equal(intentOutcomeReceipts().length, 63);
  assert.equal(intentOutcomeReceipts().some((row) => row.idempotency_key === "room-key-01"), false);
  const almostVerify = await verifyIntentOutcomes(intentOutcomeReceipts(), { now: Date.now() + 120_000 });
  assert.equal(almostVerify.errors.some((item) => item.error === INTENT_NO_OUTCOME && item.idempotency_key === "room-key-01"), false);
  await plant(64);
  const full = await attempt();
  assert.equal(full.calls, 0);
  assert.equal(full.row.dispatched, false);
  assert.equal(full.row.appended, false);
  assert.equal(full.row.code, INTENT_CHAIN_CAP);
  assert.match(full.row.message, /Nothing was dispatched/);
  assert.match(full.row.message, /nothing was appended/);
  assert.equal(intentOutcomeReceipts().length, 64);
  assert.equal(intentOutcomeReceipts().some((row) => row.type === "intent" && row.idempotency_key === "room-key-01"), false);
  n += 1;
}

{
  resetIntentOutcomes();
  let calls = 0;
  for (let i = 0; i < 70; i++) {
    const bad = await runSideEffectingCall({
      tool: "memory_observe",
      args: { confirm: true, idempotency_key: "x" },
      dispatch: async () => {
        calls += 1;
        return { ok: true };
      },
    });
    assert.equal(bad.refused, true);
    assert.equal(bad.dispatched, false);
    assert.equal(bad.refusal.code, IDEMPOTENCY_KEY_REJECTED);
    assert.equal(bad.refusal.recorded, false);
  }
  assert.equal(calls, 0);
  assert.equal(intentOutcomeReceipts().length, 0);
  assert.equal(intentOutcomeReserved(), 0);
  for (let i = 0; i < 40; i++) {
    const auth = await runSideEffectingCall({
      tool: "memory_rebuild_index",
      args: { confirm: true, idempotency_key: "auth-key-" + String(i).padStart(2, "0") },
      dispatch: async () => ({ ok: true, result: { ok: false, code: "AKM-OPERATOR", status: 400 } }),
    });
    assert.equal(auth.dispatched, true);
    assert.equal(auth.retained, false);
    assert.equal(calls, 0);
  }
  assert.equal(intentOutcomeReceipts().length, 0);
  assert.equal(intentOutcomeReserved(), 0);
  const nested = await runSideEffectingCall({
    tool: "memory_observe",
    args: { confirm: true, idempotency_key: "nest-key-01", fact: "kept" },
    dispatch: async () => {
      calls += 1;
      return { ok: true, result: { ok: false, code: "AKM-NO-FACT", status: 400 } };
    },
  });
  assert.equal(calls, 1);
  assert.equal(nested.dispatched, true);
  assert.equal(nested.outcome.outcome, "failed");
  assert.equal(nested.outcome.call_ok, false);
  assert.equal(nested.outcome.call_code, "AKM-NO-FACT");
  const legit = await runSideEffectingCall({
    tool: "memory_observe",
    args: { confirm: true, idempotency_key: "legit-key-01", fact: "still-writes" },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(legit.dispatched, true);
  assert.equal(legit.outcome.outcome, "ok");
  assert.equal(calls, 2);
  assert.equal(intentOutcomeReserved(), 0);
  n += 1;
}

{
  resetIntentOutcomes();
  let calls = 0;
  for (let i = 0; i < 40; i++) {
    const row = await runSideEffectingCall({
      tool: "fraggate_call",
      args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "rolled-" + String(i).padStart(2, "0"), payload: { i } },
      dispatch: async () => {
        calls += 1;
        return { ok: true };
      },
    });
    assert.equal(row.dispatched, true, "roll " + i);
    assert.equal(row.outcome.outcome, "ok");
  }
  assert.equal(calls, 40);
  assert.ok(intentOutcomeReceipts().length <= INTENT_OUTCOME_CAP);
  assert.equal(intentOutcomeReserved(), 0);
  const rolled = await verifyIntentOutcomes(intentOutcomeReceipts(), { anchor: intentOutcomeAnchor() });
  assert.equal(rolled.ok, true, JSON.stringify(rolled.errors));
  assert.equal(rolled.status, "recomputed");
  const again = await runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "rolled-00", payload: { i: 0 } },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(again.dispatched, false);
  assert.equal(again.refusal.code, DUPLICATE_INTENT);
  assert.equal(calls, 40);
  n += 1;
}

{
  resetIntentOutcomes();
  let calls = 0;
  const args = { confirm: true, slug: "azmail", op: "send", idempotency_key: "scope-key-01", payload: { n: 1 } };
  const alice = await runSideEffectingCall({
    tool: "fraggate_call",
    caller: "alice",
    args,
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  const bob = await runSideEffectingCall({
    tool: "fraggate_call",
    caller: "bob",
    args,
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(alice.dispatched, true);
  assert.equal(bob.dispatched, false);
  assert.equal(bob.refusal.code, DUPLICATE_INTENT);
  assert.equal(calls, 1);
  assert.equal(alice.intent.caller_scope, null);
  assert.equal(bob.intent && bob.intent.idempotency_key, "scope-key-01");
  const squat = await runSideEffectingCall({
    tool: "fraggate_call",
    args: { ...args, idempotency_key: "scope-key-02" },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  const squatAgain = await runSideEffectingCall({
    tool: "chainlock_append",
    args: { ...args, fact: "other" },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(squat.dispatched, true);
  assert.equal(squatAgain.refused, true);
  assert.equal(squatAgain.refusal.code, IDEMPOTENCY_BINDING);
  assert.equal(calls, 2);
  const factKey = { confirm: true, idempotency_key: "fact-key-01", fact: "one" };
  await runSideEffectingCall({
    tool: "memory_observe",
    args: factKey,
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  const otherFact = await runSideEffectingCall({
    tool: "memory_observe",
    args: { confirm: true, idempotency_key: "fact-key-01", fact: "two" },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(otherFact.refusal.code, IDEMPOTENCY_BINDING);
  assert.equal(calls, 3);
  n += 1;
}

{
  resetIntentOutcomes();
  let calls = 0;
  for (let i = 0; i < 70; i++) {
    const row = await runSideEffectingCall({
      tool: "fraggate_call",
      args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "kept-" + String(i).padStart(4, "0"), payload: { i } },
      dispatch: async () => {
        calls += 1;
        return i === 3 ? { ok: false, code: "DOWNSTREAM-NO" } : { ok: true };
      },
    });
    assert.equal(row.dispatched, true, "kept " + i);
  }
  assert.equal(calls, 70);
  const replay = await runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "kept-0000", payload: { i: 0 } },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  const changed = await runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "kept-0001", payload: { i: 99 } },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  const failedAgain = await runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "kept-0003", payload: { i: 3 } },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(replay.dispatched, false);
  assert.equal(replay.refusal.code, DUPLICATE_INTENT);
  assert.equal(changed.dispatched, false);
  assert.equal(changed.refusal.code, IDEMPOTENCY_BINDING);
  assert.equal(failedAgain.dispatched, false);
  assert.equal(failedAgain.refusal.code, DUPLICATE_INTENT);
  assert.equal(calls, 70);
  const live = await verifyIntentOutcomes(intentOutcomeReceipts(), { anchor: intentOutcomeAnchor() });
  assert.equal(live.ok, true, JSON.stringify(live.errors));
  const anchor = intentOutcomeAnchor();
  const dropped = intentOutcomeReceipts().slice(2);
  const hidden = await verifyIntentOutcomes(dropped, { anchor });
  assert.equal(hidden.ok, false);
  assert.equal(hidden.errors.some((item) => item.error === "prev_hash_mismatch" || item.error === "seq_mismatch"), true);
  n += 1;
}

{
  resetIntentOutcomes();
  const args = { confirm: true, slug: "azmail", op: "send", idempotency_key: "link-refuse-01", payload: { n: 1 } };
  await runSideEffectingCall({ tool: "fraggate_call", args, dispatch: async () => ({ ok: true }) });
  const dup = await runSideEffectingCall({ tool: "fraggate_call", args, dispatch: async () => ({ ok: true }) });
  assert.equal(dup.refusal.code, DUPLICATE_INTENT);
  for (let i = 0; i < 40; i++) {
    await runSideEffectingCall({
      tool: "fraggate_call",
      args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "link-next-" + String(i).padStart(4, "0"), payload: { i } },
      dispatch: async () => ({ ok: true }),
    });
  }
  const checked = await verifyIntentOutcomes(intentOutcomeReceipts(), { anchor: intentOutcomeAnchor() });
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
  assert.equal(checked.errors.some((item) => item.error === "INTENT-LINK-BROKEN"), false);
  n += 1;
}

{
  resetIntentOutcomes();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  let entered = false;
  const auth = runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "auth-not-tail01", payload: { n: 1 } },
    dispatch: async () => {
      entered = true;
      await gate;
      return { ok: false, code: "token_mismatch", status: 401 };
    },
  });
  while (!entered) await new Promise((resolve) => setTimeout(resolve, 5));
  await runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "auth-neighbor01", payload: { n: 2 } },
    dispatch: async () => ({ ok: true }),
  });
  release();
  const done = await auth;
  assert.equal(done.outcome && done.outcome.outcome, "failed");
  assert.equal(done.outcome.call_code, "token_mismatch");
  let calls = 0;
  const replay = await runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "auth-not-tail01", payload: { n: 1 } },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(replay.dispatched, false);
  assert.equal(calls, 0);
  const checked = await verifyIntentOutcomes(intentOutcomeReceipts(), { anchor: intentOutcomeAnchor() });
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
  n += 1;
}

{
  resetIntentOutcomes();
  let calls = 0;
  for (let i = 0; i < 40; i++) {
    const row = await runSideEffectingCall({
      tool: "fraggate_call",
      args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "nackw-" + String(i).padStart(4, "0"), payload: { i } },
      dispatch: async () => ({ sent_no_ack: true }),
    });
    assert.equal(row.outcome.outcome, "sent_no_ack");
  }
  const fresh = await runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "nackw-fresh-01", payload: { n: 1 } },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(fresh.dispatched, true);
  assert.equal(fresh.code, undefined);
  assert.equal(calls, 1);
  const again = await runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "nackw-0000", payload: { i: 0 } },
    reconcile: productionReconcile,
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(again.dispatched, false);
  assert.equal(again.refusal.code, RECONCILE_UNCONFIRMED);
  assert.equal(calls, 1);
  const checked = await verifyIntentOutcomes(intentOutcomeReceipts(), { anchor: intentOutcomeAnchor() });
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
  n += 1;
}

{
  check(isSideEffectingCall("memory_observe", {}) === false);
  check(isSideEffectingCall("memory_observe", { confirm: true }) === true);
  check(isSideEffectingCall("memory_rebuild_index", {}) === false);
  check(isSideEffectingCall("memory_rebuild_index", {}, { admitWithoutConfirm: true }) === true);
  check(isSideEffectingCall("memory_recall", { confirm: true }) === false);
  const indexSrc = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
  const fnAt = indexSrc.indexOf("async function dispatchSideEffect");
  const fn = indexSrc.slice(fnAt, indexSrc.indexOf("async function callTool"));
  assert.equal(fn.includes("productionReconcile"), true);
  assert.equal(fn.includes("dispatch_timeout_ms"), false);
  assert.equal(indexSrc.includes('"rebuild-index": "memory_rebuild_index"'), true);
  assert.equal(indexSrc.includes('admitWithoutConfirm: sideTool === "memory_rebuild_index"'), true);
  const sideAt = indexSrc.indexOf("const sideTool");
  assert.equal(indexSrc.slice(sideAt, sideAt + 220).includes("recall"), false);
  assert.equal(indexSrc.includes('"/v1/memory/recall"'), true);
  const handler = (await import("../src/index.js")).default.fetch;
  resetIntentOutcomes();
  const recall = await handler(new Request("https://rt.example/v1/memory/recall", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  }), {});
  assert.equal(recall.status === 200 || recall.status === 400, true);
  assert.equal(intentOutcomeReceipts().length, 0);
  for (const path of ["/v1/memory/observe", "/v1/memory/rebuild-index"]) {
    resetIntentOutcomes();
    const res = await handler(new Request("https://rt.example" + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "note", confirm: true }),
    }), {});
    const body = await res.json();
    const rows = intentOutcomeReceipts();
    const key = body.idempotency_key || (body.result && body.result.idempotency_key);
    if (path.endsWith("rebuild-index")) {
      assert.equal(body.code, "AKM-OPERATOR");
      assert.equal(rows.length, 0, JSON.stringify(body).slice(0, 240));
      assert.equal(intentOutcomeReserved(), 0);
    } else {
      const outcome = rows.find((row) => row.type === "outcome");
      assert.equal(Boolean(outcome), true, path);
      assert.match(String(key || ""), /^idem_[a-f0-9]{32}$/, path + " " + JSON.stringify(body).slice(0, 240));
    }
  }
  resetIntentOutcomes();
  for (let i = 0; i < 64; i++) {
    const bad = await handler(new Request("https://rt.example/v1/memory/observe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idempotency_key: "x", fact: "nope", confirm: true }),
    }), {});
    const badBody = await bad.json();
    assert.equal(badBody.code, IDEMPOTENCY_KEY_REJECTED);
    assert.equal(bad.status, 400);
  }
  assert.equal(intentOutcomeReceipts().length, 0);
  const after = await handler(new Request("https://rt.example/v1/memory/observe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ fact: "still writes", confirm: true }),
  }), {});
  const afterBody = await after.json();
  assert.notEqual(afterBody.code, INTENT_CHAIN_CAP);
  const wrote = intentOutcomeReceipts().find((row) => row.type === "outcome");
  assert.equal(Boolean(wrote), true, JSON.stringify(afterBody).slice(0, 240));
  assert.equal(wrote.outcome === "ok" || wrote.outcome === "failed", true);
  n += 1;
}

{
  const handler = (await import("../src/index.js")).default.fetch;
  const mcpHeaders = { "content-type": "application/json", accept: "application/json, text/event-stream" };
  async function post(path, body, headers = {}, env = {}) {
    const res = await handler(new Request("https://rt.example" + path, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(withHttpConfirm(path, body)),
    }), env);
    return { status: res.status, body: await res.json() };
  }
  async function mcp(args, headers = {}, env = {}) {
    const res = await handler(new Request("https://rt.example/mcp", {
      method: "POST",
      headers: { ...mcpHeaders, ...headers },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "fraggate_call", arguments: args } }),
    }), env);
    return { status: res.status, body: await res.json() };
  }
  function outcomesFor(key) {
    return intentOutcomeReceipts().filter((row) => row.type === "outcome" && row.idempotency_key === key);
  }
  resetIntentOutcomes();
  const writeToken = "in-scope-write-token";
  const writeEnv = { RUNTIME_WRITE_TOKEN: writeToken };
  const mcpKey = "header-mcp-0001";
  const mcpArgs = { slug: "memory", op: "observe", confirm: true, idempotency_key: mcpKey, payload: { fact: "header replay" } };
  const firstMcp = await mcp(mcpArgs);
  assert.equal(outcomesFor(mcpKey).length, 1, JSON.stringify(firstMcp.body).slice(0, 300));
  const bearerMcp = await mcp(mcpArgs, { authorization: "Bearer " + writeToken }, writeEnv);
  const tokenMcp = await mcp(mcpArgs, { "x-aziel-runtime-token": writeToken }, writeEnv);
  const sessionMcp = await mcp(mcpArgs, { "mcp-session-id": "session-header-01" });
  const bearerText = JSON.stringify(bearerMcp.body);
  const tokenText = JSON.stringify(tokenMcp.body);
  assert.equal(bearerText.includes("DUPLICATE-INTENT"), true, bearerText.slice(0, 400));
  assert.equal(tokenText.includes("DUPLICATE-INTENT"), true, tokenText.slice(0, 400));
  assert.equal(sessionMcp.status, 404);
  assert.equal(JSON.stringify(sessionMcp.body).includes("FG-OK"), false);
  assert.equal(outcomesFor(mcpKey).length, 1);
  const httpKey = "header-http-0001";
  const httpBody = { slug: "memory", op: "observe", confirm: true, idempotency_key: httpKey, payload: { fact: "header replay" } };
  const firstHttp = await post("/v1/fraggate/call", httpBody);
  assert.equal(outcomesFor(httpKey).length, 1, JSON.stringify(firstHttp.body).slice(0, 300));
  const bearerHttp = await post("/v1/fraggate/call", httpBody, { authorization: "Bearer " + writeToken }, writeEnv);
  assert.equal(bearerHttp.body.code, DUPLICATE_INTENT, JSON.stringify(bearerHttp.body).slice(0, 300));
  assert.equal(outcomesFor(httpKey).length, 1);
  const memKey = "header-mem-0001";
  const firstMem = await post("/v1/memory/observe", { fact: "header replay", idempotency_key: memKey });
  assert.equal(outcomesFor(memKey).length, 1, JSON.stringify(firstMem.body).slice(0, 300));
  const tokenMem = await post("/v1/memory/observe", { fact: "header replay", idempotency_key: memKey }, { "x-aziel-runtime-token": writeToken }, writeEnv);
  assert.equal(tokenMem.body.code, DUPLICATE_INTENT, JSON.stringify(tokenMem.body).slice(0, 300));
  assert.equal(outcomesFor(memKey).length, 1);
  resetIntentOutcomes();
  const mismatch = await post("/v1/fraggate/call", {
    slug: "memory",
    op: "observe",
    confirm: true,
    idempotency_key: "token-mismatch-01",
    payload: { fact: "should not stick" },
  }, { authorization: "Bearer not-the-operator-token" }, { REQUIRE_TOKEN: "1", RUNTIME_TOKEN: "the-real-operator-token" });
  const mismatchText = JSON.stringify(mismatch.body);
  assert.equal(mismatchText.includes("token_mismatch") || mismatchText.includes("TOOL-OUT-OF-SCOPE"), true, mismatchText.slice(0, 300));
  assert.equal(intentOutcomeReceipts().some((row) => row.idempotency_key === "token-mismatch-01"), false);
  resetIntentOutcomes();
  const nestedHttp = await post("/v1/fraggate/call", {
    slug: "memory",
    op: "resolve",
    confirm: true,
    idempotency_key: "nested-resolve-01",
    payload: {},
  });
  const nestedMcp = await mcp({ slug: "memory", op: "resolve", confirm: true, idempotency_key: "nested-resolve-02", payload: {} });
  for (const key of ["nested-resolve-01", "nested-resolve-02"]) {
    const outcome = outcomesFor(key)[0];
    assert.equal(outcome && outcome.outcome, "failed", key + " " + JSON.stringify(outcome) + " " + JSON.stringify(key.endsWith("01") ? nestedHttp.body : nestedMcp.body).slice(0, 240));
    assert.equal(outcome.call_code, "AKM-NO-MEMORY");
  }
  n += 1;
}

{
  const live = {
    resetIntentOutcomes,
    runSideEffectingCall,
    intentOutcomeReceipts,
    intentOutcomeAnchor,
    verifyIntentOutcomes,
    sealIntentReceipt,
    sealOutcomeReceipt,
    INTENT_OUTCOME_CAP,
  };
  await laterRefusal(live);
  await inFlightHead(live);
  await inFlightBlocksRefusal(live);
  await orphanHeadOutcome(live);
  await inFlightTailRefusal(live);
  await doorTailRefusal();
  await nestedRefusal(live);
  await emptyWindowAnchor(live);
  await doorNestedRefusal();
  await overlapThenSequential(live);
  await staleRefusalOrphan(live);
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

async function callOk(mod, key, payload) {
  return mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: key, payload: payload || { n: 1 } },
    dispatch: async () => ({ ok: true }),
  });
}

async function laterRefusal(mod) {
  mod.resetIntentOutcomes();
  const key = "later-ref-0001";
  assert.equal((await callOk(mod, key, { n: 1 })).dispatched, true);
  for (let i = 0; i < 25; i++) {
    assert.equal((await callOk(mod, "later-fill-" + String(i).padStart(4, "0"), { i })).dispatched, true);
  }
  const dup = await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: key, payload: { n: 1 } },
    dispatch: async () => ({ ok: true }),
  });
  assert.equal(dup.refusal && dup.refusal.code, "DUPLICATE-INTENT");
  for (let i = 0; i < 8; i++) {
    assert.equal((await callOk(mod, "later-more-" + String(i).padStart(4, "0"), { i })).dispatched, true, "more " + i);
  }
  const rows = mod.intentOutcomeReceipts();
  assert.equal(rows.some((row) => row.type === "intent" && row.idempotency_key === key), false);
  assert.equal(rows.some((row) => row.type === "refusal" && row.idempotency_key === key), false);
  const checked = await mod.verifyIntentOutcomes(rows, { anchor: mod.intentOutcomeAnchor() });
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
  assert.equal(checked.errors.some((item) => item.error === "INTENT-LINK-BROKEN"), false);
}

async function inFlightHead(mod) {
  mod.resetIntentOutcomes();
  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  let entered = false;
  const slow = mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "inflight-head-01", payload: { n: 1 } },
    dispatch: async () => {
      entered = true;
      await hold;
      return { ok: true };
    },
  });
  while (!entered) await new Promise((resolve) => setTimeout(resolve, 5));
  let blocked = null;
  for (let i = 0; i < 40; i++) {
    const row = await callOk(mod, "inflight-fill-" + String(i).padStart(4, "0"), { i });
    if (!row.dispatched) {
      blocked = row;
      break;
    }
  }
  assert.equal(blocked && blocked.code, "INTENT-CHAIN-CAP");
  assert.equal(mod.intentOutcomeReceipts().some((row) => row.type === "intent" && row.idempotency_key === "inflight-head-01"), true);
  release();
  const done = await slow;
  assert.equal(done.outcome && done.outcome.outcome, "ok");
}

async function inFlightBlocksRefusal(mod) {
  mod.resetIntentOutcomes();
  const key = "block-ref-0001";
  assert.equal((await callOk(mod, key, { n: 1 })).dispatched, true);
  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  let entered = false;
  const slow = mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "block-slow-0001", payload: { n: 1 } },
    dispatch: async () => {
      entered = true;
      await hold;
      return { ok: true };
    },
  });
  while (!entered) await new Promise((resolve) => setTimeout(resolve, 5));
  const dup = await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: key, payload: { n: 1 } },
    dispatch: async () => ({ ok: true }),
  });
  assert.equal(dup.refusal && dup.refusal.code, "DUPLICATE-INTENT");
  let blocked = null;
  for (let i = 0; i < 40; i++) {
    const row = await callOk(mod, "block-fill-" + String(i).padStart(4, "0"), { i });
    if (!row.dispatched) {
      blocked = row;
      break;
    }
  }
  assert.equal(blocked && blocked.code, "INTENT-CHAIN-CAP");
  assert.equal(mod.intentOutcomeReceipts().some((row) => row.type === "intent" && row.idempotency_key === key), true);
  assert.equal(mod.intentOutcomeReceipts().some((row) => row.type === "intent" && row.idempotency_key === "block-slow-0001"), true);
  const checked = await mod.verifyIntentOutcomes(mod.intentOutcomeReceipts(), { anchor: mod.intentOutcomeAnchor() });
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
  release();
  const done = await slow;
  assert.equal(done.outcome && done.outcome.outcome, "ok");
}

async function inFlightTailRefusal(mod) {
  mod.resetIntentOutcomes();
  const key = "tail-slow-0001";
  assert.equal((await callOk(mod, key, { n: 1 })).dispatched, true);
  for (let i = 0; i < 30; i++) {
    assert.equal((await callOk(mod, "tail-fill-" + String(i).padStart(4, "0"), { i })).dispatched, true);
  }
  const dup = await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: key, payload: { n: 1 } },
    dispatch: async () => ({ ok: true }),
  });
  assert.equal(dup.refusal && dup.refusal.code, "DUPLICATE-INTENT");
  assert.equal(mod.intentOutcomeReceipts().at(-1).type, "refusal");
  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  let entered = false;
  const slow = mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "tail-open-0001", payload: { n: 9 } },
    dispatch: async () => {
      entered = true;
      await hold;
      return { ok: true };
    },
  });
  while (!entered) await new Promise((resolve) => setTimeout(resolve, 5));
  const rows = mod.intentOutcomeReceipts();
  assert.ok(rows.length > 20, String(rows.length));
  assert.notEqual(rows[0].seq, 1);
  assert.notEqual(rows[0].prev_hash, "0".repeat(64));
  const checked = await mod.verifyIntentOutcomes(rows, { anchor: mod.intentOutcomeAnchor() });
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
  const ledger = await verifyLedger({ kind: "aziel-runtime.fraggate.ledger", seq: 0, tip: "0".repeat(64), entries: [] });
  assert.equal(ledger.intent_outcome.ok, true, JSON.stringify(ledger.intent_outcome.errors));
  assert.equal(ledger.ok, true);
  release();
  const done = await slow;
  assert.equal(done.outcome && done.outcome.outcome, "ok");
  const after = await mod.verifyIntentOutcomes(mod.intentOutcomeReceipts(), { anchor: mod.intentOutcomeAnchor() });
  assert.equal(after.ok, true, JSON.stringify(after.errors));
}

async function doorTailRefusal() {
  resetIntentOutcomes();
  const handler = (await import("../src/index.js")).default.fetch;
  const call = async (body) => {
    const res = await handler(new Request("https://rt.example/v1/fraggate/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(withHttpConfirm("/v1/fraggate/call", body)),
    }), {});
    return res.json();
  };
  const key = "door-tail-0001";
  await call({ slug: "memory", op: "observe", confirm: true, idempotency_key: key, payload: { fact: "a" } });
  for (let i = 0; i < 30; i++) {
    await call({ slug: "memory", op: "observe", confirm: true, idempotency_key: "door-more-" + String(i).padStart(4, "0"), payload: { fact: "f" + i } });
  }
  const dup = await call({ slug: "memory", op: "observe", confirm: true, idempotency_key: key, payload: { fact: "a" } });
  assert.equal(dup.code, DUPLICATE_INTENT, JSON.stringify(dup).slice(0, 240));
  const before = intentOutcomeReceipts().length;
  await call({ slug: "memory", op: "observe", confirm: true, idempotency_key: "door-after-0001", payload: { fact: "after" } });
  const rows = intentOutcomeReceipts();
  assert.ok(rows.length > 20, String(rows.length) + " from " + before);
  assert.notEqual(rows[0].seq, 1);
  assert.notEqual(rows[0].prev_hash, "0".repeat(64));
  const checked = await verifyIntentOutcomes(rows, { anchor: intentOutcomeAnchor() });
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
  const ledger = await verifyLedger({ kind: "aziel-runtime.fraggate.ledger", seq: 0, tip: "0".repeat(64), entries: [] });
  assert.equal(ledger.intent_outcome.ok, true, JSON.stringify(ledger.intent_outcome.errors));
  assert.equal(ledger.ok, true);
}

function refusalOrphan(rows) {
  const intents = new Set(rows.filter((row) => row.type === "intent" && row.hash).map((row) => row.hash));
  return rows.find((row) => row.type === "refusal" && row.intent_hash && !intents.has(row.intent_hash)) || null;
}

async function nestedRefusal(mod) {
  async function sequence(laterFirst) {
    mod.resetIntentOutcomes();
    for (let i = 0; i < 30; i++) {
      assert.equal((await callOk(mod, "ppp-" + String(i).padStart(4, "0"), { i })).dispatched, true, "seed " + i);
    }
    const repeat = async (key, i) => mod.runSideEffectingCall({
      tool: "fraggate_call",
      args: { confirm: true, slug: "azmail", op: "send", idempotency_key: key, payload: { i } },
      dispatch: async () => ({ ok: true }),
    });
    const order = laterFirst ? [["ppp-0010", 10], ["ppp-0000", 0]] : [["ppp-0000", 0], ["ppp-0010", 10]];
    for (const [key, i] of order) {
      const dup = await repeat(key, i);
      assert.equal(dup.refusal && dup.refusal.code, "DUPLICATE-INTENT", key);
    }
    for (let i = 0; i < 4; i++) {
      assert.equal((await callOk(mod, "ppp-next-" + String(i).padStart(4, "0"), { i })).dispatched, true, "next " + i);
    }
    const rows = mod.intentOutcomeReceipts();
    assert.equal(refusalOrphan(rows), null, JSON.stringify(refusalOrphan(rows)));
    assert.equal(rows.some((row) => row.type === "refusal" && row.idempotency_key === "ppp-0010"), false);
    const checked = await mod.verifyIntentOutcomes(rows, { anchor: mod.intentOutcomeAnchor() });
    assert.equal(checked.ok, true, JSON.stringify(checked.errors));
    assert.equal(checked.errors.some((item) => item.error === "INTENT-LINK-BROKEN"), false);
    assert.notEqual(rows[0].seq, 1);
    assert.notEqual(rows[0].prev_hash, "0".repeat(64));
  }
  await sequence(false);
  await sequence(true);
}

async function emptyWindowAnchor(mod) {
  mod.resetIntentOutcomes();
  assert.equal((await callOk(mod, "empty-anchor-01", { n: 1 })).dispatched, true);
  for (let i = 0; i < 62; i++) {
    const dup = await mod.runSideEffectingCall({
      tool: "fraggate_call",
      args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "empty-anchor-01", payload: { n: 1 } },
    });
    assert.equal(dup.refusal && dup.refusal.code, "DUPLICATE-INTENT", "dup " + i);
  }
  assert.equal(mod.intentOutcomeReceipts().length, 64);
  const next = await callOk(mod, "empty-anchor-02", { n: 2 });
  assert.equal(next.dispatched, true, JSON.stringify(next).slice(0, 240));
  const rows = mod.intentOutcomeReceipts();
  const anchor = mod.intentOutcomeAnchor();
  assert.ok(rows.length > 0 && rows.length < 64);
  assert.equal(rows[0].prev_hash, anchor.prev_hash);
  assert.notEqual(rows[0].prev_hash, "0".repeat(64));
  assert.equal(rows[0].seq, anchor.seq + 1);
  assert.notEqual(rows[0].seq, 1);
  const checked = await mod.verifyIntentOutcomes(rows, { anchor });
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
}

async function doorNestedRefusal() {
  resetIntentOutcomes();
  const handler = (await import("../src/index.js")).default.fetch;
  const call = async (key, fact) => {
    const res = await handler(new Request("https://rt.example/v1/fraggate/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug: "memory", op: "observe", confirm: true, idempotency_key: key, payload: { fact } }),
    }), {});
    return res.json();
  };
  for (let i = 0; i < 30; i++) {
    await call("ppp-" + String(i).padStart(4, "0"), "f" + i);
  }
  const headDup = await call("ppp-0000", "f0");
  assert.equal(headDup.code, DUPLICATE_INTENT, JSON.stringify(headDup).slice(0, 240));
  const laterDup = await call("ppp-0010", "f10");
  assert.equal(laterDup.code, DUPLICATE_INTENT, JSON.stringify(laterDup).slice(0, 240));
  for (let i = 0; i < 4; i++) {
    await call("ppp-next-" + String(i).padStart(4, "0"), "n" + i);
  }
  const rows = intentOutcomeReceipts();
  assert.equal(refusalOrphan(rows), null, JSON.stringify(refusalOrphan(rows)));
  assert.equal(rows.some((row) => row.type === "refusal" && row.idempotency_key === "ppp-0010"), false);
  const checked = await verifyIntentOutcomes(rows, { anchor: intentOutcomeAnchor() });
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
  const ledger = await verifyLedger({ kind: "aziel-runtime.fraggate.ledger", seq: 0, tip: "0".repeat(64), entries: [] });
  assert.equal(ledger.intent_outcome.ok, true, JSON.stringify(ledger.intent_outcome.errors));
  assert.equal(ledger.ok, true);
}

async function overlapThenSequential(mod) {
  mod.resetIntentOutcomes();
  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  let aEntered = false;
  let bEntered = false;
  const first = mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "over-a-0001", payload: { n: 1 } },
    dispatch: async () => {
      aEntered = true;
      await hold;
      return { ok: true };
    },
  });
  while (!aEntered) await new Promise((resolve) => setTimeout(resolve, 5));
  const second = mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "over-b-0001", payload: { n: 2 } },
    dispatch: async () => {
      bEntered = true;
      return { ok: true };
    },
  });
  while (!bEntered) await new Promise((resolve) => setTimeout(resolve, 5));
  release();
  const [aDone, bDone] = await Promise.all([first, second]);
  assert.equal(aDone.dispatched, true);
  assert.equal(bDone.dispatched, true);
  const rows = mod.intentOutcomeReceipts();
  const aIntent = rows.find((row) => row.type === "intent" && row.idempotency_key === "over-a-0001");
  const aOutcome = rows.find((row) => row.type === "outcome" && row.intent_hash === aIntent.hash);
  assert.ok(rows.indexOf(aOutcome) > rows.indexOf(aIntent) + 1);
  let capped = 0;
  for (let i = 0; i < 40; i++) {
    const row = await callOk(mod, "over-seq-" + String(i).padStart(4, "0"), { i });
    if (row.code === "INTENT-CHAIN-CAP") capped += 1;
    else assert.equal(row.dispatched, true, "seq " + i + " " + JSON.stringify(row).slice(0, 180));
  }
  assert.equal(capped, 0);
  const checked = await mod.verifyIntentOutcomes(mod.intentOutcomeReceipts(), { anchor: mod.intentOutcomeAnchor() });
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
}

async function staleRefusalOrphan(mod) {
  mod.resetIntentOutcomes();
  const head = "stale-head-001";
  assert.equal((await callOk(mod, head, { n: 1 })).dispatched, true);
  for (let i = 0; i < 30; i++) {
    assert.equal((await callOk(mod, "stale-fill-" + String(i).padStart(4, "0"), { i })).dispatched, true);
  }
  const planted = await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: head, payload: { n: 1 } },
  });
  assert.equal(planted.refusal && planted.refusal.code, "DUPLICATE-INTENT");
  const dup = mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: head, payload: { n: 1 } },
    dispatch: async () => ({ ok: true }),
  });
  const neu = callOk(mod, "stale-next-0001", { n: 9 });
  const [dupRow, neuRow] = await Promise.all([dup, neu]);
  assert.equal(dupRow.refusal && dupRow.refusal.code, "DUPLICATE-INTENT");
  assert.equal(neuRow.dispatched, true, JSON.stringify(neuRow).slice(0, 200));
  const rows = mod.intentOutcomeReceipts();
  assert.equal(refusalOrphan(rows), null, JSON.stringify(refusalOrphan(rows)));
  const checked = await mod.verifyIntentOutcomes(rows, { anchor: mod.intentOutcomeAnchor() });
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
  assert.equal(checked.errors.some((item) => item.error === "INTENT-LINK-BROKEN"), false);
  const again = await callOk(mod, "stale-next-0002", { n: 8 });
  assert.notEqual(again.code, "INTENT-CHAIN-CAP");
  assert.equal(again.dispatched, true);
}

async function orphanHeadOutcome(mod) {
  mod.resetIntentOutcomes();
  await mod.sealOutcomeReceipt({
    tool: "fraggate_call",
    slug: "azmail",
    op: "send",
    idempotency_key: "orphan-outcome-01",
    binding_hash: "ab".repeat(32),
    intent_hash: "cd".repeat(32),
    outcome: "ok",
    at: new Date().toISOString(),
  });
  for (let i = 0; i < 62; i++) {
    await mod.sealIntentReceipt({
      tool: "memory_observe",
      slug: "memory",
      op: "observe",
      idempotency_key: "orphan-plant-" + String(i).padStart(2, "0"),
      binding_hash: "ef".repeat(32),
      at: new Date().toISOString(),
    });
  }
  const extra = await callOk(mod, "orphan-room-0001", { n: 1 });
  assert.equal(extra.dispatched, true);
  assert.equal(mod.intentOutcomeReceipts().some((row) => row.idempotency_key === "orphan-outcome-01"), false);
}

function relocate(text) {
  const core = new URL("../src/session-core.js", import.meta.url).href;
  const guard = new URL("../src/mcp-safeguard.js", import.meta.url).href;
  return text
    .replaceAll('from "./session-core.js"', `from ${JSON.stringify(core)}`)
    .replaceAll('from "./mcp-safeguard.js"', `from ${JSON.stringify(guard)}`);
}

{
  const isoDir = mkdtempSync(join(tmpdir(), "rib070-iso-"));
  const fileA = join(isoDir, "a.mjs");
  const fileB = join(isoDir, "b.mjs");
  writeFileSync(fileA, relocate(source));
  writeFileSync(fileB, relocate(source));
  const isoA = await import(pathToFileURL(fileA).href);
  const isoB = await import(pathToFileURL(fileB).href);
  const args = { confirm: true, slug: "azmail", op: "send", idempotency_key: "other-isolate-01", payload: { n: 1 } };
  let callsA = 0;
  let callsB = 0;
  const onA = await isoA.runSideEffectingCall({
    tool: "fraggate_call",
    args,
    dispatch: async () => {
      callsA += 1;
      return { ok: true };
    },
  });
  const onB = await isoB.runSideEffectingCall({
    tool: "fraggate_call",
    args,
    dispatch: async () => {
      callsB += 1;
      return { ok: true };
    },
  });
  assert.equal(onA.dispatched, true);
  assert.equal(onB.dispatched, true);
  assert.equal(callsA, 1);
  assert.equal(callsB, 1);
  isoA.resetIntentOutcomes();
  const restarted = await isoA.runSideEffectingCall({
    tool: "fraggate_call",
    args,
    dispatch: async () => {
      callsA += 1;
      return { ok: true };
    },
  });
  assert.equal(restarted.dispatched, true);
  assert.equal(callsA, 2);
  n += 1;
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

async function sameKeyLock(mod) {
  mod.resetIntentOutcomes();
  let entered = 0;
  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  const args = { confirm: true, slug: "azmail", op: "send", idempotency_key: "lock-key-01", payload: { n: 1 } };
  const call = () => mod.runSideEffectingCall({
    tool: "fraggate_call",
    args,
    dispatch: async () => {
      entered += 1;
      await hold;
      return { ok: true };
    },
  });
  const first = call();
  const second = call();
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(entered, 1, "second call dispatched beside the first");
  release();
  await Promise.all([first, second]);
  assert.equal(entered, 1);
}

async function brokenPrev(mod) {
  mod.resetIntentOutcomes();
  await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "prev-key-01", payload: { n: 1 } },
    dispatch: async () => ({ ok: true }),
  });
  const rows = mod.intentOutcomeReceipts().map((row) => ({ ...row }));
  rows[0].prev_hash = "ab".repeat(32);
  rows[0].hash = await mod.hashReceiptBody(rows[0]);
  const checked = await mod.verifyIntentOutcomes(rows);
  assert.equal(checked.ok, false);
  assert.equal(checked.errors.some((item) => item.error === "prev_hash_mismatch"), true);
}

async function status400(mod) {
  mod.resetIntentOutcomes();
  const ran = await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "http-400-key", payload: { n: 1 } },
    dispatch: async () => ({ status: 400, ok: true }),
  });
  assert.equal(ran.outcome.outcome, "failed");
}

async function bindingFields(mod) {
  mod.resetIntentOutcomes();
  await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "field-key-01", payload: { n: 1 } },
    dispatch: async () => ({ ok: true }),
  });
  const rows = mod.intentOutcomeReceipts().map((row) => ({ ...row }));
  const outcome = rows.find((row) => row.type === "outcome");
  outcome.slug = "vault";
  outcome.op = "delete_all";
  outcome.hash = await mod.hashReceiptBody(outcome);
  const checked = await mod.verifyIntentOutcomes(rows.map((row) => (row.seq === outcome.seq ? outcome : row)));
  assert.equal(checked.errors.some((item) => item.error === "BINDING-MISMATCH"), true);
}

async function payloadPins(mod) {
  mod.resetIntentOutcomes();
  let calls = 0;
  await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "pay-key-01", payload: { amount: 1 } },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  const other = await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "pay-key-01", payload: { amount: 2 } },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(calls, 1);
  assert.equal(other.refusal.code, "IDEMPOTENCY-BINDING");
}

async function capHolds(mod) {
  mod.resetIntentOutcomes();
  for (let i = 0; i < mod.INTENT_OUTCOME_CAP - 1; i++) {
    await mod.sealIntentReceipt({
      tool: "memory_observe",
      slug: "memory",
      op: "observe",
      idempotency_key: "plant-" + String(i).padStart(2, "0"),
      binding_hash: "ab".repeat(32),
      at: new Date().toISOString(),
    });
  }
  let calls = 0;
  const extra = await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "cap-key-01", payload: { n: 1 } },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(calls, 0);
  assert.equal(extra.dispatched, false);
  assert.equal(extra.appended, false);
  assert.equal(mod.intentOutcomeReceipts().length, mod.INTENT_OUTCOME_CAP - 1);
}

async function plantRows(mod, count, prefix) {
  for (let i = 0; i < count; i++) {
    await mod.sealIntentReceipt({
      tool: "memory_observe",
      slug: "memory",
      op: "observe",
      idempotency_key: prefix + String(i).padStart(2, "0"),
      binding_hash: "cd".repeat(32),
      at: new Date().toISOString(),
    });
  }
}

async function cap62Slow(mod) {
  mod.resetIntentOutcomes();
  await plantRows(mod, 62, "slow62-");
  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  let entered = false;
  const running = mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "slow62-key", payload: { n: 1 } },
    dispatch: async () => {
      entered = true;
      await hold;
      return { ok: true };
    },
  });
  while (!entered) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(mod.intentOutcomeReserved(), 1);
  assert.equal(mod.intentOutcomeReceipts().length, 63);
  let calls = 0;
  const dup = await mod.runSideEffectingCall({
    tool: "memory_observe",
    args: { confirm: true, idempotency_key: "slow62-00" },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(calls, 0);
  assert.equal(dup.dispatched, false);
  assert.equal(mod.intentOutcomeReceipts().length, 63);
  release();
  const done = await running;
  assert.equal(done.outcome && done.outcome.outcome, "ok");
  assert.equal(mod.intentOutcomeReserved(), 0);
}

async function cap61Concurrent(mod) {
  mod.resetIntentOutcomes();
  await plantRows(mod, 61, "cap61-");
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  let entered = 0;
  const call = (key) => mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: key, payload: { n: 1 } },
    dispatch: async () => {
      entered += 1;
      await gate;
      return { ok: true };
    },
  });
  const first = call("cap61-a-key");
  const second = call("cap61-b-key");
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(entered, 1);
  release();
  const done = await Promise.all([first, second]);
  assert.equal(done.filter((row) => row.dispatched).length, 1);
  assert.equal(entered, 1);
}

async function reserveReleased(mod) {
  mod.resetIntentOutcomes();
  await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "rel-key-01", payload: { n: 1 } },
    dispatch: async () => ({ ok: true }),
  });
  assert.equal(mod.intentOutcomeReserved(), 0);
  await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "rel-key-02", payload: { n: 2 } },
    dispatch: async () => {
      throw new Error("boom");
    },
  });
  assert.equal(mod.intentOutcomeReserved(), 0);
}

async function bindDimension(mod, field, first, second) {
  mod.resetIntentOutcomes();
  let calls = 0;
  await mod.runSideEffectingCall({
    tool: first.tool,
    args: first.args,
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  const other = await mod.runSideEffectingCall({
    tool: second.tool,
    args: second.args,
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(calls, 1, field);
  assert.equal(other.refusal && other.refusal.code, "IDEMPOTENCY-BINDING", field);
}

async function errorCode(mod) {
  mod.resetIntentOutcomes();
  const ran = await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "err-key-01", payload: { n: 1 } },
    dispatch: async () => {
      throw new Error("downstream refused");
    },
  });
  assert.equal(ran.outcome.call_code, "CALL-ERROR");
}

async function badKeyNoDispatch(mod) {
  mod.resetIntentOutcomes();
  let calls = 0;
  const bad = await mod.runSideEffectingCall({
    tool: "memory_observe",
    args: { confirm: true, idempotency_key: "x" },
    dispatch: async () => {
      calls += 1;
      return { ok: true };
    },
  });
  assert.equal(calls, 0);
  assert.equal(bad.dispatched, false);
  assert.equal(mod.intentOutcomeReceipts().length, 0);
}

async function sentNoAckCode(mod) {
  mod.resetIntentOutcomes();
  const ran = await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "nack-key-01", payload: { n: 1 } },
    dispatch: async () => ({ sent_no_ack: true }),
  });
  assert.equal(ran.outcome.outcome, "sent_no_ack");
  assert.equal(ran.outcome.call_code, "sent_no_ack");
}

async function chainLock(mod) {
  mod.resetIntentOutcomes();
  const count = 32;
  await Promise.all(Array.from({ length: count }, (_, i) => mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "chain-" + String(i).padStart(2, "0"), payload: { i } },
    dispatch: async () => ({ ok: true }),
  })));
  const rows = mod.intentOutcomeReceipts();
  const checked = await mod.verifyIntentOutcomes(rows, { anchor: mod.intentOutcomeAnchor() });
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
  assert.equal(new Set(rows.map((row) => row.seq)).size, rows.length);
}

async function seqStartsAtOne(mod) {
  mod.resetIntentOutcomes();
  const ran = await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "seq-key-01", payload: { n: 1 } },
    dispatch: async () => ({ ok: true }),
  });
  assert.equal(ran.intent.seq, 1);
  assert.equal(ran.outcome.seq, 2);
  const checked = await mod.verifyIntentOutcomes(mod.intentOutcomeReceipts());
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
}

async function seqGap(mod) {
  mod.resetIntentOutcomes();
  await mod.runSideEffectingCall({
    tool: "fraggate_call",
    args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "seq-key-02", payload: { n: 1 } },
    dispatch: async () => ({ ok: true }),
  });
  const rows = mod.intentOutcomeReceipts().map((row) => ({ ...row }));
  rows[1].seq = 99;
  rows[1].hash = await mod.hashReceiptBody(rows[1]);
  const checked = await mod.verifyIntentOutcomes(rows);
  assert.equal(checked.ok, false);
  assert.equal(checked.errors.some((item) => item.error === "seq_mismatch"), true);
}

const mutants = [
  { id: "reconcile-success-ignored", from: "if (report && report.success === true)", to: "if (report && report.success === false)", run: probe },
  { id: "reconcile-still-dispatches", from: 'return Object.freeze({ action: "reconcile", redispatch: false, code: null });', to: 'return Object.freeze({ action: "reconcile", redispatch: true, code: null });', run: probe },
  { id: "reconcile-step-skipped", from: 'if (prior && prior.outcome === "sent_no_ack")', to: 'if (false && prior && prior.outcome === "sent_no_ack")', run: probe },
  { id: "refusal-becomes-dispatch", from: 'return Object.freeze({ action: "refuse", redispatch: false, code: "DUPLICATE-INTENT" });', to: 'return Object.freeze({ action: "dispatch", redispatch: true, code: "DUPLICATE-INTENT" });', run: probe },
  { id: "refusal-gate-skipped", from: "if (prior && (prior.intent || outcome))", to: "if (false && prior && (prior.intent || outcome))", run: probe },
  { id: "M01 key gate", from: "return withKey(scopeKey(src.caller || null, parsed.key), () => runLocked(src));", to: "return runLocked(src);", run: sameKeyLock },
  { id: "M03 prev_hash", from: 'if (row.prev_hash !== prev) errors.push({ seq, error: "prev_hash_mismatch" });', to: 'if (false && row.prev_hash !== prev) errors.push({ seq, error: "prev_hash_mismatch" });', run: brokenPrev },
  { id: "M08 status>=400", from: 'layer.ok === false || layer.refused === true || (typeof layer.status === "number" && layer.status >= 400)', to: 'layer.ok === false || layer.refused === true || (typeof layer.status === "number" && layer.status > 400)', run: status400 },
  { id: "N3 payload binding", from: "args: args === undefined ? null : args", to: "args: null", run: payloadPins },
  { id: "M12 binding fields", from: "target.tool !== row.tool || target.slug !== row.slug || target.op !== row.op || ", to: "", run: bindingFields },
  { id: "M13 receipt cap", from: "if (slotsLeft() < (reuse ? 1 : 2)) return { phase: \"cap\" };", to: "if (false && slotsLeft() < (reuse ? 1 : 2)) return { phase: \"cap\" };", run: capHolds },
  { id: "A01 hold ignores reserve", from: "const hold = reserved - using;", to: "const hold = 0;", run: cap62Slow },
  { id: "A05 no reservation", from: "reserved += 1;", to: "reserved += 0;", run: cap61Concurrent },
  { id: "A06 reserve leaked", from: "releaseHold(opened);", to: "void opened;", run: reserveReleased },
  { id: "A12 binding drops op", from: "op: op || null,", to: "op: null,", run: (mod) => bindDimension(mod, "op", { tool: "fraggate_call", args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "op-key-01", payload: { n: 1 } } }, { tool: "fraggate_call", args: { confirm: true, slug: "azmail", op: "drop", idempotency_key: "op-key-01", payload: { n: 1 } } }) },
  { id: "A13 binding drops slug", from: "slug: slug || null,", to: "slug: null,", run: (mod) => bindDimension(mod, "slug", { tool: "fraggate_call", args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "slug-key-01", payload: { n: 1 } } }, { tool: "fraggate_call", args: { confirm: true, slug: "vault", op: "send", idempotency_key: "slug-key-01", payload: { n: 1 } } }) },
  { id: "A14 binding drops tool", from: "tool: tool || null,", to: "tool: null,", run: (mod) => bindDimension(mod, "tool", { tool: "fraggate_call", args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "tool-key-01", payload: { n: 1 } } }, { tool: "chainlock_append", args: { confirm: true, slug: "azmail", op: "send", idempotency_key: "tool-key-01", payload: { n: 1 } } }) },
  { id: "A26 error call_code", from: 'call_code: isTimeoutError(err) ? "ETIMEDOUT" : "CALL-ERROR"', to: 'call_code: isTimeoutError(err) ? "ETIMEDOUT" : null', run: errorCode },
  { id: "A27 bad-key cap path", from: "if (parsed.rejected) return badKeyResult();", to: "if (false && parsed.rejected) return badKeyResult();", run: badKeyNoDispatch },
  { id: "A28 sent_no_ack code", from: 'call_code: call_code || "sent_no_ack"', to: "call_code: call_code", run: sentNoAckCode },
  { id: "M15 chain lock", from: "const run = chainLock.then(fn, fn);\n  chainLock = run.then(() => {}, () => {});\n  return run;", to: "return Promise.resolve().then(fn);", run: chainLock },
  { id: "M17 seq", from: "const seq = (receipts.length ? receipts[receipts.length - 1].seq : windowAnchor.seq) + 1;", to: "const seq = (receipts.length ? receipts[receipts.length - 1].seq : windowAnchor.seq);", run: seqStartsAtOne },
  { id: "M19 seq", from: 'if (row.seq !== origin + i) errors.push({ seq, error: "seq_mismatch" });', to: 'if (false && row.seq !== origin + i) errors.push({ seq, error: "seq_mismatch" });', run: seqGap },
  { id: "X05 later refusal", from: 'if (receipts[i].type === "refusal" && receipts[i].intent_hash === head.hash) lastCite = i;', to: 'if (false && receipts[i].type === "refusal" && receipts[i].intent_hash === head.hash) lastCite = i;', run: laterRefusal },
  { id: "X06 in-flight blocks prefix", from: "if (intentIsInFlight(row)) return 0;\n      if (row.type === \"intent\") {\n        const at = outcomeIndex(row.hash, i + 1);\n        if (at < 0) return 0;", to: "if (row.type === \"intent\") {\n        const at = outcomeIndex(row.hash, i + 1);\n        if (false && at < 0) return 0;", run: inFlightBlocksRefusal },
  { id: "X08 orphan head outcome", from: 'if (head.type === "outcome") return 1;', to: 'if (false && head.type === "outcome") return 1;', run: orphanHeadOutcome },
  { id: "X09 nested refusal", from: 'if (row.type === "refusal" && inside.has(row.intent_hash))', to: 'if (false && row.type === "refusal" && inside.has(row.intent_hash))', run: nestedRefusal },
  { id: "T07 empty anchor", from: "const prev = receipts.length ? receipts[receipts.length - 1].hash : windowAnchor.prev_hash;", to: "const prev = receipts.length ? receipts[receipts.length - 1].hash : ZERO_HASH;", run: emptyWindowAnchor },
];

const dir = mkdtempSync(join(tmpdir(), "rib070-mutants-"));
const cleanName = join(dir, "clean.mjs");
writeFileSync(cleanName, relocate(source));
const clean = await import(pathToFileURL(cleanName).href);
for (const mutant of mutants) await mutant.run(clean);
n += 1;

const killed = [];
const survived = [];
for (const mutant of mutants) {
  assert.equal(source.includes(mutant.from), true, mutant.id);
  const next = source.replace(mutant.from, mutant.to);
  assert.notEqual(next, source, mutant.id);
  const file = join(dir, mutant.id.replace(/[^a-z0-9]+/gi, "-") + ".mjs");
  writeFileSync(file, relocate(next));
  const mod = await import(pathToFileURL(file).href);
  try {
    await mutant.run(mod);
    survived.push(mutant.id);
  } catch {
    killed.push(mutant.id);
  }
}
assert.deepEqual(survived, []);
assert.equal(killed.length, mutants.length);
n += 1;

const bundleDigest = readFileSync(new URL("../src/build-bundle-digest.js", import.meta.url), "utf8").match(/"([a-f0-9]{64})"/)[1];
console.log(`verify-intent-outcome: ${n} checks ok (RIB-070 / AZRT-INTENT-OUTCOME-1.0; hash-linked; unkeyed hash; in memory; not LIVE)`);
console.log("mutant table:");
for (const id of killed) console.log(`  ${id}\tkilled`);
for (const id of survived) console.log(`  ${id}\tsurvived`);
console.log(`mutants: ${killed.length} killed, ${survived.length} survived`);
console.log(`test:suite digest ${suiteDigest} scripts ${scripts.length}`);
console.log(`bundle digest ${bundleDigest}`);
