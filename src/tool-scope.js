/**
 * AZRT-TOOL-SCOPE-1.0 — callers see the tools their scope allows.
 *
 * Source post: @noah_z_zhang (the caller labeled this RIB-066).
 * AZRT-ACK-CLOCK-1.0 already uses the label RIB-066 for the ack clock.
 * That clock is a different module and is unchanged.
 *
 * Each listed tool declares risk_tier (read_only | low_risk_write | high_risk)
 * and cost_incurring (boolean). Those two fields are stamped on the call
 * receipt. A high_risk or cost_incurring call without confirm:true refuses
 * CONFIRM-REQUIRED and seals a refusal receipt. A listed tool outside the
 * caller's scope refuses TOOL-OUT-OF-SCOPE and seals the requested tool name.
 *
 * No paid provider is enabled. Paid satellite stays HELD. Cost-incurring
 * tools stay refused. Cap-7 is not ICANN. Not live.
 *
 * Receipts are hash-linked, sealed, and tamper-evident.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { isListedMcpTool, resolvePublicToolName } from "./fraggate/codes.js";
import { fraggateOpAccess, isMutatingMcpTool, isTruthyFlag } from "./mcp-safeguard.js";
import { extractRuntimeToken, timingSafeEqualString, tokenSecret } from "./production.js";
import { PAID_SATELLITE_HELD } from "./qnm-honesty.js";

export const TOOL_SCOPE_SPEC = "AZRT-TOOL-SCOPE-1.0";
export const TOOL_SCOPE_LIVE = false;
export const TOOL_SCOPE_BACKLOG = "RIB-066";
export const ACK_CLOCK_SPEC = "AZRT-ACK-CLOCK-1.0";

export const RISK_READ = "read_only";
export const RISK_LOW = "low_risk_write";
export const RISK_HIGH = "high_risk";
export const RISK_TIERS = Object.freeze([RISK_READ, RISK_LOW, RISK_HIGH]);

export const CONFIRM_REQUIRED = "CONFIRM-REQUIRED";
export const TOOL_OUT_OF_SCOPE = "TOOL-OUT-OF-SCOPE";
export const COST_HELD = "COST-HELD";

export const SCOPE_PUBLIC = "public";
export const SCOPE_OPERATOR = "operator";
export const SCOPE_READ = "read";
export const SCOPE_WRITE = "write";

/** No paid provider path is wired. This flag does not enable one. */
export const PAID_PROVIDER_ENABLED = false;

/**
 * Listed tools whose ceiling is high_risk. fraggate_call stays low_risk_write
 * so a read-only op keeps today's path. Cost-incurring names stay empty:
 * a paid tool is not on tools/list, and the gate still refuses one.
 */
const HIGH_RISK_TOOLS = new Set([
  "mesh_leave",
  "runtime_session_close",
  "runtime_run",
  "runtime_session_exec",
  "chainlock_seal",
]);

/** No catalog tool spends. Kept empty on purpose. */
export const COST_INCURRING_TOOLS = Object.freeze([]);

export function boundary() {
  return {
    spec: TOOL_SCOPE_SPEC,
    backlog: TOOL_SCOPE_BACKLOG,
    ack_clock_spec: ACK_CLOCK_SPEC,
    ack_clock_unchanged: true,
    live: TOOL_SCOPE_LIVE,
    paid_provider_enabled: PAID_PROVIDER_ENABLED,
    paid_satellite_held: PAID_SATELLITE_HELD.held === true,
    paid_satellite_enabled: PAID_SATELLITE_HELD.enabled === true,
    paid_satellite_live: PAID_SATELLITE_HELD.live === true,
    paid_satellite_spend: PAID_SATELLITE_HELD.spend === true,
    cap7_is_icann: false,
    cost_tools: COST_INCURRING_TOOLS.length,
  };
}

function readToken(env) {
  const raw = env && env.RUNTIME_READ_TOKEN;
  return raw == null ? "" : String(raw).trim();
}

function writeToken(env) {
  const raw = env && env.RUNTIME_WRITE_TOKEN;
  return raw == null ? "" : String(raw).trim();
}

export function riskTierFor(name) {
  const n = resolvePublicToolName(name);
  if (!n || !isListedMcpTool(n)) return null;
  if (HIGH_RISK_TOOLS.has(n)) return RISK_HIGH;
  if (isMutatingMcpTool(n)) return RISK_LOW;
  return RISK_READ;
}

export function costIncurringFor(name) {
  const n = resolvePublicToolName(name);
  return COST_INCURRING_TOOLS.includes(n);
}

/** Declared ceiling. A read-only fraggate_call op is not a high_risk call. */
export function effectiveRisk(name, args) {
  const declared = riskTierFor(name);
  if (!declared) return null;
  if (resolvePublicToolName(name) !== "fraggate_call") return declared;
  const src = args && typeof args === "object" ? args : {};
  const access = fraggateOpAccess(src.op);
  const background = isTruthyFlag(src.background) || Boolean(src.job_id);
  if (!access.mutating && !background) return RISK_READ;
  return declared;
}

export function declareToolScope(tool) {
  if (!tool || typeof tool !== "object") return tool;
  const tier = riskTierFor(tool.name);
  return {
    ...tool,
    risk_tier: tier || RISK_HIGH,
    cost_incurring: costIncurringFor(tool.name) === true,
  };
}

/**
 * Scope narrows a presented token. It is not a second catalog.
 * No Authorization and no X-Aziel-Runtime-Token: public, the full list, same as before.
 * RUNTIME_TOKEN: operator, the full list.
 * RUNTIME_READ_TOKEN: read_only tools only.
 * RUNTIME_WRITE_TOKEN: read_only and low_risk_write.
 * A presented bearer that is missing, malformed, or not one of those secrets is read.
 * That is never wider than read. It is not the public list.
 */
function credentialPresented(request) {
  if (!request || !request.headers || typeof request.headers.get !== "function") return false;
  const named = request.headers.get("X-Aziel-Runtime-Token") || request.headers.get("x-aziel-runtime-token");
  if (named != null && String(named).length > 0) return true;
  const auth = request.headers.get("Authorization") || request.headers.get("authorization") || "";
  return String(auth).trim().length > 0;
}

export function effectiveScope(request, env) {
  const presented = extractRuntimeToken(request);
  if (!presented && !credentialPresented(request)) return { scope: SCOPE_PUBLIC, narrowed: false };
  const operator = tokenSecret(env);
  if (presented && operator && timingSafeEqualString(presented, operator)) {
    return { scope: SCOPE_OPERATOR, narrowed: false };
  }
  const reader = readToken(env);
  if (presented && reader && timingSafeEqualString(presented, reader)) {
    return { scope: SCOPE_READ, narrowed: true };
  }
  const writer = writeToken(env);
  if (presented && writer && timingSafeEqualString(presented, writer)) {
    return { scope: SCOPE_WRITE, narrowed: true };
  }
  return { scope: SCOPE_READ, narrowed: true, unrecognized_token: true };
}

export function toolInScope(name, scope) {
  const tier = riskTierFor(name);
  if (!tier) return false;
  if (scope === SCOPE_READ) return tier === RISK_READ;
  if (scope === SCOPE_WRITE) return tier === RISK_READ || tier === RISK_LOW;
  return true;
}

export function scopeReceiptFields(toolName) {
  const risk_tier = riskTierFor(toolName);
  if (!risk_tier) return {};
  return { risk_tier, cost_incurring: costIncurringFor(toolName) === true };
}

export function toolsForCaller(tools, request, env) {
  const who = effectiveScope(request, env);
  const list = Array.isArray(tools) ? tools : [];
  const visible = list.filter((tool) => {
    const tier = tool && tool.risk_tier;
    if (tier !== RISK_READ && tier !== RISK_LOW && tier !== RISK_HIGH) return false;
    if (who.scope === SCOPE_READ) return tier === RISK_READ;
    if (who.scope === SCOPE_WRITE) return tier === RISK_READ || tier === RISK_LOW;
    return true;
  });
  return {
    tools: visible,
    meta: {
      spec: TOOL_SCOPE_SPEC,
      backlog: TOOL_SCOPE_BACKLOG,
      ack_clock_unchanged: true,
      scope: who.scope,
      narrowed: who.narrowed === true,
      live: false,
      count: visible.length,
      full_count: list.length,
      paid_provider_enabled: PAID_PROVIDER_ENABLED,
      paid_satellite: "HELD",
    },
  };
}

/**
 * Decision for one tools/call. confirm and dry_run use the same truthy
 * reader as the existing mutate gate. dry_run of a high_risk tool still
 * previews and writes nothing. A cost_incurring tool never runs.
 */
export function assessDeclared({
  requested_tool,
  risk_tier,
  cost_incurring,
  effective_risk,
  in_scope,
  confirm,
  dry_run,
}) {
  const cost = cost_incurring === true;
  const tier = effective_risk || risk_tier;
  const requested = typeof requested_tool === "string" ? requested_tool : "";
  if (in_scope !== true) {
    return {
      ok: false,
      code: TOOL_OUT_OF_SCOPE,
      requested_tool: requested,
      risk_tier: risk_tier || null,
      cost_incurring: cost,
    };
  }
  if (cost && confirm !== true) {
    return {
      ok: false,
      code: CONFIRM_REQUIRED,
      requested_tool: requested,
      risk_tier: risk_tier || null,
      cost_incurring: true,
    };
  }
  if (cost) {
    return {
      ok: false,
      code: COST_HELD,
      requested_tool: requested,
      risk_tier: risk_tier || null,
      cost_incurring: true,
      paid_provider_enabled: false,
      paid_satellite: "HELD",
    };
  }
  if (tier === RISK_HIGH && confirm !== true && dry_run !== true) {
    return {
      ok: false,
      code: CONFIRM_REQUIRED,
      requested_tool: requested,
      risk_tier: risk_tier || RISK_HIGH,
      cost_incurring: false,
    };
  }
  return {
    ok: true,
    requested_tool: requested,
    risk_tier: risk_tier || null,
    cost_incurring: false,
    effective_risk: tier,
  };
}

export function assessCall({ name, args, request, env }) {
  const requested = typeof name === "string" ? name : "";
  const risk_tier = riskTierFor(requested);
  if (!risk_tier) return { ok: true, unknown: true, requested_tool: requested };
  const who = effectiveScope(request, env);
  return assessDeclared({
    requested_tool: requested,
    risk_tier,
    cost_incurring: costIncurringFor(requested),
    effective_risk: effectiveRisk(requested, args),
    in_scope: toolInScope(requested, who.scope),
    confirm: isTruthyFlag(args && args.confirm),
    dry_run: isTruthyFlag(args && args.dry_run),
  });
}

/** Test-only cost declaration. Not a listed tool. Does not enable a paid provider. */
export const COST_FIXTURE_NAME = "cost-fixture";

export function assessCostFixture({ confirm = false, dry_run = false } = {}) {
  return assessDeclared({
    requested_tool: COST_FIXTURE_NAME,
    risk_tier: RISK_LOW,
    cost_incurring: true,
    effective_risk: RISK_LOW,
    in_scope: true,
    confirm: confirm === true,
    dry_run: dry_run === true,
  });
}

export function runCostFixture(opts = {}) {
  const decision = assessCostFixture(opts);
  if (decision.ok !== false) {
    return { ok: false, code: COST_HELD, executed: false, provider_called: false, paid_provider_enabled: false };
  }
  return {
    ...scopeRefuseEnvelope(decision),
    executed: false,
    provider_called: false,
    paid_provider_enabled: false,
    paid_satellite: "HELD",
  };
}

export function scopeRefuseEnvelope(decision) {
  const code = decision && decision.code;
  const raw = decision && decision.requested_tool ? String(decision.requested_tool) : "";
  const requested = raw.length > 128 ? raw.slice(0, 128) : raw;
  let message = "That call was refused. Nothing ran.";
  if (code === CONFIRM_REQUIRED) {
    message = "This call is high_risk or cost_incurring. Retry the same call with confirm:true. Nothing ran.";
  } else if (code === TOOL_OUT_OF_SCOPE) {
    message = "That tool is outside this caller's scope. Nothing ran.";
  } else if (code === COST_HELD) {
    message = "Cost-incurring calls stay refused. No paid provider path is enabled. Paid satellite stays HELD. Nothing ran.";
  }
  return {
    ok: false,
    code,
    door: "fraggate",
    tool: requested,
    requested_tool: requested,
    risk_tier: decision.risk_tier,
    cost_incurring: decision.cost_incurring === true,
    mutated: false,
    written: false,
    paid_provider_enabled: false,
    paid_satellite: "HELD",
    live: false,
    spec: TOOL_SCOPE_SPEC,
    message,
  };
}
