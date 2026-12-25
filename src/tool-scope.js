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
import { PUBLIC_MCP_TOOLS, isListedMcpTool, resolvePublicToolName } from "./fraggate/codes.js";
import { LIVE_OPS, STUB_OPS, parseTarget, resolveOpAlias, resolveRegistryName } from "./fraggate/registry.js";
import { fraggateOpAccess, isMutatingMcpTool, isTruthyFlag } from "./mcp-safeguard.js";
import { extractRuntimeToken, scopeMutantSkips, timingSafeEqualString, tokenSecret } from "./production.js";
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
export const TARGET_CONFLICT = "TARGET-CONFLICT";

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
  const hooked = process.env.AZIEL_SCOPE_PROBES === "1" ? globalThis[Symbol.for("aziel.testCostTool")] || null : null;
  if (hooked && n === hooked) return true;
  return COST_INCURRING_TOOLS.includes(n);
}

const KERNEL_SLUGS = new Set(["mesh", "memory", "chainlock", "decisiongate"]);
const SLUG_OP_TOOL = new Map();
for (const name of PUBLIC_MCP_TOOLS) {
  const cut = name.indexOf("_");
  if (cut < 1) continue;
  const slug = name.slice(0, cut);
  const op = name.slice(cut + 1);
  if (!KERNEL_SLUGS.has(slug)) continue;
  SLUG_OP_TOOL.set(`${slug}/${op}`, name);
}

/** Listed tool a slug/op pair dispatches to, when one exists. */
export function targetToolFor(slug, op) {
  const s = String(slug || "").trim().toLowerCase();
  const raw = String(op || "").trim().toLowerCase();
  if (!s) return null;
  const resolved = String(resolveOpAlias(s, raw).op || raw).trim().toLowerCase();
  return SLUG_OP_TOOL.get(`${s}/${resolved}`) || SLUG_OP_TOOL.get(`${s}/${raw}`) || null;
}

export function catalogPairKnown(slug, op) {
  const s = String(slug || "").trim().toLowerCase();
  const raw = String(op || "").trim().toLowerCase();
  const own = (table, key) => (Object.hasOwn(table, key) && Array.isArray(table[key]) ? table[key] : []);
  const ops = [...own(LIVE_OPS, s), ...own(STUB_OPS, s)];
  if (!ops.length) return false;
  const resolved = String(resolveOpAlias(s, raw).op || raw).trim().toLowerCase();
  return ops.includes(raw) || ops.includes(resolved);
}

let scopeRegistryCache = null;
function scopeRegistry() {
  if (scopeRegistryCache) return scopeRegistryCache;
  const bySlug = {};
  for (const slug of new Set([...Object.keys(LIVE_OPS), ...Object.keys(STUB_OPS)])) {
    bySlug[slug] = { slug, name: slug, status: LIVE_OPS[slug] ? "live" : "stub" };
  }
  scopeRegistryCache = { bySlug, byName: {} };
  return scopeRegistryCache;
}

function canonicalTarget(value) {
  const key = String(value || "").trim().toLowerCase();
  if (!key) return "";
  const entry = resolveRegistryName(key, scopeRegistry(), null);
  return entry && entry.slug ? entry.slug : key;
}

/** name, slug, product, and tool must resolve to one target. op and verb must name one op. */
export function conflictingTargetKeys(args) {
  const src = args && typeof args === "object" ? args : {};
  const names = ["name", "slug", "product", "tool"]
    .map((key) => src[key])
    .filter((value) => value != null && String(value).trim() !== "")
    .map((value) => canonicalTarget(value));
  const ops = ["op", "verb"]
    .map((key) => src[key])
    .filter((value) => value != null && String(value).trim() !== "")
    .map((value) => String(value).trim().toLowerCase());
  return new Set(names).size > 1 || new Set(ops).size > 1;
}

/**
 * Tier of one fraggate_call. The slug and op are parseTarget's output, the
 * same parse the door uses. A listed tool uses that tool's tier. A known
 * catalog pair uses read_only or low_risk_write. Anything else is unknown.
 * Conflicting target keys are TARGET-CONFLICT and do not run.
 */
export function fraggateCallTier(args) {
  const src = args && typeof args === "object" ? args : {};
  if (conflictingTargetKeys(src)) {
    return { tier: RISK_HIGH, tool: null, unknown: false, conflict: true, code: TARGET_CONFLICT, slug: "", op: "" };
  }
  const parsed = parseTarget(src, scopeRegistry(), null);
  const slug = parsed.slug;
  const op = parsed.op;
  const background = isTruthyFlag(src.background) || Boolean(src.job_id);
  const tool = targetToolFor(slug, op);
  if (tool) {
    const tier = riskTierFor(tool);
    if (background && tier === RISK_READ) return { tier: RISK_LOW, tool, unknown: false, conflict: false, slug, op };
    return { tier, tool, unknown: false, conflict: false, slug, op };
  }
  if (catalogPairKnown(slug, op)) {
    const access = fraggateOpAccess(op);
    if (!access.mutating && !background) return { tier: RISK_READ, tool: null, unknown: false, conflict: false, slug, op };
    return { tier: RISK_LOW, tool: null, unknown: false, conflict: false, slug, op };
  }
  if (slug === "mesh" && (op === "sot-sync" || op === "sot_sync")) {
    return { tier: RISK_LOW, tool: null, unknown: false, conflict: false, slug, op };
  }
  return { tier: RISK_HIGH, tool: null, unknown: true, conflict: false, slug, op };
}

export function dispatchableSlugOps() {
  const out = [];
  for (const [slug, ops] of Object.entries(LIVE_OPS)) {
    for (const op of ops) out.push({ slug, op, stub: false });
  }
  for (const [slug, ops] of Object.entries(STUB_OPS)) {
    for (const op of ops) out.push({ slug, op, stub: true });
  }
  return out;
}

/** Declared ceiling. fraggate_call uses the target slug/op tier. */
export function effectiveRisk(name, args) {
  const declared = riskTierFor(name);
  if (!declared) return null;
  if (resolvePublicToolName(name) !== "fraggate_call") return declared;
  const src = args && typeof args === "object" ? args : {};
  if (scopeMutantSkips("fraggate-op-tier")) {
    const access = fraggateOpAccess(src.op);
    const background = isTruthyFlag(src.background) || Boolean(src.job_id);
    if (!access.mutating && !background) return RISK_READ;
    return declared;
  }
  const info = fraggateCallTier(src);
  // Unknown stays the door's own refusal for a public caller. Scoped callers
  // are denied in assessCall.
  if (info.unknown) return declared;
  return info.tier;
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
 * Decision for one tools/call. confirm is the boolean true only.
 * dry_run skips that confirm only when that tool's dry_run path writes nothing.
 * Session exec and session close do not: dry_run still runs them on the HTTP
 * door. A high_risk call on those two without confirm refuses CONFIRM-REQUIRED.
 * A cost_incurring tool never runs.
 */
function dryRunWritesNothing(requested, dry_run) {
  if (dry_run !== true) return false;
  const name = resolvePublicToolName(requested) || requested;
  return name !== "runtime_session_exec" && name !== "runtime_session_close";
}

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
  if (tier === RISK_HIGH && confirm !== true && !dryRunWritesNothing(requested, dry_run)) {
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

function tierInScope(tier, scope) {
  if (scope === SCOPE_READ) return tier === RISK_READ;
  if (scope === SCOPE_WRITE) return tier === RISK_READ || tier === RISK_LOW;
  return true;
}

export function assessCall({ name, args, request, env }) {
  const requested = typeof name === "string" ? name : "";
  const declared = riskTierFor(requested);
  if (!declared) return { ok: true, unknown: true, requested_tool: requested };
  const who = effectiveScope(request, env);
  const callArgs = args && typeof args === "object" ? args : {};
  const doorName = resolvePublicToolName(requested);
  if ((doorName === "fraggate_call" || doorName === "runtime_session_exec") && conflictingTargetKeys(callArgs)) {
    return {
      ok: false,
      code: TARGET_CONFLICT,
      requested_tool: requested,
      risk_tier: declared,
      cost_incurring: false,
      slug: "",
      op: "",
    };
  }
  const opTier = doorName === "fraggate_call" ? fraggateCallTier(callArgs) : null;
  if (opTier && opTier.conflict) {
    return {
      ok: false,
      code: TARGET_CONFLICT,
      requested_tool: requested,
      risk_tier: declared,
      cost_incurring: false,
      slug: "",
      op: "",
    };
  }
  const skipOpTier = scopeMutantSkips("fraggate-op-tier");
  const effective_risk = effectiveRisk(requested, callArgs);
  const scoped = who.scope === SCOPE_READ || who.scope === SCOPE_WRITE;
  const denyUnknown = Boolean(opTier && opTier.unknown && scoped && !skipOpTier);
  const shown = denyUnknown ? RISK_HIGH : (opTier && !opTier.unknown && !skipOpTier ? opTier.tier : declared);
  const in_scope = opTier && !skipOpTier && scoped
    ? (denyUnknown ? false : tierInScope(opTier.tier, who.scope))
    : toolInScope(requested, who.scope);
  return assessDeclared({
    requested_tool: requested,
    risk_tier: shown,
    cost_incurring: costIncurringFor(requested),
    effective_risk,
    in_scope,
    // Scope confirm is boolean true only. "true", "yes", 1, and "1" do not confirm.
    confirm: !!(callArgs.confirm === true),
    dry_run: !!(callArgs.dry_run === true),
  });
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
  } else   if (code === COST_HELD) {
    message = "Cost-incurring calls stay refused. No paid provider path is enabled. Paid satellite stays HELD. Nothing ran.";
  } else if (code === TARGET_CONFLICT) {
    message = "name, slug, product, and tool must name one target, and op and verb must name one op. Nothing ran.";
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
