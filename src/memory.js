/**
 * AKM-TRIAD-1.0 public surface — adaptive knowledge memory.
 *
 * Fabric module. Not a Softwares-tab product. FragGate is THE single door.
 * ChainLock remains the hash-linked, append-only recollection ledger.
 * Author: Aziel Eliab only.
 */

import { genesis as temporalGenesis } from "./engines/temporallock/engine.js";
import {
  MEMORY_CONTEXT_CAP,
  clip01,
  emptyPrior,
  evidenceWeight,
  hashMemoryDelta,
  lexicalRelevance,
  recencyScore,
  rebuildPosterior,
  retrievalScore,
} from "./chainlock/adaptive.js";
import { append as chainAppend, loadChain, recall as chainRecall, verify as chainVerify } from "./chainlock/ops.js";
import { storeFor } from "./chainlock/store.js";
import { wrapToolOutput } from "./display.js";
import { CONFIRM_CONSENT_NOTE, confirmConsentHonesty } from "./mcp-safeguard.js";
import {
  CONFIRM_PARAM_NOTE,
  FRAGGATE_OUTPUT_SCHEMA,
  HINT_ADDITIVE,
  HINT_READ,
  mcpAnnotations,
  tdqsDescription,
  toolEnvelopeOutputSchema,
  withConfirmProperties,
} from "./mcp-schema.js";
import { domainFields } from "./domain-map.js";
import { boundMemoryMeta, MEMORY_META_CAP, SECRET_KEYS } from "./memory/meta.js";
import { isTruthyFlag } from "./mcp-safeguard.js";
import { isOperator } from "./packed-catalog.js";
import { advance as roseAdvance, ensureTip, tipOf } from "./roseclock/engine.js";
import { canonicalize, sha256Hex } from "./session-core.js";
import { routePath } from "./route-path.js";
import {
  CALIBRATION_MANIFEST_VERSION,
  classifyUseCase,
  manifestView,
  RETRIEVAL_WEIGHTS,
} from "./memory/calibration-manifest.js";
import {
  LEARN_KINDS,
  allNodes,
  byChainHash,
  bySubject,
  findOrCreateId,
  getNode,
  newMemoryId,
  rebuildFromLearn,
  resetMemoryIndexForTests,
  upsertNode,
} from "./memory/index.js";
import { assembleTriadDecision, inspectAvailability, selectThreeOfFour } from "./memory/triad.js";
import * as bayesProvider from "./memory/providers/bayes.js";
import * as clceProvider from "./memory/providers/clce.js";
import * as evidenceProvider from "./memory/providers/generic-evidence.js";
import * as spreProvider from "./memory/providers/spre.js";
import * as zionProvider from "./memory/providers/zionpattern.js";

export const AKM_SPEC = "AKM-TRIAD-1.0";
export const AKM_AUTHOR = "Aziel Eliab";
export const MEMORY_SLUG = "memory";
export const MEMORY_NAME = "Adaptive Knowledge Memory";
export { boundMemoryMeta, MEMORY_META_CAP, SECRET_KEYS };

export const MEMORY_CANONICAL_OPS = Object.freeze([
  "observe",
  "resolve",
  "calibrate",
  "recall",
  "get",
  "history",
  "calibration",
  "support",
  "contradict",
  "supersede",
  "revoke",
  "feedback",
  "rebuild-index",
  "health",
  "skill",
  "lattice-learn",
  "consolidate",
]);

export const MEMORY_STUB_OPS = Object.freeze([
  "model_update",
  "rollback",
  "rewrite",
  "delete_history",
  "auto_update",
]);

export const MEMORY_MCP_TOOLS = Object.freeze([
  "memory_observe",
  "memory_resolve",
  "memory_calibrate",
  "memory_recall",
  "memory_get",
]);

/** tools/call aliases. Not added to tools/list (freeze stays 37). */
export const MEMORY_MCP_ALIASES = Object.freeze([
  "memory_supersede",
  "supersede_memory",
  "memory_consolidate",
  "consolidate_memory",
]);

/** Write ops that must not persist when dry_run is set (HTTP or payload). */
export const MEMORY_WRITE_OPS = Object.freeze([
  "observe",
  "resolve",
  "calibrate",
  "support",
  "contradict",
  "supersede",
  "revoke",
  "feedback",
  "rebuild-index",
  "rebuild_index",
]);

export const AKM_DRY_RUN = "AKM-DRY-RUN";

const PROVIDERS = {
  "generic-evidence": evidenceProvider,
  clce: clceProvider,
  spre: spreProvider,
  zionpattern: zionProvider,
  bayes: bayesProvider,
};

export {
  LEARN_KINDS,
  rebuildFromLearn,
  resetMemoryIndexForTests,
  getNode,
  allNodes,
  byChainHash,
  bySubject,
};

function clip(text, cap) {
  const s = text == null ? "" : String(text);
  if (s.length <= cap) return s;
  return s.slice(0, cap);
}

export function refuse(code, message, extra = {}) {
  return {
    ok: false,
    code,
    spec: AKM_SPEC,
    author: AKM_AUTHOR,
    software_tab: false,
    message,
    belief_is_not_truth: true,
    authorizes_action: false,
    ...extra,
  };
}

export function memoryLedgerHonesty(extra = {}) {
  return {
    index: "derived-isolate",
    authority: "chainlock-learn",
    belief_list_durable: "chainlock-learn",
    belief_is_not_truth: true,
    memory_delete: false,
    memory_update_overwrite: false,
    ...extra,
  };
}

/**
 * Rebuild the isolate Belief List from the append-only ChainLock learn chain.
 * Isolate MemoryStore is never the durable source. Posterior ≠ truth.
 */
export async function hydrateBeliefList(storeOrEnv) {
  const rebuilt = await rebuildFromLearn(storeOrEnv);
  return {
    ...rebuilt,
    ...memoryLedgerHonesty({ rebuilt: true }),
  };
}

export function memoryDryRunPreview(op, src = {}) {
  const packet = src && typeof src === "object" ? src : {};
  return {
    ok: true,
    dry_run: true,
    mutated: false,
    code: AKM_DRY_RUN,
    spec: AKM_SPEC,
    author: AKM_AUTHOR,
    software_tab: false,
    op: String(op || ""),
    would: {
      op: String(op || ""),
      subject: packet.subject || packet.s || null,
      fact: packet.fact || packet.f || packet.claim || null,
      memory_id: packet.memory_id || packet.id || null,
    },
    ...memoryLedgerHonesty(),
    ...confirmConsentHonesty(),
    authorizes_action: false,
    note:
      "Preview only. HTTP dry_run does not write ChainLock learn or the Belief List. Silent write after dry_run:true is refused. MCP dry_run returns MCP-DRY-RUN only when the call would have been allowed; FragGate refuse codes still surface. " +
      CONFIRM_CONSENT_NOTE,
  };
}

export function memoryKernelEntry() {
  const domain = domainFields(MEMORY_SLUG);
  return {
    name: MEMORY_NAME,
    slug: MEMORY_SLUG,
    digest: null,
    status: "live",
    ops: MEMORY_CANONICAL_OPS.slice(),
    catalog_ops: MEMORY_CANONICAL_OPS.slice(),
    stub_ops: MEMORY_STUB_OPS.slice(),
    description:
      "AKM-TRIAD-1.0 adaptive knowledge recollection. Bayesian calibration and 3-of-4 triad. Derived index over ChainLock learn. Not a Softwares-tab product.",
    note: "LIVE fabric. ChainLock remains the hash-linked, append-only ledger. Posterior ≠ truth. FragGate is THE single door. Author: Aziel Eliab only.",
    kind: "kernel",
    engine: false,
    true_engine_runtime: false,
    local_not_hosted: false,
    spec: AKM_SPEC,
    software_tab: false,
    domain: domain.domain,
    domain_id: domain.domain_id,
    placement: domain.placement || "fabric-memory",
  };
}

function capabilitiesOf(src) {
  if (Array.isArray(src.capabilities)) return src.capabilities.map((c) => String(c).toUpperCase());
  if (Array.isArray(src.authority)) return src.authority.map((c) => String(c).toUpperCase());
  return [];
}

function hasCap(caps, name) {
  return caps.includes(String(name).toUpperCase());
}

async function stampLearn(env, input) {
  const memory = boundMemoryMeta(input.memory);
  // RIB-053: only the prevented-edge kind gets the reserved writer option (forwardLearn is internal-only).
  const opts = input.k === "memory_prevented" ? { preventedWriter: true } : {};
  return chainAppend(env, {
    c: "learn",
    k: input.k,
    subject: clip(input.subject, 80),
    fact: clip(input.fact, 160),
    memory,
    rose_transition_hash: input.rose_transition_hash,
    temporal_hash: input.temporal_hash,
    provenance_hash: input.provenance_hash,
  }, opts);
}

async function forwardLearn(env, input) {
  const caps = capabilitiesOf(input);
  if (hasCap(caps, "MODEL_UPDATE") && input.k !== "calibration_update") {
    return refuse("AKM-CAPABILITY", "MODEL_UPDATE is not granted by recall or observe. No automatic model update.", {
      required: "CALIBRATE",
    });
  }
  const tip = await ensureTip({ rose_id: "aziel-runtime", branch_id: "akm" });
  if (input.expected_rose_tip && input.expected_rose_tip !== tip.state_hash) {
    return refuse("AKM-CONFLICT", "Two calibration writes against the same RoseClock tip cannot both silently commit. Re-read and construct a new forward transition.", {
      expected: input.expected_rose_tip,
      tip: tip.state_hash,
    });
  }
  const delta = {
    k: input.k,
    memory_id: input.memory && input.memory.memory_id,
    prior: input.prior_hash || null,
    posterior: input.posterior_hash || null,
  };
  const deltaHash = await hashMemoryDelta(delta);
  const rose = await roseAdvance({
    rose_id: "aziel-runtime",
    branch_id: "akm",
    action: input.k,
    action_class: "LEARN",
    from_sequence: input.from_sequence,
    expected_parent: input.expected_rose_tip,
    result_hash: deltaHash,
    authority: caps.length ? caps : ["CALIBRATE"],
  });
  if (!rose.ok) {
    return refuse(rose.refuse === "conflict" ? "AKM-CONFLICT" : "AKM-ROSE", rose.message || "RoseClock refused.", {
      rose,
    });
  }
  let temporal;
  try {
    temporal = await temporalGenesis({
      summary: clip(`AKM ${input.k} ${input.memory && input.memory.memory_id ? input.memory.memory_id : ""}`.trim(), 160),
      evidence: clip(input.fact || input.k, 240),
      confidence: 1,
    });
  } catch {
    temporal = { receipt: { hash: null } };
  }
  const stamp = await stampLearn(env, {
    k: input.k,
    subject: input.subject,
    fact: input.fact,
    memory: input.memory,
    rose_transition_hash: rose.transition.transition_hash,
    temporal_hash: temporal.receipt && temporal.receipt.hash,
    provenance_hash: input.provenance_hash,
  });
  if (!stamp.ok) return refuse("AKM-STAMP", stamp.message || stamp.refuse || "ChainLock append failed.", { stamp });
  await hydrateBeliefList(env);
  return {
    ok: true,
    spec: AKM_SPEC,
    author: AKM_AUTHOR,
    software_tab: false,
    ...memoryLedgerHonesty(),
    authorizes_action: false,
    stamp: stamp.card,
    chainlock: { id: stamp.stamp.id, h: stamp.stamp.stamp_sha256, seq: stamp.seq },
    roseclock: { hash: rose.transition.transition_hash, sequence: rose.after.sequence, rollback: false },
    temporal: { hash: temporal.receipt && temporal.receipt.hash },
    memory_id: input.memory && input.memory.memory_id,
    node: getNode(input.memory && input.memory.memory_id),
  };
}

export async function providersFor(useCase, packet) {
  const invoked = [];
  const scores = {};
  const refs = [];
  const needed = new Set(useCase.default_triad || []);
  for (const [id, provider] of Object.entries(PROVIDERS)) {
    if (useCase.providers && !useCase.providers.includes(id) && id !== "generic-evidence" && id !== "bayes") {
      continue;
    }
    const suitability = provider.canScore(packet, useCase);
    const supportsNeeded = (provider.CHANNELS_SUPPORTED || []).some((ch) => needed.has(ch) || ch === "E");
    if (suitability <= 0 || !supportsNeeded) continue;
    if (id === "spre" && !useCase.providers.includes("spre")) continue;
    if (id === "clce" && !useCase.providers.includes("clce")) continue;
    if (id === "zionpattern" && !useCase.providers.includes("zionpattern")) continue;
    invoked.push(id);
    const out = await provider.score(packet);
    if (out && out.score != null) {
      if (out.scores) {
        for (const [ch, v] of Object.entries(out.scores)) scores[ch] = v;
      } else {
        scores[out.channel] = out.score;
      }
      if (out.evidence_refs) refs.push(...out.evidence_refs);
    }
  }
  return { invoked, scores, refs };
}

/** RIB-053: observe a sealed refusal receipt as a kind=prevented edge (no caller text is stamped). */
async function observePrevented(env, packet) {
  const { preventedEdgeFrom, preventedEdges, PREVENTED_KIND, PREVENTED_SPEC } = await import("./memory/prevented.js");
  const store = storeFor(env);
  const built = await preventedEdgeFrom(await loadChain(store, "refusals", ""), packet);
  if (!built.ok) return refuse(built.code, built.message, { spec_edge: PREVENTED_SPEC, written: false });
  const edge = built.edge;
  // Only an exact verified edge (same receipt hash, goal_hash and code, id bound to all three) counts.
  const existing = (await preventedEdges(await loadChain(store, "learn", ""))).find((e) => e.memory_id === edge.memory_id && e.refusal_receipt_hash === edge.refusal_receipt_hash && e.goal_hash === edge.goal_hash && e.refusal_code === edge.refusal_code);
  if (existing && existing.active) return refuse("AKM-PREVENTED-DUPLICATE", "An active prevented edge already cites this refusal receipt.", { edge: existing, written: false });
  if (existing) return refuse("AKM-PREVENTED-RETIRED", "This refusal's edge was retired (valid_to set); retired edges are not re-opened.", { edge: existing, written: false });
  const out = await forwardLearn(env, {
    k: PREVENTED_KIND,
    subject: "prevented:" + edge.goal_hash.slice(0, 16),
    fact: `prevented ${edge.refusal_code}`,
    provenance_hash: edge.refusal_receipt_hash,
    capabilities: packet.capabilities,
    expected_rose_tip: packet.expected_rose_tip,
    memory: edge,
  });
  return out.ok ? { ...out, prevented: true, edge: { ...edge, valid_to: null, active: true } } : out;
}

async function artifactRefsField(packet) {
  const { normalizeArtifactRefs } = await import("./memory-stale.js");
  const refs = normalizeArtifactRefs(packet && packet.artifact_refs);
  return refs.length ? { artifact_refs: refs } : {};
}

export async function observe(env, src = {}) {
  const packet = src && typeof src === "object" ? src : {};
  if (packet.kind === "prevented") return observePrevented(env, packet);
  const subject = clip(packet.subject || packet.s || "observation", 80);
  const fact = clip(packet.fact || packet.f || packet.claim || subject, 160);
  if (!fact) return refuse("AKM-NO-FACT", "Observation requires a fact. Hash-only cards are non-compliant.");
  const memory_id = packet.memory_id || bySubject(subject)?.memory_id || findOrCreateId(subject);
  const provenance_hash = packet.provenance_hash || (await sha256Hex(canonicalize({ subject, fact })));
  return forwardLearn(env, {
    k: "memory_observation",
    subject,
    fact,
    provenance_hash,
    capabilities: packet.capabilities,
    expected_rose_tip: packet.expected_rose_tip,
    memory: {
      memory_id,
      kind: "memory_observation",
      subject_key: subject,
      relation_key: packet.relation_key || null,
      object_key: packet.object_key || null,
      use_case: classifyUseCase(packet, "observe").id,
      ...(await artifactRefsField(packet)),
    },
  });
}

export async function resolve(env, src = {}) {
  const packet = src && typeof src === "object" ? src : {};
  const subject = clip(packet.subject || packet.s || "resolution", 80);
  let memory_id = packet.memory_id || bySubject(subject)?.memory_id;
  if (!memory_id || (packet.memory_id && !getNode(packet.memory_id))) {
    await hydrateBeliefList(env);
    memory_id = packet.memory_id || bySubject(subject)?.memory_id;
  }
  if (!memory_id) return refuse("AKM-NO-MEMORY", "Resolution requires memory_id or an observed subject.", memoryLedgerHonesty());
  const label = String(packet.outcome_label || "").toUpperCase();
  const unknown = label === "UNKNOWN" || packet.outcome === "UNKNOWN" || packet.outcome == null;
  if (!unknown && packet.outcome == null) {
    return refuse("AKM-NO-OUTCOME", "Outcome labels require evidence provenance. UNKNOWN is distinct from MISS.");
  }
  if (unknown && packet.treat_unknown_as_miss === true) {
    return refuse("AKM-UNKNOWN", "UNKNOWN does not count as failure or success.");
  }
  const fact = clip(packet.fact || `resolution ${unknown ? "UNKNOWN" : packet.outcome}`, 160);
  const quality = [
    packet.completeness,
    packet.provenance,
    packet.source_quality,
    packet.chain_integrity,
  ].filter((v) => v != null);
  const weight = packet.weight != null ? packet.weight : evidenceWeight(quality);
  return forwardLearn(env, {
    k: "memory_resolution",
    subject,
    fact,
    provenance_hash: packet.provenance_hash || packet.evidence_hash,
    capabilities: packet.capabilities,
    expected_rose_tip: packet.expected_rose_tip,
    memory: {
      memory_id,
      kind: "memory_resolution",
      outcome: unknown ? "UNKNOWN" : clip01(packet.outcome),
      outcome_label: unknown ? "UNKNOWN" : label || "GRADED",
      weight,
      evidence_hash: packet.evidence_hash || packet.provenance_hash,
      ai_generated: Boolean(packet.ai_generated),
      self_corroboration: Boolean(packet.self_corroboration),
    },
  });
}

async function kindEvent(env, src, kind, factDefault) {
  const packet = src && typeof src === "object" ? src : {};
  const subject = clip(packet.subject || packet.s || kind, 80);
  let memory_id = packet.memory_id || bySubject(subject)?.memory_id;
  if (!memory_id || (packet.memory_id && !getNode(packet.memory_id))) {
    await hydrateBeliefList(env);
    memory_id = packet.memory_id || bySubject(subject)?.memory_id;
  }
  if (!memory_id) return refuse("AKM-NO-MEMORY", `${kind} requires memory_id or an observed subject.`, memoryLedgerHonesty());
  return forwardLearn(env, {
    k: kind,
    subject,
    fact: clip(packet.fact || factDefault, 160),
    provenance_hash: packet.provenance_hash || packet.evidence_hash,
    capabilities: packet.capabilities,
    expected_rose_tip: packet.expected_rose_tip,
    memory: {
      memory_id,
      kind,
      supersedes: packet.supersedes || (kind === "memory_supersede" ? memory_id : null),
      replacement_memory_id: packet.replacement_memory_id || packet.successor_memory_id || null,
      tombstone_reason: packet.tombstone_reason || packet.reason || null,
      useful: packet.useful,
      relevant: packet.relevant,
    },
  });
}

export async function support(env, src = {}) {
  return kindEvent(env, src, "memory_support", "support");
}

export async function contradict(env, src = {}) {
  return kindEvent(env, src, "memory_contradiction", "contradiction");
}

export async function supersede(env, src = {}) {
  const packet = src && typeof src === "object" ? src : {};
  const marked = await kindEvent(env, packet, "memory_supersede", packet.tombstone_reason || packet.reason || "supersede");
  if (!marked.ok) return marked;
  if (packet.successor_fact || packet.successor_subject) {
    const successor = await observe(env, {
      subject: packet.successor_subject || `${packet.subject || "memory"}-successor`,
      fact: packet.successor_fact || packet.fact,
      use_case: packet.use_case,
      capabilities: packet.capabilities,
      artifact_refs: packet.artifact_refs,
    });
    return {
      ...marked,
      successor: successor.ok ? successor : null,
      successor_error: successor.ok ? undefined : successor,
      superseded: true,
      original_kept: true,
    };
  }
  return { ...marked, superseded: true, original_kept: true };
}

export async function consolidateMemory(env, src = {}) {
  const packet = src && typeof src === "object" ? src : {};
  const verified = await chainVerify(env, { c: "learn" });
  if (!verified.ok) return refuse("CHAIN_VERIFY_FAIL", "ChainLock verify failed. Consolidation is closed.", { verify: verified });
  await hydrateBeliefList(env);
  const { currentHashMap, staleWarningFor } = await import("./memory-stale.js");
  const current = currentHashMap(packet.current_artifact_hashes);
  const stale = [];
  const contradicted = [];
  const superseded = [];
  for (const node of allNodes()) {
    const warning = staleWarningFor(node.artifact_refs, current);
    if (warning) stale.push({ memory_id: node.memory_id, status: node.status, stale_warning: warning });
    if (node.status === "CONTESTED" || (node.contradicted_by && node.contradicted_by.length)) {
      contradicted.push({ memory_id: node.memory_id, status: node.status, contradicted_by: node.contradicted_by });
    }
    if (node.status === "SUPERSEDED" || node.superseded === true) {
      superseded.push({ memory_id: node.memory_id, status: node.status, superseded: true, superseded_by: node.superseded_by, tombstone_reason: node.tombstone_reason });
    }
  }
  return {
    ok: true,
    spec: "AZRT-MEMORY-STALE-1.0",
    live: false,
    mutated: false,
    deleted: false,
    stale,
    contradicted,
    superseded,
    review: [...stale, ...contradicted, ...superseded],
    note: "Read-only consolidation report. History is not mutated or deleted.",
    ...memoryLedgerHonesty({ rebuilt: true }),
  };
}

export async function revoke(env, src = {}) {
  return kindEvent(env, src, "memory_revoke", "revoke");
}

export async function feedback(env, src = {}) {
  return kindEvent(env, src, "retrieval_feedback", "retrieval feedback");
}

export async function calibrate(env, src = {}) {
  const packet = src && typeof src === "object" ? src : {};
  const caps = capabilitiesOf(packet);
  if (hasCap(caps, "MODEL_UPDATE")) {
    return refuse("AKM-NO-AUTO-MODEL", "No automatic model update without tests. Calibrators cannot self-grant MODEL_UPDATE.", {
      required: "CALIBRATE",
    });
  }
  const verified = await chainVerify(env, { c: "learn" });
  if (!verified.ok) return refuse("CHAIN_VERIFY_FAIL", "ChainLock verify failed. Adaptive path is closed.", { verify: verified });
  const subject = clip(packet.subject || packet.s || "calibration", 80);
  await hydrateBeliefList(env);
  const memory_id = packet.memory_id || bySubject(subject)?.memory_id || findOrCreateId(subject);
  const node = getNode(memory_id);
  const useCase = classifyUseCase(packet, packet.operation || "calibrate");
  const posterior = rebuildPosterior(node ? node.resolutions : [], emptyPrior());
  const packetForProviders = {
    ...packet,
    alpha: posterior.alpha,
    beta: posterior.beta,
    posterior_probability: posterior.probability,
    effective_observations: posterior.effective_observations,
    effective_n: posterior.effective_observations,
  };
  const features = await providersFor(useCase, packetForProviders);
  const availability = inspectAvailability(packetForProviders, useCase, features.invoked);
  const selection = selectThreeOfFour(useCase, availability, posterior.effective_observations);
  const channel_scores = { ...features.scores, B: posterior.reliability };
  const triad = assembleTriadDecision({
    use_case: useCase,
    packet: packetForProviders,
    availability,
    effective_observations: posterior.effective_observations,
    channel_scores,
    providers_invoked: features.invoked,
    evidence_refs: features.refs,
    chain_refs: node ? node.source_chain_hashes.slice(-4) : [],
  });
  const prior_hash = node ? node.index_hash : null;
  const posterior_hash = await hashMemoryDelta({
    alpha: posterior.alpha,
    beta: posterior.beta,
    probability: posterior.probability,
    triad: triad.triad_score,
  });
  const fact = clip(
    triad.ok
      ? `calibrate ${memory_id} triad=${triad.triad_score} B=${posterior.probability.toFixed(3)}`
      : `calibrate ${memory_id} TRIAD_INCOMPLETE`,
    160,
  );
  const out = await forwardLearn(env, {
    k: "calibration_update",
    subject,
    fact,
    provenance_hash: packet.provenance_hash,
    capabilities: packet.capabilities || ["CALIBRATE"],
    expected_rose_tip: packet.expected_rose_tip,
    prior_hash,
    posterior_hash,
    memory: {
      memory_id,
      kind: "calibration_update",
      prior_hash,
      posterior_hash,
      channel_scores,
      latest_triad: triad,
      retrieval_weight: posterior.reliability,
      calibration_version: CALIBRATION_MANIFEST_VERSION,
      providers_invoked: features.invoked,
    },
  });
  if (!out.ok) return out;
  return {
    ...out,
    posterior,
    triad,
    providers_invoked: features.invoked,
    selection,
  };
}

export async function adaptiveRecall(storeOrEnv, input = {}) {
  const src = input && typeof input === "object" ? input : {};
  const verified = await chainVerify(storeOrEnv, {});
  if (!verified.ok) {
    return refuse("CHAIN_VERIFY_FAIL", "ChainLock verify failed. Adaptive cards are not fed to AZAI/AZBot.", {
      verify: verified,
    });
  }
  await hydrateBeliefList(storeOrEnv);
  const raw = await chainRecall(storeOrEnv, {
    q: src.q || src.query,
    depth: src.depth != null ? src.depth : 5,
    c: src.c || src.chain,
  });
  // RIB-053: prevented edges for a goal (active only; history:true includes retired rows with valid_to).
  let prevented = null;
  if (src.goal_hash != null || src.goal_id != null) {
    const pv = await import("./memory/prevented.js");
    const gh = await pv.recallGoalHash(src);
    if (!gh) return refuse("AKM-PREVENTED-INVALID", "goal_hash must be 64 hex (or goal_id 1-80 chars of [A-Za-z0-9._:-]).");
    const edges = await pv.preventedFor(await loadChain(storeFor(storeOrEnv), "learn", ""), gh, { history: Boolean(src.history) });
    prevented = { spec: pv.PREVENTED_SPEC, goal_hash: gh, count: edges.length, edges, authorizes_action: false, note: "A prevented edge informs recall; it does not grant or block anything. DecisionGATE / FragGate still decide." };
  }
  if (!raw.ok) return prevented ? { ...raw, prevented } : raw;
  const useCase = classifyUseCase(src, src.operation || "recall");
  const history = Boolean(src.history);
  const { currentHashMap, staleWarningFor } = await import("./memory-stale.js");
  const currentHashes = currentHashMap(src.current_artifact_hashes);
  const ranked = [];
  for (const card of raw.facts) {
    const node = byChainHash(card.h) || bySubject(card.s);
    const scored = retrievalScore({
      relevance: lexicalRelevance(src.q || src.query, card.s, card.f),
      posterior: node ? node.channel_scores.B ?? node.posterior_probability : 0.5,
      evidence: node && node.channel_scores.E != null ? node.channel_scores.E : 0.5,
      recency: recencyScore(card.t),
      triad_fit: node && node.latest_triad ? (node.latest_triad.use_case === useCase.id ? 1 : 0.5) : 0.5,
      status: node ? node.status : "ACTIVE",
      history,
      weights: RETRIEVAL_WEIGHTS,
    });
    ranked.push({
      card,
      node: node
        ? {
            memory_id: node.memory_id,
            status: node.status,
            posterior_probability: node.posterior_probability,
            effective_observations: node.effective_observations,
            brier_score: node.brier_score,
            latest_triad: node.latest_triad,
            channel_scores: node.channel_scores,
            index_hash: node.index_hash,
          }
        : null,
      score: scored.score,
      retrieval: scored,
      belief_is_not_truth: true,
      superseded: Boolean(node && (node.superseded === true || node.status === "SUPERSEDED")),
      artifact_refs: node && Array.isArray(node.artifact_refs) ? node.artifact_refs : [],
    });
    const warning = node ? staleWarningFor(node.artifact_refs, currentHashes) : null;
    if (warning) ranked[ranked.length - 1].stale_warning = warning;
  }
  ranked.sort((a, b) => b.score - a.score);
  const cap = Math.min(MEMORY_CONTEXT_CAP, Number(src.limit) || MEMORY_CONTEXT_CAP);
  return {
    ok: true,
    spec: AKM_SPEC,
    adaptive: true,
    software_tab: false,
    author: AKM_AUTHOR,
    belief_is_not_truth: true,
    authorizes_action: false,
    verified: true,
    use_case: useCase.id,
    count: Math.min(ranked.length, cap),
    facts: ranked.slice(0, cap),
    ...(prevented ? { prevented } : {}),
    ...memoryLedgerHonesty({ rebuilt: true }),
  };
}

export async function explain(memoryId, view = "get", env = null) {
  let node = getNode(memoryId);
  let rebuilt = false;
  if (!node && env != null) {
    await hydrateBeliefList(env);
    node = getNode(memoryId);
    rebuilt = true;
  }
  if (!node) {
    return refuse("AKM-NOT-FOUND", "Unknown memory id.", {
      memory_id: memoryId,
      ...memoryLedgerHonesty({ rebuilt, rebuild: env == null ? "pass-env-to-rebuild" : "miss-after-rebuild" }),
    });
  }
  const base = {
    ok: true,
    spec: AKM_SPEC,
    author: AKM_AUTHOR,
    software_tab: false,
    ...memoryLedgerHonesty({ rebuilt }),
    authorizes_action: false,
    memory_id: node.memory_id,
    status: node.status,
    superseded: node.superseded === true || node.status === "SUPERSEDED",
    superseded_by: node.superseded_by || null,
    tombstone_reason: node.tombstone_reason || null,
    artifact_refs: Array.isArray(node.artifact_refs) ? node.artifact_refs : [],
  };
  if (view === "history") {
    return { ...base, events: node.events, source_chain_hashes: node.source_chain_hashes, resolutions: node.resolutions };
  }
  if (view === "calibration") {
    return {
      ...base,
      alpha: node.alpha,
      beta: node.beta,
      posterior_probability: node.posterior_probability,
      posterior_variance: node.posterior_variance,
      effective_observations: node.effective_observations,
      brier_score: node.brier_score,
      channel_scores: node.channel_scores,
      latest_triad: node.latest_triad,
      index_hash: node.index_hash,
      retrieval_weight: node.retrieval_weight,
      calibration_version: node.retrieval_version,
    };
  }
  return { ...base, node };
}

export async function rebuildIndex(env, src = {}, request = null) {
  const local = src.local === true && !request;
  const operator = request ? isOperator(request, env) : false;
  if (!local && !operator) {
    return refuse("AKM-OPERATOR", "rebuild-index is OPERATOR / local only.", { operator: false });
  }
  const rebuilt = await hydrateBeliefList(env);
  return {
    ok: true,
    spec: AKM_SPEC,
    author: AKM_AUTHOR,
    software_tab: false,
    operator: Boolean(operator || local),
    ...rebuilt,
  };
}

export async function memoryHealth() {
  return {
    ok: true,
    spec: AKM_SPEC,
    author: AKM_AUTHOR,
    software_tab: false,
    nodes: allNodes().length,
    manifest: manifestView(),
    learn_kinds: LEARN_KINDS.slice(),
    ...memoryLedgerHonesty(),
  };
}

export function memorySkill() {
  return {
    markdown: `# Adaptive Knowledge Memory (AKM-TRIAD-1.0)

Fabric recollection over ChainLock learn. Bayesian posterior is **calibrated belief**, not truth. History never changes. The Belief List is derived from the append-only learn chain — isolate MemoryStore is a cache, not the durable source. HTTP dry_run previews without write.

FragGate is THE single door. Not a Softwares-tab product.

Author: **Aziel Eliab** only.
`,
    spec: AKM_SPEC,
    software_tab: false,
  };
}

export async function runMemoryOp(op, payload, env, request = null) {
  const src = payload && typeof payload === "object" ? payload : {};
  const action = String(op || "").trim();
  if (MEMORY_STUB_OPS.includes(action)) {
    return refuse("AKM-STUB", `${action} is refused. No rollback, no history rewrite, no automatic model update.`);
  }
  if (MEMORY_WRITE_OPS.includes(action) && isTruthyFlag(src.dry_run)) {
    return memoryDryRunPreview(action, src);
  }
  if (action === "health") return memoryHealth();
  if (action === "skill") return memorySkill();
  if (action === "observe") return observe(env, src);
  if (action === "lattice-learn" || action === "lattice_learn") {
    const { latticeLearn } = await import("./lattice-learn.js");
    return latticeLearn(env, src, { observe });
  }
  if (action === "resolve") return resolve(env, src);
  if (action === "calibrate") return calibrate(env, src);
  if (action === "recall") return adaptiveRecall(env, src);
  if (action === "support") return support(env, src);
  if (action === "contradict") return contradict(env, src);
  if (action === "supersede" || action === "supersede-memory") return supersede(env, src);
  if (action === "consolidate" || action === "consolidate-memory") return consolidateMemory(env, src);
  if (action === "revoke") return revoke(env, src);
  if (action === "feedback") return feedback(env, src);
  if (action === "get") return explain(src.memory_id || src.id, src.view || "get", env);
  if (action === "history") return explain(src.memory_id || src.id, "history", env);
  if (action === "calibration") return explain(src.memory_id || src.id, "calibration", env);
  if (action === "rebuild-index" || action === "rebuild_index") return rebuildIndex(env, src, request);
  return refuse("AKM-UNKNOWN-OP", `Unknown memory op ${JSON.stringify(op || "")}.`, { ops: MEMORY_CANONICAL_OPS.slice() });
}

export function isMemoryMcpTool(name) {
  const n = String(name || "").trim();
  return MEMORY_MCP_TOOLS.includes(n) || MEMORY_MCP_ALIASES.includes(n);
}

export function parseMemoryOp(name, args) {
  const n = String(name || "");
  if (n === "supersede_memory" || n === "memory_supersede") return "supersede";
  if (n === "consolidate_memory" || n === "memory_consolidate") return "consolidate";
  if (n.startsWith("memory_")) return n.slice("memory_".length).replace(/_/g, "-");
  return String((args && (args.op || args.verb)) || "health");
}

export async function runMemoryMcp(name, args, env) {
  const op = parseMemoryOp(name, args);
  const src = args && typeof args === "object" ? args : {};
  if (op === "supersede" && !isTruthyFlag(src.dry_run) && src.confirm !== true) {
    return refuse("MCP-CONFIRM-REQUIRED", "supersede_memory writes an append-only tombstone. Pass confirm=true or dry_run=true.", {
      executed: false,
      written: false,
    });
  }
  return runMemoryOp(op, args, env, null);
}

export function memoryMcpTools() {
  const baseProps = {
    subject: {
      type: "string",
      description: "Optional subject key clipped to 80 characters. Used to find or create memory_id.",
      maxLength: 80,
    },
    fact: {
      type: "string",
      description: "Fact text clipped to 160 characters. Required on observe. Hash-only cards refuse AKM-NO-FACT.",
      maxLength: 160,
    },
    memory_id: {
      type: "string",
      description: "Optional existing memory id. Alternative to subject for resolve/calibrate/get.",
    },
    use_case: {
      type: "string",
      description: "Optional use-case label for calibration / adaptive recall ranking. Not a truth claim.",
    },
  };
  const base = {
    additionalProperties: true,
    type: "object",
    properties: baseProps,
  };
  return [
    {
      name: "memory_observe",
      title: "Observe a memory",
      description: tdqsDescription({
        action:
          "Append the first memory_observation to the ChainLock learn chain (AKM-TRIAD-1.0). New fact in — not an outcome resolve and not a grounded ChainLock append. Posterior ≠ truth",
        when: "you have a new fact to observe before resolve/calibrate",
        notFor: "grounded ChainLock append without AKM, resolving an outcome, or ranked recall",
        instead: "chainlock_append, memory_resolve, or memory_recall",
        effects:
          "Write: additive learn-chain stamp. authorizes_action stays false. Hash-only cards refuse AKM-NO-FACT. Append-only; there is no memory_delete",
        params: "fact is required (≤160). subject/memory_id/use_case optional. " + CONFIRM_PARAM_NOTE,
        returns: "memory_id, observation stamp, and display envelope (belief is not truth)",
      }),
      annotations: mcpAnnotations("Observe a memory", HINT_ADDITIVE),
      inputSchema: withConfirmProperties({
        ...base,
        description: "fact is required. subject/memory_id/use_case optional. Mutation requires confirm=true or dry_run=true.",
        required: ["fact"],
      }),
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "memory_resolve",
      title: "Resolve a memory outcome",
      description: tdqsDescription({
        action: "Append a memory_resolution outcome on an already-observed memory (AKM-TRIAD-1.0). UNKNOWN is distinct from MISS. Does not rewrite history",
        when: "an observed memory_id or subject now has an outcome",
        notFor: "first observation, calibration, or reading history",
        instead: "memory_observe, memory_calibrate, or memory_get",
        effects:
          "Write: additive resolution stamp. Missing memory_id/subject refuses AKM-NO-MEMORY. Does not rewrite prior observations. No memory_update — this is the forward outcome path",
        params: "Requires memory_id or a previously observed subject. outcome is optional [0,1]; omit for UNKNOWN. " + CONFIRM_PARAM_NOTE,
        returns: "resolution stamp with outcome or UNKNOWN",
      }),
      annotations: mcpAnnotations("Resolve a memory outcome", HINT_ADDITIVE),
      inputSchema: withConfirmProperties({
        ...base,
        description:
          "Requires memory_id or a previously observed subject. outcome may be omitted for UNKNOWN. Extra keys are accepted. Mutation requires confirm=true or dry_run=true.",
        properties: {
          ...baseProps,
          outcome: {
            type: "number",
            minimum: 0,
            maximum: 1,
            description:
              "Optional graded outcome in [0, 1]. Omit (or pass UNKNOWN) for an UNKNOWN resolution — distinct from MISS.",
          },
          outcome_label: {
            type: "string",
            description:
              "Optional label (for example HIT, MISS, GRADED, UNKNOWN). UNKNOWN is a first-class state, not a miss.",
          },
        },
      }),
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "memory_calibrate",
      title: "Calibrate a memory",
      description: tdqsDescription({
        action:
          "Calibrate one memory with the deterministic 3-of-4 triad plus Bayesian posterior (AKM-TRIAD-1.0). Writes a LEARN stamp — not a ranked search and not an explain view",
        when: "an observed memory should receive a posterior after evidence, not a ranked search",
        notFor: "observing a new fact, resolving an outcome, or explaining a stored node",
        instead: "memory_observe, memory_resolve, or memory_get",
        effects:
          "Write: forward-only RoseClock LEARN stamp. Posterior ≠ truth. authorizes_action=false. No automatic MODEL_UPDATE",
        params: "subject or memory_id recommended. use_case labels calibration; it is not a permission. " + CONFIRM_PARAM_NOTE,
        returns: "triad_score, omitted leg, posterior, effective N, and Brier notes",
      }),
      annotations: mcpAnnotations("Calibrate a memory", HINT_ADDITIVE),
      inputSchema: withConfirmProperties({
        ...base,
        description: "subject or memory_id recommended. Extra keys are accepted. Mutation requires confirm=true or dry_run=true.",
      }),
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "memory_recall",
      title: "Adaptive recall",
      description: tdqsDescription({
        action:
          "Ranked adaptive recall after ChainLock verify (AKM-TRIAD-1.0). Belief list — not raw grounded stamps, not a public corpus cite, not one-id explain",
        when: "you want a ranked belief list after verify, not raw grounded stamps",
        notFor: "grounded ChainLock recall, library search, or explaining one memory_id",
        instead: "chainlock_recall, library_lookup, or memory_get",
        effects:
          "Does not authorize action (authorizes_action=false). Do not treat posterior rank as fact (belief_is_not_truth). Failed ChainLock verify refuses CHAIN_VERIFY_FAIL and does not invent cards. Empty grounded recall bubbles refuse=no-stamp. Ranking is capped at 16 cards",
        params:
          "Omit depth to rank at 5 (full budget), unlike chainlock_recall which defaults to 1. q/query is lexical rank text, not a SQL filter. Empty q still verify-then-ranks stored cards. use_case weights triad_fit; it is not a permission. Optional limit clips the already-capped list",
        returns: "ranked cards after verify (count, facts, belief_is_not_truth, authorizes_action=false)",
      }),
      annotations: mcpAnnotations("Adaptive recall", HINT_READ),
      inputSchema: {
        type: "object",
        additionalProperties: true,
        description:
          "All fields optional. Default depth is 5. Empty q still runs verify-then-rank and does not invent facts.",
        properties: {
          q: {
            type: "string",
            description:
              "Optional lexical rank query (subject/fact). Alias: query. Empty still runs verify-then-rank; it does not invent facts.",
          },
          use_case: {
            type: "string",
            description:
              "Optional use-case label that weights triad_fit in ranking. Not a permission and not a truth claim.",
          },
          depth: {
            type: "number",
            minimum: 0,
            maximum: 5,
            description:
              "Optional ChainLock recall depth after verify. Omit for 5 (full budget). 0 is tip-only ranking.",
          },
          limit: {
            type: "number",
            minimum: 1,
            maximum: 16,
            description: "Optional result cap. Hard ceiling is 16 (MEMORY_CONTEXT_CAP) even if a larger number is sent.",
          },
        },
      },
      outputSchema: toolEnvelopeOutputSchema(
        "Adaptive recall body: ok, adaptive=true, verified, count, facts (ranked cards with score/retrieval), belief_is_not_truth, authorizes_action=false. Refuses CHAIN_VERIFY_FAIL or no-stamp.",
      ),
    },
    {
      name: "memory_get",
      title: "Explain a memory",
      description: tdqsDescription({
        action:
          "Read one memory's stored explanation (node, history, or calibration: posterior, triad legs, effective N, Brier) — not a ranked list",
        when: "you have a memory_id (or id) and need the stored explanation",
        notFor: "ranked adaptive recall or appending an observation",
        instead: "memory_recall or memory_observe",
        effects:
          "Missing both memory_id and id, or an unknown id, refuses AKM-NOT-FOUND — do not invent a node. authorizes_action stays false. There is no memory_delete; this is the read of the append-only node",
        params:
          "Pass memory_id or id — one is enough; they are aliases, not two different records. Omit view for the default node slice. history returns events/resolutions; calibration returns posterior/triad/Brier. subject is not a lookup key here",
        returns: "node, history, or calibration view (belief_is_not_truth)",
      }),
      annotations: mcpAnnotations("Explain a memory", HINT_READ),
      inputSchema: {
        type: "object",
        additionalProperties: false,
        description:
          "Pass memory_id or id (aliases). Omit view for the node slice. Extra properties are rejected.",
        properties: {
          memory_id: {
            type: "string",
            description: "Memory id to explain. Alternative to id. Missing both refuses AKM-NOT-FOUND.",
          },
          id: {
            type: "string",
            description: "Alias of memory_id. Do not send two different values.",
          },
          view: {
            type: "string",
            enum: ["get", "history", "calibration"],
            description:
              "Optional slice. Omit or get = stored node; history = events/resolutions; calibration = posterior, triad legs, effective N, Brier.",
          },
        },
      },
      outputSchema: toolEnvelopeOutputSchema(
        "Explain body: ok, memory_id, status, plus node or events or calibration fields. belief_is_not_truth. Refuses AKM-NOT-FOUND when the id is missing or unknown.",
      ),
    },
  ];
}

export function wrapMemoryDisplay(name, body) {
  const status = body && body.ok === false ? 400 : 200;
  const envelope = wrapToolOutput({
    name,
    text: JSON.stringify(body),
    status,
    product: { name: MEMORY_NAME, slug: MEMORY_SLUG },
    op: name,
    extra: {},
  });
  envelope.display = envelope.display || {};
  envelope.display.title = envelope.display.title || MEMORY_NAME;
  envelope.display.summary =
    body && body.ok === false
      ? body.message || body.code
      : body.triad
        ? `Triad ${body.triad.triad_score} omitted ${body.triad.omitted}. Posterior is not truth.`
        : body.adaptive
          ? `Adaptive recall ${body.count} cards after ChainLock verify.`
          : "Adaptive knowledge memory.";
  return { status, text: JSON.stringify(envelope, null, 2), envelope, product: { name: MEMORY_NAME, slug: MEMORY_SLUG }, op: name };
}

export async function feedCalibratedCards(env, query, useCase) {
  const recalled = await adaptiveRecall(env, { q: query, use_case: useCase, depth: 5 });
  if (!recalled.ok) return recalled;
  return {
    ok: true,
    verified: true,
    cards: recalled.facts,
    belief_is_not_truth: true,
    authorizes_action: false,
  };
}

export async function dispatchMemoryHttp(method, pathname, payload, env, request) {
  const m = String(method || "GET").toUpperCase();
  const path = routePath(pathname);
  const postOps = {
    "/v1/memory/observe": "observe",
    "/v1/memory/resolve": "resolve",
    "/v1/memory/calibrate": "calibrate",
    "/v1/memory/recall": "recall",
    "/v1/memory/supersede": "supersede",
    "/v1/memory/consolidate": "consolidate",
    "/v1/memory/rebuild-index": "rebuild-index",
    "/v1/memory/delete": "delete_history",
    "/v1/memory/update": "rewrite",
    "/v1/memory/rewrite": "rewrite",
    "/v1/memory/rollback": "rollback",
    "/v1/memory/model_update": "model_update",
  };
  if (postOps[path]) {
    if (m !== "POST") {
      return { status: 405, body: refuse("AKM-METHOD", `POST ${path}.`) };
    }
    const body = await runMemoryOp(postOps[path], payload, env, request);
    return { status: body.ok === false ? 400 : 200, body };
  }
  const getMatch = path.match(/^\/v1\/memory\/([^/]+)(?:\/(history|calibration))?$/);
  if (getMatch && (m === "GET" || m === "HEAD")) {
    const view = getMatch[2] || "get";
    const body = await explain(decodeURIComponent(getMatch[1]), view, env);
    return { status: body.ok === false ? 404 : 200, body };
  }
  if (path === "/v1/memory" && (m === "GET" || m === "HEAD")) {
    return { status: 200, body: await memoryHealth() };
  }
  return {
    status: 404,
    body: refuse("AKM-NOT-FOUND", "Unknown memory path.", {
      hint: "POST /v1/memory/observe|resolve|calibrate|recall  GET /v1/memory/{id}[/history|/calibration]  POST /v1/memory/rebuild-index  POST /v1/memory/delete|update|rewrite refuse AKM-STUB",
    }),
  };
}

export { tipOf };
