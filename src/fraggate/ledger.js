/**
 * FragGate ask/refuse ledger — TemporalLock-shaped hash chain.
 * Serialized writer: seq/tip assigned and committed before ack.
 * Worker deploy uses CHAINLOCK Durable Object (chain name "fraggate").
 * In-process queue alone does not serialize cross-isolate writes.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 * SPDX-License-Identifier: Apache-2.0
 */

import { AsyncLocalStorage } from "node:async_hooks";
import { canonicalize, sha256Hex, ZERO_HASH } from "../session-core.js";
import { assertWithinDeadline } from "../request-limits.js";
import { resetAttemptIndex } from "../receipt-attempt.js";
import { anchorRefNow } from "../anchor.js";
import { callMetaLedgerFields } from "../receipt-guard.js";
import { checkServerDrift } from "../server-provenance.js";
import { checkModelVersion } from "../model-provenance.js";
import { intentOutcomeAnchor, intentOutcomeReceipts, verifyIntentOutcomes } from "../intent-outcome.js";
import { latticeDocumentHash, latticeTips, planLattice } from "../dual-lattice.js";

export const LEDGER_KIND = "aziel-runtime.fraggate.ledger";
export const LEDGER_CAP = 64;
export const LEDGER_CHAIN = "fraggate";

const ledgerAls = new AsyncLocalStorage();
const isolateEntries = new Map();
let isolateSeq = 0;
let isolateTip = ZERO_HASH;
let isolateWrite = Promise.resolve();
let isolateLedger = emptyLedger();

export function emptyLedger() {
  return {
    kind: LEDGER_KIND,
    seq: 0,
    tip: ZERO_HASH,
    entries: [],
  };
}

export function runWithLedgerStore(store, fn) {
  return ledgerAls.run({ store }, fn);
}

export function boundLedgerStore() {
  const ctx = ledgerAls.getStore();
  return ctx && ctx.store ? ctx.store : null;
}

function viewFromEntries(entryMap, seq, tip) {
  const entries = [...entryMap.entries()]
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([, e]) => e)
    .slice(-LEDGER_CAP);
  const last = entries.length ? entries[entries.length - 1] : null;
  return {
    kind: LEDGER_KIND,
    seq: last ? last.seq : seq,
    tip: last ? last.hash : tip,
    entries,
  };
}

function refreshIsolateView() {
  isolateLedger = viewFromEntries(isolateEntries, isolateSeq, isolateTip);
  return isolateLedger;
}

export function resetLedger() {
  isolateEntries.clear();
  isolateSeq = 0;
  isolateTip = ZERO_HASH;
  isolateLedger = emptyLedger();
  resetAttemptIndex();
  return isolateLedger;
}

export function currentLedger() {
  return isolateLedger;
}

export function ledgerTipView(ledger = isolateLedger) {
  const last = ledger.entries.length ? ledger.entries[ledger.entries.length - 1] : null;
  return {
    kind: LEDGER_KIND,
    seq: ledger.seq,
    tip: ledger.tip,
    asked: last ? last.asked : null,
    refused: last ? last.refused : null,
    code: last ? last.code : null,
    name: last ? last.name : null,
    op: last ? last.op : null,
    prev: last ? last.prev : ZERO_HASH,
    prev_role: "call-order",
    prev_is_retry_parent: false,
    hash: last ? last.hash : ZERO_HASH,
    // RIB-039 (read-only): which server answered the tip call; null when the row carries none.
    server_path: last && last.server_path != null ? last.server_path : null,
    server_hash: last && last.server_hash != null ? last.server_hash : null,
    server_reason: last && last.server_reason != null ? last.server_reason : null,
    server_basis: last && last.server_basis != null ? last.server_basis : null,
    server_tool: last && last.server_tool != null ? last.server_tool : null,
    ...(last && last.requested_alias != null
      ? {
          requested_alias: last.requested_alias,
          model_id: last.model_id ?? null,
          model_version: last.model_version ?? null,
          ...(last.model_basis ? { model_basis: last.model_basis } : {}),
          ...(last.model_finding ? { model_finding: last.model_finding } : {}),
        }
      : {}),
    window_cap: LEDGER_CAP,
    ephemeral_window: true,
    memory_store_is_durable: false,
  };
}

function isLedgerSnapshot(value) {
  return Boolean(value && value.kind === LEDGER_KIND && Array.isArray(value.entries));
}

function isAppendOpts(value) {
  return Boolean(
    value &&
      typeof value === "object" &&
      (value.store || value.env || value.idempotency_key || value.idemp || value.caller),
  );
}

/**
 * LEDGER-LATTICE-1.0: a FragGate ledger row joins the dual hash lattice when the writer
 * hands over the chain's lattice tips. Document = the call facts without seq/prev/time,
 * like ChainLock stamps. The lattice sits inside the hashed body, so the row hash covers it.
 * Rows written before this carry no lattice and keep their old hashes.
 */
export async function ledgerDocumentHash(record) {
  return latticeDocumentHash({
    kind: LEDGER_KIND,
    asked: Boolean(record && record.asked),
    refused: Boolean(record && record.refused),
    code: record && record.code ? String(record.code) : null,
    name: record && record.name ? String(record.name) : null,
    op: record && record.op ? String(record.op) : null,
    gate: record && record.gate ? String(record.gate) : null,
  });
}

export async function composeLedgerEntry(record, { seq, prev, latticeTips = null }) {
  const body = {
    kind: LEDGER_KIND,
    seq,
    prev,
    asked: Boolean(record && record.asked),
    refused: Boolean(record && record.refused),
    code: record && record.code ? String(record.code) : null,
    name: record && record.name ? String(record.name) : null,
    op: record && record.op ? String(record.op) : null,
    gate: record && record.gate ? String(record.gate) : null,
    at: (record && record.at) || new Date().toISOString(),
  };
  // Additive optional fields (2.0 additive-only): absent on old rows, so old hashes are unchanged.
  for (const key of ["anchor", "goal_key", "context_hash", "node_ids", "schema_hash", "server_path", "server_hash", "server_reason", "server_basis", "server_tool", "requested_alias", "model_id", "model_version", "model_basis", "model_finding", "risk_tier", "cost_incurring", "harness_fingerprint", "harness_stored", "harness_label", "mcp_pin_receipt", "scope_coverage", "skill_revision", "skill_hash", "effective_scopes_hash", "authz_decision", "session_binding_digest", "agent_id", "grantor_id", "grant_snapshot_hash"]) {
    if (record && record[key] != null) body[key] = record[key];
  }
  if (latticeTips) {
    body.lattice = await planLattice({ document_hash: await ledgerDocumentHash(record), tips: latticeTips });
  }
  const hash = await sha256Hex(canonicalize(body));
  return { ...body, hash };
}

async function appendToSnapshot(record, ledger) {
  assertWithinDeadline();
  const seq = ledger.seq + 1;
  // LEDGER-LATTICE-1.0: every writer path carries the dual lattice, not just the DO.
  const lt = latticeTips(ledger.entries || []);
  const entry = await composeLedgerEntry(record, { seq, prev: ledger.tip, latticeTips: { primary: lt.primary, secondary: lt.secondary } });
  const next = {
    kind: LEDGER_KIND,
    seq,
    tip: entry.hash,
    entries: [...ledger.entries, entry].slice(-LEDGER_CAP),
  };
  return { ledger: next, tip: ledgerTipView(next) };
}

async function hydrateFromStore(store) {
  if (!store) return refreshIsolateView();
  let rows = [];
  if (typeof store.loadRecords === "function") {
    rows = await store.loadRecords(LEDGER_CHAIN);
  } else if (typeof store.get === "function") {
    const { parseJsonl } = await import("../chainlock/store.js");
    rows = parseJsonl(await store.get(`chains/${LEDGER_CHAIN}`));
  }
  isolateEntries.clear();
  for (const row of rows || []) {
    if (row && row.seq) isolateEntries.set(row.seq, row);
  }
  const last = rows && rows.length ? rows[rows.length - 1] : null;
  isolateSeq = last ? last.seq : 0;
  isolateTip = last ? last.hash : ZERO_HASH;
  return refreshIsolateView();
}

export async function loadLedger(store) {
  return hydrateFromStore(store);
}

function serialized(fn) {
  const run = isolateWrite.then(fn, fn);
  isolateWrite = run.then(
    () => {},
    () => {},
  );
  return run;
}

async function appendOnStore(record, store, idempotencyKey, caller) {
  assertWithinDeadline();
  const ack = await store.appendAtomic(
    {
      kind: "ledger",
      chain: LEDGER_CHAIN,
      caller: caller || "",
      idempotencyKey,
      genesis: ZERO_HASH,
      input: record,
    },
    async ({ prev, seq, rows }) => {
      const lt = latticeTips(rows || []);
      return composeLedgerEntry(record, { seq: seq + 1, prev: prev || ZERO_HASH, latticeTips: { primary: lt.primary, secondary: lt.secondary } });
    },
  );
  if (!ack || !ack.ok) {
    return { ledger: currentLedger(), tip: ledgerTipView(currentLedger()), refuse: ack && ack.refuse };
  }
  const ledger = await hydrateFromStore(store);
  return {
    ledger,
    tip: ledgerTipView(ledger),
    replayed: Boolean(ack.replayed),
  };
}

async function appendIsolate(record, idempotencyKey) {
  if (idempotencyKey) {
    for (const entry of isolateEntries.values()) {
      if (entry && entry.idemp === idempotencyKey) {
        const ledger = refreshIsolateView();
        return { ledger, tip: ledgerTipView(ledger), replayed: true };
      }
    }
  }
  const seq = isolateSeq + 1;
  const prev = isolateTip;
  const lt = latticeTips([...isolateEntries.values()].sort((a, b) => a.seq - b.seq));
  const entry = await composeLedgerEntry(record, { seq, prev, latticeTips: { primary: lt.primary, secondary: lt.secondary } });
  if (idempotencyKey) entry.idemp = idempotencyKey;
  isolateEntries.set(seq, entry);
  isolateSeq = seq;
  isolateTip = entry.hash;
  const next = refreshIsolateView();
  return { ledger: next, tip: ledgerTipView(next), replayed: false };
}

/**
 * Append one asked-vs-refused record. Returns { ledger, tip }.
 * Sequence and tip are assigned inside the serialized writer and committed
 * before this function acknowledges the event.
 */
export async function appendLedger(record, second = isolateLedger) {
  if (record && typeof record === "object" && record.anchor == null) {
    // AZRT-ANCHOR-1.0: newest verified witness statement this isolate knows (null = no field).
    const anchor = anchorRefNow();
    if (anchor) record = { ...record, anchor };
  }
  if (record && typeof record === "object") {
    // AZRT-GOAL-LINK-1.0 / AZRT-CONTEXT-HASH-1.0 / AZRT-SCHEMA-PIN-1.0: current call's additive fields.
    const meta = callMetaLedgerFields();
    for (const [k, v] of Object.entries(meta)) if (record[k] == null) record = { ...record, [k]: v };
    record = { ...record };
    const { stripCaseVariantExtras } = await import("../harness-fingerprint.js");
    stripCaseVariantExtras(record);
    // RIB-071: stamp only when this isolate has registered inputs. A caller field is dropped.
    // composeLedgerEntry stays additive: a record without the field keeps its old hash.
    // model_id on the fingerprint is the harness self-report, not this record's model_id.
    const { attachHarnessFingerprint } = await import("../harness-fingerprint.js");
    const stamped = { ...record };
    delete stamped.harness_fingerprint;
    delete stamped.harness_stored;
    delete stamped.harness_label;
    await attachHarnessFingerprint(stamped, { harness_version: null });
    record = stamped;
    // RIB-076: stamp scope_coverage only from the current audit/check call's declaration.
    // A caller-planted record field is dropped. Rows without it keep their old hash.
    delete record.scope_coverage;
    const { currentScopeCoverage } = await import("../scope-coverage.js");
    const coverage = currentScopeCoverage();
    if (coverage) record.scope_coverage = coverage;
    // RIB-059 / RIB-078: stamp the current call snapshot. Caller-planted fields are dropped.
    delete record.skill_revision;
    delete record.skill_hash;
    delete record.effective_scopes_hash;
    delete record.authz_decision;
    delete record.session_binding_digest;
    delete record.agent_id;
    delete record.grantor_id;
    delete record.grant_snapshot_hash;
    const { currentAuthzSnapshot, authzReceiptFields } = await import("../authz-snapshot.js");
    const authz = authzReceiptFields(currentAuthzSnapshot());
    if (authz.skill_hash) Object.assign(record, authz);
    const { currentDelegatedBinding, delegatedReceiptFields } = await import("../delegated-sid.js");
    const binding = delegatedReceiptFields(currentDelegatedBinding());
    if (binding.session_binding_digest || binding.agent_id) Object.assign(record, binding);
  }
  if (isLedgerSnapshot(second) && second !== isolateLedger) {
    return appendToSnapshot(record, second);
  }
  const opts = isAppendOpts(second) ? second : {};
  const store = opts.store || boundLedgerStore();
  const idempotencyKey = String(
    (record && (record.idempotency_key || record.idemp || record.id)) ||
      opts.idempotency_key ||
      opts.idemp ||
      "",
  ).trim();
  const caller = String((record && record.caller) || opts.caller || "").trim();
  return serialized(() => {
    if (store && typeof store.appendAtomic === "function") {
      return appendOnStore(record, store, idempotencyKey || null, caller);
    }
    return appendIsolate(record, idempotencyKey || null);
  });
}

export async function verifyLedger(ledger = isolateLedger) {
  const rows = ledger && Array.isArray(ledger.entries) ? ledger.entries : [];
  const breaks = [];
  let prev = rows.length ? rows[0].prev : ZERO_HASH;
  for (let i = 0; i < rows.length; i++) {
    const entry = rows[i];
    if (!entry || !entry.hash) {
      breaks.push({ seq: i + 1, reason: "unreadable" });
      break;
    }
    if (entry.prev !== prev) {
      breaks.push({ seq: entry.seq, reason: "broken-prev", expected: prev, got: entry.prev });
      break;
    }
    const { hash, idemp, ...body } = entry;
    const recomputed = await sha256Hex(canonicalize(body));
    if (recomputed !== hash) {
      breaks.push({ seq: entry.seq, reason: "hash-miss" });
      break;
    }
    prev = hash;
  }
  // RIB-039: per-tool server path/hash drift over call rows (fail closed on missing after present).
  const server_drift = checkServerDrift(rows);
  // RIB-068: version change under one requested alias. Rows with no model fields are skipped.
  const model_provenance = await checkModelVersion(rows);
  // RIB-070: intent with no linked outcome after the timeout window. An empty chain does not fail this ledger.
  const intent_outcome = await verifyIntentOutcomes(intentOutcomeReceipts(), { anchor: intentOutcomeAnchor() });
  // RIB-071: recomputes the harness fingerprint when the prompt or schema was stored.
  const { checkHarnessFingerprints, harnessAdvisorySummary } = await import("../harness-fingerprint.js");
  const harness_fingerprint = await checkHarnessFingerprints(rows);
  const harness_summary = harnessAdvisorySummary(harness_fingerprint);
  // RIB-076: a passing audit/check row with vacuous coverage is flagged. Rows without scope_coverage are skipped.
  const { checkScopeCoverage } = await import("../scope-coverage.js");
  const scope_coverage = checkScopeCoverage(rows, { kind: "ledger" });
  const { checkAuthzSnapshot } = await import("../authz-snapshot.js");
  const authz_snapshot = checkAuthzSnapshot(rows);
  const { checkDelegatedReceipts } = await import("../delegated-sid.js");
  const delegated_sid = checkDelegatedReceipts(rows);
  return {
    ok: breaks.length === 0 && server_drift.ok !== false && model_provenance.ok !== false && intent_outcome.ok !== false && harness_fingerprint.ok !== false && scope_coverage.ok !== false && authz_snapshot.ok !== false && delegated_sid.ok !== false,
    server_drift_status: server_drift.status,
    server_drift_note: server_drift.note,
    breaks,
    n: rows.length,
    server_drift,
    model_provenance_status: model_provenance.status,
    model_provenance_note: model_provenance.note,
    model_provenance,
    intent_outcome_status: intent_outcome.status,
    intent_outcome_note: intent_outcome.note,
    intent_outcome,
    harness_fingerprint,
    ...harness_summary,
    scope_coverage_status: scope_coverage.status,
    scope_coverage,
    authz_snapshot,
    delegated_sid,
  };
}
