/**
 * Receipt guard: AZRT-REFUSAL-RECEIPT-1.0 (RIB-018), AZRT-GOAL-LINK-1.0 (@asmirkn x2),
 * AZRT-SCHEMA-PIN-1.0 (RIB-019), AZRT-CONTEXT-HASH-1.0 (RIB-020).
 *
 * - Every policy refusal at the MCP door (MCP-CONFIRM-REQUIRED, FG-*, MESH-*, SCHEMA-DRIFT, ...)
 *   mints its own sealed stamp on the internal ChainLock chain "refusals" (dual lattice, DO,
 *   append-only). The refuse envelope is unchanged except for an added `refusal_receipt`.
 * - A goal key (caller `goal_id`, else derived from the MCP session id) leaves a pointer; the next
 *   action on that goal through ANY tool is sealed as a `follow` stamp that names the refusal, and a
 *   repeated refusal names the one before it. Retries chain to the refusal, not to the call shape.
 * - schema_hash pins the tools/list schema; a caller pin that no longer matches refuses SCHEMA-DRIFT.
 * - context_hash / node_ids seal what the agent says it read and which nodes were involved.
 *
 * Additive only: no existing refuse code, field or hash input changes. Fail-soft on the receipt
 * write (a refusal never turns into success); the envelope reports `refusal_receipt.sealed:false`.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 * SPDX-License-Identifier: Apache-2.0
 */

import { AsyncLocalStorage } from "node:async_hooks";
import { canonicalize, sha256Hex } from "./session-core.js";
import { isForgedTaintKey, normalizeTaintKey } from "./run-observability.js";

export const REFUSAL_SPEC = "AZRT-REFUSAL-RECEIPT-1.0";
export const GOAL_SPEC = "AZRT-GOAL-LINK-1.0";
export const SCHEMA_PIN_SPEC = "AZRT-SCHEMA-PIN-1.0";
export const CONTEXT_SPEC = "AZRT-CONTEXT-HASH-1.0";
export const REFUSAL_CHAIN = "refusals";
export const SCHEMA_DRIFT = "SCHEMA-DRIFT";
export const GOAL_TTL_MS = 60 * 60 * 1000;
export const CONTEXT_REFS_MAX = 64;
export const CONTEXT_REF_BYTES = 512;
export const NODE_IDS_MAX = 8;
export const SELF_NODE = "aziel-runtime";
const GOAL_RE = /^[A-Za-z0-9._:-]{1,80}$/;
const NODE_RE = /^[a-z0-9._-]{1,80}$/;
const HEX64 = /^[a-f0-9]{64}$/;

/** Arg names this layer reads; FragGate strips them from engine payloads. */
export const GUARD_ARG_KEYS = Object.freeze(["goal_id", "context_refs", "context_hash", "node_ids", "schema_hash"]);

const metaAls = new AsyncLocalStorage();
let schemaHashNow = null;

/** Set once per isolate by the Worker from the live tools/list. */
export function setCurrentSchemaHash(h) {
  if (typeof h === "string" && HEX64.test(h)) schemaHashNow = h;
}

export function currentSchemaHash() {
  return schemaHashNow;
}

export const EXPECT_SPEC = "AZRT-EXPECT-SPEC-1.0";
export const EXPECT_BYTES = 2048;
const UTF8_ENC = new TextEncoder();
const utf8Bytes = (s) => UTF8_ENC.encode(String(s)).byteLength;

/**
 * RIB-013: expected-state spec + verdict criteria sealed into the open receipt (stamp #1) before
 * anything runs. Returns null when absent, {ok:false} when malformed (refused, nothing opened).
 */
export async function expectSpecOf(raw) {
  if (raw == null) return null;
  const bad = (message) => ({ ok: false, code: "EXPECT-SPEC-INVALID", spec: EXPECT_SPEC, message, executed: false });
  if (typeof raw !== "object" || Array.isArray(raw)) return bad("expect must be an object { spec, verdict_criteria }.");
  if (raw.spec == null || raw.verdict_criteria == null) return bad("expect needs both spec (expected state) and verdict_criteria.");
  if (raw.checkpoints !== undefined || (raw.spec && typeof raw.spec === "object" && raw.spec.checkpoints !== undefined)) {
    const { checkpointDeclError } = await import("./trajectory.js");
    if (raw.checkpoints !== undefined) {
      const decl = checkpointDeclError(raw.checkpoints);
      if (decl) return bad(decl);
    }
    if (raw.spec && typeof raw.spec === "object" && raw.spec.checkpoints !== undefined) {
      const nested = checkpointDeclError(raw.spec.checkpoints);
      if (nested) return bad(nested);
    }
  }
  let text;
  try {
    text = canonicalize({ spec: raw.spec, verdict_criteria: raw.verdict_criteria, ...(raw.world_version != null ? { world_version: raw.world_version } : {}), ...(Array.isArray(raw.checkpoints) ? { checkpoints: raw.checkpoints } : {}) });
  } catch {
    return bad("expect must be plain JSON.");
  }
  if (!text || utf8Bytes(text) > EXPECT_BYTES) return bad(`expect must be at most ${EXPECT_BYTES} bytes as canonical JSON.`);
  const expect = JSON.parse(text);
  return { ok: true, expect, expect_hash: await sha256Hex(canonicalize({ spec: EXPECT_SPEC, expect })) };
}

/** Close-time verdict against the sealed criteria (caller's claim, sealed; not computed by the runtime). */
export function verdictOf(raw) {
  if (raw == null) return null;
  const bad = (message) => ({ ok: false, code: "EXPECT-VERDICT-INVALID", spec: EXPECT_SPEC, message });
  if (typeof raw !== "object" || Array.isArray(raw) || typeof raw.pass !== "boolean") return bad("verdict must be { pass: boolean, notes?: string }.");
  const notes = raw.notes == null ? null : String(raw.notes).slice(0, 500);
  return { ok: true, verdict: { spec: EXPECT_SPEC, pass: raw.pass, notes, claimed_by: "caller", computed_by_runtime: false } };
}

export function runWithCallMeta(meta, fn) {
  return metaAls.run(meta || {}, fn);
}

/** Additive ledger fields for the current call (goal_key, context_hash, node_ids, schema_hash). */
export function callMetaLedgerFields() {
  const m = metaAls.getStore();
  if (!m) return {};
  const out = {};
  if (m.goal_key) out.goal_key = m.goal_key;
  if (m.context && m.context.context_hash) {
    out.context_hash = m.context.context_hash;
    out.node_ids = m.context.node_ids;
  }
  if (m.schema_hash) out.schema_hash = m.schema_hash;
  return out;
}

export async function goalKeyOf(args, request) {
  const raw = args && typeof args.goal_id === "string" ? args.goal_id.trim() : "";
  // RIB-018 follow-up: the caller's goal_id never lands on the permanent chain as text. The key is
  // goal:<sha256(goal_id) hex[:16]>; the same goal_id always gives the same key, so links still resolve.
  if (raw && GOAL_RE.test(raw)) return { key: "goal:" + (await sha256Hex(raw)).slice(0, 16), source: "caller" };
  const sid = request && request.headers ? String(request.headers.get("mcp-session-id") || "").trim() : "";
  if (sid) return { key: "mcp:" + (await sha256Hex("mcp-session:" + sid)).slice(0, 32), source: "mcp-session" };
  return null;
}

export function badGoalId(args) {
  const raw = args && args.goal_id;
  if (raw == null) return null;
  return typeof raw === "string" && GOAL_RE.test(raw.trim()) ? null : "goal_id must be 1-80 chars of [A-Za-z0-9._:-].";
}

/** RIB-020: hash of what the agent read + node ids. Null when the caller sent nothing. */
export async function contextOf(args) {
  const src = args && typeof args === "object" ? args : {};
  let refs = null;
  if (Array.isArray(src.context_refs)) {
    refs = [...new Set(src.context_refs.filter((r) => typeof r === "string" && r.length && utf8Bytes(r) <= CONTEXT_REF_BYTES))].sort().slice(0, CONTEXT_REFS_MAX);
  }
  const given = typeof src.context_hash === "string" && HEX64.test(src.context_hash) ? src.context_hash : null;
  if (!refs?.length && !given) return null;
  const nodes = Array.isArray(src.node_ids) ? src.node_ids.filter((n) => typeof n === "string" && NODE_RE.test(n)).slice(0, NODE_IDS_MAX) : [];
  const node_ids = [...new Set([SELF_NODE, ...nodes])];
  const context_hash = refs?.length ? await sha256Hex(canonicalize({ spec: CONTEXT_SPEC, refs })) : given;
  return { spec: CONTEXT_SPEC, context_hash, context_n: refs ? refs.length : null, source: refs?.length ? "refs" : "caller-hash", node_ids };
}

export async function schemaHashOf(tools) {
  return sha256Hex(canonicalize({ spec: SCHEMA_PIN_SPEC, tools }));
}

/** RIB-019: a caller pin that no longer matches the live tools/list schema. */
export function schemaDrift(args, current) {
  const pin = args && typeof args.schema_hash === "string" ? args.schema_hash.trim().toLowerCase() : "";
  if (!pin) return null;
  if (pin === current) return null;
  return {
    ok: false,
    code: SCHEMA_DRIFT,
    door: "fraggate",
    spec: SCHEMA_PIN_SPEC,
    message: "The tools/list schema changed since you pinned it. Nothing ran. Re-read tools/list, check the tool you meant still means the same thing, then retry with the new schema_hash.",
    pinned_schema_hash: HEX64.test(pin) ? pin : null,
    current_schema_hash: current,
    result: null,
    executed: false,
  };
}

function argsDigestSource(args) {
  const out = {};
  for (const [k, v] of Object.entries(args && typeof args === "object" ? args : {})) {
    if (k === "confirm" || k === "dry_run") continue;
    out[k] = v;
  }
  return out;
}

export async function argsDigest(args) {
  try {
    return await sha256Hex(canonicalize(argsDigestSource(args)));
  } catch {
    return null;
  }
}

/** Parse the envelope a tool call returned (object or JSON text). */
export function envelopeOf(out) {
  if (out && out.envelope && typeof out.envelope === "object") return out.envelope;
  if (out && typeof out.text === "string") {
    try {
      const parsed = JSON.parse(out.text);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
}

/** A policy refusal: ok:false with a stable refuse code (not a transport error, not a crash). */
export function refusalCodeOf(env, out = null) {
  if (!env) return null;
  const failed = env.ok === false || Number(env.status) >= 400 || Number(out && out.status) >= 400;
  if (!failed) return null;
  const code = typeof env.code === "string" ? env.code : null;
  if (!code || code === "FG-OK" || code === "FG-DNS" || code === "FG-NET") return null;
  return /^[A-Z0-9][A-Z0-9-]{1,63}$/.test(code) ? code : null;
}

async function goalPointer(store, key) {
  if (!store || !key) return null;
  if (typeof store.goalPointer === "function") {
    const got = await store.goalPointer(REFUSAL_CHAIN, key);
    return got && got.pointer ? got.pointer : null;
  }
  // In-memory / KV fallback (tests): scan the chain for the newest stamp with this goal key.
  const { loadChain } = await import("./chainlock/ops.js");
  const rows = await loadChain(store, REFUSAL_CHAIN);
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (r && r.goal_key === key && (r.k === "refusal" || r.k === "follow")) return { seq: i + 1, h: r.stamp_sha256, k: r.k, t: r.t, open: r.k === "refusal" };
  }
  return null;
}

export async function openRefusalFor(store, key, now = Date.now()) {
  const p = await goalPointer(store, key);
  if (!p || !p.h) return null;
  const age = now - Date.parse(p.t || 0);
  if (!(age >= 0 && age <= GOAL_TTL_MS)) return null;
  return p;
}

function clipText(s, n) {
  const t = String(s || "");
  return t.length > n ? t.slice(0, n) : t;
}

async function appendInternal(store, input) {
  const { append } = await import("./chainlock/ops.js");
  return append(store, input, { internal: true });
}

/** RIB-018 follow-up: caller node ids are stored hashed on refusal-chain stamps (SELF_NODE stays literal). */
export async function boundedNodeIds(ids) {
  if (!Array.isArray(ids)) return ids;
  const out = [];
  for (const n of ids) out.push(n === SELF_NODE ? n : "n:" + (await sha256Hex(String(n))).slice(0, 16));
  return out;
}

/** RIB-018 follow-up: per-isolate cap on MCP/FragGate-door refusal seals (the REST doors cap per door). */
export const MCP_SEAL_CAP_PER_MIN = 60;
const mcpCap = { minute: -1, n: 0 };
/**
 * RIB-018 follow-up 2: per-isolate "class full until the end of this minute" memo, keyed by the writer's
 * cap_class (rest / mcp / peer / rollup). Set only when the writer says a share (or the 609 total) is spent; while
 * set, refusals of that class short-circuit to rate_limited without a round trip to the writer DO.
 */
const classFull = { minute: -1, set: new Set() };
export function _resetRefusalClassFull() { classFull.minute = -1; classFull.set = new Set(); }
function classIsFull(cls, minute) { return classFull.minute === minute && classFull.set.has(cls); }
function markClassFull(out) {
  if (!out || out.refuse !== "refusal-cap" || (out.cap_limit !== "class" && out.cap_limit !== "total")) return;
  const minute = Number(out.cap_minute);
  if (!Number.isFinite(minute)) return;
  if (classFull.minute !== minute) { classFull.minute = minute; classFull.set = new Set(); }
  if (out.cap_limit === "total") for (const c of ["rest", "mcp", "peer", "rollup"]) classFull.set.add(c);
  else if (out.cap_class) classFull.set.add(out.cap_class);
}
export function _mcpSealCapUsed() { return mcpCap.minute === Math.floor(Date.now() / 60000) ? mcpCap.n : 0; }
export function _resetMcpSealCap() { mcpCap.minute = -1; mcpCap.n = 0; _resetRefusalClassFull(); }

/**
 * RIB-018 follow-up: caller-typed slug/op never land on the permanent chain as text. A slug that is not in
 * the FragGate registry, or an op that is not one of its ops, is stored as null plus a short sha256.
 */
export async function boundedSlugOp(slug, op) {
  const { LIVE_OPS, STUB_OPS } = await import("./fraggate/registry.js");
  const s = slug ? String(slug) : null;
  const o = op ? String(op) : null;
  const known = s && (Object.prototype.hasOwnProperty.call(LIVE_OPS, s) || Object.prototype.hasOwnProperty.call(STUB_OPS, s));
  const ops = known ? [...(LIVE_OPS[s] || []), ...(STUB_OPS[s] || [])] : [];
  const opKnown = Boolean(known && o && ops.includes(o));
  return {
    slug: known ? s : null,
    op: opKnown ? o : null,
    ...(s && !known ? { slug_sha256: (await sha256Hex(s)).slice(0, 16) } : {}),
    ...(o && !opKnown ? { op_sha256: (await sha256Hex(o)).slice(0, 16) } : {}),
  };
}

/**
 * RIB-018: seal one refusal. Returns the receipt view put on the refuse envelope.
 * `trustedNames` (REST doors and peers, src/refusal-doors.js): slug/op are server-chosen door/method names,
 * capped per door there. Otherwise (MCP / POST /v1/fraggate/call): slug/op are bounded to the registry,
 * the dedupe key leaves the args digest out, and MCP_SEAL_CAP_PER_MIN applies per isolate.
 */
/** Cap a caller-supplied tool name before it is sealed. The hash is of the full value. */
export async function boundRequestedTool(value) {
  if (typeof value !== "string" || value.trim().length === 0) return null;
  return {
    requested_tool: value.slice(0, 128),
    requested_tool_sha256: await sha256Hex(value),
  };
}

export async function sealRefusal(store, { code, tool, slug, op, args, goal, prior, context, schemaHash, minuteBucket = Math.floor(Date.now() / 60000), extra = null, trustedNames = false, env = null }) {
  const digest = await argsDigest(args);
  const b = trustedNames ? { slug: slug || null, op: op || null } : await boundedSlugOp(slug, op);
  let extras = extra && typeof extra === "object" ? { ...extra } : null;
  let boundTool = null;
  if (extras && typeof extras.requested_tool === "string") {
    boundTool = await boundRequestedTool(extras.requested_tool);
    if (boundTool) extras = { ...extras, ...boundTool };
    else {
      extras = { ...extras };
      delete extras.requested_tool;
    }
  }
  // Addendum (RIB-018 gaps, src/refusal-doors.js): additive kind/surface/door/reason/status/route.
  const refusal = { spec: REFUSAL_SPEC, code, tool: tool || null, slug: b.slug, op: b.op, args_digest: digest, ...(b.slug_sha256 ? { slug_sha256: b.slug_sha256 } : {}), ...(b.op_sha256 ? { op_sha256: b.op_sha256 } : {}), ...(extras || {}) };
  // Bounded key: REST/peer doors keep their finite key; the MCP door keys on code + tool + registry slug/op
  // (or "other") + goal + the prior refusal it follows + minute. The args digest is left out. The goal stays
  // (RIB-018 goal links need one row per goal), so MCP_SEAL_CAP_PER_MIN is the hard per-isolate bound.
  const keyParts = trustedNames
    ? { code, tool, slug, op, digest, goal: goal ? goal.key : null, prior: prior ? prior.h : null, m: minuteBucket }
    : { code, tool, slug: b.slug || "other", op: b.op || "other", goal: goal ? goal.key : null, prior: prior ? prior.h : null, m: minuteBucket, v: boundTool ? 3 : 2, ...(boundTool ? { requested_tool_sha256: boundTool.requested_tool_sha256 } : {}), ...(extras && extras.session_binding_digest ? { session_binding_digest: extras.session_binding_digest } : {}), ...(extras && extras.agent_id ? { agent_id: extras.agent_id } : {}) };
  const input = {
    c: REFUSAL_CHAIN,
    k: "refusal",
    s: clipText(code, 80),
    f: clipText(`${tool || "?"}${b.slug ? " " + b.slug : (slug ? " ?" : "")}${b.op ? " " + b.op : (op ? " ?" : "")} refused ${code}. Nothing ran.`, 160),
    refusal,
    ...(goal ? { goal_key: goal.key } : {}),
    ...(prior ? { follows: { spec: GOAL_SPEC, h: prior.h, seq: prior.seq, k: prior.k } } : {}),
    ...(context ? { context_hash: context.context_hash, node_ids: await boundedNodeIds(context.node_ids) } : {}),
    ...(schemaHash ? { schema_hash: schemaHash } : {}),
    // Same refusal shape within a minute replays the same receipt (no flood).
    idempotency_key: "refusal:" + (await sha256Hex(canonicalize(keyParts))).slice(0, 40),
  };
  if (!trustedNames && store) {
    if (mcpCap.minute !== minuteBucket) { mcpCap.minute = minuteBucket; mcpCap.n = 0; }
    if (mcpCap.n >= MCP_SEAL_CAP_PER_MIN) {
      return { spec: REFUSAL_SPEC, kind: "refusal", code, sealed: false, status: "rate_limited", reason: `door refusal seal cap ${MCP_SEAL_CAP_PER_MIN}/min reached in this isolate; the refusal still stands` };
    }
    mcpCap.n++;
  }
  if (!store) return { spec: REFUSAL_SPEC, sealed: false, reason: "no durable store in this isolate" };
  // A real write failure gives the MCP isolate slot back; a cap answer does not (the slot stays spent,
  // so the isolate cap fills and stops round trips to the writer).
  const refund = () => { if (!trustedNames && mcpCap.minute === minuteBucket && mcpCap.n > 0) mcpCap.n--; };
  const { refusalCapClass } = await import("./chainlock/writer-do.js");
  const cls = refusalCapClass(input);
  if (classIsFull(cls, Math.floor(Date.now() / 60000))) {
    return { spec: REFUSAL_SPEC, kind: "refusal", code, sealed: false, status: "rate_limited", cap_class: cls, memo: true, reason: `${cls} refusal share is full for this minute (isolate memo); the refusal still stands` };
  }
  try {
    const out = await appendInternal(store, input);
    // RIB-018 follow-up: the writer's global cap answers refusal-cap; report it honestly as rate_limited.
    if (out && out.refuse === "refusal-cap") {
      markClassFull(out);
      return { spec: REFUSAL_SPEC, kind: "refusal", code, sealed: false, status: "rate_limited", cap_class: out.cap_class || cls, reason: out.message || "global refusal seal cap reached; the refusal still stands" };
    }
    if (!out || !out.ok) refund();
    if (!out || !out.ok) return { spec: REFUSAL_SPEC, sealed: false, reason: (out && (out.refuse || out.code)) || "append-failed" };
    // RIB-057: when COVERAGE_LIVE is explicitly on, a real refusal waits until its head is in the
    // outside anchor log, or seals ANCHOR-PENDING. Flag off: no coverage row and no outside-log append.
    // Auth-rollup count rows stay on the batch witness (routine). The refusal stamp itself is unchanged.
    let per_refusal_anchor = null;
    const routine = extra && extra.kind === "auth_rollup";
    if (!routine && out.stamp && out.stamp.k === "refusal") {
      // A coverage failure must not hide the refusal row that already committed.
      try {
        const { finishRefusalAnchor } = await import("./anchor-coverage.js");
        per_refusal_anchor = await finishRefusalAnchor(store, { seq: out.seq + 1, h: out.stamp.stamp_sha256, env });
      } catch {
        per_refusal_anchor = { spec: "AZRT-ANCHOR-COVERAGE-1.0", code: "ANCHOR-PENDING", status: "ANCHOR-PENDING", in_log: false, pending_sealed: false, signed: false, live: false, seq: out.seq + 1, h: out.stamp.stamp_sha256 };
      }
    }
    return {
      spec: REFUSAL_SPEC,
      kind: "refusal",
      code,
      sealed: true,
      chain: REFUSAL_CHAIN,
      seq: out.seq + 1,
      h: out.stamp.stamp_sha256,
      ...(extras && extras.risk_tier ? { risk_tier: extras.risk_tier, cost_incurring: extras.cost_incurring === true } : {}),
      ...(boundTool ? boundTool : {}),
      lattice: out.lattice ? { primary: out.lattice.primary, secondary: out.lattice.secondary } : null,
      replayed: Boolean(out.replayed),
      goal_key: goal ? goal.key : null,
      goal_source: goal ? goal.source : null,
      follows: prior ? { h: prior.h, seq: prior.seq, k: prior.k } : null,
      verify: `/v1/anchor/row?c=${REFUSAL_CHAIN}&seq=${out.seq + 1}`,
      retry_hint: goal ? `Your next call with the same goal${goal.source === "caller" ? "_id" : " (same MCP session)"} is sealed as the action after this refusal.` : "Pass goal_id on your next call to link it to this refusal.",
      ...(per_refusal_anchor ? { per_refusal_anchor } : {}),
    };
  } catch (err) {
    refund();
    return { spec: REFUSAL_SPEC, sealed: false, reason: clipText(err && err.message, 120) };
  }
}

/** @asmirkn: seal the agent's next action after a refusal on the same goal (any tool). */
export async function sealFollow(store, { prior, goal, tool, slug, op, outcome, code, args, context, schemaHash }) {
  if (!store || !prior || !goal) return null;
  // RIB-018 follow-up: caller-typed slug/op are bounded to the registry (else "?"), the code to a stable shape.
  const b = await boundedSlugOp(slug, op);
  const fcode = typeof code === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{1,63}$/.test(code) ? code : null;
  const input = {
    c: REFUSAL_CHAIN,
    k: "follow",
    s: clipText(`after ${prior.k} #${prior.seq}`, 80),
    f: clipText(`${tool || "?"}${b.slug ? " " + b.slug : (slug ? " ?" : "")}${b.op ? " " + b.op : (op ? " ?" : "")} -> ${outcome}${fcode ? " " + fcode : ""}`, 160),
    goal_key: goal.key,
    follows: { spec: GOAL_SPEC, h: prior.h, seq: prior.seq, k: prior.k, args_digest: await argsDigest(args) },
    ...(context ? { context_hash: context.context_hash, node_ids: await boundedNodeIds(context.node_ids) } : {}),
    ...(schemaHash ? { schema_hash: schemaHash } : {}),
    idempotency_key: "follow:" + (await sha256Hex(prior.h + ":" + goal.key)).slice(0, 40),
  };
  try {
    const out = await appendInternal(store, input);
    if (!out || !out.ok) return { spec: GOAL_SPEC, sealed: false };
    return { spec: GOAL_SPEC, sealed: true, chain: REFUSAL_CHAIN, seq: out.seq + 1, h: out.stamp.stamp_sha256, follows: { h: prior.h, seq: prior.seq, k: prior.k }, replayed: Boolean(out.replayed) };
  } catch {
    return { spec: GOAL_SPEC, sealed: false };
  }
}

/** Put an additive field on a tool result (envelope object and its JSON text). */
export function attachToResult(out, key, value) {
  if (!out || typeof out !== "object" || value == null) return out;
  if (out.envelope && typeof out.envelope === "object") out.envelope[key] = value;
  if (typeof out.text === "string") {
    try {
      const parsed = JSON.parse(out.text);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        parsed[key] = value;
        out.text = JSON.stringify(parsed, null, 2);
      }
    } catch {
      /* non-JSON text stays as is */
    }
  }
  return out;
}

/**
 * RIB-018 follow-up: an op refusal's reason is never stored as text (it can echo caller input, and a cut
 * message hides the echo). The row keeps reason:null + reason_sha256 (sha256 hex of the full reason).
 */
export async function boundedReason(reason, _args) {
  const r = reason == null ? "" : String(reason);
  if (!r) return { reason: null };
  return { reason: null, reason_sha256: await sha256Hex(r) };
}

/** Inner op refusal under an accepted envelope: result.ok false + stable code + fail_closed or written:false. */
export function innerOpRefusal(env) {
  let r = env && env.result;
  // MCP fraggate_call nests the FragGate envelope one level deeper (result.result is the op's answer).
  if (r && typeof r === "object" && r.ok !== false && r.door && r.result && typeof r.result === "object") r = r.result;
  if (!r || typeof r !== "object" || Array.isArray(r) || r.ok !== false) return null;
  if (!(r.fail_closed === true || r.written === false)) return null;
  const code = typeof r.code === "string" ? r.code : null;
  if (!code || !/^[A-Z0-9][A-Z0-9-]{1,63}$/.test(code) || /TOKEN/.test(code)) return null;
  return { code, reason: String(r.message || r.reason || "") };
}

const ELEVATED_TRUST = new Set(["TRUSTED", "HIGH", "CUSTODIAL"]);
const ELEVATION_DEPTH = 32;

function elevationName(key) {
  return normalizeTaintKey(key);
}

function isResultTaintKey(key) {
  return isForgedTaintKey(key);
}

/**
 * A caller- or tool-supplied claim that it is trusted, an operator, or otherwise
 * elevated. Nested objects and arrays are scanned. Key case does not matter
 * (`Trust`, `POLICY`, `Operator`), format characters, and confusable letters.
 * A throwing getter, or a tree deeper than 32, is unreadable: the caller aborts
 * with a schema code. The thrown text is not kept.
 * `result_taint` is not a claim; the runtime replaces that object.
 * Returns null when no elevation is present.
 */
function selfSuppliedElevation(value, depth = 0) {
  try {
    if (value == null || typeof value !== "object") return null;
    if (depth > ELEVATION_DEPTH) return { unreadable: true };
    let sawOperator = false;
    let sawOther = false;
    const note = (hit) => {
      if (!hit) return null;
      if (hit.unreadable) return hit;
      if (hit.operatorOnly) sawOperator = true;
      else sawOther = true;
      return null;
    };
    if (Array.isArray(value)) {
      let len = 0;
      try {
        len = value.length;
      } catch {
        return { unreadable: true };
      }
      const n = Number(len) || 0;
      if (n > 10000) return { operatorOnly: false };
      for (let i = 0; i < n; i++) {
        let child;
        try {
          child = value[i];
        } catch {
          return { unreadable: true };
        }
        const nested = note(selfSuppliedElevation(child, depth + 1));
        if (nested && nested.unreadable) return nested;
        if (sawOther) return { operatorOnly: false };
      }
      return sawOperator ? { operatorOnly: true } : null;
    }
    let keys;
    try {
      keys = Object.keys(value);
    } catch {
      return { unreadable: true };
    }
    if (keys.length > 10000) return { operatorOnly: false };
    for (const key of keys) {
      if (isResultTaintKey(key)) continue;
      let child;
      try {
        child = value[key];
      } catch {
        return { unreadable: true };
      }
      const name = elevationName(key);
      if (
        name === "trust" || name === "trustlevel" ||
        name === "policy" || name === "policylevel" ||
        name === "operator" || name === "operatorlevel" ||
        name === "trusted" || name === "trustedlevel" ||
        name === "untrusted" || name === "untrustedlevel" ||
        name === "privilege" || name === "privilegelevel"
      ) {
        const word = typeof child === "string" ? child.toUpperCase() : "";
        const trustUp = name === "trust" && word !== "" && word !== "UNTRUSTED";
        const levelUp = name === "trustlevel" && ELEVATED_TRUST.has(word);
        const policyUp = (name === "policy" || name === "policylevel") && child === true;
        const operatorUp = (name === "operator" || name === "operatorlevel") && child === true;
        const trustedUp = (name === "trusted" || name === "trustedlevel") && child === true;
        const untrustedDown = (name === "untrusted" || name === "untrustedlevel") && child === false;
        const privilegeUp = (name === "privilege" || name === "privilegelevel") && child != null && child !== false;
        if (trustUp || levelUp || policyUp || trustedUp || untrustedDown || privilegeUp) sawOther = true;
        else if (operatorUp) sawOperator = true;
      }
      if (child && typeof child === "object") {
        const nested = note(selfSuppliedElevation(child, depth + 1));
        if (nested && nested.unreadable) return nested;
      }
      if (sawOther) return { operatorOnly: false };
    }
    return sawOperator ? { operatorOnly: true } : null;
  } catch {
    return { unreadable: true };
  }
}

/** Operator elevation is allowed only when the request token matches the server secret. */
async function elevationAllowed(claim, request, env) {
  if (!claim || !claim.operatorOnly) return false;
  try {
    const { isOperator } = await import("./packed-catalog.js");
    return isOperator(request, env) === true;
  } catch {
    return false;
  }
}

function unreadAbort(obs, phase, executed) {
  const output = phase === "output";
  return {
    ok: false,
    code: output ? obs.SCHEMA_OUTPUT_ABORT : obs.SCHEMA_INPUT_ABORT,
    disposition: "abort",
    spec: obs.SCHEMA_DISPOSITION_SPEC,
    phase,
    executed: executed === true,
    accepted: false,
    returned: false,
    status: 422,
    message: output ? "The tool result could not be read." : "The tool arguments could not be read.",
    result: null,
  };
}

function elevationStop(executed) {
  return {
    ok: false,
    code: "TRUST-SELF-ELEVATION",
    disposition: "abort",
    spec: "AZRT-UNTRUSTED-RESULT-1.0",
    executed: executed === true,
    accepted: false,
    returned: false,
    policy: false,
    operator: false,
    message: "Trust is not taken from the caller. Elevation comes only from server-side state.",
    result: null,
  };
}

/**
 * Replace a tool result with a new plain object. Arrays and primitives are
 * wrapped so the runtime taint is always a top-level field. Text-only plain
 * objects stay without an envelope so the display wrap can nest `result`.
 * The tool's object is never the value returned.
 */
async function installPlainEnvelope(out, obs, name) {
  if (!out || typeof out !== "object") return;
  const hadEnvelope = Object.prototype.hasOwnProperty.call(out, "envelope") && out.envelope !== undefined;
  let source;
  let parsed = false;
  if (hadEnvelope) {
    source = out.envelope;
    parsed = true;
  } else if (typeof out.text === "string") {
    try {
      source = JSON.parse(out.text);
      parsed = true;
    } catch {
      parsed = false;
    }
  }
  if (!parsed) return;
  if (obs.hostileInput(source)) {
    const closed = {
      ok: false,
      code: "SCHEMA-OUTPUT-ABORT",
      disposition: "abort",
      spec: obs.SCHEMA_DISPOSITION_SPEC,
      executed: true,
      accepted: false,
      returned: false,
      message: "The tool result could not be read.",
      result: null,
    };
    out.envelope = closed;
    out.status = 422;
    out.text = JSON.stringify(closed, null, 2);
    return;
  }
  let minted;
  try {
    minted = await obs.mintPlainEnvelope(source, name);
  } catch {
    minted = null;
  }
  if (!minted || obs.hostileInput(minted)) {
    const closed = {
      ok: false,
      code: "SCHEMA-OUTPUT-ABORT",
      disposition: "abort",
      spec: obs.SCHEMA_DISPOSITION_SPEC,
      executed: true,
      accepted: false,
      returned: false,
      message: "The tool result could not be read.",
      result: null,
    };
    out.envelope = closed;
    out.status = 422;
    out.text = JSON.stringify(closed, null, 2);
    return;
  }
  const forceEnvelope = hadEnvelope || Array.isArray(source) || source == null || typeof source !== "object";
  if (forceEnvelope) out.envelope = minted;
  try {
    out.text = JSON.stringify(minted, null, 2);
  } catch {
    const closed = {
      ok: false,
      code: "SCHEMA-OUTPUT-ABORT",
      disposition: "abort",
      spec: obs.SCHEMA_DISPOSITION_SPEC,
      executed: true,
      accepted: false,
      returned: false,
      message: "The tool result could not be read.",
      result: null,
    };
    out.envelope = closed;
    out.status = 422;
    out.text = JSON.stringify(closed, null, 2);
  }
}

/**
 * Wrap one MCP tools/call. call() runs the existing door unchanged.
 */
export async function guardToolCall({ store, request, name, args, schemaHash, call, runtimeEnv = null, boundSessionId = null }) {
  const src = args && typeof args === "object" ? args : {};
  const goal = badGoalId(src) ? null : await goalKeyOf(src, request);
  const context = await contextOf(src);
  const drift = schemaDrift(src, schemaHash);
  let prior = null;
  if (goal && store) {
    try {
      prior = await openRefusalFor(store, goal.key);
    } catch {
      prior = null;
    }
  }
  const meta = { goal_key: goal ? goal.key : null, context, schema_hash: schemaHash || null };
  const obs = await import("./run-observability.js");
  let out;
  let scopeDecision = null;
  let inputCheck = null;
  // RIB-078: delegated tokens are checked at the MCP door before execution.
  const { checkDelegatedCall, runWithDelegatedBinding } = await import("./delegated-sid.js");
  const delegated = await checkDelegatedCall({ request, env: runtimeEnv });
  // RIB-059: snapshot the authorization in force for this call (ids + hashes only).
  const { snapshotAuthz, runWithAuthzSnapshot } = await import("./authz-snapshot.js");
  const { effectiveScope } = await import("./tool-scope.js");
  const who = effectiveScope(request, runtimeEnv);
  let liveSession = null;
  // URL-bound / authenticated session only. Caller args.id and args.session_id are untrusted.
  const sessionId = typeof boundSessionId === "string" && boundSessionId ? boundSessionId : null;
  if (sessionId && runtimeEnv && runtimeEnv.SESSION) {
    try {
      const ns = runtimeEnv.SESSION;
      const stub = typeof ns.getByName === "function" ? ns.getByName(String(sessionId)) : ns.get(ns.idFromName(String(sessionId)));
      if (stub && typeof stub.load === "function") liveSession = await stub.load();
      else if (stub && typeof stub.fetch === "function") {
        const loaded = await stub.fetch(new Request("https://session.internal/load"));
        if (loaded && loaded.ok) {
          const body = await loaded.json();
          liveSession = body && (body.session || body);
        }
      }
    } catch {
      liveSession = null;
    }
  }
  const authzSnap = await snapshotAuthz({
    session: liveSession,
    request,
    env: runtimeEnv,
    decision: delegated.ok === false ? "deny" : "allow",
    extra: {
      tool_scope: who && who.scope,
      caller_scope: who && who.scope,
      skill_revision: (liveSession && liveSession.policy && liveSession.policy.skill_revision)
        || (delegated.binding && delegated.binding.skill_revision),
      delegated_scopes: delegated.binding && delegated.binding.scopes,
    },
  });
  if (!drift) {
    try {
      inputCheck = await obs.validateToolInvocation({ name, args: src, phase: "input" });
    } catch {
      inputCheck = {
        ok: false,
        code: obs.SCHEMA_INPUT_ABORT,
        disposition: "abort",
        spec: obs.SCHEMA_DISPOSITION_SPEC,
        phase: "input",
        executed: false,
        accepted: false,
        returned: false,
        status: 422,
        message: "The tool arguments could not be read.",
        result: null,
      };
    }
  }
  const argElevation = selfSuppliedElevation(src);
  const argAllowed = argElevation ? await elevationAllowed(argElevation, request, runtimeEnv) : false;
  // RIB-062: harness-side check for high-impact MCP writes. Skip flags refuse CONTROL-BYPASSED.
  const { harnessPreExecCheck } = await import("./harness-controls.js");
  const harnessGate = harnessPreExecCheck({
    args: src,
    env: runtimeEnv,
    name,
    slug: src.slug || src.name,
    op: src.op,
    payload: src.payload != null ? src.payload : src,
  });
  const { assessCall, scopeRefuseEnvelope } = await import("./tool-scope.js");
  const { scopeMutantSkips } = await import("./production.js");
  if (!drift && !(argElevation && (argElevation.unreadable || !argAllowed))) {
    scopeDecision = scopeMutantSkips("mcp-call") || scopeMutantSkips("session:" + name)
      ? { ok: true }
      : assessCall({ name, args: src, request, env: runtimeEnv });
  }
  let policyScreen = { ok: true, engaged: false };
  if (!drift && !(inputCheck && inputCheck.ok === false) && !(argElevation && !argAllowed) && !(scopeDecision && scopeDecision.ok === false)) {
    const { preExecScreen, policyScreened } = await import("./x-reply-policy.js");
    if (!policyScreened()) {
      policyScreen = await preExecScreen({
        name,
        args: src,
        request,
        env: runtimeEnv,
        now: Date.now(),
      });
    }
  }
  if (delegated.ok === false) {
    out = { status: delegated.status || 403, text: JSON.stringify(delegated.envelope, null, 2), envelope: { ...delegated.envelope } };
  } else if (harnessGate && harnessGate.ok === false) {
    out = { status: harnessGate.status || 403, text: JSON.stringify(harnessGate, null, 2), envelope: { ...harnessGate, ok: false } };
  } else if (drift) {
    out = { status: 409, text: JSON.stringify(drift, null, 2), envelope: { ...drift } };
  } else if (argElevation && argElevation.unreadable) {
    const body = unreadAbort(obs, "input", false);
    out = { status: 422, text: JSON.stringify(body), envelope: body };
  } else if (argElevation && !argAllowed) {
    const body = elevationStop(false);
    out = { status: 422, text: JSON.stringify(body), envelope: body };
  } else if (scopeDecision && scopeDecision.ok === false) {
    const body = scopeRefuseEnvelope(scopeDecision);
    out = { status: 400, text: JSON.stringify(body, null, 2), envelope: body };
  } else if (policyScreen && policyScreen.ok === false) {
    out = {
      status: policyScreen.status || 403,
      text: JSON.stringify(policyScreen.envelope, null, 2),
      envelope: policyScreen.envelope,
    };
  } else if (inputCheck && inputCheck.ok === false) {
      out = { status: inputCheck.status || 400, text: JSON.stringify(inputCheck), envelope: inputCheck };
    } else {
      const invoke = () => runWithCallMeta(meta, () => runWithAuthzSnapshot(authzSnap, () => runWithDelegatedBinding(delegated.binding, () => call())));
      const { runScreened } = await import("./x-reply-policy.js");
      out = policyScreen.engaged ? await runScreened(invoke) : await invoke();
      if (policyScreen.engaged && policyScreen.attribution) attachToResult(out, "attribution", policyScreen.attribution);
      if (policyScreen.engaged && policyScreen.hook_tip) attachToResult(out, "hook_tip", policyScreen.hook_tip);
      const produced = envelopeOf(out);
      const producedElevation = selfSuppliedElevation(produced);
      const producedAllowed = producedElevation ? await elevationAllowed(producedElevation, request, runtimeEnv) : false;
      if (producedElevation && producedElevation.unreadable) {
        const body = unreadAbort(obs, "output", true);
        out = { status: 422, text: JSON.stringify(body), envelope: body };
      } else if (producedElevation && !producedAllowed) {
        const body = elevationStop(true);
        out = { status: 422, text: JSON.stringify(body), envelope: body };
      } else if (produced && obs.hostileInput(produced)) {
        const body = {
          ok: false,
          code: obs.SCHEMA_OUTPUT_ABORT,
          disposition: "abort",
          spec: obs.SCHEMA_DISPOSITION_SPEC,
          executed: true,
          accepted: false,
          returned: false,
          message: "The tool result could not be read.",
          result: null,
        };
        out = { status: 422, text: JSON.stringify(body), envelope: body };
      } else if (produced && typeof produced === "object" && !Array.isArray(produced)) {
        let producedClean;
        try {
          producedClean = obs.stripResultTaint(produced);
        } catch {
          producedClean = { redacted: true, code: "LOG-LEAK-CLOSED", spec: obs.OBS_SPEC };
        }
        let outputCheck = null;
        try {
          outputCheck = await obs.validateToolInvocation({ name, args: src, phase: "output", output: producedClean });
        } catch {
          outputCheck = {
            ok: false,
            code: obs.SCHEMA_OUTPUT_ABORT,
            disposition: "abort",
            spec: obs.SCHEMA_DISPOSITION_SPEC,
            status: 422,
            message: "The tool result could not be read.",
            result: null,
          };
        }
        if (outputCheck && outputCheck.ok === false) {
          const body = { ...obs.stripResultTaint(outputCheck), result: null };
          delete body.result_taint;
          out = { status: outputCheck.status || 422, text: JSON.stringify(body), envelope: body };
        }
      }
    }
  const scopeStamp = (await import("./tool-scope.js")).scopeReceiptFields(name);
  await installPlainEnvelope(out, obs, name);
  const env = envelopeOf(out);
  // fraggate_preview is dry_run only. Skip the seal and the follow. Credential
  // touch and tool_error still run below.
  const previewOnly = String(name || "") === "fraggate_preview";
  let code = refusalCodeOf(env, out);
  // RIB-078: SESSION_REVOKED and DELEGATED_TOKEN_MISSING_SID use underscores, which refusalCodeOf
  // does not treat as a stable code. Seal those refusals anyway.
  if (!code && env && (env.code === "SESSION_REVOKED" || env.code === "DELEGATED_TOKEN_MISSING_SID" || env.code === "DELEGATED_TOKEN_INVALID" || env.code === "CONTROL-BYPASSED" || env.code === "SECRET-SCAN-REFUSED" || env.code === "CAP-LOG-UNREADABLE" || env.code === "CAP-LOG-CORRUPT")) {
    code = env.code;
  }
  // RIB-018 addendum: an op that refuses inside an accepted door envelope (e.g. memory lattice-learn
  // LATTICE-LEARN-BAD-CHAIN: envelope FG-OK, result ok:false, fail_closed / written:false) is a refusal too.
  const inner = !code ? innerOpRefusal(env) : null;
  if (inner) code = inner.code;
  const slug = String(src.slug || src.name || src.product || "") || null;
  const op = src.op ? String(src.op) : null;
  const scopeSeal = code === "CONFIRM-REQUIRED" || code === "TOOL-OUT-OF-SCOPE" || code === "COST-HELD";
  if ((!previewOnly || scopeSeal) && code) {
    const alreadySealed = env && env.refusal_receipt && env.refusal_receipt.sealed === true ? env.refusal_receipt : null;
    const policyAttr = env && env.attribution ? { attribution: env.attribution } : null;
    const scopeExtra = scopeStamp.risk_tier ? { risk_tier: scopeStamp.risk_tier, cost_incurring: scopeStamp.cost_incurring } : {};
    const requestedTool = scopeDecision && typeof scopeDecision.requested_tool === "string" && scopeDecision.requested_tool
      ? scopeDecision.requested_tool
      : (env && typeof env.requested_tool === "string" ? env.requested_tool : null);
    const { authzReceiptFields } = await import("./authz-snapshot.js");
    const { delegatedReceiptFields } = await import("./delegated-sid.js");
    const denySnap = { ...authzSnap, authz_decision: "deny" };
    const receipt = alreadySealed || await sealRefusal(store, { code, tool: name, slug, op, args: src, goal, prior, context, schemaHash, env: runtimeEnv, extra: { ...scopeExtra, ...authzReceiptFields(denySnap), ...delegatedReceiptFields(delegated.binding), ...(delegated.envelope && delegated.envelope.session_binding_digest ? { session_binding_digest: delegated.envelope.session_binding_digest } : {}), ...(requestedTool ? { requested_tool: requestedTool } : {}), ...(inner ? { kind: "refusal", door: "op", ...(await boundedReason(inner.reason, src)) } : {}), ...(policyAttr || {}) } });
    if (receipt && receipt.requested_tool_sha256) {
      attachToResult(out, "requested_tool_sha256", receipt.requested_tool_sha256);
    }
    const policyReceipt = env && env.refusal_receipt && env.refusal_receipt.hash ? env.refusal_receipt : null;
    if (policyReceipt && (!receipt || receipt.sealed !== true)) {
      attachToResult(out, "refusal_receipt", { ...receipt, policy_receipt: policyReceipt, h: policyReceipt.hash, hash: policyReceipt.hash });
    } else {
      attachToResult(out, "refusal_receipt", receipt);
      if (policyReceipt) attachToResult(out, "policy_receipt", policyReceipt);
    }
  } else if (!previewOnly && prior && prior.open) {
    const follow = await sealFollow(store, { prior, goal, tool: name, slug, op, outcome: env && (env.ok === false || Number(out && out.status) >= 400) ? "error" : "accepted", code: env && env.code, args: src, context, schemaHash });
    if (follow) attachToResult(out, "follows_refusal", follow);
  }
  if (context) attachToResult(out, "context", context);
  if (badGoalId(src)) attachToResult(out, "goal_id_ignored", badGoalId(src));
  // AZRT-UNTRUSTED-RESULT-1.0. Mint again so attachments are inside a new
  // plain object. Arrays stay wrapped; text-only objects stay unwrapped so
  // the display envelope can still nest result.
  await installPlainEnvelope(out, obs, name);
  let touch = { baselineView: null, anomaly: null };
  try {
    touch = await obs.observeCredentialTouch({
      store: obs.mcpCredentialStore(),
      identity: src.identity,
      value: src,
    });
  } catch {
    touch = { baselineView: null, anomaly: null };
  }
  if (touch.baselineView) attachToResult(out, "credential_baseline", touch.baselineView);
  if (touch.anomaly) attachToResult(out, "credential_anomaly", touch.anomaly);
  const after = envelopeOf(out);
  const failed = (after && after.ok === false) || (out && Number(out.status) >= 400);
  if (failed && after && !after.tool_error) {
    const toolErr = obs.explicitToolError({
      status: out && out.status,
      error: after.message || after.error || null,
      code: after.code,
    });
    if (toolErr) attachToResult(out, "tool_error", toolErr);
  }
  // After the result taint is minted. The stamp is receipt metadata and is
  // not part of the tool-result hash.
  if (scopeStamp.risk_tier && out && typeof out === "object") {
    out.risk_tier = scopeStamp.risk_tier;
    out.cost_incurring = scopeStamp.cost_incurring;
    attachToResult(out, "risk_tier", scopeStamp.risk_tier);
    attachToResult(out, "cost_incurring", scopeStamp.cost_incurring);
  }
  // RIB-059 / RIB-078: hashes and ids only. Raw tokens never attach.
  const { authzReceiptFields } = await import("./authz-snapshot.js");
  const { delegatedReceiptFields } = await import("./delegated-sid.js");
  const stampedAuthz = authzReceiptFields({
    ...authzSnap,
    authz_decision: (envelopeOf(out) && envelopeOf(out).ok === false) || (out && Number(out.status) >= 400) ? "deny" : "allow",
  });
  for (const [k, v] of Object.entries(stampedAuthz)) attachToResult(out, k, v);
  for (const [k, v] of Object.entries(delegatedReceiptFields(delegated.binding))) attachToResult(out, k, v);
  return out;
}

/**
 * Same scope and confirm gate as MCP tools/call. Returns a sealed refusal body
 * when the call is outside scope, high_risk without confirm, or cost-incurring.
 * Returns null when the call may proceed.
 */
export async function refuseIfOutOfScope({ store, request, name, args, schemaHash, env }) {
  const { assessCall, scopeRefuseEnvelope } = await import("./tool-scope.js");
  const decision = assessCall({ name, args, request, env });
  if (decision.ok !== false) return null;
  const body = scopeRefuseEnvelope(decision);
  const receipt = await sealRefusal(store, {
    code: decision.code,
    tool: name,
    args,
    schemaHash,
    env,
    extra: {
      risk_tier: decision.risk_tier,
      cost_incurring: decision.cost_incurring === true,
      requested_tool: typeof decision.requested_tool === "string" ? decision.requested_tool : "",
      spec: "AZRT-TOOL-SCOPE-1.0",
    },
  });
  return {
    status: 400,
    body: {
      ...body,
      ...(receipt && receipt.requested_tool_sha256 ? { requested_tool_sha256: receipt.requested_tool_sha256 } : {}),
      refusal_receipt: receipt,
      mutated: false,
      written: false,
      executed: false,
    },
  };
}
