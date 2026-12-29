/**
 * Hashed FragGate registry over the aziel-runtime catalog.
 * Live on the public mesh is every catalog Software product that makes
 * sense on a public agent door: advisory / score / classify / gate /
 * search / preview / render / verify / hash / receipt / game / overlay /
 * route / status. Device-local (VeilLock) stays local_only. Stub verbs
 * (scorch / wipe / send / vpn / mesh / inject / blend / exec) refuse
 * forever. Not the old 5-only cut, and not a dump of destructive fantasies.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 * SPDX-License-Identifier: Apache-2.0
 */

import { CATALOG_ALIASES } from "../catalog-meta.js";
import { crossMapFields } from "../cross-map.js";
import { domainFields } from "../domain-map.js";
import { embeddedDigest } from "../engines/digest.js";
import { MEMORY_CANONICAL_OPS, MEMORY_SLUG, MEMORY_STUB_OPS, memoryKernelEntry } from "../memory.js";
import { D2D_STUB_OPS } from "../d2d-carriers.js";
import { MESH_LIVE_OPS, MESH_OP_ALIASES, MESH_SLUG, MESH_STUB_OPS, meshKernelEntry } from "../mesh.js";
import { canonicalize, sha256Hex } from "../session-core.js";
import { CATALOG_SET_NOTE } from "../catalog-sets.js";
import { FRAGGATE_DOOR, FRAGGATE_KERNEL, FRAGGATE_KERNEL_VERSION } from "./codes.js";
import { resolveAzaiOp as resolveAzaiOpSync } from "../engines/azai/ops.js";

/**
 * Worker UI button names that agents copy into FragGate.
 * Values are catalog LIVE_OPS. FragGate forwards to the real engine method.
 * Do not invent unlock / completeness / fake 200s.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
export const OP_ALIASES = {
  azai: {
    learner_guide: "guide",
    ask: "guide",
  },
  azos: {
    session: "session_open",
    close: "session_close",
  },
  azhub: {
    list_modules: "region_list",
    place: "place_module",
  },
  azmail: {
    classify: "airlock_classify",
    mailbox: "mailbox_open",
    notice: "notice_post",
    inbox: "inbox_pull",
  },
  azbrowser: {
    airlock: "airlock_ingest",
    home: "health",
  },
  aznet: {
    doctor: "health",
    pair: "pair_status",
  },
  azinterface: {
    genesis_boot: "genesis_status",
    hold: "page_cycle_status",
  },
  "4dmap": {
    frame: "frame_status",
    axis: "axis_describe",
    trace: "walk_trace",
    export: "card_export",
    import: "card_import",
    neighbor: "neighbor_cite",
    ingest_pin: "library_pin",
    plot_pins: "plot",
    score_hooks: "possibility",
    possibility_cite: "possibility",
    lattice_tips: "lattice_tip",
  },
  chronolock: {
    advise: "advisory",
  },
  embryolock: {
    cite: "policy",
    limitations: "limitation",
    "verify-hash": "verify_hash",
  },
  spectrallock: {
    "restore-pigment": "pigment",
  },
  mesh: { ...MESH_OP_ALIASES },
};

function ownAliases(slug) {
  return typeof slug === "string" && Object.hasOwn(OP_ALIASES, slug) ? OP_ALIASES[slug] : null;
}

export function resolveOpAlias(slug, op) {
  const requested = String(op || "").trim();
  const table = ownAliases(slug);
  const mapped = table && Object.hasOwn(table, requested) ? table[requested] : null;
  if (typeof mapped === "string" && mapped) return { requested, op: mapped, aliased: true };
  return { requested, op: requested, aliased: false };
}

/**
 * Name-only stub products. Not catalog Software engines. Not hosted Workers.
 * Hubs link describe?slug=… instead of inventing a Worker. Separate software;
 * never a separate FragGate engine.
 */
export const NAMED_STUBS = [];

function namedStubEntry(spec) {
  const domain = domainFields(spec.slug);
  return {
    name: spec.name,
    slug: spec.slug,
    digest: spec.digest == null ? null : spec.digest,
    status: "stub",
    ops: [],
    catalog_ops: [],
    stub_ops: [],
    description: spec.description,
    note: spec.note,
    local_not_hosted: true,
    engine: false,
    true_engine_runtime: false,
    domain: domain.domain,
    domain_id: domain.domain_id,
    placement: domain.placement,
  };
}

/**
 * Ops callable via FragGate on the public runtime.
 * Catalog ops only (plus DecisionGATE evaluate, already hosted), plus
 * durable UI-name aliases that forward to those catalog ops. Always
 * include health+skill when the product is live. Do not invent ops.
 */
export const LIVE_OPS = {
  decisiongate: ["check", "evaluate", "gates", "verify", "doctor", "health", "skill"],
  godlock: ["score", "submit", "health", "skill", "doctor"],
  "aziel-corpus": [
    "search",
    "example",
    "skill",
    "health",
    "doctor",
    "review",
    "score",
    "verify-backfill",
    "verify-geo",
    "document-chain",
    "import_export",
    "jeeves",
    "media-run",
    "tip-pack",
  ],
  foldlock: ["fold-preview", "unfold-preview", "health", "skill", "doctor", "pack-verify"],
  azclce: ["score", "classify", "gate", "health", "skill", "doctor"],
  zsolver: ["patterns", "score", "session", "health", "skill", "doctor"],
  forgereceipts: ["receipt", "verify", "import_export", "doctor", "health", "skill"],
  codelock: ["render", "gate-status", "health", "skill", "doctor"],
  glossafilter: ["render", "peers", "health", "skill", "doctor"],
  staticclock: ["advise", "advisory", "anchors", "click", "verify", "timeslate", "import_export", "doctor", "health", "skill"],
  chronolock: ["advisory", "advise", "anchors", "window", "doctor", "health", "skill"],
  azos: [
    "status",
    "invite",
    "principles",
    "health",
    "skill",
    "doctor",
    "session_open",
    "session_status",
    "session_close",
    "session",
    "close",
    "mode_list",
    "boot_path",
    "internet_base",
    "guardian",
    "download_list",
    "download_check",
    "phone_path",
    "sim_lockout",
    "cellular",
    "ip_mask",
    "azcall",
    "veillock",
    "malware_sweep",
    "airgap",
    "human_check",
  ],
  azai: [
    "guide",
    "learner_guide",
    "ask",
    "lamb-check",
    "lamb_check",
    "models",
    "health",
    "skill",
    "doctor",
    "engine_status",
    "conversation",
    "agent",
    "azclicker",
    "attach",
    "crawl",
    "human_check",
    "cap7_lookup",
    "score_gate",
    "corpus_note",
    "receipt_learn",
    "receipt_status",
  ],
  postking: ["new", "move", "status", "health", "skill", "doctor"],
  shadowlock: ["observe", "hook", "health", "skill", "doctor"],
  temporallock: ["genesis", "append", "verify", "timeslate", "gate", "import_export", "doctor", "health", "skill"],
  employeelock: ["append-preview", "verify-canonical", "health", "skill", "doctor"],
  whistlelock: ["hash-preview", "canon-preview", "hash_put", "hash_get", "hash_stat", "health", "skill", "doctor"],
  trajectorylock: ["example", "analyze", "verify", "schema", "import_export", "hash_put", "hash_get", "hash_stat", "doctor", "health", "skill"],
  spectrallock: ["modes", "targets", "overlay", "pigment", "restore-pigment", "verify", "doctor", "health", "skill"],
  azbot: ["route", "example", "health", "skill", "doctor"],
  azieltether: ["verify", "tip", "dual-chain", "reconcile", "pulse", "peer-preview", "health", "skill", "doctor"],
  peacelock: ["open", "seal", "break", "show", "verify", "stamp", "upload_envelope", "health", "skill", "doctor"],
  azmail: [
    "airlock_classify",
    "scrub",
    "trust_score",
    "mesh_post",
    "mesh_poll",
    "mesh_listen",
    "mesh_enable",
    "mesh_disable",
    "keyword_alert_set",
    "keyword_alert_list",
    "keyword_alert_check",
    "mailbox_open",
    "notice_post",
    "mail_post",
    "mail_send_base",
    "inbox_pull",
    "ack",
    "verify_receipt",
    "import_export",
    "transport_status",
    "health",
    "skill",
    "doctor",
    "classify",
    "mailbox",
    "notice",
    "inbox",
    "malware_sweep",
    "airgap",
  ],
  azchat: [
    "health",
    "skill",
    "doctor",
    "handle_new",
    "handle_rotate",
    "room_open",
    "room_post",
    "room_pull",
    "bus_send",
    "bus_poll",
    "verify_receipt",
    "import_export",
    "channel_seal",
    "bridge_status",
    "malware_sweep",
    "airgap",
  ],
  azbrowser: [
    "ethical_search",
    "lamb_lens_search",
    "navigate",
    "airlock_ingest",
    "tab_open",
    "tab_list",
    "receipt_list",
    "verify",
    "receipt_verify",
    "sandbox_status",
    "sandbox_render",
    "health",
    "skill",
    "doctor",
    "airlock",
    "home",
    "vpn",
    "malware_sweep",
    "airgap",
    "jeeves_site",
    "human_check",
  ],
  aznet: [
    "health",
    "pair_status",
    "garden_list",
    "stamp",
    "verify_hash",
    "memorial_list",
    "memorial_append",
    "receipt_verify",
    "name_claim",
    "name_read",
    "name_resolve",
    "slot_read",
    "witness",
    "witness_read",
    "skill",
    "doctor",
    "pair",
  ],
  azhub: [
    "health",
    "skill",
    "region_list",
    "place_module",
    "remove_module",
    "tether_declare",
    "tether_cut",
    "tether_list",
    "blank_key_status",
    "list_modules",
    "place",
  ],
  azinterface: [
    "health",
    "skill",
    "genesis_status",
    "site_state_get",
    "site_state_set",
    "integrity_check",
    "witness_list",
    "page_cycle_status",
    "mesh_radios",
    "genesis_boot",
    "hold",
  ],
  mesh: MESH_LIVE_OPS.slice(),
  memory: MEMORY_CANONICAL_OPS.slice(),
  vibelock: ["analyze", "detect", "health", "skill", "doctor"],
  ark: ["sweep", "levels", "health", "skill", "doctor", "account_open", "account_append", "account_recall", "account_challenge", "account_session"],
  miragegrid: ["assign", "verify-receipt", "nodes", "bridge", "shuffle", "health", "skill", "doctor", "geo-target", "session-stick", "egress-rotate"],
  mialock: ["map", "search-options", "queries", "doe-match", "coverage", "example", "health", "skill", "doctor"],
  "4dmap": [
    "health",
    "skill",
    "pin",
    "span",
    "stack",
    "gap",
    "fork",
    "walk",
    "lens",
    "class",
    "cohort",
    "absence",
    "cap",
    "join",
    "list",
    "example",
    "card_new",
    "card_pin",
    "card_span",
    "card_join",
    "card_walk",
    "card_list",
    "verify_hash",
    "frame_status",
    "axis_describe",
    "walk_trace",
    "card_export",
    "card_import",
    "verify_chain",
    "neighbor_cite",
    "memory_cite",
    "memory_observe",
    "library_pin",
    "plot",
    "possibility",
    "pattern_recall",
    "lattice_tip",
    "poison_refuse",
    "news_status",
    "news_pin",
    "news_open",
    "news_ingest",
    "news_sources",
    "news_weather",
    "news_black_swan",
    "news_feed",
    "news_item",
    "news_sky",
    "news_pins",
    "news_pin_open",
    "news_receipts",
    "news_verify",
    "news_globe",
    "news_events_list",
    "news_backfill_status",
    "news_issues_list",
    "news_daily_run",
    "news_events_import",
    "layers_catalog",
    "layers_epoch",
    "layer_validate",
    "viewer_config",
    "receipt_v1_hash",
    "receipt_v1_verify",
    "cross_lattice_append",
    "cross_lattice_verify",
    "cross_lattice_export",
    "cross_lattice_import",
    "cross_lattice_tip",
    "history_source_stage",
    "history_admit",
    "history_refuse",
    "history_event_list",
    "history_retract",
    "history_correct",
    "mesh_layer_list",
    "mesh_layer_status",
    "mesh_pattern_register",
    "mesh_pattern_run",
    "mesh_job_status",
    "mesh_pattern_inspect",
    "mesh_checkpoint",
    "mesh_verify",
    "mesh_export",
    "mesh_import",
    "audit.chronology",
    "audit.lineage",
    "audit.consensus",
    "audit.witness",
    "audit.contradiction",
    "audit.coverage",
    "audit.causality",
    "audit.adversarial",
    "audit.earth.compare",
    "audit.model.run",
    "audit.receipt.verify",
    "atlas.catalog",
    "atlas.compare",
    "trace.case",
    "trace.run",
    "trace.replay",
    "trace.diff",
    "trace.receipt",
    "trace.depth",
    "audit_engine",
    "frame",
    "axis",
    "trace",
    "export",
    "import",
    "neighbor",
    "ingest_pin",
    "plot_pins",
    "score_hooks",
    "possibility_cite",
    "lattice_tips",
  ],
  azcoherence: [
    "health",
    "skill",
    "doctor",
    "verify",
    "review_triad",
    "alternate_score",
    "coherence_check",
    "neutralize_hallucination",
  ],
  zkattest: ["health", "skill", "doctor", "commit", "attest", "open", "verify", "limitation"],
  mmconsensus: ["health", "skill", "doctor", "tally", "agree", "limitation"],
  toolbench: ["health", "skill", "doctor", "suite", "run_case", "limitation"],
  azvpn: [
    "health",
    "skill",
    "doctor",
    "limitation",
    "describe",
    "open",
    "status",
    "list",
    "close",
    "send",
    "recv",
    "pull",
    "peers",
    "attach",
  ],
  embryolock: [
    "health",
    "skill",
    "doctor",
    "verify_hash",
    "verify-hash",
    "policy",
    "limitation",
    "cite",
    "limitations",
  ],
  azconsequence: [
    "health",
    "skill",
    "describe_domain",
    "validate_case",
    "score_scenarios",
    "trace_gaps",
    "compare_models",
    "report_preview",
    "verify_export",
  ],
  azcontinuum: [
    "health",
    "skill",
    "verify_event",
    "verify_refusal",
    "verify_golden",
    "verify_native",
    "wrap_native",
    "scope_check",
    "preview_release",
    "project_4dmap",
    "verify_snapshot",
    "verify_checkpoint",
  ],
};

/**
 * Named but never hosted. Asking these is a stub refuse, not exec.
 * Destructive / send / mesh-hop / device-inject / blend fantasies —
 * even if the engine has no such op.
 */
export const STUB_OPS = {
  foldlock: ["zip", "hosted_store"],
  embryolock: [
    "wipe",
    "scorch",
    "unlock",
    "unlock_after_fail",
    "unlock-after-fail",
    "encrypt",
    "decrypt",
    "initialize",
    "login",
    "arm",
    "add_files",
    "open_file",
    "export",
    "purge",
    "purge_temp",
    "hard_wipe",
    "destroy",
    "recover",
    "reset",
    "backup",
  ],
  ark: ["scorch", "wipe", "unlock", "encrypt"],
  whistlelock: ["send", "mail", "release"],
  miragegrid: ["vpn-hop", "hop", "tunnel", "mesh"],
  azieltether: ["mesh-join", "vpn", "arm"],
  azmail: [
    "smtp",
    "smtp_send",
    "send",
    "mail",
    "deliver",
    "imap",
    "pop3",
    "mx",
    "identify",
    "deanonymize",
    "unmask",
    "whois",
    "harvest",
    "credential_capture",
    "login",
  ],
  veillock: ["inject", "intercept", "facetime"],
  azos: ["exec", "shell", "lattice", "place_call", "call", "sim_wipe", "esim_wipe", "wipe_sim"],
  azai: ["blend", "complete", "chat", "captcha", "captcha_solve", "solve_captcha"],
  azchat: [
    "smtp",
    "smtp_send",
    "send",
    "mail",
    "deliver",
    "deanonymize",
    "harvest",
    "mesh_join",
    "mesh_enable",
    "vpn",
    "bridge_azmail",
    "bridge",
    "chromium",
    "bridge_whatsapp",
    "bridge_facebook",
    "bridge_gmail",
    "bridge_outlook",
    "bridge_yahoo",
  ],
  employeelock: ["court", "judge"],
  peacelock: ["transcript", "transcribe", "motive", "counterfactual", "invent", "waive-duty", "bypass-duty"],
  azbrowser: [
    "tor_exit",
    "tor",
    "onion",
    "phoenix_wipe",
    "wipe",
    "scorch",
    "chromium",
    "chromium_exec",
    "chrome",
    "exec",
    "playwright",
    "puppeteer",
    "proxy",
    "unrestricted_proxy",
    "socks",
    "keylog",
    "keylogger",
    "clipboard",
    "harvest",
    "spy",
    "surveillance",
    "wiretap",
    "intercept",
    "inject",
    "track",
    "captcha",
    "captcha_solve",
    "solve_captcha",
  ],
  aznet: [
    "payload_host",
    "serve_content_for_peer",
    "analytics",
    "ranking",
    "repair_integrity_bypass",
    "interface",
    "lumen",
    "hub",
    "interface_hook",
    "lumen_hook",
    "hub_hook",
    ...D2D_STUB_OPS,
  ],
  azhub: [
    "scorch_remote",
    "auto_unlock",
    "ranking",
    "completeness_detect",
    "unlock",
    "complete",
    "completeness",
    "rank",
    "scorch",
  ],
  azinterface: [
    "scorch_remote",
    "auto_unlock",
    "ranking",
    "completeness_detect",
    "unlock",
    "complete",
    "completeness",
    "rank",
    "scorch",
    "skip_cycle",
    "invent_cycle",
  ],
  mesh: MESH_STUB_OPS.slice(),
  memory: MEMORY_STUB_OPS.slice(),
  "4dmap": ["truth_score", "lumen_panel", "invent_mark", "backdate_class"],
  azcoherence: [
    "invent_evidence",
    "invent",
    "fabricate",
    "truth_score",
    "truth_claim",
    "akm_calibrate",
    "memory_observe",
    "posterior_as_truth",
    "auto_pass",
    "blend_scores",
  ],
  zkattest: [
    "groth16",
    "snark",
    "stark",
    "plonk",
    "bulletproofs",
    "pairing",
    "trusted_setup",
    "prove",
    "full_zk",
    "zk_snark",
    "reveal_witness",
  ],
  mmconsensus: [
    "live_model_call",
    "openai",
    "anthropic",
    "grok",
    "blend_models",
    "remote_infer",
    "truth_score",
    "court",
  ],
  toolbench: ["invent_completeness", "live_remote_harness", "invent_pass", "third_party_lab"],
  azvpn: [
    "wireguard",
    "wg",
    "openvpn",
    "ovpn",
    "l3_exit",
    "exit_pool",
    "udp_listen",
    "kernel_vpn",
    "tun",
    "tap",
    "socks",
    "tor",
    "origin_hiding",
  ],
  decisiongate: ["wrap", "execute", "remote", "truth_score", "court"],
  forgereceipts: ["court", "legal_advice", "odyssey", "file_store"],
  temporallock: ["truth_claim", "scheduler", "store_chain", "rollback"],
  staticclock: ["rollback", "remote_shell", "scheduler"],
  chronolock: ["scheduler", "targeting", "virality", "cron"],
  trajectorylock: ["certified", "shooter", "intent", "guilt", "store_media", "face"],
  spectrallock: ["spectrometer", "forensic", "invent_mark"],
  azconsequence: [
    "causal_verdict",
    "truth_score",
    "blame",
    "guilt",
    "intent_finding",
    "personal_tracking",
    "baseline_promotion",
    "llm_call",
    "fetch_source",
  ],
  azcontinuum: [
    "federation",
    "sync_exchange",
    "shared_export",
    "shared_append",
    "telemetry",
    "collect_user_data",
    "background_telemetry",
    "history_lock",
    "merkle_proof",
    "aggregation",
    "geospec",
    "pattern_recalculate",
  ],
};

const LIVE_SLUGS = new Set(Object.keys(LIVE_OPS));

export function liveOpList() {
  const out = [];
  for (const [slug, ops] of Object.entries(LIVE_OPS)) {
    for (const op of ops) out.push(`${slug}/${op}`);
  }
  return out;
}

function catalogOps(product) {
  return (product.ops || []).map((o) => o.op);
}

function statusFor(slug) {
  if (LIVE_SLUGS.has(slug)) return "live";
  return "local_only";
}

function publicOps(slug, productOps) {
  if (!LIVE_SLUGS.has(slug)) return [];
  const allow = new Set(Object.hasOwn(LIVE_OPS, slug) ? LIVE_OPS[slug] : []);
  const out = productOps.filter((op) => allow.has(op));
  const seen = new Set(out);
  for (const alias of Object.keys(ownAliases(slug) || {})) {
    if (allow.has(alias) && !seen.has(alias)) {
      out.push(alias);
      seen.add(alias);
    }
  }
  for (const op of Object.hasOwn(LIVE_OPS, slug) ? LIVE_OPS[slug] : []) {
    if (!seen.has(op)) {
      out.push(op);
      seen.add(op);
    }
  }
  return out;
}

export function registryEntry(product) {
  const slug = product.slug;
  const ops = catalogOps(product);
  const status = statusFor(slug);
  const public_ops = publicOps(slug, ops);
  const domain = domainFields(slug);
  return {
    name: product.name,
    slug,
    digest: embeddedDigest(slug),
    status,
    ops: public_ops,
    catalog_ops: ops,
    stub_ops: (Object.hasOwn(STUB_OPS, slug) ? STUB_OPS[slug] : []).slice(),
    op_aliases: { ...(ownAliases(slug) || {}) },
    description:
      slug === "forgereceipts"
        ? product.description || product.oneLine || product.name
        : product.oneLine || product.name,
    domain: domain.domain,
    domain_id: domain.domain_id,
    placement: domain.placement,
    ...crossMapFields(slug),
    note:
      slug === "embryolock"
        ? "Live-with-local-destructive-boundary. Health/skill/doctor/verify-hash/policy cite on the public FragGate door. Wipe/scorch/unlock-after-fail stay local-only — Never execute on the public mesh. Vault/Custody isolation label (with ARK). Author: Aziel Eliab only."
        : slug === "spectrallock"
          ? "Live on the public FragGate door. SpectralLock 0.3.1. Wheel paint (Spectral Harmonic Wheel) is a membership-tint plane separate from the spectral triad used for densitometry (Tazel #1EC9A5, Vyrn #C00066, Zero #6F6485). Overlay inject true|false: ON paints wheel membership, not recovered pigment; OFF is gray of the same gate; zero ignores the switch. Reports tazel_inband_pct and vyrn_inband_pct. Restore lost pigment is LIVE on ops pigment and restore-pigment (listPigment / pigmentFromB64). That path estimates faded signal still in the pixels and refuses SL-PIGMENT-GONE when the evidence is gone. pigment_recovery is true only on that path. AMOE stays on the suite project map and is not a live product. Vendored overlay still carries leftover-bytes unredact, revision_graph, universal recover (7z/HEIC/HEIF SLOT), and handwriting — those stay off the FragGate door (product Worker /v1/unredact, /v1/recover, /v1/handwriting). Opaque replace with no leftover bytes refuses SL-UNREDACT-OPAQUE. Never OCR-from-black-box. UV is not a lamp. Balance/lemon/indent never invent marks. 256px preview. Author: Aziel Eliab only."
        : status === "live"
          ? "Live on the public FragGate door."
          : "Named in the registry. Local / in-process engine exists; not live on the public mesh.",
    local_destructive_boundary: slug === "embryolock",
    public_mesh_destructive: slug === "embryolock" ? false : undefined,
  };
}

export function buildRegistry(products) {
  const entries = (products || [])
    .map((p) => registryEntry(p))
    .concat(NAMED_STUBS.map(namedStubEntry))
    .concat([meshKernelEntry(), memoryKernelEntry()]);
  const bySlug = Object.create(null);
  for (const e of entries) bySlug[e.slug] = e;
  const byName = Object.create(null);
  for (const e of entries) byName[String(e.name).toLowerCase()] = e;
  const live = entries.filter((e) => e.status === "live");
  const local_only = entries.filter((e) => e.status === "local_only");
  const stub = entries.filter((e) => e.status === "stub");
  // stub_ops are named refuse verbs (may sit on live or local_only products).
  // stub_count is products whose status is "stub" — not the op-list length.
  const stub_ops = Object.entries(STUB_OPS).flatMap(([slug, ops]) => ops.map((op) => ({ slug, op, status: "stub" })));
  // Frozen (deep): nothing may mutate the registry after build, so its digest can be cached by identity.
  return deepFreeze({
    door: FRAGGATE_DOOR,
    kernel: false,
    kernel_repo_url: FRAGGATE_KERNEL,
    kernel_version: FRAGGATE_KERNEL_VERSION,
    entries,
    bySlug,
    byName,
    live_count: live.length,
    stub_count: stub.length,
    stub_op_count: stub_ops.length,
    local_only_count: local_only.length,
    stub_ops,
  });
}

function deepFreeze(o, seen = new WeakSet()) {
  if (!o || typeof o !== "object" || seen.has(o)) return o;
  seen.add(o);
  for (const v of Object.values(o)) deepFreeze(v, seen);
  return Object.freeze(o);
}

export async function registryDigest(registry) {
  const spec = (registry.entries || []).map((e) => ({
    name: e.name,
    slug: e.slug,
    digest: e.digest,
    status: e.status,
    ops: e.ops,
    stub_ops: e.stub_ops,
  }));
  return sha256Hex(canonicalize(spec));
}

export function compactEntries(registry) {
  return (registry.entries || []).map((e) => ({
    name: e.name,
    slug: e.slug,
    digest: e.digest,
    status: e.status,
    ops: e.ops,
    description: e.description,
    domain: e.domain || null,
    domain_id: e.domain_id || null,
    placement: e.placement || null,
    peers: e.peers || undefined,
    cross_map: e.cross_map || undefined,
    local_not_hosted: e.local_not_hosted || false,
  }));
}

export function resolveRegistryName(raw, registry, bySlug) {
  const key = String(raw || "")
    .trim()
    .toLowerCase();
  if (!key) return null;
  if (registry.bySlug && Object.hasOwn(registry.bySlug, key)) return registry.bySlug[key];
  if (registry.byName && Object.hasOwn(registry.byName, key)) return registry.byName[key];
  const aliased = Object.hasOwn(CATALOG_ALIASES, key) ? CATALOG_ALIASES[key] : null;
  if (aliased && registry.bySlug && Object.hasOwn(registry.bySlug, aliased)) return registry.bySlug[aliased];
  const stubAliased = NAMED_STUBS.find((s) => s.slug === key || String(s.name).toLowerCase() === key);
  if (stubAliased && registry.bySlug && Object.hasOwn(registry.bySlug, stubAliased.slug)) return registry.bySlug[stubAliased.slug];
  if (bySlug && Object.hasOwn(bySlug, key) && registry.bySlug && Object.hasOwn(registry.bySlug, key)) return registry.bySlug[key];
  if (
    key === MESH_SLUG ||
    key === "node-mesh" ||
    key === "nodemesh" ||
    key === "node mesh" ||
    key === "qnm" ||
    key === "qnm-build" ||
    key === "quantum-node-mesh" ||
    key === "quantum node mesh"
  ) {
    return registry.bySlug[MESH_SLUG] || null;
  }
  if (key === MEMORY_SLUG || key === "akm" || key === "akm-triad" || key === "adaptive-memory") {
    return registry.bySlug[MEMORY_SLUG] || null;
  }
  return null;
}

/**
 * Parse a CallEnvelope / describe target.
 * Accepts { name, slug, op } or a leftover {slug}_{op} string.
 * Known slugs win as prefixes so azbrowser_ethical_search maps
 * to slug=azbrowser op=ethical_search (not last-underscore split).
 */
export function parseTarget(args, registry, bySlug) {
  const src = args && typeof args === "object" ? args : {};
  let rawName = src.name || src.slug || src.product || src.tool || "";
  let op = src.op || src.verb || "";
  rawName = String(rawName || "").trim();
  op = String(op || "").trim();

  if (!op && rawName.includes("/")) {
    const [a, b] = rawName.split("/");
    rawName = a;
    op = b || "";
  }

  if (!op && rawName.includes("_") && registry && registry.bySlug) {
    const slugs = Object.keys(registry.bySlug).sort((a, b) => b.length - a.length);
    let prefixed = false;
    for (const slug of slugs) {
      const prefix = `${slug}_`;
      if (rawName === slug) continue;
      if (rawName.startsWith(prefix)) {
        op = rawName.slice(prefix.length);
        rawName = slug;
        prefixed = true;
        break;
      }
    }
    if (!prefixed) {
      const idx = rawName.lastIndexOf("_");
      const maybeSlug = rawName.slice(0, idx);
      const maybeOp = rawName.slice(idx + 1).replace(/_/g, "-");
      const entry = resolveRegistryName(maybeSlug, registry, bySlug);
      if (entry) {
        rawName = entry.slug;
        op = maybeOp;
      }
    }
  } else if (!op && rawName.includes("_")) {
    const idx = rawName.lastIndexOf("_");
    const maybeSlug = rawName.slice(0, idx);
    const maybeOp = rawName.slice(idx + 1).replace(/_/g, "-");
    const entry = resolveRegistryName(maybeSlug, registry, bySlug);
    if (entry) {
      rawName = entry.slug;
      op = maybeOp;
    }
  }

  const entry = resolveRegistryName(rawName, registry, bySlug);
  // AZAI MCP/LLM callers often omit op. Prefer guide (question) or lamb-check
  // over skill/doctor info dumps. Explicit skill/chat stay as classified.
  if (entry && entry.slug === "azai") {
    op = resolveAzaiOpSync(op, src);
  }
  return {
    raw: rawName,
    op,
    entry,
    slug: entry ? entry.slug : rawName ? String(rawName).toLowerCase() : "",
  };
}

export function classifyCall(entry, op) {
  const action = String(op || "").trim();
  if (!entry) {
    return { kind: "halluc", status: null };
  }
  // Registry status wins over a named stub verb. VeilLock inject stays a
  // refuse, and the code is FG-LOCAL-ONLY. Live products (EmbryoLock wipe)
  // are not local_only, so they still hit STUB_OPS below.
  if (entry.status === "local_only") {
    if (!action) return { kind: "unknown_op", status: entry.status };
    return { kind: "local_only", status: "local_only" };
  }
  if (entry.status === "stub") {
    return { kind: "stub", status: "stub" };
  }
  const stubs = Object.hasOwn(STUB_OPS, entry.slug) ? STUB_OPS[entry.slug] : [];
  if (action && stubs.includes(action)) {
    return { kind: "stub", status: "stub" };
  }
  const resolved = resolveOpAlias(entry.slug, action);
  const live = LIVE_OPS[entry.slug] || [];
  if (entry.status === "live" && action && (live.includes(action) || live.includes(resolved.op))) {
    return { kind: "live", status: "live", op: resolved.op, requested: resolved.requested, aliased: resolved.aliased };
  }
  if (entry.status === "live" && action) {
    return { kind: "unknown_op", status: "live" };
  }
  if (!action) {
    return { kind: "unknown_op", status: entry.status };
  }
  return { kind: "local_only", status: "local_only" };
}

export function registrySummary(registry, digest) {
  return {
    door: FRAGGATE_DOOR,
    kernel: false,
    kernel_repo_url: FRAGGATE_KERNEL,
    kernel_version: FRAGGATE_KERNEL_VERSION,
    registry_digest: digest,
    live_count: registry.live_count,
    stub_count: registry.stub_count,
    stub_op_count: registry.stub_op_count,
    local_only_count: registry.local_only_count,
    product_count: (registry.entries || []).length,
    product_count_is_softwares_count: false,
    allowlist_is_softwares_slugs: false,
    sets_equate: false,
    set_note: CATALOG_SET_NOTE,
    allowlist: LIVE_OPS,
    live_ops: liveOpList(),
    op_aliases: OP_ALIASES,
    stub_ops: registry.stub_ops || [],
  };
}
