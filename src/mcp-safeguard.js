/**
 * Confirm / dry_run gate for mutating MCP tools.
 * Does not replace Lamb Lens or DecisionGATE. FragGate stays the exec door.
 * Author: Aziel Eliab only.
 */
import { scrubCredentialKeys } from "./account/firewall.js";

export const MCP_CONFIRM_REQUIRED = "MCP-CONFIRM-REQUIRED";
export const MCP_DRY_RUN = "MCP-DRY-RUN";

/** confirm is consent to run the call. It is not tenant auth and it does not upgrade isolation. */
export const CONFIRM_CONSENT_NOTE =
  "confirm is consent to run this call. It is not tenant auth and it does not upgrade shared public-demo isolation.";

export function confirmConsentHonesty() {
  return {
    confirm_is_not_auth: true,
    confirm_is_consent: true,
    confirm_upgrades_isolation: false,
    tenant_auth: false,
    confirm_note: CONFIRM_CONSENT_NOTE,
  };
}

export const MUTATING_MCP_TOOLS = Object.freeze([
  "fraggate_call",
  "runtime_run",
  "runtime_session_open",
  "runtime_session_policy",
  "runtime_session_exec",
  "runtime_session_close",
  "decisiongate_check",
  "mesh_leave",
  "mesh_join",
  "mesh_enable",
  "mesh_heartbeat",
  "mesh_broadcast",
  "chainlock_append",
  "chainlock_seal",
  "memory_observe",
  "memory_resolve",
  "memory_calibrate",
]);

const MUTATING = new Set(MUTATING_MCP_TOOLS);

export function isMutatingMcpTool(name) {
  return MUTATING.has(String(name || ""));
}

export function isTruthyFlag(value) {
  if (value === true || value === 1) return true;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    return v === "true" || v === "1" || v === "yes";
  }
  return false;
}

/**
 * Explicit confirm schema. Boolean true only.
 * "true", "yes", 1, and "1" are not confirm. Confirm is not authorization.
 */
export function isExplicitConfirm(value) {
  return value === true;
}

function previewArgs(args) {
  const src = args && typeof args === "object" ? args : {};
  const out = {};
  for (const [key, value] of Object.entries(src)) {
    if (key === "confirm" || key === "dry_run") continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      const keys = Object.keys(value).slice(0, 12);
      out[key] = { keys };
    } else if (Array.isArray(value)) {
      out[key] = { length: value.length };
    }
  }
  return out;
}

export function dryRunAllowedEnvelope(name, args) {
  return {
    ok: true,
    dry_run: true,
    mutated: false,
    ledger_written: false,
    code: MCP_DRY_RUN,
    door: "fraggate",
    tool: name,
    would: previewArgs(args),
    ...confirmConsentHonesty(),
    note:
      "Preview only. Catalog allowlist would admit this call. No mutation and no ledger tip. " +
      CONFIRM_CONSENT_NOTE +
      " Set confirm=true to execute through the same door.",
  };
}

/**
 * FragGate per-op access class. fraggate_call is one door over many ops; only
 * ops that change state need confirm. Read-only ops (health, status, describe,
 * verify, *preview, *feed, *list, get/read) run on a plain first call.
 * Unknown or write-shaped ops stay mutating (fail safe).
 */
const READ_ONLY_EXACT = new Set([
  "health", "skill", "doctor", "status", "describe", "verify", "read", "get", "list",
  "info", "help", "version", "manifest", "catalog", "preview", "feed", "tip", "ping",
  "audit_engine",
]);
const READ_ONLY_SUFFIX = /(^|[-_])(preview|feed|list|status|health|describe|verify|get|read|info|summary|view)$/;
const READ_ONLY_PREFIX = /^(get|read|list|describe|verify|preview|view)[-_]/;
const WRITE_TOKEN =
  /(^|[-_])(append|seal|mint|send|write|put|set|delete|remove|wipe|scorch|open|close|post|join|leave|pin|plot|sync|record|ingest|place|observe|resolve|calibrate|commit|create|update|register|stamp|sign|broadcast|exec|run|inject|blend|enable|disable|heartbeat|upload|save|store|push|pull|claim|grant|revoke|reset|rotate|approve|publish)([-_]|$)/;

/**
 * AZNews ops verified from src/engines/4dmap/ops.js and aznews-live.js.
 * These read stored rows. Some mint a view receipt as a look side effect.
 * MCP still turns an unconfirmed news_* read into dry_run so no look receipt is minted.
 */
const AZNEWS_READ_OPS = new Set([
  "news_status",
  "news_sources",
  "news_weather",
  "news_feed",
  "news_item",
  "news_sky",
  "news_pins",
  "news_pin_open",
  "news_receipts",
  "news_globe",
  "news_open",
  "news_black_swan",
  "news_events_list",
  "news_backfill_status",
  "news_issues_list",
]);
/** news_pin and news_ingest store items. news_verify advances the walk checkpoint unless dry_run. */
const AZNEWS_WRITE_OPS = new Set(["news_pin", "news_ingest", "news_verify", "news_daily_run", "news_events_import"]);

function payloadWritesBlackSwan(payload) {
  const src = payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {};
  return Boolean(src.id || src.event_id || src.pin === true);
}

/**
 * Same effective payload FragGate executes. When payload is omitted, door.js
 * uses payloadWithoutMeta(src), which keeps top-level event_id and pin.
 * Top-level id is stripped by the door, but a confirm check still treats it
 * as a write signal so a caller cannot smuggle a store past the gate.
 */
function blackSwanFields(ctx) {
  const args = ctx && ctx.args && typeof ctx.args === "object" && !Array.isArray(ctx.args) ? ctx.args : null;
  if (args) {
    if (args.payload !== undefined) return args.payload;
    return { id: args.id, event_id: args.event_id, pin: args.pin };
  }
  return ctx && ctx.payload;
}

/**
 * Same effective payload FragGate executes for mesh agent-receipts.
 * When payload is omitted, door.js uses payloadWithoutMeta(src), which keeps
 * top-level kind. A top-level kind is also treated as a write signal when
 * payload is present, so a caller cannot smuggle agent-view past the gate.
 */
function agentReceiptsKind(ctx) {
  const args = ctx && ctx.args && typeof ctx.args === "object" && !Array.isArray(ctx.args) ? ctx.args : null;
  const from = (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return "";
    return String(value.kind || "").trim().toLowerCase();
  };
  if (args) {
    if (args.payload !== undefined) {
      const nested = from(args.payload);
      if (nested) return nested;
    }
    return from(args);
  }
  return from(ctx && ctx.payload);
}

/** Only kind agent-view runs opView, which consumes replay markers. Other kinds return the public snapshot. */
function agentReceiptsConsumesReplay(ctx) {
  return agentReceiptsKind(ctx) === "agent-view";
}

/** Human UI buttons that are reads or advisory computes. Verified against the engine. */
const SLUG_READ_OPS = Object.freeze({
  "aziel-corpus": new Set(["search", "tip-pack", "example", "review", "document-chain"]),
  azbrowser: new Set(["ethical_search", "lamb_lens_search"]),
  godlock: new Set(["score"]),
  azmail: new Set(["airlock_classify", "classify", "scrub", "trust_score"]),
  embryolock: new Set(["limitation", "limitations", "policy", "cite"]),
  mesh: new Set(["nodes", "mesh_nodes", "agent-directory", "agent-receipts", "outlets"]),
  memory: new Set(["recall", "history", "calibration"]),
  "4dmap": new Set(["layers_catalog", "layers_epoch", "layer_validate", "viewer_config", "lattice_tip", "lattice_tips"]),
  peacelock: new Set(["show"]),
  decisiongate: new Set(["gates"]),
});

export function fraggateOpAccess(op, resolveOp, ctx = {}) {
  const raw = String(op || "").trim().toLowerCase();
  if (!raw) return { op: raw, mutating: true, reason: "no op given (unknown ops default to mutating)" };
  const resolved = String((resolveOp && resolveOp(raw)) || raw).toLowerCase();
  const names = new Set([raw, resolved]);
  for (const candidate of names) {
    if (AZNEWS_WRITE_OPS.has(candidate)) {
      return { op: resolved, mutating: true, reason: `op "${candidate}" changes state` };
    }
  }
  if (names.has("news_black_swan") && payloadWritesBlackSwan(blackSwanFields(ctx))) {
    return { op: resolved, mutating: true, reason: 'op "news_black_swan" stores a cited event when id, event_id, or pin is set' };
  }
  for (const candidate of names) {
    if (AZNEWS_READ_OPS.has(candidate)) {
      return { op: resolved, mutating: false, reason: "read-only AZNews op" };
    }
  }
  const slug = String((ctx && ctx.slug) || "").toLowerCase();
  if (slug === "mesh" && [...names].some((name) => name === "agent-receipts" || name === "agent_receipts") && agentReceiptsConsumesReplay(ctx)) {
    return { op: resolved, mutating: true, reason: 'op "agent-receipts" with kind "agent-view" consumes a replay marker' };
  }
  const slugReads = Object.prototype.hasOwnProperty.call(SLUG_READ_OPS, slug) ? SLUG_READ_OPS[slug] : null;
  if (slugReads && ([...names].some((name) => slugReads.has(name)))) {
    return { op: resolved, mutating: false, reason: "read-only or advisory op" };
  }
  for (const candidate of names) {
    if (WRITE_TOKEN.test(candidate)) return { op: resolved, mutating: true, reason: `op "${candidate}" changes state` };
  }
  const readOnly = (o) => READ_ONLY_EXACT.has(o) || READ_ONLY_SUFFIX.test(o) || READ_ONLY_PREFIX.test(o);
  // A UI alias such as azbrowser home resolves to health. The canonical op decides.
  if (readOnly(resolved) || (raw === resolved && readOnly(raw))) return { op: resolved, mutating: false, reason: "read-only op" };
  return { op: resolved, mutating: true, reason: `op "${resolved}" is not on the read-only list (unknown ops default to mutating)` };
}

export function evaluateMutateSafeguard(name, args, opts = {}) {
  if (!isMutatingMcpTool(name)) return { gated: false };
  let access = null;
  if (name === "fraggate_call") {
    const src = args && typeof args === "object" ? args : {};
    const slug = String(src.slug || src.name || src.product || "");
    access = fraggateOpAccess(src.op, opts.resolveOp ? (o) => opts.resolveOp(slug, o) : null, {
      slug,
      payload: src.payload,
      args: src,
    });
    const background = isTruthyFlag(src.background) || Boolean(src.job_id);
    if (!access.mutating && !background && !isTruthyFlag(src.dry_run) && !isExplicitConfirm(src.confirm)) {
      return { gated: false, read_only: true, access };
    }
  }
  const dryRun = isTruthyFlag(args && args.dry_run);
  if (dryRun) {
    return { gated: false, dry_run: true };
  }
  if (isExplicitConfirm(args && args.confirm)) {
    return { gated: false, confirmed: true };
  }
  const scrubbed = scrubCredentialKeys(args && typeof args === "object" ? args : {});
  const safeRetryArgs = scrubbed && typeof scrubbed === "object" && !Array.isArray(scrubbed) ? scrubbed : {};
  return {
    gated: true,
    refuse: true,
    envelope: {
      ok: false,
      code: MCP_CONFIRM_REQUIRED,
      door: "fraggate",
      tool: name,
      mutated: false,
      message: access
        ? `fraggate_call op "${access.op || "(none)"}" is mutating: ${access.reason}. Retry with confirm=true to execute, or dry_run=true for a preview that does not write. Read-only ops (health, status, describe, verify, *preview, *feed, *list) need no confirm. ${CONFIRM_CONSENT_NOTE}`
        : `${name} is mutating. Set confirm=true to execute, or dry_run=true for a preview that does not write. ${CONFIRM_CONSENT_NOTE}`,
      hint: access
        ? `Retry: fraggate_call ${JSON.stringify({ ...safeRetryArgs, confirm: true })}`
        : "confirm=true | dry_run=true",
      ...(access ? { op: access.op, op_mutating: true } : {}),
      retry: { name, arguments: { ...safeRetryArgs, confirm: true } },
      ...confirmConsentHonesty(),
    },
  };
}
