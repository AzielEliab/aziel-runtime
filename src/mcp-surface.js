/**
 * Agent-default MCP surface — FragGate door over the catalog.
 *
 * tools/list is a thin front door (discover, route, refuse). The flat
 * {slug}_{op} pile is gone. runtime_run is advanced/internal.
 * HTTP /p/{slug}/{op} stays a proxy and is not exec.
 *
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ADVANCED_PREFIX,
  isAdvancedToolName,
  markAdvanced,
  mcpContentText,
  wrapToolOutput,
} from "./display.js";
import { resolveSlug, RUNTIME_VERSION } from "./runtime-api.js";
import { callSessionTool } from "./session-http.js";
import { existMcpHint, FG_HALLUC_TOOL, FRAGGATE_KERNEL, PUBLIC_MCP_TOOL_MAX } from "./fraggate/codes.js";
import { confirmConsentHonesty, dryRunAllowedEnvelope, isMutatingMcpTool } from "./mcp-safeguard.js";
import { declareToolScope } from "./tool-scope.js";
import {
  emptyArgsSchema,
  FRAGGATE_CATALOG_ALLOWLIST,
  fraggateCatalogAllowlistText,
  FRAGGATE_OUTPUT_SCHEMA,
  HINT_ADDITIVE,
  HINT_DESTRUCTIVE_IDEMPOTENT,
  HINT_EXEC,
  HINT_READ,
  MCP_OUTPUT_SCHEMA,
  CONFIRM_PARAM_NOTE,
  mcpAnnotations,
  nameOrSlugProps,
  tdqsDescription,
  toolEnvelopeOutputSchema,
  withConfirmProperties,
} from "./mcp-schema.js";
import {
  admitCall,
  describeRegistry,
  fraggateCall,
  libraryLookup,
  listRegistry,
  namedDecisiongateCheck,
  previewCatalogAdmission,
  verifyRegistry,
} from "./fraggate/door.js";
import { buildRegistry, LIVE_OPS } from "./fraggate/registry.js";

const FRAGGATE_CATALOG_DOOR_HINT = fraggateCatalogAllowlistText(LIVE_OPS) || FRAGGATE_CATALOG_ALLOWLIST;
import { chainlockMcpTools, isChainlockTool, runChainlockOp } from "./chainlock.js";
import { isMemoryMcpTool, memoryMcpTools, runMemoryMcp, wrapMemoryDisplay } from "./memory.js";
import { isMeshMcpTool, runMeshOp } from "./mesh.js";
import { resolveCallingName } from "./calling-name.js";
import { START_HERE_MCP } from "./start-here.js";

export { ADVANCED_PREFIX, isAdvancedToolName, PUBLIC_MCP_TOOL_MAX };

const registryCache = new WeakMap();

export function registryFor(products) {
  const list = products || [];
  const hit = registryCache.get(list);
  if (hit) return hit;
  const registry = buildRegistry(list);
  registryCache.set(list, registry);
  return registry;
}

export function mcpInitializeInstructions(env = {}) {
  const calling = resolveCallingName(env);
  const lead = calling.rotated
    ? `Live calling name: ${calling.calling_name}. ${calling.alert}. Identity Aziel Eliab only. FragGate stays THE door. `
    : "";
  return (
    lead +
    START_HERE_MCP +
    `Current MCP serverInfo.version: ${RUNTIME_VERSION} (same as package.json). 1.6.2 is superseded heritage, not the current server. Author identity is aziel eliab only. ` +
    "This runtime is a node-meshed orchestration suite of MCP-connected software designed to coordinate specialized tools through a shared, security-gated runtime while preserving provenance, chain-of-custody, temporal integrity, and auditable execution. " +
    "Use the author's software in the current chat. One door — discover, route, refuse. " +
    "tools/list name Softwares is the catalog. runtime_software remains a tools/call alias and is not a second listed name. Callers do not start with a door tool, chainlock_append, temporallock, or forgereceipts. " +
    "fraggate_call is THE single door. Every other tool enters that door first, then runs. " +
    "Diagnostics stay available: fraggate_list, fraggate_describe, fraggate_verify, fraggate_call. " +
    "Prefer the tool that does the work, GET /v1/software, and POST /mcp. Hubs refresh Software tabs from /v1/software. " +
    "Mutating tools require confirm=true or dry_run=true. " +
    "A call still walks CallEnvelope → the door → Lamb Lens → SweepGate → Sentinel → Provenance → ChainLock-IN → DecisionGATE → AZPIPE → Internal Domain Layer → RoseClock → TemporalLock → ChainLock-OUT → ForgeReceipts → Return. " +
    "Fabric MCP names mesh_* chainlock_* memory_* decisiongate_check library_lookup are kernel-direct wrappers after the door (same kernels the door mesh/memory/chainlock use). Not MASTER-33. Not a second Softwares door. " +
    "Neighbor map (do not confuse siblings): runtime_skill = how-to markdown; runtime_manifest = machine JSON (advanced/internal); Softwares = hub Software-tab cards (runtime_software is a tools/call alias, not a second tools/list name); runtime_bundle = skill-URL bootstrap; runtime_pull = one product card; fraggate_list = hashed live/stub/digest roster; fraggate_describe = one registry card; fraggate_verify = digest proof; fraggate_call = default exec; fraggate_preview = dry_run only (readOnlyHint true; confirm, background, and job_id ignored; fraggate_call unchanged). " +
    "decisiongate_check gates a proposal without exec. library_lookup is the library paper and cite (public corpus; not memory, not ChainLock). " +
    "ChainLock is append-only (no chainlock_delete). A ledger-bearing tool stamps chainlock on its own. chainlock_append, chainlock_tip, chainlock_recall, chainlock_verify, and chainlock_seal stay for diagnostics. chainlock_seal writes a local LOCKSET; runtime_session_close seals a raw session — they are not the same. " +
    "Auto-wire: every tool enters the door. Ledger ops stamp chainlock, temporallock, and forgereceipts: decisiongate_check, library_lookup, memory_observe, memory_resolve, memory_calibrate, mesh_join, mesh_enable, mesh_heartbeat, mesh_leave, mesh_broadcast, runtime_run, runtime_session_exec. fraggate_call stamps chainlock, temporallock, and forgereceipts inside the pipe when a real hash exists. Lamb Lens, SweepGate, Sentinel, and RoseClock run inside that pipe. Reads do not stamp chainlock, temporallock, or forgereceipts. " +
    "Memory lifecycle is append-only belief (≠ truth): observe → resolve → calibrate → recall or get (no memory_delete). " +
    "QNM mesh lifecycle: mesh_status (counts), mesh_nodes (roster), mesh_enable (optional extra bearer), mesh_disable (refused — public disable of suite-presence), mesh_join/heartbeat/leave (one node), mesh_broadcast (hash receipt, never publish). mesh_join requires product; optional node_id is 8–80 [a-z0-9._-]; presence is live|locked|isolated; non-worker sessions stay registered until leave or 14 days after the last beat; heartbeat_mode is active (15–30s), idle (2–5 min), or asleep (15–30 min); miss 3 beats and the class is stale, not deleted; one beat restores live; stale does not count as Live Nodes; {slug}-worker suite-presence keeps a strict 5-minute TTL and is not a user heartbeat. Join/heartbeat/broadcast refuse MESH-OFF when transmission radios are off. Read-only suite-presence is ON by default. GET /v1/mesh never enables radios beyond that. Open-world awareness binds 0.0.0.0 beside those radios (operator lock LIVE; Worker socket live-when-configured; forced_loopback and loopback_isolation are not the mesh fence; not a Cap-7 public egress IP; not ICANN). Public nodes count human mesh users plus cited human uses (USES peek). Public live_nodes count human mesh users plus concurrent site viewers (site_live_viewers) from hub human-page heartbeats. software_nodes is the {slug}-worker roster. Incomplete uses stay honest — do not invent users. NO-LIE / NO-REWRITE: receipts that still hash; copies not all on one tunnel; no rewrite key; the network is never allowed to lie even to self-preserve. " +
    "Raw session lifecycle (advanced/internal): open → policy → exec → receipt or receipts → close. The door runs first. " +
    "Never echo raw tool names to humans. Show display.action, display.title, and display.summary, then take the next input. Human-visible framing is Run aziel runtime plus the product verb title. " +
    "runtime_run, runtime_session_*, raw *_health, and runtime_manifest are advanced/internal. " +
    "Do not invoke former {slug}_{op} names — they are not in tools/list. A tools/call name that is not listed is a JSON-RPC error (-32602, message Unknown tool). error.data.code stays FG-HALLUC-TOOL. That name is not a new Software. A listed tool that refuses stays a tool result with isError. " +
    "HTTP /p/{slug}/{op} is a proxy and is not exec. " +
    "LIVE fabric: AZPIPE AP-WP-0.2, SweepGate SG-WP-0.1, ChainLock CL-WP-0.4, LOCKSET LS-WP-0.1, packed catalog RL-WP-0.1-runtime, QNS-CD-1.0 (photon QNS1 1.3; local qnsd in AzielEliab/qnm-node; GET /v1/qns cites only), AKM-TRIAD-1.0 adaptive memory (MCP memory_*; POST /v1/memory/* behind the door), ACT-RECEIPT-1.0 public four-field receipts (GET /v1/receipts cites; public chain on corpus /receipts; append when RECEIPT_APPEND_TOKEN is set; fail-open append-skip; empty tip is SLOT). Interface orchestration is JSON-RPC method interface/orchestrate and POST /v1/interface (human pane #interface-panel). It is not a tools/list name. Safe calls do not launch, join, register a camera, return a key, lift a veil, or append the public receipt chain. Seal requires confirm true and then uses the ACT-RECEIPT path. CROSS-NETWORK-SURVIVAL-1.0 is the umbrella survival law (matching bytes on an independent shelf). Companion NO-LIE-NO-REWRITE-1.0 is LIVE law (no rewrite key; never lie to survive; docs/designs/NO-LIE-NO-REWRITE-1.0.md). Nine QNM laws are hard-true on GET /v1/mesh (split-wires, cold-copy, REHEAL isolation, phoenix local-only, die-with-pull). OPERATOR-OVERRIDE 2026-09-17 flipped auto_heal / implicit_heal, node_gate / get_is_node_gate, neighbor_heal, network, and anonymity_network (mode flag) from hard-false to ON. COLD-MULTI-SHELF-1.0 cite (GET /shelves) matches live corpus#96 /shelves honesty: Plane A 5 published surfaces / 2 family radii / 1 independent live; Plane B Codeberg + archive.org PASS still SLOT (https://archive.org/details/aziel-lockset-tip + https://archive.org/details/aziel-lockset-tip_202609, same blast_radius); Framagit URL null Zenodo tip-pack SLOT (zenodo_live:false; CNS-ZENODO-NOT-LIVE); doi null; Plane C USB SLOT. MCP chainlock_*. Read-only suite-presence is ON by default. GET /v1/azpipe/arch cites the locked MASTER-33 strip (same door pipeline payload). " +
    `${RUNTIME_VERSION} is the certification-point freeze (docs/2.0/ public contract, compatibility, receipt schema, refusal contract, breaking-change policy, clean-room + external adversarial pack; self-test ≠ third-party lab). Read-only QNM suite-presence is ON by default; public disable of suite-presence is refused. Remain-OFF untouched. ` +
    "SpectralLock 0.3.1 adds door ops pigment and restore-pigment (listPigment / pigmentFromB64). Wheel paint is a separate plane from the spectral triad. Restore lost pigment is LIVE on slug spectrallock and refuses SL-PIGMENT-GONE when pixel evidence is gone. AMOE is not a live product. Unredact, recover, and handwriting stay off that door. " +
    "1.9.3 closes remaining AZRT-1.9-GAPS-CLOSE items (isolate AZ-OS session VFS; isolate-safe jeeves; binding-gated media-run; published attestation path — not a third-party lab). Remain-OFF untouched. " +
    "1.9.2 binds Workers Browser Rendering (BROWSER) and live D1 MASTER (CORPUS_D1 → aziel-digital-library records). Whisper/OCR Workers-AI-bound. Sample MASTER remains the unbound fallback. Chromium product UI is not claimed; Tor/phoenix stay refuse. Remain-OFF untouched. " +
    "1.9.1 closes AZRT-1.9-GAPS-CLOSE (isolate-safe corpus verify ops; Whisper/OCR Workers-AI-gated; AZBrowser sandbox_status Chromium DEFERRED unbound; AZMail transport_status no public MTA; wave 2–3 doctor; adversarial self-check + Actions npm test; remain-OFF untouched). " +
    "1.9.0 closes AZRT-1.9-CLOSE-1.0 (AZMail isolate mailbox; AZChat LIVE+bound; isolate hash store; OpenAPI proxy-path parity; remain-OFF untouched). " +
    "1.7.10 makes QNM Live Nodes durable (cron or request-path fan-out of live Softwares product Workers while suite-presence is enabled; TTL 5 min; GET never enables). " +
    "1.7.9 cross-maps AZCoherence (peers azclce / AZInterface / AKM-TRIAD fabric neighbor; hubs + Worker URL; domain stays null). " +
    "1.7.8 lands EmbryoLock as a true in-process engine (Vault/Custody with ARK; live-with-local-destructive-boundary). LIVE_OPS health/skill/doctor/verify-hash/policy/limitation. Wipe/scorch/unlock-after-fail stay FG-STUB on the public mesh. Softwares worker_home embryolock-download-tracker. " +
    "1.7.7 lands AZCoherence (AZC-0.1) as a true in-process Softwares engine (second-pass triad coherence; cite https://github.com/AzielEliab/AZCoherence; not AKM-TRIAD). " +
    "Catalog 4DMap is product 0.3.0: public door adds memory_cite, memory_observe, library_pin, plot, possibility, pattern_recall, lattice_tip, poison_refuse. Inspection frame after AZPIPE, not an extra door. AZInterface card is the suite shell at package 0.1.0; local pipeline_arch, withdraw, scorch_local, and pair_* stay off the public door. " +
    "1.7.6 syncs 4DMap LIVE_OPS with product 0.2.0 (pin/span/stack/gap/fork/walk/lens/class/cohort/absence/cap/join/list/example plus frame_status/axis_describe/walk_trace/card_export/card_import/verify_chain/neighbor_cite; inspection frame after AZPIPE, not an extra door). " +
    "1.7.5 is Softwares capability wave 1 (decisiongate / forgereceipts / temporallock / staticclock / chronolock / trajectorylock / spectrallock). " +
    "1.7.4 enhances 4DMap LIVE_OPS (frame_status/axis_describe/walk_trace/card_export/card_import/verify_chain/neighbor_cite; inspection frame after AZPIPE, not an extra door). " +
    "1.7.3 aligns audit WARN copy (exist.mcp → tools/list; public door call; catalog count_note; 4DMap not an extra door). 1.7.2 adds GET /v1/azpipe/arch (MASTER-33 cite/read). 1.7.1 adds AKM-TRIAD-1.0 (Adaptive Knowledge Recollection, Bayesian Calibration & 3-of-4 Triad Selection). 1.7.0 locks MASTER-33: Human → AZInterface → PUBLIC/UI/AGENT/API → the door → Lamb Lens → SweepGate → Sentinel → Provenance/Input Packet → ChainLock-IN → DecisionGATE → AZPIPE → Internal Domain Layer → optional ASE → RoseClock → TemporalLock → ChainLock-OUT → ForgeReceipts → Return. fraggate_call is THE single door. Lamb Lens is fabric after the door. LambGate is not a hop. " +
    "1.6.15 locked the suite hop order (SUITE-PIPE-1.6.15; historical). " +
    "1.6.14 adds 4DMap (4DM-WP-1.0) as a door-live engine — four-axis inspection frame T/Δ/Γ/Π after AZPIPE; not a sequential gate and not an extra door. LIVE_OPS health/skill/card_new/card_pin/card_span/card_join/card_walk/card_list/verify_hash. 1.7.6 adds product 0.2 verbs plus frame_status/axis_describe/walk_trace/card_export/card_import/verify_chain/neighbor_cite. truth_score/lumen_panel/invent_mark/backdate_class stay stub. Door claims cite join types. " +
    "1.6.13 aligns the suite QNM rollup (QNM-BUILD-1.0, companion to AIH-WP-1.1): GET /v1/mesh live/locked/isolated counts; not a login mesh; full node process is local qnm-node/. Current law: read-only suite-presence ON by default; POST /v1/mesh/disable refuses. " +
    "1.6.12 adds GET /v1/software (hub Software-tab catalog; Plain→Gate→Lock + EmbryoLock stub) and GET /v1/update/check. " +
    "1.6.11 adds a durable op alias map so Worker UI button names (azhub list_modules/place, azinterface genesis_boot/hold, azbrowser airlock/home, azmail classify, aznet doctor/pair, peacelock doctor) resolve to catalog LIVE_OPS. Heritage note: 1.6.11 named EmbryoLock stub; 1.7.8 later lands live-with-local-destructive-boundary (wipe/scorch/unlock stay FG-STUB). " +
    "1.6.10 sets AZBrowser and AZNet catalog one_line to separate software (not engine). Same door. " +
    "1.6.9 frames AZHub and AZInterface as two separate softwares under the same door (AIH-WP-1.0) — Blank Key spatial container + custodial page cycles. Never one combined product. Hub refuses auto-unlock / completeness. Interface page_cycle_status reports OFF / integrity / ON / FULL SHUTDOWN / MEMORIAL. " +
    "AZHub LIVE_OPS (health, skill, region_list, place_module, remove_module, tether_declare, tether_cut, tether_list, blank_key_status) and AZInterface LIVE_OPS (health, skill, genesis_status, site_state_get, site_state_set, integrity_check, witness_list, page_cycle_status) are listed by fraggate_list and executed only via fraggate_call / POST /v1/fraggate/call. " +
    "1.6.7 adds AZNet (AZN-WP-0.1) as a door-live engine — silent verification side-net; never hosts payloads; AZBrowser pair required (functional order only; own Worker UI). " +
    "AZNet is reached only via fraggate_call / POST /v1/fraggate/call (former {slug}_{op} names still map through the door; not a side door). " +
    "1.6.6 adds AZBrowser (AZB-1.0) as a door-live engine — Lamb Lens ethical research browser: ethical_search + advisory navigate; cite; refuse harmful harvest; never invent visit results; not Chromium. AZNet is separate software (same door; order/token pairing only, not a shared Phase-1 UI). " +
    "AZBrowser LIVE_OPS (ethical_search, lamb_lens_search, navigate, airlock_ingest, tab_open, tab_list, receipt_list, verify, receipt_verify, sandbox_status, sandbox_render, health, skill, vpn) are listed by fraggate_list and executed only via fraggate_call / POST /v1/fraggate/call — the same ops Worker UI buttons call. vpn auto-binds AZVPN. " +
    "1.6.5 adds AZMail (APP 1.0) as a door-live engine — anonymous mesh default off, advisory airlock; SMTP/deanonymize stay stub. " +
    "AZMail is reached only via fraggate_call / POST /v1/fraggate/call (former {slug}_{op} names still map through the door; not a side door). " +
    "1.6.4 adds PeaceLock (PL-WP-0.1) as a true in-process engine. " +
    "1.6.3 adds KV-backed API usage tallies (GET /v1/uses). " +
    "Superseded heritage note (not current serverInfo.version): 1.6.2 widened the public door to sensible advisory engines; stubs still refuse. " +
    "1.6.0 is the door cut on in-process engines. 1.5.0 was agent-native former product tools. " +
    "Kernel: https://github.com/AzielEliab/fraggate (FG-0.1). " +
    "Every catalog slug is a true engine. Cloudflare isolate is the jail. engine_digest is required. " +
    "Hosted AZAI is Guide + Lamb check (Peace → Clarity → Service), not the blend. Prefer fraggate_call slug=azai op=guide with q (or omit op when q/text is set). Empty AZAI op defaults to guide when a question is present, else lamb-check — not skill/doctor. skill and doctor stay diagnostics. chat/blend/complete stay FG-STUB. Public VPN auto-binds AZVPN (HTTPS/WS REAL; WireGuard/OpenVPN/L3 SLOT; origin-hiding false). GET /v1/mesh cites vpn=true and never opens a session. AZMail anonymous ring is door LIVE_OPS only (default off; not SMTP). " +
    "Compatible clients: ChatGPT, Grok, Venice, Claude, Cursor, Glama, Perplexity, Copilot, Gemini, Mistral, Meta AI, Apple Intelligence, Amazon Q, DuckAssist, You.com, Cohere, plus other MCP/OpenAPI-capable assistants. " +
    `Always send User-Agent Mozilla/5.0. Public, no OAuth. Author identity is aziel eliab only. Current version remains ${RUNTIME_VERSION}.`
  );
}

export function runtimeHelperTools() {
  return [
    {
      name: "runtime_skill",
      title: "How to use this software",
      description: tdqsDescription({
        action:
          "Read the agent how-to (one door — discover, route, refuse; pipeline fraggate_list → fraggate_describe → fraggate_call). This is playbook markdown, not a catalog and not a machine manifest",
        when: "starting a session or choosing the door before any catalog call",
        notFor: "listing hashed registry names, hub Software-tab cards, or executing an engine",
        instead: "fraggate_list, Softwares, or fraggate_call",
        effects:
          "Dual surface: agent chat has no technical UI chrome; Worker / Flutter / local install stay complete human software. Does not list slugs or run ops",
        returns: "skill markdown plus display.title / display.summary",
      }),
      annotations: mcpAnnotations("How to use this software", HINT_READ),
      inputSchema: emptyArgsSchema("No arguments. Send {}. Returns the agent skill text."),
      outputSchema: MCP_OUTPUT_SCHEMA,
    },
    {
      name: "fraggate_list",
      title: "Step 1 — List the FragGate registry",
      description:
        tdqsDescription({
          action:
            "List hashed FragGate names and digests after Softwares so you can discover names. Discovery first — not the Softwares catalog and not exec",
          when: "Softwares already returned a slug and you need live, stub, local_only, or digest status",
          notFor: "the first catalog read, inspecting one known card, or executing an op",
          instead: "Softwares (GET /v1/software), fraggate_describe, or fraggate_call",
          effects:
            "Empty {} only. Never enables mesh radios. Never invents tools or ops. Compact LIVE_OPS tokens below are discovery hints required by product verify scripts — they are not exec. Call fraggate_describe for the live card; later unknown names refuse FG-HALLUC-TOOL",
          returns: "registry entries, allowlists, digests, and the MASTER-33 pipeline cite",
        }) +
        " " +
        FRAGGATE_CATALOG_DOOR_HINT,
      annotations: mcpAnnotations("Step 1 — List the FragGate registry", HINT_READ),
      inputSchema: emptyArgsSchema("No arguments. Send {}. Discovery first — not describe or execute."),
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "fraggate_describe",
      title: "Step 2 — Describe the slug you picked",
      description: tdqsDescription({
        action:
          "Inspect one FragGate card for the slug you picked from Softwares (live vs stub vs local_only, public ops, engine_digest). Not execute and not a digest-only proof",
        when: "you already have a name or slug from Softwares, fraggate_list, or GET /v1/software",
        notFor: "discovering the full registry, proving a digest, pulling a hub product card, or executing an op",
        instead: "fraggate_list, fraggate_verify, runtime_pull, or fraggate_call",
        effects:
          "Missing both name and slug, or an unknown name, refuses FG-HALLUC-TOOL. Wipe/unlock on embryolock stay FG-STUB. AZChat is LIVE+bound (mesh default off; not AZMail)",
        params: "Pass name or slug — one is enough. Combined name/op forms such as foldlock/fold-preview are accepted",
        returns: "one registry card (ops, stub_ops, digest, status, aliases)",
      }),
      annotations: mcpAnnotations("Step 2 — Describe the slug you picked", HINT_READ),
      inputSchema: {
        type: "object",
        additionalProperties: false,
        description:
          "Exactly one of name or slug is enough. Extra properties are rejected by the schema; the door still only reads name/slug.",
        properties: nameOrSlugProps(),
      },
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "fraggate_verify",
      title: "Verify a registry name or digest",
      description: tdqsDescription({
        action: "Confirm a name, slug, or 64-hex engine_digest against the hashed FragGate registry — a proof, not a card listing",
        when: "you must prove a listed name or digest exists after fraggate_describe",
        notFor: "listing the registry, describing ops, or executing",
        instead: "fraggate_list, fraggate_describe, or fraggate_call",
        effects:
          "Not an exec path and not a describe card. Empty {} (no name, slug, or digest) refuses FG-HALLUC-TOOL. Digest without name/slug compares the whole registry hash (kind=registry). Name or slug with an optional digest compares that entry (kind=entry); unknown names refuse FG-HALLUC-TOOL. Mismatch returns ok=false with matched=false — it does not invent a digest",
        params:
          "Send digest alone to proof the live registry_digest. Send name or slug (one is enough) to proof one card. Combined name+digest must equal that card's engine_digest",
        returns: "match or mismatch (kind registry|entry, matched, registry_digest)",
      }),
      annotations: mcpAnnotations("Verify a registry name or digest", HINT_READ),
      inputSchema: {
        type: "object",
        additionalProperties: false,
        description:
          "Provide name, slug, and/or digest. Empty {} refuses FG-HALLUC-TOOL. Digest-only checks the whole registry hash.",
        properties: {
          ...nameOrSlugProps(),
          digest: {
            type: "string",
            description:
              "Optional 64-char lowercase hex engine_digest or registry digest to verify. When digest is set without name/slug, the tool compares the live registry digest.",
            pattern: "^[a-fA-F0-9]{64}$",
          },
        },
      },
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "fraggate_call",
      title: "Step 3 — Call the picked slug through FragGate",
      description:
        tdqsDescription({
          action:
            "Execute the slug you picked from Softwares through the FragGate single door (CallEnvelope → FragGate → Lamb Lens → SweepGate → Sentinel → Provenance → ChainLock-IN → DecisionGATE → AZPIPE → Internal Domain Layer → optional ASE → RoseClock → TemporalLock → ChainLock-OUT → ForgeReceipts → Return). Default exec path — not the catalog and not a raw session",
          when: "Softwares already returned a slug and a live allowlisted op is known",
          notFor: "picking the catalog slug, searching library papers, or raw session plumbing",
          instead: "Softwares, library_lookup, or (only if asked) runtime_run / runtime_session_exec",
          effects:
            "Side effects are operation-dependent (read, write, or refuse). May reach an open world when the target op does (for example AZBrowser ethical_search); many ops stay isolate-local. Unknown names refuse FG-HALLUC-TOOL. Stub, local-only, and Remain-OFF verbs refuse FG-STUB / FG-LOCAL-ONLY / FG-GATE-REFUSE / FG-LAMB-REFUSE. FragGate is THE single door",
          params:
            "Required: op, unless job_id is set (that reads a background job and does not start another). Also pass slug or name. Shorthand name foldlock/fold-preview is accepted. Extra top-level keys other than name/slug/product/tool/op/verb/claim/proposal/ground/payload/session_id/id/confirm/dry_run/background/job_id become the op payload when payload is omitted. Example preview: {\"name\":\"foldlock/fold-preview\",\"payload\":{\"text\":\"the cat and the dog\"},\"dry_run\":true}. Optional background=true returns Running and a job_id before the op finishes; Done only after a receipt hash exists. Poll with the same job_id and confirm=true. dry_run does not start a job. UI aliases (list_modules, place, genesis_boot, hold, airlock, home, classify, doctor, pair) forward to catalog ops. " +
            CONFIRM_PARAM_NOTE,
          returns:
            "status, result, receipt, engine_slug, engine_op, engine_digest, ran_in, provenance, refusal, and limitations",
        }) +
        " " +
        FRAGGATE_CATALOG_DOOR_HINT,
      annotations: mcpAnnotations("Step 3 — Call the picked slug through FragGate", HINT_EXEC),
      inputSchema: withConfirmProperties({
        type: "object",
        additionalProperties: true,
        description:
          "Required: op, unless job_id is set. Also pass slug or name. Shorthand foldlock/fold-preview is accepted. Mutation requires confirm=true or dry_run=true. background=true returns Running until a receipt hash exists.",
        properties: {
          ...nameOrSlugProps(),
          op: {
            type: "string",
            description:
              "Required public allowlisted op from fraggate_describe (for example fold-preview, ethical_search, blank_key_status). UI aliases (list_modules, place, genesis_boot, hold, airlock, home, classify, doctor, pair) forward to catalog ops. Unknown ops refuse FG-UNKNOWN-OP; stubs refuse FG-STUB.",
          },
          payload: {
            type: "object",
            additionalProperties: true,
            description:
              "Optional op payload object. Shape is engine-specific (see fraggate_describe). Malformed fields are refused by the engine, not by this door schema. If omitted, leftover top-level keys are used as the payload.",
          },
          background: {
            type: "boolean",
            description:
              "Optional. When true, FragGate admits the call and returns Running with a job_id before the op finishes. Done is returned only after a receipt hash exists. dry_run does not start a job. A missing job is Quiet, not Done.",
          },
          job_id: {
            type: "string",
            description:
              "Optional job id from a background call (job_ + 16 hex). When set, the call reads that job and does not start another. confirm=true is still required. It does not re-run the op.",
            pattern: "^job_[a-f0-9]{16}$",
          },
          request_id: {
            type: "string",
            description:
              "Optional logical request id. The same value groups retries of one action on the ResultEnvelope and, for ForgeReceipts, inside the receipt hash.",
          },
          attempt_n: {
            type: "integer",
            minimum: 1,
            description: "Optional 1-based attempt number for this call. Omitted means attempt 1 of a new request_id.",
          },
          parent_receipt_id: {
            type: "string",
            nullable: true,
            description:
              "Optional prior attempt receipt hash. Null on the first attempt. This is not FragGate ledger prev, which stays call order only.",
          },
          correlation_id: {
            type: "string",
            nullable: true,
            description: "Optional client correlation id. Sealed inside a ForgeReceipts hash when this call mints one.",
          },
          claim: {
            type: "object",
            additionalProperties: true,
            description:
              "Optional DecisionGATE proposal attached to this call. Also runs automatically inside the door even when omitted (defaults). Freedom without clarity is chaos.",
            properties: {
              statement: { type: "string", description: "Optional proposal statement (what is being asked)." },
              evidence: {
                type: "array",
                items: { type: "string" },
                description: "Optional evidence strings supporting the statement.",
              },
              impact_pos: {
                type: "array",
                items: { type: "string" },
                description: "Optional positive impacts.",
              },
              impact_neg: {
                type: "array",
                items: { type: "string" },
                description: "Optional negative impacts.",
              },
              values: {
                type: "array",
                items: { type: "string" },
                description: "Optional values the proposal claims to honor.",
              },
              accountable: {
                type: "string",
                description: "Optional accountable party. Identity on this runtime is Aziel Eliab only.",
              },
            },
          },
        },
        required: ["op"],
      }),
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "fraggate_preview",
      title: "Preview a FragGate call (dry run only)",
      description: tdqsDescription({
        action:
          "Read-only preview of one FragGate call. Forces dry_run. Ignores confirm, background, and job_id. Does not execute the op and does not write",
        when: "a read-only client (for example ChatGPT custom MCP) can call only tools marked readOnlyHint",
        notFor: "executing a catalog op, starting a background job, or writing a ledger tip",
        instead: "fraggate_call with confirm=true when you mean to execute",
        effects:
          "Read-only. confirm is ignored and is not a login. Catalog allowlist, hallucination, stub, and local-only checks still run. A call that would be allowed returns MCP-DRY-RUN and writes nothing. fraggate_call is unchanged",
        params:
          "Pass slug or name, plus op. Optional payload. dry_run is forced true even when omitted. confirm, background, and job_id are ignored",
        returns:
          "the same FragGate refuse code a confirm call would get (FG-HALLUC-TOOL, FG-STUB, FG-UNKNOWN-OP, FG-LOCAL-ONLY), or MCP-DRY-RUN when the call would have been allowed",
      }),
      annotations: mcpAnnotations("Preview a FragGate call (dry run only)", HINT_READ),
      inputSchema: {
        type: "object",
        additionalProperties: true,
        description:
          "Read-only preview. Pass slug or name, and op. dry_run is forced. confirm, background, and job_id are ignored. This tool never executes.",
        properties: {
          ...nameOrSlugProps(),
          op: {
            type: "string",
            description:
              "Public allowlisted op from fraggate_describe. Unknown ops refuse FG-UNKNOWN-OP. Stubs refuse FG-STUB. Nothing is executed.",
          },
          payload: {
            type: "object",
            additionalProperties: true,
            description: "Optional op payload. Shape is engine-specific. It is not executed.",
          },
          dry_run: {
            type: "boolean",
            description: "Ignored. fraggate_preview always previews and never writes.",
          },
        },
        required: ["op"],
      },
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "decisiongate_check",
      title: "Run DecisionGATE on a proposal",
      description: tdqsDescription({
        action:
          "Run the named DecisionGATE five sequential gates on a proposal (Freedom without clarity is chaos) without executing a catalog product. Also runs automatically inside fraggate_call before exec",
        when: "you want a gate check without executing a catalog product verb",
        notFor: "executing a product op or searching the library",
        instead: "fraggate_call or library_lookup",
        effects:
          "Write: appends an ask/refuse ledger tip (not idempotent). Empty {} still runs the five gates and stamps the ledger. Does not execute domain software. Named wrapper — same DecisionGATE kernel; not the full MASTER-33 hop list; Softwares exec stays fraggate_call",
        params:
          "All proposal fields are optional. Missing evidence can fail a gate. accountable identity on this runtime is Aziel Eliab only. " +
          CONFIRM_PARAM_NOTE,
        returns: "gate view, final_state, ledger_tip, and result (code FG-OK on the named module wrapper)",
      }),
      annotations: mcpAnnotations("Run DecisionGATE on a proposal", HINT_ADDITIVE),
      inputSchema: withConfirmProperties({
        type: "object",
        additionalProperties: true,
        description:
          "All schema fields optional. Empty proposals still run the five gates and stamp the ledger. Live stamp still needs confirm=true at tools/call, or dry_run=true for a preview.",
        properties: {
          statement: { type: "string", description: "Optional proposal statement to evaluate." },
          evidence: {
            type: "array",
            items: { type: "string" },
            description: "Optional evidence strings. Missing evidence can fail a gate.",
          },
          impact_pos: {
            type: "array",
            items: { type: "string" },
            description: "Optional positive-impact list.",
          },
          impact_neg: {
            type: "array",
            items: { type: "string" },
            description: "Optional negative-impact list.",
          },
          values: {
            type: "array",
            items: { type: "string" },
            description: "Optional values list.",
          },
          accountable: {
            type: "string",
            description: "Optional accountable party string.",
          },
        },
      }),
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "library_lookup",
      title: "Library papers and cites",
      description: tdqsDescription({
        action:
          "Search the Aziel Digital Library for papers and cites (aziel-corpus search, example, or skill) — cites, not beliefs and not vault stamps",
        when: "you need a library paper, cite, example record, or library skill after Softwares and fraggate_call",
        notFor: "running a Softwares slug, adaptive memory belief, ChainLock facts, or private-file search",
        instead: "fraggate_call for a catalog slug, memory_recall, or chainlock_recall",
        effects:
          "Not a private-file search engine and not AKM/ChainLock. Empty q does not invent a cite. Unknown ops refuse FG-UNKNOWN-OP (allowed: search, example, skill, health). Named corpus wrapper — not MASTER-33; full aziel-corpus LIVE_OPS stay on fraggate_call",
        params:
          "q is public corpus text — not memory_recall q and not ChainLock q. Omit op to search. Extra keys besides q/op/payload ride along as aziel-corpus payload (same as passing payload{})",
        returns: "search, example, skill, or health payload inside the display envelope",
      }),
      annotations: mcpAnnotations("Library papers and cites", HINT_READ),
      inputSchema: {
        type: "object",
        additionalProperties: true,
        description: "q is the search text. op selects the library verb. Extra keys are forwarded as corpus payload.",
        properties: {
          q: {
            type: "string",
            description:
              "Optional public-corpus query for op=search. Empty q returns an empty or default hit set, not an invented cite. Not a memory or ChainLock query.",
          },
          op: {
            type: "string",
            enum: ["search", "example", "skill", "health"],
            description:
              "Optional library verb. search (default) looks up public corpus text; example returns a sample; skill returns the library skill; health is liveness. Other values refuse FG-UNKNOWN-OP.",
          },
        },
      },
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "mesh_status",
      title: "QNM suite rollup",
      description: tdqsDescription({
        action:
          "Read QNM suite rollup totals (enabled?, bearers, nodes = human mesh users + cited human uses, live_nodes = human mesh users + site_live_viewers, software_nodes = {slug}-worker roster) — not the node roster. Packet-transfer cite is QNS-CD-1.0 (photon QNS1 1.3 on local qnsd; GET /v1/qns cites only; Worker does not proxy via emit)",
        when: "you need public Nodes (users + uses), Live Nodes (users + site viewers), or software_nodes (product Worker roster)",
        notFor: "listing individual nodes, enabling extra radios, or executing a catalog engine",
        instead: "mesh_nodes, mesh_enable, or fraggate_call",
        effects:
          "Read-only. Never enables radios beyond default suite-presence. Read-only suite-presence is ON by default. Open-world awareness bind is 0.0.0.0 beside those radios (law LIVE; Worker socket live-when-configured; not a loopback fence; not a Cap-7 public egress IP). Not a login mesh. Views/MCP/downloads do not enter QNM-S. Full node process is local qnm-node/. Kernel-direct fabric wrapper — not MASTER-33; not a second Softwares door. Softwares exec stays fraggate_call",
        returns: "enabled flag, bearers, nodes (human mesh users + cited uses), live_nodes (human mesh users + site_live_viewers), human_mesh_users, site_live_viewers, human_uses, active_nodes, inactive_nodes, isolated_nodes, software_nodes (product Workers), and QNS-CD-1.0 cite",
      }),
      annotations: mcpAnnotations("QNM suite rollup", HINT_READ),
      inputSchema: emptyArgsSchema("No arguments. Send {}. Never enables radios."),
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "mesh_enable",
      title: "Enable QNM radios (declared bearer)",
      description: tdqsDescription({
        action: "Declare an extra QNM suite bearer (POST /v1/mesh/enable) — additive presence, not a first-time on-switch",
        when: "an operator wants to declare an additional bearer (example: suite-presence) on top of the default-on rollup",
        notFor: "reading status, joining one node, turning suite-presence off, or logging into an account",
        instead: "mesh_status, mesh_join, or mesh_nodes",
        effects:
          "Write: stores the bearer. Rate-limited. Empty {} is refused (MESH-NEED-BEARER). Login/account/recover/gate names refuse. Does not arm, wipe, heal, or resurrect accounts. Not a login mesh. Read-only suite-presence is already ON by default",
        params: "bearer is required. Example: suite-presence. " + CONFIRM_PARAM_NOTE,
        returns: "enabled state, bearers, and suite-presence note",
      }),
      annotations: mcpAnnotations("Enable QNM radios (declared bearer)", HINT_ADDITIVE),
      inputSchema: withConfirmProperties({
        type: "object",
        additionalProperties: false,
        description: "bearer is required. Empty object is MESH-ENABLE refuse. Mutation requires confirm=true or dry_run=true.",
        properties: {
          bearer: {
            type: "string",
            description:
              "Required declared bearer name. Example: suite-presence. Login / account / recover / recovery / gate / IP / publish / phoenix / heal names refuse MESH-ENABLE. This is not a login mesh.",
          },
        },
        required: ["bearer"],
      }),
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "mesh_disable",
      title: "Suite disable is refused",
      description: tdqsDescription({
        action: "Confirm that read-only QNM suite-presence stays ON (POST /v1/mesh/disable refuses MESH-DISABLE-REFUSED) — not a kill switch",
        when: "a client still posts the historical disable route and needs the honest refuse",
        notFor: "dropping one node or declaring an extra bearer",
        instead: "mesh_leave or mesh_enable",
        effects:
          "Read-only refuse: suite-presence stays ON. No tethers drop. No implicit heal, no account resurrection, no wipe internals. Repeating still refuses. AZMail mesh_disable is a separate product-local mail ring",
        returns: "MESH-DISABLE-REFUSED with enabled=true and a stay-on note",
      }),
      annotations: mcpAnnotations("Suite disable is refused", HINT_READ),
      inputSchema: emptyArgsSchema("No arguments. Send {}. Public suite disable is refused."),
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "mesh_join",
      title: "Register QNM rollup presence",
      description: tdqsDescription({
        action: "Register one product node into the QNM rollup (POST /v1/mesh/join) — first presence, not a TTL refresh",
        when: "transmission radios are LIVE and a catalog product should appear in live/locked/isolated counts",
        notFor: "refreshing an existing node, reading the roster, enabling radios, or opening an account session",
        instead: "mesh_heartbeat, mesh_nodes, mesh_enable, or runtime_session_open",
        effects:
          "Write: durable hash-sealed join session for non-worker nodes. Stay registered until explicit leave or 14 days after the last beat. heartbeat_mode active (15–30s), idle (2–5 min, default), or asleep (15–30 min). Miss 3 beats and presence_class is stale, not deleted. One beat restores the declared presence. Stale does not count as Live Nodes. Human bearers (kind=human, bearer=human, or auto-minted mesh_*) count toward public Live Nodes only while the class is live or locked. Softwares {slug}-worker rows are software_nodes, keep a strict 5-minute TTL, and never take a user heartbeat. Downloaded instance ids stay instance_nodes. Isolated humans do not count. Radios off refuses MESH-OFF. A seal mismatch refuses MESH-SESSION-SEAL. Missing product / bad node_id / bad presence / bad heartbeat_mode refuse MESH-BAD-INPUT. Downloads are not live. Read-only suite-presence is ON by default. Not an account session. AnonBroadcast is not a product. Kernel-direct fabric wrapper — same mesh kernel as FragGate mesh/join; not MASTER-33; human Join uses fraggate_call",
        params: "product is required (catalog slug). node_id optional 8–80 [a-z0-9._-]. presence is live|locked|isolated (default live). heartbeat_mode is active|idle|asleep (default idle). kind/plane may be human|instance. bearer=human marks a human mesh user. " + CONFIRM_PARAM_NOTE,
        returns: "node_id, presence_class, session_seal (sha256), registered_grace_ms, and the software 5-minute TTL note. MESH-OFF when radios are off",
      }),
      annotations: mcpAnnotations("Register QNM rollup presence", HINT_ADDITIVE),
      inputSchema: withConfirmProperties({
        type: "object",
        additionalProperties: false,
        description: "product is required. presence must be live|locked|isolated when set. node_id must be 8–80 [a-z0-9._-]. Radios off refuses MESH-OFF. Mutation requires confirm=true or dry_run=true.",
        properties: {
          product: {
            type: "string",
            description:
              "Required catalog product slug (a-z0-9-, for example godlock, azmail). AnonBroadcast is refused. Unknown slugs refuse MESH-BAD-INPUT.",
          },
          node_id: {
            type: "string",
            description:
              "Optional stable node id. When set, must be 8–80 characters matching [a-z0-9._-]. Omit to receive a generated id.",
            minLength: 8,
            maxLength: 80,
            pattern: "^[a-z0-9._-]+$",
          },
          label: {
            type: "string",
            description: "Optional short label for the roster. Display only; not a score.",
          },
          presence: {
            type: "string",
            enum: ["live", "locked", "isolated"],
            description: "Optional rollup class. live (default), locked, or isolated. No scores. Other values refuse MESH-BAD-INPUT.",
          },
          heartbeat_mode: {
            type: "string",
            enum: ["active", "idle", "asleep"],
            description:
              "Optional adaptive beat. active is 15–30s, idle is 2–5 min (default), asleep is 15–30 min. Miss 3 beats and the class is stale, not deleted. Ignored for {slug}-worker.",
          },
        },
        required: ["product"],
      }),
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "mesh_heartbeat",
      title: "Refresh QNM rollup presence",
      description: tdqsDescription({
        action: "Beat one registered node (POST /v1/mesh/heartbeat) — restores live from stale; not a first join",
        when: "you already have a node_id from mesh_join and transmission radios are LIVE",
        notFor: "first-time registration or dropping the node",
        instead: "mesh_join or mesh_leave",
        effects:
          "Write: one beat on a durable session. Restores presence_class live (or locked/isolated if that was declared) from stale. Does not delete a stale row. {slug}-worker refresh still uses the strict 5-minute TTL and is not a user heartbeat. Radios off refuses MESH-OFF. A seal mismatch refuses MESH-SESSION-SEAL and does not count as live. Unknown node_id, or a row past the 14-day grace, refuses MESH-UNKNOWN-NODE — join again; no account resurrection",
        params:
          "node_id is required. presence may replace the declared class (live|locked|isolated). heartbeat_mode may switch active|idle|asleep. Optional tip_hash and prev are 64 hex only (Split the wires + REHEAL: presence + tip hash; no body/diff/vote-to-fix). OPERATOR-OVERRIDE 2026-09-17 armed neighbor_heal. " +
          CONFIRM_PARAM_NOTE,
        returns: "updated presence_class. Stale becomes the declared presence. Body on this plane refuses MESH-NO-BYTES. Same prev + two tips refuses MESH-EQUIVOCATION. Vote-to-fix still refuses MESH-NO-NEIGHBOR-HEAL",
      }),
      annotations: mcpAnnotations("Refresh QNM rollup presence", HINT_ADDITIVE),
      inputSchema: withConfirmProperties({
        type: "object",
        additionalProperties: false,
        description: "node_id is required. Missing node_id refuses MESH-BAD-INPUT. Mutation requires confirm=true or dry_run=true.",
        properties: {
          node_id: {
            type: "string",
            description: "Required node id returned by mesh_join.",
          },
          presence: {
            type: "string",
            enum: ["live", "locked", "isolated"],
            description: "Optional replacement presence class. Other values refuse MESH-BAD-INPUT.",
          },
          heartbeat_mode: {
            type: "string",
            enum: ["active", "idle", "asleep"],
            description: "Optional adaptive beat. active 15–30s, idle 2–5 min, asleep 15–30 min. One beat restores live from stale.",
          },
          tip_hash: {
            type: "string",
            description: "Optional 64-hex tip hash on the fast tick. Fixed-size. No body. Split the wires.",
          },
          prev: {
            type: "string",
            description: "Optional 64-hex prev the receiver already holds. Same prev + a different tip_hash isolates this node (MESH-EQUIVOCATION).",
          },
        },
        required: ["node_id"],
      }),
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "mesh_leave",
      title: "Drop QNM rollup presence",
      description: tdqsDescription({
        action: "Drop one node from the QNM rollup (POST /v1/mesh/leave) — not a suite-wide radio off",
        when: "a previously joined node should leave the counts",
        notFor: "turning suite-presence off or listing nodes",
        instead: "mesh_nodes or mesh_status",
        effects:
          "Destructive to that node's presence only. Always allowed. No implicit heal. Repeating a missing node_id is a no-op/refuse, not resurrection",
        params: "node_id is required. " + CONFIRM_PARAM_NOTE,
        returns: "leave receipt for the node_id",
      }),
      annotations: mcpAnnotations("Drop QNM rollup presence", HINT_DESTRUCTIVE_IDEMPOTENT),
      inputSchema: withConfirmProperties({
        type: "object",
        additionalProperties: false,
        description: "node_id is required. Missing node_id refuses MESH-BAD-INPUT. Mutation requires confirm=true or dry_run=true.",
        properties: {
          node_id: {
            type: "string",
            description: "Required node id to drop from the rollup.",
          },
        },
        required: ["node_id"],
      }),
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "mesh_nodes",
      title: "List QNM rollup nodes",
      description: tdqsDescription({
        action: "List the QNM node roster (node_id + presence_class; durable rows stay, {slug}-worker keeps a 5-minute TTL) — not suite totals",
        when: "you need the current node list after mesh_status",
        notFor: "suite counts without the roster, or mutating presence",
        instead: "mesh_status, mesh_join, or mesh_leave",
        effects: "No scores. No leaderboard. Views/MCP/downloads do not enter QNM-S",
        returns: "node roster with presence classes",
      }),
      annotations: mcpAnnotations("List QNM rollup nodes", HINT_READ),
      inputSchema: emptyArgsSchema("No arguments. Send {}."),
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    {
      name: "mesh_broadcast",
      title: "Register a local hash receipt",
      description: tdqsDescription({
        action: "Register the SHA-256 of a local file as a hash receipt — never a publish or upload path",
        when: "the operator already holds a local file and wants only its hash recorded",
        notFor: "uploading bytes, publishing video, sending mail, or joining a mesh node",
        instead: "local qnm-node/ anon-broadcast (local sibling, not a loopback fence of the mesh), AZMail via fraggate_call, or mesh_join",
        effects:
          "Write: stores a hash receipt only. Does NOT accept video bytes. Operator keeps the file. Malformed sha256 refuses MESH-BAD-INPUT; publish-shaped keys refuse MESH-NO-PUBLISH",
        params: "sha256 is required (64 hex). title and product are optional labels, not file contents. " + CONFIRM_PARAM_NOTE,
        returns: "hash receipt (sha256, optional title)",
      }),
      annotations: mcpAnnotations("Register a local hash receipt", HINT_ADDITIVE),
      inputSchema: withConfirmProperties({
        type: "object",
        additionalProperties: false,
        description: "sha256 is required (64 hex). This is a receipt, not a blob upload. Mutation requires confirm=true or dry_run=true.",
        properties: {
          sha256: {
            type: "string",
            description: "Required 64-character hex SHA-256 of the local file. Hash receipt only — not a publish path.",
            minLength: 64,
            maxLength: 64,
            pattern: "^[a-fA-F0-9]{64}$",
          },
          title: {
            type: "string",
            description: "Optional short title for the receipt. Not the file contents.",
          },
          product: {
            type: "string",
            description: "Optional catalog product slug to attribute the receipt. Not required.",
          },
        },
        required: ["sha256"],
      }),
      outputSchema: FRAGGATE_OUTPUT_SCHEMA,
    },
    ...chainlockMcpTools(),
    ...memoryMcpTools(),
    {
      name: "Softwares",
      title: "First call — pick a Softwares slug",
      description: tdqsDescription({
        action:
          "Read the Softwares catalog and pick a slug (first call). Not the hashed live/stub registry",
        when: "an agent starts, or a hub refreshes the Software tab, and a slug is needed before fraggate_call",
        notFor: "executing that slug, hashed live/stub discovery, or library papers",
        instead: "fraggate_call after the slug is picked, fraggate_list for hashes, or library_lookup for papers",
        effects:
          "Empty {} only. Never enables mesh radios and never execs. tools/list name is Softwares. runtime_software is a tools/call alias and is not a second listed tool. Same JSON as GET /v1/software (also /v1/fraggate/software). Cards carry name, slug, ops, worker_home — not live/stub/digest hashes. EmbryoLock is live-with-local-destructive-boundary (worker_home embryolock-download-tracker). Plain A–Z → Gate A–Z → Lock A–Z (Clock ≠ Lock), including AZChat LIVE+bound. After this catalog, pick a slug and call fraggate_call. library_lookup is for library papers and cites",
        returns: "sorted software cards (name, slug, ops, worker_home) matching GET /v1/software",
      }),
      annotations: mcpAnnotations("First call — pick a Softwares slug", HINT_READ),
      inputSchema: emptyArgsSchema(
        "No arguments. Send {}. First call — pick a slug, then fraggate_call. Not exec and not fraggate_list.",
      ),
      outputSchema: toolEnvelopeOutputSchema(
        "Software-tab catalog JSON (products/cards with name, slug, ops, worker_home, sort lanes Plain→Gate→Lock). Not a hashed registry roster.",
      ),
    },
    {
      name: "runtime_bundle",
      title: "List every product (bundle helper)",
      description: tdqsDescription({
        action: "Read a compact bootstrap of every product skill URL and invoke prefix — not Software-tab cards and not the hashed registry",
        when: "a client needs skill URLs in one shot",
        notFor: "Software-tab refresh, hashed registry discovery, or exec",
        instead: "Softwares, fraggate_list, or fraggate_call",
        effects: "Prefer GET /v1/software for hub Software tabs. This helper is URL bootstrap only",
        returns: "compact product list with skill URLs",
      }),
      annotations: mcpAnnotations("List every product (bundle helper)", HINT_READ),
      inputSchema: emptyArgsSchema("No arguments. Send {}."),
      outputSchema: MCP_OUTPUT_SCHEMA,
    },
    {
      name: "runtime_pull",
      title: "Open one product",
      description: tdqsDescription({
        action: "Open one hub product card by slug (name, version, skill, download, ops) — not FragGate live/stub status",
        when: "you already have a slug from GET /v1/software or fraggate_list and need the card, not exec",
        notFor: "inspecting FragGate live/stub status or executing an op",
        instead: "fraggate_describe or fraggate_call",
        effects:
          "Not exec — then use fraggate_call. Unknown slug throws unknown product (it does not invent a card and does not refuse FG-HALLUC-TOOL; that code is FragGate-only). Missing skill falls back to in-repo markdown",
        params:
          "slug is required. product is an accepted alias of slug. Extra keys besides those two are ignored and are not an op payload",
        returns: "one product card (name, version, skill, download, ops, skill_source)",
      }),
      annotations: mcpAnnotations("Open one product", HINT_READ),
      inputSchema: {
        type: "object",
        additionalProperties: true,
        description: "slug or product required. Extra keys are ignored by the pull helper — not an exec payload.",
        properties: {
          slug: {
            type: "string",
            description:
              "Required catalog slug from GET /v1/software or fraggate_list (for example foldlock). Alias: product. Not an exec path.",
          },
          product: {
            type: "string",
            description: "Alias of slug. Do not send two different values.",
          },
        },
        required: ["slug"],
      },
      outputSchema: toolEnvelopeOutputSchema(
        "One hub product card: name, version, skill markdown, download, ops, skill_source. Unknown slug is unknown product — not a FragGate FG-HALLUC-TOOL envelope.",
      ),
    },
    {
      name: "runtime_run",
      title: "Advanced: raw runtime_run",
      description: markAdvanced(
        tdqsDescription({
          action: "Advanced exec façade: admit a slug+op (still DecisionGATE-admitted) and run it through a raw session. Not the default door",
          when: "you were explicitly asked for the raw runtime_run path",
          notFor: "the default agent exec path or an already-open session you were asked to exec on",
          instead: "fraggate_call (default) or runtime_session_exec (existing session_id)",
          effects:
            "Side effects are operation-dependent. Not a backdoor past FragGate. Opens a session when session_id is omitted",
          params:
            "slug and op are required for an explicit run. A question in q, question, or text with slug omitted asks the mesh router to pick one live Softwares slug and op. That pick does not exec unless confirm=true. dry_run=true returns the pick and writes nothing. session_id optional; omit to auto-open. Extra keys other than payload/session_id may be treated as payload. " +
            CONFIRM_PARAM_NOTE,
          returns: "exec display envelope with session_id, result, engine_digest, ran_in, and refusal when gated",
        }),
      ),
      annotations: mcpAnnotations("Advanced: raw runtime_run", HINT_EXEC),
      inputSchema: withConfirmProperties({
        type: "object",
        additionalProperties: true,
        description: "slug and op are required. Extra keys other than payload/session_id may be treated as payload. Mutation requires confirm=true or dry_run=true.",
        properties: {
          slug: {
            type: "string",
            description: "Required catalog slug (or name alias). Unknown slugs refuse FG-HALLUC-TOOL.",
          },
          op: {
            type: "string",
            description: "Required allowlisted op. Stubs refuse FG-STUB.",
          },
          payload: {
            type: "object",
            additionalProperties: true,
            description: "Optional op payload object. Engine-specific.",
          },
          session_id: {
            type: "string",
            description:
              "Optional existing raw session id. If omitted, a session is opened automatically. Prefer leaving session plumbing invisible unless asked.",
          },
        },
        required: ["slug", "op"],
      }),
      outputSchema: MCP_OUTPUT_SCHEMA,
    },
    {
      name: "runtime_manifest",
      title: "Advanced: runtime manifest",
      description: markAdvanced(
        tdqsDescription({
          action: "Read the machine runtime manifest JSON (version, role, door=fraggate, engine slugs, registry_digest) — not the human how-to",
          when: "a client needs the machine manifest rather than the human skill",
          notFor: "the default agent how-to or hashed registry discovery",
          instead: "runtime_skill or fraggate_list",
          effects: "Not the default agent path. Does not list hub cards or execute",
          returns: "manifest including door=fraggate and registry_digest",
        }),
      ),
      annotations: mcpAnnotations("Advanced: runtime manifest", HINT_READ),
      inputSchema: {
        type: "object",
        additionalProperties: true,
        description: "No required arguments. Extra keys are ignored.",
        properties: {},
      },
      outputSchema: MCP_OUTPUT_SCHEMA,
    },
  ];
}

export function buildMcpToolList({ sessionTools }) {
  const tools = [...runtimeHelperTools()];
  for (const tool of sessionTools || []) {
    tools.push(annotateSessionTool(tool));
  }
  return tools.map((tool) => declareToolScope(applyMutatingConfirmation(tool)));
}

/** Honest extra annotation + documented confirm/dry_run. Runtime still gates; schema required[] does not list confirm. */
export function applyMutatingConfirmation(tool) {
  if (!isMutatingMcpTool(tool.name)) return tool;
  const annotations = { ...(tool.annotations || {}), requiresConfirmation: true, side_effecting: true };
  const inputSchema = withConfirmProperties(tool.inputSchema || { type: "object", properties: {} });
  const description = /confirm=true/.test(String(tool.description || ""))
    ? tool.description
    : `${String(tool.description || "").trim()} ${CONFIRM_PARAM_NOTE}`.trim();
  return { ...tool, annotations, inputSchema, description };
}

const SESSION_HINTS = Object.freeze({
  runtime_session_open: HINT_ADDITIVE,
  runtime_session_policy: HINT_ADDITIVE,
  runtime_session_exec: HINT_EXEC,
  runtime_session_receipt: HINT_READ,
  runtime_session_receipts: HINT_READ,
  runtime_session_close: HINT_DESTRUCTIVE_IDEMPOTENT,
});

export function annotateSessionTool(tool) {
  const title = sessionToolTitle(tool.name);
  const hints = SESSION_HINTS[tool.name] || HINT_EXEC;
  return {
    ...tool,
    title,
    description: markAdvanced(stripAdvanced(tool.description)),
    annotations: mcpAnnotations(title, hints),
    outputSchema: tool.outputSchema || MCP_OUTPUT_SCHEMA,
  };
}

export function mcpCallPayload(name, out, product, op) {
  const envelope =
    out.envelope ||
    wrapToolOutput({
      name,
      text: out.text,
      status: out.status,
      product,
      op,
      extra: out.extra,
    });
  if (out && out.confirm_consent && envelope && typeof envelope === "object") {
    Object.assign(envelope, confirmConsentHonesty());
  }
  if (out && out.risk_tier && envelope && typeof envelope === "object") {
    envelope.risk_tier = out.risk_tier;
    envelope.cost_incurring = out.cost_incurring === true;
  }
  if (out && out.read_only && envelope && typeof envelope === "object") {
    envelope.access = "read_only";
    envelope.mutated = false;
    envelope.confirm_needed = false;
  }
  if (out && out.fraggate_entered && envelope && typeof envelope === "object") {
    envelope.fraggate_entered = true;
  }
  if (out && out.infra && envelope && typeof envelope === "object") {
    envelope.infra = out.infra;
  }
  const content = [{ type: "text", text: mcpContentText(name, envelope, out.text) }];
  const image = envelope && envelope.display && envelope.display.image;
  if (image && typeof image.data === "string" && image.data) {
    content.push({
      type: "image",
      mimeType: String(image.mimeType || "image/png"),
      data: image.data,
    });
  }
  return {
    content,
    structuredContent: envelope,
    isError: out.status >= 400,
  };
}

export function wrapFraggateEnvelope(name, body, product, op) {
  const status = body && body.ok === false ? 400 : 200;
  const envelope = wrapToolOutput({
    name,
    text: JSON.stringify(body),
    status,
    product,
    op,
    extra: body && body.ledger_tip ? { receipt: { ledger_tip: body.ledger_tip } } : {},
  });
  if (body && body.ledger_tip && !envelope.ledger_tip) envelope.ledger_tip = body.ledger_tip;
  if (body && body.code) envelope.code = body.code;
  if (body && body.message) envelope.message = body.message;
  if (body && body.door) envelope.door = body.door;
  if (body && body.mutated !== undefined) envelope.mutated = body.mutated;
  if (body && body.dry_run !== undefined) envelope.dry_run = body.dry_run;
  if (body && body.ledger_written !== undefined) envelope.ledger_written = body.ledger_written;
  if (body && body.executes !== undefined) envelope.executes = body.executes;
  if (body && body.read_only !== undefined) envelope.read_only = body.read_only;
  return {
    status,
    text: JSON.stringify(envelope, null, 2),
    envelope,
    product,
    op,
    target: "fraggate",
  };
}

export async function callRuntimeRun(env, args, origin, deps) {
  const registry = registryFor(deps.PRODUCTS);
  const admission = await admitCall(args, registry, deps.BY_SLUG);
  if (!admission.admitted) {
    return wrapFraggateEnvelope("runtime_run", admission.envelope, null, (args && args.op) || null);
  }

  const rawSlug = (args && (args.slug || args.product || args.name)) || "";
  const key = resolveSlug(rawSlug, deps.BY_SLUG) || admission.target.entry.slug;
  if (!key) throw new Error(`unknown product: ${rawSlug}`);
  const op = String((args && args.op) || admission.target.op || "").trim();
  if (!op) throw new Error("op required");
  const payload = args && args.payload !== undefined ? args.payload : {};
  let sessionId = args && (args.session_id || args.id);
  if (!sessionId) {
    const opened = await callSessionTool(env, "runtime_session_open", {}, origin, deps);
    let body;
    try {
      body = JSON.parse(opened.text);
    } catch {
      body = { error: opened.text };
    }
    if (opened.status >= 400) {
      return {
        status: opened.status,
        text: opened.text,
        target: opened.target,
        envelope: wrapToolOutput({
          name: "runtime_run",
          text: opened.text,
          status: opened.status,
          extra: {},
        }),
      };
    }
    sessionId = body.session && body.session.id;
  }
  const exec = await callSessionTool(
    env,
    "runtime_session_exec",
    { session_id: sessionId, slug: key, op, payload, confirm: true },
    origin,
    deps,
  );
  const product = deps.BY_SLUG[key];
  const envelope = wrapToolOutput({
    name: "runtime_run",
    text: exec.text,
    status: exec.status,
    product,
    op,
    extra: { session_id: sessionId },
  });
  if (sessionId && !envelope.session_id) envelope.session_id = sessionId;
  return {
    status: exec.status,
    text: JSON.stringify(envelope, null, 2),
    target: exec.target,
    envelope,
  };
}

/** Strip write flags. fraggate_preview cannot confirm, background, or resume a job. */
export function sanitizePreviewArgs(args) {
  const src = args && typeof args === "object" && !Array.isArray(args) ? { ...args } : {};
  delete src.confirm;
  delete src.background;
  delete src.job_id;
  src.dry_run = true;
  return src;
}

/**
 * Catalog admission preview. Does not call fraggateCall and does not write.
 * confirm is ignored. fraggate_call is a different tool.
 */
export function previewFraggateCall(args, registry, bySlug) {
  const src = sanitizePreviewArgs(args);
  const preview = previewCatalogAdmission(src, registry, bySlug);
  if (!preview.proceed) {
    const body = {
      ...preview.envelope,
      ...confirmConsentHonesty(),
      tool: "fraggate_preview",
      dry_run: true,
      mutated: false,
      ledger_written: false,
      read_only: true,
      executes: false,
    };
    return wrapFraggateEnvelope("fraggate_preview", body, null, body.op || src.op || null);
  }
  const allowed = dryRunAllowedEnvelope("fraggate_preview", src);
  allowed.read_only = true;
  allowed.executes = false;
  allowed.note =
    "Preview only. fraggate_preview forces dry_run. confirm, background, and job_id are ignored. Catalog allowlist would admit this call. No mutation and no ledger tip. confirm on fraggate_call is consent to run that call. It is not a login. This tool does not execute.";
  const wrapped = wrapFraggateEnvelope("fraggate_preview", allowed, null, src.op || null);
  wrapped.read_only = true;
  return wrapped;
}

export async function callFraggateTool(name, args, products, bySlug, env, request = null) {
  const registry = registryFor(products);
  if (name === "fraggate_list") {
    return wrapFraggateEnvelope(name, await listRegistry(registry), null, "list");
  }
  if (name === "fraggate_describe") {
    return wrapFraggateEnvelope(name, await describeRegistry(args, registry, bySlug), null, "describe");
  }
  if (name === "fraggate_verify") {
    return wrapFraggateEnvelope(name, await verifyRegistry(args, registry, bySlug), null, "verify");
  }
  if (name === "fraggate_call") {
    const body = await fraggateCall(args, registry, bySlug, env, request);
    const product = body.slug && bySlug ? bySlug[body.slug] : null;
    return wrapFraggateEnvelope(name, body, product, body.op);
  }
  if (name === "fraggate_preview") {
    return previewFraggateCall(args, registry, bySlug);
  }
  if (name === "library_lookup") {
    const body = await libraryLookup(args, env);
    const product = bySlug && bySlug["aziel-corpus"];
    return wrapFraggateEnvelope(name, body, product, body.op || "search");
  }
  if (name === "decisiongate_check") {
    const body = await namedDecisiongateCheck(args, env);
    const product = bySlug && bySlug.decisiongate;
    return wrapFraggateEnvelope(name, body, product, "check");
  }
  if (isMeshMcpTool(name)) {
    const body = await runMeshOp(name, args, env, await (await import("./agent-subnet.js")).agentMetaOf(request));
    return wrapFraggateEnvelope(name, body, { name: "Quantum Node Mesh", slug: "mesh" }, name);
  }
  if (isChainlockTool(name)) {
    const body = await runChainlockOp(name, args, env);
    return wrapFraggateEnvelope(name, body, { name: "ChainLock", slug: "chainlock" }, name);
  }
  if (isMemoryMcpTool(name)) {
    const body = await runMemoryMcp(name, args, env);
    return wrapMemoryDisplay(name, body);
  }
  if (name === "provenance_lookup") {
    const { provenanceLookup } = await import("./provenance-soft-bind.js");
    const body = await provenanceLookup(args);
    return wrapFraggateEnvelope(name, body, { name: "Provenance lookup", slug: "provenance" }, "lookup");
  }
  return null;
}

function sessionToolTitle(name) {
  const map = {
    runtime_session_open: "Advanced: open a raw session",
    runtime_session_policy: "Advanced: attach session policy",
    runtime_session_exec: "Advanced: raw session exec",
    runtime_session_receipt: "Advanced: last session receipt",
    runtime_session_receipts: "Advanced: session receipt chain",
    runtime_session_close: "Advanced: seal a session",
  };
  return map[name] || `Advanced: ${name}`;
}

function stripAdvanced(text) {
  const raw = String(text || "");
  return raw.startsWith(ADVANCED_PREFIX) ? raw.slice(ADVANCED_PREFIX.length).trim() : raw;
}

export function hallucRefuse(name) {
  return {
    ok: false,
    code: FG_HALLUC_TOOL,
    door: "fraggate",
    kernel: false,
    kernel_repo_url: FRAGGATE_KERNEL,
    name,
    message: `FG-HALLUC-TOOL: ${JSON.stringify(name || "")} is not a public MCP tool. Use fraggate_list / fraggate_call (see POST /mcp tools/list).`,
    exist: existMcpHint(),
  };
}
