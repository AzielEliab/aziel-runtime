/**
 * FragGate door — discover, route, refuse. THE SINGLE DOOR.
 *
 * Locked call path (1.7.0 / MASTER-33):
 * Human → AZInterface → PUBLIC/UI/AGENT/API → FragGate → Lamb Lens
 * → SweepGate → Sentinel → Provenance/Input Packet → ChainLock-IN
 * → DecisionGATE → AZPIPE → Internal Domain Layer → optional ASE
 * → RoseClock → TemporalLock → ChainLock-OUT → ForgeReceipts → Return
 *
 * Domain softwares execute only inside Internal Domain Layer after AZPIPE.
 * Lamb Lens is fabric ethics AFTER FragGate — not a second door.
 * LambGate is not a hop. Author: Aziel Eliab. Identity is Aziel Eliab only.
 * Kernel: https://github.com/AzielEliab/fraggate (FG-0.1)
 * SPDX-License-Identifier: Apache-2.0
 */

import { check as decisiongateCheck } from "../engines/decisiongate/engine.js";
import { joinTypeForOp, normalizeJoinType } from "../engines/4dmap/engine.js";
import { executeLocal } from "../engines/runner.js";
import {
  WORKSPACE_SKIP_KEYS,
  attachWorkspace,
  claimedSessionId,
  isolationView,
  resolveCallerWorkspace,
  workspaceRefuseEnvelope,
} from "../workspace.js";
import { arch, LOCKED_STRIP, pipeInbound, pipeOutbound, thinPipe } from "../azpipe.js";
import { attachAttemptEnvelope, normalizeAttemptLink, recordAttemptReceipt, verifyParentAttempt } from "../receipt-attempt.js";
import { MEMORY_SLUG, runMemoryOp } from "../memory.js";
import { MESH_SLUG, runMeshOp } from "../mesh.js";
import { arkFirewall, arkKeysFor } from "../account/firewall.js";
import { ARK_ACCOUNT_OPS, runArkAccountOp } from "../account/ops.js";
import { azGeneratorCallRefuse, isAzGeneratorHallucSlug } from "../redline.js";
import { scopeReceiptFields } from "../tool-scope.js";
import {
  FG_GATE_REFUSE,
  FG_HALLUC_TOOL,
  FG_LOCAL_ONLY,
  FG_OK,
  FG_STUB,
  FG_UNKNOWN_OP,
  FRAGGATE_DOOR,
  FRAGGATE_KERNEL,
  existMcpHint,
} from "./codes.js";
import { appendLedger, currentLedger, ledgerTipView } from "./ledger.js";
import { MCP_PIN_SPEC, runNamedDoor, stripServerMeta } from "../mcp-pin.js";
import {
  LIVE_OPS,
  classifyCall,
  compactEntries,
  liveOpList,
  parseTarget,
  registryDigest,
  registrySummary,
  resolveOpAlias,
} from "./registry.js";

export function defaultClaim(slug, op, extra = {}) {
  const name = slug || "software";
  const verb = op || "op";
  const evidence = [
    `${name} ${verb} is on the aziel-runtime 1.7.0 FragGate public allowlist.`,
    "Cloudflare Worker isolate is the jail. engine_digest is required.",
  ];
  let join_type = extra.join_type || extra.join || null;
  if (slug === "4dmap") {
    join_type = normalizeJoinType(join_type) || joinTypeForOp(verb);
    evidence.push(`4DMap FragGate claim cites join type ${join_type} (4DM-WP-1.0). Not a sequential gate.`);
  }
  return {
    statement: `Execute the public FragGate allowlisted ${name} ${verb} operation inside the aziel-runtime Worker isolate without incrementing download counters or claiming a mesh hop.`,
    evidence,
    impact_pos: ["The agent receives a typed ResultEnvelope and display-ready output."],
    impact_neg: ["A refused or malformed call still writes an ask/refuse ledger tip."],
    values: ["Clarity without force"],
    accountable: "Aziel Eliab",
    ...(join_type ? { join_type } : {}),
  };
}

function existingTools() {
  return {
    ...existMcpHint(),
    live_ops: liveOpList(),
    allowlist: LIVE_OPS,
  };
}

function gateView(gate) {
  if (!gate || typeof gate !== "object") return null;
  return {
    final_state: gate.final_state || null,
    blocked_at: gate.blocked_at || null,
    lineage: Array.isArray(gate.lineage)
      ? gate.lineage.map((g) => ({ name: g.name, state: g.state, feedback: g.feedback }))
      : [],
  };
}

async function refuse({ code, name, slug, op, message, gate, extra, mcpTool }) {
  const pinReceipt = extra && extra.refusal_receipt && typeof extra.refusal_receipt.hash === "string" ? extra.refusal_receipt.hash : null;
  const { tip } = await appendLedger({
    asked: true,
    refused: true,
    code,
    name: name || slug || null,
    op: op || null,
    gate: gate && gate.final_state,
    ...scopeReceiptFields(mcpTool || "fraggate_call"),
    // RIB-073: hash of the sealed refusal, only when this refuse is a pin refusal.
    ...(pinReceipt ? { mcp_pin_receipt: pinReceipt } : {}),
  });
  return {
    ok: false,
    code,
    door: FRAGGATE_DOOR,
    kernel: false,
    kernel_repo_url: FRAGGATE_KERNEL,
    name: name || null,
    slug: slug || null,
    op: op || null,
    message,
    result: null,
    gate: gateView(gate),
    ledger_tip: tip,
    exist: existingTools(),
    ...(extra || {}),
  };
}

// Keyed on registry identity: buildRegistry() deep-freezes the registry, so its digest cannot go stale.
const registryDigestCache = new WeakMap();
async function cachedRegistryDigest(registry) {
  if (!registry || typeof registry !== "object") return null;
  if (!Object.isFrozen(registry)) return registryDigest(registry); // unfrozen (e.g. a test double): never cache
  let d = registryDigestCache.get(registry);
  if (!d) {
    d = registryDigest(registry);
    registryDigestCache.set(registry, d);
    d.catch(() => registryDigestCache.delete(registry));
  }
  return d;
}

async function serverProvenance(o) {
  const m = await import("../server-provenance.js");
  return m.serverProvenance(o);
}

function modelRequest(src, payload) {
  const top = src && typeof src === "object" ? src : {};
  return {
    payload: payload && typeof payload === "object" && !Array.isArray(payload) ? payload : null,
    requested_alias: top.requested_alias,
    model_alias: top.model_alias,
    alias: top.alias,
    model: top.model,
  };
}

async function modelFields(request, response) {
  const { modelCallFields } = await import("../model-provenance.js");
  return modelCallFields({ request, response, prior: currentLedger().entries });
}

async function accept({ name, slug, op, result, gate, engine, env = null, registry = null, request = null }) {
  // RIB-039: which server answered (deployed code + tool digest), null with a reason when unresolved.
  const server = await serverProvenance({
    env,
    tool: name || slug,
    slug,
    engine_digest: engine && engine.engine_digest ? engine.engine_digest : null,
    registry_digest: registry ? await cachedRegistryDigest(registry) : null,
  });
  const model = await modelFields(request, result);
  const { tip } = await appendLedger({
    asked: true,
    refused: false,
    code: FG_OK,
    name: name || slug,
    op,
    gate: gate && gate.final_state,
    ...server,
    ...model,
    ...scopeReceiptFields("fraggate_call"),
  });
  return {
    ok: true,
    code: FG_OK,
    door: FRAGGATE_DOOR,
    kernel: false,
    kernel_repo_url: FRAGGATE_KERNEL,
    name: name || slug,
    slug,
    op,
    result,
    gate: gateView(gate),
    ledger_tip: tip,
    engine: engine || null,
    // RIB-039 (read-only): the same provenance stamped on this call's ledger row.
    server_path: server.server_path ?? null,
    server_hash: server.server_hash ?? null,
    server_reason: server.server_reason ?? null,
    server_basis: server.server_basis ?? null,
    server_tool: server.server_tool ?? null,
    ...model,
  };
}

export async function listRegistry(registry) {
  const digest = await registryDigest(registry);
  return {
    ok: true,
    door: FRAGGATE_DOOR,
    kernel: false,
    kernel_repo_url: FRAGGATE_KERNEL,
    ...registrySummary(registry, digest),
    pipeline: arch(),
    pipeline_strip: LOCKED_STRIP,
    entries: compactEntries(registry),
  };
}

export async function describeRegistry(args, registry, bySlug) {
  const target = parseTarget(args, registry, bySlug);
  if (!target.raw) {
    // First call with no name: describe the whole door instead of refusing.
    return { ...(await listRegistry(registry)), hint: "Pass name or slug (e.g. {\"slug\":\"foldlock\"}) to describe one software." };
  }
  if (!target.entry) {
    return refuse({
      code: FG_HALLUC_TOOL,
      name: target.raw,
      slug: target.slug,
      op: target.op,
      message: `Unknown name ${JSON.stringify(target.raw || "")}. Not in the FragGate registry.`,
    });
  }
  const e = target.entry;
  return {
    ok: true,
    door: FRAGGATE_DOOR,
    name: e.name,
    slug: e.slug,
    digest: e.digest,
    status: e.status,
    ops: e.ops,
    stub_ops: e.stub_ops,
    description: e.description,
    note: e.note,
    domain: e.domain || null,
    domain_id: e.domain_id || null,
    placement: e.placement || null,
    peers: e.peers || undefined,
    fabric_neighbors: e.fabric_neighbors || undefined,
    hubs: e.hubs || undefined,
    worker_url: e.worker_url || undefined,
    cross_map: e.cross_map || undefined,
    live: e.status === "live",
    local_only: e.status === "local_only",
    stub: e.status === "stub",
    local_not_hosted: Boolean(e.local_not_hosted) || e.status === "stub",
    op_aliases: e.op_aliases || {},
    pipeline: arch(),
    pipeline_strip: LOCKED_STRIP,
    domain_doors:
      e.slug === "4dmap"
        ? {
            inspection: true,
            slug: "4dmap",
            spec: "4DM-WP-1.0",
            sequential_gate: false,
            note: "4DMap is a Research-domain inspection frame T/Δ/Γ/Π inside Internal Domain Layer after AZPIPE. Isolated software, not an additional door.",
          }
        : { inspection: "4dmap", sequential_gate: false },
  };
}

export async function verifyRegistry(args, registry, bySlug) {
  const src = args && typeof args === "object" ? args : {};
  const wantDigest = src.digest ? String(src.digest).trim().toLowerCase() : "";
  const target = parseTarget(src, registry, bySlug);
  const digest = await registryDigest(registry);

  if (!wantDigest && !target.raw) {
    return {
      ok: true,
      door: FRAGGATE_DOOR,
      kind: "registry",
      registry_digest: digest,
      message: "Registry digest. Pass name or slug to verify one software, or digest to check the registry.",
    };
  }

  if (wantDigest && !target.raw) {
    const match = digest === wantDigest;
    return {
      ok: match,
      door: FRAGGATE_DOOR,
      kind: "registry",
      registry_digest: digest,
      matched: match,
      message: match ? "Registry digest matches." : "Registry digest does not match.",
    };
  }

  if (!target.entry) {
    return refuse({
      code: FG_HALLUC_TOOL,
      name: target.raw,
      slug: target.slug,
      op: target.op,
      message: `Cannot verify unknown name ${JSON.stringify(target.raw || "")}.`,
    });
  }

  const e = target.entry;
  const digestMatch = wantDigest ? e.digest === wantDigest : true;
  return {
    ok: digestMatch,
    door: FRAGGATE_DOOR,
    kind: "entry",
    name: e.name,
    slug: e.slug,
    digest: e.digest,
    status: e.status,
    ops: e.ops,
    registry_digest: digest,
    matched: digestMatch,
    message: digestMatch
      ? `${e.name} is ${e.status} in the FragGate registry.`
      : `${e.name} digest does not match.`,
  };
}

function claimFromArgs(args, slug, op) {
  const src = args && typeof args === "object" ? args : {};
  const payload = src.payload && typeof src.payload === "object" ? src.payload : {};
  const claim = src.claim || src.proposal || src.ground || null;
  const cited = payload.join_type || payload.join || (claim && claim.join_type) || null;
  if (claim && typeof claim === "object") {
    if (slug !== "4dmap") return claim;
    const join_type = normalizeJoinType(cited) || joinTypeForOp(op);
    const evidence = Array.isArray(claim.evidence) ? claim.evidence.slice() : [];
    if (!evidence.some((row) => /join type/i.test(String(row)))) {
      evidence.push(`4DMap FragGate claim cites join type ${join_type} (4DM-WP-1.0). Not a sequential gate.`);
    }
    return { ...claim, join_type, evidence };
  }
  return defaultClaim(slug, op, { join_type: cited });
}

/**
 * Shared allowlist refuse (halluc / stub / unknown op / local-only).
 * Same code and message for a live call and a dry_run preview.
 */
function classificationRefuse(classified, target) {
  if (classified.kind === "halluc") {
    return {
      code: FG_HALLUC_TOOL,
      name: target.raw,
      slug: target.slug,
      op: target.op,
      message: `FG-HALLUC-TOOL: ${JSON.stringify(target.raw || "")} is not a FragGate registry name. Use fraggate_list.`,
    };
  }
  if (classified.kind === "stub") {
    return {
      code: FG_STUB,
      name: target.entry.name,
      slug: target.entry.slug,
      op: target.op,
      extra: { status: "stub" },
      message: `${target.entry.name} ${target.op} is stub — local, not hosted. Never execute on the public mesh.`,
    };
  }
  if (classified.kind === "unknown_op") {
    return {
      code: FG_UNKNOWN_OP,
      name: target.entry.name,
      slug: target.entry.slug,
      op: target.op,
      extra: { status: target.entry.status, ops: target.entry.ops },
      message: target.op
        ? `${target.entry.name} has no public FragGate op ${JSON.stringify(target.op)}. Live ops: ${(target.entry.ops || []).join(", ") || "(none)"}.`
        : `${target.entry.name} is in the registry (${target.entry.status}). Pass op.`,
    };
  }
  if (classified.kind === "local_only") {
    return {
      code: FG_LOCAL_ONLY,
      name: target.entry.name,
      slug: target.entry.slug,
      op: target.op,
      extra: { status: "local_only" },
      message: `${target.entry.name}${target.op ? ` ${target.op}` : ""} is local_only — device-local, not hosted. Not live on the public FragGate door.`,
    };
  }
  return null;
}

/**
 * Catalog preview for MCP dry_run. Same refuse code and message as admitCall.
 * Does not append a ledger tip and does not execute.
 */
export function previewCatalogAdmission(args, registry, bySlug) {
  const target = parseTarget(args, registry, bySlug);
  const classified = classifyCall(target.entry, target.op);
  const spec = classificationRefuse(classified, target);
  if (!spec) return { proceed: true, target, classified };
  return {
    proceed: false,
    envelope: {
      ok: false,
      code: spec.code,
      door: FRAGGATE_DOOR,
      kernel: false,
      kernel_repo_url: FRAGGATE_KERNEL,
      name: spec.name || null,
      slug: spec.slug || null,
      op: spec.op || null,
      message: spec.message,
      result: null,
      mutated: false,
      dry_run: true,
      ledger_written: false,
      exist: existingTools(),
      ...(spec.extra || {}),
    },
  };
}

/**
 * Admit or refuse a call. No handler on refuse.
 * Classify (halluc / stub / local_only) always runs at FragGate.
 * DecisionGATE is deferred on the FragGate call path (gate:false) so it
 * sits AFTER ChainLock-IN inside AZPIPE. Session exec still gates here.
 */
export async function admitCall(args, registry, bySlug, opts = {}) {
  const target = parseTarget(args, registry, bySlug);
  const classified = classifyCall(target.entry, target.op);
  const deferGate = opts && opts.gate === false;
  const spec = classificationRefuse(classified, target);
  if (spec) {
    return {
      admitted: false,
      envelope: await refuse(spec),
      target,
    };
  }

  const claim = claimFromArgs(args, target.entry.slug, target.op);
  if (deferGate) {
    return { admitted: true, target, gate: null, claim, deferred_gate: true };
  }
  const gate = decisiongateCheck(claim);
  if (!gate || gate.final_state !== "PASS") {
    return {
      admitted: false,
      envelope: await refuse({
        code: FG_GATE_REFUSE,
        name: target.entry.name,
        slug: target.entry.slug,
        op: target.op,
        gate,
        extra: { status: "live" },
        message: `DecisionGATE ${gate && gate.final_state ? gate.final_state : "REFUSE"} — no handler.`,
      }),
      target,
      gate,
    };
  }

  return { admitted: true, target, gate, claim };
}

/** DecisionGATE refuse for a runtime tool that has no catalog slug. Writes a ledger tip. */
export async function refuseRuntimeGate(name, gate) {
  return refuse({
    code: FG_GATE_REFUSE,
    name: name || null,
    op: name || null,
    gate,
    message: `DecisionGATE ${gate && gate.final_state ? gate.final_state : "REFUSE"} — no handler.`,
  });
}

export async function fraggateCall(args, registry, bySlug, env, request = null) {
  // RIB-076: bind the caller's scope_coverage declaration for audit/check ops to this call's ledger rows.
  const { runWithScopeCoverage, scopeCoverageFromArgs } = await import("../scope-coverage.js");
  const declared = scopeCoverageFromArgs(args);
  if (declared == null) return fraggateCallInner(args, registry, bySlug, env, request);
  const a = args && typeof args === "object" ? args : {};
  return runWithScopeCoverage(declared, { tool: "fraggate_call", op: a.op || a.verb || null }, () =>
    fraggateCallInner(args, registry, bySlug, env, request),
  );
}

async function fraggateCallInner(args, registry, bySlug, env, request = null) {
  // USER-SIGNIN-ARK-1.0 §4: the credential firewall runs before anything reads args.
  args = await arkFirewall(args);
  const { policyScreened, preExecScreen, runScreened } = await import("../x-reply-policy.js");
  if (!policyScreened()) {
    const screen = await preExecScreen({ name: "fraggate_call", args, env, request, now: Date.now() });
    if (!screen.ok) {
      const src = args && typeof args === "object" ? args : {};
      return refuse({
        code: screen.code,
        name: src.slug || src.name || src.product ? String(src.slug || src.name || src.product) : null,
        slug: src.slug || src.name || src.product ? String(src.slug || src.name || src.product) : null,
        op: src.op ? String(src.op) : null,
        message: screen.message,
        extra: {
          fail_closed: true,
          executed: false,
          written: false,
          spec: "AZRT-X-REPLY-POLICY-1.0",
          attribution: screen.attribution,
          refusal_receipt: screen.refusal_receipt,
        },
      });
    }
    if (screen.engaged) {
      const out = await runScreened(() => fraggateCallAfterScreen(args, registry, bySlug, env, request));
      if (out && typeof out === "object") {
        out.attribution = screen.attribution;
        if (screen.hook_tip) out.hook_tip = screen.hook_tip;
      }
      return out;
    }
  }
  return fraggateCallAfterScreen(args, registry, bySlug, env, request);
}

async function fraggateCallAfterScreen(args, registry, bySlug, env, request) {
  const attempt = normalizeAttemptLink(args && typeof args === "object" ? args : {}, { generate: true });
  if (!attempt.ok) {
    return refuse({
      code: FG_GATE_REFUSE,
      name: args && (args.name || args.slug || args.product) ? String(args.name || args.slug || args.product) : null,
      slug: args && (args.slug || args.name || args.product) ? String(args.slug || args.name || args.product) : null,
      op: args && args.op ? String(args.op) : null,
      message: attempt.error,
    });
  }
  const parentCheck = await verifyParentAttempt(attempt, env);
  if (!parentCheck.ok) {
    return refuse({
      code: FG_GATE_REFUSE,
      name: args && (args.name || args.slug || args.product) ? String(args.name || args.slug || args.product) : null,
      slug: args && (args.slug || args.name || args.product) ? String(args.slug || args.name || args.product) : null,
      op: args && args.op ? String(args.op) : null,
      message: parentCheck.error,
    });
  }
  const envelope = await fraggateCallBody(args, registry, bySlug, env, request, attempt);
  if (envelope && typeof envelope === "object") {
    const ids = [
      envelope.result && envelope.result.receipt && envelope.result.receipt.hash,
      envelope.result && envelope.result.receipt && envelope.result.receipt.receipt_id,
      envelope.forgereceipts && envelope.forgereceipts.hash,
      envelope.receipt && envelope.receipt.hash,
    ].filter(Boolean);
    await recordAttemptReceipt(attempt.request_id, attempt.attempt_n, ids, env, { ok: envelope.ok !== false });
  }
  return attachAttemptEnvelope(envelope, attempt);
}

async function fraggateCallBody(args, registry, bySlug, env, request, attempt) {
  const asked = args && typeof args === "object" ? args.slug || args.name || args.product : "";
  if (isAzGeneratorHallucSlug(asked)) {
    return { ...azGeneratorCallRefuse({ slug: String(asked || "") }), door: FRAGGATE_DOOR };
  }
  const admission = await admitCall(args, registry, bySlug, { gate: false, env });
  if (!admission.admitted) return admission.envelope;

  const { target, claim } = admission;
  const src = args && typeof args === "object" ? args : {};
  const resolvedWorkspace = await resolveCallerWorkspace({
    request,
    env,
    sessionId: claimedSessionId(src),
  });
  if (!resolvedWorkspace.ok) {
    return workspaceRefuseEnvelope(resolvedWorkspace, {
      name: target.entry.name,
      slug: target.entry.slug,
      op: target.op,
    });
  }
  env = attachWorkspace(env && typeof env === "object" ? env : {}, resolvedWorkspace.workspace);
  // AZConsequence (AuditBot aziel-runtime#429 P2-1): AZPIPE fld3Wire and payloadWithoutMeta rebuild
  // objects with "out[k] = v", which drops an own "__proto__" key and flattens non-plain prototypes
  // before the engine's strict scan can see them. Reject reserved keys (__proto__, constructor,
  // prototype) and non-plain prototypes on the raw door input, fail-closed, before any folding.
  if (target.entry.slug === "azconsequence") {
    const { scanValue, StrictError } = await import("../engines/azconsequence/strict.js");
    let pollution = null;
    try {
      scanValue(src, "$args");
      if (src.payload !== undefined) scanValue(src.payload, "$payload");
    } catch (err) {
      if (!(err instanceof StrictError)) throw err;
      pollution = err;
    }
    if (pollution) {
      return refuse({
        code: pollution.code,
        name: target.entry.name,
        slug: target.entry.slug,
        op: target.op,
        message: "AZConsequence door refused the payload before AZPIPE: " + pollution.message,
        extra: { fail_closed: true, executed: false, status: 400 },
      });
    }
  }
  // AZContinuum: same raw-door scan. AZPIPE folding drops own "__proto__" keys
  // and flattens non-plain prototypes before the engine verifier can see them.
  if (target.entry.slug === "azcontinuum") {
    const { scanValue, CanonicalError } = await import("../engines/azcontinuum/canon.js");
    let pollution = null;
    try {
      scanValue(src, "$args");
      if (src.payload !== undefined) scanValue(src.payload, "$payload");
    } catch (err) {
      if (!(err instanceof CanonicalError)) throw err;
      pollution = err;
    }
    if (pollution) {
      return refuse({
        code: pollution.code,
        name: target.entry.name,
        slug: target.entry.slug,
        op: target.op,
        message: "AZContinuum door refused the payload before AZPIPE: " + pollution.message,
        extra: { fail_closed: true, executed: false, status: 400 },
      });
    }
  }
  let rawPayload = src.payload !== undefined ? src.payload : payloadWithoutMeta(src);
  // RIB-076: a payload-level coverage declaration is stamped on the receipt, not forwarded to the engine.
  if (rawPayload && typeof rawPayload === "object" && !Array.isArray(rawPayload) && "scope_coverage" in rawPayload) {
    rawPayload = { ...rawPayload };
    delete rawPayload.scope_coverage;
  }
  // USER-SIGNIN-ARK-1.0: account ciphertext is opaque, strictly base64 and sha256-bound in ops.js. SweepGate
  // pattern checks (e.g. the "MZ" mark) hit random ciphertext ~1 in 30 appends, so the sweep sees a stand-in
  // for that one field; every other field is still swept. Non-base64 ct_b64 is swept as-is.
  const arkOpaque =
    target.entry.slug === "ark" &&
    ARK_ACCOUNT_OPS.includes(String(target.op)) &&
    rawPayload && typeof rawPayload === "object" && !Array.isArray(rawPayload) &&
    typeof rawPayload.ct_b64 === "string" && /^[A-Za-z0-9+/]{1,65536}={0,2}$/.test(rawPayload.ct_b64);
  const inbound = await pipeInbound({
    payload: arkOpaque ? { ...rawPayload, ct_b64: "[ark-ciphertext]" } : rawPayload,
    claim,
    env,
    slug: target.entry.slug,
    op: target.op,
    subject: `${target.entry.slug} ${target.op}`,
    untrusted: false,
  });
  const gate = inbound.gate_check || inbound.gates;
  if (!inbound.ok) {
    const sweep = inbound.refuse === "sweep-isolate" || inbound.closed_at === "sweepgate";
    const atGate = inbound.closed_at === "decisiongate";
    const atLamb = inbound.closed_at === "lamb-lens";
    const atSentinel = inbound.closed_at === "sentinel";
    const code = sweep
      ? "FG-SWEEP-ISOLATE"
      : atLamb
        ? "FG-LAMB-REFUSE"
        : atSentinel
          ? "FG-SENTINEL"
          : inbound.refuse === "illegal-reorder"
            ? "FG-REORDER"
            : FG_GATE_REFUSE;
    return refuse({
      code,
      name: target.entry.name,
      slug: target.entry.slug,
      op: target.op,
      gate: atGate ? gate : null,
      extra: {
        pipe: thinPipe(inbound),
        sweep: inbound.sweep,
        lamb_lens: inbound.lamb_lens,
        sentinel: inbound.sentinel,
        status: "live",
        closed_at: inbound.closed_at,
      },
      message: sweep
        ? "SweepGate isolate — airlock closed. Do not merge."
        : atLamb
          ? `Lamb Lens ${inbound.refuse === "lamb-hold" ? "HOLD-UNCERTAIN" : "REFUSE"} — no handler. Fabric ethics after FragGate. Not a second door.`
          : atSentinel
            ? `Sentinel ${inbound.refuse || "reject"} — no handler. No rollback.`
            : atGate
              ? `DecisionGATE ${gate && gate.final_state ? gate.final_state : "REFUSE"} — no handler.`
              : `AZPIPE ${inbound.refuse || "refuse"} — no handler.`,
    });
  }
  let payload = inbound.admitted !== undefined ? inbound.admitted : rawPayload;
  if (arkOpaque && payload && typeof payload === "object") payload = { ...payload, ct_b64: rawPayload.ct_b64 };
  if (target.entry.slug === "forgereceipts" && payload && typeof payload === "object" && !Array.isArray(payload)) {
    payload = {
      ...payload,
      request_id: attempt.request_id,
      attempt_n: attempt.attempt_n,
      parent_receipt_id: attempt.parent_receipt_id,
      correlation_id: attempt.correlation_id,
      outcome: attempt.outcome,
    };
  }
  const resolved = resolveOpAlias(target.entry.slug, target.op);
  // AZNews reads honor a top-level dry_run: the flag rides into the payload so no receipt is minted.
  if (target.entry.slug === "4dmap" && /^news_/.test(String(resolved.op)) && payload && typeof payload === "object" && !Array.isArray(payload)) {
    const dry = src.dry_run;
    if (dry === true || dry === 1 || dry === "1" || dry === "true") payload = { ...payload, dry_run: true };
  }
  // AZBrowser search stays callable without confirm. Persist a receipt only when
  // the top-level FragGate confirm flag is boolean true. Caller-supplied
  // payload.confirm is stripped so it cannot authorize the write.
  if (
    target.entry.slug === "azbrowser" &&
    /^(ethical_search|lamb_lens_search)$/.test(String(resolved.op))
  ) {
    const base = payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {};
    const { confirm: _confirm, ...rest } = base;
    payload = { ...rest, confirm: src.confirm === true };
  }
  // 4DMAP-PLOT-PERSIST-1.0 / History Lock: persist_confirmed comes only from the
  // top-level FragGate confirm flag. Caller-supplied payload.confirm and
  // payload.persist_confirmed are stripped so they cannot authorize a write.
  // audit_engine is read-only; expansion.js exact() rejects unknown fields, so
  // persist_confirmed (and dry_run) stay off that payload.
  if (target.entry.slug === "4dmap" && payload && typeof payload === "object" && !Array.isArray(payload)) {
    const yes = (v) => v === true || v === 1 || v === "1" || v === "true";
    const { confirm: _confirm, persist_confirmed: _persist, internal: _internal, ...rest } = payload;
    if (String(resolved.op) === "audit_engine") {
      payload = rest;
    } else if (["news_events_list", "news_backfill_status", "news_issues_list"].includes(String(resolved.op))) {
      // Read-only daily news ops keep a strict payload: persist_confirmed is a write-gate flag.
      payload = rest;
      if (yes(src.dry_run)) payload = { ...payload, dry_run: true };
    } else {
      payload = { ...rest, persist_confirmed: yes(src.confirm), ...(yes(src.dry_run) ? { dry_run: true } : {}) };
    }
  }
  // LATTICE-LEARN-1.0: a top-level dry_run rides into lattice-learn so a preview never moves the cursor.
  if (target.entry.slug === MEMORY_SLUG && /^lattice[-_]learn$/.test(String(resolved.op)) && payload && typeof payload === "object" && !Array.isArray(payload)) {
    const dry = src.dry_run;
    if (dry === true || dry === 1 || dry === "1" || dry === "true") payload = { ...payload, dry_run: true };
  }
  const runAdmitted = async () => {
  if (target.entry.slug === MEMORY_SLUG) {
    const result = await runMemoryOp(resolved.op, payload, env, request);
    const accepted = await accept({
      name: target.entry.name,
      slug: target.entry.slug,
      op: target.op,
      result,
      gate: inbound.gate_check || gate,
      env,
      registry,
      engine: {
        engine_digest: null,
        ran_in: "aziel-runtime",
        true_engine_runtime: false,
        mode: "akm-triad",
        status: result && result.ok === false ? 400 : 200,
      },
      request: modelRequest(src, payload),
    });
    if (resolved.aliased) {
      accepted.canonical_op = resolved.op;
      accepted.aliased = true;
    }
    return decoratePipe(accepted, inbound, result, env, claim, attempt);
  }
  if (target.entry.slug === "ark" && ARK_ACCOUNT_OPS.includes(String(resolved.op))) {
    const result = await runArkAccountOp(resolved.op, payload, env, request, arkKeysFor(args), {
      handle: args,
      credential_error: src.credential_error,
      credential_mode: src.credential_mode,
    });
    const accepted = await accept({
      name: target.entry.name,
      slug: target.entry.slug,
      op: target.op,
      result,
      gate: inbound.gate_check || gate,
      env,
      registry,
      engine: {
        engine_digest: null,
        ran_in: "aziel-runtime",
        true_engine_runtime: false,
        mode: "ark-account",
        status: result && result.ok === false ? 400 : 200,
      },
      request: modelRequest(src, payload),
    });
    // Outbound sweep sees opaque base64 ciphertext rows as stand-ins (same rule as inbound).
    const B64 = /^[A-Za-z0-9+/]{1,65536}={0,2}$/;
    const sweepResult = result && Array.isArray(result.rows)
      ? { ...result, rows: result.rows.map((row) => (row && typeof row.ct_b64 === "string" && B64.test(row.ct_b64) ? { ...row, ct_b64: "[ark-ciphertext]" } : row)) }
      : result;
    return decoratePipe(accepted, inbound, sweepResult, env, claim, attempt);
  }
  if (target.entry.slug === MESH_SLUG) {
    // AZBot round 3: the /mcp caller's hashed IP reaches the agent limits (not one shared "none" bucket).
    const meshMeta = String(resolved.op || "").startsWith("agent-") ? await (await import("../agent-subnet.js")).agentMetaOf(request) : {};
    const result = await runMeshOp(resolved.op, payload, env, meshMeta);
    const accepted = await accept({
      name: target.entry.name,
      slug: target.entry.slug,
      op: target.op,
      result,
      gate: inbound.gate_check || gate,
      env,
      registry,
      engine: {
        engine_digest: null,
        ran_in: "aziel-runtime",
        true_engine_runtime: false,
        mode: "qnm-rollup",
        status: result && result.ok === false ? 400 : 200,
      },
      request: modelRequest(src, payload),
    });
    if (resolved.aliased) {
      accepted.canonical_op = resolved.op;
      accepted.aliased = true;
    }
    return decoratePipe(accepted, inbound, result, env, claim, attempt);
  }
  const local = await executeLocal({
    slug: target.entry.slug,
    op: resolved.op,
    payload,
    ranIn: "aziel-runtime",
    env,
  });

  if (!local || local.unsupported) {
    return refuse({
      code: FG_LOCAL_ONLY,
      name: target.entry.name,
      slug: target.entry.slug,
      op: target.op,
      gate,
      extra: { status: "live" },
      message: `${target.entry.name} ${target.op} is allowlisted but this isolate cannot run it (binding-only / unsupported). Proxy is not exec.`,
    });
  }

  let parsed = null;
  try {
    parsed = JSON.parse(local.responseText);
  } catch {
    parsed = { text: local.responseText };
  }

  const accepted = await accept({
    name: target.entry.name,
    slug: target.entry.slug,
    op: target.op,
    result: parsed,
    gate: inbound.gate_check || gate,
    env,
    registry,
    engine: {
      engine_digest: local.engine_digest,
      ran_in: local.ran_in,
      true_engine_runtime: local.true_engine_runtime,
      mode: local.mode,
      status: local.status,
    },
    request: modelRequest(src, payload),
  });
  if (resolved.aliased) {
    accepted.canonical_op = resolved.op;
    accepted.aliased = true;
  }
  return decoratePipe(accepted, inbound, parsed, env, claim, attempt);
  };

  // RIB-073: one choke point. A named MCP server is refused before runAdmitted.
  const out = await runNamedDoor({
    src,
    env,
    tool: target.entry.name,
    slug: target.entry.slug,
    registry_digest: registry ? await cachedRegistryDigest(registry) : null,
    dispatch: runAdmitted,
  });
  if (out && out.spec === MCP_PIN_SPEC && out.refusal_receipt) {
    return refuse({
      code: out.code,
      name: target.entry.name,
      slug: target.entry.slug,
      op: target.op,
      message: out.message,
      extra: {
        executed: false,
        spec: out.spec,
        expected_hash: out.expected_hash,
        observed_hash: out.observed_hash,
        expected_version: out.expected_version,
        observed_version: out.observed_version,
        expected_identity: out.expected_identity,
        observed_identity: out.observed_identity,
        refusal_receipt: out.refusal_receipt,
      },
    });
  }
  return out;
}

async function decoratePipe(accepted, inbound, parsed, env, claim, attempt) {
  const outbound = await pipeOutbound({
    result: parsed,
    env,
    claim,
    slug: accepted && accepted.slug,
    subject: accepted ? `${accepted.slug} ${accepted.op}` : "azpipe",
    attempt,
  });
  accepted.pipe = thinPipe(outbound.ok ? outbound : inbound);
  accepted.pipeline_strip = LOCKED_STRIP;
  accepted.domain_doors = (inbound && inbound.domain_doors) || null;
  accepted.domain_layer = (inbound && inbound.domain_layer) || (outbound && outbound.domain_layer) || null;
  accepted.lamb_lens = (inbound && inbound.lamb_lens) || null;
  accepted.sentinel = (inbound && inbound.sentinel) || null;
  accepted.provenance = (inbound && inbound.provenance) || null;
  if (!outbound.ok && (outbound.refuse === "sweep-isolate" || outbound.closed_at === "sweepgate")) {
    accepted.ok = false;
    accepted.result = null;
    accepted.message = "SweepGate isolate on outbound. Do not merge.";
    accepted.sweep = outbound.sweep;
    return attachAttemptEnvelope(accepted, attempt);
  }
  accepted.isolation = isolationView(env);
  if (inbound && inbound.inner && inbound.inner.entry) accepted.entry = inbound.inner.entry;
  if (outbound && outbound.inner && outbound.inner.exit) accepted.receipt = outbound.inner.exit;
  if (outbound && outbound.inner && outbound.inner.temporal) accepted.temporal = outbound.inner.temporal;
  if (outbound && outbound.inner && outbound.inner.staticclock) accepted.staticclock = outbound.inner.staticclock;
  if (outbound && outbound.inner && outbound.inner.roseclock) accepted.roseclock = outbound.inner.roseclock;
  if (outbound && outbound.inner && outbound.inner.forgereceipts) accepted.forgereceipts = outbound.inner.forgereceipts;
  return attachAttemptEnvelope(accepted, attempt);
}

function payloadWithoutMeta(src) {
  const skip = new Set([
    "name",
    "slug",
    "product",
    "tool",
    "op",
    "verb",
    "claim",
    "proposal",
    "ground",
    "payload",
    "session_id",
    "id",
    "confirm",
    "dry_run",
    "credential_mode",
    "credential_error",
    "background",
    "job_id",
    "request_id",
    "attempt_n",
    "parent_receipt_id",
    "correlation_id",
    "outcome",
    // receipt-guard arg names (goal_id, context_refs, context_hash, node_ids, schema_hash)
    "goal_id",
    "context_refs",
    "context_hash",
    "node_ids",
    "schema_hash",
    // RIB-076: coverage declaration is stamped on the receipt, not forwarded to the engine.
    "scope_coverage",
    ...WORKSPACE_SKIP_KEYS,
  ]);
  const out = {};
  for (const [k, v] of Object.entries(stripServerMeta(src))) {
    if (skip.has(k)) continue;
    out[k] = v;
  }
  return out;
}

export async function namedDecisiongateCheck(args, env) {
  // RIB-076: bind the caller's scope_coverage declaration to this check's ledger row.
  const { runWithScopeCoverage, scopeCoverageFromArgs } = await import("../scope-coverage.js");
  const declared = scopeCoverageFromArgs(args);
  if (declared == null) return namedDecisiongateCheckInner(args, env);
  return runWithScopeCoverage(declared, { tool: "decisiongate_check", op: "check" }, () => namedDecisiongateCheckInner(args, env));
}

async function namedDecisiongateCheckInner(args, env) {
  const payload = args && typeof args === "object" ? args : {};
  const out = await runNamedDoor({
    src: payload,
    env,
    tool: "DecisionGATE",
    slug: "decisiongate",
    dispatch: () => namedDecisiongateBody(payload, env),
  });
  if (out && out.spec === MCP_PIN_SPEC && out.refusal_receipt) {
    return refuse({
      code: out.code,
      name: "DecisionGATE",
      slug: "decisiongate",
      op: "check",
      message: out.message,
      extra: {
        executed: false,
        spec: out.spec,
        expected_hash: out.expected_hash,
        observed_hash: out.observed_hash,
        refusal_receipt: out.refusal_receipt,
      },
    });
  }
  return out;
}

async function namedDecisiongateBody(payload, env) {
  const clean = stripServerMeta(payload);
  // RIB-076: the coverage declaration is stamped on the ledger row, not sent to the engine.
  if (clean && typeof clean === "object" && !Array.isArray(clean)) {
    delete clean.scope_coverage;
    if (clean.payload && typeof clean.payload === "object" && !Array.isArray(clean.payload) && "scope_coverage" in clean.payload) {
      clean.payload = { ...clean.payload };
      delete clean.payload.scope_coverage;
    }
  }
  const local = await executeLocal({
    slug: "decisiongate",
    op: "check",
    payload: clean,
    ranIn: "aziel-runtime",
    env,
  });
  let parsed = null;
  try {
    parsed = JSON.parse(local && local.responseText ? local.responseText : "{}");
  } catch {
    parsed = { text: local && local.responseText };
  }
  const state = parsed && parsed.final_state;
  const refused = state && state !== "PASS";
  const model = await modelFields(clean, parsed);
  const { tip } = await appendLedger({
    asked: true,
    refused: Boolean(refused),
    code: refused ? FG_GATE_REFUSE : FG_OK,
    name: "DecisionGATE",
    op: "check",
    gate: state || null,
    ...(await serverProvenance({ env, tool: "DecisionGATE", slug: "decisiongate", engine_digest: local && local.engine_digest ? local.engine_digest : null })),
    ...model,
    ...scopeReceiptFields("decisiongate_check"),
  });
  return {
    ok: true,
    code: FG_OK,
    door: FRAGGATE_DOOR,
    name: "DecisionGATE",
    slug: "decisiongate",
    op: "check",
    result: parsed,
    gate: gateView(parsed),
    ledger_tip: tip,
    named_module: true,
    ...model,
  };
}

export async function libraryLookup(args, env) {
  const src = args && typeof args === "object" ? args : {};
  const out = await runNamedDoor({
    src,
    env,
    tool: "Aziel Digital Library",
    slug: "aziel-corpus",
    dispatch: () => libraryLookupBody(src, env),
  });
  if (out && out.spec === MCP_PIN_SPEC && out.refusal_receipt) {
    return refuse({
      code: out.code,
      name: "Aziel Digital Library",
      slug: "aziel-corpus",
      op: String(src.op || "search"),
      message: out.message,
      extra: {
        executed: false,
        spec: out.spec,
        expected_hash: out.expected_hash,
        observed_hash: out.observed_hash,
        refusal_receipt: out.refusal_receipt,
      },
    });
  }
  return out;
}

async function libraryLookupBody(src, env) {
  const op = String(src.op || "search").trim() || "search";
  const allowed = new Set(["search", "example", "skill", "health"]);
  if (!allowed.has(op)) {
    return refuse({
      code: FG_UNKNOWN_OP,
      name: "Aziel Digital Library",
      slug: "aziel-corpus",
      op,
      mcpTool: "library_lookup",
      message: `library_lookup is read-only. Allowed ops: search, example, skill.`,
    });
  }
  const payload = src.payload !== undefined ? stripServerMeta(src.payload) : stripServerMeta(src);
  const local = await executeLocal({
    slug: "aziel-corpus",
    op,
    payload,
    ranIn: "aziel-runtime",
    env,
  });
  let parsed = null;
  try {
    parsed = JSON.parse(local && local.responseText ? local.responseText : "{}");
  } catch {
    parsed = { text: local && local.responseText };
  }
  const model = await modelFields(payload, parsed);
  const { tip } = await appendLedger({
    asked: true,
    refused: false,
    code: FG_OK,
    name: "Aziel Digital Library",
    op,
    gate: "read-only",
    ...(await serverProvenance({ env, tool: "Aziel Digital Library", slug: "aziel-corpus", engine_digest: local && local.engine_digest ? local.engine_digest : null })),
    ...model,
    ...scopeReceiptFields("library_lookup"),
  });
  return {
    ok: true,
    code: FG_OK,
    door: FRAGGATE_DOOR,
    name: "Aziel Digital Library",
    slug: "aziel-corpus",
    op,
    result: parsed,
    ledger_tip: tip,
    read_only: true,
    ...model,
  };
}

export function ledgerSnapshot() {
  return ledgerTipView(currentLedger());
}

export { defaultClaim as groundedClaim };
