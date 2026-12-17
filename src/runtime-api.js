/**
 * Aziel Eliab Runtime — catalog + pull + proxy + session + in-process engines.
 * 1.1.0 was catalog+proxy that called itself a runtime.
 * 1.2.0 was a session/receipt runtime (exec still proxied).
 * 1.3.0 ran vendored engines inside this isolate for listed slugs.
 * 1.4.0 vendors a true engine for every catalog Software slug.
 * 1.4.1 adds production gates (ready, HEAD, no-store, receipt cap, TTL, rate limits, optional token).
 * 1.5.0 was the agent-native cut: display envelopes, flat product-verb MCP, runtime_run façade.
 * 1.6.0 is the FragGate door: hashed registry, thin tools/list, DecisionGATE before exec.
 * 1.6.1 lists every major OpenAPI / MCP / HTTP client (not only ChatGPT / Grok / Venice).
 * 1.6.2 widens the public FragGate LIVE_OPS door to sensible advisory engines.
 * 1.6.3 adds KV-backed API use trackers (GET /v1/uses). Distinct from download KV.
 * 1.6.4 adds PeaceLock (PL-WP-0.1) as a true in-process engine.
 * 1.6.11 adds a durable FragGate UI-op alias map (Worker button names → catalog ops) and names EmbryoLock as a stub / local-not-hosted registry entry (not a catalog engine).
 * 1.6.10 sets AZBrowser and AZNet catalog one_line to separate software (not engine).
 * 1.6.9 frames AZHub and AZInterface as sibling softwares under the same FragGate door.
 * 1.6.8 adds AZHub and AZInterface as two separate softwares under the same FragGate door (AIH-WP-1.0).
 * 1.6.7 adds AZNet (AZN-WP-0.1) as a FragGate-live engine (silent verification side-net).
 * 1.6.6 adds AZBrowser (AZB-1.0) as a FragGate-live engine (Lamb Lens ethical research browser). AZNet is a separate product.
 * 1.6.5 adds AZMail (APP 1.0) as a FragGate-live engine (mesh default off).
 * Public identity: Aziel Eliab only. Forks welcome. Do not invent DOIs.
 * SPDX-License-Identifier: Apache-2.0
 */
import { catalogSetsFromParts } from "./catalog-sets.js";
import { CATALOG_ALIASES, CATALOG_EXTRAS_NOTE, catalogExtraCards, FRAGGATE_GITHUB, fraggateHubCard } from "./catalog-meta.js";
import { WORKER_ONLY_TAB_SLUGS } from "./domain-map.js";
import { honestyFields, trueEngineSlugs } from "./engines/registry.js";
import { FRAGGATE_KERNEL, FRAGGATE_KERNEL_VERSION } from "./fraggate/codes.js";
import { LIVE_OPS, buildRegistry } from "./fraggate/registry.js";
import {
  RATE_EXEC_PER_MIN,
  RATE_OPEN_PER_MIN,
  RECEIPT_CAP,
  SESSION_TTL_MS,
  authorityTokenLabel,
} from "./production.js";
import { citeCompatibleFields, skillCompatibleSection } from "./ai-clients.js";
import { auditsSkillMarkdown, designsSkillMarkdown, discoveryHostFields, sisterProductCiteField } from "./seo.js";
import { dualSurfaceAgentHowTo, semanticBridgeSkillMarkdown } from "./semantic-bridge.js";
import { websiteDesignsField, websiteDesignsSkillMarkdown } from "./website-designs.js";
import { COLD_MULTI_SHELF, shelvesSkillMarkdown } from "./cold-multi-shelf.js";
import { BAN_SURVIVAL, survivalSkillMarkdown } from "./ban-survival.js";
import { resolveCallingName, rewriteLiveCallingDisplay } from "./calling-name.js";
import { LOCKED_STRIP } from "./azpipe.js";
import { commandPromptsBlock } from "./command-prompts.js";
import { CAP7_PLANE_BOUNDARY, CAP7_PUBLIC_WORKER_LIVE } from "./engines/miragegrid/cap7-public.js";

export const RUNTIME_VERSION = "2.0.0-rc1";
export const RUNTIME_ROLE = "engine-runtime";
export const RUNTIME_LAYER = "catalog+pull+proxy+session+in-process-engines+fraggate";

export const VERSION_HISTORY = [
  { version: "2.0.0-rc1", status: "current", note: "Certification-point freeze (not a feature dump). Additive SpectralLock vendor sync after spectrallock#16 (0.3.1, 92fcc3b031b3c6e1bf398d4263092e20d9bad3c5): vendored overlay.js byte-for-byte; wheel paint plane separate from the spectral triad; FragGate LIVE_OPS add pigment and restore-pigment (listPigment / pigmentFromB64); restore lost pigment LIVE under SpectralLock and refuses SL-PIGMENT-GONE when evidence is gone; overlay/inject/unredact keep pigment_recovery false; AMOE is not a live product; unredact/recover/handwriting stay off the FragGate door; catalog version 0.3.1; rehashed engine_digest 16281860ab0787f2485ea2530fbbcecf968009da3ae1c4f2b6e689a15a9ad586 (azbot 7e0843602e8bfed071ab1a20aad32d6f22f8330be3526e29c29ffcfb16892b89). Additive SpectralLock vendor sync after spectrallock#13: leftover-bytes unredact + deep PDF revision_graph + per-revision copies + universal recover (SL-RECOVER-*; 7z/HEIC/HEIF SLOT) + handwriting (not ESDA/court cert; hosted JPEG SLOT) vendored in overlay.js from 4af8fcb5f8af57a627db1b1dbfe1b631240a6067; leftover recover is honest (object id/offset/stream); opaque refuse SL-UNREDACT-OPAQUE; never OCR-from-black-box; eleven LIVE modes + inject unchanged; rehashed engine_digest f4aea0fb891fe107fb4699d7e3692d65023d303e2508421d98711db7aad64149; LIVE_OPS/stubs unchanged (no invented FragGate unredact/recover/handwriting door; product Worker /v1/unredact /v1/recover /v1/handwriting). Additive SpectralLock vendor sync after spectrallock#12: leftover-bytes unredact (locate/lift/recover/refuse) vendored in overlay.js from 319b2003221064a5f56e222869c2fb1437a4a1b6; leftover recover is honest (object id/offset/stream); opaque refuse SL-UNREDACT-OPAQUE; never OCR-from-black-box; eleven LIVE modes + inject unchanged; rehashed engine_digest 3427dbcf2932b6bf4c6cf80735efd171b75519066e013db6d0df275c65989fb4; LIVE_OPS/stubs unchanged (no invented FragGate unredact door). Additive SpectralLock vendor sync after spectrallock#11: inject true|false (ON = false-color membership paint, not recovered pigment; OFF = gray of same gate; zero ignores) plus tazel_inband_pct/vyrn_inband_pct; eleven LIVE modes unchanged; rehashed engine_digest c66231df1acd91306c0a7318950794cdc565af3752ef969fa41591191750062e; LIVE_OPS/stubs unchanged; inject-ON/UV/balance-lemon-indent honesty. Additive SpectralLock vendor sync after spectrallock#10: eleven LIVE modes (adds candle/indent/lemon) and rehashed engine_digest fd93f811c01ecff930d0edc8efac1baf96c96484c925b6aae62b1ed80c6119e7; LIVE_OPS/stubs unchanged; 256px preview honesty. Additive QNM-CHANNEL-PLANE-1.0 cite + AZNet functional pairing + AZVPN auto-bind: GET /v1/mesh channel_plane wifi/bluetooth/rf/photon ON (local qnm-node) and vpn/public_vpn/tunnel_concentrator true with default_vpn_backend azvpn auto_use true (GET cites only). AZNet pair_status reports order/token pair with AZBrowser (pairing ≠ tunnel; public VPN auto-binds AZVPN). No MCP tool add/remove. Additive AZCL-FOLD-TIP-1.0: FoldLock-packed library tip (index cite + sample MASTER + About Aziel); FragGate foldlock/pack-verify + aziel-corpus/tip-pack; full_library_in_process false. Additive AZRT-WORKER-LAUNCH-1.0: every Worker launch includes product-specific #hashtag parts plus the shared About Aziel + FoldLock corpus tip (docs/WORKER-LAUNCH.md). No MCP tool add/remove. Sentinel pass2 MCP honesty: preferred protocolVersion 2025-11-25 (still accepts 2025-06-18 and 2025-03-26); invalid protocol HTTP 400; Mcp-Session-Id echo; DELETE /mcp teardown (reuse 404); mutating MCP tools require confirm=true or dry_run=true (HTTP FragGate call unchanged). Public contract frozen under docs/2.0/: FragGate list→describe→call, MCP tool names, OpenAPI parity, health/version, engine_digest, live/stub/proxy-fallback. Compatibility policy, receipt schema, refusal contract, breaking-change policy. Clean-room reproducibility + external adversarial pack for independent reviewers (self-test ≠ third-party lab). Gate 4 includes Glama TDQS 5.0 tools/list metadata (descriptions/params/annotations; no rename; no behavior change) plus existing glama.json/GitHub topics. Read-only QNM suite-presence is ON by default; POST /v1/mesh/disable refuses MESH-DISABLE-REFUSED. Additive ACT-RECEIPT-1.0 fabric: after FragGate list/call, POST /mcp, and significant POST /v1/*, POST corpus /v1/receipts/append with x-aziel-receipt when RECEIPT_APPEND_TOKEN is set (fail-open; public chain on corpus /receipts; not a Softwares-tab product). Additive NO-LIE-NO-REWRITE-1.0 law (companion under CROSS-NETWORK-SURVIVAL-1.0; does not replace the machine tip): receipts that still hash; copies not all on one tunnel; no rewrite key; the network is never allowed to lie even to self-preserve (docs/designs/NO-LIE-NO-REWRITE-1.0.md; GET /v1/mesh cites no_lie / no_rewrite). Additive COLD-MULTI-SHELF-1.0 cite (GET /shelves) matches live corpus#96 /shelves honesty: Plane A = 5 published surfaces / 2 family radii / 1 independent live; Plane B Codeberg + archive.org PASS still SLOT (https://archive.org/details/aziel-lockset-tip + https://archive.org/details/aziel-lockset-tip_202609, same blast_radius); Framagit URL null Zenodo tip-pack SLOT (zenodo_live:false; CNS-ZENODO-NOT-LIVE); doi null; Plane C USB SLOT. Remain-Off-by-Design items stay off. FragGate remains THE single door. Additive REDLINE-2026-09-14: public-door map; refuse anonymous mutate; operator token header-only; Growth-ON Allow (no GPTBot Disallow); Cloudflare TLS cite (no client-side crypto claim); Cap-7 design_of hub_designs + resolves_to_hub false; attack sims refuse. Architecture-fit placements zkattest / mmconsensus / toolbench are in-runtime engines behind FragGate (isolation 33 unchanged; no new MCP tool; see docs/2.0/ARCHITECTURE-FIT-FIVE.md). OPERATOR LAW: public live_nodes is mesh size (active + inactive, not isolated); {slug}-worker roster is software_nodes and must not be used alone as that pill; downloads are not live. Crawler abstract stays lead copy. Identity Aziel Eliab only." },
  { version: "1.9.3", status: "superseded", note: "Close remaining AZRT-1.9-GAPS-CLOSE items: isolate-native AZ-OS session_open/status/close (prefab ethics VFS; exec/shell/lattice stay refuse); isolate-safe Ask Jeeves over sample MASTER / CORPUS_D1 records (refuse secrets/triad-tamper; Jesus-image-only on devil-not-real; no AZAI blend); binding-gated media-run when env.AI is present (hash-chained Whisper/vision; no fake OCR). Independent validation path: docs/audit/INDEPENDENT-VALIDATION.md + Actions validate.yml attestation (not a third-party lab). Remain-Off-by-Design items stay off. Crawler abstract stays lead copy. Identity Aziel Eliab only." },
  { version: "1.9.2", status: "superseded", note: "Bind Workers Browser Rendering (BROWSER) and live D1 MASTER (CORPUS_D1 → aziel-digital-library). searchD1 queries production records (not master). Workers AI (AI) bound for Whisper/OCR honesty. Sample MASTER remains the unbound fallback. Chromium product UI is not claimed; Tor/phoenix stay refuse. Remain-Off-by-Design items stay off. Crawler abstract stays lead copy. Identity Aziel Eliab only." },
  { version: "1.9.1", status: "superseded", note: "AZRT-1.9-GAPS-CLOSE: convert isolate-safe corpus review/score/verify-backfill/verify-geo/document-chain/import_export to in-process; Whisper/OCR stay Workers-AI-gated (native only when AI is bound). Named proxy inventory shrinks (jeeves/transcribe/ocr/media-run remain). AZBrowser sandbox_status/sandbox_render report Workers Browser Rendering honestly — Chromium stays DEFERRED unless bound; Tor/phoenix refuse. AZMail transport_status: public MTA stays NOT IMPLEMENTED; no public send. Wave 2–3 health/skill/doctor richness. Adversarial repo self-check + GitHub Actions npm test on PR/main. Consumer MCP/OpenAPI examples. Project health engine_digest onto each /v1/software card. Live Nodes live_nodes counts Softwares *-worker only (mesh_* ephemeral split). Catalog EmbryoLock 1.2.0 matches product Worker health. Catalog git_sha from deploy --var or stamped build-meta. Flutter mobile/ remains not vendored. Remain-Off-by-Design items stay off. Crawler abstract stays lead copy. Identity Aziel Eliab only." },
  { version: "1.9.0", status: "superseded", note: "AZRT-1.9-CLOSE-1.0: public-safe LIVE_OPS promotions (CodeLock gate-status, VibeLock detect, GlossaFilter peers, AZBot example, AZ-OS invite/principles, AZAI models metadata). ShadowLock hook (not OS hook). MirageGrid verify-receipt/nodes (no hop). AzielTether tip/dual-chain/reconcile/pulse/peer-preview (no VPN). AZMail isolate mailbox (notice_post/mail_post/inbox_pull; no SMTP). AZChat LIVE+bound (handles/rooms/bus; mesh default off; not AZMail). Isolate hash object store for TrajectoryLock media + WhistleLock files (no CDN; send/mail/release refuse). OpenAPI /p/{slug}/{op} proxy-path parity. Corpus native-vs-proxy labels. Named fallback inventory. Chromium stays NOT IMPLEMENTED. Remain-Off-by-Design items stay off. Crawler abstract stays lead copy (1.7.11). Identity Aziel Eliab only." },
  { version: "1.7.11", status: "superseded", note: "SEO clarity: crawler surfaces (homepage meta/JSON-LD, /llms.txt, /cite.json, /about) lead with the Aziel Runtime definition — node-meshed MCP Softwares suite for digital forensics and auditing; not an API aggregator. Changelog stays below the abstract. FragGate remains THE single door. GET /v1/mesh never enables. Identity Aziel Eliab only." },
  { version: "1.7.10", status: "superseded", note: "QNM Live Nodes durable fan-out: suite-presence is operator-enabled. GET /v1/mesh never enables. While enabled, cron (*/2 * * * *) or request-path joins/heartbeats every live Softwares product Worker (node_id {slug}-worker, no '|'; TTL 5 min). Product Workers proxy /v1/mesh/* via AZIEL_RUNTIME. Not a login mesh. Not Node Gate. Not QNM-S. Remain-Off-by-Design items stay off. Identity Aziel Eliab only." },
  { version: "1.7.9", status: "superseded", note: "AZCoherence catalog + engine cross_map / peers: azclce (peer scorer), AKM-TRIAD (fabric neighbor — not merged), AZInterface (human UI), Softwares hubs (azieleliab.com, azielcorpuslibrary.net, godlock.uk), product Worker URL. azclce reciprocates. Domain stays null (scoring-review placement; same pattern as decisiongate/forgereceipts). LIVE_OPS health/skill/doctor/verify and azbot toolkit cite azcoherence. Remain-Off-by-Design items stay off. Identity Aziel Eliab only." },
  { version: "1.7.8", status: "superseded", note: "EmbryoLock is a true in-process engine (engine_digest) in Vault/Custody with ARK. LIVE_OPS health/skill/doctor/verify-hash/policy/limitation cite the AzielEliab/EmbryoLock Stealth+ v1.1 contract. Wipe/scorch/unlock-after-fail stay FG-STUB on the public mesh (Never execute on the public mesh). Catalog status live-with-local-destructive-boundary. Softwares worker_home https://embryolock-download-tracker.vibelock.workers.dev/. AZChat stays name-only stub. 1.7.7 AZCoherence remains. Remain-Off-by-Design items stay off. Identity Aziel Eliab only." },
  { version: "1.7.7", status: "superseded", note: "AZCoherence (AZC-0.1) lands as a true in-process FragGate Softwares engine and Softwares-tab Plain card (slug azcoherence). Second-pass triad coherence reviewer: primary vs alternate → PASS/FLAG/NEUTRALIZE/REFUSE. LIVE_OPS health/skill/doctor/verify/review_triad/alternate_score/coherence_check/neutralize_hallucination. Placement scoring-review (Language/AZ-CLCE adjacent); not a 34th MASTER-33 isolation software; not AKM-TRIAD fabric. Product cite https://github.com/AzielEliab/AZCoherence. Never invents evidence. Confidence ≠ truth. Remain-Off-by-Design items stay off. Identity Aziel Eliab only." },
  { version: "1.7.6", status: "superseded", note: "4DMap LIVE_OPS sync with product 0.2.0: pin/span/stack/gap/fork/walk/lens/class/cohort/absence/cap/join/list/example plus frame_status, axis_describe, walk_trace, card_export, card_import, verify_chain, neighbor_cite. Catalog version 0.2.0. Stubs stay truth_score/lumen_panel/invent_mark/backdate_class. layer=inspection_frame; domains_are_doors:false; FragGate remains THE single door. engine_digest is the runtime isolate artifact; GitBaby deploys. Identity Aziel Eliab only." },
  { version: "1.7.5", status: "superseded", note: "Softwares capability wave 1: enrich health/skill (axes/neighbors/ops table) and add domain-true doctor/verify/import_export (or window/gates/schema/targets) on decisiongate, forgereceipts, temporallock, staticclock, chronolock, trajectorylock, spectrallock. Catalog one_line capability-forward. LIVE_OPS + catalog ops + engine *_OPS agree. Suite checklist at docs/audit/SUITE-CAPABILITY-CHECKLIST.md. AKM-TRIAD-1.0 stays LIVE fabric (POST /v1/memory/*, MCP memory_*; not Softwares-tab). 4DMap 1.7.4 inspection-frame ops stay. EmbryoLock/AZChat stay stubs. Identity Aziel Eliab only." },
  { version: "1.7.4", status: "superseded", note: "4DMap in-process capability bump (4DM-WP-1.0): LIVE_OPS add frame_status, axis_describe, walk_trace, card_export, card_import, verify_chain, neighbor_cite. Stubs stay truth_score/lumen_panel/invent_mark/backdate_class. layer=inspection_frame; domains_are_doors:false; FragGate remains THE single door. Product 4dmap is still 0.1.0 on main — after product 0.2.0 deploys, recompute and sync engine_digest / catalog version. Identity Aziel Eliab only." },
  { version: "1.7.3", status: "superseded", note: "Audit WARN copy/hint: refuse exist.mcp lists the live MCP tool set and points at POST /mcp tools/list (not the thin 7-tool door alone). Public FragGate call stays open; session mutate requires token when REQUIRE_TOKEN=1 and RUNTIME_TOKEN is set. 4DMap Softwares copy is inspection frame / not an extra door (domains_are_doors:false). GET /v1/software count_note explains Softwares-tab placements (azinterface / decisiongate / forgereceipts) vs isolation software_count=33. OpenAPI lists POST /mcp. Identity Aziel Eliab only." },
  { version: "1.7.2", status: "superseded", note: "GET /v1/azpipe/arch (and POST) cites the locked MASTER-33 AZPIPE arch/strip — same payload FragGate already exposes as pipeline / pipeline_strip (v, magic, locked, master, lambgate, fraggate_single_door, roseclock, hop list, 11 domains / 33 softwares). Cite/read surface only. Not a Softwares-tab door. Not a FragGate slug. Identity Aziel Eliab only." },
  { version: "1.7.1", status: "superseded", note: "AKM-TRIAD-1.0: Adaptive Knowledge Recollection, Bayesian Calibration & 3-of-4 Triad Selection. ChainLock remains the hash-linked, append-only learn/recall ledger; the adaptive index is derived and rebuildable. Memory APIs behind FragGate (POST /v1/memory/observe|resolve|calibrate|recall, GET /v1/memory/{id}[+history|+calibration], POST /v1/memory/rebuild-index operator/local only). MCP memory_*. Not a Softwares-tab product. Posterior ≠ truth. No rollback. Identity Aziel Eliab only." },
  { version: "1.7.0", status: "superseded", note: "MASTER-33: FragGate is THE single door. Locked strip Human → AZInterface → PUBLIC/UI/AGENT/API → FragGate → Lamb Lens → SweepGate → Sentinel → Provenance/Input Packet → ChainLock-IN → DecisionGATE → AZPIPE → Internal Domain Layer → optional ASE → RoseClock (forward-only; StaticClock/VECTOR as needed) → TemporalLock → ChainLock-OUT → ForgeReceipts → Return. Lamb Lens is fabric ethics after FragGate (not Softwares-tab, not a second door). 11 domains / 33 softwares are isolation labels. AZChat name-only stub. ASE/VECTOR cite+refuse until armed. Overrides MASTER-ARCHITECTURE-2.0 §4.2. Keeps all 1.6.15 live fabric. No ZD30. No rollback. Identity Aziel Eliab only." },
  { version: "1.6.15", status: "superseded", note: "Lock the suite pipeline hop order (SUITE-PIPE-1.6.15): PUBLIC/UI/Agents → FragGate → SweepGate → ChainLock-IN → DecisionGATE → AZPIPE → Domain Doors (4DMap inspection) → TemporalLock → StaticClock → ChainLock-OUT → Response/Receipt. Outbound reverses sensibly. FragGate call runs DecisionGATE AFTER ChainLock-IN and BEFORE domain exec. ChainLock-IN stamps inbound; ChainLock-OUT stamps outbound receipts. TemporalLock + StaticClock are advisory envelope stamps (existing engines). 4DMap remains the Domain Door inspection frame — not a sequential gate. FoldLock fld3-wire stays internal to AZPIPE. LambGate is not a hop. Illegal reorder is refused. Identity Aziel Eliab only. 34 catalog slugs. 1.6.14 remains the 4DMap engine add." },
  { version: "1.6.14", status: "superseded", note: "Add 4DMap (4DM-WP-1.0) as a true in-process engine: four-axis inspection frame T/Δ/Γ/Π. Domain Door / inspection layer after AZPIPE routes to isolated engines — not a sequential gate. LIVE_OPS health/skill/card_new/card_pin/card_span/card_join/card_walk/card_list/verify_hash. truth_score/lumen_panel/invent_mark/backdate_class stay STUB_OPS. Plain A–Z. worker_home https://4dmap-download-tracker.vibelock.workers.dev/. mesh.enabled_default false; qns_cd pointer like peers. FragGate claims cite join types. ChainLock may stamp walks. Neighbors TemporalLock/StaticClock/ChronoLock/TrajectoryLock/SpectralLock. 34 catalog slugs. EmbryoLock stays stub. GET /v1/mesh never enables. RL packed catalog stays 0-KV hot path. 1.6.13 remains the QNM suite rollup." },
  { version: "1.6.13", status: "superseded", note: "QNM-BUILD-1.0 suite rollup (companion to AIH-WP-1.1): GET /v1/mesh + /status expose live/locked/isolated counts only (no QNM-S, no leaderboard). GET never enables extra radios. Keep join/heartbeat/leave/nodes + optional hash-only broadcast (never a publish path). Not a login mesh; not Node Gate/IP panel; not login-recovery; not upload proxy. Full node process is local qnm-node/ (boot/chain/apg/bearers/outbox/phoenix/score/memorial/tethers); anon-broadcast is that process's sibling loopback module only. FragGate slug=mesh + MCP mesh_*. Current law (2.0.0-rc1): read-only suite-presence ON by default; POST /v1/mesh/disable refuses. AZMail mesh_* stays product-local. docs/NODE_MESH.md. 1.6.12 remains the live catalog + client update foundation." },
  { version: "1.6.12", status: "superseded", note: "Authoritative GET /v1/software (also GET /v1/fraggate/software) for hubs/clients: every product plus EmbryoLock stub, sorted Plain A–Z → Gate A–Z → Lock A–Z (Clock ≠ Lock). Client update check GET /v1/update/check?slug=&version= and GET /v1/update/manifest. GitHub Action auto-deploy on main. SEO/MCP point agents at FragGate → /v1/software → /mcp (list→describe→call). Sibling software under one FragGate door — never separate FragGate engines. 33 catalog slugs + EmbryoLock stub. 1.6.11 remains UI-op aliases." },
  { version: "1.6.11", status: "superseded", note: "Durable FragGate op alias map so Worker UI button names agents copy (azhub list_modules/place, azinterface genesis_boot/hold, azbrowser airlock/home, azmail classify, aznet doctor/pair, peacelock doctor) resolve to catalog LIVE_OPS and forward to the real engine method. Aliases appear in list/describe live_ops. EmbryoLock is a named stub / local-not-hosted registry entry (name only; not a hosted Worker; not a FragGate engine). 33 catalog slugs. 1.6.10 remains AZBrowser/AZNet one_line framing." },
  { version: "1.6.10", status: "superseded", note: "AZBrowser one_line: AZNet is a separate software (not engine). AZNet one_line: Separate software; functional-order pair. Same FragGate door. Two catalog slugs stay. 33 catalog slugs. 1.6.9 remains the broader separate-software framing." },
  { version: "1.6.9", status: "superseded", note: "Frame AZHub, AZInterface, AZBrowser, and AZNet as separate softwares under the same FragGate door. Catalog one_line / description / skill / README corrected. Four catalog slugs stay. 33 catalog slugs. 1.6.8 remains the Hub/Interface product add." },
  { version: "1.6.8", status: "superseded", note: "Add AZHub and AZInterface as two separate softwares under the same FragGate door (AIH-WP-1.0). AZHub is a Blank Key / neutral spatial container (LIVE_OPS region_list/place_module/remove_module/tether_*/blank_key_status). AZInterface is a custodial operating environment (LIVE_OPS genesis_status/site_state_*/integrity_check/witness_list/page_cycle_status). Page cycles are pre-locked: OFF/integrity/ON/FULL SHUTDOWN/MEMORIAL. Hub refuses auto-unlock and completeness events. Never one combined product. Not nested in AZBrowser or AZNet. scorch_remote/auto_unlock/ranking/completeness_detect stay STUB_OPS. Reached only via POST /v1/fraggate/call { slug: \"azhub\", op } or { slug: \"azinterface\", op }. DecisionGATE / FragGate ledger still apply. 33 catalog slugs. 1.6.7 remains AZNet." },
  { version: "1.6.7", status: "superseded", note: "Add AZNet (AZN-WP-0.1) as a separate FragGate-live product (own Worker aznet-download-tracker, own UI): silent verification side-net (hash stamps, custodian garden of hash refs, memorial ledger, integrity refuse/isolate). Never hosts payloads. Pairing with AZBrowser is functional order only — pair_token AND pair_flag required for garden/stamp/memorial ops. Do not merge UIs. LIVE_OPS health/pair_status/garden_list/stamp/verify_hash/memorial_list/memorial_append/receipt_verify/skill. payload_host/serve_content_for_peer/analytics/ranking/repair_integrity_bypass/interface/lumen/hub stay STUB_OPS. StaticClock stamps + TemporalLock-style receipt fields. 31 catalog slugs. 1.6.6 remains AZBrowser." },
  { version: "1.6.6", status: "superseded", note: "Add AZBrowser (AZB-1.0) as a FragGate-live engine: Lamb Lens ethical research browser (ethical search + advisory navigate). Cite; refuse harmful harvest; never invent visit results. Not Chromium. LIVE_OPS ethical_search/lamb_lens_search/navigate/airlock_ingest/tab_open/tab_list/receipt_list/verify/receipt_verify. tor_exit/phoenix_wipe/chromium/unrestricted proxy stay STUB_OPS. MCP fraggate_list/fraggate_call and Worker UI buttons share LIVE_OPS.azbrowser. Reached only via POST /v1/fraggate/call { slug: \"azbrowser\", op }. AZNet is separate software (same FragGate door; 1.6.7) — pairing is order/token only, not a shared Phase-1 UI. DecisionGATE / FragGate ledger still apply. 30 catalog slugs. 1.6.5 remains AZMail." },
  { version: "1.6.5", status: "superseded", note: "Add AZMail (APP 1.0) as a FragGate-live engine: anonymous MCP mesh (default off) + advisory airlock. Not a full internet MTA. LIVE_OPS airlock_classify/scrub/trust_score/mesh_*/keyword_alert_*. SMTP/deanonymize/harvest stay STUB_OPS. Reached only via POST /v1/fraggate/call { slug: \"azmail\", op } (host /runtime proxies that door). DecisionGATE / FragGate ledger still apply. 29 catalog slugs. 1.6.4 remains PeaceLock." },
  { version: "1.6.4", status: "superseded", note: "Add PeaceLock (PL-WP-0.1) as a true in-process engine: chosen silence / chosen inaction receipts, hash-chained lattice, HARD_DUTY refuse, ABSENT transcript/counterfactual/motive. FragGate LIVE_OPS open/seal/break/show/verify/stamp/upload_envelope. 28 catalog slugs. 1.6.3 remains KV-backed API use trackers (GET /v1/uses)." },
  { version: "1.6.3", status: "superseded", note: "KV-backed API use trackers and ring log (GET /v1/uses, alias GET /v1/stats). Binding USES. Counts host/method/path/op/day for API traffic across origin and same-origin /runtime doors. Skips health/ready/uses and static SEO. No Authorization, tokens, bodies, or PII. FragGate ledger and session receipts unchanged. Distinct from product download-trackers." },
  { version: "1.6.2", status: "superseded", note: "Widen FragGate public LIVE_OPS to every catalog Software product that makes sense on a public agent door (advisory / score / classify / gate / search / preview / render / verify / hash / receipt / game / overlay / route / status). VeilLock stays local_only. Stub verbs still refuse. MCP tools/list stays the thin FragGate surface. 1.6.1 remains the full AI client list." },
  { version: "1.6.1", status: "superseded", note: "Full compatible AI client list in skill, Worker UI, OpenAPI, llms.txt, and cite.json (ChatGPT, Grok, Venice, Claude, Cursor, Glama, Perplexity, Copilot, Gemini, Mistral, Meta AI, Apple Intelligence, Amazon Q, DuckAssist, You.com, Cohere, plus other MCP/OpenAPI-capable assistants). 1.6.0 remains the FragGate door cut." },
  { version: "1.6.0", status: "superseded", note: "FragGate door cut: hashed registry, thin MCP tools/list (discover / route / refuse), DecisionGATE before exec, ask/refuse ledger. 1.5.0 was agent-native flat {slug}_{op} tools." },
  { version: "1.5.0", status: "superseded", note: "agent-native cut: display-ready MCP envelopes, product-verb tool descriptions, session/health/manifest marked advanced/internal, runtime_run auto-session façade (true in-process exec)" },
  { version: "1.4.1", status: "superseded", note: "production gates: GET /v1/ready, HEAD + version/role headers, no-store authority JSON, receipt cap 64, session TTL 6h, per-IP rate limits, optional RUNTIME_TOKEN on session mutate" },
  { version: "1.4.0", status: "superseded", note: "every catalog Software slug is a true in-process engine; binding-only ops stay per-op proxy_fallback" },
  { version: "1.3.0", status: "superseded", note: "true engine runtime for listed portable slugs only" },
  { version: "1.2.0", status: "superseded", note: "session-runtime: open → policy → exec → receipt → close; exec still proxied" },
  { version: "1.1.0", status: "superseded", note: "catalog + pull + proxy that called itself a runtime" },
];

/** Single source of truth for health + runtime.json + ready — never diverge. */
export function authoritySnapshot(productSlugs, env = {}) {
  const honesty = honestyFields(productSlugs || []);
  const calling = resolveCallingName(env);
  return {
    ok: true,
    product: calling.calling_slug,
    name: calling.calling_name,
    title: calling.calling_name,
    author: "Aziel Eliab",
    identity: "Aziel Eliab",
    version: RUNTIME_VERSION,
    role: RUNTIME_ROLE,
    layer: RUNTIME_LAYER,
    true_engine_runtime: honesty.true_engine_runtime,
    true_engine_slugs: honesty.true_engine_slugs,
    engine_slugs: honesty.engine_slugs,
    proxy_fallback_slugs: honesty.proxy_fallback_slugs,
    proxy_fallback_ops: honesty.proxy_fallback_ops,
    proxy_is_not_exec: true,
    isolate_is_the_jail: honesty.isolate_is_the_jail,
    receipt_cap: RECEIPT_CAP,
    session_ttl_ms: SESSION_TTL_MS,
    rate_open_per_minute: RATE_OPEN_PER_MIN,
    rate_exec_per_minute: RATE_EXEC_PER_MIN,
    token: authorityTokenLabel(env),
    door: "fraggate",
    authority: {
      health: "GET /v1/health",
      ready: "GET /v1/ready",
      runtime_json: "GET /v1/runtime.json",
      note: "version/role/engine_slugs on health, ready, and runtime.json are the same snapshot. Historical notes live under version_history only — never read those keys as the current version.",
    },
  };
}
export const SKILL_INLINE_MAX = 24_000;
export const SKILL_TTL_MS = 10 * 60 * 1000;
export const DEFAULT_UA = "Mozilla/5.0";

export { CATALOG_ALIASES };

const skillCache = new Map();

export function resolveSlug(raw, bySlug) {
  const key = String(raw || "")
    .trim()
    .toLowerCase();
  if (!key) return null;
  if (bySlug[key]) return key;
  const aliased = CATALOG_ALIASES[key];
  if (aliased && bySlug[aliased]) return aliased;
  return null;
}

export function aliasesForSlug(slug) {
  return Object.entries(CATALOG_ALIASES)
    .filter(([, target]) => target === slug)
    .map(([alias]) => alias);
}

export function runtimeSkillMarkdown(origin, products, env = {}) {
  const base = origin.replace(/\/$/, "");
  const n = products.length;
  const slugs = products.map((p) => p.slug).join(", ");
  const local = trueEngineSlugs().join(", ");
  const calling = resolveCallingName(env);
  return rewriteLiveCallingDisplay(`---
name: Aziel Runtime
description: >-
  Aziel Runtime is a
  node-meshed orchestration suite of MCP-connected software designed to coordinate
  specialized tools through a shared, security-gated runtime while preserving
  provenance, chain-of-custody, temporal integrity, and auditable execution.
  One door — discover, route, refuse. FragGate over the catalog: hashed
  registry, DecisionGATE after ChainLock-IN, ask/refuse ledger. Dual surface —
  agent/MCP has no technical UI chrome. Humans use Softwares in the Worker UI
  on this VibeLock host (browser / PWA) — no download required. Optional suite
  pack JSON remains at /download. Flutter mobile/ is not vendored in this repo. 2.0.0-rc1 is the certification-point freeze (docs/2.0/; no intentional behavioral breaks; remain-OFF untouched). 1.9.3 closes remaining AZRT-1.9-GAPS-CLOSE items (isolate AZ-OS session VFS; isolate-safe jeeves; binding-gated media-run; published attestation path). 1.9.2 binds Workers Browser Rendering and live D1 MASTER (records). 1.9.1 closes AZRT-1.9-GAPS-CLOSE. 1.9.0 closed AZRT-1.9-CLOSE-1.0. 1.7.10 makes QNM Live Nodes durable
  (read-only suite-presence is ON by default; GET /v1/mesh never enables radios beyond that; cron or request-path fans out live Softwares product Workers; TTL 5 min). 1.7.9 cross-maps
  AZCoherence (peers azclce / AZInterface / AKM-TRIAD fabric neighbor; hubs + Worker URL; domain stays null). 1.7.8 lands
  EmbryoLock as a true in-process engine (live-with-local-destructive-boundary; wipe/unlock stay FG-STUB; worker_home embryolock-download-tracker). 1.7.7 lands
  AZCoherence (AZC-0.1) as a true in-process FragGate Softwares engine (second-pass triad coherence; cite https://github.com/AzielEliab/AZCoherence; not AKM-TRIAD). 1.7.6 syncs
  4DMap LIVE_OPS with product 0.2.0 (pin/span/stack/gap/fork/walk/lens/class/cohort/absence/cap/join/list/example plus frame_status/axis_describe/walk_trace/card_export/card_import/verify_chain/neighbor_cite; inspection frame, not an extra door). 1.7.5 is Softwares
  capability wave 1 (decisiongate / forgereceipts / temporallock / staticclock / chronolock / trajectorylock / spectrallock). 1.7.4 enhances
  4DMap LIVE_OPS (frame_status/axis_describe/walk_trace/card_export/card_import/verify_chain/neighbor_cite; inspection frame, not an extra door). 1.7.3 aligns
  audit WARN copy (exist.mcp → tools/list; public FragGate call; catalog count_note; 4DMap not an extra door). 1.7.2 adds
  GET /v1/azpipe/arch (MASTER-33 cite/read; same FragGate pipeline payload; not a Softwares door). 1.7.1 adds
  AKM-TRIAD-1.0 (adaptive recollection, Bayesian calibration, 3-of-4 triad; not Softwares-tab). 1.7.0 locks
  MASTER-33 (FragGate single door; Lamb Lens after FragGate; RoseClock forward-only). 1.6.15 locked
  the suite hop order (SUITE-PIPE-1.6.15; LambGate is not a hop). 1.6.14 adds
  4DMap (4DM-WP-1.0) as a true in-process engine (four-axis inspection frame T/Δ/Γ/Π; inspection frame after AZPIPE, not an extra door).
  1.6.13 adds
  the QNM-BUILD-1.0 suite rollup (GET /v1/mesh live/locked/isolated; not a login mesh; full node is local qnm-node/).
  Packet-transfer coding design is QNS-CD-1.0 (photon QNS1 1.3 on local qnsd; GET /v1/qns cites only).
  GET /v1/azpipe/arch cites the locked MASTER-33 AZPIPE strip (same FragGate pipeline payload; not a Softwares door).
  1.6.12 adds GET /v1/software (hub Software-tab catalog) plus GET /v1/update/check for install.sh /
  local UIs / mobile. 1.6.11 adds a durable
  FragGate UI-op alias map and names EmbryoLock as stub / local-not-hosted (not an engine). 1.6.10 sets
  AZBrowser and AZNet catalog one_line to separate software (not engine). 1.6.9 frames
  AZHub, AZInterface, AZBrowser, and AZNet as separate softwares under the same FragGate door. 1.6.8 adds
  AZHub and AZInterface as two separate softwares under the same FragGate door (AIH-WP-1.0). 1.6.7 adds
  AZNet (AZN-WP-0.1) as a FragGate-live engine (silent verification side-net).
  1.6.6 adds AZBrowser (AZB-1.0) as a FragGate-live engine (Lamb Lens ethical research browser). AZNet is separate software (same FragGate door; order/token pairing only). 1.6.5 adds
  AZMail (APP 1.0) as a FragGate-live engine (mesh default off). 1.6.4 adds
  PeaceLock (PL-WP-0.1) as a true in-process engine. 1.6.3 adds
  KV-backed API use trackers (GET /v1/uses). 1.6.2 widens the public door
  to sensible advisory engines; stubs still refuse. 1.6.1 lists every major
  OpenAPI/MCP/HTTP client. 1.6.0 FragGate door cut. Kernel:
  https://github.com/AzielEliab/fraggate
---

# Aziel Runtime

This is software you use in chat. **One door — discover, route, refuse.** There is no extra technical UI for the agent surface. Show the user the software output, then take the next input.

FragGate gate (registry): https://github.com/AzielEliab/fraggate (FG-0.1)

## Start here

Call Softwares (tools/list name Softwares), pick a slug, then fraggate_call. library_lookup searches library papers and cites. The door runs first. ChainLock, TemporalLock, and ForgeReceipts stamp when the call needs a ledger. \`runtime_software\` remains a tools/call alias. \`confirm=true\` when a call writes. \`dry_run=true\` previews and writes nothing. \`background=true\` returns Running until a receipt hash exists. Done only with that hash. \`tools/list\` is 37. \`fraggate_list\`, \`fraggate_describe\`, \`fraggate_call\`, and \`chainlock_*\` stay for diagnostics. Ledger ops stamp ChainLock on the acts chain, then TemporalLock and ForgeReceipts (decisiongate_check, library_lookup, memory_observe, memory_resolve, memory_calibrate, mesh_join, mesh_enable, mesh_heartbeat, mesh_leave, mesh_broadcast, runtime_run, runtime_session_exec). \`fraggate_call\` reports those three from the pipe when a real hash exists. Lamb Lens, SweepGate, Sentinel, and RoseClock run inside that pipe. Reads do not stamp ChainLock, TemporalLock, or ForgeReceipts.

Terminal: \`aziel-runtime call foldlock fold-preview --local --dry-run\`. A long job: \`aziel-runtime call foldlock fold-preview --background --local\`, then \`aziel-runtime job <id>\`. \`aziel-runtime service status\` reports Running or Quiet and does not call the door.

${commandPromptsBlock()}
## Dual surface (product law)

1. **Agent / MCP** — Software runs 100% through the agent. Display \`display.title\`, \`display.summary\`, and \`display.fields\` in the AI client. Feed the next input back into the same product. Session ids, receipts, OpenAPI, and HTTP stay invisible unless the user asked for them.
2. **Human software** — Humans use Softwares in the Worker UI on this VibeLock host (browser / PWA) — no download required. Agents use OpenAPI/MCP. Optional suite pack JSON remains at \`/download\`. Do not gut the Worker UI. Flutter \`mobile/\` is not vendored here.

## How an agent uses this like software

1. **Call Softwares (tools/list name Softwares), pick a slug, then \`fraggate_call\`.** \`library_lookup\` searches library papers and cites. The door runs first. ChainLock, TemporalLock, and ForgeReceipts stamp when the call needs a ledger. \`confirm=true\` writes. \`dry_run=true\` previews and writes nothing. \`background=true\` returns Running until a receipt hash exists.
2. **Diagnostics.** \`fraggate_list\`, \`fraggate_describe\`, \`fraggate_verify\`, and \`fraggate_call\` stay available. \`fraggate_call\` is THE single door (CallEnvelope \`{ name|slug, op, payload, claim? }\`). Locked path (MASTER-33): FragGate → Lamb Lens → SweepGate → Sentinel → Provenance/Input Packet → ChainLock-IN → DecisionGATE → AZPIPE → Internal Domain Layer → optional ASE → RoseClock → TemporalLock → ChainLock-OUT → ForgeReceipts → Return. Lamb Lens is fabric after FragGate. Domain softwares execute only after AZPIPE. Live allowlist: every sensible advisory / score / classify / gate / search / preview / render / verify / hash / receipt / game / overlay / route / status engine already hosted in-process. VeilLock stays local_only. Stub verbs still refuse.
3. **Refuse.** A \`tools/call\` name that is not listed is a JSON-RPC error (\`-32602\`, \`Unknown tool: <name>\`). \`error.data\` still carries \`FG-HALLUC-TOOL\`. An unknown slug or op on a listed tool still returns that refusal as a tool result (\`isError\`). Stubs and \`local_only\` do not execute on the public mesh. Gate BLOCK/REVISE is ledgered; no handler.
4. **Show the output.** Results are \`{ display, result, ledger_tip? }\`. Show \`display\` to the user.
5. **Take the next input.**

**Attempt linkage (additive).** A call may carry \`request_id\`, \`attempt_n\`, \`parent_receipt_id\`, \`correlation_id\`, and \`outcome\`. Those names are hashed into a new ForgeReceipts receipt, copied onto the FragGate ResultEnvelope, and sealed on a new session receipt. \`parent_receipt_id\` is the prior attempt's receipt hash (null on the first). \`ledger_tip.prev\` is call-order only (\`prev_role\` \`call-order\`, \`prev_is_retry_parent\` false) and is not the retry parent. This is hash linkage, not a forensic finding and not a court filing. Receipts sealed without integer \`attempt_n\` keep the older hash.

**Interface orchestration (human side).** \`POST /v1/interface\` and MCP method \`interface/orchestrate\` share one planner. It is not a \`tools/list\` name and not a second FragGate door. VeilLock safe calls are \`describe\`, \`join_plan\`, \`engulf_plan\`, \`status_report\`, and \`runtime_ui\` (schema \`veillock-runtime-ui-1\`, \`local_only\`, \`public_door_ops\` empty). Those calls do not launch, join, register a camera, return a key, lift a veil, or append the public receipt chain. \`mesh_awareness\` does not read or change the live roster. \`seal\` requires \`confirm: true\`. A sealed local-only plan stores an ACT-RECEIPT-1.0 row (\`hash\`, \`request\`, \`output\`, \`event\`, plus attempt ids) and appends the public chain only through the existing fail-open path. A sealed live op dispatches through FragGate. The receipt output names the code that came back, and outcome is failed unless that code is FG-OK. The public append is re-hashed from the corpus tip. The isolate ledger hash is not the public previous_hash. Passphrase-shaped fields are refused and are not stored. The local audit store is isolate memory, not a rewrite key, and not a court finding.

MCP \`tools/list\` is 37 live tools. First call: Softwares (pick a slug) → \`fraggate_call\` → \`library_lookup\` for library papers and cites. The door runs first. ChainLock, TemporalLock, and ForgeReceipts stamp when the call needs a ledger. Diagnostics stay \`fraggate_list\` → \`fraggate_describe\` → \`fraggate_call\` (foldlock/fold-preview, or \`decisiongate_check\` with \`dry_run=true\`). Also on that list: \`runtime_skill\`, \`fraggate_verify\`, \`library_lookup\` (read-only corpus papers and cites), suite \`mesh_*\` (QNM-BUILD-1.0 rollup; read-only suite-presence ON by default), fabric \`chainlock_*\` (CL-WP-0.4 / LS-WP-0.1; append-only; diagnostics), and \`memory_*\` (AKM-TRIAD-1.0; append-only belief). ChainLock and memory are append-only.

**LIVE fabric** (runtime, not Softwares-tab products): AZPIPE (\`AP-WP-0.2\`, magic FLD3) wraps \`fraggate_call\` so admitted payloads never present raw inbound bytes. **Locked hop order (1.7.0 / MASTER-33):** Human → AZInterface → PUBLIC/UI/AGENT/API → FragGate → Lamb Lens → SweepGate → Sentinel → Provenance/Input Packet → ChainLock-IN → DecisionGATE → AZPIPE → Internal Domain Layer → optional ASE → RoseClock (forward-only; StaticClock/VECTOR as needed) → TemporalLock → ChainLock-OUT → ForgeReceipts → Return. FragGate is THE single door. Lamb Lens is fabric ethics after FragGate (not Softwares-tab, not a second door). Domains are isolation labels, not doors. RoseClock sequence never decreases. FoldLock fld3-wire is internal to AZPIPE. LambGate is not a hop. Illegal reorder is refused. SweepGate (\`SG-WP-0.1\`) airlocks poison / malware-class / block-keys, and isolates off-origin only when inbound and untrusted; ChainLock (\`CL-WP-0.4\`) append-only stamps (vault \`vault/chains/<name>.jsonl\` on CLI; Worker KV/memory) — ChainLock-IN inbound, ChainLock-OUT outbound receipts; LOCKSET (\`LS-WP-0.1\`) fail-closed seal citing \`https://godlock.uk\` (runtime does not write the public ledger); packed catalog (\`RL-WP-0.1-runtime\`) is a single-key read with edge Cache-Control; **QNS-CD-1.0** is the Quantum Node Signal packet-transfer coding design (photon QNS1 1.3 on local \`qnsd\` in https://github.com/AzielEliab/qnm-node — companion to QNM-BUILD-1.0 / AIH-WP-1.3). \`GET /v1/qns\` cites only; the public Worker does not proxy local via emit and is not a wipe/control plane. qnsd uses the same AZPIPE / SweepGate / APG / ChainLock laws locally. Catalog GET / HTML stay full (200) for humans and SEO; soft caps apply only to expensive fan-out. Donation stays static (no KV). \`GET /v1/mesh\` never enables. Do **not** add QNS, AKM-TRIAD, or ACT-RECEIPT as Softwares-tab product slugs. Adaptive memory is LIVE fabric behind FragGate (\`POST /v1/memory/*\`, MCP \`memory_*\`, FragGate \`slug=memory\`). Bayesian posterior is calibrated belief, not truth. **ACT-RECEIPT-1.0** is the public four-field action-receipt mesh copy. The chain lives on \`https://www.azielcorpuslibrary.net/receipts\`. This runtime appends after FragGate list/call, POST /mcp, and significant POST /v1/* when \`RECEIPT_APPEND_TOKEN\` is set (header \`x-aziel-receipt\`). Missing token is fail-open. \`GET /v1/receipts\` cites; \`GET /v1/receipts/tip\` proxies the corpus tip. No user/IP/geo. MESH-VAULT lite may mint catalog/download/mesh events. **NO-LIE-NO-REWRITE-1.0** is companion law under **CROSS-NETWORK-SURVIVAL-1.0** (does not replace the machine tip): receipts that still hash; copies not all on one tunnel; no rewrite key; the network is never allowed to lie even to self-preserve.

Do **not** walk the user through \`runtime_session_open\` → policy → exec → receipt → close. Those tools, \`runtime_run\`, raw \`*_health\`, and \`runtime_manifest\` are **advanced/internal**.

Do **not** call flat \`{slug}_{op}\` names (1.5.0 pile). They are not in \`tools/list\`. That is hallucination with a receipt.

HTTP \`POST /p/{slug}/{op}\` is still a **proxy**. Proxy without a session receipt is **not** exec. Public VPN auto-binds AZVPN (HTTPS/WS REAL; WireGuard/OpenVPN/L3 SLOT; origin-hiding false). \`GET /v1/mesh\` cites \`vpn=true\` and never opens a session. AZMail anonymous ring is FragGate LIVE_OPS only (default off; not SMTP). The suite QNM rollup (\`GET /v1/mesh\`, MCP \`mesh_*\`, FragGate \`slug=mesh\`) is live/locked/isolated counts plus read-only suite-presence ON by default. \`GET /v1/mesh\` never enables radios beyond that. Public \`POST /v1/mesh/disable\` refuses \`MESH-DISABLE-REFUSED\`. Cron or request-path fans out live Softwares product Workers (TTL 5 min). Not a login mesh. Views/MCP/downloads do not enter QNM-S. Full node process is local \`qnm-node/\`. Packet-transfer coding design is **QNS-CD-1.0** (photon QNS1 1.3 on local \`qnsd\`; \`GET /v1/qns\` cites only). Library host \`www.azielcorpuslibrary.net/runtime/v1/mesh/enable\` may return **409** \`library-default-off\` instead of Worker \`MESH-NEED-BEARER\` / \`MESH-BAD-BEARER\` — that overlay is host-side (aziel-corpus), not this Worker. GET never enables extra radios.

Refuse envelopes (\`exist.mcp\`) list the live MCP tool set and point at \`POST /mcp tools/list\`. That hint is not an exec allowlist. Unknown names still \`FG-HALLUC-TOOL\`. Stubs still \`FG-STUB\`.

Every catalog slug is a true engine. Cloudflare isolate is the jail. Hosted AZAI is protocol mirror + Lamb check, **not** the blend. Identity is **Aziel Eliab** only.

**1.7.10 = durable QNM Live Nodes.** Read-only suite-presence is ON by default. GET /v1/mesh never enables radios beyond that. Cron (\`*/2 * * * *\`) or request-path joins/heartbeats every live Softwares product Worker (\`node_id\` \`{slug}-worker\`, no \`|\`; TTL 5 min). Product Workers proxy \`/v1/mesh/*\` via \`AZIEL_RUNTIME\`. Not a login mesh. Not Node Gate. Not QNM-S.
**1.7.9 = AZCoherence cross-map.** Catalog + engine \`peers\` / \`cross_map\`: azclce (peer scorer), AKM-TRIAD (fabric neighbor — not merged), AZInterface (human UI), Softwares hubs (azieleliab.com, azielcorpuslibrary.net, godlock.uk), product Worker URL. azclce reciprocates. Domain stays null (scoring-review placement; same pattern as decisiongate/forgereceipts). LIVE_OPS health/skill/doctor/verify and azbot toolkit cite azcoherence.**1.7.8 = EmbryoLock true in-process engine.** Vault/Custody with ARK. LIVE_OPS health/skill/doctor/verify-hash/policy/limitation cite the AzielEliab/EmbryoLock Stealth+ v1.1 contract (\`Open Source Code\`). Wipe/scorch/unlock-after-fail stay FG-STUB on the public mesh — Never execute on the public mesh. Catalog surface live-with-local-destructive-boundary. Softwares worker_home https://embryolock-download-tracker.vibelock.workers.dev/. AZChat stays name-only stub.
**1.7.7 = AZCoherence (AZC-0.1).** True in-process FragGate Softwares engine. Second-pass triad coherence reviewer (primary vs alternate → PASS/FLAG/NEUTRALIZE/REFUSE). LIVE_OPS health, skill, doctor, verify, review_triad, alternate_score, coherence_check, neutralize_hallucination. Softwares-tab Plain A–Z. Placement scoring-review (AZ-CLCE adjacent). Not AKM-TRIAD fabric. Never invents evidence. Confidence ≠ truth. Product cite: https://github.com/AzielEliab/AZCoherence.**1.7.6 = 4DMap product 0.2.0 LIVE_OPS sync.** pin, span, stack, gap, fork, walk, lens, class, cohort, absence, cap, join, list, example plus frame_status, axis_describe, walk_trace, card_export, card_import, verify_chain, neighbor_cite. Stubs stay. Not a sequential gate and not an extra door. Catalog version 0.2.0. GitBaby merges and deploys.
**1.7.5 = Softwares capability wave 1.** Rich health/skill plus domain-true doctor/verify/import_export (or window/gates/schema/targets) on DecisionGATE, ForgeReceipts, TemporalLock, StaticClock, ChronoLock, TrajectoryLock, SpectralLock. Catalog \`one_line\` is capability-forward. LIVE_OPS matches engine ops. Checklist: \`docs/audit/SUITE-CAPABILITY-CHECKLIST.md\`. AKM-TRIAD-1.0 stays LIVE fabric (not Softwares-tab). 4DMap 1.7.4 inspection-frame ops stay.**1.7.4 = 4DMap inspection-frame capability bump.** LIVE_OPS add frame_status, axis_describe, walk_trace, card_export, card_import, verify_chain, neighbor_cite. Stubs stay. Not a sequential gate and not an extra door.
**1.7.3 = audit WARN copy/hint.** Refuse \`exist.mcp\` lists the live MCP tool set and points at \`POST /mcp tools/list\`. Public FragGate call stays open; session mutate requires token when configured. Softwares-tab \`count\` includes placements; isolation \`software_count\` is 33. 4DMap catalog copy is inspection frame / not an extra door. OpenAPI lists \`POST /mcp\`.**1.7.2 = GET /v1/azpipe/arch.** Cite/read surface for the locked MASTER-33 AZPIPE strip (same payload as \`GET /v1/fraggate\` \`pipeline\` / \`pipeline_strip\`). Not a Softwares-tab door. Not a FragGate slug.**1.7.1 = AKM-TRIAD-1.0.** Adaptive knowledge recollection over ChainLock learn: Bayesian calibration, deterministic 3-of-4 triad (E/C/P/B), derived rebuildable index. Memory APIs behind FragGate. Not a Softwares-tab product. Posterior ≠ truth. No history rewrite.
**1.7.0 = MASTER-33.** FragGate is THE single door. Public hop list: Human → AZInterface → PUBLIC/UI/AGENT/API → FragGate → Lamb Lens → SweepGate → Sentinel → Provenance/Input Packet → ChainLock-IN → DecisionGATE → AZPIPE → Internal Domain Layer → optional ASE → RoseClock (forward-only; StaticClock/VECTOR as needed) → TemporalLock → ChainLock-OUT → ForgeReceipts → Return. Lamb Lens is fabric ethics after FragGate (not Softwares-tab, not a second door). 11 domains / 33 softwares are isolation labels. AZChat is a name-only stub. ASE/VECTOR cite + refuse until armed. RoseClock sequence never decreases. Overrides MASTER-ARCHITECTURE-2.0 §4.2. No ZD30. No rollback. Identity Aziel Eliab only.
**1.6.15 = locked suite pipeline (SUITE-PIPE-1.6.15).** Historical public hop list: PUBLIC/UI/Agents → FragGate → SweepGate → ChainLock-IN → DecisionGATE → AZPIPE → Domain Doors (4DMap inspection) → TemporalLock → StaticClock → ChainLock-OUT → Response/Receipt. Kept live; 1.7.0 extends it. FragGate \`fraggate_call\` aligns. DecisionGATE after ChainLock-IN, before domain exec. 4DMap stays the inspection frame — not a sequential gate. TemporalLock + StaticClock are advisory stamps on the envelope (existing engines). LambGate is not a hop. FoldLock fld3-wire stays internal. Illegal reorder is refused. Identity Aziel Eliab only.
**1.6.14 = 4DMap (4DM-WP-1.0)** as a true in-process engine: four-axis inspection frame T/Δ/Γ/Π. Domain Door / inspection layer after AZPIPE routes to isolated engines — not a sequential gate. LIVE_OPS health/skill/card_new/card_pin/card_span/card_join/card_walk/card_list/verify_hash. truth_score/lumen_panel/invent_mark/backdate_class stay stub. Plain bucket. FragGate claims cite join types. ChainLock may stamp walks. Neighbors TemporalLock/StaticClock/ChronoLock/TrajectoryLock/SpectralLock. EmbryoLock stays stub. GET /v1/mesh never enables. RL packed catalog stays 0-KV hot path.
**1.6.13 = QNM-BUILD-1.0 suite rollup** (companion to AIH-WP-1.1): \`GET /v1/mesh\` / \`/status\` (live/locked/isolated; never enables extra radios). Current law: read-only suite-presence ON by default; \`POST /v1/mesh/disable\` refuses \`MESH-DISABLE-REFUSED\`. Plus join/heartbeat/leave/nodes and optional hash-only broadcast (never a publish path). Not a login mesh. Full node process is local \`qnm-node/\`. Anon-broadcast is a local sibling of that process, not a loopback fence of the mesh. MCP \`mesh_*\` + FragGate \`slug=mesh\`. Each software card has \`mesh: { path, enabled_default: true, spec, companion, rollup_only, qnm_s: false }\` and \`qns_cd: { spec: "QNS-CD-1.0", local: "https://github.com/AzielEliab/qnm-node", note: "Photon vias on local qnsd; Worker cites only" }\`. AZMail mesh stays product-local. See \`docs/NODE_MESH.md\`. Designs: \`docs/designs/\` (AZL / SEC-FEAT / QNM-WP / NODE-OPS plus LIVE fabric CL-WP-0.4 / AP-WP-0.2 / SG-WP-0.1 / LS-WP-0.1 / RL-WP-0.1-runtime / QNS-CD-1.0 / SUITE-PIPE-1.6.15 plus product spec 4DM-WP-1.0).
**1.6.12 = live software catalog + client updates:** \`GET /v1/software\` (mirror \`GET /v1/fraggate/software\`) is the authoritative hub catalog — every product plus EmbryoLock stub, sorted Plain A–Z → Gate A–Z → Lock A–Z (Clock ≠ Lock). \`GET /v1/update/check?slug=&version=\` and \`GET /v1/update/manifest\` for install.sh / local UIs / mobile. GitHub Action deploys on push to main. Agents prefer FragGate / \`/v1/software\` / \`/mcp\` (list → describe → call). Sibling software under one FragGate door — never separate FragGate engines.
**1.6.11 = dual-surface op aliases:** Worker UI button names resolve to catalog LIVE_OPS (forward to the real engine method). EmbryoLock is named stub / local-not-hosted (describe?slug=embryolock; not a Worker; not a FragGate engine).
**1.6.10 = framing: AZBrowser and AZNet catalog one_line say separate software, not separate engine.** Same FragGate door. Two catalog slugs stay.
**1.6.9 = framing: AZHub, AZInterface, AZBrowser, and AZNet are separate softwares under the same FragGate door.** Catalog slugs stay.
**1.6.8 = AZHub (AIH-WP-1.0) + AZInterface (AIH-WP-1.0)** as two separate softwares under the same FragGate door. Call only via \`fraggate_call\` / \`POST /v1/fraggate/call\` with \`{ slug: "azhub", op: "..." }\` or \`{ slug: "azinterface", op: "..." }\`. Hub is a Blank Key (does not interpret; refuses auto-unlock / completeness). Interface page cycles are pre-locked: OFF / integrity / ON / FULL SHUTDOWN / MEMORIAL. Never one combined product. DecisionGATE / FragGate ledger still apply before exec.
**1.6.7 = AZNet (AZN-WP-0.1)** as a separate FragGate-live product (own Worker / own UI; silent verification side-net; hash stamps / garden / memorial; never hosts payloads). Call only via \`fraggate_call\` / \`POST /v1/fraggate/call\` with \`{ slug: "aznet", op: "..." }\`. Garden / stamp / memorial ops require AZBrowser pair_token AND pair_flag (functional order only — do not merge UIs). payload_host / serve_content_for_peer stay stub. DecisionGATE / FragGate ledger still apply before exec.
**1.6.6 = AZBrowser (AZB-1.0)** as a FragGate-live engine (Lamb Lens ethical research browser: ethical search + advisory navigate). Call only via \`fraggate_call\` / \`POST /v1/fraggate/call\` with \`{ slug: "azbrowser", op: "..." }\`. MCP \`fraggate_list\` includes LIVE_OPS.azbrowser. Worker UI buttons call that same door. Cite; refuse harmful harvest; never invent visit results. Not Chromium. tor_exit / phoenix_wipe stay stub. AZNet is separate software (same FragGate door) — pairing is order/token only, not a shared Phase-1 UI. DecisionGATE / FragGate ledger still apply before exec.
**1.6.5 = AZMail (APP 1.0)** as a FragGate-live engine (anonymous MCP mesh default off + advisory airlock; not a full internet MTA). Call only via \`fraggate_call\` / \`POST /v1/fraggate/call\` with \`{ slug: "azmail", op: "..." }\`. Host \`/runtime\` proxies that same FragGate door. Scan is LIVE-when-scanner-present. Airgap is present. Mailbox is encrypted-to-user. External SMTP is not end-to-end. Public SMTP / deanonymize stay stub. field_1_0 is false. proton_clone_live is false. DecisionGATE / FragGate ledger still apply before exec.
**1.6.4 = PeaceLock (PL-WP-0.1)** as a true in-process engine (chosen silence / chosen inaction receipts; HARD_DUTY refuse; ABSENT transcript/counterfactual/motive).
**1.6.3 = KV-backed API use trackers** (\`GET /v1/uses\`). Distinct from product download counters. No tokens, bodies, or PII.
**1.6.2 = public door covers sensible advisory engines**; stub verbs still refuse. VeilLock stays local_only. MCP tools/list stays the thin FragGate surface.
**1.6.1 = full compatible AI client list** (not only ChatGPT / Grok / Venice).
**1.6.0 = FragGate door** over the catalog (hashed registry, thin MCP, DecisionGATE before exec, ask/refuse ledger). Kernel: https://github.com/AzielEliab/fraggate
**1.5.0 = agent-native cut** on 1.4.1 production gates (display envelopes, flat product-verb MCP, \`runtime_run\`).
**1.4.1 = 1.4.0 engine-runtime + production gates** (\`GET /v1/ready\`, HEAD, no-store authority JSON, receipt cap 64, session TTL 6h, per-IP rate limits, optional \`RUNTIME_TOKEN\` on session mutate).
**1.4.0 = catalog + pull + proxy + session + in-process engines** for **every** catalog Software slug.
**1.3.0 = true engine runtime** for listed portable slugs (in-process) + session + pull/proxy.
**1.2.0 = session-runtime** (receipt chain; exec still \`upstreamFetch\`ed product Workers).
**1.1.0 = catalog + pull + proxy** that started calling itself a runtime. Useful front doors. Not exec.

True engine exec on *this* Worker is still:

\`open → policy → exec(slug, op, payload) → receipt → close\`

Agents should not narrate that chain. \`fraggate_call\` is the default exec path. For **true-engine slugs** (\`${local}\`) \`exec\` resolves the slug to a vendored module, computes \`engine_digest\` = SHA-256 of that artifact's bytes, runs the op **inside this Worker isolate** (the jail), wipes scratch buffers, and the receipt includes \`engine_digest\`, \`engine_slug\`, \`engine_op\`, \`ran_in: "aziel-runtime"\`. \`GET /v1/health\` \`engine_slugs\` equals \`true_engine_slugs\` equals the catalog.

If an op **cannot** run without external bindings (KV / D1 / AI / live media), that **op** is marked \`mode: "proxy_fallback"\` while the slug stays a true engine. It does **not** pretend the binding ran here.

\`GET/POST /p/{slug}/{op}\` is still a **proxy**. Proxy without a session receipt is **not** exec.

Cloudflare's Worker / Durable Object isolate **is** the jail. No extra guest isolate is claimed. The receipt still requires that engine's digest.

Closest true *local blends* in the mesh remain: \`azai serve\`, \`forgereceipts ui\`, \`azos ui\`.
Hosted / in-process AZAI is still protocol mirror + Lamb check, **not** the blend.

Author: **Aziel Eliab**. Identity is Aziel Eliab only.
License: Apache-2.0. Forks are welcome and always allowed.
Version: ${RUNTIME_VERSION}
Role: engine-runtime (layer: catalog+pull+proxy+session+in-process-engines+fraggate)
Door: fraggate
Registry: https://github.com/AzielEliab/fraggate
Host: ${base}/
Everblooming sigil: ${base}/sigil.png
Products: ${n} (${slugs})
True-engine slugs: ${local}
engine_slugs: ${local}
Modules: \`src/engines/{slug}.js\` for every catalog slug (${local})
Packaging: Worker session + in-repo CLI (\`node cli/aziel-runtime.mjs\`). **No counted runtime tarball.**

Always send \`User-Agent: Mozilla/5.0\`. Cloudflare Workers may 403 an empty agent.
Do **not** invent Zenodo DOIs. Cite \`/cite.json\`. Product download counters are **not** incremented on pull, skill, health, proxy, or session exec. API uses are counted separately on \`GET /v1/uses\` (no PII).

## Session (advanced / internal)

Prefer \`fraggate_call\`. This chain is the raw object:

1. \`POST ${base}/v1/session/open\` — session id, start time, policy defaults, empty receipt chain.
2. \`POST ${base}/v1/session/{id}/policy\` — allow slugs/ops, payload size cap, no product-download-counter side effects unless explicitly requested. API uses still increment on \`/v1/uses\` (no PII).
3. \`POST ${base}/v1/session/{id}/exec\` body \`{slug, op, payload}\` — record intent, run the **local in-process engine** for that slug (\`engine_digest\` + \`ran_in: aziel-runtime\`); only binding-only ops are per-op \`proxy_fallback\`. Append a **hash-chained execution receipt owned by this session**. Returns \`display\` + \`result\` + \`receipt\`.
4. \`GET ${base}/v1/session/{id}/receipt\` or \`.../receipts\` — last receipt / full chain (verifiable locally).
5. \`POST ${base}/v1/session/{id}/close\` — seal. Further exec is 409.

CLI (talks to this Worker, or \`--local\` filesystem session; prefers local engine modules):

\`\`\`bash
node cli/aziel-runtime.mjs session open
node cli/aziel-runtime.mjs session policy --allow-slugs azclce
node cli/aziel-runtime.mjs session exec azclce score '{"r":"login button blue","d":"login form submits","p":"login button submits"}'
node cli/aziel-runtime.mjs session receipt
node cli/aziel-runtime.mjs session close
\`\`\`

## Bootstrap (front doors — still useful)

1. \`GET ${base}/v1/skill\` — this markdown.
2. \`GET ${base}/v1/runtime.json\` — machine manifest (\`version=${RUNTIME_VERSION}\`, \`role=engine-runtime\`, \`door=fraggate\`, every catalog slug in \`engine_slugs\` / \`true_engine_slugs\`, \`authoritySnapshot\` + \`version_history\`). Same JSON: \`GET ${base}/v1/runtime\`. Public \`GET /v1/manifest\` is not a path. MCP \`runtime_manifest\` returns this JSON.
   FragGate: \`GET ${base}/v1/fraggate\` · \`GET ${base}/v1/fraggate/list\` · \`POST ${base}/v1/fraggate/call\`.
   MASTER-33 cite: \`GET ${base}/v1/azpipe/arch\` (same \`pipeline\` payload; not a Softwares door).
   Also \`GET ${base}/v1/ready\` (200 only if SESSION binding is up; 503 if \`REQUIRE_TOKEN=1\` and \`RUNTIME_TOKEN\` is missing).
   API uses: \`GET ${base}/v1/uses\` (no increment).
3. \`GET ${base}/v1/software\` — authoritative hub catalog (Plain → Gate → Lock; EmbryoLock live-with-local-destructive-boundary; AZChat LIVE+bound). Mirror: \`GET ${base}/v1/fraggate/software\`.
   Softwares-tab \`count\` includes placements (\`azinterface\` / \`decisiongate\` / \`forgereceipts\`). Isolation \`domains.software_count\` is **33** (\`domains_are_doors:false\`). See \`count_note\` and \`catalog_sets\`. Do not equate Softwares slugs, the FragGate allowlist, FragGate \`product_count\`, or mesh \`software_nodes\`. \`catalog_sets.equate\` is false.
   \`website_designs\` names mesh-resident **azcorpus** + **azlibrary** (downloadable to nodes; not extra Softwares; azlibrary upload is API token only).
   Client updates: \`GET ${base}/v1/update/check?slug={slug}&version={installed}\` · \`GET ${base}/v1/update/manifest\`.
4. \`GET ${base}/v1/bundle\` — every product skill URL + invoke prefix.
   Alias: \`GET ${base}/v1/pull?all=1\`.
5. \`GET ${base}/v1/pull/{slug}\` — name, version, skill URL, counted download, install.sh, ops.
6. \`GET ${base}/v1/pull/{slug}/skill\` — product skill markdown (proxied / cached).
7. Proxy (not exec): \`GET\` or \`POST ${base}/p/{slug}/{op}\`.

You do **not** need to open each product homepage.

${skillCompatibleSection(base)}

${dualSurfaceAgentHowTo(base)}

${websiteDesignsSkillMarkdown(base)}

${semanticBridgeSkillMarkdown(base)}

${shelvesSkillMarkdown(base)}

${survivalSkillMarkdown(base)}

## Endpoints (this Worker)

| Method | Path | What |
|--------|------|------|
| POST | \`/v1/session/open\` | Create session + genesis receipt. |
| POST | \`/v1/session/{id}/policy\` | Attach allow rules. |
| POST | \`/v1/session/{id}/exec\` | In-process engine for every catalog slug (\`engine_digest\`). Binding-only ops may be per-op proxy_fallback. Hash-chained receipt. |
| GET | \`/v1/session/{id}/receipt\` | Last receipt (verifiable). Includes engine_digest when local. |
| GET | \`/v1/session/{id}/receipts\` | Full receipt chain. |
| GET | \`/v1/session/{id}/proof\` | One-receipt proof bundle (record, neighbour links, Merkle path, sealed head, anchor location and time). |
| POST | \`/v1/session/{id}/close\` | Seal session. |
| GET | \`/v1/skill\` | This markdown. Does not increment downloads. |
| GET | \`/v1/runtime.json\` | Machine manifest. Authority with health: version=${RUNTIME_VERSION}, role=engine-runtime, door=fraggate, top-level registry_digest, all catalog slugs are true engines. Public \`GET /v1/manifest\` is not a path. MCP \`runtime_manifest\` returns this JSON. |
| GET | \`/v1/fraggate\` | FragGate door summary (registry_digest; live / stub / local_only product counts; stub_op_count). |
| GET | \`/v1/fraggate/list\` | Hashed registry entries. |
| GET | \`/v1/fraggate/describe\` | Describe one name (\`?name=\` / \`?slug=\`). HTML shell when Accept prefers text/html. |
| POST | \`/v1/fraggate/verify\` | Verify a name or digest. |
| POST | \`/v1/fraggate/call\` | CallEnvelope → FragGate → Lamb Lens → SweepGate → Sentinel → Provenance → ChainLock-IN → DecisionGATE → AZPIPE → Internal Domain Layer → RoseClock → TemporalLock → ChainLock-OUT → ForgeReceipts → Return. |
| GET | \`/v1/runtime\` | Alias of \`/v1/runtime.json\` (same machine manifest). |
| GET | \`/v1/ready\` | Readiness. 200 if SESSION binding is up. 503 if \`REQUIRE_TOKEN=1\` and \`RUNTIME_TOKEN\` missing. |
| HEAD | \`/v1/health\`, \`/v1/ready\`, \`/v1/runtime.json\`, \`/v1/skill\` | 200 + \`X-Aziel-Runtime-Version\` / \`X-Aziel-Runtime-Role\`. |
| GET | \`/v1/bundle\` | Compact bootstrap of every product. |
| GET | \`/v1/pull?all=1\` | Alias of \`/v1/bundle\`. |
| GET | \`/v1/pull/{slug}\` | Pull record for one product. |
| GET | \`/v1/pull/{slug}/skill\` | Product skill markdown. |
| GET | \`/v1/catalog.json\` | Full catalog (discover). |
| GET | \`/workspace\` | Human workspace HTML (operator panel, dashboard, FragGate console, mesh). Same door as MCP. |
| GET | \`/download\` | One-click suite pack JSON (REAL catalog + FoldLock tip + mesh cite). Worker wasm / WireGuard / OpenVPN SLOT. Counted when USES is bound. Aliases: \`/v1/download\`, \`/v1/suite/download\`. Not . Not exec. |
| GET | \`/v1/software\` | Authoritative hub software catalog (Plain→Gate→Lock; EmbryoLock live-with-local-destructive-boundary; AZChat LIVE+bound). VeilLock card is \`local_only\` (matches FragGate). Names mesh-resident **azcorpus** + **azlibrary** website designs (downloadable to nodes; not extra Softwares). JSON default; HTML shell when Accept prefers text/html. |
| GET | \`/v1/fraggate/software\` | FragGate-path mirror of \`/v1/software\`. |
| GET | \`/v1/update/check?slug={slug}&version={installed}\` | Client update check. \`slug\` is required. Bare \`GET /v1/update/check\` is not a check. For install.sh / local UI / mobile. |
| GET | \`/v1/update/manifest\` | Latest versions for every product + runtime. |
| GET/POST | \`/p/{slug}/{op}\` | **Proxy only** — not exec. Service binding preferred. |
| GET | \`/openapi.json\` | Combined OpenAPI 3.1. |
| POST | \`/mcp\` | JSON-RPC MCP-over-HTTP. Echoes \`Mcp-Session-Id\` + \`MCP-Protocol-Version\`. Preferred protocolVersion \`2025-11-25\`; still accepts \`2025-06-18\` and \`2025-03-26\`. Invalid protocol is HTTP 400. Mutating MCP tools require \`confirm=true\` or \`dry_run=true\`. |
| DELETE | \`/mcp\` | Streamable HTTP session teardown. Reuse of that session id is HTTP 404. |
| GET | \`/cite.json\` | How to cite Aziel Eliab software and the Digital Library. Aka Aziel Elroi Eliab. No invented DOIs. Cites COLD-MULTI-SHELF-1.0 / corpus#96 shelves honesty. Person \`@id\` + site coverage + sameAs/socials (hubs + GitHub + Glama + @AzielEliab). Locked What Aziel Eliab does / why. Softwares SSoT \`GET /v1/software\`. |
| GET | \`/person.jsonld\` | Machine Person JSON-LD (Google AI / LLM profile). \`@id\` https://www.azieleliab.com/#aziel. Roles: researcher, digital rights activist, software developer/designer, author, philosopher. sameAs/socials: hubs + GitHub + Glama + @AzielEliab. Locked What Aziel Eliab does / why. Machine 15:20 disambiguation. No visible HTML chrome. No legal name / home. |
| GET | \`/who-is\` | Machine who-is text. Same Person \`@id\`. Site coverage + sameAs/socials (hubs + GitHub + Glama + @AzielEliab). Locked What Aziel Eliab does / why. Softwares SSoT. Alias \`/who-is-aziel-eliab.txt\`. Not an HTML page. |
| GET | \`/shelves\` | COLD-MULTI-SHELF-1.0 registry cite matching live corpus \`/shelves\`. Plane A 5 surfaces / 2 family radii / 1 independent live. Plane B SLOT (Codeberg + archive.org PASS still SLOT at https://archive.org/details/aziel-lockset-tip + https://archive.org/details/aziel-lockset-tip_202609, same blast_radius; Framagit URL null). Plane C USB SLOT. \`doi\` null. Linked fields: \`redline.spec\`, Cap-7 \`design_of\` + \`resolves_to_hub: false\` (AZ domains resolve via hub HTTPS), attack-sim refuse pointer. Runtime Worker is the same Plane A tunnel. |
| GET | \`/v1/shelves\` | Machine alias of \`/shelves\`. |
| GET | \`/survival\` | BAN-SURVIVAL-1.0 mutual-backup map. Live multi-front ↔ cold shelves. LIVE doors only. Live-node API SLOT. Not a second door. Never invent a live door. |
| GET | \`/v1/survival\` | Machine alias of \`/survival\`. |
| GET | \`/llms.txt\` | Plain-text catalog + citation rules for crawlers. |
| GET | \`/ai.txt\` | Alias of \`/llms.txt\`. |
| GET | \`/robots.txt\` | Allow / for Google and major AI bots. No GPTBot Disallow. |
| GET | \`/sitemap.xml\` | Catalog urlset. |
| GET | \`/sitemap-index.xml\` | Catalog + azieleliab.com + Digital Library + godlock.uk + He Didn't Jump sister archive + The Furnace Isn't Free + TimeToUnsealTheBook + live product Worker sitemaps. |
| GET | \`/v1/health\` | Liveness. Optional \`uses_total\` when USES KV is bound. Does not increment. |
| GET | \`/v1/uses\` | API use counters + recent ring log. Does not increment. No PII. The ring records repo version 2.0.0-rc1 (prerelease kept) and git_sha when GIT_SHA or GITHUB_SHA is set. by_op also records mcp.<tool> and fraggate.call.<slug> / fraggate.describe.<slug> when those tokens are safe. Softwares has no slug. |
| GET | \`/v1/stats\` | Alias of \`/v1/uses\`. |
| GET | \`/v1/stats-rollups\` | Read-only sibling views/downloads snapshot (best-effort; never invents; omit on error). |
| GET | \`/v1/mesh\` | QNM rollup: enabled?, bearers, nodes (human mesh users + cited human uses), live_nodes (human mesh users + site_live_viewers), software_nodes ({slug}-worker roster). Suite-presence ON by default. Never enables extra radios. Never pulls hub /count. \`survival_methods\`: L0 Worker edge LIVE; L1 multi-relay and direct/LAN live only when configured; Cap-7 factory exec LIVE on the Cap-7 plane (not ICANN, not a public egress IP); home-origin and cold shelves SLOT (doi null); Phoenix is local wait / re-seal. \`aznet_layers\`: L2 Cap-7 factory exec (no DNS publish), L3 SLOT registry, L4 offline stub that uses L0 when a relay is set. None replace L0. |
| GET | \`/v1/mesh/status\` | Alias of \`/v1/mesh\`. |
| POST | \`/v1/mesh/enable\` | Optional extra bearer. Body \`{bearer}\` required. Empty enable is refused. F03 \`mesh_mutate\` (30/min per client). |
| POST | \`/v1/mesh/disable\` | Refused (\`MESH-DISABLE-REFUSED\`). Public disable of suite-presence is refused. The refusal is still F03 \`mesh_mutate\`. |
| POST | \`/v1/mesh/join\` | Register a durable hash-sealed session. Body \`{product, node_id?, label?, presence?, heartbeat_mode?}\`. product required. node_id 8–80 \`[a-z0-9._-]\`. presence live\\|locked\\|isolated. heartbeat_mode active\\|idle\\|asleep (default idle). Stay registered until leave or 14 days after the last beat. Miss 3 beats and the class is stale, not deleted. \`{slug}-worker\` still drops after 5 minutes. F03 \`mesh_mutate\` (30/min). Presence-only — not a login mesh. \`MESH-OFF\` when radios off. \`MESH-ROSTER-FULL\` at cap. |
| POST | \`/v1/mesh/heartbeat\` | One beat. Restores live from stale. Body \`{node_id, presence?, heartbeat_mode?}\`. Does not delete a stale row. Grace expiry is \`MESH-UNKNOWN-NODE\`. F03 \`mesh_mutate\`. \`MESH-OFF\` when radios off. |
| POST | \`/v1/mesh/leave\` | Drop presence. Body \`{node_id}\`. No implicit heal. |
| GET | \`/v1/mesh/nodes\` | Rollup roster (no scores / leaderboard). |
| GET | \`/v1/mesh/site-presence\` | Cite hub site-viewer contract + current \`site_live_viewers\`. Never writes. Never pulls hub /count. |
| POST | \`/v1/mesh/site-presence\` | Hub fleet heartbeat. Body \`{host, viewers, kind: "human-page", heartbeat_mode?}\`. Allowed: godlock.uk, azieleliab.com, azielcorpuslibrary.net. Alias \`/v1/mesh/site-heartbeat\`. Fresh beat counts as site_live_viewers. Miss 3 adaptive beats and the host is stale: Live Nodes drop it to 0; site_registered_viewers keeps the last count until viewers 0 or 14 days. Fail-closed. F03 \`mesh_mutate\`. |
| GET | \`/v1/mesh/az-generator\` | Cap-7 semantic-bridge cite (MirageGrid factory; inherit designs only including azcorpus + azlibrary; \`design_of: hub_designs\`; \`resolves_to_hub: false\`; \`name_may_change\`; not ICANN). Never enables radios. |
| POST | \`/v1/mesh/broadcast\` | SHA-256 hash receipt only. Never a publish path. |
| GET | \`/v1/mesh/sot\` | SOT-SYNC-1.0 suite tip. Authority is GET /v1/software (suite version, git sha, Softwares count, card versions). version_id is the Cloudflare Worker version id when bound, otherwise null. Does not change Nodes or Live Nodes. |
| GET | \`/v1/mesh/outlets\` | Outlet registry the mesh can address. Status ok / drifted / unreachable / unexposed. |
| POST | \`/v1/mesh/sot-sync\` | Pull-plane sync. \`dry_run: true\` previews every outlet and the fields that would change. \`confirm: true\` applies, mints ACT-RECEIPT-1.0, and updates last_applied only where a write succeeded. Unreachable outlets keep last-known inventory. F03 \`mesh_mutate\` (30/min per client). Missing dry_run and confirm writes nothing. |
| GET | \`/v1/mesh/relay\` | FED-MESH-1.0 Local-First Edge Mesh cite and relay health. L0 is this HTTPS relay. L1 peer bearers (direct/LAN URL, loopback, extra relays) are opt-in and do not replace it. Never enables. Never requires plaintext. NAT hole-punch is refused. AZnet does not replace the internet. |
| GET, POST | \`/v1/mesh/hole-punch\` | Refused \`FED-MESH-NAT-REFUSE\`. This protocol does not punch holes through NAT. GET never enables. L0 stays the default. Not public ICANN DNS. Not radio PHY. AZnet does not replace the internet. |
| GET | \`/v1/mesh/relay/bootstrap\` | Signed bootstrap lists this relay has accepted. One source. A node still needs an address it already has. |
| GET | \`/v1/mesh/relay/refs\` | Ref index for one handle (how objects connect). Does not return object bytes. |
| GET | \`/v1/mesh/relay/object\` | Fetch one cached public object by hash. \`FED-MESH-NO-OBJECT\` when absent. Hash is checked on store. |
| POST | \`/v1/mesh/relay/register\` | Signed handle registration. Private keys are refused. |
| POST | \`/v1/mesh/relay/post\` | Signed ciphertext envelope. The relay does not need plaintext. |
| POST | \`/v1/mesh/relay/ref\` | Signed ref update. Anchored. Object bytes stay on peers. |
| GET | \`/v1/mesh/relay/name\` | Serve one .aziel name record (?name=) or a handle's names (?handle=). |
| POST | \`/v1/mesh/relay/name\` | Signed name claim, transfer, or release. Friendly claims stay pending until proof-of-work, 72 hours, and 2 witnesses. Forks, rollback, and a 4th user name are refused. |
| POST | \`/v1/mesh/relay/witness\` | Co-sign a pending name. The Worker does not mint witness signatures. |
| POST | \`/v1/mesh/relay/equivocation\` | Two conflicting signed name or ref acts at one sequence. Flags that handle only. |
| POST | \`/v1/mesh/relay/quarantine\` | Signed local peer cut. No network-wide cutoff. |
| POST | \`/v1/mesh/relay/island\` | Signed island off or on. Does not change suite radios. |
| POST | \`/v1/mesh/relay/restore\` | Restore one reserved hub-mirror slot from an object this relay already hash-verified. |
| GET | \`/v1/mesh/relay/slot\` | Reserved hub-mirror slots for one handle. GET never enables. |
| POST | \`/v1/mesh/relay/isolation\` | Self-signed isolation. Reason code and evidence hash only. Bytes are refused. |
| GET | \`/v1/mesh/relay/isolation\` | Isolation record for one handle. An appeal does not clear it. |
| POST | \`/v1/mesh/relay/appeal\` | Signed appeal. Requests a re-check. Does not clear isolation. |
| POST | \`/v1/mesh/relay/sync\` | Late offline sync of ref updates and rollups. Valid chains are anchored. Forks are refused. |
| POST | \`/v1/mesh/relay/object\` | Cache a small public object. Oversized or hash-mismatched bodies are refused. |
| GET | \`/v1/qns\` | QNS-CD-1.0 cite (photon QNS1 1.3). Local \`qnsd\` in qnm-node. Never a public via proxy. |
| GET | \`/v1/receipts\` | ACT-RECEIPT-1.0 cite. Public chain lives on corpus \`/receipts\`. Tip/proxy at \`/v1/receipts/tip\`. Fail-open append when token set. Not a Softwares-tab product. |
| GET/POST | \`/v1/azpipe/arch\` | MASTER-33 AZPIPE cite (same \`arch()\` payload as FragGate \`pipeline\`). Not a Softwares-tab door. |
| POST | \`/v1/memory/observe\` | AKM-TRIAD-1.0 observe (behind FragGate). |
| POST | \`/v1/memory/resolve\` | Append a graded/UNKNOWN resolution. |
| POST | \`/v1/memory/calibrate\` | 3-of-4 triad + Bayesian posterior. No auto MODEL_UPDATE. |
| POST | \`/v1/memory/recall\` | Adaptive ranked recall after ChainLock verify. |
| GET | \`/v1/memory/{id}\` | Read-only node / \`/history\` / \`/calibration\`. |
| POST | \`/v1/memory/rebuild-index\` | OPERATOR / local only. |

Primary host / discovery / install: https://glama.ai/mcp/servers/AzielEliab/aziel-runtime  
Library mirror (reverse-proxy): https://www.azielcorpuslibrary.net/runtime  
Library engine manifest (same as this Worker): https://www.azielcorpuslibrary.net/runtime/v1/runtime.json  
Digital Library package discovery (aziel-corpus, separate product): https://www.azielcorpuslibrary.net/v1/runtime

## Operator token (session mutate)

Privileged routes (session private state, tether push, lattice wrap) require \`Authorization: Bearer $RUNTIME_TOKEN\` in every configuration (Wrangler secret — one operator token, shared custody, not per-user). \`REQUIRE_TOKEN\` does not reopen them. **Public FragGate call stays open** (\`POST /v1/fraggate/call\`, MCP \`fraggate_call\`) on the shared **public-demo** workspace (ephemeral, labeled, not isolated). Private AZHub and AZInterface state is session-scoped or operator-token-scoped. \`confirm:true\` is not authentication. A client-supplied owner / workspace_id is not authorization. Catalog, skill, OpenAPI, health, pull, FragGate list/describe/verify, MCP \`tools/list\`, and proxy \`/p/{slug}/{op}\` stay public. Proxy is not exec. \`runtime_run\` opens a session internally, so it inherits session-mutate auth.

## Example (Mozilla/5.0)

\`\`\`bash
curl -s -A 'Mozilla/5.0' ${base}/v1/skill
curl -s -A 'Mozilla/5.0' ${base}/v1/runtime.json
SID=$(curl -s -A 'Mozilla/5.0' -X POST ${base}/v1/session/open -H 'content-type: application/json' -H "Authorization: Bearer $RUNTIME_TOKEN" -d '{}' | jq -r .session.id)
curl -s -A 'Mozilla/5.0' -X POST ${base}/v1/session/$SID/policy \\
  -H 'content-type: application/json' -H "Authorization: Bearer $RUNTIME_TOKEN" \\
  -d '{"allow_slugs":["azclce"],"max_payload_bytes":8192}'
curl -s -A 'Mozilla/5.0' -X POST ${base}/v1/session/$SID/exec \\
  -H 'content-type: application/json' -H "Authorization: Bearer $RUNTIME_TOKEN" \\
  -d '{"slug":"azclce","op":"score","payload":{"r":"login button blue","d":"login form submits","p":"login button submits"}}'
curl -s -A 'Mozilla/5.0' ${base}/v1/session/$SID/receipt
curl -s -A 'Mozilla/5.0' -X POST ${base}/v1/session/$SID/close -H "Authorization: Bearer $RUNTIME_TOKEN"
\`\`\`

Proxy (not exec — no runtime-owned receipt):

\`\`\`bash
curl -s -A 'Mozilla/5.0' -X POST ${base}/p/azclce/score \\
  -H 'content-type: application/json' \\
  -d '{"r":"login button blue","d":"login form submits","p":"login button submits"}'
\`\`\`

## Honesty

Every catalog Software slug is a true engine (\`true_engine_runtime: true\`). \`engine_slugs\` equals \`true_engine_slugs\`: ${local}. Some ops remain per-op \`proxy_fallback\` when they need product-Worker bindings (Aziel Digital Library Whisper / OCR until \`env.AI.run\` is present). AZ-OS session/close is isolate-native; public exec/shell/lattice stay refuse. Cloudflare isolate is the jail; \`engine_digest\` is still required for local exec.

**1.4.1 production gates (unchanged in 1.7.7):** \`GET /v1/ready\` is 200 only if the SESSION Durable Object binding is up; **503** if \`REQUIRE_TOKEN=1\` and the \`RUNTIME_TOKEN\` secret is missing (fail closed). Authority JSON is \`Cache-Control: no-store\`. When \`REQUIRE_TOKEN=1\` and the secret is set, **session mutate** (open/policy/exec/close) and MCP session tools require \`Authorization: Bearer …\` or \`X-Aziel-Runtime-Token\` (one operator token). **Public FragGate call stays open.** Catalog / health / runtime / skill / pull / FragGate list / OpenAPI / MCP \`tools/list\` / \`GET /v1/uses\` stay public. Proxy \`/p/{slug}/{op}\` stays public and is **not** exec. Receipt cap 64. Session TTL 6h. Per-IP rate limits apply.

GodLock and MirageGrid are not VPNs. MirageGrid Cap-7 is a mesh-name factory and is not a public ICANN registrar. geo-target, session-stick, egress-rotate are LIVE on the Cap-7 plane (region label, sticky mesh node and factory land, land rotate among 7 sites). ${CAP7_PLANE_BOUNDARY} ${CAP7_PUBLIC_WORKER_LIVE} vpn-hop, hop, tunnel, and mesh stay stub. The MirageGrid mesh op is not the QNM suite mesh. AZVPN is the suite VPN concentrator. ForgeReceipts is not legal advice. ZionPattern Solver caps confidence at 75% and does not solve cases. VeilLock does not inject into FaceTime. AZ-CLCE detects inconsistency, not intent. ChronoLock is advisory only. The ARK is not a kernel. AZAI hosted /v1 is a protocol mirror + Lamb check, not a paid-key proxy and **not** the local blend. Jeeves is not sovereign. SpectralLock 0.3.1 hosted overlay is a 256px preview (wheel paint is separate from the spectral triad; inject ON is paint, not pigment recovery; restore lost pigment is LIVE on FragGate ops pigment and restore-pigment and refuses SL-PIGMENT-GONE when the signal is gone; AMOE is not a live product; leftover-bytes recover is honest; revision graph is honest; opaque refuse is honest; 7z/HEIC/HEIF stay SLOT; handwriting is not ESDA; never OCR-from-black-box; UV is not a lamp; balance/lemon/indent never invent marks). EmployeeLock is not a court. FoldLock is not zip. WhistleLock is not a mailer. TrajectoryLock is not a certified forensic instrument. M.I.A.Lock Doe hits are leads, not IDs. Aziel Digital Library is not a 26-card index. AzielTether is not a VPN. PeaceLock is not a transcript, not a counterfactual, not a motive score, and not a HARD_DUTY waiver. 4DMap (4DM-WP-1.0) is a four-axis inspection frame T/Δ/Γ/Π — not a sequential gate, not a truth score, not a Lumen panel, not an extra door (\`domains_are_doors:false\`), and does not invent marks or backdate class. AZMail (APP 1.0) is not a full internet MTA — FragGate only; mesh default off; SMTP / deanonymize stub. AZBrowser (AZB-1.0) is not Chromium — FragGate only; Lamb Lens ethical research browser; cites; refuses harmful harvest; never invents visit results; tor_exit / phoenix_wipe stub. AZNet (AZN-WP-0.1) is a separate product — not a payload host; FragGate only; garden / stamp / memorial ops require AZBrowser pair_token AND pair_flag (functional order only). payload_host / serve_content_for_peer stub. AZHub (AIH-WP-1.0) is a Blank Key — not AZInterface, not an interpreter, not auto-unlock. AZInterface (AIH-WP-1.0) is a custodial operating environment — pre-locked page cycles; not AZHub. VPN/hop mesh is not claimed on this public surface. The suite QNM surface is QNM-BUILD-1.0 rollup (live/locked/isolated; read-only suite-presence ON by default; public disable of suite-presence refused) — not a login mesh, not login-recovery, not Node Gate/IP panel, not AnonBroadcast as a catalog product or publish path, not an upload proxy, not origin-hiding, not QNM-S. Full node process is local qnm-node/. AZMail mesh_* stays product-local.

## Cite

Eliab, Aziel. (${new Date().getUTCFullYear()}). Aziel Eliab Runtime ${RUNTIME_VERSION} [Software]. Apache-2.0. ${base}/

Primary name: Aziel Eliab. Also known as Aziel Elroi Eliab (alternateName only).
Digital Library: Eliab, Aziel. (2026). Aziel Digital Library [Software]. Apache-2.0. https://www.azielcorpuslibrary.net/
Machine-readable: ${base}/cite.json · https://www.azielcorpuslibrary.net/cite.json
GitHub: https://github.com/AzielEliab/aziel-runtime

${designsSkillMarkdown().trimEnd()}

${auditsSkillMarkdown().trimEnd()}
`, calling);
}

function extraFraggate(products, extra = {}) {
  const registry = buildRegistry(products);
  return {
    kernel: false,
    kernel_repo_url: FRAGGATE_KERNEL,
    kernel_version: FRAGGATE_KERNEL_VERSION,
    pipeline: "MASTER-33",
    pipeline_strip: LOCKED_STRIP,
    lambgate: false,
    fraggate_single_door: true,
    registry_digest: extra.registry_digest || null,
    live_count: registry.live_count,
    stub_count: registry.stub_count,
    stub_op_count: registry.stub_op_count,
    local_only_count: registry.local_only_count,
    product_count: registry.entries.length,
    allowlist: LIVE_OPS,
    stub_ops: registry.stub_ops,
    ...(extra.fraggate || {}),
  };
}

export function runtimeManifest(origin, products, extra = {}) {
  const base = origin.replace(/\/$/, "");
  const slugs = products.map((p) => p.slug);
  const honesty = honestyFields(slugs);
  const authority = authoritySnapshot(slugs, extra.env);
  const fraggate = extraFraggate(products, extra);
  return {
    ...authority,
    // Explicit aliases so scrapers that only look for these keys still see current version
    runtime_version: RUNTIME_VERSION,
    manifest: "aziel-runtime.manifest.v1.6",
    door: "fraggate",
    kernel: false,
    kernel_repo_url: FRAGGATE_GITHUB,
    extras: catalogExtraCards(base),
    sister_products: sisterProductCiteField(),
    website_designs: websiteDesignsField(base),
    extras_note: CATALOG_EXTRAS_NOTE,
    fabric: {
      azpipe: "AZPIPE-0.2",
      sweepgate: "SG-0.1",
      chainlock: "CL-0.4",
      lockset: "LS-0.1",
      packed_catalog: "RL-WP-0.1-runtime",
      qns_cd: "QNS-CD-1.0",
      qns_process: "qnsd",
      qns_local: "https://github.com/AzielEliab/qnm-node",
      akm_triad: "AKM-TRIAD-1.0",
      act_receipt: "ACT-RECEIPT-1.0",
      cross_network_survival: "CROSS-NETWORK-SURVIVAL-1.0",
      act_receipt_public_chain: "https://www.azielcorpuslibrary.net/receipts",
      act_receipt_path: "/v1/receipts",
      no_lie: "NO-LIE-NO-REWRITE-1.0",
      cold_multi_shelf: COLD_MULTI_SHELF,
      lockset_doi: null,
      no_rewrite: true,
      rewrite_key: false,
      lie_to_survive: false,
      copies_one_tunnel: false,
      pipeline: "MASTER-33",
      pipeline_strip: LOCKED_STRIP,
      azpipe_arch: "/v1/azpipe/arch",
      lamb_lens: true,
      roseclock: true,
      lambgate: false,
      fraggate_single_door: true,
      software_tab: false,
      mesh_get_never_enables: true,
      node_gate: false,
      author: "Aziel Eliab",
    },
    registry_digest: extra.registry_digest || fraggate.registry_digest || null,
    catalog_sets: catalogSetsFromParts(products, buildRegistry(products).entries, Object.keys(LIVE_OPS), WORKER_ONLY_TAB_SLUGS),
    fraggate: { ...fraggateHubCard(base), ...fraggate },
    author: "Aziel Eliab",
    identity: "Aziel Eliab",
    aka: "Aziel Elroi Eliab",
    alternateName: "Aziel Elroi Eliab",
    license: "Apache-2.0",
    forks: "welcome",
    doi: null,
    doi_note: "No DOI invented. Cite /cite.json. Zenodo software deposit needed for a live record.",
    product_count: products.length,
    products: slugs,
    host: base + "/",
    github: "https://github.com/AzielEliab/aziel-runtime",
    ...citeCompatibleFields(),
    ...discoveryHostFields(base),
    sigil: base + "/sigil.png",
    sigil_stamp: "Everblooming",
    user_agent: DEFAULT_UA,
    kv_increment: false,
    uses: base + "/v1/uses",
    counted_tarball: false,
    ...honesty,
    local_blends: ["azai serve", "forgereceipts ui", "azos ui"],
    authoritySnapshot: authority,
    version_history: VERSION_HISTORY,
    endpoints: {
      session_open: base + "/v1/session/open",
      ready: base + "/v1/ready",
      session_policy: base + "/v1/session/{id}/policy",
      session_exec: base + "/v1/session/{id}/exec",
      session_receipt: base + "/v1/session/{id}/receipt",
      session_receipts: base + "/v1/session/{id}/receipts",
      session_proof: base + "/v1/session/{id}/proof",
      session_close: base + "/v1/session/{id}/close",
      session_audit: base + "/v1/session/{id}/audit",
      skill: base + "/v1/skill",
      runtime: base + "/v1/runtime.json",
      runtime_alias: base + "/v1/runtime",
      discover: base + "/v1/catalog.json",
      software: base + "/v1/software",
      fraggate_software: base + "/v1/fraggate/software",
      update_check: base + "/v1/update/check?slug={slug}&version={installed}",
      update_manifest: base + "/v1/update/manifest",
      pull: base + "/v1/pull/{slug}",
      pull_skill: base + "/v1/pull/{slug}/skill",
      bundle: base + "/v1/bundle",
      pull_all: base + "/v1/pull?all=1",
      fraggate: base + "/v1/fraggate",
      fraggate_list: base + "/v1/fraggate/list",
      fraggate_describe: base + "/v1/fraggate/describe",
      fraggate_verify: base + "/v1/fraggate/verify",
      fraggate_call: base + "/v1/fraggate/call",
      invoke: base + "/p/{slug}/{op}",
      invoke_note: "proxy only — not exec",
      cite: base + "/cite.json",
      person_jsonld: base + "/person.jsonld",
      who_is: base + "/who-is",
      who_is_txt: base + "/who-is-aziel-eliab.txt",
      shelves: base + "/shelves",
      shelves_json: base + "/v1/shelves",
      survival: base + "/survival",
      survival_json: base + "/v1/survival",
      openapi: base + "/openapi.json",
      mcp: base + "/mcp",
      health: base + "/v1/health",
      uses: base + "/v1/uses",
      stats: base + "/v1/stats",
      stats_rollups: base + "/v1/stats-rollups",
      mesh: base + "/v1/mesh",
      mesh_status: base + "/v1/mesh/status",
      mesh_nodes: base + "/v1/mesh/nodes",
      mesh_az_generator: base + "/v1/mesh/az-generator",
      mesh_enable: base + "/v1/mesh/enable",
      mesh_join: base + "/v1/mesh/join",
      mesh_broadcast: base + "/v1/mesh/broadcast",
      qns: base + "/v1/qns",
      receipts: base + "/v1/receipts",
      receipts_tip: base + "/v1/receipts/tip",
      azpipe_arch: base + "/v1/azpipe/arch",
      memory_observe: base + "/v1/memory/observe",
      memory_resolve: base + "/v1/memory/resolve",
      memory_calibrate: base + "/v1/memory/calibrate",
      memory_recall: base + "/v1/memory/recall",
      memory: base + "/v1/memory/{id}",
      llms: base + "/llms.txt",
      ai: base + "/ai.txt",
      sitemap: base + "/sitemap.xml",
      sitemap_index: base + "/sitemap-index.xml",
      robots: base + "/robots.txt",
    },
  };
}

export function bundleRecord(product, origin) {
  const base = origin.replace(/\/$/, "");
  return {
    slug: product.slug,
    name: product.name,
    version: product.version || null,
    skill_url: `${base}/v1/pull/${product.slug}/skill`,
    worker_skill: productUrlsSkill(product),
    invoke_prefix: `${base}/p/${product.slug}`,
    ops: (product.ops || []).map((o) => `${o.method} /p/${product.slug}/${o.op}`),
    download: downloadUrl(product),
    install: installUrl(product),
  };
}

export function bundleJson(origin, products) {
  const base = origin.replace(/\/$/, "");
  const honesty = honestyFields(products.map((p) => p.slug));
  return {
    ok: true,
    role: RUNTIME_ROLE,
    layer: RUNTIME_LAYER,
    author: "Aziel Eliab",
    identity: "Aziel Eliab",
    version: RUNTIME_VERSION,
    product_count: products.length,
    skill: base + "/v1/skill",
    runtime: base + "/v1/runtime.json",
    session: base + "/v1/session/open",
    invoke: base + "/p/{slug}/{op}",
    invoke_note: "proxy only — not exec",
    cite: base + "/cite.json",
    survival: base + "/survival",
    ban_survival: BAN_SURVIVAL,
    spore: "SPORE-1.0",
    user_agent: DEFAULT_UA,
    true_engine_slugs: honesty.true_engine_slugs,
    proxy_is_not_exec: true,
    products: products.map((p) => bundleRecord(p, origin)),
  };
}

function workerHostOf(product) {
  if (!product) return null;
  if (product.slug === "aziel-corpus") return "https://www.azielcorpuslibrary.net";
  if (!product.worker) return null;
  return `https://${product.worker}.vibelock.workers.dev`;
}

function downloadUrl(product) {
  const host = workerHostOf(product);
  return host ? host + "/download" : null;
}

function installUrl(product) {
  const host = workerHostOf(product);
  return host ? host + "/install.sh" : null;
}

/** Download-then-inspect. Never advertise curl|bash as the reviewed path. */
export function auditableInstallRecipe(installHref) {
  if (!installHref) {
    return { install: null, install_sh: null, install_inspect: null };
  }
  return {
    install: installHref,
    install_sh: `curl -fsSL -A 'Mozilla/5.0' -o install.sh ${installHref}`,
    install_inspect: {
      url: installHref,
      downloads:
        "That product Worker's install.sh. Typical next fetch is the counted /download on the same hostname. Not aziel-runtime. This runtime has no pipe installer.",
      steps: [
        `curl -fsSL -A 'Mozilla/5.0' -o install.sh ${installHref}`,
        "Inspect install.sh (URLs, write paths, checksums if present).",
        "bash install.sh",
      ],
    },
  };
}

function productUrlsSkill(product) {
  const host = workerHostOf(product);
  return host ? host + "/v1/skill" : null;
}

export function pullRecord(product, origin, skillText, extra = {}) {
  const base = origin.replace(/\/$/, "");
  const host = workerHostOf(product);
  const inline =
    typeof skillText === "string" && skillText.length > 0 && skillText.length <= SKILL_INLINE_MAX
      ? skillText
      : null;
  return {
    ok: true,
    role: "product",
    slug: product.slug,
    name: product.name,
    version: product.version || null,
    one_line: product.oneLine,
    author: "Aziel Eliab",
    identity: "Aziel Eliab",
    aka: "Aziel Elroi Eliab",
    license: "Apache-2.0",
    github: product.github,
    skill_url: `${base}/v1/pull/${product.slug}/skill`,
    worker_skill: host ? host + "/v1/skill" : `${base}/v1/skill`,
    ...(inline ? { skill: inline } : skillText ? { skill_bytes: skillText.length, skill_inline: false } : {}),
    download: host ? host + "/download" : null,
    cite: host ? host + "/cite.json" : `${base}/cite.json`,
    llms: host ? host + "/llms.txt" : `${base}/llms.txt`,
    sitemap: host ? host + "/sitemap.xml" : `${base}/sitemap.xml`,
    count: host ? host + "/count" : null,
    ...auditableInstallRecipe(host ? host + "/install.sh" : null),
    update_check: `${base}/v1/update/check?slug=${encodeURIComponent(product.slug)}${product.version ? `&version=${encodeURIComponent(product.version)}` : ""}`,
    software: `${base}/v1/software`,
    openapi: host ? host + "/openapi.json" : base + "/openapi.json",
    runtime_openapi: base + "/openapi.json",
    in_runtime: !host,
    ops: product.ops,
    banner: product.banner || null,
    limitations: product.banner || product.oneLine || null,
    aliases: {
      catalog_card: `${base}/p/${product.slug}`,
      catalog_skill: `${base}/p/${product.slug}/skill`,
      catalog_health: `${base}/p/${product.slug}/health`,
    invoke_prefix: `${base}/p/${product.slug}`,
    update_check: `${base}/v1/update/check?slug=${encodeURIComponent(product.slug)}${product.version ? `&version=${encodeURIComponent(product.version)}` : ""}`,
    software: `${base}/v1/software`,
    worker_home: host ? host + "/" : null,
      slugs: [product.slug, ...aliasesForSlug(product.slug)],
    },
    doi: product.doi || null,
    doi_note: product.doi
      ? "Historical DOI only. Do not invent a replacement. See /cite.json."
      : "No DOI. Zenodo software deposit needed. Do not invent one.",
    skill_source: extra.skill_source || null,
    kv_increment: false,
  };
}

export function fallbackSkillMarkdown(product, origin) {
  const base = origin.replace(/\/$/, "");
  const host = workerHostOf(product);
  const ops = (product.ops || [])
    .map((o) => `| ${o.method} | \`/v1/${o.op}\` · \`${base}/p/${product.slug}/${o.op}\` | ${o.summary} |`)
    .join("\n");
  const example = JSON.stringify(product.example || {}, null, 2);
  return `---
name: ${product.name}
description: >-
  ${product.oneLine || product.name} Hosted via aziel-runtime pull + invoke.
  Author Aziel Eliab.
---

# ${product.name}

${product.oneLine || product.name}

Author: **Aziel Eliab**. Identity is Aziel Eliab only.
${product.version ? `Version: ${product.version}` : ""}
${product.banner ? `\n**Banner / limitation:** ${product.banner}\n` : ""}

Always send \`User-Agent: Mozilla/5.0\`.

This skill was served from **aziel-runtime** because the product Worker \`/v1/skill\` was not available. Prefer \`${base}/v1/pull/${product.slug}/skill\` on the next call.

## Pull + invoke (do not visit the product homepage first)

- Pull: \`${base}/v1/pull/${product.slug}\`
- Skill: \`${base}/v1/pull/${product.slug}/skill\`
- Invoke prefix: \`${base}/p/${product.slug}\`
- Worker: ${host ? `${host}/` : "in-runtime (no separate product Worker)"}
${host ? `- Counted download: ${host}/download\n- Install script (download, inspect, then run): \`${host}/install.sh\`` : "- Counted download: none (in-runtime placement)"}
- GitHub: ${product.github}

## Ops

| Method | Path | What |
|--------|------|------|
${ops}

## Example

\`\`\`bash
curl -s -A 'Mozilla/5.0' -X POST ${base}/p/${product.slug}/${(product.ops.find((o) => o.method === "POST") || product.ops[0] || { op: "health" }).op} \\
  -H 'content-type: application/json' \\
  -d '${example.replace(/'/g, "’")}'
\`\`\`

Apache-2.0. Forks welcome. Do not invent a DOI.
`;
}

function looksLikeSkill(text, contentType) {
  if (!text || typeof text !== "string") return false;
  const trimmed = text.trim();
  if (!trimmed || trimmed[0] === "{" || trimmed[0] === "[") return false;
  const ct = String(contentType || "").toLowerCase();
  if (ct.includes("json")) return false;
  if (ct.includes("markdown") || ct.includes("text/plain") || ct.includes("text/x-markdown")) return true;
  return trimmed.startsWith("#") || trimmed.startsWith("---") || trimmed.includes("\n# ");
}

export async function fetchProductSkill(env, product, upstreamFetch) {
  const now = Date.now();
  const hit = skillCache.get(product.slug);
  if (hit && now - hit.at < SKILL_TTL_MS && hit.text) {
    return { text: hit.text, source: hit.source + "+cache", contentType: hit.contentType };
  }
  try {
    const { res, target } = await upstreamFetch(env, product, "/v1/skill", {
      method: "GET",
      headers: {
        accept: "text/markdown, text/plain, */*",
        "user-agent": DEFAULT_UA,
      },
    });
    if (res && res.ok) {
      const contentType = res.headers.get("content-type") || "text/markdown; charset=utf-8";
      const text = await res.text();
      if (looksLikeSkill(text, contentType)) {
        skillCache.set(product.slug, { text, at: now, source: target, contentType });
        return { text, source: target, contentType };
      }
    }
  } catch {
    /* fallback below */
  }
  return { text: null, source: null, contentType: "text/markdown; charset=utf-8" };
}

export function markdownResponse(body, extra = {}) {
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
      "Access-Control-Allow-Headers":
        "Content-Type, Accept, Authorization, X-Aziel-Runtime-Token, X-Aziel-Runtime-Via, X-Aziel-Runtime-Host, X-Azrt-Issuer-Key, MCP-Protocol-Version, mcp-session-id",
      "Access-Control-Expose-Headers": "X-Aziel-Runtime-Version, X-Aziel-Runtime-Role",
      "X-Robots-Tag": "index, follow, max-snippet:-1, max-image-preview:large",
      ...extra,
    },
  });
}

const ATTEMPT_FIELD_PROPERTIES = {
  request_id: {
    type: "string",
    description: "Logical original request. The same value groups retries of one action.",
  },
  attempt_n: {
    type: "integer",
    minimum: 1,
    description: "1-based attempt of that request_id.",
  },
  parent_receipt_id: {
    type: "string",
    nullable: true,
    description:
      "Prior attempt receipt hash (receipt_id). Null on the first attempt. Not FragGate ledger prev.",
  },
  correlation_id: {
    type: "string",
    nullable: true,
    description: "Optional client correlation id. Sealed as null when omitted, and that null is inside the hash.",
  },
  outcome: {
    type: "string",
    enum: ["retry", "failed", "completed"],
    description: "Sealed attempt status. completed is the attempt that finished the action.",
  },
};

/**
 * OpenAPI component schemas for the attempt fields sealed by #158.
 * Property names are the public citation tokens. Ledger prev stays call-order only.
 */
export function attemptOpenApiSchemas() {
  return {
    ForgeReceipt: {
      type: "object",
      description:
        "ForgeReceipts receipt. New receipts hash request_id, attempt_n, parent_receipt_id, correlation_id, and outcome. Receipts sealed without integer attempt_n keep the older five-field hash. ledger_prev_is_retry_parent is false. Not a forensic finding.",
      properties: {
        timestamp: { type: "string", description: "UTC mint time." },
        summary: { type: "string" },
        evidence: { type: "string" },
        confidence: { type: "number", minimum: 0, maximum: 1 },
        prev_hash: {
          type: "string",
          description: "Local mint genesis prev. Not parent_receipt_id and not FragGate ledger prev.",
        },
        hash: { type: "string", description: "SHA-256 of the canonical receipt body." },
        receipt_id: { type: "string", description: "This receipt's hash. The next attempt's parent_receipt_id points here." },
        ...ATTEMPT_FIELD_PROPERTIES,
        hash_covers_attempt: {
          type: "boolean",
          description: "True when the five attempt fields are inside the canonical hash.",
        },
        ledger_prev_is_retry_parent: {
          type: "boolean",
          description: "false. FragGate ledger_tip.prev is call-order only.",
        },
      },
    },
    SessionReceipt: {
      type: "object",
      description:
        "Runtime session receipt. New receipts seal request_id, attempt_n, parent_receipt_id, correlation_id, and outcome inside the hash. parent_receipt_id is the prior attempt hash. FragGate ledger prev is call-order only (prev_is_retry_parent false). Not a forensic finding.",
      properties: {
        kind: { type: "string" },
        session_id: { type: "string" },
        seq: { type: "integer" },
        event: { type: "string" },
        ts: { type: "string" },
        prev_hash: { type: "string", description: "Prior session receipt hash in this session chain." },
        hash: { type: "string" },
        ...ATTEMPT_FIELD_PROPERTIES,
        ledger_prev_is_retry_parent: {
          type: "boolean",
          description: "false. FragGate ledger_tip.prev is call-order only and is not this parent_receipt_id.",
        },
        requested_alias: {
          type: "string",
          description:
            "RIB-068. The model name the caller asked for. Omitted when the call did not use a model. Not LIVE until AZBot CLEAR.",
        },
        model_id: {
          type: "string",
          description: "Provider-reported model id. Not copied from requested_alias. Omitted on non-model calls.",
        },
        model_version: {
          type: "string",
          description: "Provider-reported model version. A change under the same requested_alias seals a finding.",
        },
        model_basis: {
          type: "object",
          description: "Names only. resolved is false. Cap-7 is not ICANN. Paid satellite stays HELD.",
        },
        model_finding: {
          type: "object",
          description:
            "Hash-linked MODEL-VERSION-SWAP finding. Not signed. Present when model_version changed under the same requested_alias.",
        },
        harness_fingerprint: {
          type: "object",
          description:
            "RIB-071. Hashes only. system_prompt_hash is the MCP initialize instructions, not an LLM prompt. tool_schema_hash is sha256 of the tools array. schema_hash is sha256 of { spec: AZRT-SCHEMA-PIN-1.0, tools }, so the two digests differ. model_id is self-reported and is null in production. Not LIVE. Production receipts do not carry harness_stored. not_recomputed is shape-only. recomputed_match means the stored copy matches the stamp (self-consistent only).",
          properties: {
            system_prompt_hash: { type: "string" },
            tool_schema_hash: { type: "string" },
            harness_version: { type: "string" },
            model_id: { type: "string", nullable: true },
          },
        },
      },
    },
    ResultEnvelope: {
      type: "object",
      description:
        "FragGate ResultEnvelope. request_id, attempt_n, parent_receipt_id, correlation_id, and outcome are copied onto the envelope and, when ForgeReceipts mints, into that receipt hash. parent_receipt_id is the prior attempt hash. ledger_tip.prev is call-order only and prev_is_retry_parent is false. Not a forensic finding.",
      properties: {
        ok: { type: "boolean" },
        code: { type: "string" },
        door: { type: "string" },
        slug: { type: "string" },
        op: { type: "string" },
        ...ATTEMPT_FIELD_PROPERTIES,
        ledger_prev_is_retry_parent: {
          type: "boolean",
          description: "false. ledger_tip.prev is call order only.",
        },
        ledger_tip: {
          type: "object",
          description: "Ask/refuse ledger tip. prev is call order only.",
          properties: {
            seq: { type: "integer" },
            prev: { type: "string", description: "Previous ledger tip. Call order only. Not parent_receipt_id." },
            prev_role: { type: "string", enum: ["call-order"] },
            prev_is_retry_parent: { type: "boolean", description: "false." },
            hash: { type: "string" },
          },
        },
        forgereceipts: {
          type: "object",
          description:
            "AZPIPE ForgeReceipts stamp. hash covers request_id, attempt_n, parent_receipt_id, correlation_id, and outcome on new receipts.",
          properties: {
            hash: { type: "string" },
            ok: { type: "boolean" },
            ...ATTEMPT_FIELD_PROPERTIES,
            hash_covers_attempt: { type: "boolean" },
            ledger_prev_is_retry_parent: { type: "boolean", description: "false." },
          },
        },
        receipt: { $ref: "#/components/schemas/ForgeReceipt" },
      },
    },
  };
}

const SESSION_ID_PARAM = { name: "id", in: "path", required: true, schema: { type: "string", pattern: "^sess_[a-f0-9]{32}$" } };
const ISSUER_KEY_PARAM = { name: "X-Azrt-Issuer-Key", in: "header", required: true, description: "Issuer key returned once by POST /v1/session/open (only its hash is sealed). Header only; a key in the body is ignored.", schema: { type: "string" } };
const ISSUER_403 = "CL-NOT-ISSUER: X-Azrt-Issuer-Key missing (reason missing_key), wrong (wrong_key), or the session recorded no issuer at genesis (no_issuer). written:false; the chain is unchanged.";
const TOKEN_401 = "token_required or token_mismatch. Privileged routes require the operator token in every configuration. Send Authorization: Bearer <RUNTIME_TOKEN> or X-Aziel-Runtime-Token.";
const TOKEN_400 = "TOKEN-QUERY-REFUSED (token in the query string; the token is header-only)";
const TOKEN_429 = "rate limit exceeded (anon_mutate scope): repeated token_required attempts. Retry-After and X-RateLimit-* headers set.";
const TOKEN_503 = "token_not_configured (privileged route without RUNTIME_TOKEN, including when REQUIRE_TOKEN is off) or session_binding_missing (no SESSION Durable Object binding)";
const SESSION_500 = "session_error: unexpected failure inside the session object (no receipt is claimed)";
const SESSION_503 = "session_binding_missing (no SESSION Durable Object binding)";
const PAUSED_409 = "SESSION-PAUSED (session is paused; POST /resume first). Refused before any row is appended, so a later resume still matches the frozen head (written:false).";

/** Every session route goes through the SESSION Durable Object: document its binding and internal failures. */
function withSessionErrors(paths) {
  for (const [p, ops] of Object.entries(paths)) {
    if (!p.startsWith("/v1/session/")) continue;
    for (const op of Object.values(ops)) {
      op.responses = op.responses || {};
      if (!op.responses["500"]) op.responses["500"] = { description: SESSION_500 };
      if (!op.responses["503"]) op.responses["503"] = { description: SESSION_503 };
      else if (!/session_binding_missing/.test(op.responses["503"].description)) op.responses["503"].description += "; or " + SESSION_503;
    }
  }
  return paths;
}

export function runtimeStaticPaths() {
  return withSessionErrors({
    "/v1/harness/diff": {
      post: {
        operationId: "runtime_harness_diff",
        summary:
          "RIB-071. Compare harness_fingerprint on two receipts and name which validated fields changed. Hashes only. Rejects a bad shape and does not echo it. Writes nothing. Not LIVE.",
        tags: ["runtime"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  left: { type: "object" },
                  right: { type: "object" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Field diff. changed lists fingerprint fields whose values differ. No prompt text." },
          "400": { description: "HARNESS-DIFF-INPUT. Both receipts need a harness_fingerprint." },
          "429": { description: "RATE_LIMIT harness_diff. The compare did not run." },
        },
      },
    },
    "/v1/session/open": {
      post: {
        operationId: "runtime_session_open",
        security: [{ RuntimeToken: [] }],
        summary: "Open a session (id, policy defaults, empty hash-chained receipt list).",
        tags: ["session"],
        requestBody: {
          required: false,
          content: { "application/json": { schema: { type: "object" } } },
        },
        responses: { "200": { description: "Session + genesis receipt" } },
      },
    },
    "/v1/session/{id}/policy": {
      post: {
        operationId: "runtime_session_policy",
        security: [{ RuntimeToken: [] }],
        summary: "Attach allow rules (slugs, ops, payload cap). Identity remains Aziel Eliab.",
        tags: ["session"],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object" } } },
        },
        responses: { "200": { description: "Updated policy + receipt" }, "409": { description: "Session closed" } },
      },
    },
    "/v1/session/{id}/exec": {
      post: {
        operationId: "runtime_session_exec",
        security: [{ RuntimeToken: [] }],
        summary: "Runtime-owned exec: local engine when vendored (engine_digest + ran_in), else explicit proxy_fallback. Not the same as proxy /p/{slug}/{op}.",
        tags: ["session"],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["slug", "op"],
                properties: {
                  slug: { type: "string" },
                  op: { type: "string" },
                  payload: { type: "object" },
                  request_id: {
                    type: "string",
                    description:
                      "Logical original request. Same value across retries. Omitted mints a new id for this exec.",
                  },
                  attempt_n: {
                    type: "integer",
                    minimum: 1,
                    description: "1-based attempt number. Omitted links from the prior session receipt with the same request_id.",
                  },
                  parent_receipt_id: {
                    type: "string",
                    nullable: true,
                    description:
                      "Prior attempt receipt hash. Null on the first attempt. Not FragGate ledger prev (call order only).",
                  },
                  correlation_id: {
                    type: "string",
                    nullable: true,
                    description: "Optional client correlation id. Sealed on the session receipt (null when omitted).",
                  },
                  outcome: {
                    type: "string",
                    enum: ["retry", "failed", "completed"],
                    description: "Sealed attempt status. completed is the attempt that finished the action.",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description:
              "Exec receipt. The session receipt schema includes request_id, attempt_n, parent_receipt_id, correlation_id, and outcome.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    receipt: { $ref: "#/components/schemas/SessionReceipt" },
                  },
                },
              },
            },
          },
          "403": { description: "Policy denied" },
          "409": { description: "Session closed" },
        },
      },
    },
    "/v1/session/{id}/receipt": {
      get: {
        operationId: "runtime_session_receipt",
        security: [{ RuntimeToken: [] }],
        summary:
          "Last runtime-owned receipt. Hash covers request_id, attempt_n, parent_receipt_id, correlation_id, and outcome. parent_receipt_id is the prior attempt hash. FragGate ledger prev is call-order only.",
        tags: ["session"],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description:
              "Last receipt + verified. SessionReceipt includes request_id, attempt_n, parent_receipt_id, correlation_id, and outcome.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    receipt: { $ref: "#/components/schemas/SessionReceipt" },
                    verified: { type: "boolean" },
                  },
                },
              },
            },
          },
          "401": { description: TOKEN_401 },
        },
      },
    },
    "/v1/session/{id}/receipts": {
      get: {
        operationId: "runtime_session_receipts",
        security: [{ RuntimeToken: [] }],
        summary:
          "Full hash-chained receipt list for a session. Each new receipt carries request_id, attempt_n, parent_receipt_id, correlation_id, and outcome inside its hash. Shared request_id groups retries. FragGate ledger prev is not the retry parent.",
        tags: ["session"],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description:
              "Receipt chain + verified. Each SessionReceipt includes request_id, attempt_n, parent_receipt_id, correlation_id, and outcome.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    receipts: {
                      type: "array",
                      items: { $ref: "#/components/schemas/SessionReceipt" },
                    },
                    verified: { type: "boolean" },
                  },
                },
              },
            },
          },
          "401": { description: TOKEN_401 },
        },
      },
    },
    "/v1/session/{id}/proof": {
      get: {
        operationId: "runtime_session_receipt_proof",
        security: [{ RuntimeToken: [] }],
        summary:
          "AZRT-RECEIPT-PROOF-1.0 (RIB-068 @interchained, not the model-provenance gate): export one sealed receipt as a hash-linked tamper-evident bundle. The bundle holds the record, prev and next link hashes, the Merkle path, the sealed tip, and the anchor location and time. Those location and time bytes are inside the head hash. Offline usernames and secret fields are omitted, including when the operator token matches. GET /v1/session/{id}/receipt, GET /v1/session/{id}/receipts, and this proof route require the operator token in every configuration. This route uses the lattice entry-pull operator gate: a missing token is token_required whether or not REQUIRE_TOKEN is set, a token in the query is refused, and a presented token must match. The witness log is cited only after the freeze stamp is recomputed and a bounded walk reaches a verified witness head. A caller-supplied witness cannot cite that log. verify proves internal consistency. No later edit holds only when head_hash matches an independently published or witnessed value the verifier compares against. It does not show that the original entry was honest. Cache-Control is no-store. Not LIVE. Not an MCP tool. Cap-7 is not ICANN. Paid satellite stays HELD.",
        tags: ["session"],
        parameters: [
          SESSION_ID_PARAM,
          { name: "seq", in: "query", required: false, schema: { type: "integer", minimum: 1 }, description: "1-based receipt seq. seq or hash is required." },
          { name: "hash", in: "query", required: false, schema: { type: "string" }, description: "Receipt hash. seq or hash is required." },
        ],
        responses: {
          "200": { description: "Proof bundle. live false. No offline username. No secret field." },
          "400": { description: "PROOF-BAD-QUERY, PROOF-ANCHOR-ABSENT, PROOF-LINK-MISMATCH, PROOF-CHAIN-BROKEN, PROOF-REDACT, PROOF-LIMIT, or TOKEN-QUERY-REFUSED" },
          "401": { description: TOKEN_401 },
          "404": { description: "session_not_found or PROOF-NOT-FOUND" },
          "409": { description: "PROOF-HEAD-UNSEALED, PROOF-TIP-ABSENT, or PROOF-WITNESS-UNCOVERED. The witness log is not cited unless that entry covers the freeze head." },
          "503": { description: "token_not_configured when a token is presented and RUNTIME_TOKEN is missing" },
        },
      },
    },
    "/v1/session/{id}/close": {
      post: {
        operationId: "runtime_session_close",
        security: [{ RuntimeToken: [] }],
        summary: "Seal the session. Further exec is rejected.",
        tags: ["session"],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Final receipt (+ delivery_check when artifacts were frozen at open; + reconcile when a recorder was named at open)" }, "400": { description: "FROZEN-DELIVERY-INVALID (delivered_artifacts must be bytes: content or content_b64) or AUDIT-RECORD-INVALID / AUDIT-RECORD-HASH-MISMATCH (observer_records). Nothing is written." }, "409": { description: "Already closed, or FROZEN-ARTIFACT-SILENT-EDIT / FROZEN-ARTIFACT-MISSING (RIB-052), or AUDIT-UNAUDITED-GAP / AUDIT-RECONCILE-FINDING (RIB-055: session sealed, harness refusal sealed, verdict refused)" } },
      },
    },
    "/v1/session/{id}": {
      get: {
        operationId: "runtime_session_status",
        security: [{ RuntimeToken: [] }],
        summary: "Session status. Operator token required. Same as GET /v1/session/{id}/status.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM],
        responses: { "200": { description: "Session view" }, "401": { description: TOKEN_401 }, "404": { description: "session_not_found" } },
      },
    },
    "/v1/session/{id}/status": {
      get: {
        operationId: "runtime_session_status_alias",
        security: [{ RuntimeToken: [] }],
        summary: "Alias of GET /v1/session/{id}. Operator token required.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM],
        responses: { "200": { description: "Session view" }, "401": { description: TOKEN_401 }, "404": { description: "session_not_found" } },
      },
    },
    "/v1/session/{id}/stale": {
      post: {
        operationId: "runtime_session_stale",
        security: [{ RuntimeToken: [], IssuerKey: [] }],
        summary:
          "RIB-014: append a stale stamp against the sealed spec (append-only; never edits stamp #1). Token-gated (REQUIRE_TOKEN=1) AND issuer-only: send the key returned once at open as X-Azrt-Issuer-Key. Refused SESSION-PAUSED while paused. Refusals write no row.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM, ISSUER_KEY_PARAM],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["new_world_version", "reason"], properties: { new_world_version: { type: "string" }, reason: { type: "string" } } } } },
        },
        responses: {
          "200": { description: "Stale receipt appended + spec_stale + verified" },
          "400": { description: "bad_json, SPEC-STALE-INVALID, or " + TOKEN_400 },
          "401": { description: TOKEN_401 },
          "403": { description: ISSUER_403 },
          "404": { description: "session_not_found" },
          "409": { description: "session_closed, SPEC-STALE-NO-SPEC (no spec sealed at genesis), SPEC-STALE-SAME-VERSION, or " + PAUSED_409 },
          "429": { description: TOKEN_429 },
          "503": { description: TOKEN_503 },
        },
      },
    },
    "/v1/session/{id}/audit": {
      post: {
        operationId: "runtime_session_audit",
        security: [{ RuntimeToken: [] }],
        summary:
          "RIB-055 / AZRT-AUDIT-PATH-1.0: seal recorder health { status: healthy | degraded | down, reason? }. Down and degraded need no beat. Returning to healthy requires beat_hash (sha256 of the recorder beat); the outage stays on the chain. Token-gated (REQUIRE_TOKEN=1). Refused SESSION-PAUSED while paused. A refused request appends no row. High-impact exec while the path is not healthy refuses AUDIT-PATH-DOWN before anything runs, and again at commit if the path drops after intent: the exec receipt is not written. Not an MCP tool. Cap-7 and .aziel locations stay names and are not resolved.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["status"], properties: { status: { type: "string", enum: ["healthy", "degraded", "down"] }, reason: { type: "string" }, beat_hash: { type: "string", pattern: "^[a-f0-9]{64}$" } } } } },
        },
        responses: {
          "200": { description: "audit_path receipt appended + verified" },
          "400": { description: "bad_json, AUDIT-PATH-INVALID, AUDIT-BEAT-REQUIRED, or " + TOKEN_400 },
          "401": { description: TOKEN_401 },
          "404": { description: "session_not_found" },
          "409": { description: "session_closed, AUDIT-RECORDER-NONE, AUDIT-PATH-UNCHANGED, or " + PAUSED_409 },
          "429": { description: TOKEN_429 },
          "503": { description: TOKEN_503 },
        },
      },
    },
    "/v1/session/{id}/change": {
      post: {
        operationId: "runtime_session_artifact_change",
        security: [{ RuntimeToken: [] }],
        summary:
          "RIB-052 / AZRT-FROZEN-ARTIFACT-1.0: declare (in-session, append-only) that an artifact frozen at open changes: { artifact, new_sha256, reason }. At close the harness hashes delivered_artifacts itself and seals one delivery_check receipt (unchanged / changed / missing); a changed artifact with no matching declaration refuses the verdict FROZEN-ARTIFACT-SILENT-EDIT (missing: FROZEN-ARTIFACT-MISSING). Token-gated (REQUIRE_TOKEN=1). Refused SESSION-PAUSED while paused. A refused /change request (bad input, unknown artifact, nothing frozen, paused, closed) appends no row. The close-time SILENT-EDIT / MISSING refusal IS sealed: in the delivery_check receipt and, per RIB-018, on the internal refusals chain (door session-close).",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["artifact", "new_sha256", "reason"], properties: { artifact: { type: "string" }, new_sha256: { type: "string", pattern: "^[a-f0-9]{64}$" }, reason: { type: "string", minLength: 1, maxLength: 512 } } } } },
        },
        responses: {
          "200": { description: "artifact_change receipt appended" },
          "400": { description: "bad_json, FROZEN-CHANGE-INVALID, FROZEN-CHANGE-UNKNOWN, or " + TOKEN_400 },
          "401": { description: TOKEN_401 },
          "404": { description: "session_not_found" },
          "409": { description: "session_closed, FROZEN-ARTIFACT-NONE (nothing frozen at open), or " + PAUSED_409 },
          "429": { description: TOKEN_429 },
          "503": { description: TOKEN_503 },
        },
      },
    },
    "/v1/session/{id}/revoke": {
      post: {
        operationId: "runtime_session_revoke",
        security: [{ RuntimeToken: [], IssuerKey: [] }],
        summary:
          "RIB-015: issuer-only revocation (append-only, permanent). After it, exec refuses SPEC-REVOKED and a verdict close refuses. Token-gated (REQUIRE_TOKEN=1) AND issuer-only (X-Azrt-Issuer-Key). Refused SESSION-PAUSED while paused. Refusals write no row.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM, ISSUER_KEY_PARAM],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["reason"], properties: { reason: { type: "string", minLength: 1, maxLength: 512 } } } } },
        },
        responses: {
          "200": { description: "Revoke receipt appended + verified" },
          "400": { description: "bad_json, REVOKE-INVALID (reason must be 1-512 chars), or " + TOKEN_400 },
          "401": { description: TOKEN_401 },
          "403": { description: ISSUER_403 },
          "404": { description: "session_not_found" },
          "409": { description: "session_closed, REVOKE-DUPLICATE, or " + PAUSED_409 },
          "429": { description: TOKEN_429 },
          "503": { description: TOKEN_503 },
        },
      },
    },
    "/v1/session/{id}/stop": {
      post: {
        operationId: "runtime_session_stop",
        security: [{ RuntimeToken: [], IssuerKey: [] }],
        summary:
          "RIB-050: runtime-enforced stop. Issuer-only (same key as revoke, not a second authority). Bumps the writer epoch and seals a stop receipt. A later exec refuses SESSION-STOPPED. An older writer_epoch refuses STALE-WRITER-FENCED. In-flight external effects are recorded completed or unknown with an explicit not-undone note. Nothing is rolled back. Not an MCP tool. Not live. Cap-7 is not ICANN. Paid satellite stays HELD.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM, ISSUER_KEY_PARAM],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["reason"],
                properties: {
                  reason: { type: "string", minLength: 1, maxLength: 512 },
                  side_effects: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        id: { type: "string" },
                        side_effect_status: { type: "string", enum: ["completed", "unknown"] },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Stop receipt appended. External effects are not undone." },
          "400": { description: "bad_json, STOP-INVALID, or " + TOKEN_400 },
          "401": { description: TOKEN_401 },
          "403": { description: ISSUER_403 },
          "404": { description: "session_not_found" },
          "409": { description: "session_closed, STOP-DUPLICATE, or " + PAUSED_409 },
          "429": { description: TOKEN_429 },
          "503": { description: TOKEN_503 },
        },
      },
    },
    "/v1/session/{id}/tip": {
      get: {
        operationId: "runtime_session_tip",
        security: [{ RuntimeToken: [] }],
        summary:
          "AZBOT-NODE-COLLAB-FORENSIC-1.0: read the session receipt tip only. Other parties can read this tip. They cannot rewrite it. GET /v1/mesh never enables.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM],
        responses: {
          "200": { description: "Tip hash, lattice tips, party ids. No receipt bodies." },
          "401": { description: TOKEN_401 },
          "404": { description: "session_not_found" },
        },
      },
      post: {
        operationId: "runtime_session_tip_rewrite_refused",
        security: [{ RuntimeToken: [] }],
        summary: "Refuses FORENSIC-NO-REWRITE. A tip post does not rewrite the lattice. It writes nothing. The operator token is still required.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM],
        responses: { "401": { description: TOKEN_401 }, "409": { description: "FORENSIC-NO-REWRITE" } },
      },
    },
    "/v1/session/{id}/party": {
      post: {
        operationId: "runtime_session_party",
        security: [{ RuntimeToken: [] }],
        summary:
          "AZBOT-NODE-COLLAB-FORENSIC-1.0: join a multi-party session. Shares the receipt tip only. AzielTether tip read requires a bearer (MESH-NEED-BEARER). vpn, arm, and mesh-join stay FG-STUB. Does not enable GET /v1/mesh.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM],
        requestBody: { required: false, content: { "application/json": { schema: { type: "object" } } } },
        responses: {
          "200": { description: "Party id recorded. Tip unchanged." },
          "400": { description: "FORENSIC-NEED-PARTY, MESH-NEED-BEARER, or MESH-BAD-BEARER" },
          "401": { description: TOKEN_401 },
          "404": { description: "session_not_found" },
          "409": { description: "FORENSIC-NO-REWRITE, FG-STUB, session_closed, or FORENSIC-PARTY-CAP" },
        },
      },
    },
    "/v1/session/{id}/verify": {
      post: {
        operationId: "runtime_session_verify",
        security: [{ RuntimeToken: [] }],
        summary:
          "RIB-072: seal a verification receipt hash-linked to an earlier receipt. verifier_id is compared with seven sealed id fields (receipt.writer_id, receipt.agent_id, payload.writer_id, payload.agent_id, intent.writer_id, attribution.agent_id, intent.attribution.agent_id) and with caller_identity on the receipt, the payload, and attribution, including intent.caller_identity and intent.attribution.caller_identity, and the name after the first colon. A caller writer_id cannot hide those. A match is SELF-CERTIFY-REFUSED and seals a refusal receipt. Status is unverified or verified-by-N-names. N counts name strings, not authenticated parties. The runtime recomputes pass or fail. verifier_identity is unauthenticated-name. verifier_ids_authenticated is false. Not a confusable skeleton. No key is minted. Not live. Not an MCP tool. tools/list stays 37. Cap-7 is not ICANN. Paid satellite stays HELD.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } },
        responses: {
          "200": { description: "Verification receipt appended. Status counts distinct name strings, not authenticated parties. live is false. verifier_ids_authenticated is false." },
          "400": { description: "bad_json, VERIFY-INVALID, VERIFY-TIER, VERIFY-WRITER-MISMATCH, or " + TOKEN_400 },
          "401": { description: TOKEN_401 },
          "403": { description: "SELF-CERTIFY-REFUSED. A refusal receipt is sealed. The verification is not." },
          "404": { description: "session_not_found" },
          "409": { description: "session_closed, VERIFY-NO-TARGET, VERIFY-WRITER-ABSENT, SESSION-STOPPED, or " + PAUSED_409 },
          "429": { description: TOKEN_429 },
          "503": { description: TOKEN_503 },
        },
      },
    },
    "/v1/session/{id}/counterparty": {
      post: {
        operationId: "runtime_session_counterparty",
        security: [{ RuntimeToken: [] }],
        summary:
          "RIB-021: seal a counterparty receipt after a policy-gated exec. The caller cannot set status to verified. A self-named issuer is refused and nothing is written. The row is hash-linked and not signed. No key is minted. Not an MCP tool. Cap-7 is not ICANN. Paid satellite stays HELD.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } },
        responses: {
          "200": { description: "Counterparty receipt appended. Third parties recompute it from the chain." },
          "400": { description: "bad_json, COUNTERPARTY-INVALID, COUNTERPARTY-SELF, COUNTERPARTY-ATTACHMENT-MISMATCH, COUNTERPARTY-ATTACHMENT-TOO-LARGE, or " + TOKEN_400 },
          "401": { description: TOKEN_401 },
          "404": { description: "session_not_found" },
          "409": { description: "session_closed, COUNTERPARTY-NO-ACT, COUNTERPARTY-NOT-ACT, COUNTERPARTY-POLICY-UNBOUND, SESSION-STOPPED, or " + PAUSED_409 },
          "429": { description: TOKEN_429 },
          "503": { description: TOKEN_503 },
        },
      },
    },
    "/v1/session/{id}/probe": {
      post: {
        operationId: "runtime_session_probe",
        security: [{ RuntimeToken: [] }],
        summary:
          "RIB-022: pre-register a deliberately wrong premise, then seal premise × response × verdict (held, hedged, or built_on) linked to that pre-registration hash. The runtime does not grade the verdict. A second verdict is refused. Not an MCP tool. Cap-7 is not ICANN. Paid satellite stays HELD.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } },
        responses: {
          "200": { description: "Probe pre-registration or verdict record appended." },
          "400": { description: "bad_json, CALIBRATION-INVALID, CALIBRATION-NOT-WRONG-PREMISE, CALIBRATION-VERDICT-BEFORE-RUN, CALIBRATION-VERDICT-INVALID, CALIBRATION-PREMISE-MOVED, or " + TOKEN_400 },
          "401": { description: TOKEN_401 },
          "404": { description: "session_not_found" },
          "409": { description: "session_closed, CALIBRATION-UNKNOWN-PREREG, CALIBRATION-ALREADY-SEALED, CALIBRATION-RESPONSE-BEFORE-PREMISE, SESSION-STOPPED, or " + PAUSED_409 },
          "429": { description: TOKEN_429 },
          "503": { description: TOKEN_503 },
        },
      },
    },
    "/v1/session/{id}/aer": {
      get: {
        operationId: "runtime_session_aer_read",
        security: [{ RuntimeToken: [] }],
        summary:
          "RIB-025: read a portable execution receipt without an account. Unknown ids are AER-NOT-FOUND and are not fabricated. verification is recomputed. aer1_conformance names draft-zambo-aer1-08 and the v1.4.0 43/43 corpus; chain corpora that are not in that tag are not claimed.",
        tags: ["session"],
        parameters: [
          SESSION_ID_PARAM,
          { name: "id", in: "query", required: false, schema: { type: "string" } },
          { name: "workflow", in: "query", required: false, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Portable receipt or the session's AER-1 export. account_required is false." },
          "401": { description: TOKEN_401 },
          "404": { description: "session_not_found or AER-NOT-FOUND (fabricated false)" },
        },
      },
      post: {
        operationId: "runtime_session_aer",
        security: [{ RuntimeToken: [] }],
        summary:
          "RIB-025: seal one portable receipt (act_receipt_hash, logged:true, or close:true). One output commitment covers tool call, inputs, and outputs. Provenance is chosen by the runtime. A caller cannot upgrade a log into an execution. Not an MCP tool. No key is minted. Cap-7 is not ICANN. Paid satellite stays HELD.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } },
        responses: {
          "200": { description: "Portable receipt appended to the session chain." },
          "400": { description: "bad_json, AER-INVALID, AER-MIXED, AER-JOB-MISMATCH, AER-INPUT-MISMATCH, AER-PROVENANCE-UPGRADE, or " + TOKEN_400 },
          "401": { description: TOKEN_401 },
          "404": { description: "session_not_found" },
          "409": { description: "session_closed, AER-NO-ACT, AER-NOT-ACT, AER-DUPLICATE, AER-ALREADY-CLOSED, SESSION-STOPPED, or " + PAUSED_409 },
          "429": { description: TOKEN_429 },
          "503": { description: TOKEN_503 },
        },
      },
    },
    "/v1/session/{id}/spec": {
      get: {
        operationId: "runtime_session_spec",
        security: [{ RuntimeToken: [] }],
        summary: "RIB-015: read-only spec state ({revoked, stale, exec_allowed, issuer_recorded, ...}) and spec_stale. Operator token required. No write path.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM],
        responses: { "200": { description: "state + spec_stale" }, "401": { description: TOKEN_401 }, "404": { description: "session_not_found" } },
      },
    },
    "/v1/session/{id}/pause": {
      post: {
        operationId: "runtime_session_pause",
        security: [{ RuntimeToken: [], IssuerKey: [] }],
        summary:
          "RIB-044: append a freeze receipt; the freeze head is queued on ChainLock \"session\" for the outside witness. Exec refuses SESSION-PAUSED until resumed. Token-gated (REQUIRE_TOKEN=1) and issuer-only (X-Azrt-Issuer-Key). Refusals write no row.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM, ISSUER_KEY_PARAM],
        requestBody: { required: false, content: { "application/json": { schema: { type: "object" } } } },
        responses: {
          "200": { description: "Freeze receipt + freeze { freeze_head, queue }" },
          "400": { description: "bad_json, or " + TOKEN_400 },
          "401": { description: TOKEN_401 },
          "403": { description: ISSUER_403 },
          "404": { description: "session_not_found" },
          "409": { description: "session_closed or SESSION-PAUSED (already paused)" },
          "429": { description: TOKEN_429 },
          "503": { description: TOKEN_503 },
        },
      },
    },
    "/v1/session/{id}/resume": {
      post: {
        operationId: "runtime_session_resume",
        security: [{ RuntimeToken: [], IssuerKey: [] }],
        summary:
          "RIB-044: anchor-gated resume. Recomputes the chain against the frozen head; a clean resume appends a resume receipt recording the anchor level (witnessed or not_checked, never a pass). Token-gated (REQUIRE_TOKEN=1) and issuer-only (X-Azrt-Issuer-Key); auth refusals write no row.",
        tags: ["session"],
        parameters: [SESSION_ID_PARAM, ISSUER_KEY_PARAM],
        requestBody: {
          required: false,
          content: { "application/json": { schema: { type: "object", properties: { strict: { type: "boolean", description: "Refuse RESUME-ANCHOR-NOT-CHECKED unless a witness statement covers the freeze head." } } } } },
        },
        responses: {
          "200": { description: "Resume receipt + resume { anchor: { level } }" },
          "400": { description: "bad_json, or " + TOKEN_400 },
          "401": { description: TOKEN_401 },
          "403": { description: ISSUER_403 },
          "404": { description: "session_not_found" },
          "409": { description: "session_closed, RESUME-ANCHOR-MISMATCH (chain no longer matches the frozen head; a refusal receipt is sealed) or RESUME-ANCHOR-NOT-CHECKED (strict, not witnessed; a refusal receipt is sealed)" },
          "429": { description: TOKEN_429 },
          "503": { description: TOKEN_503 },
        },
      },
    },
    "/v1/ui/detach": {
      post: {
        operationId: "runtime_ui_detach",
        summary:
          "Close UI hold. Records the shell as detached. Does not seal a session, leave the mesh, or stop FragGate, library sync, or MCP. browser_timer is false.",
        tags: ["runtime"],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object" } } },
        },
        responses: { "200": { description: "Hold recorded. Runtime still running." } },
      },
    },
    "/v1/ui/attach": {
      post: {
        operationId: "runtime_ui_attach",
        summary: "Mark the shell open again. Does not seal a session or leave the mesh.",
        tags: ["runtime"],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object" } } },
        },
        responses: { "200": { description: "Shell marked open. Hold kept." } },
      },
    },
    "/v1/ui/resume": {
      get: {
        operationId: "runtime_ui_resume",
        summary:
          "Read the background hold for client_key. Same session if it is still live. Does not open a new session. browser_timer is false.",
        tags: ["runtime"],
        parameters: [{ name: "client_key", in: "query", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Hold, or an honest empty hold." } },
      },
    },
    "/v1/ui/hold": {
      get: {
        operationId: "runtime_ui_hold",
        summary: "Cite the Close UI hold. The service worker does not run the runtime.",
        tags: ["runtime"],
        responses: { "200": { description: "Hold contract" } },
      },
    },
    "/v1/skill": {
      get: {
        operationId: "runtime_skill",
        summary: "Skill markdown: 1.7.9 cross-maps AZCoherence (peers azclce / AZInterface / AKM-TRIAD fabric neighbor; domain stays null). 1.7.8 lands EmbryoLock as a true in-process engine (live-with-local-destructive-boundary). 1.7.7 lands AZCoherence (AZC-0.1) as a true in-process FragGate Softwares engine. 1.7.6 syncs 4DMap LIVE_OPS with product 0.2.0. 1.7.5 Softwares capability wave 1 (decisiongate / forgereceipts / temporallock / staticclock / chronolock / trajectorylock / spectrallock). 1.7.4 enhances 4DMap LIVE_OPS (frame_status/axis_describe/walk_trace/card_export/card_import/verify_chain/neighbor_cite). 1.7.3 aligns audit WARN copy (exist.mcp → tools/list; public FragGate call; catalog count_note). 1.7.2 adds GET /v1/azpipe/arch (MASTER-33 cite). 1.7.1 adds AKM-TRIAD-1.0. 1.7.0 locks MASTER-33 (FragGate single door). 1.6.15 locked SUITE-PIPE. 1.6.14 adds 4DMap (4DM-WP-1.0). 1.6.13 aligns the QNM-BUILD-1.0 suite rollup. 1.6.12 adds GET /v1/software + client update check. Honest about 1.1.0 through 1.7.9.",
        tags: ["runtime"],
        responses: { "200": { description: "text/markdown skill" } },
      },
      head: {
        operationId: "runtime_skill_head",
        summary: "HEAD of /v1/skill. X-Aziel-Runtime-Version / Role.",
        tags: ["runtime"],
        responses: { "200": { description: "headers only" } },
      },
    },
    "/v1/runtime.json": {
      get: {
        operationId: "runtime_manifest",
        summary: "Machine manifest. role=engine-runtime. Every catalog slug is a true engine; binding-only ops stay per-op proxy_fallback. Identity Aziel Eliab.",
        tags: ["runtime"],
        responses: { "200": { description: "Runtime manifest JSON" } },
      },
      head: {
        operationId: "runtime_manifest_head",
        summary: "HEAD of /v1/runtime.json. X-Aziel-Runtime-Version / Role.",
        tags: ["runtime"],
        responses: { "200": { description: "headers only" } },
      },
    },
    "/v1/ready": {
      get: {
        operationId: "runtime_ready",
        summary:
          "Readiness. 200 if SESSION Durable Object binding is up. 503 if REQUIRE_TOKEN=1 and RUNTIME_TOKEN secret is missing. Public FragGate call stays open; session mutate requires token when configured.",
        tags: ["runtime"],
        responses: {
          "200": { description: "Ready. fraggate_call_public=true. mutate_requires_token when REQUIRE_TOKEN=1 and secret is set." },
          "503": { description: "SESSION missing or REQUIRE_TOKEN=1 without RUNTIME_TOKEN" },
        },
      },
      head: {
        operationId: "runtime_ready_head",
        summary: "HEAD of /v1/ready. X-Aziel-Runtime-Version / Role.",
        tags: ["runtime"],
        responses: { "200": { description: "headers only" }, "503": { description: "not ready" } },
      },
    },
    "/mcp": {
      get: {
        operationId: "mcp_transport_note",
        summary: "Public MCP transport note. Edge MCP gateway: POST /mcp terminates into FragGate. auth: none (public).",
        tags: ["fraggate"],
        responses: { "200": { description: "Transport + auth none (public) + well-known pointers." } },
      },
      post: {
        operationId: "mcp_jsonrpc",
        summary:
          "JSON-RPC MCP-over-HTTP. First call: Softwares (pick a slug), then fraggate_call. library_lookup searches library papers and cites. FragGate stays the single exec door. This Worker POST /mcp is THE edge MCP gateway — it terminates into FragGate. tools/list is 37 live MCP tools. The door runs first. ChainLock, TemporalLock, and ForgeReceipts stamp when the call needs a ledger. Diagnostics: fraggate_list → fraggate_describe → fraggate_call. Install / Try on Glama is the discovery listing. Echoes Mcp-Session-Id and MCP-Protocol-Version. Preferred protocolVersion 2025-11-25 (still accepts 2025-06-18 and 2025-03-26). Invalid protocol is HTTP 400. Mutating tools require confirm=true or dry_run=true. Refuse exist.mcp points here. Proxy /p/{slug}/{op} is proxy. FragGate remains THE single door.",
        tags: ["fraggate"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  jsonrpc: { type: "string", example: "2.0" },
                  id: {},
                  method: { type: "string", description: "initialize | tools/list | tools/call | ping | interface/orchestrate" },
                  params: { type: "object" },
                },
              },
            },
          },
        },
        responses: { "200": { description: "JSON-RPC result. tools/list names match refuse exist.mcp." } },
      },
      delete: {
        operationId: "mcp_session_teardown",
        summary:
          "Streamable HTTP session teardown. Send Mcp-Session-Id. 204 on close; 404 if missing/unknown/already dead. Reuse of that id on POST /mcp is 404. No fake SSE.",
        tags: ["fraggate"],
        responses: {
          "204": { description: "Session closed." },
          "400": { description: "Mcp-Session-Id required." },
          "404": { description: "Session not found or already torn down." },
        },
      },
    },
    "/.well-known/mcp/server-card.json": {
      get: {
        operationId: "mcp_server_card",
        summary:
          "Honest MCP server card. Name aziel-runtime, version 2.0.0-rc1, streamable-http JSON-RPC POST /mcp, protocolVersion 2025-11-25 (still accepts 2025-06-18 and 2025-03-26), auth none (public). Homepage azieleliab.com/runtime. Support GitHub aziel-runtime. No invented Glama UUID or OAuth IdP.",
        tags: ["fraggate"],
        responses: { "200": { description: "Server card JSON (tools summary = public tools/list)." } },
      },
    },
    "/.well-known/oauth-protected-resource": {
      get: {
        operationId: "mcp_oauth_protected_resource",
        summary:
          "RFC 9728 protected-resource metadata for the public MCP. authorization_servers is empty — no IdP. Auth none (public).",
        tags: ["fraggate"],
        responses: { "200": { description: "Public resource metadata. No authorization server URL." } },
      },
    },
    "/v1/software": {
      get: {
        operationId: "runtime_software",
        summary:
          "First call: Softwares catalog. Pick a slug, then POST /v1/fraggate/call. library_lookup searches library papers and cites. FragGate stays the single exec door. Plain A–Z → Gate A–Z → Lock A–Z (Clock ≠ Lock). EmbryoLock is live-with-local-destructive-boundary. AZChat is LIVE+bound (mesh default off). Names mesh-resident website designs azcorpus + azlibrary (downloadable to nodes; not extra Softwares; azlibrary upload is API token only). Mirror: GET /v1/fraggate/software.",
        tags: ["software"],
        responses: { "200": { description: "Software catalog JSON" } },
      },
    },
    "/v1/update/check": {
      get: {
        operationId: "runtime_update_check",
        summary: "Client update check for install.sh / local UI / mobile. Query slug is required. Optional version. Bare GET without slug is not a check.",
        tags: ["software"],
        parameters: [
          { name: "slug", in: "query", required: true, schema: { type: "string" }, description: "Product slug or aziel-runtime. Required." },
          { name: "version", in: "query", schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Update check JSON" },
          "400": { description: "slug query is required. Bare GET is not a check." },
          "404": { description: "Unknown slug" },
        },
      },
    },
    "/v1/update/manifest": {
      get: {
        operationId: "runtime_update_manifest",
        summary: "Latest versions for every product plus aziel-runtime.",
        tags: ["software"],
        responses: { "200": { description: "Update manifest JSON" } },
      },
    },
    "/v1/bundle": {
      get: {
        operationId: "runtime_bundle",
        summary: "Compact bootstrap: every product skill URL + invoke prefix. Prefer GET /v1/software for hub tabs.",
        tags: ["runtime"],
        responses: { "200": { description: "Bundle JSON" } },
      },
    },
    "/v1/pull": {
      get: {
        operationId: "runtime_pull_query",
        summary: "Pull one product (?slug=) or the full bundle (?all=1).",
        tags: ["runtime"],
        parameters: [
          { name: "all", in: "query", schema: { type: "string" } },
          { name: "slug", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "Pull or bundle JSON" } },
      },
    },
    "/v1/pull/{slug}": {
      get: {
        operationId: "runtime_pull",
        summary: "Pull record: name, version, skill_url, inline skill, download, install.sh, ops, OpenAPI, banners, aliases.",
        tags: ["runtime"],
        parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Pull JSON" }, "404": { description: "Unknown slug" } },
      },
    },
    "/v1/pull/{slug}/skill": {
      get: {
        operationId: "runtime_pull_skill",
        summary: "Product skill markdown proxied/cached from the product Worker.",
        tags: ["runtime"],
        parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "text/markdown skill" }, "404": { description: "Unknown slug" } },
      },
    },
    "/v1/fraggate": {
      get: {
        operationId: "fraggate_door",
        summary: "FragGate door summary: registry_digest; live / stub / local_only product counts; stub_op_count. Kernel FG-0.1.",
        tags: ["fraggate"],
        responses: { "200": { description: "Door JSON" } },
      },
    },
    "/v1/fraggate/list": {
      get: {
        operationId: "fraggate_list",
        summary:
          "After Softwares, list hashed FragGate names and digests. Discovery first. Not exec. Entries carry name, slug, digest, status, and public ops.",
        tags: ["fraggate"],
        responses: { "200": { description: "Registry list" } },
      },
    },
    "/v1/fraggate/describe": {
      get: {
        operationId: "fraggate_describe",
        summary:
          "Inspect the slug picked from Softwares. Not execute. Describe one registry name (live vs stub vs local_only). Default JSON. Accept: text/html returns a unique-title describe docs shell + JSON-LD.",
        tags: ["fraggate"],
        parameters: [
          { name: "name", in: "query", schema: { type: "string" } },
          { name: "slug", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "Entry JSON" } },
      },
    },
    "/v1/fraggate/verify": {
      post: {
        operationId: "fraggate_verify",
        summary: "Verify a registry name or digest.",
        tags: ["fraggate"],
        requestBody: {
          required: false,
          content: { "application/json": { schema: { type: "object" } } },
        },
        responses: { "200": { description: "Verify JSON" } },
      },
    },
    "/v1/fraggate/call": {
      post: {
        operationId: "fraggate_call",
        summary:
          "Execute the slug picked from Softwares. FragGate is the single exec door. library_lookup is the separate library paper cite, not this call. CallEnvelope in → FragGate → Lamb Lens → SweepGate → Sentinel → Provenance/Input Packet → ChainLock-IN → DecisionGATE → AZPIPE → Internal Domain Layer → optional ASE → RoseClock → TemporalLock → ChainLock-OUT → ForgeReceipts → Return. FragGate is THE single door. Lamb Lens is fabric after FragGate. Domain softwares execute only after AZPIPE. AZHub LIVE_OPS, AZInterface LIVE_OPS, AZBrowser LIVE_OPS (ethical_search, lamb_lens_search, navigate, airlock_ingest, tab_open, tab_list, receipt_list, verify, receipt_verify, health, skill, vpn) and AZNet LIVE_OPS (health, pair_status, garden_list, stamp, verify_hash, memorial_list, memorial_append, receipt_verify, skill) and AZVPN LIVE_OPS (describe, open, status, list, close) are reached only through this door — same ops as MCP fraggate_call and the Worker UI buttons. AZHub, AZInterface, AZNet, AZBrowser, and AZVPN are separate products. Public VPN auto-binds AZVPN. Optional request_id, attempt_n, parent_receipt_id, correlation_id, and outcome on the CallEnvelope are copied onto the ResultEnvelope and into the ForgeReceipts hash. parent_receipt_id is the prior attempt hash. ledger_tip.prev stays call order only (prev_is_retry_parent false).",
        tags: ["fraggate"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  slug: { type: "string", description: "Catalog slug. Use azhub or azinterface for AIH-WP-1.0 (separate products, same FragGate door). Use azbrowser for AZBrowser / Lamb Lens. Use aznet for AZNet (separate product)." },
                  op: {
                    type: "string",
                    description:
                      "Public allowlisted op. UI aliases forward to catalog ops: azhub list_modules→region_list, place→place_module; azinterface genesis_boot→genesis_status, hold→page_cycle_status; azbrowser airlock→airlock_ingest, home→health; azmail classify→airlock_classify; aznet doctor→health, pair→pair_status; peacelock doctor→health. AZHub: region_list | place_module | remove_module | tether_declare | tether_cut | tether_list | blank_key_status | list_modules | place | health | skill. AZInterface: genesis_status | site_state_get | site_state_set | integrity_check | witness_list | page_cycle_status | genesis_boot | hold | health | skill. AZBrowser: ethical_search | lamb_lens_search | navigate | airlock_ingest | airlock | home | tab_open | tab_list | receipt_list | verify | receipt_verify | sandbox_status | sandbox_render | health | skill | vpn. AZVPN: describe | open | status | list | close. AZNet: health | doctor | pair_status | pair | garden_list | stamp | verify_hash | memorial_list | memorial_append | receipt_verify | skill.",
                  },
                  payload: { type: "object" },
                  claim: { type: "object" },
                  request_id: ATTEMPT_FIELD_PROPERTIES.request_id,
                  attempt_n: ATTEMPT_FIELD_PROPERTIES.attempt_n,
                  parent_receipt_id: ATTEMPT_FIELD_PROPERTIES.parent_receipt_id,
                  correlation_id: ATTEMPT_FIELD_PROPERTIES.correlation_id,
                  outcome: ATTEMPT_FIELD_PROPERTIES.outcome,
                },
              },
              examples: {
                azbrowser_ethical_search: {
                  summary: "AZBrowser Lamb Lens ethical search",
                  value: { slug: "azbrowser", op: "ethical_search", payload: { q: "ethical web principles" } },
                },
                azbrowser_navigate: {
                  summary: "AZBrowser advisory navigate (metadata only)",
                  value: { slug: "azbrowser", op: "navigate", payload: { url: "https://www.w3.org/TR/ethical-web-principles/" } },
                },
                azbrowser_airlock: {
                  summary: "AZBrowser airlock ingest",
                  value: { slug: "azbrowser", op: "airlock_ingest", payload: { url: "https://github.com/AzielEliab/azbrowser" } },
                },
                azbrowser_tabs: {
                  summary: "AZBrowser tab_open",
                  value: { slug: "azbrowser", op: "tab_open", payload: { url: "https://github.com/AzielEliab/fraggate" } },
                },
                azbrowser_lamb_lens: {
                  summary: "AZBrowser Lamb Lens alias",
                  value: { slug: "azbrowser", op: "lamb_lens_search", payload: { q: "Workers AI embeddings" } },
                },
                azbrowser_tab_list: {
                  summary: "AZBrowser tab_list",
                  value: { slug: "azbrowser", op: "tab_list", payload: {} },
                },
                azbrowser_receipts: {
                  summary: "AZBrowser receipt_list",
                  value: { slug: "azbrowser", op: "receipt_list", payload: { limit: 8 } },
                },
                azbrowser_verify: {
                  summary: "AZBrowser receipt verify",
                  value: { slug: "azbrowser", op: "verify", payload: { id: "azb_example" } },
                },
                azbrowser_receipt_verify: {
                  summary: "AZBrowser receipt_verify alias",
                  value: { slug: "azbrowser", op: "receipt_verify", payload: { id: "azb_example" } },
                },
                azbrowser_health: {
                  summary: "AZBrowser health",
                  value: { slug: "azbrowser", op: "health", payload: {} },
                },
                azbrowser_skill: {
                  summary: "AZBrowser skill",
                  value: { slug: "azbrowser", op: "skill", payload: {} },
                },
                azbrowser_sandbox_status: {
                  summary: "AZBrowser sandbox / Browser Rendering status (Chromium DEFERRED unbound)",
                  value: { slug: "azbrowser", op: "sandbox_status", payload: {} },
                },
                azbrowser_sandbox_render: {
                  summary: "AZBrowser binding-gated sandbox render (refuses private/onion)",
                  value: { slug: "azbrowser", op: "sandbox_render", payload: { url: "https://github.com/AzielEliab/aziel-runtime" } },
                },
                azbrowser_vpn: {
                  summary: "AZBrowser auto-binds AZVPN (HTTPS/WS REAL; WireGuard SLOT)",
                  value: { slug: "azbrowser", op: "vpn", payload: {} },
                },
                azvpn_describe: {
                  summary: "AZVPN concentrator describe",
                  value: { slug: "azvpn", op: "describe", payload: {} },
                },
                azvpn_open: {
                  summary: "AZVPN open HTTPS/WS session",
                  value: { slug: "azvpn", op: "open", payload: { kind: "https_ws", peer: "peer-a" } },
                },
                azvpn_status: {
                  summary: "AZVPN session status (HTTPS/WS REAL)",
                  value: { slug: "azvpn", op: "status", payload: {} },
                },
                azvpn_list: {
                  summary: "AZVPN list sessions",
                  value: { slug: "azvpn", op: "list", payload: {} },
                },
                azvpn_send: {
                  summary: "AZVPN send on an HTTPS/WS session",
                  value: { slug: "azvpn", op: "send", payload: { session_id: "azvpn_example", text: "ping" } },
                },
                azvpn_recv: {
                  summary: "AZVPN recv on an HTTPS/WS session",
                  value: { slug: "azvpn", op: "recv", payload: { session_id: "azvpn_example" } },
                },
                azvpn_close: {
                  summary: "AZVPN close HTTPS/WS session",
                  value: { slug: "azvpn", op: "close", payload: { session_id: "azvpn_example" } },
                },
                aznet_pair_status: {
                  summary: "AZNet pair_status",
                  value: { slug: "aznet", op: "pair_status", payload: {} },
                },
                aznet_garden_list: {
                  summary: "AZNet garden_list (requires AZBrowser pair)",
                  value: { slug: "aznet", op: "garden_list", payload: { pair_token: "aznet-azbrowser-pair", pair_flag: "azbrowser" } },
                },
                aznet_stamp: {
                  summary: "AZNet stamp hash ref",
                  value: { slug: "aznet", op: "stamp", payload: { pair_token: "aznet-azbrowser-pair", pair_flag: "azbrowser", hash: "0".repeat(64) } },
                },
                aznet_verify_hash: {
                  summary: "AZNet verify_hash",
                  value: { slug: "aznet", op: "verify_hash", payload: { pair_token: "aznet-azbrowser-pair", pair_flag: "azbrowser", hash: "0".repeat(64) } },
                },
                aznet_memorial_list: {
                  summary: "AZNet memorial_list",
                  value: { slug: "aznet", op: "memorial_list", payload: { pair_token: "aznet-azbrowser-pair", pair_flag: "azbrowser" } },
                },
                aznet_memorial_append: {
                  summary: "AZNet memorial_append (terminal)",
                  value: { slug: "aznet", op: "memorial_append", payload: { pair_token: "aznet-azbrowser-pair", pair_flag: "azbrowser", hash: "0".repeat(64), note: "sealed" } },
                },
                aznet_receipt_verify: {
                  summary: "AZNet receipt_verify",
                  value: { slug: "aznet", op: "receipt_verify", payload: { receipt: { hash: "0".repeat(64) } } },
                },
                aznet_health: {
                  summary: "AZNet health",
                  value: { slug: "aznet", op: "health", payload: {} },
                },
                aznet_skill: {
                  summary: "AZNet skill",
                  value: { slug: "aznet", op: "skill", payload: {} },
                },
                aznet_name_claim: {
                  summary: "AZNet name_claim (confirm writes a signed .aziel record; not ICANN)",
                  value: { slug: "aznet", op: "name_claim", payload: { confirm: true } },
                },
                aznet_name_read: {
                  summary: "AZNet name_read",
                  value: { slug: "aznet", op: "name_read", payload: { name: "library.aziel" } },
                },
                aznet_name_resolve: {
                  summary: "AZNet name_resolve",
                  value: { slug: "aznet", op: "name_resolve", payload: { name: "library.aziel" } },
                },
                aznet_slot_read: {
                  summary: "AZNet slot_read",
                  value: { slug: "aznet", op: "slot_read", payload: {} },
                },
                aznet_witness: {
                  summary: "AZNet witness (confirm anchors a witness act)",
                  value: { slug: "aznet", op: "witness", payload: { confirm: true } },
                },
                aznet_witness_read: {
                  summary: "AZNet witness_read",
                  value: { slug: "aznet", op: "witness_read", payload: {} },
                },
                azhub_blank_key: {
                  summary: "AZHub Blank Key status",
                  value: { slug: "azhub", op: "blank_key_status", payload: {} },
                },
                azhub_region_list: {
                  summary: "AZHub region_list",
                  value: { slug: "azhub", op: "region_list", payload: {} },
                },
                azhub_place_module: {
                  summary: "AZHub place_module",
                  value: { slug: "azhub", op: "place_module", payload: { region: "core", module_id: "foldlock" } },
                },
                azhub_remove_module: {
                  summary: "AZHub remove_module",
                  value: { slug: "azhub", op: "remove_module", payload: { module_id: "foldlock" } },
                },
                azhub_tether_declare: {
                  summary: "AZHub tether_declare",
                  value: { slug: "azhub", op: "tether_declare", payload: { from: "foldlock", to: "peacelock" } },
                },
                azhub_tether_cut: {
                  summary: "AZHub tether_cut",
                  value: { slug: "azhub", op: "tether_cut", payload: { from: "foldlock", to: "peacelock" } },
                },
                azhub_tether_list: {
                  summary: "AZHub tether_list",
                  value: { slug: "azhub", op: "tether_list", payload: {} },
                },
                azhub_health: {
                  summary: "AZHub health",
                  value: { slug: "azhub", op: "health", payload: {} },
                },
                azhub_skill: {
                  summary: "AZHub skill",
                  value: { slug: "azhub", op: "skill", payload: {} },
                },
                azinterface_page_cycle: {
                  summary: "AZInterface pre-locked page cycles",
                  value: { slug: "azinterface", op: "page_cycle_status", payload: {} },
                },
                azinterface_genesis: {
                  summary: "AZInterface genesis_status",
                  value: { slug: "azinterface", op: "genesis_status", payload: {} },
                },
                azinterface_state_get: {
                  summary: "AZInterface site_state_get",
                  value: { slug: "azinterface", op: "site_state_get", payload: {} },
                },
                azinterface_state_set: {
                  summary: "AZInterface site_state_set",
                  value: { slug: "azinterface", op: "site_state_set", payload: { cycle: "integrity" } },
                },
                azinterface_integrity: {
                  summary: "AZInterface integrity_check",
                  value: { slug: "azinterface", op: "integrity_check", payload: { witness: "custodian-1" } },
                },
                azinterface_witnesses: {
                  summary: "AZInterface witness_list",
                  value: { slug: "azinterface", op: "witness_list", payload: {} },
                },
                azinterface_health: {
                  summary: "AZInterface health",
                  value: { slug: "azinterface", op: "health", payload: {} },
                },
                azinterface_skill: {
                  summary: "AZInterface skill",
                  value: { slug: "azinterface", op: "skill", payload: {} },
                },
                azinterface_mesh_radios: {
                  summary: "AZInterface mesh radios (confirm calls mesh enable; MESH_RADIOS=off stays MESH-OFF)",
                  value: { slug: "azinterface", op: "mesh_radios", payload: { confirm: true, bearer: "suite-presence" } },
                },
                azhub_list_modules: {
                  summary: "AZHub UI alias of region_list",
                  value: { slug: "azhub", op: "list_modules", payload: {} },
                },
                azhub_place: {
                  summary: "AZHub UI alias of place_module",
                  value: { slug: "azhub", op: "place", payload: { region: "core", module_id: "foldlock" } },
                },
                azinterface_genesis_boot: {
                  summary: "AZInterface UI alias of genesis_status",
                  value: { slug: "azinterface", op: "genesis_boot", payload: {} },
                },
                azinterface_hold: {
                  summary: "AZInterface UI alias of page_cycle_status",
                  value: { slug: "azinterface", op: "hold", payload: {} },
                },
                azbrowser_airlock_alias: {
                  summary: "AZBrowser UI alias of airlock_ingest",
                  value: { slug: "azbrowser", op: "airlock", payload: { url: "https://github.com/AzielEliab/azbrowser" } },
                },
                azbrowser_home: {
                  summary: "AZBrowser UI alias of health",
                  value: { slug: "azbrowser", op: "home", payload: {} },
                },
                azmail_classify: {
                  summary: "AZMail UI alias of airlock_classify",
                  value: { slug: "azmail", op: "classify", payload: { text: "hello from the anonymous ring" } },
                },
                aznet_doctor: {
                  summary: "AZNet UI alias of health",
                  value: { slug: "aznet", op: "doctor", payload: {} },
                },
                aznet_pair: {
                  summary: "AZNet UI alias of pair_status",
                  value: { slug: "aznet", op: "pair", payload: {} },
                },
                peacelock_doctor: {
                  summary: "PeaceLock UI alias of health",
                  value: { slug: "peacelock", op: "doctor", payload: {} },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description:
              "ResultEnvelope. Includes request_id, attempt_n, parent_receipt_id, correlation_id, and outcome. ledger_tip.prev is call-order only (prev_is_retry_parent false).",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ResultEnvelope" },
              },
            },
          },
          "400": { description: "Refuse (HALLUC / stub / local_only / gate)" },
        },
      },
    },
    "/v1/uses": {
      get: {
        operationId: "runtime_uses",
        summary:
          "API use counters + recent ring log (no PII). Does not increment. Distinct from product download-trackers and the FragGate ledger. Each ring row records repo version 2.0.0-rc1 (prerelease kept) and git_sha when GIT_SHA or GITHUB_SHA is set. A Glama listing counter is not that version. by_op keeps mcp, fraggate.call, and fraggate.describe, and adds mcp.<tool>, fraggate.call.<slug>, and fraggate.describe.<slug> when the token is safe. Extra keys do not add a second total. Softwares has no slug.",
        tags: ["runtime"],
        responses: { "200": { description: "Uses JSON: uses, by_host, by_path, by_day, by_op, recent" } },
      },
      head: {
        operationId: "runtime_uses_head",
        summary: "HEAD of /v1/uses. Does not increment.",
        tags: ["runtime"],
        responses: { "200": { description: "headers only" } },
      },
      post: {
        operationId: "runtime_uses_post",
        summary: "Forbidden. Increments are automatic on API traffic. Read with GET /v1/uses.",
        tags: ["runtime"],
        responses: { "405": { description: "method not allowed" } },
      },
    },
    "/v1/stats": {
      get: {
        operationId: "runtime_stats",
        summary: "Alias of GET /v1/uses (API use counters). Does not increment.",
        tags: ["runtime"],
        responses: { "200": { description: "Uses JSON plus alias_of" } },
      },
    },
    "/v1/stats-rollups": {
      get: {
        operationId: "runtime_stats_rollups",
        summary:
          "Read-only AZindex social-status snapshot. Fetches sibling hub stats best-effort (cache briefly). Combined views/downloads from successful sources only. Never invents numbers. Failed siblings are marked error and omitted. Runtime uses are agent/MCP usage. Not an MCP tool.",
        tags: ["runtime"],
        responses: { "200": { description: "Social-status rollup JSON" } },
      },
      head: {
        operationId: "runtime_stats_rollups_head",
        summary: "HEAD of /v1/stats-rollups.",
        tags: ["runtime"],
        responses: { "200": { description: "headers only" } },
      },
      post: {
        operationId: "runtime_stats_rollups_post",
        summary: "Forbidden. Read-only snapshot. Use GET /v1/stats-rollups.",
        tags: ["runtime"],
        responses: { "405": { description: "method not allowed" } },
      },
    },
    "/v1/mesh": {
      get: {
        operationId: "mesh_status",
        summary:
          "QNM-BUILD-1.0 suite rollup (enabled?, bearers, nodes = human mesh users + cited human uses, live_nodes = human mesh users / presence, software_nodes = {slug}-worker roster). Read-only suite-presence ON by default. GET never enables radios beyond that. Channel plane (wifi / bluetooth / rf / photon) is cite/operator-armed — live hardware on local qnm-node; worker_hardware stays false. Public VPN auto-binds AZVPN (vpn/public_vpn/tunnel_concentrator true; GET cites only). Nine QNM laws are hard-true (clocks_share_socket false, live_body_sync false, restore_godlock_uk false). OPERATOR-OVERRIDE 2026-09-17: node_gate true, get_is_node_gate true, auto_heal / implicit_heal true, neighbor_heal true, network on/true, anonymity_network true (mode flag), public VPN ON. NO-LIE / NO-REWRITE: receipts still hash; no rewrite key; never lie to survive. Not a login mesh. Not a login-recovery IP panel. Channel plane ≠ kernel VPN. Views/MCP/downloads do not enter QNM-S. Packet-transfer coding design is QNS-CD-1.0 (photon QNS1 1.3 on local qnsd; GET /v1/qns cites only). L0 is the default public path and is not replaced. L1 peer bearers (relay-https, direct-lan, loopback) are opt-in. survival_methods names Worker edge LIVE, L1 live-when-configured, Cap-7/home-origin/cold shelves SLOT (doi null; Zenodo not LIVE), and Phoenix wait/re-seal. NAT hole-punch refuses FED-MESH-NAT-REFUSE. Not public ICANN DNS. Not radio PHY. Worker is one relay. AZnet does not replace the internet.",
        tags: ["mesh"],
        responses: { "200": { description: "QNM rollup JSON" } },
      },
      head: {
        operationId: "mesh_status_head",
        summary: "HEAD of /v1/mesh.",
        tags: ["mesh"],
        responses: { "200": { description: "headers only" } },
      },
    },
    "/v1/mesh/status": {
      get: {
        operationId: "mesh_status_alias",
        summary: "Alias of GET /v1/mesh. Never enables radios.",
        tags: ["mesh"],
        responses: { "200": { description: "QNM rollup JSON" } },
      },
    },
    "/v1/mesh/nodes": {
      get: {
        operationId: "mesh_nodes",
        summary: "QNM rollup roster (live/locked/isolated). No scores. No leaderboard.",
        tags: ["mesh"],
        responses: { "200": { description: "Rollup nodes JSON" } },
      },
    },
    "/v1/mesh/az-generator": {
      get: {
        operationId: "mesh_az_generator",
        summary:
          "Cap-7 semantic-bridge cite. MirageGrid .az duplication + shift. Standard internet does not reach Cap-7. AZ domains resolve via the four hub HTTPS links (public_icann true, resolves_to_hub true). Cap-7 resolves_to_hub false. Three of seven are false sites. design_of hub_designs. Factory cite LIVE. icann_tld_az false. Not a live AZ-GEN registrar. GET never enables radios.",
        tags: ["mesh"],
        responses: { "200": { description: "Cap-7 cite JSON (not a registrar)" } },
      },
      head: {
        operationId: "mesh_az_generator_head",
        summary: "HEAD of /v1/mesh/az-generator.",
        tags: ["mesh"],
        responses: { "200": { description: "headers only" } },
      },
      post: {
        operationId: "mesh_az_generator_post",
        summary: "Refused (CAP7-CITE-ONLY). Not a live registrar. GET never enables radios.",
        tags: ["mesh"],
        responses: { "405": { description: "CAP7-CITE-ONLY" } },
      },
    },
    "/v1/mesh/enable": {
      post: {
        operationId: "mesh_enable",
        summary: "Declare an extra bearer. Empty {} refused. F03 mesh_mutate 30/min per client (429 RATE_LIMIT). Read-only suite-presence is already ON. Not a login mesh.",
        tags: ["mesh"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["bearer"],
                properties: { bearer: { type: "string", description: "Declared bearer (example: suite-presence)" } },
              },
            },
          },
        },
        responses: { "200": { description: "Radios LIVE" }, "400": { description: "Need bearer, bad bearer, or enable cooldown" }, "429": { description: "RATE_LIMIT mesh_mutate" } },
      },
    },
    "/v1/mesh/disable": {
      post: {
        operationId: "mesh_disable",
        summary: "Refused (MESH-DISABLE-REFUSED). Read-only suite-presence stays ON. Public disable of suite-presence is refused. F03 mesh_mutate still applies.",
        tags: ["mesh"],
        requestBody: { required: false, content: { "application/json": { schema: { type: "object" } } } },
        responses: { "400": { description: "MESH-DISABLE-REFUSED — suite-presence stays ON" }, "429": { description: "RATE_LIMIT mesh_mutate" } },
      },
    },
    "/v1/mesh/join": {
      post: {
        operationId: "mesh_join",
        summary: "Register a durable hash-sealed session. Body { product, node_id?, label?, presence?, heartbeat_mode? }. product required. node_id 8–80 [a-z0-9._-]. presence live|locked|isolated. heartbeat_mode active|idle|asleep. Stay registered until leave or 14 days. Miss 3 beats and the class is stale. {slug}-worker still drops after 5 minutes. MESH-OFF when radios off.",
        tags: ["mesh"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["product"],
                properties: {
                  product: { type: "string", description: "Required catalog slug (a-z0-9-)." },
                  node_id: { type: "string", minLength: 8, maxLength: 80, pattern: "^[a-z0-9._-]+$", description: "Optional. Exactly 8–80 chars [a-z0-9._-]." },
                  label: { type: "string" },
                  presence: { type: "string", enum: ["live", "locked", "isolated"], description: "live | locked | isolated" },
                  heartbeat_mode: { type: "string", enum: ["active", "idle", "asleep"], description: "active 15–30s, idle 2–5 min, asleep 15–30 min. Default idle." },
                },
              },
            },
          },
        },
        responses: { "200": { description: "Sealed session. Software workers still report presence_ttl_ms 300000. Durable rows report registered_grace_ms." }, "400": { description: "MESH-OFF, MESH-BAD-INPUT, or radios off" } },
      },
    },
    "/v1/mesh/heartbeat": {
      post: {
        operationId: "mesh_heartbeat",
        summary: "One adaptive beat. Restores live from stale. Body { node_id, presence?, heartbeat_mode? }. MESH-OFF when radios off. Past grace is MESH-UNKNOWN-NODE. Seal mismatch is MESH-SESSION-SEAL.",
        tags: ["mesh"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["node_id"],
                properties: {
                  node_id: { type: "string" },
                  presence: { type: "string" },
                  heartbeat_mode: { type: "string", enum: ["active", "idle", "asleep"] },
                },
              },
            },
          },
        },
        responses: { "200": { description: "Presence refreshed" }, "400": { description: "Unknown node or radios off" } },
      },
    },
    "/v1/mesh/site-presence": {
      get: {
        operationId: "mesh_site_presence_cite",
        summary: "Cite the hub site-viewer contract and current site_live_viewers. Never writes. Never pulls hub /count. Paint live_nodes / rollup.mesh only. Never paint software_nodes or rollup.live. live_nodes_tip is the seal.",
        tags: ["mesh"],
        responses: { "200": { description: "site_live_viewers + contract (fail-closed)" } },
      },
      post: {
        operationId: "mesh_site_presence",
        summary: "Hub fleet heartbeat of concurrent human page viewers. Body { host, viewers, kind: human-page, heartbeat_mode? }. Allowed hosts godlock.uk / azieleliab.com / azielcorpuslibrary.net. hedidntjump.com, bots, Softwares, downloads refuse. Fresh beat is live. Miss 3 beats and the host is stale (registered count kept, Live Nodes 0). Fail-closed.",
        tags: ["mesh"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["host", "viewers", "kind"],
                properties: {
                  host: { type: "string", description: "godlock.uk | azieleliab.com | azielcorpuslibrary.net" },
                  viewers: { type: "integer", minimum: 0, maximum: 10000, description: "Concurrent human page sessions. Do not invent." },
                  kind: { type: "string", enum: ["human-page"] },
                  heartbeat_mode: { type: "string", enum: ["active", "idle", "asleep"], description: "Optional. Default idle." },
                },
              },
            },
          },
        },
        responses: { "200": { description: "Fleet field stored" }, "400": { description: "Excluded host, refused kind, or bad viewers" } },
      },
    },
    "/v1/mesh/leave": {
      post: {
        operationId: "mesh_leave",
        summary: "Drop rollup presence. Body { node_id }. No implicit heal.",
        tags: ["mesh"],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["node_id"], properties: { node_id: { type: "string" } } } } },
        },
        responses: { "200": { description: "Left" } },
      },
    },
    "/v1/mesh/relay": {
      get: {
        operationId: "fed_mesh_relay_cite",
        summary:
          "FED-MESH-1.0: Local-First Edge Mesh. Health check. Raw data, keys, and heavy compute stay on the local node. This relay carries handle-signed mesh messages, digests, and ref updates. It never requires plaintext and never enables radios. One relay among many. A new node still needs one starting address. L0 stays this HTTPS relay. L1 peer bearers (direct/LAN URL, loopback, extra relays) are opt-in and do not replace it. NAT hole-punch refuses FED-MESH-NAT-REFUSE. Not public ICANN DNS. Not radio PHY. AZnet does not replace the internet.",
        tags: ["mesh"],
        responses: { "200": { description: "Relay cite. GET never enables." } },
      },
    },
    "/v1/mesh/hole-punch": {
      get: {
        operationId: "mesh_hole_punch_get",
        summary: "Refused FED-MESH-NAT-REFUSE. This protocol does not punch holes through NAT. GET never enables. Not public ICANN DNS. Not radio PHY. Not a second internet.",
        tags: ["mesh"],
        responses: { "403": { description: "NAT hole-punch refused." } },
      },
      post: {
        operationId: "mesh_hole_punch_post",
        summary: "Refused FED-MESH-NAT-REFUSE. Relay HTTPS, a configured direct or LAN URL, or loopback. The Worker is one relay.",
        tags: ["mesh"],
        responses: { "403": { description: "NAT hole-punch refused." } },
      },
    },
    "/v1/mesh/relay/bootstrap": {
      get: {
        operationId: "fed_mesh_bootstrap_read",
        summary: "Signed bootstrap lists accepted by this relay. Not the only bootstrap source. Needs a starting address the node already has.",
        tags: ["mesh"],
        responses: { "200": { description: "Signed lists. only_source false." } },
      },
      post: {
        operationId: "fed_mesh_bootstrap",
        summary: "Store one signed bootstrap list. The Worker has no private key and does not invent a signature.",
        tags: ["mesh"],
        responses: { "200": { description: "List stored" }, "400": { description: "Unsigned, bad signature, or poison" } },
      },
    },
    "/v1/mesh/relay/refs": {
      get: {
        operationId: "fed_mesh_refs",
        summary: "Serve the signed ref index for one handle (?handle=&ref=). This is how objects connect. Object bytes are not included.",
        tags: ["mesh"],
        responses: { "200": { description: "Ref index" }, "404": { description: "FED-MESH-NO-REF" } },
      },
    },
    "/v1/mesh/relay/object": {
      get: {
        operationId: "fed_mesh_object_fetch",
        summary: "Fetch one cached public object by hash (?hash=). Response kind object with body_b64, or FED-MESH-NO-OBJECT. Peers use the same request shape { v, kind: object-fetch, hash }.",
        tags: ["mesh"],
        responses: { "200": { description: "Cached object" }, "404": { description: "FED-MESH-NO-OBJECT" } },
      },
      post: {
        operationId: "fed_mesh_object_put",
        summary: "Cache a small public object. Signed. Does not advance the handle chain. Refuses FED-MESH-TOO-LARGE over 4096 bytes and FED-MESH-HASH-MISMATCH when the bytes do not match hash.",
        tags: ["mesh"],
        responses: { "200": { description: "Cached" }, "400": { description: "FED-MESH-HASH-MISMATCH" }, "413": { description: "FED-MESH-TOO-LARGE" } },
      },
    },
    "/v1/mesh/relay/name": {
      get: {
        operationId: "fed_mesh_name_read",
        summary:
          "Serve one .aziel name record (?name=) or the names held by a handle (?handle=). Self-certifying <handle>.aziel and friendly claims. .az is normal DNS except the Cap-7 allowlist and the AZ.* hub names. GET never enables.",
        tags: ["mesh"],
        responses: { "200": { description: "Name record or list" }, "404": { description: "FED-MESH-NO-NAME" } },
      },
      post: {
        operationId: "fed_mesh_name",
        summary:
          "Signed .aziel name record. Friendly claims carry proof-of-work and stay pending until 72 hours and 2 witness handles. The first valid final claim wins. 3 user .aziel names per handle, plus 4 reserved hub-mirror slots that are not user-nameable. Self-certifying <handle>.aziel is final immediately. Forks, rollback, and a 4th user name are refused.",
        tags: ["mesh"],
        responses: {
          "200": { description: "Name anchored" },
          "400": { description: "FED-MESH-FORK, FED-MESH-NAME-TAKEN, or FED-MESH-DNS" },
          "429": { description: "FED-MESH-NAME-CAP" },
        },
      },
    },
    "/v1/mesh/relay/restore": {
      post: {
        operationId: "fed_mesh_restore",
        summary: "Restore one reserved hub-mirror slot (ae, corpus, godlock, hdj). The object hash must already be in this relay's verified cache. Bytes are not accepted on this act. Does not change MirageGrid Cap-7 factory names.",
        tags: ["mesh"],
        responses: { "200": { description: "Mirror anchored" }, "400": { description: "FED-MESH-BAD-INPUT or FED-MESH-FORK" }, "404": { description: "FED-MESH-NO-OBJECT" } },
      },
    },
    "/v1/mesh/relay/slot": {
      get: {
        operationId: "fed_mesh_slot_read",
        summary: "Reserved hub-mirror slots for one handle (?handle=). Four slots, not user-nameable. GET never enables.",
        tags: ["mesh"],
        responses: { "200": { description: "Slot table" }, "400": { description: "FED-MESH-ISOLATED or bad handle" } },
      },
    },
    "/v1/mesh/relay/isolation": {
      get: {
        operationId: "fed_mesh_isolation_read",
        summary: "Isolation record for one handle. Reason code and evidence hash. Content bytes are not stored. GET never enables.",
        tags: ["mesh"],
        responses: { "200": { description: "Isolation record" }, "404": { description: "No isolation record" } },
      },
      post: {
        operationId: "fed_mesh_isolation",
        summary: "Self-signed isolation for this handle. Body fields: v, kind isolation, handle, public_key, subject (same handle), reason (NUDITY, CHILD, HATE, or CSAM), check, model (version or absent), evidence_hash (64 hex), seq, prev, sig. Response: ok, code FED-MESH-OK, op isolation, statement_hash, content_stored false. POST /v1/fedmesh/isolation is the same route. A different handle cannot isolate this one.",
        tags: ["mesh"],
        responses: { "200": { description: "Isolation anchored" }, "400": { description: "FED-MESH-BAD-INPUT" } },
      },
    },
    "/v1/mesh/relay/appeal": {
      post: {
        operationId: "fed_mesh_appeal",
        summary: "Signed appeal. Requests a re-check of the named isolation. applied is false. Isolation remains.",
        tags: ["mesh"],
        responses: { "200": { description: "Appeal stored" }, "400": { description: "No isolation record" } },
      },
    },
    "/v1/mesh/relay/ref": {
      post: {
        operationId: "fed_mesh_ref",
        summary: "Signed ref update: handle, ref name, object hash, previous ref hash, sequence, signature. Anchored with ChainLock and TemporalLock. A prev_ref that is not the stored ref hash is FED-MESH-FORK. Object bytes are not required.",
        tags: ["mesh"],
        responses: { "200": { description: "Ref anchored" }, "400": { description: "FED-MESH-FORK or bad signature" } },
      },
    },
    "/v1/mesh/relay/sync": {
      post: {
        operationId: "fed_mesh_sync",
        summary: "Late sync of ref updates and rollups built offline. Each act is verified in order. A valid prefix is anchored. A fork stops the rest and is refused. The wrapper signature covers act_hashes, not a second sequence.",
        tags: ["mesh"],
        responses: { "200": { description: "Chain accepted" }, "400": { description: "FED-MESH-FORK or tampered act_hashes" } },
      },
    },
    "/v1/mesh/relay/register": {
      post: {
        operationId: "fed_mesh_register",
        summary: "Register a #handle. Signed by that handle's Ed25519 key. Private keys are refused (FED-MESH-PRIVATE-KEY).",
        tags: ["mesh"],
        responses: { "200": { description: "Registered" }, "400": { description: "Unsigned, bad handle, or bad signature" } },
      },
    },
    "/v1/mesh/relay/post": {
      post: {
        operationId: "fed_mesh_post",
        summary: "Route one signed ciphertext envelope. The relay sees routing metadata and ciphertext. It does not need plaintext.",
        tags: ["mesh"],
        responses: { "200": { description: "Stored or forwarded" }, "400": { description: "FED-MESH-NO-ROUTE or bad signature" } },
      },
    },
    "/v1/qns": {
      get: {
        operationId: "qns_cite",
        summary:
          "QNS-CD-1.0 cite (photon QNS1 1.3). Packet-transfer coding design companion to QNM-BUILD-1.0 / AIH-WP-1.3. Implementation is local qnsd in AzielEliab/qnm-node (127.0.0.1 only). This Worker cites only — never a public via proxy, wipe, or control plane. Not a Softwares-tab product.",
        tags: ["mesh"],
        responses: { "200": { description: "QNS-CD-1.0 cite JSON (local API paths named, not proxied)" } },
      },
      head: {
        operationId: "qns_cite_head",
        summary: "HEAD of /v1/qns.",
        tags: ["mesh"],
        responses: { "200": { description: "headers only" } },
      },
      post: {
        operationId: "qns_cite_post",
        summary:
          "Refused. GET /v1/qns cites only. Public Worker must not proxy local via emit.",
        tags: ["mesh"],
        responses: { "405": { description: "QNS-CITE-ONLY" } },
      },
    },
    "/v1/interface": {
      get: {
        operationId: "interface_contract",
        summary:
          "Human-side orchestration contract (IFACE-ORCH-1.0). VeilLock schema veillock-runtime-ui-1, local_only, public_door_ops empty. Does not launch, join, register a camera, or append the public receipt chain. Not a tools/list name. Not a separate AZInterface product.",
        tags: ["runtime"],
        responses: { "200": { description: "Runtime UI contract plus host overlay" } },
      },
      post: {
        operationId: "interface_orchestrate",
        summary:
          "Same planner as MCP method interface/orchestrate. Safe calls: describe, join_plan, engulf_plan, status_report, runtime_ui, mesh_awareness, forensic_tip, plan. seal requires confirm true and then uses ACT-RECEIPT-1.0. The public copy is re-hashed from the corpus tip. Outcome is failed unless FragGate returns FG-OK. Live dispatch goes through FragGate. Passphrase and other secret-shaped fields are refused. tools/list is 37 names.",
        tags: ["runtime"],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object" } } },
        },
        responses: {
          "200": { description: "Plan or seal. executed is true only when FragGate returned FG-OK." },
          "400": { description: "IF-BAD-INPUT, IF-SECRET-REFUSED, IF-CONFIRM-REQUIRED, IF-LOCAL-COMMAND, IF-UNKNOWN-CALL" },
          "429": { description: "RATE_LIMIT. Same fraggate_call bucket as POST /v1/fraggate/call." },
        },
      },
    },
    "/v1/interface/orchestrate": {
      post: {
        operationId: "interface_orchestrate_alias",
        summary:
          "Alias of POST /v1/interface. Same planner as MCP method interface/orchestrate. Same fraggate_call rate bucket (429 from request 241). A named MCP server is checked before the planner runs. Not a tools/list name.",
        tags: ["runtime"],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object" } } },
        },
        responses: {
          "200": { description: "Plan or seal. executed is true only when FragGate returned FG-OK." },
          "400": { description: "IF-BAD-INPUT, IF-SECRET-REFUSED, IF-CONFIRM-REQUIRED, IF-LOCAL-COMMAND, IF-UNKNOWN-CALL" },
          "409": { description: "MCP-PIN-ABSENT, MCP-PIN-MISMATCH, or MCP-PIN-UNREADABLE. Nothing ran." },
          "429": { description: "RATE_LIMIT on the fraggate_call bucket." },
        },
      },
    },
    "/v1/interface/forensic": {
      get: {
        operationId: "interface_forensic_tip",
        summary:
          "Local interface audit tip. Isolate memory. Empty tip is not success. Does not append the public ACT-RECEIPT chain and does not rewrite prior rows.",
        tags: ["runtime"],
        responses: { "200": { description: "tip_hash, count, durable false" } },
      },
    },
    "/v1/receipts": {
      get: {
        operationId: "act_receipt_cite",
        summary:
          "ACT-RECEIPT-1.0 cite. Public four-field chain lives on https://www.azielcorpuslibrary.net/receipts. Runtime appends after FragGate list/call, POST /mcp, and significant POST /v1/* when RECEIPT_APPEND_TOKEN is set (header x-aziel-receipt). Fail-open without token. Not a Softwares-tab product.",
        tags: ["runtime"],
        responses: { "200": { description: "ACT-RECEIPT-1.0 cite JSON (public chain on corpus /receipts)" } },
      },
      head: {
        operationId: "act_receipt_cite_head",
        summary: "HEAD of /v1/receipts.",
        tags: ["runtime"],
        responses: { "200": { description: "headers only" } },
      },
      post: {
        operationId: "act_receipt_cite_post",
        summary: "Refused. Append is corpus POST /v1/receipts/append when the operator token is set.",
        tags: ["runtime"],
        responses: { "405": { description: "ACT-RECEIPT-CORPUS-ONLY" } },
      },
    },
    "/v1/receipts/tip": {
      get: {
        operationId: "act_receipt_tip",
        summary:
          "ACT-RECEIPT-1.0 tip/proxy. Documents that the public chain lives on corpus /receipts. Empty or dark tip is SLOT (ACT-RECEIPT-TIP-EMPTY / ACT-RECEIPT-TIP-DARK) — not success. Fail-open is append-skip only.",
        tags: ["runtime"],
        responses: { "200": { description: "Corpus tip proxy or cite-only fallback" } },
      },
    },
    "/v1/receipts/proxy": {
      get: {
        operationId: "act_receipt_proxy",
        summary: "Alias of GET /v1/receipts/tip.",
        tags: ["runtime"],
        responses: { "200": { description: "Corpus tip proxy or cite-only fallback" } },
      },
    },
    "/v1/azpipe/arch": {
      get: {
        operationId: "azpipe_arch",
        summary:
          "MASTER-33 AZPIPE cite/read. Same arch() payload FragGate already exposes as pipeline / pipeline_strip (v, magic, locked, master, lambgate, fraggate_single_door, roseclock, hop list, 11 domains / 33 softwares). Not a Softwares-tab door. Not a FragGate slug.",
        tags: ["runtime"],
        responses: { "200": { description: "MASTER-33 AZPIPE arch/strip JSON" } },
      },
      head: {
        operationId: "azpipe_arch_head",
        summary: "HEAD of /v1/azpipe/arch.",
        tags: ["runtime"],
        responses: { "200": { description: "headers only" } },
      },
      post: {
        operationId: "azpipe_arch_post",
        summary:
          "Same MASTER-33 cite as GET /v1/azpipe/arch. Cite/read only — no mutate, no mesh enable, no Softwares door.",
        tags: ["runtime"],
        responses: { "200": { description: "MASTER-33 AZPIPE arch/strip JSON" } },
      },
    },
    "/v1/memory/observe": {
      post: {
        operationId: "memory_observe",
        summary: "AKM-TRIAD-1.0 observe. Behind FragGate. Not a Softwares-tab product. Append-only learn stamp.",
        tags: ["memory"],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } },
        responses: { "200": { description: "Observation stamp" } },
      },
    },
    "/v1/memory/resolve": {
      post: {
        operationId: "memory_resolve",
        summary: "AKM-TRIAD-1.0 resolve. UNKNOWN ≠ MISS. Outcome requires provenance.",
        tags: ["memory"],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } },
        responses: { "200": { description: "Resolution stamp" } },
      },
    },
    "/v1/memory/calibrate": {
      post: {
        operationId: "memory_calibrate",
        summary: "AKM-TRIAD-1.0 calibrate. Deterministic 3-of-4 triad. No automatic MODEL_UPDATE.",
        tags: ["memory"],
        requestBody: { required: false, content: { "application/json": { schema: { type: "object" } } } },
        responses: { "200": { description: "Calibration + triad" } },
      },
    },
    "/v1/memory/recall": {
      post: {
        operationId: "memory_recall",
        summary: "AKM-TRIAD-1.0 adaptive recall after ChainLock verify. Additive path.",
        tags: ["memory"],
        requestBody: { required: false, content: { "application/json": { schema: { type: "object" } } } },
        responses: { "200": { description: "Ranked memory cards" } },
      },
    },
    "/v1/memory/rebuild-index": {
      post: {
        operationId: "memory_rebuild_index",
        security: [{ RuntimeToken: [] }],
        summary: "Rebuild derived AdaptiveMemoryNode index from learn stamps. OPERATOR / local only.",
        tags: ["memory"],
        requestBody: { required: false, content: { "application/json": { schema: { type: "object" } } } },
        responses: { "200": { description: "Rebuilt index" }, "400": { description: "Not operator" } },
      },
    },
    "/v1/memory/{id}": {
      get: {
        operationId: "memory_get",
        summary: "Read-only AdaptiveMemoryNode explainability.",
        tags: ["memory"],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Node JSON" }, "404": { description: "Unknown id" } },
      },
    },
    "/v1/memory/{id}/history": {
      get: {
        operationId: "memory_history",
        summary: "Read-only learn-chain history for one memory.",
        tags: ["memory"],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "History JSON" } },
      },
    },
    "/v1/memory/{id}/calibration": {
      get: {
        operationId: "memory_calibration",
        summary: "Read-only posterior, triad legs, effective N, Brier.",
        tags: ["memory"],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Calibration JSON" } },
      },
    },
    "/v1/mesh/broadcast": {
      post: {
        operationId: "mesh_broadcast",
        summary:
          "Register a SHA-256 hash receipt of a local communique. Never a publish path. Does not accept video bytes. Anon-broadcast is a local sibling of qnm-node/. It is not a loopback fence of the mesh.",
        tags: ["mesh"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["sha256"],
                properties: {
                  sha256: { type: "string", description: "64-char hex SHA-256" },
                  title: { type: "string" },
                },
              },
            },
          },
        },
        responses: { "200": { description: "Local hash receipt" }, "400": { description: "Radios off, bytes refused, publish refused, or bad hash" } },
      },
    },
    "/v1/mesh/sot": {
      get: {
        operationId: "mesh_sot_status",
        summary:
          "SOT-SYNC-1.0 suite tip from GET /v1/software plus the outlet matrix. version_id is the Cloudflare Worker version id when bound, otherwise null. Not mesh_broadcast. live_body_sync false. Does not change Nodes or Live Nodes.",
        tags: ["mesh"],
        responses: { "200": { description: "Suite tip and outlet status" } },
      },
    },
    "/v1/mesh/outlets": {
      get: {
        operationId: "mesh_outlets",
        summary:
          "Registered outlets (hub cites, JSON-LD, llms, catalog mirrors, frozen cite, mesh hooks). Status ok, drifted, unreachable, or unexposed.",
        tags: ["mesh"],
        responses: { "200": { description: "Outlet registry" } },
      },
    },
    "/v1/mesh/sot-sync": {
      post: {
        operationId: "mesh_sot_sync",
        summary:
          "Pull-plane sync. dry_run true returns the plan and writes nothing. confirm true applies, mints an ACT-RECEIPT-1.0 receipt, and updates last_applied only for outlets that were written. Unreachable outlets are not invented. F03 mesh_mutate 30/min per client.",
        tags: ["mesh"],
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  dry_run: { type: "boolean" },
                  confirm: { type: "boolean" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Dry run plan or applied tip" },
          "400": { description: "SOT-CONFIRM-REQUIRED, SOT-UNREACHABLE, or SOT-GATE-BLOCK" },
          "429": { description: "RATE_LIMIT mesh_mutate. Nothing was written." },
        },
      },
    },
  });
}
