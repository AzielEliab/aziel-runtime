/**
 * aziel-runtime 2.0.0-rc1 — certification-point freeze on 1.9.3 heritage. Remain-OFF untouched. Author: Aziel Eliab.
 * SPDX-License-Identifier: Apache-2.0
 *
 * 1.1.0 was catalog+proxy that called itself a runtime. Useful front doors.
 * 1.2.0 owned open → policy → exec → receipt → close but exec still proxied.
 * 1.3.0 ran vendored engines inside this Worker isolate for listed slugs.
 * 1.4.0 vendors a true engine for every catalog Software slug.
 * 1.4.1 adds /v1/ready, HEAD, no-store authority JSON, receipt cap 64, session TTL 6h,
 *       per-IP rate limits, optional RUNTIME_TOKEN on session mutate.
 * F03–F05 (audit 2026-09-17): FragGate HTTP + MCP rate/body/deadline gates; security headers;
 *       honest ephemeral ledger vs durable SESSION/CHAINLOCK labels. MemoryStore is not durable.
 * 1.5.0 agent-native MCP: display envelopes, flat product-verb tools, runtime_run façade.
 * 1.6.0 FragGate door: hashed registry, thin tools/list, DecisionGATE before exec, ask/refuse ledger.
 *
 * GET  /                      HTML (indexable) + rose-star brand mark + human workspace pane
 * GET  /software              Softwares HTML pretty path (JSON stays GET /v1/software)
 * GET  /aziel                 Aziel handles tab. Not LIVE until Dual CLEAR + Aziel merge OK + Cos.
 * GET  /workspace             Human task pane (FragGate console, labeled ops, live mesh)
 * POST /v1/ui/detach         Close UI hold. Does not seal a session or leave the mesh.
 * POST /v1/ui/attach         Shell open again. Does not seal or leave.
 * GET  /v1/ui/resume         Same hold if it is still live. Does not cold-start a session.
 * GET  /v1/ui/hold           Hold contract. browser_timer false.
 * GET  /sw.js                Shell service worker. Does not run the runtime.
 * GET  /download              One-click suite pack JSON (REAL catalog+tip+cite; SLOT wasm/WG)
 * GET  /v1/download           alias of /download
 * GET  /v1/suite/download     alias of /download
 * GET  /sigil.png             rose-star brand mark
 * GET  /robots.txt            Allow / for Google + major AI bots; sitemap-index + hub sitemaps
 * GET  /sitemap.xml           session, pull, OpenAPI, product cards/health, GitHub
 * GET  /sitemap-index.xml     catalog sitemap + corpus + godlock.uk + hedidntjump sister archive + furnace + unseal + live product Worker sitemaps
 * GET  /rss.xml               RSS 2.0 at the public origin. Release, Softwares catalog date, dated RIB notes.
 * GET  /feed.xml              301 to https://aziel-runtime.vibelock.workers.dev/rss.xml
 * GET  /atom.xml              Atom 1.0 mirror of /rss.xml at the public origin
 * GET  /feed.json             JSON Feed 1.1 mirror of /rss.xml at the public origin
 * GET  /llms.txt              plain-text catalog + how to cite Aziel Eliab + Digital Library
 * GET  /llms-full.txt         copies of /llms.txt, /v1/skill, and /v1/runtime.json, in that order
 * GET  /ai.txt                same as /llms.txt
 * GET  /CITATION.cff          Citation File Format. Author Aziel Eliab. https://www.azieleliab.com/#aziel
 * GET  /og.png                1200×630 preview card
 * GET  /.well-known/tdmrep.json  TDM Reservation. location / and tdm-reservation 0
 * GET  /.well-known/llms.txt  alias of /llms.txt
 * GET  /adopt.json            compact AI adopt card (suite tip, first call, client class ids)
 * GET  /openapi/adopt-actions.json  slim Actions OpenAPI (Softwares, fraggate call, skill, health)
 * GET  /connect               paste-this-URL page for ChatGPT, Claude, Grok, Gemini, Cursor, VS Code, LM Studio
 * GET  /install/cursor.json   Cursor remote MCP paste snippet
 * GET  /install/claude-desktop.json  Claude Desktop remote MCP paste snippet
 * GET  /install/vscode.json   VS Code .vscode/mcp.json snippet (type http)
 * GET  /install/lmstudio.json LM Studio mcp.json snippet
 * GET  /install/chatgpt.md    ChatGPT custom MCP steps, plus GPT Actions as the second option
 * GET  /server.json           official MCP registry file, only when it matches this origin's server card
 * GET  /v1/clients.json       client class → transport → snippet matrix
 * GET  /mcp.json              alias of the MCP server card
 * GET  /glama.json            in-repo glama.json (withheld if a UUID or DOI appears)
 * GET  /help.txt              additive human help (FragGate / Softwares / Glama / dual-surface)
 * GET  /security-controls     public security-controls document (LeashKit four-state matrix)
 * GET  /addendum.txt          longer human addendum (does not replace /llms.txt)
 * GET  /help/softwares.txt    Softwares one_line catalog (SSoT)
 * GET  /help/fraggate.txt     FragGate list → describe → call
 * GET  /help/glama.txt        Glama + MCP client help
 * GET  /cite.json             How-to-cite: Aziel Eliab (aka Aziel Elroi Eliab), Apache-2.0, no invented DOIs
 * GET  /person.jsonld         Machine Person JSON-LD (Google AI / LLM profile). No visible HTML chrome.
 * GET  /who-is                Machine who-is text (alias /who-is-aziel-eliab.txt). 15:20 machine-only.
 * GET  /shelves               COLD-MULTI-SHELF-1.0 cite (corpus#96 honesty; Plane A 5/2/1; B/C SLOT)
 * GET  /cold-copy             alias of /shelves
 * GET  /v1/shelves            machine alias of /shelves
 * GET  /v1/cold-copy          alias of /shelves
 * GET  /survival              BAN-SURVIVAL-1.0 mutual-backup map (live multi-front ↔ cold shelves; LIVE doors only; live-node API SLOT; SPORE-1.0 last-resort failsafe)
 * GET  /platforms             BAN-PLATFORMS-1.0 — windows/mac/linux/android/ios all LIVE (not SLOT)
 * GET  /v1/survival           machine alias of /survival
 * GET  /v1/platforms          machine alias of /platforms
 * GET  /doors                 BAN-SURVIVAL map plus ecosystem_doors (ten canonical public sister hosts)
 * GET  /failover              alias of /survival
 * GET  /v1/skill              skill markdown (session + front doors)
 * GET  /v1/runtime.json       machine manifest: role=engine-runtime (1.7.9), door=fraggate
 * GET  /v1/fraggate           FragGate door summary
 * GET  /v1/fraggate/list      hashed registry
 * GET  /v1/fraggate/describe  one name
 * POST /v1/fraggate/verify    name or digest
 * POST /v1/fraggate/call      CallEnvelope → FragGate → Lamb Lens → SweepGate → Sentinel → Provenance → ChainLock-IN → DecisionGATE → AZPIPE → Internal Domain Layer → RoseClock → TemporalLock → ChainLock-OUT → ForgeReceipts → Return
 * GET  /v1/runtime            alias of /v1/runtime.json
 * GET  /v1/ready              200 if SESSION binding up; 503 if REQUIRE_TOKEN=1 and token missing
 * GET  /v1/health             liveness (version/role match ready); optional uses_total
 * GET  /v1/uses               API use counters + recent log (no increment, no PII)
 * GET  /v1/stats              alias of /v1/uses
 * GET  /v1/stats-rollups      read-only sibling views/downloads snapshot (best-effort; never invents)
 * GET  /v1/mesh               QNM rollup (live/locked/isolated; suite-presence ON by default; GET never enables extra radios)
 * GET  /v1/qns                QNS-CD-1.0 cite (photon QNS1 1.3; local qnsd; never a proxy)
 * GET  /v1/receipts           ACT-RECEIPT-1.0 cite (public chain on corpus /receipts; tip/proxy)
 * GET  /v1/interface         human-side orchestration contract (VeilLock plans do not launch)
 * POST /v1/interface         same body as MCP method interface/orchestrate (not a tools/list name)
 * GET  /v1/interface/forensic  local audit tip (isolate memory; not the public chain)
 * GET  /v1/azpipe/arch        MASTER-33 AZPIPE cite (same pipeline payload as GET /v1/fraggate; not a Softwares door)
 * POST /v1/memory/observe|resolve|calibrate|recall  AKM-TRIAD-1.0 (behind FragGate)
 * GET  /v1/memory/{id}[+history|+calibration]
 * POST /v1/memory/rebuild-index  OPERATOR / local only
 * GET  /v1/mesh/status        alias of /v1/mesh
 * POST /v1/mesh/enable        optional extra bearer
 * POST /v1/mesh/disable       refused (MESH-DISABLE-REFUSED)
 * POST /v1/mesh/join|heartbeat|leave|site-presence
 * GET  /v1/mesh/nodes         rollup roster (no scores)
 * GET  /v1/mesh/site-presence cite hub site-viewer contract (GET never writes / never pulls /count)
 * GET  /v1/mesh/az-generator  Cap-7 semantic-bridge cite (MirageGrid; not ICANN; never enables)
 * POST /v1/mesh/broadcast     SHA-256 hash receipt only (never a publish path)
 * GET  /v1/mesh/sot           SOT-SYNC-1.0 suite tip (GET /v1/software authority; version_id from CF_VERSION_METADATA or null)
 * GET  /v1/mesh/outlets       outlet registry (aligned / drifted / unreachable / unexposed)
 * POST /v1/mesh/sot-sync      dry_run plan, or confirm apply (ACT-RECEIPT-1.0; pull plane)
 * POST /v1/lattice/wrap       primary lattice append (LATTICE_REMOTE default off; operator token; live false)
 * GET|POST /v1/lattice/pull   pull by entry_hash; aggregate requires the operator header; unauthenticated pull strips offline usernames (Cap-7 is not ICANN)
 * GET  /v1/bundle             compact bootstrap (skill URL + invoke prefix per product)
 * GET  /v1/pull?all=1         alias of /v1/bundle
 * GET  /v1/pull/{slug}        pull record (skill, download, install, ops, aliases)
 * GET  /v1/pull/{slug}/skill  product skill markdown (proxy/cache)
 * GET  /v1/catalog.json       machine-readable full product list
 * GET  /v1/software           authoritative hub software catalog (Plain→Gate→Lock; EmbryoLock live-with-local-destructive-boundary)
 * GET  /v1/fraggate/software  FragGate-path mirror of /v1/software
 * GET  /v1/update/check       client update check (slug required: ?slug=&version=)
 * GET  /v1/update/manifest    latest versions for install.sh / local UI / mobile
 * GET  /openapi.json          combined OpenAPI 3.1 (session + /p/{product}/{op} + pull)
 * POST /v1/session/open       create session + genesis receipt
 * POST /v1/session/{id}/policy
 * POST /v1/session/{id}/exec  runtime-owned exec + hash-chained receipt
 * GET  /v1/session/{id}/receipt  /  .../receipts
 * GET  /v1/session/{id}/proof    one-receipt offline proof bundle (AZRT-RECEIPT-PROOF-1.0)
 * POST /v1/session/{id}/close
 * GET  /p/{product}           indexable product card
 * GET  /p/{product}/{op}      proxy GET (not exec)
 * POST /p/{product}/{op}      proxy → product Worker /v1/{op} (not exec)
 * GET  /v1/health
 * GET  /.well-known/mcp/server-card.json          honest MCP server card (also /mcp/.well-known/…)
 * GET  /.well-known/oauth-protected-resource      RFC 9728 public MCP (no auth server; also /mcp path)
 * POST /mcp                   JSON-RPC MCP-over-HTTP (initialize, tools/list, tools/call, interface/orchestrate)
 *
 * Product download-KV is not incremented here. API uses go to binding USES.
 * CORS *. Apache-2.0. Forks welcome.
 * Author: Aziel Eliab. Identity is Aziel Eliab only. Do not invent DOIs.
 */
import { installLogRedaction } from "./run-observability.js";
import { arkFirewall } from "./account/firewall.js";

installLogRedaction();
import { signinHelperHtml, SIGNIN_HELPER_HEADERS } from "./account/signin-helper.js";
import { tokensCss } from "./lockstep/tokens-css.js";
import { DESIGN_TOKENS } from "./lockstep/design-tokens.js";
import {
  VERSIONS,
  DOI_BY_SLUG,
  historicalDoiHtml,
  citationFields,
  productHowToCite,
  citeZenodoBlock,
  catalogExtraCards,
  CATALOG_EXTRAS_NOTE,
  fraggateHubCard,
  FRAGGATE_GITHUB,
  FRAGGATE_WORKER,
  FRAGGATE_WORKER_ORIGIN,
} from "./catalog-meta.js";
import { CAP7_PLANE_BOUNDARY, CAP7_PUBLIC_WORKER_LIVE } from "./engines/miragegrid/cap7-public.js";
import {
  RUNTIME_VERSION,
  RUNTIME_ROLE,
  RUNTIME_LAYER,
  DEFAULT_UA,
  resolveSlug,
  authoritySnapshot,
  VERSION_HISTORY,
  runtimeSkillMarkdown,
  runtimeManifest,
  bundleJson,
  pullRecord,
  fallbackSkillMarkdown,
  fetchProductSkill,
  markdownResponse,
  runtimeStaticPaths,
  attemptOpenApiSchemas,
} from "./runtime-api.js";
import { honestyFields } from "./engines/registry.js";
import {
  llmsStatsAwarenessBlock,
  socialStatusCacheHeaders,
  socialStatusField,
  statsRollupResponse,
} from "./social-status.js";
import { dispatchMemoryHttp, memoryDryRunPreview } from "./memory.js";
import {
  dispatchMeshHttp,
  isMeshReadPath,
  meshCiteField,
  meshFanoutSuitePresence,
  readSiteLiveViewers,
  scheduleSuitePresenceFanout,
  setSuitePresenceCatalog,
  SUITE_PRESENCE,
} from "./mesh.js";
import { dispatchUiHold, refreshUiHolds, uiShellBootHtml } from "./ui-hold.js";
import { setSotProducts } from "./sot-sync.js";
import { dispatchQnsHttp, qnsHint } from "./qns.js";
import { dispatchActReceiptHttp, finishWithActReceipt } from "./library-receipts.js";
import { forensicTip, orchestrate, runtimeUiDocument } from "./interface-orchestrator.js";
import { SURVIVAL_TIP, survivalCiteField, survivalLlmsBlock } from "./cross-network-survival.js";
import { semanticBridgeCiteField, semanticBridgeLlmsBlock } from "./semantic-bridge.js";
import {
  COLD_MULTI_SHELF,
  dispatchShelvesHttp,
  isShelvesPath,
  shelvesCiteField,
  shelvesLlmsBlock,
} from "./cold-multi-shelf.js";
import {
  blockedRouteRefuse,
  dispatchSurvivalHttp,
  isExecPath,
  isRouteBlocked,
  isSurvivalPath,
  rateLimitFailoverCite,
  survivalCacheHeaders,
  survivalCiteField as banSurvivalCiteField,
  survivalLlmsBlock as banSurvivalLlmsBlock,
} from "./ban-survival.js";
import { sporeCite } from "./spore.js";
import { websiteDesignsField, websiteDesignsLlmsBlock } from "./website-designs.js";
import {
  catalogCacheHeaders,
  donationStatic,
  readPackedCatalog,
} from "./packed-catalog.js";
import { RuntimeSession } from "./session-do.js";
import { ChainWriter } from "./chainlock/writer-do.js";
import { TunnelHub } from "./tunnel-hub-do.js";
import { RuntimeKv, withDurableKv } from "./durable-kv.js";
import { latticeRemoteOpenApiPaths } from "./lattice-remote.js";
import { AzNewsStore } from "./aznews-do.js";
import { storeFor } from "./chainlock/store.js";
import { runWithLedgerStore } from "./fraggate/ledger.js";
import { callSessionTool, handleSessionRequest, sessionMcpTools } from "./session-http.js";
import {
  VERSION_HEADER,
  ROLE_HEADER,
  authorityHeaders,
  evaluateReady,
  noStoreHeaders,
  rateLimitFailBody,
  rateLimitFailHeaders,
  sessionMutateAuth,
  tokenPresentedInQuery,
  stripLegClientIpOnPublicIngress,
} from "./production.js";
import { routePath } from "./route-path.js";
import { applySecurityHeaders, securityHeaders } from "./security-headers.js";
import { durabilityLabels, productionBindCite } from "./durability-labels.js";
import { RateQuota, doorRateLimitDecision } from "./rate-quota.js";
import { proxyOpAllowed, proxyOpRefuse } from "./proxy-allowlist.js";
import {
  MAX_BODY_BYTES,
  bodyTooDeepRefuse,
  deadlineRefuse,
  jsonStructureStats,
  parseJsonBytes,
  readCappedBytes,
  rebuildRequest,
  requestDeadlineMs,
  requestLimitKind,
  assertWithinDeadline,
  withDeadline,
} from "./request-limits.js";
import {
  doiInjectionRefuse,
  isAzGeneratorHallucSlug,
  azGeneratorCallRefuse,
  redlineCiteField,
  tokenQueryRefuse,
} from "./redline.js";
import { isListedMcpTool, resolvePublicToolName } from "./fraggate/codes.js";
import {
  GLAMA_TELEMETRY_RESPONSE_HEADER,
  GLAMA_TELEMETRY_RESPONSE_WORKER,
  emitGlamaToolTelemetry,
  glamaClientLabel,
  workerEmitsGlamaTelemetry,
} from "./glama-telemetry.js";
import {
  buildMcpToolList,
  callFraggateTool,
  callRuntimeRun,
  hallucRefuse,
  mcpCallPayload,
  mcpInitializeInstructions,
  previewFraggateCall,
  registryFor,
  sanitizePreviewArgs,
  wrapFraggateEnvelope,
} from "./mcp-surface.js";
import {
  mcpDiscoveryKind,
  mcpGatewayCite,
  mcpServerCard,
  oauthProtectedResource,
} from "./mcp-discovery.js";
import { adoptCard, llmsBodyCanonical } from "./adopt-card.js";
import { INDEXNOW_KEY_PATH, INDEXNOW_WELL_KNOWN_PATH, indexNowKeyBody, indexNowLlmsLines, isIndexNowKeyPath } from "./indexnow.js";
import { clientMatrix } from "./client-matrix.js";
import { cachedUses, statsFloorFor, STATS_CAP_CODE, STATS_FLOOR_UNAVAILABLE } from "./stats-cache.js";
import {
  chatgptInstallMarkdown,
  claudeDesktopInstallSnippet,
  cursorInstallSnippet,
  lmStudioInstallSnippet,
  vscodeInstallSnippet,
} from "./install-snippets.js";
import { connectPageHtml } from "./connect-page.js";
import { serverJsonDecision } from "./server-registry.js";
import { adoptActionsOpenApi } from "./openapi-adopt-slim.js";
import { glamaStaticCard } from "./glama-static.js";
import { resolveCallingName, rewriteLiveCallingDisplay, rewriteLiveCallingKeywords } from "./calling-name.js";
import { dispatchPlatformsHttp, isManifestPath, isPlatformPath, platformHeadLinks, platformsCite, webManifest } from "./platforms.js";
import {
  MCP_PROTOCOL_PREFERRED,
  MCP_PROTOCOL_SUPPORTED,
  admitMcpPost,
  closeMcpSession,
  mcpTransportHeaders,
  readMcpProtocolHeader,
  readMcpSessionHeader,
} from "./mcp-transport.js";
import { confirmConsentHonesty, dryRunAllowedEnvelope, evaluateMutateSafeguard, isExplicitConfirm, isTruthyFlag } from "./mcp-safeguard.js";
import { explicitRouteTarget, meshPreviewEnvelope, meshQuestionOf, routeMesh } from "./mesh-router.js";
import { rememberReviewed } from "./reviewed-copies.js";
import { beginBackground, getJob } from "./background-job.js";
import {
  attachInfra,
  chainlockNeed,
  enterFragGate,
  enterMeshPost,
  infraAfterBody,
  infraFromDoorBody,
  isDoorDiagnostic,
  ledgerInfra,
  meshHttpOp,
  previewInfra,
  refuseInfra,
} from "./auto-gate.js";
import { describeRegistry, fraggateCall, listRegistry, previewCatalogAdmission, verifyRegistry } from "./fraggate/door.js";
import { LIVE_OPS, NAMED_STUBS, registryDigest, registrySummary, resolveOpAlias } from "./fraggate/registry.js";
import {
  AUTHOR_ALTERNATE_NAME,
  AUTHOR_GITHUB,
  AUTHOR_ID,
  AUTHOR_NAME,
  HEDIDNTJUMP_CITE,
  HEDIDNTJUMP_HOME,
  HEDIDNTJUMP_LLMS,
  HEDIDNTJUMP_NAME,
  HEDIDNTJUMP_SITEMAP,
  LIBRARY_CITE,
  LIBRARY_LLMS,
  LIBRARY_MIRROR,
  LIBRARY_NAME,
  LIBRARY_ORIGIN,
  PRODUCT_ALTERNATE_NAME,
  HUMAN_DUAL_SURFACE,
  HUMAN_USE_SENTENCE,
  PRODUCT_NAME,
  RUNTIME_ABSTRACT,
  RUNTIME_GLAMA,
  RUNTIME_ONE_LINE,
  glamaInstallCite,
  glamaInstallLlmsLines,
  RUNTIME_PAGE_TITLE,
  llmsWhatThisIsBlock,
  runtimeAboutField,
  azcoherenceCiteField,
  catalogHubFields,
  citeHowToLibrary,
  citeHowToRuntime,
  DESIGNS_GITHUB_TREE,
  describeSitemapUrls,
  DONATE_CANONICAL,
  DONATE_FOOTER_RUNTIME,
  discoveryHostFields,
  designsCiteField,
  designsLlmsBlock,
  designsLlmsHeaderLine,
  designsSitemapUrls,
  designGithubUrl,
  AUDIT_GITHUB_TREE,
  auditsCiteField,
  auditsLlmsBlock,
  auditsLlmsHeaderLine,
  auditsSitemapUrls,
  auditGithubUrl,
  FEATURE_STATE_AUDIT,
  REMAIN_OFF_BY_DESIGN,
  hubPageSitemapUrls,
  hubsCiteField,
  sisterArchiveCiteField,
  sisterProductCiteField,
  sisterProductHubFields,
  llmsSisterProductsBlock,
  ecosystemJsonLd,
  entityGraphCiteField,
  namedToolsJsonLd,
  libraryJsonLd,
  llmsCiteBlock,
  llmsEcosystemBlock,
  llmsHubsBlock,
  llmsIdentityHeader,
  personJsonLd,
  personLlmsBlock,
  runtimeSoftwareJsonLd,
  productCrawlUrls,
  robotsTxt as buildRobotsTxt,
  sitemapIndexXml,
  SITEMAP_LASTMOD,
  isFirstPartyCanonicalLoc,
  SUITE_DESIGNS,
} from "./seo.js";
import { SITE_ATOM_PATH, SITE_FEED_JSON_PATH, SITE_RSS_ALIAS, SITE_RSS_ORIGIN, SITE_RSS_PATH, siteAtomXml, siteFeedJson, siteRssStaticLastmod, siteRssXml } from "./site-rss.js";
import {
  CITATION_CFF_PATH,
  LLMS_FULL_PATH,
  OG_IMAGE_ALT,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_PATH,
  OG_IMAGE_WIDTH,
  TDMREP_BODY,
  TDMREP_CONTENT_TYPE,
  TDMREP_PATH,
  citationCff,
  citationMetaTags,
  feedAlternateLinks,
  llmsFullTxt,
  ogCardBytes,
} from "./knowledge-access.js";
import { llmsCatalogSetsBlock } from "./catalog-sets.js";
import { aboutAzielCiteField, aboutAzielLlmsBlock, corpusFoldPackCiteField, workerLaunchCiteField, workerLaunchHtml } from "./about-aziel.js";
import { helpOpenApiPaths, helpSitemapEntries, helpTxtForPath } from "./help-txt.js";
import { commandPromptsBlock } from "./command-prompts.js";
import {
  personCiteField,
  personIndexJsonLd,
  personSameAsForOrigin,
  personSocialsField,
  socialsSitemapUrls,
  whoIsTxt,
  X_HANDLE,
  X_URL,
} from "./person-index.js";
import {
  runtimeGraphJsonLd,
  runtimeIdentityJsonLd,
  runtimeSelfJsonLd,
  searchAssociationField,
  searchAssociationJsonLd,
} from "./search-association.js";
import { launchHashtagChipsHtml } from "./launch-parts.js";
import {
  aboutPageHtml,
  brandRow,
  describeDocsHtml,
  describeIndexHtml,
  describeUnknownHtml,
  ecosystemBlockHtml,
  homepageLeadHtml,
  namedComponentsHtml,
  prefersHtml,
  softwareCatalogHtml,
} from "./seo-html.js";
import {
  AZIEL_HANDLES_PATH,
  SOFTWARE_PRETTY_PATH,
  azielHandlesJson,
  azielPageHtml,
  fleetCiteFields,
  fleetLlmsBlock,
  fleetWhoIsBlock,
  injectSiteFooter,
} from "./fleet-seo.js";
import {
  FURNACE_AZIEL,
  FURNACE_HOME,
  FURNACE_NAME,
  UNSEAL_AZIEL,
  UNSEAL_AZIEL_HTTP,
  UNSEAL_HOME,
  UNSEAL_NAME,
} from "./official-sites.js";
import {
  HUMAN_UI_CSS,
  fragGateDoorHtml,
  hasLiveDoor,
  humanDoorScript,
  humanNavHtml,
  quickConnectStripHtml,
  workspacePageHtml,
  workspacePaneHtml,
} from "./human-ui.js";
import { operatorPageHtml, operatorPayload } from "./operator-ui.js";
import { humanCiteHtml, humanCiteKind } from "./human-pages.js";
import { executeLocal } from "./engines/runner.js";
import { useInBrowserHref } from "./human-hrefs.js";
import { buildSuitePack, suitePackResponseHeaders } from "./suite-pack.js";
import { LOCKED_STRIP, arch as azpipeArch, dispatchAzpipeArchHttp } from "./azpipe.js";
import {
  HOMEPAGE_KEYWORDS,
  citeCompatibleFields,
  crawlerAllowSentence,
  distributionDoorsHtml,
  homepageAddUrlHtml,
  llmsCompatibleBlock,
  openApiImportSentence,
  tokenAuthSentence,
} from "./ai-clients.js";
import { finishWithUse, peekUsesTotal, readUses, requestForUseCount } from "./uses.js";
import { rectifyUsesBody } from "./uses-rectify.js";
import { SERVICE_BINDING_OVERRIDES, serviceBindingName, softwareMeterRoster } from "./software-meters.js";
import {
  SOFTWARE_FRAMING,
  WORKER_ONLY_PRODUCTS,
  applyCatalogGitHonesty,
  listSoftwareEntries,
  softwareCatalog,
  softwareMeta,
  updateCheck,
  updateCheckUrl,
  updateManifest,
  workerHostOf,
} from "./software-catalog.js";
import { softwareDescription, softwareOneLine } from "./software-copy.js";
import { softwareCountFacts } from "./software-counts.js";
import { crossMapFields } from "./cross-map.js";

export { RuntimeSession, ChainWriter, RateQuota, TunnelHub, RuntimeKv, AzNewsStore };

const CATALOG_HOST = SITE_RSS_ORIGIN;
const PROTOCOL = MCP_PROTOCOL_PREFERRED;
const CATALOG_TITLE = PRODUCT_NAME;
/** Bound to the canonical abstract. Version rolls (1.9+) go in #version-history, not here. */
const CATALOG_DESCRIPTION = RUNTIME_ABSTRACT;
const CATALOG_CHANGELOG_20 =
  "2.0.0-rc1 SpectralLock 0.3.1: wheel paint is separate from the spectral triad; FragGate ops pigment and restore-pigment restore lost pigment and refuse SL-PIGMENT-GONE when the signal is gone; AMOE is not a live product. 2.0.0-rc1 is the certification-point freeze: public contract, compatibility, receipt schema, refusal contract, and breaking-change policy under docs/2.0/. Clean-room reproducibility + external adversarial pack for independent reviewers. Gate 4 includes Glama TDQS 5.0 tools/list metadata (no rename; no behavior change) plus existing glama.json / GitHub topics. Read-only QNM suite-presence is ON by default; POST /v1/mesh/disable refuses MESH-DISABLE-REFUSED. Additive COLD-MULTI-SHELF-1.0 cite (GET /shelves) matches corpus#96 /shelves honesty: Plane A = 5 published surfaces / 2 family radii / 1 independent live; Plane B Codeberg + archive.org PASS still SLOT (https://archive.org/details/aziel-lockset-tip + https://archive.org/details/aziel-lockset-tip_202609, same blast_radius); Framagit URL null Zenodo tip-pack SLOT (zenodo_live:false; CNS-ZENODO-NOT-LIVE); doi null; Plane C USB SLOT. Sister product Trades-Runtime machine cite follows live GET /v1/health: 1.0.0 (sister_products / extras cite_only; live_backends false; pilot_started false; earlier cites 0.3.3 and 0.4.9). Remain-OFF untouched. FragGate remains THE single door. Architecture-fit placements zkattest / mmconsensus / toolbench are in-runtime engines behind FragGate (isolation 33 unchanged; no new MCP tool). Crawler abstract stays lead copy. Identity Aziel Eliab only.";
const CATALOG_CHANGELOG_19 =
    "1.9.3 closes the remaining AZRT-1.9-GAPS-CLOSE items: isolate-native AZ-OS session_open/status/close (prefab ethics VFS; exec/shell/lattice stay refuse); isolate-safe Ask Jeeves over sample MASTER / CORPUS_D1 records; binding-gated media-run when env.AI is present (no fake OCR); published independent-validation attestation path. Remain-OFF untouched. 1.9.2 binds Workers Browser Rendering (BROWSER) and live D1 MASTER (CORPUS_D1 → aziel-digital-library records). Whisper/OCR Workers-AI-bound. Sample MASTER remains the unbound fallback. Chromium product UI stays unbound; Tor/phoenix stay refuse. Remain-OFF untouched. 1.9.1 closes AZRT-1.9-GAPS-CLOSE isolate-safe corpus verify; Whisper/OCR Workers-AI-gated; AZBrowser sandbox_status; AZMail transport_status; wave 2–3 doctor; adversarial self-check + Actions npm test. Remain-OFF untouched. 1.9.0 closed AZRT-1.9-CLOSE-1.0. Chromium product UI stays unbound. Remain-OFF untouched.";
/** Unbound-catalog and sitemap date. Live Workers prefer CF_VERSION_METADATA.timestamp via softwareMeta. */
const LASTMOD = "2026-09-30";

const PRODUCTS_RAW = [
  {
    slug: "vibelock",
    name: "VibeLock",
    worker: "vibelock-download-tracker",
    github: "https://github.com/AzielEliab/vibelock",
    ops: [
      { op: "analyze", method: "POST", summary: "Advisory AI deepfake risk on posted features or limited PCM. Physics and related signals are heuristic. Linguistics is experimental. Vibration is a measurement only with a body-coupled track. Raw container bytes are refused. Local compressed files need ffmpeg. No accuracy percentage." },
      { op: "detect", method: "POST", summary: "Alias of analyze. Advisory score on the signal channels that ran. Raw container bytes are refused. No accuracy percentage." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
    ],
    example: { summary: "posted features or limited PCM; raw containers refused; local compressed files need ffmpeg; no accuracy percentage" },
    banner: null,
  },
  {
    slug: "veillock",
    name: "VeilLock",
    worker: "veillock-download-tracker",
    github: "https://github.com/AzielEliab/veillock",
    ops: [{ op: "apps", method: "POST", summary: "Local-app steps. YOUR camera/screen only." }],
    example: { app: "zoom" },
    banner: "VeilLock does not inject into FaceTime, Zoom, Meet, Teams, or Skype. YOUR camera/screen only. Not a call interceptor.",
  },
  {
    slug: "codelock",
    name: "CodeLock",
    worker: "codelock-download-tracker",
    github: "https://github.com/AzielEliab/codelock",
    ops: [
      { op: "render", method: "POST", summary: "Canonical or CodeLock/Rosetta HTML view of source." },
      { op: "gate-status", method: "POST", summary: "Read CodeLock gate open/closed. Alters perception, not meaning." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
    ],
    example: { source: "print('hello')", mode: "normalize" },
    banner: "This tool alters perception, not meaning.",
  },
  {
    slug: "godlock",
    name: "GodLock",
    worker: "godlock-download-tracker",
    github: "https://github.com/AzielEliab/godlock",
    ops: [
      { op: "score", method: "POST", summary: "Offline ABAD / hardening score for a text." },
      { op: "submit", method: "POST", summary: "Submit text; returns a receipt id (no VPN)." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
    ],
    example: { text: "ABAD does not layer on phi." },
    banner: "GodLock is not a VPN and not an anonymity network.",
  },
  {
    slug: "shadowlock",
    name: "ShadowLock",
    worker: "shadowlock-download-tracker",
    github: "https://github.com/AzielEliab/shadowlock",
    ops: [
      { op: "observe", method: "POST", summary: "Zero-retention observation of a job list you already have." },
      { op: "hook", method: "POST", summary: "Zero-retention ethics receipt. Not an OS hook. Not process intercept." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
    ],
    example: { jobs: [{ id: "a", status: "ok" }] },
    banner: "ShadowLock is a gate on an outcome you already have. No OS hook. No process intercept.",
  },
  {
    slug: "temporallock",
    name: "TemporalLock",
    worker: "temporallock-download-tracker",
    github: "https://github.com/AzielEliab/temporallock",
    ops: [
      { op: "genesis", method: "POST", summary: "First receipt of a chain (explicit genesis)." },
      { op: "append", method: "POST", summary: "Append a receipt to an existing chain payload." },
      { op: "verify", method: "POST", summary: "Recompute hashes. Anyone can verify." },
      { op: "timeslate", method: "POST", summary: "Bind or append a StaticClock timeslate on a client-held chain." },
      { op: "gate", method: "POST", summary: "Accept a payload hash onto the timeslate lattice." },
      { op: "import_export", method: "POST", summary: "Export or import a client-held chain JSON. Hosted does not store." },
      { op: "doctor", method: "GET", summary: "Richer liveness: ops, refuse list, neighbors. Does not increment download KV." },
    ],
    example: { summary: "sky was overcast", evidence: "photo:./sky.jpg", confidence: 0.9 },
    banner: null,
  },
  {
    slug: "forgereceipts",
    name: "ForgeReceipts",
    worker: "forgereceipts-download-tracker",
    github: "https://github.com/AzielEliab/forgereceipts",
    ops: [
      { op: "receipt", method: "POST", summary: "Mint a local receipt. No court connection. Hosted never stores files." },
      { op: "verify", method: "POST", summary: "Recompute a posted receipt hash. Not legal advice." },
      { op: "import_export", method: "POST", summary: "Export or import client-held receipt JSON. Hosted never stores files." },
      { op: "doctor", method: "GET", summary: "Richer liveness: receipt mint + refuse list. Does not increment download KV." },
    ],
    example: { summary: "filed locally", evidence: "sha256:…" },
    banner: "ForgeReceipts 0.3.0: Local receipt / checklist helper with jurisdiction-aware state picker (all 50 states + federal baseline) customizing UI/legal framing. Not legal advice. Does not contact courts. Author Aziel Eliab.",
  },
  {
    slug: "decisiongate",
    name: "DecisionGATE",
    worker: "decisiongate-download-tracker",
    github: "https://github.com/AzielEliab/decisiongate",
    ops: [
      { op: "check", method: "POST", summary: "Run the five sequential gates on a proposal." },
      { op: "evaluate", method: "POST", summary: "Alias of check. Same five-gate lineage." },
      { op: "gates", method: "GET", summary: "List the five sequential gates (Definition → Responsibility)." },
      { op: "verify", method: "POST", summary: "Verify a posted lineage against GATE_ORDER. wrap is not hosted." },
      { op: "doctor", method: "GET", summary: "Richer liveness: gate order, wrap unhosted. Does not increment download KV." },
    ],
    example: {
      statement: "Release the catalog Worker this week.",
      evidence: ["OpenAPI 3.1 combined spec."],
      impact_pos: ["One URL for GPT Actions."],
      impact_neg: ["A vague draft takes longer."],
      values: ["Clarity without force"],
      accountable: "Aziel Eliab",
    },
    banner: "Freedom without clarity is chaos.",
  },
  {
    slug: "zsolver",
    name: "ZionPattern Solver",
    worker: "zsolver-download-tracker",
    github: "https://github.com/AzielEliab/zion-pattern-solver",
    ops: [
      { op: "patterns", method: "GET", summary: "Nine ontology nodes (Zioncheck seed). Not a verdict." },
      { op: "score", method: "POST", summary: "Score answers. Hard 75% cap, 25% floor." },
      { op: "session", method: "POST", summary: "Stateless session snapshot from answers." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
    ],
    example: { answers: [{ pattern_id: "P1", value: "yes" }, { pattern_id: "P2", value: "unknown" }] },
    banner: "Hard 75% confidence cap / 25% uncertainty floor. Provisional and assistive. Does not solve Zioncheck or any case.",
  },
  {
    slug: "azos",
    name: "AZ-OS",
    worker: "azos-download-tracker",
    github: "https://github.com/AzielEliab/azos",
    ops: [
      { op: "status", method: "POST", summary: "Read-only status / principles. No remote exec." },
      { op: "invite", method: "GET", summary: "Print invite / principles markdown. Not a remote shell." },
      { op: "principles", method: "GET", summary: "Read AZ-OS principles. exec/shell stay refuse." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
      { op: "session_open", method: "POST", summary: "Open an isolate-native prefab ethics session VFS. Not a host shell." },
      { op: "session_status", method: "POST", summary: "Preview the ethics VFS listing. Not host exec." },
      { op: "session_close", method: "POST", summary: "Seal the ethics session. exec/shell stay refuse." },
      { op: "session", method: "POST", summary: "Alias of session_open. Isolate ethics VFS, not a remote shell." },
      { op: "close", method: "POST", summary: "Alias of session_close. Seals the ethics session." },
      { op: "mode_list", method: "POST", summary: "Server, Bootstrap OS, and Full install. Not an OS yet without a kernel or userspace the machine can boot." },
      { op: "boot_path", method: "POST", summary: "Kernel base from the AZOS principles, plus any packaged boot image. Not booted, so this is not an OS yet. A browser tab is not the OS." },
      { op: "internet_base", method: "POST", summary: "Internet base on LAN, then Wi-Fi, then Bluetooth, then RF, then photon. mesh_node_live, alt_internet_live, and packet_path_live are live. Radio PHY is not live. Cellular is optional and refuses when no radio is present. The public door stays FG-STUB." },
      { op: "guardian", method: "POST", summary: "Digital Guardian stays on. It audits this operator's own requests on this machine and seals a lattice receipt. It cannot be turned off. It does not watch other people." },
      { op: "download_list", method: "POST", summary: "File list for one mode. Without a boot image the download stays incomplete. The phone web app is not the OS." },
      { op: "download_check", method: "POST", summary: "Complete only when a real kernel or userspace hash matches. A note is not an OS. A missing image stays not complete." },
      { op: "phone_path", method: "POST", summary: "Phone web app or bootstrap wrap. Neither is the OS. Flash stays unexecuted without a tested image. SIM is not wiped." },
      { op: "sim_lockout", method: "POST", summary: "SIM lockout is off by default. It never erases a SIM or eSIM." },
      { op: "cellular", method: "POST", summary: "Cellular is a packet carrier. Absent when no radio is present. No mock live." },
      { op: "ip_mask", method: "POST", summary: "IP masking across AZOS modes. Not masked when no checked mask path exists." },
      { op: "azcall", method: "POST", summary: "A changeable number with no fee is designed only. No call path." },
      { op: "veillock", method: "POST", summary: "Camera and screen share stay off unless the person turns them on for a task they asked for." },
      { op: "malware_sweep", method: "POST", summary: "Scan with the AZMail scanner. Live only when ClamAV is present. Never a mock clean." },
      { op: "airgap", method: "POST", summary: "Airgap before use. Same scanner honesty as AZMail." },
      { op: "human_check", method: "POST", summary: "Stop at a human check. No solver." },
    ],
    example: {},
    banner: "AZ-OS does not grant remote shell. Invite prints principles; exec requires a local token.",
  },
  {
    slug: "glossafilter",
    name: "Glossa Filter",
    worker: "glossafilter-download-tracker",
    github: "https://github.com/AzielEliab/glossafilter",
    ops: [
      { op: "render", method: "POST", summary: "Render an intent across bundled peer ids." },
      { op: "peers", method: "GET", summary: "List bundled Glossa Filter peer ids. Human opinion remains human." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
    ],
    example: { subject: "package", rel: "release", object: "filter", channel: "tooling" },
    banner: "Human opinion remains human, and tools remain tools.",
  },
  {
    slug: "miragegrid",
    name: "MirageGrid",
    worker: "miragegrid-download-tracker",
    github: "https://github.com/AzielEliab/miragegrid",
    ops: [
      { op: "assign", method: "POST", summary: "Assign a short-lived session node and cite Cap-7 mesh-name metadata. The Cap-7 factory is not a public ICANN registrar." },
      { op: "verify-receipt", method: "POST", summary: "Verify a MirageGrid control-plane receipt. Not a VPN hop." },
      { op: "bridge", method: "GET", summary: "Cap-7 .az duplication cite. Standard internet does not reach Cap-7. AZ domains resolve via hub HTTPS. resolves_to_hub false on Cap-7. Three of seven are false sites." },
      { op: "shuffle", method: "POST", summary: "Ping MirageGrid until one Cap-7 .az duplication lands. That landed mesh name is that-round update. Distinct names. No hardcoded host. Factory land LIVE. Standard internet does not reach Cap-7. Three of seven are false sites." },
      { op: "nodes", method: "GET", summary: "List ephemeral control-plane node ids. Not a hop mesh." },
      { op: "geo-target", method: "POST", summary: "Cap-7 plane region label on a factory name. Metadata only. Not a public egress IP. Not ICANN. Not AZVPN. Exec is fraggate_call." },
      { op: "session-stick", method: "POST", summary: "Cap-7 plane sticky mesh-node label. Same sticky_key, same node. Not a sticky public IP. Not AZVPN. Exec is fraggate_call." },
      { op: "egress-rotate", method: "POST", summary: "Cap-7 name plane only, not public egress or a packet path. Rotate the Cap-7 update land among factory names. Not a public egress IP. Not ICANN publish. Not a packet hop. Exec is fraggate_call." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
    ],
    example: {},
    banner: "MirageGrid assigns a short-lived session node and cites Cap-7 mesh-name metadata. The Cap-7 factory is not a public ICANN registrar. AZVPN is the suite VPN. Cap-7 geo, sticky session, and land rotation are LIVE on the Cap-7 plane, not a public egress IP.",
  },
  {
    slug: "staticclock",
    name: "StaticClock",
    worker: "staticclock-download-tracker",
    github: "https://github.com/AzielEliab/staticclock",
    ops: [
      { op: "advise", method: "POST", summary: "Five advisory fields for a geo. Not a scheduler." },
      { op: "advisory", method: "POST", summary: "Alias of advise. Companion advisory only." },
      { op: "anchors", method: "GET", summary: "List Top-30 geographic anchors." },
      { op: "click", method: "POST", summary: "Append a forward-only gear click to a client-held chain." },
      { op: "verify", method: "POST", summary: "Recompute gear-click hashes. Time only locks forward." },
      { op: "timeslate", method: "POST", summary: "Bind a click into a TemporalLock timeslate payload." },
      { op: "import_export", method: "POST", summary: "Export or import a client-held click chain. Hosted does not store." },
      { op: "doctor", method: "GET", summary: "Richer liveness: forward-only clicks. Does not increment download KV." },
    ],
    example: { geo: "United States" },
    banner: "StaticClock is not a scheduler and not a clock you set. Advisory fields only.",
  },
  {
    slug: "chronolock",
    name: "ChronoLock",
    worker: "chronolock-download-tracker",
    github: "https://github.com/AzielEliab/chronolock",
    ops: [
      { op: "advisory", method: "POST", summary: "One advisory for a last-known geo. Not a scheduler." },
      { op: "advise", method: "POST", summary: "Alias of advisory. Distinct from TemporalLock." },
      { op: "anchors", method: "GET", summary: "List Top-30 geographic anchors." },
      { op: "window", method: "POST", summary: "Report the Temporal Neutral Window for a geo. Not a cron." },
      { op: "doctor", method: "GET", summary: "Richer liveness: advisory window only. Does not increment download KV." },
    ],
    example: { geo: "United States" },
    banner: "ChronoLock is advisory only — not a scheduler, not targeting, not virality. Temporal Neutral Window 08:30–10:30 local. Distinct from TemporalLock.",
  },
  {
    slug: "postking",
    name: "Post-King Chess",
    worker: "postking-download-tracker",
    github: "https://github.com/AzielEliab/postking-chess",
    ops: [
      { op: "new", method: "POST", summary: "Start a game {difficulty, seed}." },
      { op: "move", method: "POST", summary: "Human UCI move + AI 1-ply continuity reply." },
      { op: "status", method: "POST", summary: "Continuity status for a FEN/state." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
    ],
    example: { difficulty: "steward", seed: 1 },
    banner: "The goal is not to win. The goal is to remain. Human is king-bound; AI has a Node, not a king.",
  },
  {
    slug: "azclce",
    name: "AZ-CLCE",
    worker: "azclce-download-tracker",
    github: "https://github.com/AzielEliab/az-clce",
    ops: [
      { op: "score", method: "POST", summary: "Jaccard triple / pairwise / CLCE+." },
      { op: "classify", method: "POST", summary: "Mismatch types. Type D is a label only." },
      { op: "gate", method: "POST", summary: "Pass iff triple ≥ min (default 0.7). Advisory." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
    ],
    example: { r: "login button blue", d: "login form submits", p: "login button submits" },
    banner: "CLCE detects inconsistency, not intent. Type D is a label, not a finding of malice. Threshold 0.7 is advisory. AZCoherence (AZC-0.1) is a separate peer product (second-pass coherence). Not a replacement.",
  },
  {
    slug: "ark",
    name: "The ARK",
    worker: "ark-download-tracker",
    github: "https://github.com/AzielEliab/ark",
    ops: [
      { op: "sweep", method: "POST", summary: "Mode E heuristics only (PE/ELF/Mach-O, powershell -enc, curl|sh). No clamscan. Payload is not stored." },
      { op: "levels", method: "GET", summary: "Auto-lock seconds and decoy counts. Behavior, not cryptography." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
      { op: "account_open", method: "POST", summary: "ARK account mode (USER-SIGNIN-ARK-1.0), default OFF. Username+password or vault_pub opens a vault. A wrong password opens a different, empty vault. No yes/no." },
      { op: "account_append", method: "POST", summary: "ARK account mode, default OFF. Append one user-signed, encrypted, sealed row. Append-only. No password, hash of it, or private key is stored." },
      { op: "account_recall", method: "POST", summary: "ARK account mode, default OFF. Recall that vault's rows; only the user's key decrypts them. A lost password means the history stays unreadable." },
      { op: "account_challenge", method: "POST", summary: "ARK account mode, default OFF. Get a single-use nonce for a vault_pub. The client signs it with its locally derived key; no username or password is sent." },
      { op: "account_session", method: "POST", summary: "ARK account mode, default OFF. Send vault_pub + nonce + user_sig; the runtime verifies against the vault's receipt chain and returns a 15-minute session. A wrong password simply opens a different, empty vault." },
    ],
    example: { text: "hello world" },
    banner: "The ARK is not a kernel. Hosted API never stores vaults, passphrases, password hashes or private keys. ARK account mode (account_*) is default OFF; when on, keys are derived in memory per call and only ciphertext is stored. Sweep is Mode E heuristics only.",
  },
  {
    slug: "azai",
    name: "AZAI",
    worker: "azai-download-tracker",
    github: "https://github.com/AzielEliab/azai",
    ops: [
      { op: "guide", method: "POST", summary: "Adaptive AZAI Guide. Lamb Lens first (Peace → Clarity → Service), then corpus/library. Prefer this for questions. Not a chat blend." },
      { op: "learner_guide", method: "POST", summary: "Alias of guide (human UI learner_guide call)." },
      { op: "ask", method: "POST", summary: "Alias of guide for MCP ask-shaped calls." },
      { op: "lamb-check", method: "POST", summary: "Run Lamb Lens (Peace → Clarity → Service) on {text}. No provider call." },
      { op: "lamb_check", method: "POST", summary: "Alias of lamb-check for MCP azai_lamb_check." },
      { op: "models", method: "GET", summary: "Protocol-mirror model list metadata only. Not a blend. Not a chat runner." },
      { op: "health", method: "GET", summary: "Liveness. Protocol mirror. Not a provider proxy." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
      { op: "engine_status", method: "POST", summary: "Show the active AZAI engine. Mesh when a measured mesh is answering. Ollama only as fallback. Absent engines refuse." },
      { op: "conversation", method: "POST", summary: "AZAI chat turn. Ollama answers only when it is the engine. Mesh is not claimed while Ollama answers." },
      { op: "agent", method: "POST", summary: "AZAI agent turn. Drafts only. Does not send mail or messages." },
      { op: "azclicker", method: "POST", summary: "AZclicker coding turn. A failed check stays failed. No captcha solver." },
      { op: "attach", method: "POST", summary: "Accept images, video, documents, archives, links, and other files. Scan and airgap before use." },
      { op: "crawl", method: "POST", summary: "Crawl or index only when the person asks. Records what was fetched. Does not rewrite published papers." },
      { op: "human_check", method: "POST", summary: "Stop at a captcha or are-you-a-robot check and leave it to the person." },
      { op: "cap7_lookup", method: "POST", summary: "Cap-7 name-plane lookup. Factory active use is LIVE. A found name is not the public site being up and is not an ICANN registration." },
      { op: "score_gate", method: "POST", summary: "Triad, physics, math, and geometry scores can block a claim. A score is not a source." },
      { op: "corpus_note", method: "POST", summary: "Keep a note beside a published paper. The published text is not rewritten." },
      { op: "receipt_learn", method: "POST", summary: "Score and rank sealed receipts and keep their original usage order." },
      { op: "receipt_status", method: "POST", summary: "Receipt present, chained, or missing. The body stays sealed." },
    ],
    example: { q: "Where is Florence?", text: "hello" },
    banner: "AZAI is a standalone local core, not a new foundation model and not an Ollama identity. Ollama is optional SLOT. Hosted /v1 is Guide + Lamb check (Peace → Clarity → Service), NOT a proxy that spends the author's paid keys. Prefer op=guide for questions. skill/doctor are diagnostics. chat/blend/complete stay refuse. Jeeves is not sovereign.",
  },
  {
    slug: "spectrallock",
    name: "SpectralLock",
    worker: "spectrallock-download-tracker",
    github: "https://github.com/AzielEliab/spectrallock",
    ops: [
      { op: "health", method: "GET", summary: "Liveness. Does not increment download KV." },
      { op: "modes", method: "GET", summary: "List live overlay modes (zero, tazel, vyrn, uv, rosetta, zen, chaos, balance, candle, indent, lemon). Wheel paint is separate from the spectral triad. Reports live pigment / restore-pigment plus leftover-bytes, revision-graph, universal recover, and handwriting metadata. Unredact / recover / handwriting are not FragGate door ops." },
      { op: "targets", method: "GET", summary: "List ink/page targets. Same targets as Aziel Corpus Library OCR." },
      { op: "overlay", method: "POST", summary: "Simplified overlay preview. PNG b64 in, longest side capped at 256 px. Accepts inject true|false (ON = wheel-paint membership, not recovered pigment; OFF is gray of the same gate; zero ignores the switch). Reports tazel_inband_pct and vyrn_inband_pct. Not the pigment door and not the full Python pipeline." },
      { op: "pigment", method: "POST", summary: "Restore lost pigment from a PNG where faded signal remains (listPigment / pigmentFromB64). Ops restore|estimate|refuse. Refuses SL-PIGMENT-GONE when the signal is gone. pigment_recovery is true on this path. 256 px preview." },
      { op: "restore-pigment", method: "POST", summary: "Alias of pigment. Restore lost pigment. Same engine as pigmentFromB64." },
      { op: "verify", method: "POST", summary: "Recompute overlay metadata hash (mode/target/geometry). Not forensic. Not OCR-from-black-box." },
      { op: "doctor", method: "GET", summary: "Richer liveness: 256px preview, not a spectrometer. Wheel paint is separate from the triad. Restore lost pigment is LIVE. AMOE is not a live product. Inject ON is not pigment recovery. Unredact / recover / handwriting are not FragGate door ops." },
    ],
    example: { mode: "rosetta", inject: true, b64: "<png-base64>" },
    banner: "Hosted overlay is a 256px preview. SpectralLock 0.3.1. Wheel paint is a membership-tint plane separate from the spectral triad (Tazel #1EC9A5, Vyrn #C00066, Zero #6F6485). Inject ON paints wheel membership, not recovered pigment. Restore lost pigment is LIVE on FragGate ops pigment and restore-pigment and refuses SL-PIGMENT-GONE when the faded signal is gone. AMOE is not a live product. Leftover-bytes recover, universal recover, and handwriting stay on the product Worker and are not FragGate door ops. UV is not a lamp. Balance/lemon/indent never invent marks.",
  },
  {
    slug: "azbot",
    name: "AZBot",
    worker: "azbot-download-tracker",
    github: "https://github.com/AzielEliab/azbot",
    ops: [
      { op: "health", method: "GET", summary: "Liveness. Skill, not a model." },
      { op: "skill", method: "GET", summary: "Return AZBot skill markdown. Does not increment download KV." },
      { op: "route", method: "POST", summary: "Route a request onto a catalog slug/op. Skill, not a model." },
      { op: "example", method: "GET", summary: "Sample AZBot route payload. Skill, not a model." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
    ],
    example: {},
    banner: "AZBot is a skill, not a foundation model. Hosted /v1/skill returns markdown. Call aziel-runtime for the engines. Jeeves is not sovereign.",
  },
  {
    slug: "employeelock",
    name: "EmployeeLock",
    worker: "employeelock-download-tracker",
    github: "https://github.com/AzielEliab/employeelock",
    ops: [
      { op: "health", method: "GET", summary: "Liveness. Does not increment download KV. Hosted never stores xlsx." },
      { op: "append-preview", method: "POST", summary: "Hash a proposed LOG row without writing a file. Hosted never stores xlsx." },
      { op: "verify-canonical", method: "POST", summary: "Recompute SHA-256 of posted canonical JSON. Not a truth score." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
      { op: "skill", method: "GET", summary: "Return EmployeeLock skill markdown. Does not increment download KV." },
    ],
    example: { event: "process outcome recorded with no named owner", result: "row logged as format proof", owner_named: "", confidence: 0.7 },
    banner: "EmployeeLock is a hash-chained accountability workbook. Not a court, not UL, not a truth score. Hosted never stores xlsx. Demo rows are format proof, not case facts.",
  },
  {
    slug: "foldlock",
    name: "FoldLock",
    worker: "foldlock-download-tracker",
    github: "https://github.com/AzielEliab/foldlock",
    ops: [
      { op: "health", method: "GET", summary: "Liveness. Does not increment download KV. Not zip." },
      { op: "fold-preview", method: "POST", summary: "Small UTF-8 text in, receipt + FLD3 base64 out. Cap ~8KB. Not zip." },
      { op: "unfold-preview", method: "POST", summary: "FLD3 base64 in, verified restore or error. Not zip." },
      { op: "pack-verify", method: "POST", summary: "Verify the shipped FoldLock Aziel Corpus Library tip (SHA-256). Refuse on mismatch. Not the full live library. Not zip. Not hosted_store." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
      { op: "skill", method: "GET", summary: "Return FoldLock skill markdown. Does not increment download KV." },
    ],
    example: { text: "the cat and the dog" },
    banner: "FoldLock is algorithmic tether-word suppression on UTF-8 text. Not zip. Hosted preview is not a general compressor. Ratios are receipts, not trophies. Short strings can grow.",
  },
  {
    slug: "whistlelock",
    name: "WhistleLock",
    worker: "whistlelock-download-tracker",
    github: "https://github.com/AzielEliab/whistlelock",
    ops: [
      { op: "health", method: "GET", summary: "Liveness. Does not increment download KV. Hosted never holds whistle files." },
      { op: "hash-preview", method: "POST", summary: "SHA-256 of posted bytes. Not stored. Hosted never holds whistle files." },
      { op: "canon-preview", method: "POST", summary: "Hash a proposed ledger row. Not stored. Not a mailer." },
      { op: "hash_put", method: "POST", summary: "Put bytes into the isolate hash object store. No CDN. send/mail/release stay refuse." },
      { op: "hash_get", method: "POST", summary: "Get isolate-hash bytes by SHA-256. No public URL." },
      { op: "hash_stat", method: "POST", summary: "Stat an isolate-hash object. Not a mailer." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
      { op: "skill", method: "GET", summary: "Return WhistleLock skill markdown. Does not increment download KV." },
    ],
    example: { summary: "sample drop", kind: "drop" },
    banner: "WhistleLock is a local drop ledger + dead-man copy. Not a mailer. Hosted never holds whistle files. The operator moves released packets.",
  },
  {
    slug: "trajectorylock",
    name: "TrajectoryLock",
    worker: "trajectorylock-download-tracker",
    github: "https://github.com/AzielEliab/trajectorylock",
    ops: [
      { op: "health", method: "GET", summary: "Liveness. Does not increment download KV. Hosted never stores media. Not a certified instrument." },
      { op: "example", method: "GET", summary: "Synthetic small JSON case. Not a real case. Does not increment download KV." },
      { op: "analyze", method: "POST", summary: "Small JSON case in, geometric result out. Cap size. NEVER store media. Not a certified forensic instrument." },
      { op: "verify", method: "POST", summary: "Recompute result_sha256. Not a certified instrument." },
      { op: "schema", method: "GET", summary: "List required fields and observation types. Small JSON only." },
      { op: "import_export", method: "POST", summary: "Export or import a small JSON case. NEVER store media." },
      { op: "hash_put", method: "POST", summary: "Put TrajectoryLock media bytes into the isolate hash store. No CDN. store_media stays refuse." },
      { op: "hash_get", method: "POST", summary: "Get isolate-hash media bytes by SHA-256. No public URL." },
      { op: "hash_stat", method: "POST", summary: "Stat an isolate-hash media object. Not a CDN." },
      { op: "doctor", method: "GET", summary: "Richer liveness: geometry only, no media CDN." },
      { op: "skill", method: "GET", summary: "Return TrajectoryLock skill markdown. Does not increment download KV." },
    ],
    example: {
      case_id: "MINIMAL-DIRECT-LINE",
      sources: [{ id: "survey-a", quality: 0.95, calibrated: true, independence_group: "survey-a" }],
      observations: [{ type: "direct_line", source_id: "survey-a", point: [0, 0, 1.2], direction: [1, 0.1, 0.02], angular_sigma_deg: 0.5, offset_sigma_m: 0.02 }],
      official_hypothesis: { point: [0.01, 0.01, 1.19], direction: [1, 0.11, 0.02], angular_sigma_deg: 0.7, offset_sigma_m: 0.04, angle_tolerance_deg: 3.0, offset_tolerance_m: 0.25 },
    },
    banner: "TrajectoryLock is a research prototype / auditable geometric test. Not a certified forensic instrument. Hosted never stores media. Match probability is P(match | declared model), not P(official account is true). Synthetic example results must never be represented as real-case findings.",
  },
  {
    slug: "mialock",
    name: "M.I.A.Lock",
    worker: "mialock-download-tracker",
    github: "https://github.com/AzielEliab/mialock",
    ops: [
      { op: "skill", method: "GET", summary: "Return M.I.A.Lock skill markdown. Does not increment download KV. Live Leaflet map is local CLI." },
      { op: "map", method: "GET", summary: "Sample casebook index stub. Live Leaflet map is local CLI mialock map. Not live tracking." },
      { op: "search-options", method: "GET", summary: "List archive / Doe / cold-case search modes. Search plans only." },
      { op: "queries", method: "POST", summary: "Render query families for a search mode. Search plans only. Doe leads ≠ ID." },
      { op: "doe-match", method: "POST", summary: "Rank Doe / unidentified notices vs a named-subject descriptor. Compatibility leads only. Never an ID." },
      { op: "coverage", method: "GET", summary: "Adapter coverage report + heat cells. Heat = search intensity / negative evidence — not presence." },
      { op: "example", method: "GET", summary: "Sample search / map payload shapes. Does not increment download KV." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
    ],
    example: { mode: "doe_cold", name: "Christina Green", jurisdiction: "Illinois", age_band: "20-30", sex: "female" },
    banner:
      "M.I.A.Lock 0.1.1: per-person event map, archive/Doe cold-case search, Doe descriptor matching, uncertainty ellipses, coverage heat. Purpose-bound missing-person / authorized investigative use. Doe hits are compatibility leads only — never auto-ID. Coverage heat ≠ presence. No live tracking. Author Aziel Eliab.",
  },
  {
    slug: "azieltether",
    name: "AzielTether",
    worker: "azieltether-download-tracker",
    github: "https://github.com/AzielEliab/azieltether",
    ops: [
      { op: "health", method: "GET", summary: "Liveness when the counted Worker is live. Does not increment download KV." },
      { op: "skill", method: "GET", summary: "Return AzielTether skill markdown when hosted. Does not increment download KV." },
      { op: "verify", method: "POST", summary: "Verify a hash-chain of downloaded package receipts. Not a VPN." },
      { op: "tip", method: "POST", summary: "Return the dual-chain tip hashes. Not a VPN. Not mesh-join." },
      { op: "dual-chain", method: "POST", summary: "Detect dual-chain forks on posted receipts. Not a VPN." },
      { op: "reconcile", method: "POST", summary: "Reconcile a posted hash-chain. Not arm. Not mesh-join." },
      { op: "pulse", method: "POST", summary: "Liveness pulse over posted receipts. Not a VPN." },
      { op: "peer-preview", method: "POST", summary: "Preview peer receipt hashes. Not mesh-join." },
      { op: "doctor", method: "GET", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
    ],
    example: {},
    banner:
      "AzielTether 0.1.0: central × decentral survival mesh for downloaded Aziel Eliab software. Prefer central Worker when up; peer hash-chain sync when down; reconcile on restore. Public HTTPS boards stay mesh-free. Not a VPN. Counted Worker live. Author Aziel Eliab.",
  },
  {
    slug: "peacelock",
    name: "PeaceLock",
    worker: "peacelock-download-tracker",
    github: "https://github.com/AzielEliab/peacelock",
    ops: [
      { op: "open", method: "POST", summary: "Open a PeaceLock lattice. HARD_DUTY refuses. Transcript / counterfactual / motive stay ABSENT." },
      { op: "seal", method: "POST", summary: "Seal chosen silence or chosen inaction onto the lattice. HARD_DUTY refuses. Does not invent a transcript." },
      { op: "break", method: "POST", summary: "End a sealed silence / inaction period. Still no transcript." },
      { op: "show", method: "POST", summary: "Show the lattice without inventing ABSENT fields." },
      { op: "verify", method: "POST", summary: "Verify hash-chain + ABSENT + HARD_DUTY invariants." },
      { op: "stamp", method: "POST", summary: "Timestamped file-hash envelope. Hashes bytes only. Does not store files." },
      { op: "upload_envelope", method: "POST", summary: "Same as stamp: timestamped file-hash envelope. Not a file store." },
      { op: "doctor", method: "POST", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
    ],
    example: { scope: "silence", subject: "chamber-1" },
    banner:
      "PeaceLock (PL-WP-0.1) records chosen silence or chosen inaction as a hash-chained receipt. Transcript, counterfactual, and motive are ABSENT. HARD_DUTY refuses a silence/inaction receipt. Not a transcript, not a court, not TemporalLock. Author Aziel Eliab.",
  },
  {
    slug: "azmail",
    name: "AZMail",
    worker: "azmail-download-tracker",
    github: "https://github.com/AzielEliab/azmail",
    ops: [
      { op: "airlock_classify", method: "POST", summary: "Classify text with the APP 1.0 airlock. Advisory only. Not an MTA." },
      { op: "scrub", method: "POST", summary: "Scrub emails, secrets, PANs, and phones from text. Advisory only." },
      { op: "trust_score", method: "POST", summary: "Advisory trust score (hard 0.75 cap). Not identity." },
      { op: "mesh_post", method: "POST", summary: "Post to the AZMail anonymous mail ring. Refuses when the mail ring is off (product-local default). Strips identity keys." },
      { op: "mesh_poll", method: "POST", summary: "Poll the anonymous MCP mesh ring. Alias of listen." },
      { op: "mesh_listen", method: "POST", summary: "Listen on the anonymous MCP mesh ring. Alias of poll." },
      { op: "mesh_enable", method: "POST", summary: "Turn the AZMail anonymous mail ring on. Rate-limited. Mail ring default is off." },
      { op: "mesh_disable", method: "POST", summary: "Turns the AZMail anonymous mail ring off. Product-local — not the QNM suite." },
      { op: "keyword_alert_set", method: "POST", summary: "Set fine-tuned keyword alerts for the anonymous ring." },
      { op: "keyword_alert_list", method: "POST", summary: "List keyword alerts." },
      { op: "keyword_alert_check", method: "POST", summary: "Check text against keyword alerts without posting." },
      { op: "classify", method: "POST", summary: "UI alias of airlock_classify. Same FragGate backend as the Worker UI button." },
      { op: "mailbox_open", method: "POST", summary: "Open a local isolate mailbox. Not SMTP. Not a public MTA." },
      { op: "notice_post", method: "POST", summary: "Agent→user notice sealed to the user key after scan and airgap. Not SMTP." },
      { op: "mail_post", method: "POST", summary: "Scan body, links, and files, then seal AZMail-to-AZMail to the user key. Ordinary SMTP is normal MIME, not end-to-end." },
      { op: "mail_send_base", method: "POST", summary: "Mail send base on the existing AZMail transport. Nothing is sent until a real transport accepts it. Public send stays refused." },
      { op: "inbox_pull", method: "POST", summary: "Pull ciphertext sealed to the user key. Open only with the caller private key, which is not stored." },
      { op: "ack", method: "POST", summary: "Acknowledge a local mailbox item. Not a release valve." },
      { op: "verify_receipt", method: "POST", summary: "Recompute a mailbox receipt hash. Not SMTP." },
      { op: "import_export", method: "POST", summary: "Client-held mailbox JSON. Hosted does not become an MTA." },
      { op: "transport_status", method: "POST", summary: "Scan LIVE-when-scanner-present. Airgap present. Mailbox encrypted-to-user. External SMTP is not end-to-end. Public smtp_send stays refused." },
      { op: "doctor", method: "GET", summary: "Richer liveness: transport refuse, mailbox ops, mesh default off. Does not increment download KV." },
      { op: "mailbox", method: "POST", summary: "UI alias of mailbox_open." },
      { op: "notice", method: "POST", summary: "UI alias of notice_post." },
      { op: "inbox", method: "POST", summary: "UI alias of inbox_pull." },
      { op: "malware_sweep", method: "POST", summary: "Same scanner as mailbox airgap. Live only when ClamAV is present." },
      { op: "airgap", method: "POST", summary: "Dirty-side scan before a sealed object. Absent scanner is not clean." },
    ],
    example: { text: "hello from the anonymous ring" },
    banner:
      "AZMail (APP 1.0): advisory airlock, user-key mailbox, and anonymous mesh. Scan is LIVE-when-scanner-present. Airgap is present. Mailbox is encrypted-to-user. External SMTP is not end-to-end. Public smtp_send stays refused. Reached only via FragGate (POST /v1/fraggate/call { slug: \"azmail\", op }). Not a full internet MTA. Mesh default off. deanonymize / harvest stay stub. Not Field 1.0. Not a Proton clone claim. Author Aziel Eliab.",
  },
  {
    slug: "azbrowser",
    name: "AZBrowser",
    worker: "azbrowser-download-tracker",
    github: "https://github.com/AzielEliab/azbrowser",
    ops: [
      { op: "ethical_search", method: "POST", summary: "Lamb Lens ethical search. Cite. Refuse harmful harvest. Never invent visit results." },
      { op: "lamb_lens_search", method: "POST", summary: "Alias of ethical_search. Same FragGate backend as the Worker UI button." },
      { op: "navigate", method: "POST", summary: "Sandboxed advisory fetch/metadata. No raw HTML. No Chromium exec." },
      { op: "airlock_ingest", method: "POST", summary: "Classify a URL or text before ingest. Refuses malware / harvest payloads." },
      { op: "tab_open", method: "POST", summary: "Open a session tab (in-memory or KV). Title is host metadata, not a claimed visit." },
      { op: "tab_list", method: "POST", summary: "List session tabs." },
      { op: "receipt_list", method: "POST", summary: "List hash-chained AZBrowser receipts." },
      { op: "verify", method: "POST", summary: "Verify an AZBrowser receipt hash." },
      { op: "receipt_verify", method: "POST", summary: "Alias of verify." },
      { op: "sandbox_status", method: "POST", summary: "Honest Workers Browser Rendering status. Chromium stays DEFERRED unless bound." },
      { op: "sandbox_render", method: "POST", summary: "Binding-gated Browser Rendering. Refuses private/onion/Tor. Does not fake Chromium." },
      { op: "doctor", method: "GET", summary: "Richer liveness: sandbox/Browser Rendering status. Chromium stays DEFERRED unbound." },
      { op: "airlock", method: "POST", summary: "UI alias of airlock_ingest. Same FragGate backend as the Worker UI button." },
      { op: "home", method: "POST", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
      { op: "vpn", method: "POST", summary: "Auto-bind AZVPN concentrator session. AZBrowser is not a VPN product. HTTPS/WS REAL; WireGuard/OpenVPN SLOT." },
      { op: "malware_sweep", method: "POST", summary: "Scan before use. Live only with the AZMail scanner. Never a mock clean." },
      { op: "airgap", method: "POST", summary: "Airgap a page or file before use. Same honesty as AZMail." },
      { op: "jeeves_site", method: "POST", summary: "Jeeves may build or change a page only when the person asks. Jeeves is not sovereign." },
      { op: "human_check", method: "POST", summary: "Stop at a captcha or are-you-a-robot check. No solver." },
    ],
    example: { q: "ethical web principles" },
    banner:
      "AZBrowser (AZB-1.0): Lamb Lens ethical research browser. Reached only via FragGate (POST /v1/fraggate/call { slug: \"azbrowser\", op }). Cite; refuse harmful harvest; never invent visit results. Not Chromium. tor_exit / phoenix_wipe / unrestricted proxy stay stub. AZNet is separate software (same FragGate door) — pairing is order/token only, not a shared Phase-1 UI. Author Aziel Eliab.",
  },
  {
    slug: "aznet",
    name: "AZNet",
    worker: "aznet-download-tracker",
    github: "https://github.com/AzielEliab/aznet",
    ops: [
      { op: "pair_status", method: "POST", summary: "Report functional-order AZBrowser pair state (order/token; hash continuity / side-net). Pairing ≠ tunnel. Both token and flag required for garden / mesh ops." },
      { op: "garden_list", method: "POST", summary: "List the custodian garden of hash refs. Refuses without AZBrowser pair. Never hosts payloads." },
      { op: "stamp", method: "POST", summary: "Stamp a hash ref into the garden. Hashes then discards bytes. Never hosts payloads." },
      { op: "verify_hash", method: "POST", summary: "Verify a garden hash ref. Integrity mismatch isolates. Never hosts payloads." },
      { op: "memorial_list", method: "POST", summary: "List the memorial ledger. Terminal / append-only. Requires AZBrowser pair." },
      { op: "memorial_append", method: "POST", summary: "Append a terminal memorial for a garden hash. No rewrite. Requires AZBrowser pair." },
      { op: "receipt_verify", method: "POST", summary: "Verify TemporalLock-style receipt + StaticClock timeslate fields." },
      { op: "name_claim", method: "POST", summary: "Claim a signed .aziel name on the FED-MESH relay. confirm true anchors ChainLock. Not ICANN. Not a payload host." },
      { op: "name_read", method: "POST", summary: "Read a .aziel name record or the names held by a handle." },
      { op: "name_resolve", method: "POST", summary: "Resolve a .aziel name to its target. Mesh name plane, not a second internet." },
      { op: "slot_read", method: "POST", summary: "Read reserved hub-mirror slots and friendly-name count for a handle." },
      { op: "witness", method: "POST", summary: "Witness a name statement. confirm true anchors ChainLock." },
      { op: "witness_read", method: "POST", summary: "Read witnesses for a name statement hash." },
      { op: "doctor", method: "POST", summary: "UI alias of health. Same FragGate backend as the Worker UI button." },
      { op: "pair", method: "POST", summary: "UI alias of pair_status. Reports functional-order pairing; does not invent a tunnel or unlock." },
    ],
    example: { pair_token: "aznet-azbrowser-pair", pair_flag: "azbrowser", hash: "0".repeat(64) },
    banner:
      "AZNet (AZN-WP-0.1): silent verification side-net on the Cap-7 and .aziel name plane. Hash continuity without hosting. Custodian garden of hash refs + memorial ledger. Integrity refuse/isolate. Separate software from AZBrowser (same FragGate door; functional-order pair: token AND flag required; own Worker / own UI). FragGate LIVE only for name and garden ops. Device-to-device packet carriers (LAN, Wi-Fi, Bluetooth, RF, photon flashes) stay NOT-READY / FG-STUB. Never hosts payloads. Author Aziel Eliab.",
  },
  {
    slug: "azhub",
    name: "AZHub",
    worker: "azhub-download-tracker",
    github: "https://github.com/AzielEliab/azhub",
    ops: [
      { op: "region_list", method: "POST", summary: "List Blank Key regions. Hub does not interpret meaning." },
      { op: "place_module", method: "POST", summary: "Place a module in a region without interpretation." },
      { op: "remove_module", method: "POST", summary: "Remove a placed module. Does not interpret." },
      { op: "tether_declare", method: "POST", summary: "Declare a tether between modules. Link only, not meaning." },
      { op: "tether_cut", method: "POST", summary: "Cut a declared tether." },
      { op: "tether_list", method: "POST", summary: "List declared tethers." },
      { op: "blank_key_status", method: "POST", summary: "Blank Key status. Interprets nothing. Auto-unlock / completeness stay refused." },
      { op: "list_modules", method: "POST", summary: "UI alias of region_list. Same FragGate backend as the Worker UI button." },
      { op: "place", method: "POST", summary: "UI alias of place_module. Same FragGate backend as the Worker UI button." },
    ],
    example: { region: "core", module_id: "foldlock" },
    banner:
      "AZHub (AIH-WP-1.0): neutral spatial container / Blank Key. Reached only via FragGate (POST /v1/fraggate/call { slug: \"azhub\", op }). Does not interpret meaning. Refuses auto-unlock and completeness events. AZInterface is sibling software under the same FragGate door. scorch_remote / ranking stay stub. Author Aziel Eliab.",
  },
  {
    slug: "azinterface",
    name: "AZInterface",
    worker: "azinterface-download-tracker",
    github: "https://github.com/AzielEliab/azinterface",
    ops: [
      { op: "genesis_status", method: "POST", summary: "Genesis seal + pre-locked page cycles." },
      { op: "site_state_get", method: "POST", summary: "Read custodial site state." },
      { op: "site_state_set", method: "POST", summary: "Advance one pre-locked page cycle. Skip / auto-unlock refuse." },
      { op: "integrity_check", method: "POST", summary: "Record integrity. Does not auto-unlock to ON." },
      { op: "witness_list", method: "POST", summary: "List custodial witnesses. Not a ranking." },
      { op: "page_cycle_status", method: "POST", summary: "Pre-locked cycles: OFF / integrity / ON / FULL SHUTDOWN / MEMORIAL." },
      { op: "genesis_boot", method: "POST", summary: "UI alias of genesis_status. Genesis is already sealed; no invented boot." },
      { op: "hold", method: "POST", summary: "UI alias of page_cycle_status. Reports the current pre-locked cycle." },
      { op: "mesh_radios", method: "POST", summary: "Mesh radios tile. confirm true calls FragGate mesh enable. MESH_RADIOS=off stays MESH-OFF. GET never enables." },
    ],
    example: { cycle: "OFF" },
    banner:
      "AZInterface (AIH-WP-1.0): the suite shell that opens Softwares on this computer, and a custodial operating environment. Reached only via FragGate (POST /v1/fraggate/call { slug: \"azinterface\", op }). Page cycles are pre-locked (OFF / integrity / ON / FULL SHUTDOWN / MEMORIAL). AZHub is sibling software under the same FragGate door. Package version 0.1.0. Local pipeline_arch, withdraw, scorch_local, and pair_* stay on the package. scorch_remote / auto_unlock / ranking / completeness_detect stay stub. Author Aziel Eliab.",
  },
  {
    slug: "aziel-corpus",
    name: "Aziel Digital Library",
    worker: "aziel-corpus-download-tracker",
    github: "https://github.com/AzielEliab/aziel-corpus",
    ops: [
      { op: "health", method: "GET", summary: "Liveness. Does not increment download KV. Public MASTER." },
      { op: "search", method: "GET", summary: "Search published corpus records. Anonymous GET." },
      { op: "example", method: "GET", summary: "Sample search payload. Does not increment download KV." },
      { op: "skill", method: "GET", summary: "Return Aziel Digital Library skill markdown. Does not increment download KV." },
      { op: "review", method: "POST", summary: "Rules review over posted or sample MASTER JSON. Not live D1 ingest." },
      { op: "score", method: "POST", summary: "Deterministic field completeness + sample overlap. Not a court score." },
      { op: "verify-backfill", method: "POST", summary: "Recompute canonical hashes against the bundled sample MASTER." },
      { op: "verify-geo", method: "POST", summary: "Sample gazetteer check (Florence). Not a live geocoder." },
      { op: "document-chain", method: "POST", summary: "Client-held document hash chain. Hosted does not store the library." },
      { op: "import_export", method: "POST", summary: "Client-held library JSON. Hosted does not persist MASTER." },
      { op: "tip-pack", method: "POST", summary: "Open the FoldLock-packed library tip (index cite + sample artifacts + About Aziel). Not the full live library on azielcorpuslibrary.net." },
      { op: "jeeves", method: "POST", summary: "Isolate-safe Ask Jeeves over sample MASTER / CORPUS_D1 records. Corpus easter-egg bitmaps are cited from the corpus Worker public paths and are not hosted here. Refuses secrets and triad-tamper. Not AZAI blend." },
      { op: "media-run", method: "POST", summary: "Binding-gated hash-chained media job. Whisper/vision only when Workers AI is bound. Does not invent transcripts." },
      { op: "doctor", method: "GET", summary: "Richer liveness: native-vs-proxy labels, binding-gated Whisper/OCR. Does not increment download KV." },
    ],
    example: { q: "Florence" },
    banner: `Aziel Digital Library v${VERSIONS["aziel-corpus"]}. Public MASTER. Anonymous GET is read-only. Signed-in accounts may ingest. Not a 26-card software index. Author Aziel Eliab only.`,
  },
  {
    slug: "4dmap",
    name: "4DMap",
    worker: "4dmap-download-tracker",
    github: "https://github.com/AzielEliab/4dmap",
    ops: [
      { op: "pin", method: "POST", summary: "Pin a declared mark (product 0.2 verb). Opens a card when card_id is omitted." },
      { op: "span", method: "POST", summary: "Span two axes on one card, or two existing cards (Δ)." },
      { op: "stack", method: "POST", summary: "Stack declared cards onto Γ. Does not invent cards." },
      { op: "gap", method: "POST", summary: "Record a declared Δ gap. Not a truth score." },
      { op: "fork", method: "POST", summary: "Keep a sibling fork of a declared card. No winner." },
      { op: "walk", method: "POST", summary: "Walk card_ids or a tip prev_hash chain. Not a sequential gate." },
      { op: "lens", method: "POST", summary: "Silent lens over declared cards. Empty hit is Π-EMPTY." },
      { op: "class", method: "POST", summary: "Pin a declared Π class. Empty label is Π-EMPTY." },
      { op: "cohort", method: "POST", summary: "Pin a declared Π cohort of card ids." },
      { op: "absence", method: "POST", summary: "Absence lens. Silent miss is Π-EMPTY." },
      { op: "cap", method: "POST", summary: "ZionPattern confidence cap 75%. Not P(the world is true)." },
      { op: "join", method: "POST", summary: "Join two existing cards. Π→T backdate refuses." },
      { op: "list", method: "POST", summary: "List inspection cards, walks, and kept forks." },
      { op: "example", method: "POST", summary: "Synthetic T pin. Never a real-case finding." },
      { op: "card_new", method: "POST", summary: "Open a four-axis inspection card (T/Δ/Γ/Π). Not a sequential gate." },
      { op: "card_pin", method: "POST", summary: "Pin a declared mark onto one axis. Invent-mark refuses." },
      { op: "card_span", method: "POST", summary: "Span two axes that already have pins. Does not invent marks." },
      { op: "card_join", method: "POST", summary: "Join two existing cards. FragGate claims cite join type." },
      { op: "card_walk", method: "POST", summary: "Walk an ordered list of cards. ChainLock may stamp the walk hash." },
      { op: "card_list", method: "POST", summary: "List inspection cards and walks in this isolate." },
      { op: "verify_hash", method: "POST", summary: "Recompute a card or walk hash. Not a truth score." },
      { op: "frame_status", method: "POST", summary: "Read the inspection frame (T/Δ/Γ/Π). Not a sequential gate and not an extra door." },
      { op: "axis_describe", method: "POST", summary: "Describe one axis and its neighbors. Axes are simultaneous." },
      { op: "walk_trace", method: "POST", summary: "Trace a declared walk. 4DMap is not a sequential gate." },
      { op: "card_export", method: "POST", summary: "Export a declared card or the isolate snapshot. Hash-closed." },
      { op: "card_import", method: "POST", summary: "Import a previously exported card. Hash mismatch and invent-mark refuse." },
      { op: "verify_chain", method: "POST", summary: "Verify card prev_hash or walk card-hash chain. Not a truth score." },
      { op: "neighbor_cite", method: "POST", summary: "Cite a neighbor engine on a declared card (join type neighbor or cite)." },
      { op: "frame", method: "POST", summary: "UI alias of frame_status. Same FragGate backend as the Worker UI button." },
      { op: "axis", method: "POST", summary: "UI alias of axis_describe. Same FragGate backend as the Worker UI button." },
      { op: "trace", method: "POST", summary: "UI alias of walk_trace. Same FragGate backend as the Worker UI button." },
      { op: "export", method: "POST", summary: "UI alias of card_export. Same FragGate backend as the Worker UI button." },
      { op: "import", method: "POST", summary: "UI alias of card_import. Same FragGate backend as the Worker UI button." },
      { op: "neighbor", method: "POST", summary: "UI alias of neighbor_cite. Same FragGate backend as the Worker UI button." },
      { op: "memory_cite", method: "POST", summary: "Optional AKM-TRIAD-1.0 fabric cite of a 4DM-CARD. Card hash unchanged. Posterior is not truth." },
      { op: "memory_observe", method: "POST", summary: "Build an observation packet for FragGate memory_observe. Not forwarded from this op. Not a second door." },
      { op: "library_pin", method: "POST", summary: "Pin a 4DM-PIN-FRAME from paper date, event, and lat/lon or gazetteer id." },
      { op: "plot", method: "POST", summary: "Inspection plot of lattice pins. REAL and MOCK stay labeled." },
      { op: "possibility", method: "POST", summary: "Labeled time×geo possibility and cited bayesian input. They stay separate numbers." },
      { op: "pattern_recall", method: "POST", summary: "Count recurring feature hashes on the hashchain lattice." },
      { op: "lattice_tip", method: "POST", summary: "List append-only lattice tips." },
      { op: "poison_refuse", method: "POST", summary: "Append a refuse-set card. Feature hash only." },
      { op: "news_status", method: "POST", summary: "Read AZNews live status from the AzNewsStore Durable Object: outlets live of configured, stored news / weather / sky counts, full-text coverage, pins, receipts. Flags turn true only from stored data." },
      { op: "news_pin", method: "POST", summary: "Item -> pins from the AzNewsStore (item_id, url, or newest). Pins are minted at pull time. Refuses AZNEWS-NO-MATCH when the store has no such item; payload.fetch/real keeps the legacy supplied-item path." },
      { op: "news_open", method: "POST", summary: "Pin -> item from the AzNewsStore (pin_id, or the newest pin), with the pin<->item link check. Refuses AZNEWS-NO-MATCH when the pin is not stored." },
      { op: "news_ingest", method: "POST", summary: "Standalone AZNews store. Wording, image hash, and score go on both hash chains. Does not pin the map." },
      { op: "news_sources", method: "POST", summary: "Press Gazette English-language top 50. Configured outlets stay not live until a fetch stores an item." },
      { op: "news_weather", method: "POST", summary: "Open-Meteo observations by UN M49 region. A missing observation is a gap. Weather is not live globally unless every region was fetched." },
      { op: "news_black_swan", method: "POST", summary: "Cited historical black-swan rows. A row with a date can pin on 4DMap. A missing day stays unpinned." },
      { op: "news_feed", method: "POST", summary: "Latest real headlines from the official public RSS of the top-50 outlets: title, link, wording (feed body or summary, full_text flagged), image sha256, triad score. Mints view receipts." },
      { op: "news_item", method: "POST", summary: "Open one stored item by item_id with its two pins and pull receipt. Mints a view receipt linked to the pull receipt." },
      { op: "news_sky", method: "POST", summary: "Computed sky (astronomy-engine): tropical Sun sign, IAU constellation, Moon phase and sign, equinoxes, solstices, season per hemisphere, constellations visible tonight per region." },
      { op: "news_pins", method: "POST", summary: "4DMap pins with type and color (red event, blue report, black/white correspondence, orange weather, gold sky), era (+-3 years), and the last 10 pins added." },
      { op: "news_pin_open", method: "POST", summary: "Open one pin by pin_id (permalink /aznews?pin=<id>) with its report and receipts." },
      { op: "news_receipts", method: "POST", summary: "Latest pull receipts and view receipts. Rows are hash-linked." },
      { op: "news_verify", method: "POST", summary: "Walk the AZNews dual lattice (primary + secondary) over the latest rows and recheck document hashes. Fail closed." },
      { op: "news_globe", method: "POST", summary: "One read for the /aznews globe: status, pins, last 10, headlines, weather, sky." },
      { op: "news_events_list", method: "POST", summary: "AZNEWS-DAILY-1.0: sorted classified events (impact 1-5). Read-only. Default sort event_date desc, impact desc, event_id asc." },
      { op: "news_backfill_status", method: "POST", summary: "AZNEWS-DAILY-1.0: backwards weekly cursor, coverage_gaps, last_completed_day. Read-only." },
      { op: "news_issues_list", method: "POST", summary: "AZNEWS-DAILY-1.0: current-issues registry (impact 3-5 live clusters). Read-only." },
      { op: "news_daily_run", method: "POST", summary: "AZNEWS-DAILY-1.0: run the live classify pass and one backwards weekly backfill window. confirm=true required." },
      { op: "news_events_import", method: "POST", summary: "AZNEWS-DAILY-1.0: import classified event rows. confirm=true required. Append-only." },
      { op: "layers_catalog", method: "POST", summary: "4DM-LAYER-CONTRACT-1.0 Phase 1 data-layer catalog (read-only). paths.flights stays held ABSENT / Π-EMPTY. installed/engine_installed/live stay false." },
      { op: "layers_epoch", method: "POST", summary: "4DM-LAYER-CONTRACT-1.0 Phase 1 layers at an epoch T (signed BCE years like -9999). Out-of-range and held layers are ABSENT / Π-EMPTY, never infilled. An unparseable epoch fails closed." },
      { op: "layer_validate", method: "POST", summary: "4DM-LAYER-CONTRACT-1.0 fail-closed layer card build/verify (or Δ span). Refuses missing sha256, invent_mark, truth_score, lumen_panel, backdated Γ, flipped honesty flags, and non-commercial sources by default." },
      { op: "viewer_config", method: "POST", summary: "Dual globe viewer config: MapLibre GL JS + deck.gl on mobile, keyless CesiumJS on desktop, internal Layers -> Globe engine override. cesium_ion_token null, zero_spend true." },
      { op: "ingest_pin", method: "POST", summary: "Alias of library_pin." },
      { op: "plot_pins", method: "POST", summary: "Alias of plot." },
      { op: "score_hooks", method: "POST", summary: "Alias of possibility." },
      { op: "possibility_cite", method: "POST", summary: "Alias of possibility." },
      { op: "lattice_tips", method: "POST", summary: "Alias of lattice_tip." },
      { op: "receipt_v1_hash", method: "POST", summary: "Mint a 4DM-RECEIPT-V1 JCS SHA-256 receipt. Legacy 4DM-CARD hashes stay unchanged." },
      { op: "receipt_v1_verify", method: "POST", summary: "Verify a 4DM-RECEIPT-V1 receipt, including the synthetic golden vector." },
      { op: "cross_lattice_append", method: "POST", summary: "Append a 4DM-CROSS-LATTICE-V1 point. confirm=true required." },
      { op: "cross_lattice_verify", method: "POST", summary: "Verify a 4DM-CROSS-LATTICE-V1 point or bundle." },
      { op: "cross_lattice_export", method: "POST", summary: "Export the isolate 4DM-CROSS-LATTICE-V1 chain." },
      { op: "cross_lattice_import", method: "POST", summary: "Import a verified standalone 4DM-CROSS-LATTICE-V1 bundle. confirm=true required." },
      { op: "cross_lattice_tip", method: "POST", summary: "Read the isolate cross-lattice tip." },
      { op: "history_source_stage", method: "POST", summary: "Stage a hashed source candidate. confirm=true. Isolate only." },
      { op: "history_admit", method: "POST", summary: "Admit a staged source with an exact selector. confirm=true." },
      { op: "history_refuse", method: "POST", summary: "Refuse a staged source. confirm=true." },
      { op: "history_event_list", method: "POST", summary: "List admitted history events. Read-only." },
      { op: "history_retract", method: "POST", summary: "Append a retraction receipt. Prior receipts stay. confirm=true." },
      { op: "history_correct", method: "POST", summary: "Append a correction receipt. Prior receipts stay. confirm=true." },
      { op: "mesh_layer_list", method: "POST", summary: "List the 128-layer / 16-domain registry. Unavailable layers stay ABSENT or HELD." },
      { op: "mesh_layer_status", method: "POST", summary: "Read one pattern-mesh layer status." },
      { op: "mesh_pattern_register", method: "POST", summary: "Register a frozen pattern spec. confirm=true." },
      { op: "mesh_pattern_run", method: "POST", summary: "Run a registered pattern spec on synthetic or empty inputs. confirm=true." },
      { op: "mesh_job_status", method: "POST", summary: "Read a pattern job status." },
      { op: "mesh_pattern_inspect", method: "POST", summary: "Inspect a pattern result. Not a causal claim." },
      { op: "mesh_checkpoint", method: "POST", summary: "Emit rail tips checkpoint. confirm=true." },
      { op: "mesh_verify", method: "POST", summary: "Verify pattern-mesh rail tips and registry counts." },
      { op: "mesh_export", method: "POST", summary: "Export isolate pattern-mesh state." },
      { op: "mesh_import", method: "POST", summary: "Remote mesh import stays gated. confirm=true still writes nothing hosted." },
      { op: "audit.chronology", method: "POST", summary: "HA-01 chronology auditor. Conflicting dates stay visible." },
      { op: "audit.lineage", method: "POST", summary: "HA-02 source genealogy. Copies are not independent witnesses." },
      { op: "audit.consensus", method: "POST", summary: "HA-03 historical consensus ledger. Unknown stays unknown." },
      { op: "audit.witness", method: "POST", summary: "HA-04 manuscript witness. Lacunae are not filled." },
      { op: "audit.contradiction", method: "POST", summary: "HA-05 contradiction registry." },
      { op: "audit.coverage", method: "POST", summary: "HA-06 evidence coverage. Unknown denominator stays null." },
      { op: "audit.causality", method: "POST", summary: "HA-07 causality validator. Association is not causation." },
      { op: "audit.adversarial", method: "POST", summary: "HA-08 adversarial history. No preferred result." },
      { op: "audit.earth.compare", method: "POST", summary: "HA-09 Earth observation compare. Original units retained." },
      { op: "audit.model.run", method: "POST", summary: "HA-10 comparative Earth chronology. No preferred verdict." },
      { op: "audit.receipt.verify", method: "POST", summary: "Verify audit/history receipts." },
      { op: "atlas.catalog", method: "POST", summary: "HA-11 ChronoAtlas catalog. No live harvest claimed." },
      { op: "atlas.compare", method: "POST", summary: "HA-11 map compare. Publication date is not depicted date." },
      { op: "trace.case", method: "POST", summary: "HA-12 Lost Trace case intake. confirm=true. No real target coordinates." },
      { op: "trace.run", method: "POST", summary: "HA-12 synthetic reachability. confirm=true. Modeled points stay off baseline." },
      { op: "trace.replay", method: "POST", summary: "HA-12 replay a synthetic run." },
      { op: "trace.diff", method: "POST", summary: "HA-12 compare prior and new regions. Prior runs stay." },
      { op: "trace.receipt", method: "POST", summary: "HA-12 export a generalized trace receipt." },
      { op: "trace.depth", method: "POST", summary: "HA-13 DepthTrace synthetic depth. Unknown stays unknown." },
      { op: "audit_engine", method: "POST", summary: "HA-14..HA-23 4DM-EXPANSION-1.0 synthetic MOCK calculators and ABSENT submetric catalog. Read-only. No baseline A admission." },
    ],
    example: { label: "inspect-1" },
    banner:
      "4DMap (4DM-WP-1.0 / 0.3.0): four-axis inspection frame T/Δ/Γ/Π. Inspection frame after AZPIPE routes to isolated engines — not an extra door (domains_are_doors:false). Library pin frames and hashchain lattice memory are public door ops. AZNews can store an item on its own, or pin it here and open it from the map. An empty pin refuses AZNEWS-SOURCE-ABSENT. Not a sequential gate. Not a truth score. Not a Lumen panel. Not a globally live news product. Does not invent marks or backdate class. Neighbors TemporalLock / StaticClock / ChronoLock / TrajectoryLock / SpectralLock. FragGate claims cite join types. ChainLock may stamp walks. Author Aziel Eliab.",
  },
  {
    slug: "azcoherence",
    name: "AZCoherence",
    worker: "azcoherence-download-tracker",
    github: "https://github.com/AzielEliab/AZCoherence",
    ops: [
      { op: "doctor", method: "GET", summary: "Richer liveness: coherence receipt, refuse list, AZ-CLCE neighbor. Does not increment download KV." },
      { op: "verify", method: "POST", summary: "Recompute a posted AZCoherence receipt hash. Not a truth score." },
      { op: "review_triad", method: "POST", summary: "Review a posted triad (and optional alternate). Advisory. Never invents evidence." },
      { op: "alternate_score", method: "POST", summary: "Score the alternate path only. Does not invent a missing score." },
      { op: "coherence_check", method: "POST", summary: "Primary vs alternate → PASS / FLAG / NEUTRALIZE / REFUSE. Structured receipt. Confidence ≠ truth." },
      { op: "neutralize_hallucination", method: "POST", summary: "Advisory neutralize of a scoring hallucination. Does not invent evidence. Does not emit a truth score." },
    ],
    example: {
      r: "login button blue submit",
      d: "login form submits",
      p: "login button submits",
      alternate: { r: "login button blue submit", d: "login form submits", p: "login button submits" },
      evidence: ["posted R/D/P layers"],
      confidence: 0.6,
    },
    banner:
      "AZCoherence (AZC-0.1): second-pass triad coherence reviewer. Peer AZ-CLCE detects R/D/P inconsistency; this engine reviews primary vs alternate → PASS / FLAG / NEUTRALIZE / REFUSE. Never invents evidence. Confidence ≠ truth. Neighbor of AKM-TRIAD fabric. Product cite https://github.com/AzielEliab/AZCoherence. FragGate only. Author Aziel Eliab.",
  },
  {
    slug: "embryolock",
    name: "EmbryoLock",
    worker: "embryolock-download-tracker",
    github: "https://github.com/AzielEliab/EmbryoLock",
    local_destructive_boundary: true,
    ops: [
      { op: "doctor", method: "POST", summary: "Cite vault posture + local-destructive boundary. Does not unlock." },
      { op: "verify_hash", method: "POST", summary: "Compare a digest to the published EmbryoLock SHA256HASH. Does not decrypt." },
      { op: "verify-hash", method: "POST", summary: "UI alias of verify_hash." },
      { op: "policy", method: "POST", summary: "Cite destruction-over-recovery threat model. Not an unlock." },
      { op: "limitation", method: "POST", summary: "Cite known limitations. Not an unlock." },
      { op: "cite", method: "POST", summary: "UI alias of policy." },
      { op: "limitations", method: "POST", summary: "UI alias of limitation." },
    ],
    example: { digest: "fa2e7203bd3924170e94c62357e29764b925a82c2cf708807128bd096333250d" },
    banner:
      "EmbryoLock: offline destructive-over-recovery vault (Stealth+ v1.1). Live cite/health/doctor/verify-hash/policy on FragGate. Wipe / scorch / unlock-after-fail stay local-only — Never execute on the public mesh. Vault/Custody with ARK (isolation label, not a second door). worker_home embryolock-download-tracker. This isolate does not run Argon2id or AES-GCM. Author Aziel Eliab.",
  },
  {
    slug: "azchat",
    name: "AZChat",
    worker: "azchat-download-tracker",
    github: "https://github.com/AzielEliab/azchat",
    ops: [
      { op: "doctor", method: "GET", summary: "UI alias of health. Mesh hop default off. Not SMTP." },
      { op: "handle_new", method: "POST", summary: "Mint a spendable AZChat handle. Rotate unlinks the token." },
      { op: "handle_rotate", method: "POST", summary: "Rotate a handle. Prior token is unlinked." },
      { op: "room_open", method: "POST", summary: "Open an ephemeral two-handle room with TTL. Seals when expired." },
      { op: "room_post", method: "POST", summary: "Post in a room as a live member handle. Stranger is 404." },
      { op: "room_pull", method: "POST", summary: "Pull room posts. Caller must be a member. Stranger pull 404." },
      { op: "bus_send", method: "POST", summary: "Send an agent bus frame. Not AZMail. Mesh default off." },
      { op: "bus_poll", method: "POST", summary: "Poll the agent bus. Not a mesh hop." },
      { op: "verify_receipt", method: "POST", summary: "Recompute an AZChat receipt hash." },
      { op: "import_export", method: "POST", summary: "Client-held JSON. Hosted does not store a chat archive." },
      { op: "channel_seal", method: "POST", summary: "Seal AZChat-to-AZChat in this channel only. Outside bridges are not end-to-end." },
      { op: "bridge_status", method: "POST", summary: "WhatsApp, Facebook, Gmail, Outlook, and Yahoo bridges are not live and not end-to-end." },
      { op: "malware_sweep", method: "POST", summary: "Scan a chat part. Live only when the AZMail scanner is present." },
      { op: "airgap", method: "POST", summary: "Airgap a chat part before use. Never a mock clean." },
    ],
    example: { text: "bus frame from agent-a" },
    banner:
      "AZChat product contract: join from the all-rooms list; a hosted room appears in that list; a private room requires a passphrase. Those options ship with the AZChat product. This runtime keeps handle, two-handle room, and bus ops. FragGate only. mesh_enabled_default true. Suite mesh membership is on. Not SMTP. Not AZMail. Do not bridge. Stranger room_pull is 404. Author Aziel Eliab.",
  },
  {
    slug: "zkattest",
    name: "ZKAttest",
    github: "https://github.com/AzielEliab/aziel-runtime",
    ops: [
      { op: "doctor", method: "GET", summary: "Richer liveness: hash-commitment attest, refuse list. Does not increment download KV." },
      { op: "commit", method: "POST", summary: "SHA-256 commitment of salt+witness. Witness is not returned. Not a SNARK." },
      { op: "attest", method: "POST", summary: "Bind a public statement to a commitment. Refuses a posted witness." },
      { op: "open", method: "POST", summary: "Check a commitment opening the caller already holds. Reveals; not a ZK proof." },
      { op: "verify", method: "POST", summary: "Recompute a public attest receipt hash. Does not recover a witness." },
      { op: "limitation", method: "GET", summary: "Honesty labels: REAL hash commitment; SLOT for Groth16/SNARK." },
    ],
    example: { statement: "receipt bound without publishing the witness", commitment: "0".repeat(64) },
    banner:
      "ZKAttest (ZK-ATTEST-0.1): hash-commitment attest. Witness stays off the public receipt. Not Groth16 / SNARK / STARK. In-runtime placement (no invented product Worker). FragGate only. Author Aziel Eliab.",
  },
  {
    slug: "mmconsensus",
    name: "MMConsensus",
    github: "https://github.com/AzielEliab/aziel-runtime",
    ops: [
      { op: "doctor", method: "GET", summary: "Richer liveness: posted-opinion tally, refuse list. Does not increment download KV." },
      { op: "tally", method: "POST", summary: "Majority over caller-supplied verdicts. Does not call models." },
      { op: "agree", method: "POST", summary: "Token Jaccard over posted opinion texts. HEURISTIC. Not live inference." },
      { op: "limitation", method: "GET", summary: "Honesty labels: HEURISTIC tally; SLOT for live multi-model calls." },
    ],
    example: {
      statement: "Ship the catalog Worker this week.",
      opinions: [
        { source: "a", verdict: "PASS", text: "OpenAPI review is done" },
        { source: "b", verdict: "PASS", text: "OpenAPI review finished" },
      ],
    },
    banner:
      "MMConsensus (MM-CONSENSUS-0.1): structured consensus over opinions you already have. Adjacent to DecisionGATE — not a replacement hop. No live model calls. In-runtime placement. FragGate only. Author Aziel Eliab.",
  },
  {
    slug: "toolbench",
    name: "ToolBench",
    github: "https://github.com/AzielEliab/aziel-runtime",
    ops: [
      { op: "doctor", method: "GET", summary: "Richer liveness: synthetic suite, refuse list. Does not increment download KV." },
      { op: "suite", method: "GET", summary: "List synthetic FragGate refuse / happy cases. Self-test ≠ third-party lab." },
      { op: "run_case", method: "POST", summary: "Classify one named synthetic case against the live door table. Does not invent a pass." },
      { op: "limitation", method: "GET", summary: "Honesty labels: REAL door classification; SLOT for invent_completeness." },
    ],
    example: { id: "fg-halluc" },
    banner:
      "ToolBench (TOOLBENCH-0.1): synthetic FragGate / Sentinel / TDQS refuse playground. Self-test ≠ third-party lab. Not . In-runtime placement. FragGate only. Author Aziel Eliab.",
  },
  {
    slug: "azvpn",
    name: "AZVPN",
    github: "https://github.com/AzielEliab/aziel-runtime",
    ops: [
      { op: "doctor", method: "GET", summary: "Richer liveness: REAL/SLOT tunnel matrix. Does not increment download KV." },
      { op: "describe", method: "POST", summary: "Public VPN concentrator cite. HTTPS/WS REAL; WireGuard/OpenVPN SLOT." },
      { op: "open", method: "POST", summary: "Open an application-layer HTTPS/WS tunnel session with a receipt." },
      { op: "status", method: "POST", summary: "Read one concentrator session. Not a kernel VPN status." },
      { op: "list", method: "POST", summary: "List concentrator sessions." },
      { op: "close", method: "POST", summary: "Close a concentrator session." },
      { op: "send", method: "POST", summary: "Queue an encrypted envelope on the session inbox." },
      { op: "recv", method: "POST", summary: "Pull queued ciphertext envelopes." },
      { op: "pull", method: "POST", summary: "Alias of recv." },
      { op: "peers", method: "POST", summary: "Peer routing table for open sessions." },
      { op: "attach", method: "POST", summary: "Mint a WS attach ticket for the same inbox. Not a second door." },
      { op: "limitation", method: "GET", summary: "Honesty labels: HTTPS/WS REAL; WireGuard/OpenVPN/L3 SLOT." },
    ],
    example: { kind: "https_ws", peer: "peer-a" },
    banner:
      "AZVPN (AZVPN-CONCENTRATOR-1.0): automatic public VPN / tunnel concentrator. HTTPS/WS REAL. WireGuard / OpenVPN / L3 stay SLOT. default_vpn_backend azvpn; auto_use true. Separate software from AZNet and AZBrowser (same FragGate door). In-runtime placement (no invented product Worker). Author Aziel Eliab.",
  },
  {
    slug: "azconsequence",
    name: "AZConsequence",
    github: "https://github.com/AzielEliab/AZConsequence",
    ops: [
      { op: "describe_domain", method: "POST", summary: "Describe the generic scenario-scoring mode and bounds. Domain adapters are UNAVAILABLE." },
      { op: "validate_case", method: "POST", summary: "Strictly validate an azc.scenarios.v1 case (unknown fields, duplicate keys, pollution keys rejected)." },
      { op: "score_scenarios", method: "POST", summary: "Finite-hypothesis model-conditional posterior with lineage dedupe and sensitivity grid. Causal conclusion ABSTAINED." },
      { op: "trace_gaps", method: "POST", summary: "List unavailable evidence, instability, and unverified assumptions as questions." },
      { op: "compare_models", method: "POST", summary: "Compare 2 to 8 caller-declared models. Agreement is not proof." },
      { op: "report_preview", method: "POST", summary: "Preview a model-conditional report. Writes nothing." },
      { op: "verify_export", method: "POST", summary: "Verify hash-linked receipts and build a 4DMap pattern-chain link only when personal === false and public_info === true." },
    ],
    example: { case_id: "hvac-synthetic" },
    banner:
      "AZConsequence (AZC-1.0-draft): bounded retrospective scenario scoring. Scores are MODEL_CONDITIONAL_UNCALIBRATED and the causal conclusion is ABSTAINED. Receipts are hash-linked, sealed, and tamper-evident. 4DMap pattern-chain export is fail-closed to non-personal public info and never promotes a baseline. In-runtime placement (no invented product Worker). FragGate only. Not deployed. Author Aziel Eliab.",
  },
  {
    slug: "azcontinuum",
    name: "AZContinuum",
    github: "https://github.com/AzielEliab/aziel-runtime",
    ops: [
      { op: "verify_event", method: "POST", summary: "Verify an azc.event.v1 envelope against a pinned public key. Unknown schema, tool, key, or signature refuses closed." },
      { op: "verify_refusal", method: "POST", summary: "Verify an azc.refusal.v1 receipt. Extra keys and success-shaped refusals fail closed." },
      { op: "verify_golden", method: "POST", summary: "Reproduce the standalone AZContinuum v0.1 golden vector. RFC 8032 test key 1, not a production identity." },
      { op: "verify_native", method: "POST", summary: "Verify a Runtime session receipt or 4DM-CARD with its native hash. Does not rewrite the native digest." },
      { op: "wrap_native", method: "POST", summary: "Wrap a verified native digest in a private AZC payload. Signing keys are refused. Writes nothing." },
      { op: "scope_check", method: "POST", summary: "Enforce private default, refuse shared as TARGET, and require explicit consent plus zero private refs for public projection." },
      { op: "preview_release", method: "POST", summary: "Preview the exact public field set. Writes nothing. Private event ids are refused." },
      { op: "project_4dmap", method: "POST", summary: "Export a read-only 4DMap projection of verified public events. Cannot mutate signed inputs." },
      { op: "verify_snapshot", method: "POST", summary: "Verify an azc.snapshot.v1 public snapshot, set root, and optional checkpoint." },
      { op: "verify_checkpoint", method: "POST", summary: "Verify an azc.checkpoint.v1 flat set commitment. Not a Merkle proof." },
    ],
    example: { op: "verify_golden" },
    banner:
      "AZContinuum (v0.1.0): scope-isolated evidence-graph adapter. Verifies azc.event.v1 and azc.refusal.v1, wraps native Runtime hashes without rewriting them, and exports a read-only 4DMap projection. Private is the default. Shared scope, federation, telemetry, and user-data collection stay refused. Runtime receipts stay hash-linked. In-runtime placement (no invented product Worker). FragGate only. Not deployed. Author Aziel Eliab.",
  },
];


function ensureCatalogOps(p) {
  const have = new Set((p.ops || []).map((o) => o.op));
  const ops = [];
  if (!have.has("health")) {
    ops.push({
      op: "health",
      method: "GET",
      summary: "Liveness. Does not increment download KV.",
    });
  }
  ops.push(...(p.ops || []));
  if (!have.has("skill")) {
    ops.push({
      op: "skill",
      method: "GET",
      summary: `Return ${p.name} skill markdown. Does not increment download KV.`,
    });
  }
  return ops;
}

export const PRODUCTS = PRODUCTS_RAW.map((p) => ({
  ...p,
  version: VERSIONS[p.slug] || p.version || null,
  oneLine: softwareOneLine(p.slug, p.name),
  description: softwareDescription(p.slug, p),
  doi: DOI_BY_SLUG[p.slug] || null,
  banner: p.banner || softwareDescription(p.slug, p),
  ops: ensureCatalogOps(p),
}));

setSuitePresenceCatalog(PRODUCTS);
setSotProducts(PRODUCTS);

const BY_SLUG = Object.fromEntries(PRODUCTS.map((p) => [p.slug, p]));

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, HEAD, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Accept, Authorization, X-Aziel-Runtime-Token, X-Aziel-Runtime-Via, X-Aziel-Runtime-Host, X-Azrt-Issuer-Key, MCP-Protocol-Version, Mcp-Session-Id, mcp-session-id",
    "Access-Control-Expose-Headers": `${VERSION_HEADER}, ${ROLE_HEADER}, MCP-Protocol-Version, Mcp-Session-Id`,
  };
}

function asHead(request, response) {
  if (request.method !== "HEAD") return response;
  return new Response(null, { status: response.status, headers: response.headers });
}

function authorityLinkHeaders(origin, path) {
  return {
    ...authorityHeaders(RUNTIME_VERSION, RUNTIME_ROLE),
    ...noStoreHeaders(),
    ...linkHeaders(origin, path),
  };
}

function catalogLinkHeaders(origin, path) {
  return {
    ...authorityHeaders(RUNTIME_VERSION, RUNTIME_ROLE),
    ...catalogCacheHeaders(),
    ...linkHeaders(origin, path),
  };
}

async function servePackedSoftware(request, env, origin, extra = {}) {
  const { adoptSoftwares } = await import("./auto-update/adopt.js");
  await adoptSoftwares(PRODUCTS.map((p) => p.slug), { enabled: false });
  const packed = await readPackedCatalog(env, origin, PRODUCTS, softwareExtra(env));
  const stamped = applyCatalogGitHonesty(packed.catalog, softwareMeta(env, { updated_at: LASTMOD }));
  const forceHtml = extra.force_html === true;
  const canonical = extra.canonical || extra.mirror_of || "/v1/software";
  const citeExtra = { ...extra };
  delete citeExtra.force_html;
  delete citeExtra.canonical;
  const body = { ...stamped, rl: packed.rl, donation: donationStatic(), ...citeExtra };
  const path = citeExtra.mirror_of || canonical;
  if (forceHtml || prefersHtml(request)) {
    return asHead(
      request,
      html(
        softwareCatalogHtml(origin, body, PAGE_CSS + HUMAN_UI_CSS, resolveCallingName(env), canonical),
        catalogLinkHeaders(origin, path),
      ),
    );
  }
  return json(body, 200, catalogLinkHeaders(origin, path));
}

function pathFitsHeader(value) {
  // Header values are ByteStrings. A code point above U+00FF throws inside
  // Response ("Cannot convert argument to a ByteString"). Printable ASCII is
  // the only set used by a canonical route, so anything else is not a header
  // path and not a session route.
  const path = String(value || "");
  for (let i = 0; i < path.length; i++) {
    const c = path.charCodeAt(i);
    if (c < 0x20 || c > 0x7e) return false;
  }
  return true;
}

function linkHeaders(origin, canonicalPath = "/") {
  const base = origin.replace(/\/$/, "") || CATALOG_HOST;
  const safePath = pathFitsHeader(canonicalPath) ? canonicalPath : "/";
  const canonical = base + (safePath.startsWith("/") ? safePath : "/" + safePath);
  return {
    "X-Robots-Tag": "index, follow, max-snippet:-1, max-image-preview:large",
    Link: `<${canonical}>; rel="canonical", <${base}/openapi.json>; rel="service-doc", <${base}/sitemap.xml>; rel="describedby"`,
  };
}

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(),
      ...securityHeaders("api"),
      "X-Robots-Tag": "index, follow, max-snippet:-1, max-image-preview:large",
      ...extra,
    },
  });
}

function respondHumanOrJson(request, pathname, out, headerExtra = {}) {
  if (!out) return null;
  const kind = humanCiteKind(pathname);
  if (kind && prefersHtml(request)) {
    return asHead(
      request,
      html(humanCiteHtml({ kind, body: out.body, origin: new URL(request.url).origin, pathname }), {
        status: out.status,
        ...headerExtra,
      }),
    );
  }
  return asHead(request, json(out.body, out.status, headerExtra));
}

function html(body, extra = {}) {
  const { status, ...headers } = extra;
  return new Response(injectSiteFooter(body), {
    status: status || 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      ...corsHeaders(),
      ...securityHeaders("html"),
      "X-Robots-Tag": "index, follow, max-snippet:-1, max-image-preview:large",
      ...headers,
    },
  });
}

function text(body, extra = {}) {
  return new Response(body, {
    status: 200,
    headers: {
      ...corsHeaders(),
      ...securityHeaders("api"),
      "X-Robots-Tag": "index, follow, max-snippet:-1, max-image-preview:large",
      ...extra,
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}

function xml(body, extra = {}) {
  return new Response(body, {
    status: 200,
    headers: {
      ...corsHeaders(),
      ...securityHeaders("api"),
      "X-Robots-Tag": "index, follow, max-snippet:-1, max-image-preview:large",
      ...extra,
      "Content-Type": "application/xml; charset=utf-8",
    },
  });
}

function rssXml(body, extra = {}) {
  return new Response(body, {
    status: 200,
    headers: {
      ...corsHeaders(),
      ...securityHeaders("api"),
      "X-Robots-Tag": "index, follow, max-snippet:-1, max-image-preview:large",
      ...extra,
      "Content-Type": "application/rss+xml; charset=utf-8",
    },
  });
}

function atomXml(body, extra = {}) {
  return new Response(body, {
    status: 200,
    headers: {
      ...corsHeaders(),
      ...securityHeaders("api"),
      "X-Robots-Tag": "index, follow, max-snippet:-1, max-image-preview:large",
      ...extra,
      "Content-Type": "application/atom+xml; charset=utf-8",
    },
  });
}

function feedJson(body, extra = {}) {
  return new Response(body, {
    status: 200,
    headers: {
      ...corsHeaders(),
      ...securityHeaders("api"),
      "X-Robots-Tag": "index, follow, max-snippet:-1, max-image-preview:large",
      ...extra,
      "Content-Type": "application/feed+json; charset=utf-8",
    },
  });
}

function yaml(body, extra = {}) {
  return new Response(body, {
    status: 200,
    headers: {
      ...corsHeaders(),
      ...securityHeaders("api"),
      "X-Robots-Tag": "index, follow, max-snippet:-1, max-image-preview:large",
      ...extra,
      "Content-Type": "text/yaml; charset=utf-8",
    },
  });
}

function tdmrep(body, extra = {}) {
  return new Response(body, {
    status: 200,
    headers: {
      ...corsHeaders(),
      ...securityHeaders("api"),
      "X-Robots-Tag": "index, follow, max-snippet:-1, max-image-preview:large",
      ...extra,
      "Content-Type": TDMREP_CONTENT_TYPE,
    },
  });
}

function originOf(request) {
  try {
    return new URL(request.url).origin;
  } catch {
    return CATALOG_HOST;
  }
}

function workerHost(product) {
  if (product.slug === "aziel-corpus") return "https://www.azielcorpuslibrary.net";
  if (!product.worker) return null;
  return `https://${product.worker}.vibelock.workers.dev`;
}

function workerUrl(product, op) {
  const host = workerHost(product);
  return host ? `${host}/v1/${op}` : null;
}

function productUrls(product, origin) {
  const host = workerHost(product);
  const base = (origin || CATALOG_HOST).replace(/\/$/, "");
  return {
    github: product.github,
    worker: product.worker || null,
    worker_home: host ? host + "/" : null,
    download: host ? host + "/download" : null,
    count: host ? host + "/count" : null,
    install: host ? host + "/install.sh" : null,
    skill: host ? host + "/v1/skill" : `${base}/v1/skill`,
    openapi: host ? host + "/openapi.json" : `${base}/openapi.json`,
    stats: host ? host + "/stats" : `${base}/v1/uses`,
    in_runtime: !host,
    catalog_card: `${base}/p/${product.slug}`,
    catalog_health: `${base}/p/${product.slug}/health`,
    catalog_skill: `${base}/p/${product.slug}/skill`,
    catalog_openapi: `${base}/openapi.json`,
    pull: `${base}/v1/pull/${product.slug}`,
    pull_skill: `${base}/v1/pull/${product.slug}/skill`,
    invoke_prefix: `${base}/p/${product.slug}`,
    doi: product.doi || null,
    doi_url: product.doi ? `https://doi.org/${product.doi}` : null,
    ...productCrawlUrls(product),
  };
}

function workerOnlyCiteRecord(spec, origin) {
  const host = workerHostOf(spec);
  const oneLine = softwareOneLine(spec.slug, spec.name);
  return {
    name: spec.name,
    slug: spec.slug,
    github: spec.github,
    download: host ? `${host}/download` : null,
    version: spec.version || null,
    doi: null,
    doi_url: null,
    doi_kind: null,
    zenodo_status: "none",
    software_deposit_needed: true,
    related_identifiers: [],
    software_tarball: null,
    zenodo_deposit: null,
    how_to_cite: `Eliab, Aziel. (2026). ${spec.name} ${spec.version || ""} [Software]. Apache-2.0. ${spec.github}`.replace("  ", " "),
    qns_cd: qnsHint(),
    worker_home: host ? `${host}/` : null,
    web_app: spec.web_app || null,
    cite: null,
    llms: null,
    catalog_card: spec.web_app || (host ? `${host}/` : `${String(origin || "").replace(/\/$/, "")}/v1/software`),
    fraggate_describe: null,
    engine: false,
    fraggate_engine: false,
    worker_only: true,
    one_line: oneLine,
    description: softwareDescription(spec.slug, spec),
    note: "Whitestone is worker-only and has no public door. Live Worker-only placement. FragGate status none. Case Mode is a product feature. Dual-surface AI discovery via this runtime /v1/software + llms/ai/cite/who-is and Whitestone Worker GET /v1/software. Session-only. Author: Aziel Eliab only. https://whitestone.vibelock.workers.dev/",
    product_catalog: spec.web_app ? `${String(spec.web_app).replace(/\/$/, "")}/v1/software` : null,
  };
}

function softwareExtra(env) {
  const meta = softwareMeta(env, { updated_at: LASTMOD });
  const calling = resolveCallingName(env);
  return {
    runtimeVersion: RUNTIME_VERSION,
    version: RUNTIME_VERSION,
    updated_at: meta.updated_at || LASTMOD,
    git_sha: meta.git_sha,
    git_sha_source: meta.git_sha_source,
    git_sha_tracks_deployed_tip: meta.git_sha_tracks_deployed_tip,
    deploy_lag: meta.deploy_lag,
    deploy_lag_note: meta.deploy_lag_note,
    calling_name: calling.calling_name,
    calling_slug: calling.calling_slug,
    calling_name_alert: calling.alert,
    calling_name_rotated: calling.rotated,
    env,
  };
}

function softwareCatalogBody(origin, env) {
  return softwareCatalog(origin, PRODUCTS, softwareExtra(env));
}

function catalogRecord(product, origin) {
  const urls = productUrls(product, origin);
  const cite = citationFields(product, urls);
  const base = (origin || CATALOG_HOST).replace(/\/$/, "");
  const fraggateLive = Array.isArray(LIVE_OPS[product.slug]);
  return {
    slug: product.slug,
    name: product.name,
    kind: "software",
    ...(product.version ? { version: product.version } : {}),
    one_line: product.oneLine,
    github: urls.github,
    worker: urls.worker,
    door: "fraggate",
    fraggate_live: fraggateLive,
    fraggate_ops: fraggateLive ? LIVE_OPS[product.slug].slice() : [],
    fraggate_call: `${base}/v1/fraggate/call`,
    download: urls.download,
    count: urls.count,
    install: urls.install,
    skill: urls.skill,
    openapi: urls.openapi,
    doi: cite.doi,
    doi_url: cite.doi_url,
    doi_kind: cite.doi_kind,
    ...(cite.doi_note ? { doi_note: cite.doi_note } : {}),
    zenodo_status: cite.zenodo_status,
    software_deposit_needed: cite.software_deposit_needed,
    related_identifiers: cite.related_identifiers,
    software_tarball: cite.software_tarball,
    banner: product.banner,
    ops: product.ops,
    catalog_card: urls.catalog_card,
    catalog_health: urls.catalog_health,
    catalog_skill: urls.catalog_skill,
    pull: urls.pull,
    pull_skill: urls.pull_skill,
    invoke_prefix: urls.invoke_prefix,
    worker_home: urls.worker_home,
    cite: urls.cite,
    llms: urls.llms,
    sitemap: urls.has_sitemap ? urls.sitemap : null,
    crawl: {
      home: urls.worker_home,
      cite: urls.cite,
      llms: urls.has_llms ? urls.llms : null,
      download: urls.download,
      sitemap: urls.has_sitemap ? urls.sitemap : null,
    },
    qns_cd: qnsHint(),
    ...crossMapFields(product.slug),
  };
}

function robotsTxt(origin, env) {
  return buildRobotsTxt(origin, PRODUCTS, env);
}

function sitemapXml(origin) {
  const base = origin.replace(/\/$/, "");
  const urls = [
    { loc: base + "/", priority: "1.0", changefreq: "daily" },
    { loc: base + SOFTWARE_PRETTY_PATH, priority: "0.94", changefreq: "weekly" },
    { loc: base + AZIEL_HANDLES_PATH, priority: "0.94", changefreq: "weekly" },
    { loc: base + "/workspace", priority: "0.96", changefreq: "daily" },
    { loc: base + "/operator", priority: "0.9", changefreq: "daily" },
    { loc: base + "/download", priority: "0.88", changefreq: "daily" },
    { loc: base + "/v1/suite/download", priority: "0.86", changefreq: "daily" },
    { loc: base + "/about", priority: "0.95", changefreq: "weekly" },
    { loc: base + "/v1/about", priority: "0.9", changefreq: "weekly" },
    { loc: base + "/openapi.json", priority: "0.9", changefreq: "daily" },
    { loc: base + "/v1/catalog.json", priority: "0.9", changefreq: "daily" },
    { loc: base + "/v1/software", priority: "0.95", changefreq: "daily" },
    { loc: base + "/v1/fraggate/software", priority: "0.9", changefreq: "daily" },
    { loc: base + "/v1/update/check?slug=aziel-runtime", priority: "0.7", changefreq: "daily" },
    { loc: base + "/v1/update/manifest", priority: "0.8", changefreq: "daily" },
    { loc: base + "/v1/skill", priority: "0.95", changefreq: "daily" },
    { loc: base + "/v1/runtime.json", priority: "0.95", changefreq: "daily" },
    { loc: base + "/v1/fraggate", priority: "0.95", changefreq: "daily" },
    { loc: base + "/v1/fraggate/list", priority: "0.9", changefreq: "daily" },
    { loc: base + "/v1/session/open", priority: "0.95", changefreq: "daily" },
    { loc: base + "/v1/bundle", priority: "0.95", changefreq: "daily" },
    { loc: base + "/cite.json", priority: "0.9", changefreq: "weekly" },
    { loc: base + "/person.jsonld", priority: "0.9", changefreq: "weekly" },
    { loc: base + "/runtime/identity.jsonld", priority: "0.9", changefreq: "weekly" },
    { loc: base + "/identity.jsonld", priority: "0.85", changefreq: "weekly" },
    { loc: base + "/runtime/graph.jsonld", priority: "0.9", changefreq: "weekly" },
    { loc: base + "/graph.jsonld", priority: "0.85", changefreq: "weekly" },
    { loc: base + "/runtime/", priority: "0.8", changefreq: "weekly" },
    { loc: base + "/.well-known/person.jsonld", priority: "0.85", changefreq: "weekly" },
    { loc: base + "/who-is", priority: "0.85", changefreq: "weekly" },
    { loc: base + "/who-is-aziel-eliab.txt", priority: "0.85", changefreq: "weekly" },
    ...socialsSitemapUrls().map((loc) => ({ loc, priority: "0.55", changefreq: "weekly", lastmod: null })),
    { loc: base + "/shelves", priority: "0.85", changefreq: "weekly" },
    { loc: base + "/cold-copy", priority: "0.8", changefreq: "weekly" },
    { loc: base + "/v1/shelves", priority: "0.85", changefreq: "weekly" },
    { loc: base + "/v1/cold-copy", priority: "0.8", changefreq: "weekly" },
    { loc: base + "/survival", priority: "0.85", changefreq: "weekly" },
    { loc: base + "/v1/survival", priority: "0.85", changefreq: "weekly" },
    { loc: base + "/platforms", priority: "0.8", changefreq: "weekly" },
    { loc: base + "/v1/platforms", priority: "0.8", changefreq: "weekly" },
    { loc: base + "/doors", priority: "0.7", changefreq: "weekly" },
    { loc: base + "/failover", priority: "0.7", changefreq: "weekly" },
    { loc: base + "/llms.txt", priority: "0.9", changefreq: "weekly" },
    { loc: base + LLMS_FULL_PATH, priority: "0.85", changefreq: "weekly" },
    { loc: base + "/ai.txt", priority: "0.9", changefreq: "weekly" },
    { loc: base + CITATION_CFF_PATH, priority: "0.8", changefreq: "weekly" },
    { loc: base + OG_IMAGE_PATH, priority: "0.4", changefreq: "monthly" },
    { loc: base + TDMREP_PATH, priority: "0.5", changefreq: "monthly" },
    { loc: base + "/.well-known/llms.txt", priority: "0.75", changefreq: "weekly" },
    { loc: base + "/.well-known/ai.txt", priority: "0.75", changefreq: "weekly" },
    { loc: base + INDEXNOW_KEY_PATH, priority: "0.3", changefreq: "monthly" },
    { loc: base + INDEXNOW_WELL_KNOWN_PATH, priority: "0.3", changefreq: "monthly" },
    { loc: base + "/adopt.json", priority: "0.95", changefreq: "daily" },
    { loc: base + "/openapi/adopt-actions.json", priority: "0.85", changefreq: "weekly" },
    { loc: base + "/connect", priority: "0.9", changefreq: "weekly" },
    { loc: base + "/install/cursor.json", priority: "0.8", changefreq: "weekly" },
    { loc: base + "/install/claude-desktop.json", priority: "0.8", changefreq: "weekly" },
    { loc: base + "/install/vscode.json", priority: "0.8", changefreq: "weekly" },
    { loc: base + "/install/lmstudio.json", priority: "0.8", changefreq: "weekly" },
    { loc: base + "/install/chatgpt.md", priority: "0.8", changefreq: "weekly" },
    { loc: base + "/v1/clients.json", priority: "0.8", changefreq: "weekly" },
    { loc: base + "/mcp.json", priority: "0.7", changefreq: "weekly" },
    { loc: base + "/.well-known/mcp.json", priority: "0.65", changefreq: "weekly" },
    { loc: base + "/glama.json", priority: "0.6", changefreq: "weekly" },
    ...helpSitemapEntries(base),
    { loc: base + "/security-controls", priority: "0.86", changefreq: "weekly" },
    { loc: base + "/sitemap-index.xml", priority: "0.85", changefreq: "weekly" },
    { loc: base + "/v1/health", priority: "0.5", changefreq: "daily" },
    { loc: base + "/v1/uses", priority: "0.6", changefreq: "daily" },
    { loc: base + "/v1/stats-rollups", priority: "0.55", changefreq: "hourly" },
    { loc: base + "/v1/mesh", priority: "0.7", changefreq: "daily" },
    { loc: base + "/v1/mesh/status", priority: "0.65", changefreq: "daily" },
    { loc: base + "/v1/mesh/nodes", priority: "0.65", changefreq: "daily" },
    { loc: base + "/v1/mesh/az-generator", priority: "0.6", changefreq: "weekly" },
    { loc: base + "/v1/qns", priority: "0.65", changefreq: "weekly" },
    { loc: base + "/v1/receipts", priority: "0.6", changefreq: "daily" },
    { loc: base + "/v1/interface", priority: "0.6", changefreq: "weekly" },
    { loc: base + "/v1/interface/forensic", priority: "0.5", changefreq: "weekly" },
    { loc: base + "/v1/azpipe/arch", priority: "0.65", changefreq: "weekly" },
    { loc: base + "/v1/memory", priority: "0.6", changefreq: "weekly" },
    { loc: base + "/v1/ready", priority: "0.7", changefreq: "daily" },
    { loc: base + "/mcp", priority: "0.6", changefreq: "weekly" },
    { loc: base + "/.well-known/mcp/server-card.json", priority: "0.7", changefreq: "weekly" },
    { loc: base + "/.well-known/oauth-protected-resource", priority: "0.65", changefreq: "weekly" },
    { loc: base + "/sigil.png", priority: "0.3", changefreq: "monthly" },
    { loc: base + "/manifest.webmanifest", priority: "0.5", changefreq: "weekly" },
  ];
  urls.push({ loc: base + SITE_RSS_PATH, priority: "0.7", changefreq: "weekly", lastmod: siteRssStaticLastmod() });
  urls.push({ loc: base + SITE_ATOM_PATH, priority: "0.7", changefreq: "weekly", lastmod: siteRssStaticLastmod() });
  urls.push({ loc: base + SITE_FEED_JSON_PATH, priority: "0.7", changefreq: "weekly", lastmod: siteRssStaticLastmod() });
  for (const p of PRODUCTS) {
    urls.push({ loc: `${base}/#${p.slug}`, priority: "0.8", changefreq: "weekly" });
    urls.push({ loc: `${base}/p/${p.slug}`, priority: "0.8", changefreq: "weekly" });
    urls.push({ loc: `${base}/p/${p.slug}/health`, priority: "0.7", changefreq: "daily" });
    urls.push({ loc: `${base}/v1/pull/${p.slug}`, priority: "0.85", changefreq: "daily" });
    urls.push({ loc: `${base}/v1/pull/${p.slug}/skill`, priority: "0.85", changefreq: "daily" });
    urls.push({ loc: p.github, priority: "0.5", changefreq: "weekly", lastmod: null });
  }
  for (const spec of WORKER_ONLY_PRODUCTS) {
    const host = workerHostOf(spec);
    urls.push({ loc: spec.github, priority: "0.5", changefreq: "weekly", lastmod: null });
    if (host) {
      urls.push({ loc: `${host}/`, priority: "0.75", changefreq: "weekly" });
      urls.push({ loc: `${host}/download`, priority: "0.7", changefreq: "weekly" });
    }
  }
  for (const loc of designsSitemapUrls()) {
    urls.push({ loc, priority: "0.5", changefreq: "weekly", lastmod: null });
  }
  for (const loc of auditsSitemapUrls()) {
    urls.push({ loc, priority: "0.45", changefreq: "weekly", lastmod: null });
  }
  const describeSlugs = PRODUCTS.map((p) => p.slug).concat(NAMED_STUBS.map((s) => s.slug));
  for (const loc of describeSitemapUrls(origin, describeSlugs)) {
    urls.push({ loc, priority: loc.endsWith("/describe") ? "0.85" : "0.75", changefreq: "weekly" });
  }
  for (const loc of hubPageSitemapUrls()) {
    urls.push({ loc, priority: "0.7", changefreq: "weekly", lastmod: null });
  }
  const firstParty = urls.filter((u) => isFirstPartyCanonicalLoc(origin, u.loc));
  const body = firstParty
    .map((u) => {
      const lastmod = u.lastmod || SITEMAP_LASTMOD;
      const last = `    <lastmod>${lastmod}</lastmod>\n`;
      return `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n${last}    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function llmsTxt(origin, env = {}) {
  const base = origin.replace(/\/$/, "");
  const calling = resolveCallingName(env);
  const catalog = softwareCatalogBody(base, env);
  const lines = [
    `# ${calling.calling_name}`,
    "",
    llmsWhatThisIsBlock(calling).trimEnd(),
    "",
    fleetLlmsBlock(base).trimEnd(),
    "",
    ...llmsIdentityHeader(calling),
    rewriteLiveCallingDisplay(aboutAzielLlmsBlock(), calling).trimEnd(),
    "",
    `Role: engine-runtime (catalog + pull + proxy + session + in-process engines)`,
    `suite_version: ${catalog.version || RUNTIME_VERSION}`,
    `git_sha: ${catalog.git_sha || ""}`,
    `git_sha_source: ${catalog.git_sha_source || ""}`,
    `git_sha_tracks_deployed_tip: ${catalog.git_sha_tracks_deployed_tip === true}`,
    `deploy_lag: ${catalog.deploy_lag || ""}`,
    catalog.deploy_lag_note || "",
    `softwares_count: ${catalog.count}`,
    `softwares_count_label: ${(catalog.count_definitions && catalog.count_definitions.softwares_tab_placements_label) || ""}`,
    `health_count: ${catalog.count_definitions ? catalog.count_definitions.health_count : ""}`,
    `health_count_label: ${(catalog.count_definitions && catalog.count_definitions.health_count_label) || ""}`,
    `live_count: ${catalog.count_definitions ? catalog.count_definitions.live_count : ""}`,
    `live_count_label: ${(catalog.count_definitions && catalog.count_definitions.live_count_label) || ""}`,
    `live_engines: ${catalog.count_definitions ? catalog.count_definitions.live_engines : ""}`,
    `live_engines_label: ${(catalog.count_definitions && catalog.count_definitions.live_engines_label) || ""}`,
    "Do not add these counts. 41 live advisory engines is not a label on this runtime.",
    "catalog_sets.equate: false",
    "Do not equate Softwares slugs, the FragGate allowlist, FragGate product_count, or mesh software_nodes.",
    `version_id: ${catalog.version_id || "null"}`,
    `version_id_source: ${catalog.version_id_source || "unbound"}`,
    "",
    rewriteLiveCallingDisplay(personLlmsBlock(origin, env), calling).trimEnd(),
    "",
    "## Version history",
    "",
    "Append 1.9 / AZRT-1.9-CLOSE-1.0 / 2.0.0-rc1 and later notes here. Do not replace ## What this is.",
    CATALOG_CHANGELOG_20,
    CATALOG_CHANGELOG_19,
    "1.7.11 leads crawler copy with the Aziel Runtime abstract (changelog stays below).",
    `Honesty: 1.1.0 was catalog+proxy. 1.2.0 was session/receipt (exec still proxied). 1.3.0 ran listed slugs in-process. 1.4.0 vendors every catalog Software slug. 1.4.1 adds production gates (ready, HEAD, no-store, receipt cap 64, TTL 6h, rate limits, optional token). 1.5.0 was the agent-native cut (flat product-verb MCP). 1.6.0 is the FragGate door (discover, route, refuse). 1.6.1 lists every major OpenAPI/MCP/HTTP client. 1.6.2 widens the public door to sensible advisory engines; stubs still refuse. 1.6.3 adds KV-backed API use trackers (GET /v1/uses; no PII). 1.6.4 adds PeaceLock (PL-WP-0.1) as a true in-process engine. 1.6.5 adds AZMail (APP 1.0) as a FragGate-live engine. 1.6.6 adds AZBrowser (AZB-1.0) as a FragGate-live engine. 1.6.7 adds AZNet (AZN-WP-0.1) as a separate FragGate-live product. 1.6.8 adds AZHub and AZInterface as two separate softwares under the same FragGate door (AIH-WP-1.0). 1.6.9 frames them as sibling products on that same door. 1.6.10 sets AZBrowser and AZNet one_line to separate software. 1.6.11 adds FragGate UI-op aliases and names EmbryoLock as stub / local-not-hosted. 1.6.12 adds GET /v1/software (hub catalog; Plain→Gate→Lock) and GET /v1/update/check. 1.6.13 aligns the QNM-BUILD-1.0 suite rollup. 1.6.14 adds 4DMap (4DM-WP-1.0). 1.6.15 locks the suite hop order (SUITE-PIPE-1.6.15). 1.7.0 locks MASTER-33 (FragGate single door; Lamb Lens after FragGate; RoseClock forward-only). 1.7.1 adds AKM-TRIAD-1.0 (adaptive recollection; Bayesian posterior ≠ truth; 3-of-4 triad; behind FragGate). 1.7.2 adds GET /v1/azpipe/arch (MASTER-33 cite/read; same FragGate pipeline payload). 1.7.3 aligns audit WARN copy. 1.7.4 enhances 4DMap LIVE_OPS (frame_status/axis_describe/walk_trace/card_export/card_import/verify_chain/neighbor_cite; inspection frame after AZPIPE). 1.7.5 is Softwares capability wave 1 (decisiongate / forgereceipts / temporallock / staticclock / chronolock / trajectorylock / spectrallock; docs/audit/SUITE-CAPABILITY-CHECKLIST.md). 1.7.6 syncs 4DMap LIVE_OPS with product 0.2.0 (pin/span/stack/gap/fork/walk/lens/class/cohort/absence/cap/join/list/example plus frame_status/axis_describe/walk_trace/card_export/card_import/verify_chain/neighbor_cite; inspection frame after AZPIPE). 1.7.7 lands AZCoherence (AZC-0.1) as a true in-process FragGate Softwares engine (second-pass triad coherence; cite https://github.com/AzielEliab/AZCoherence). 1.7.8 lands EmbryoLock as a true in-process engine (live-with-local-destructive-boundary; wipe/unlock stay FG-STUB on the public mesh). 1.7.9 cross-maps AZCoherence (peers azclce / AZInterface / AKM-TRIAD fabric neighbor; hubs + Worker URL; domain stays null). 1.7.10 makes QNM Live Nodes durable: read-only suite-presence is ON by default; GET /v1/mesh never enables; cron or request-path fans out live Softwares product Workers while enabled (TTL 5 min). AKM-TRIAD-1.0 stays LIVE fabric.`,
    `AZNet: FragGate only. POST /v1/fraggate/call { slug: "aznet", op }. Separate product (own Worker aznet-download-tracker, own UI). Silent verification side-net on the Cap-7 and .aziel name plane. Device-to-device packet carriers stay NOT-READY / FG-STUB. Never hosts payloads. Garden / stamp / memorial ops require AZBrowser pair_token AND pair_flag (functional order only). payload_host / serve_content_for_peer / analytics / ranking / repair_integrity_bypass and d2d packet ops stay stub.`,
    `AZMail: FragGate only. POST /v1/fraggate/call { slug: "azmail", op }. Host /runtime proxies that same FragGate door. Scan is LIVE-when-scanner-present (AZM-SCAN-ABSENT when the scanner is absent; no invented clean verdict). Airgap is present. Mailbox is encrypted-to-user. AZMail-to-AZMail is sealed end-to-end. External SMTP (@gmail, @live, @yahoo, and other domains) is normal MIME over opportunistic TLS and is not end-to-end. Public smtp_send stays refused. It is not a public MTA. Mesh default off. deanonymize / harvest stay stub. field_1_0 false. proton_clone_live false. DecisionGATE / FragGate ledger still apply before exec.`,
    `AZBrowser: FragGate only. POST /v1/fraggate/call { slug: "azbrowser", op }. MCP fraggate_list / fraggate_call and Worker UI buttons share LIVE_OPS.azbrowser (ethical_search, lamb_lens_search, navigate, airlock_ingest, tab_open, tab_list, receipt_list, verify, receipt_verify, sandbox_status, sandbox_render, health, skill). Lamb Lens cites; refuses harmful harvest; never invents visit results. Chromium stays DEFERRED unless Browser Rendering is bound. tor_exit / phoenix_wipe / unrestricted proxy stay stub.`,
    `AZHub: FragGate only. POST /v1/fraggate/call { slug: "azhub", op }. Blank Key / neutral spatial container (AIH-WP-1.0). Does not interpret meaning. Refuses auto-unlock and completeness events. AZInterface is sibling software under the same FragGate door.`,
    `AZInterface: FragGate only. POST /v1/fraggate/call { slug: "azinterface", op }. Suite shell (AIH-WP-1.0, package 0.1.0) that opens Softwares on this computer and keeps custodial page cycles OFF / integrity / ON / FULL SHUTDOWN / MEMORIAL. AZHub is sibling software under the same FragGate door. Local pipeline_arch, withdraw, scorch_local, and pair_* stay off this public door.`,
    `4DMap: FragGate only. POST /v1/fraggate/call { slug: "4dmap", op }. Four-axis inspection frame T/Δ/Γ/Π (4DM-WP-1.0 / product 0.3.0). Research-domain inspection frame inside Internal Domain Layer after AZPIPE. LIVE_OPS match product 0.3.0 (pin/span/stack/gap/fork/walk/lens/class/cohort/absence/cap/join/list/example plus card_* / frame_status / axis_describe / walk_trace / card_export / card_import / verify_chain / neighbor_cite / memory_cite / memory_observe / library_pin / plot / possibility / pattern_recall / lattice_tip / poison_refuse / news_status / news_pin / news_open / news_ingest / news_sources / news_weather / news_black_swan / news_feed / news_item / news_sky / news_pins / news_pin_open / news_receipts / news_verify / news_globe). AZNews live data (real RSS news, Open-Meteo weather, computed sky) is stored in the AzNewsStore Durable Object as hash-linked rows; globe at /aznews. AZNews is a standalone path and a 4DMap join, not a Softwares card and not an MCP tool. news_ingest stores an item without a pin. news_pin and news_open refuse AZNEWS-SOURCE-ABSENT when no item was fetched or supplied. A fixture does not set merged or the global live flag. A real item on a pin can be live by itself. The library map cite is not this join. Cited on the locked MASTER-33 pipeline. truth_score / lumen_panel / invent_mark / backdate_class stay stub. FragGate claims cite join types.`,
    `AZCoherence: FragGate only. POST /v1/fraggate/call { slug: "azcoherence", op }. Second-pass triad coherence reviewer (AZC-0.1). Peer AZ-CLCE detects R/D/P inconsistency; AZCoherence reviews primary vs alternate → PASS / FLAG / NEUTRALIZE / REFUSE. Never invents evidence. Confidence ≠ truth. Cross-map peers: azclce (peer scorer), azinterface (human UI), AKM-TRIAD (fabric neighbor). Hubs: azieleliab.com, azielcorpuslibrary.net, godlock.uk. Worker: https://azcoherence-download-tracker.vibelock.workers.dev/. Domain stays null (scoring-review placement). Product cite https://github.com/AzielEliab/AZCoherence.`,
    `ZKAttest: FragGate only. POST /v1/fraggate/call { slug: "zkattest", op }. Hash-commitment attest (ZK-ATTEST-0.1). commit / attest / open / verify are REAL SHA-256 commitments. groth16 / snark / stark / plonk stay FG-STUB. In-runtime placement (no invented product Worker). Domain stays null (receipt-attest placement).`,
    `MMConsensus: FragGate only. POST /v1/fraggate/call { slug: "mmconsensus", op }. Posted-opinion tally (MM-CONSENSUS-0.1). Adjacent to DecisionGATE. live_model_call stays FG-STUB. In-runtime placement. Domain stays null (consensus-review placement).`,
    `ToolBench: FragGate only. POST /v1/fraggate/call { slug: "toolbench", op }. Synthetic FragGate refuse playground (TOOLBENCH-0.1). suite / run_case classify against the live door table. invent_completeness stays FG-STUB. Self-test ≠ third-party lab. In-runtime placement. Domain stays null (tool-playground placement).`,
    `AZVPN: FragGate only. POST /v1/fraggate/call { slug: "azvpn", op }. Automatic public VPN concentrator (AZVPN-CONCENTRATOR-1.0). default_vpn_backend azvpn; auto_use true — mesh / AZNet pair / session / AZBrowser auto-bind without naming software=azvpn. open/send/recv/close are REAL application-layer HTTPS/WS sessions (worker_terminates_tunnels:true). wireguard / openvpn / l3_exit stay FG-STUB (SLOT). In-runtime placement (no invented product Worker). Domain stays null (tunnel-concentrator placement). Separate from AZNet and AZBrowser.`,
    `Edge MCP gateway: POST /mcp is THE public MCP surface. A tool call enters FragGate first, then runs. Diagnostics: fraggate_list, fraggate_describe, fraggate_call. No backdoor exec. POST /p/{slug}/{op} stays proxy-not-exec.`,
    `Session isolate sandbox: runtime_session_* policy may set max_ops / wipe_on_close / allow_slugs. Isolate class is worker-do. QEMU / KVM / guest VM policy keys refuse guest_vm_refused. isolate_is_the_jail stays true.`,
    `EmbryoLock: FragGate only. POST /v1/fraggate/call { slug: "embryolock", op }. True in-process engine (engine_digest). Vault/Custody with ARK. LIVE_OPS health/skill/doctor/verify-hash/policy/limitation. Wipe/scorch/unlock-after-fail stay FG-STUB — Never execute on the public mesh. worker_home https://embryolock-download-tracker.vibelock.workers.dev/.`,
    `Locked MASTER-33 pipeline: ${LOCKED_STRIP}. FragGate is THE single door. Lamb Lens is fabric after FragGate. Domains are isolation labels. FoldLock fld3-wire is internal to AZPIPE. Illegal reorder is refused. No rollback. Cite: GET ${base}/v1/azpipe/arch (same payload as GET /v1/fraggate pipeline).`,
    `True-engine slugs: ${honestyFields(PRODUCTS.map((p) => p.slug)).true_engine_slugs.join(", ")}`,
    `Proxy /p/{slug}/{op} stays proxy. Hosted AZAI is protocol mirror + Lamb check. Public VPN auto-binds AZVPN (HTTPS/WS REAL; WireGuard/OpenVPN SLOT). GodLock / MirageGrid hop stay stub.`,
    `MirageGrid: FragGate only. POST /v1/fraggate/call { slug: "miragegrid", op }. Assigns a short-lived session node and cites Cap-7 mesh-name metadata. The Cap-7 factory is a mesh-name factory and is not a public ICANN registrar (four hub mirrors azgrid, azcloak, azvault, azshift plus three decoys azbooth, azflag, azstandby; not per-node .aziel slots). public_door_ops include assign, verify-receipt, nodes, bridge, shuffle, health, skill, doctor, geo-target, session-stick, egress-rotate. Those three are LIVE on the Cap-7 plane (region label, sticky mesh node and factory land, land rotate among 7 sites). ${CAP7_PLANE_BOUNDARY} ${CAP7_PUBLIC_WORKER_LIVE} vpn-hop, hop, tunnel, and mesh stay FG-STUB. The MirageGrid mesh op is not the QNM suite mesh. MirageGrid is not a VPN, not an anonymity network, and not a packet mesh. AZVPN stays the suite VPN concentrator.`,
    `Local blends: azai serve · forgereceipts ui · azos ui`,
    `Counted tarball: none (Worker session + in-repo CLI)`,
    `Host: ${base}/`,
    `Primary host (discovery / install): ${RUNTIME_GLAMA}`,
    ...glamaInstallLlmsLines(RUNTIME_VERSION),
    `Skill: ${base}/v1/skill`,
    `Manifest: ${base}/v1/runtime.json  (public GET /v1/manifest is not a path; MCP runtime_manifest returns this JSON)`,
    `Session open: POST ${base}/v1/session/open`,
    `Bundle: ${base}/v1/bundle`,
    `OpenAPI: ${base}/openapi.json`,
    `Door: fraggate`,
    `FragGate: ${base}/v1/fraggate`,
    `AZPIPE MASTER-33 cite: ${base}/v1/azpipe/arch`,
    `Kernel: ${FRAGGATE_GITHUB}`,
    `Catalog extras (hub kernel card): slug=fraggate worker=${FRAGGATE_WORKER} github=${FRAGGATE_GITHUB} worker_home=${FRAGGATE_WORKER_ORIGIN}/ download=${FRAGGATE_WORKER_ORIGIN}/download — read catalog.json extras[] / fraggate. FragGate is the kernel door; human UI + counted download is the separate FragGate Worker app. extras[] also cites sister product trades-runtime.`,
    `MCP: POST ${base}/mcp`,
    `Security controls: ${base}/security-controls`,
    `Connect (paste this URL): ${base}/connect`,
    `Uses: ${base}/v1/uses`,
    `Stats rollup: ${base}/v1/stats-rollups`,
    `Machine catalog: ${base}/v1/catalog.json`,
    `Authoritative software (hubs fetch this): ${base}/v1/software`,
    `Softwares HTML (pretty path): ${base}/software`,
    `Softwares HTML shell (Accept: text/html): ${base}/v1/software`,
    `Aziel handles: ${base}/aziel`,
    `FragGate software mirror: ${base}/v1/fraggate/software`,
    `FragGate describe docs: ${base}/v1/fraggate/describe?slug={slug} (HTML when Accept prefers text/html)`,
    `AZCoherence describe: ${base}/v1/fraggate/describe?slug=azcoherence`,
    `Client update check: ${base}/v1/update/check?slug={slug}&version={installed}`,
    `Update manifest: ${base}/v1/update/manifest`,
    `Mesh: ${base}/v1/mesh  (QNM-BUILD-1.0 suite rollup. Read-only suite-presence is ON by default. GET /v1/mesh never enables radios beyond that. Public disable of suite-presence is refused. OPERATOR-OVERRIDE 2026-09-17 armed node_gate / get_is_node_gate, auto_heal, neighbor_heal, network, anonymity_network mode flag.)`,
    `Survival tip: ${SURVIVAL_TIP}`,
    `Mesh status: ${base}/v1/mesh/status  (alias; never enables)`,
    `Mesh nodes: ${base}/v1/mesh/nodes  (roster; 5-minute TTL; no scores)`,
    `Cap-7 semantic bridge: ${base}/v1/mesh/az-generator  (MirageGrid .az duplication; standard internet does not reach Cap-7; AZ domains resolve via hub HTTPS; Cap-7 resolves_to_hub false; 3 of 7 false sites)`,
    `ACT-RECEIPT-1.0: ${base}/v1/receipts  (cite). Public chain lives on https://www.azielcorpuslibrary.net/receipts. Runtime appends after FragGate list/call, POST /mcp, and significant POST /v1/* when RECEIPT_APPEND_TOKEN is set (fail-open). Tip/proxy: ${base}/v1/receipts/tip. Not a Softwares-tab product.`,
    `Agents call Softwares (tools/list name Softwares). The door runs first. ChainLock, TemporalLock, and ForgeReceipts stamp when the call needs a ledger. runtime_software remains a tools/call alias. Prefer ${base}/mcp and ${base}/v1/software. Diagnostics: fraggate_list → fraggate_describe → fraggate_call.`,
    "",
    commandPromptsBlock().trimEnd(),
    "",
    `About: ${base}/about`,
    `Cite: ${base}/cite.json`,
    `Shelves: ${base}/shelves  (COLD-MULTI-SHELF-1.0; corpus SoT ${LIBRARY_ORIGIN}/shelves)`,
    `Ban survival: ${base}/survival  (BAN-SURVIVAL-1.0; mutual backup: live multi-front ↔ cold shelves; LIVE doors only; live-node API SLOT; SPORE-1.0 pause / preserve / wait / physical-wipe-only)`,
    `Sitemap: ${base}/sitemap.xml`,
    `Sitemap index: ${base}/sitemap-index.xml`,
    `RSS: ${base}${SITE_RSS_PATH}`,
    `Primary host (discovery / install): ${RUNTIME_GLAMA}`,
    `Library: ${LIBRARY_NAME} ${LIBRARY_ORIGIN}/`,
    `Library cite: ${LIBRARY_CITE}`,
    `Library llms: ${LIBRARY_LLMS}`,
    `Library mirror: ${LIBRARY_MIRROR}`,
    `License: Apache-2.0`,
    `User-Agent: Mozilla/5.0`,
    designsLlmsHeaderLine(),
    auditsLlmsHeaderLine(),
    "",
    survivalLlmsBlock().trimEnd(),
    "",
    banSurvivalLlmsBlock(origin, env).trimEnd(),
    "",
    shelvesLlmsBlock(origin).trimEnd(),
    "",
    llmsCompatibleBlock().trimEnd(),
    "",
    semanticBridgeLlmsBlock(origin).trimEnd(),
    "",
    websiteDesignsLlmsBlock(origin).trimEnd(),
    "",
    llmsHubsBlock().trimEnd(),
    "",
    llmsEcosystemBlock().trimEnd(),
    "",
    indexNowLlmsLines(origin).join("\n").trimEnd(),
    "",
    llmsCatalogSetsBlock(catalog.catalog_sets).trimEnd(),
    "",
    llmsSisterProductsBlock().trimEnd(),
    "",
    llmsStatsAwarenessBlock(origin).trimEnd(),
    "",
    "## Session (the actual runtime cut)",
    "",
    `1. POST ${base}/v1/session/open`,
    `2. POST ${base}/v1/session/{id}/policy`,
    `3. POST ${base}/v1/session/{id}/exec  {slug, op, payload}`,
    `4. GET ${base}/v1/session/{id}/receipt`,
    `5. POST ${base}/v1/session/{id}/close`,
    "",
    "## How to pull + proxy (front doors; exec is FragGate)",
    "",
    `1. GET ${base}/v1/skill`,
    `2. GET ${base}/v1/software  (hubs: Software-tab refresh; also ${base}/v1/fraggate/software)`,
    `3. GET ${base}/v1/update/check?slug={slug}&version={installed}  (install.sh / local UI / mobile)`,
    `4. GET ${base}/v1/runtime.json`,
    `5. GET ${base}/v1/bundle  (or ${base}/v1/pull?all=1)`,
    `6. GET ${base}/v1/pull/{slug}  then GET ${base}/v1/pull/{slug}/skill`,
    `7. GET or POST ${base}/p/{slug}/{op}  (proxy only)`,
    `Agents: POST ${base}/mcp and call Softwares (tools/list name Softwares). The door runs first. ChainLock, TemporalLock, and ForgeReceipts stamp when the call needs a ledger. Diagnostics: fraggate_list → fraggate_describe → fraggate_call.`,
    "",
    "## Quantum Node Mesh (QNM-BUILD-1.0)",
    "",
    "Read-only suite-presence is ON by default. GET /v1/mesh never enables radios beyond that. POST /v1/mesh/disable refuses MESH-DISABLE-REFUSED. OPERATOR-OVERRIDE 2026-09-17 armed node_gate / auto_heal / neighbor_heal / network / anonymity_network (mode flag).",
    "While enabled, this Worker fans out join/heartbeat for every live Softwares product Worker (node_id {slug}-worker, no '|') on cron (*/2 * * * *) or request-path. Presence TTL is 5 minutes.",
    "Product Workers and hubs that show Live Nodes proxy /v1/mesh and /v1/mesh/* to the AZIEL_RUNTIME binding (same path). Do not invent a second mesh. GodLock download-tracker /v1/mesh/status is that same proxy.",
    "Full node process is local qnm-node/. Anon-broadcast is never a publish path.",
    "",
    "## Products",
    "",
  ];
  for (const p of PRODUCTS) {
    const u = productUrls(p, origin);
    lines.push(`### ${p.name} (${p.slug})`);
    lines.push(p.oneLine);
    lines.push(`GitHub: ${u.github}`);
    if (u.worker_home) {
      lines.push(`Worker: ${u.worker_home}`);
      lines.push(`Worker cite: ${u.cite}`);
      if (u.has_llms) lines.push(`Worker llms: ${u.llms}`);
      if (u.has_sitemap) lines.push(`Worker sitemap: ${u.sitemap}`);
      lines.push(`Download (counted, gzip 200): ${u.download}`);
      lines.push(`Install script (download, inspect, then run): ${u.install}`);
    } else {
      lines.push(`Worker: in-runtime (no separate product Worker)`);
    }
    if (p.version) lines.push(`Version: ${p.version}`);
    lines.push(`Skill: ${u.skill}`);
    lines.push(`Pull: ${u.pull}`);
    lines.push(`Pull skill: ${u.pull_skill}`);
    lines.push(`Invoke prefix: ${u.invoke_prefix}`);
    lines.push(`Catalog health: ${u.catalog_health}`);
    lines.push(`Catalog skill: GET ${base}/p/${p.slug}/skill`);
    lines.push(`Ops: ${p.ops.map((o) => `${o.method} /p/${p.slug}/${o.op}`).join(", ")}`);
    const cite = citationFields(p, u);
    if (u.doi_url) lines.push(`DOI: ${u.doi}  ${u.doi_url}  (${cite.zenodo_status})`);
    else lines.push("DOI: none — Zenodo software deposit needed (do not invent a DOI)");
    lines.push(u.download ? `Related: GitHub ${u.github} · counted tarball ${u.download}` : `Related: GitHub ${u.github} · in-runtime (no counted Worker tarball)`);
    if (cite.software_tarball && cite.software_tarball.filename) {
      lines.push(`Software package: ${cite.software_tarball.filename}`);
    }
    lines.push("");
  }
  for (const spec of WORKER_ONLY_PRODUCTS) {
    const rec = workerOnlyCiteRecord(spec, origin);
    lines.push(`### ${rec.name} (${rec.slug})`);
    lines.push(rec.one_line);
    lines.push(rec.description);
    lines.push("Case Mode: historical as-of + suppression / honesty axes + TrajectoryLock-lite; export hash-chain card; confidence ≤75%.");
    lines.push("Session-only / ephemeral. Optional zip download. FragGate status none.");
    lines.push(`GitHub: ${rec.github}`);
    if (rec.worker_home) {
      lines.push(`Worker: ${rec.worker_home}`);
      lines.push(`Download (optional zip): ${rec.download}`);
    }
    if (rec.web_app) {
      lines.push(`Live web app: ${rec.web_app}`);
      lines.push(`Product catalog (dual-surface AI discovery): ${String(rec.web_app).replace(/\/$/, "")}/v1/software`);
    }
    if (rec.version) lines.push(`Version: ${rec.version}`);
    lines.push("Worker-only placement. Do not invent fraggate_call ops.");
    lines.push(`How to cite: ${rec.how_to_cite}`);
    lines.push("");
  }
  lines.push(designsLlmsBlock());
  lines.push(auditsLlmsBlock());
  lines.push(llmsCiteBlock(origin, calling));
  lines.push("## Crawl (GitBaby product Workers)");
  lines.push("");
  lines.push(
    "Expected on every product Worker: GET /  GET /cite.json  GET /llms.txt  GET /download  GET /robots.txt (Allow: /)  GET /sitemap.xml.",
  );
  lines.push(
    `See docs/PRODUCT_SEO.md. Open crawl: ${crawlerAllowSentence()} Do not leave a conflicting Disallow. Do not ship Cloudflare content-signal blocks.`,
  );
  lines.push(
    "VibeLock counted Worker (vibelock-download-tracker.vibelock.workers.dev) already Allows /. The host vibelock.vibelock.workers.dev is a different Worker and previously served Cloudflare content-signal text — that repo should match the template.",
  );
  lines.push(
    `Sitemap index (corpus + godlock.uk + hedidntjump sister archive + furnace + unseal + live product sitemaps): ${base}/sitemap-index.xml`,
  );
  lines.push("");
  return lines.join("\n");
}

function citeJson(origin, env = {}) {
  const base = origin.replace(/\/$/, "");
  const calling = resolveCallingName(env);
  const banCite = banSurvivalCiteField(origin, env);
  const catalog = softwareCatalogBody(base, env);
  return {
    product: calling.calling_name,
    slug: calling.calling_slug,
    one_line: RUNTIME_ONE_LINE,
    abstract: RUNTIME_ABSTRACT,
    about: runtimeAboutField(origin),
    about_aziel: aboutAzielCiteField(),
    person: personCiteField(origin, env),
    corpus_fold_pack: corpusFoldPackCiteField(),
    worker_launch: workerLaunchCiteField(PRODUCTS),
    author: AUTHOR_NAME,
    aka: AUTHOR_ALTERNATE_NAME,
    alternateName: AUTHOR_ALTERNATE_NAME,
    identity: AUTHOR_NAME,
    author_id: AUTHOR_ID,
    search_association: searchAssociationField(origin, env),
    author_github: AUTHOR_GITHUB,
    catalog: base + "/",
    runtime: base + "/",
    ...discoveryHostFields(base),
    glama: glamaInstallCite(RUNTIME_VERSION),
    library: LIBRARY_ORIGIN + "/",
    library_name: LIBRARY_NAME,
    library_how_to_cite: citeHowToLibrary(),
    library_cite: LIBRARY_CITE,
    library_llms: LIBRARY_LLMS,
    role: RUNTIME_ROLE,
    layer: RUNTIME_LAYER,
    version: RUNTIME_VERSION,
    suite_tip: {
      source: "GET /v1/software",
      suite_version: catalog.version || RUNTIME_VERSION,
      git_sha: catalog.git_sha || null,
      git_sha_source: catalog.git_sha_source || null,
      git_sha_tracks_deployed_tip: catalog.git_sha_tracks_deployed_tip === true,
      deploy_lag: catalog.deploy_lag || null,
      deploy_lag_note: catalog.deploy_lag_note || null,
      softwares_count: catalog.count,
      sets_equate: false,
      version_id: catalog.version_id || null,
      version_id_source: catalog.version_id_source || null,
      version_id_note: catalog.version_id_note || "GET /v1/software does not expose version_id.",
    },
    uses: base + "/v1/uses",
    stats: socialStatusField(origin),
    social_status: socialStatusField(origin),
    socials: personSocialsField(),
    twitter: X_URL,
    twitter_handle: X_HANDLE,
    counted_tarball: false,
    proxy_is_not_exec: true,
    ...citeCompatibleFields(),
    ...honestyFields(PRODUCTS.map((p) => p.slug)),
    license: "Apache-2.0",
    license_url: "https://www.apache.org/licenses/LICENSE-2.0",
    how_to_cite: citeHowToRuntime(origin, calling),
    bibtex: `@software{eliab_aziel_runtime_2026,
  author = {Eliab, Aziel},
  title = {${calling.calling_name}},
  year = {2026},
  url = {${base}/},
  version = {${RUNTIME_VERSION}},
  license = {Apache-2.0}
}`,
    apa: `Eliab, A. (2026). ${calling.calling_name} [Computer software]. ${base}/`,
    zenodo: citeZenodoBlock(),
    door: "fraggate",
    kernel: false,
    kernel_repo_url: FRAGGATE_GITHUB,
    fraggate: fraggateHubCard(origin),
    extras: catalogExtraCards(origin),
    software: base + "/v1/software",
    update_check: updateCheckUrl(base),
    update_manifest: base + "/v1/update/manifest",
    mcp: base + "/mcp",
    azpipe_arch: base + "/v1/azpipe/arch",
    hubs: hubsCiteField(),
    sister_archives: sisterArchiveCiteField(),
    sister_products: sisterProductCiteField(),
    catalog_sets: catalog.catalog_sets,
    ...sisterProductHubFields(),
    hedidntjump: HEDIDNTJUMP_HOME,
    hedidntjump_name: HEDIDNTJUMP_NAME,
    hedidntjump_sitemap: HEDIDNTJUMP_SITEMAP,
    hedidntjump_cite: HEDIDNTJUMP_CITE,
    hedidntjump_llms: HEDIDNTJUMP_LLMS,
    hedidntjump_software_tab: false,
    ...fleetCiteFields(base),
    entity_graph: entityGraphCiteField(origin, env),
    azcoherence: azcoherenceCiteField(origin),
    mesh_get_never_enables: true,
    designs: designsCiteField(),
    audits: auditsCiteField(),
    survival: survivalCiteField(),
    ban_survival: banCite,
    spore: sporeCite(env),
    calling_name: calling,
    platforms: platformsCite(env),
    shelves: shelvesCiteField(origin),
    cold_multi_shelf: COLD_MULTI_SHELF,
    mesh: meshCiteField(base, env),
    semantic_bridge: semanticBridgeCiteField(origin),
    redline: redlineCiteField(),
    tls: redlineCiteField().tls,
    website_designs: websiteDesignsField(origin),
    suite_presence: SUITE_PRESENCE,
    products: PRODUCTS.map((p) => {
      const u = productUrls(p, origin);
      const cite = citationFields(p, u);
      return {
        name: p.name,
        slug: p.slug,
        github: p.github,
        download: u.download,
        version: cite.version,
        doi: cite.doi,
        doi_url: cite.doi_url,
        doi_kind: cite.doi_kind,
        ...(cite.doi_note ? { doi_note: cite.doi_note } : {}),
        zenodo_status: cite.zenodo_status,
        software_deposit_needed: cite.software_deposit_needed,
        related_identifiers: cite.related_identifiers,
        software_tarball: cite.software_tarball,
        zenodo_deposit: cite.zenodo_deposit,
        how_to_cite: productHowToCite(p),
        qns_cd: qnsHint(),
        worker_home: u.worker_home,
        cite: u.cite,
        llms: u.has_llms ? u.llms : null,
        catalog_card: `${base}/p/${p.slug}`,
        fraggate_describe: `${base}/v1/fraggate/describe?slug=${encodeURIComponent(p.slug)}`,
      };
    }).concat(WORKER_ONLY_PRODUCTS.map((spec) => workerOnlyCiteRecord(spec, origin))),
  };
}

function jsonLd(origin, env = {}) {
  const base = origin.replace(/\/$/, "");
  const person = personJsonLd();
  const calling = resolveCallingName(env);
  const software = runtimeSoftwareJsonLd(origin, {
    softwareVersion: RUNTIME_VERSION,
    screenshot: base + "/sigil.png",
    name: calling.calling_name,
    description: rewriteLiveCallingDisplay(RUNTIME_ABSTRACT, calling),
  });
  const website = {
    "@type": "WebSite",
    "@id": base + "/#website",
    name: calling.calling_name,
    url: base + "/",
    description: rewriteLiveCallingDisplay(RUNTIME_ABSTRACT, calling),
    publisher: { "@id": person["@id"] },
    about: { "@id": person["@id"] },
    inLanguage: "en",
  };
  const webApi = {
    "@type": "WebAPI",
    "@id": base + "/#fraggate",
    name: "FragGate",
    description:
      rewriteLiveCallingDisplay(
        "THE single public executable door for Aziel Runtime Softwares. Discover, route, refuse: fraggate_list → fraggate_describe → fraggate_call. Not 37 separate APIs. Not an API aggregator.",
        calling,
      ),
    url: base + "/v1/fraggate",
    documentation: base + "/v1/fraggate/describe",
    provider: { "@id": person["@id"] },
  };
  const productList = PRODUCTS.concat(WORKER_ONLY_PRODUCTS);
  const itemList = {
    "@type": "ItemList",
    name: "Aziel Eliab products",
    numberOfItems: productList.length,
    itemListElement: productList.map((p, i) => {
      const workerOnly = Boolean(p.worker_only);
      const rec = workerOnly ? workerOnlyCiteRecord(p, origin) : null;
      const u = workerOnly ? null : productUrls(p, origin);
      const item = {
        "@type": "SoftwareApplication",
        name: p.name,
        description: workerOnly ? rec.one_line : p.oneLine,
        url: workerOnly ? rec.worker_home || rec.catalog_card : u.catalog_card,
        codeRepository: p.github,
        downloadUrl: workerOnly ? rec.download : u.download,
        author: { "@id": person["@id"] },
        license: "https://www.apache.org/licenses/LICENSE-2.0",
        sameAs: workerOnly
          ? [rec.worker_home, rec.github, rec.download].filter(Boolean)
          : [u.worker_home, u.cite, u.download].concat(u.has_llms ? [u.llms] : []).filter(Boolean),
      };
      const version = workerOnly ? rec.version : p.version;
      if (version) item.softwareVersion = version;
      if (!workerOnly && u.doi_url) item.identifier = u.doi_url;
      return {
        "@type": "ListItem",
        position: i + 1,
        name: p.name,
        url: workerOnly ? rec.worker_home || rec.catalog_card : u.catalog_card,
        item,
      };
    }),
  };
  const softwareList = {
    "@type": "ItemList",
    "@id": base + "/v1/software#list",
    name: "Aziel Eliab software (Plain → Gate → Lock)",
    description: SOFTWARE_FRAMING,
    url: base + "/v1/software",
    numberOfItems: listSoftwareEntries(PRODUCTS, origin).length,
    itemListElement: listSoftwareEntries(PRODUCTS, origin).map((s, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: s.name,
      url: s.worker_home || `${base}/v1/fraggate/describe?slug=${s.slug}`,
      item: {
        "@type": "SoftwareApplication",
        name: s.name,
        description: s.one_line,
        softwareVersion: s.version || undefined,
        url: s.worker_home || `${base}/v1/software`,
        downloadUrl: s.download_url || undefined,
        codeRepository: s.github || undefined,
        applicationCategory: s.bucket,
        author: { "@id": person["@id"] },
        license: "https://www.apache.org/licenses/LICENSE-2.0",
      },
    })),
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      person,
      searchAssociationJsonLd(origin),
      software,
      ...namedToolsJsonLd(),
      website,
      webApi,
      libraryJsonLd(),
      ecosystemJsonLd(origin),
      itemList,
      softwareList,
    ],
  };
}

function headMeta(origin, title, description, canonicalPath, env = {}) {
  const base = origin.replace(/\/$/, "");
  const canonical = base + canonicalPath;
  const image = base + OG_IMAGE_PATH;
  const calling = resolveCallingName(env);
  const shownTitle = rewriteLiveCallingDisplay(title, calling);
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escapeHtml(shownTitle)}</title>
<meta name="description" content="${escapeHtml(rewriteLiveCallingDisplay(description, calling))}">
<meta name="author" content="${escapeHtml(AUTHOR_NAME)}">
<meta name="citation_author" content="${escapeHtml(AUTHOR_NAME)}">
${citationMetaTags(shownTitle, canonical)}
<meta name="keywords" content="${escapeHtml(rewriteLiveCallingKeywords(HOMEPAGE_KEYWORDS, calling))}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<link rel="canonical" href="${escapeHtml(canonical)}">
<link rel="sitemap" type="application/xml" href="${base}/sitemap.xml">
<link rel="sitemap" type="application/xml" href="${base}/sitemap-index.xml">
<link rel="alternate" type="application/rss+xml" href="${base}${SITE_RSS_PATH}" title="Aziel Runtime">
${feedAlternateLinks(base)}
<link rel="alternate" type="text/plain" href="${base}/llms.txt" title="llms.txt">
<link rel="alternate" type="text/plain" href="${base}/help.txt" title="help.txt">
<link rel="alternate" type="text/plain" href="${base}/addendum.txt" title="addendum.txt">
<link rel="alternate" type="text/plain" href="${base}/help/softwares.txt" title="help/softwares.txt">
<link rel="alternate" type="application/json" href="${base}/cite.json" title="cite.json">
<link rel="alternate" type="application/ld+json" href="${base}/person.jsonld" title="person.jsonld">
<link rel="alternate" type="application/ld+json" href="${base}/runtime/identity.jsonld" title="runtime identity">
<link rel="alternate" type="application/ld+json" href="${base}/runtime/graph.jsonld" title="runtime graph">
<link rel="alternate" type="application/ld+json" href="${base}/.well-known/person.jsonld" title="well-known person">
<link rel="alternate" type="text/plain" href="${base}/who-is" title="who-is">
<link rel="alternate" type="text/plain" href="${base}/who-is-aziel-eliab.txt" title="who-is-aziel-eliab.txt">
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${escapeHtml(canonical)}">
<meta property="og:site_name" content="${escapeHtml(AUTHOR_NAME)}">
<meta property="og:image" content="${escapeHtml(image)}">
<meta property="og:image:width" content="${OG_IMAGE_WIDTH}">
<meta property="og:image:height" content="${OG_IMAGE_HEIGHT}">
<meta property="og:image:alt" content="${escapeHtml(OG_IMAGE_ALT)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
<meta name="twitter:image" content="${escapeHtml(image)}">
${platformHeadLinks(base)}`;
}

const PAGE_CSS = tokensCss(DESIGN_TOKENS) + `
  :root { color-scheme: dark; }
  html { box-sizing: border-box; }
  *, *::before, *::after { box-sizing: inherit; }
  .brandrow{display:flex;align-items:center;justify-content:flex-start;gap:12px;margin:0 0 1.15rem;min-width:0}
  .brandmark{width:40px;height:40px;border-radius:10px;object-fit:cover;flex:0 0 auto;box-shadow:0 0 0 1px #d4af3733}
  .stamp{margin:0;color:#d4af37;font-size:.88rem;letter-spacing:.02em;min-width:0}
  img, svg, video { max-width: 100%; height: auto; }
  body { font: 16px/1.45 system-ui, sans-serif; max-width: 52rem; margin: 2.5rem auto; padding: 0 1.25rem 4rem; background: #0e1014; color: #e8eaef; overflow-wrap: break-word; }
  body:has(#workspace) { max-width: 72rem; }
  h1 { font-size: 1.85rem; margin: 0 0 .35rem; }
  h2 { font-size: 1.2rem; margin: 0 0 .4rem; }
  h3 { font-size: 1.02rem; margin: .85rem 0 .35rem; }
  .hashtag { color: #d4af37; font-weight: 600; letter-spacing: .01em; }
  .launch-chips{margin:.35rem 0 .45rem;display:flex;flex-wrap:wrap;gap:.3rem .55rem}
  .launch-chips .hashtag{font-size:.82rem}
  .about-aziel-strip{margin:.2rem 0 .7rem;padding:.45rem .6rem;border:1px solid #3d3420;border-radius:8px;background:#16120a;color:#e6d19a;font-size:.88rem}
  .launch-parts article { margin: .7rem 0 0; }
  .slug { font-weight: 500; color: #9aa3b2; font-size: .95rem; }
  a { color: #c9d4ff; }
  .lead { color: #9aa3b2; margin: 0 0 1.25rem; }
  .honesty { border: 1px solid #5c4a1a; background: #241c0d; color: #f0d78c; padding: .9rem 1.05rem; border-radius: 10px; margin: 0 0 1.4rem; }
  .honesty ul { margin: .4rem 0 0; padding-left: 1.2rem; }
  .card { border: 1px solid #2a3140; border-radius: 12px; padding: 1.1rem 1.2rem; background: #151922; margin: 0 0 1rem; }
  .banner { border: 1px solid #3d3420; background: #1b160c; color: #e6d19a; padding: .55rem .7rem; border-radius: 8px; font-size: .92rem; }
  .oneline { margin: .2rem 0 .6rem; }
  .meta a { margin-right: .85rem; }
  pre { background: #0e1014; padding: .75rem .9rem; overflow: auto; border-radius: 8px; font-size: .82rem; max-width: 100%; }
  code { font-size: .88rem; }
  .doors, .human-cta { display:flex; flex-wrap:wrap; align-items:center; gap:.55rem 1rem; margin:0 0 1.25rem; }
  .doors a.cta, .human-cta a.cta, .product-use a.cta { display:inline-block; background:#241c0d; color:#f0d78c; border:1px solid #5c4a1a; border-radius:8px; padding:.4rem .85rem; font-weight:600; text-decoration:none; }
  .human-cta a.cta, .product-use a.cta { border-color:#d4af37; font-weight:700; }
  .doors a.cta:hover, .human-cta a.cta:hover, .product-use a.cta:hover { background:#33280f; }
  .doors a.secondary, a.secondary, p.secondary { color:#9aa3b2; font-size:.92rem; }
  .ecosystem { margin: 0 0 1.25rem; padding: .85rem 1rem; border: 1px solid #2a3140; border-radius: 10px; background: #151922; }
  .ecosystem p { margin: 0 0 .45rem; font-weight: 600; }
  .ecosystem ul { margin: 0; padding-left: 1.2rem; }
  .ecosystem li { margin: .2rem 0; }
  .named-tools { color:#9aa3b2; margin: 0 0 1.25rem; }
  .links { color:#9aa3b2; font-size:.92rem; }
  .links a { margin-right: 1rem; color:#9aa3b2; }
  .cite { border: 1px solid #2a3140; border-radius: 12px; padding: 1rem 1.15rem; background: #12151c; margin: 0 0 1.4rem; }
  .fg-door { border: 1px solid #3d3420; background: #16120a; border-radius: 10px; padding: .75rem .85rem; margin: .75rem 0 0; }
  .fg-door p { margin: 0 0 .55rem; color: #e6d19a; font-size: .92rem; }
  .fg-ops { display: flex; flex-wrap: wrap; gap: .4rem; margin: 0 0 .55rem; }
  .fg-ops button { background: #241c0d; color: #f0d78c; border: 1px solid #5c4a1a; border-radius: 8px; padding: .35rem .65rem; cursor: pointer; font: inherit; font-size: .82rem; }
  .fg-ops button:hover { background: #33280f; }
  .fg-ops button.fg-stub:disabled { opacity: .85; cursor: not-allowed; background: #12100c; color: #9aa3b2; border-color: #3d3420; }
  .fg-ops button.fg-stub:disabled:hover { background: #12100c; }
  .fg-door textarea { width: 100%; min-height: 4.2rem; background: #0e1014; color: #e8eaef; border: 1px solid #2a3140; border-radius: 8px; padding: .5rem .6rem; font: .82rem/1.4 ui-monospace, monospace; box-sizing: border-box; }
  .fg-out { margin: .55rem 0 0; max-height: 16rem; }
  footer.donate { margin: 2.2rem 0 0; padding-top: 1rem; border-top: 1px solid #2a3140; }
  footer.donate p { margin: 0; color: #9aa3b2; }
  button, a, summary, [role="tab"] { touch-action: manipulation; }
  button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, summary:focus-visible {
    outline: 2px solid #d4af37; outline-offset: 2px;
  }
  input[type="checkbox"], input[type="radio"] { width: 1.25rem; height: 1.25rem; accent-color: #d4af37; flex: 0 0 auto; }
  .card, .cite, .honesty, .fg-door, .ecosystem, article, section { max-width: 100%; min-width: 0; }
  @media (max-width: 64rem) {
    body {
      margin: .75rem auto 0;
      padding-top: env(safe-area-inset-top);
      padding-left: max(1rem, env(safe-area-inset-left));
      padding-right: max(1rem, env(safe-area-inset-right));
      padding-bottom: max(2.5rem, calc(1.5rem + env(safe-area-inset-bottom)));
    }
    h1 { font-size: 1.45rem; }
    p, li, code, .meta, .links, .stamp { overflow-wrap: anywhere; }
    pre { white-space: pre-wrap; overflow-wrap: anywhere; }
    .field input, .field select, .field textarea, .fg-door textarea, input[type="text"], input[type="search"], input[type="password"], input[type="url"], select, textarea { font-size: 16px; }
    .field input, .field select, input[type="text"], input[type="search"], input[type="password"], select { min-height: 44px; }
    .field textarea, .fg-door textarea, textarea { min-height: 6.5rem; }
    .doors a.cta, .human-cta a.cta, .product-use a.cta, .fg-ops button {
      min-height: 44px; padding: .55rem .9rem; display: inline-flex; align-items: center; justify-content: center;
    }
    .meta, ol, ul { line-height: 1.7; }
    summary { min-height: 44px; padding: .65rem 0; cursor: pointer; }
    label:has(> input[type="checkbox"]), label:has(> input[type="radio"]) {
      display: flex; align-items: center; gap: .65rem; min-height: 44px;
    }
  }
  @media (hover: none) {
    .doors a.cta:hover, .human-cta a.cta:hover, .product-use a.cta:hover, .fg-ops button:hover { background: #241c0d; }
    .fg-ops button.fg-stub:disabled:hover { background: #12100c; }
  }
`;

function donateFooterHtml() {
  return `<footer class="donate"><p><a href="${DONATE_CANONICAL}">${escapeHtml(DONATE_FOOTER_RUNTIME)}</a></p></footer>`;
}

function doorOnly(p) {
  return hasLiveDoor(p && p.slug);
}

function productCardHtml(p, origin, stats) {
  const u = productUrls(p, origin);
  const onDoor = doorOnly(p);
  const opSentences = p.ops
    .map((o) => `<p>${escapeHtml(o.summary)} The machine name for that step is <code>${escapeHtml(o.op)}</code>.</p>`)
    .join("");
  const machineOps = onDoor
    ? p.ops
        .map((o) => `<code>POST /v1/fraggate/call { slug: "${p.slug}", op: "${o.op}" }</code> — ${escapeHtml(o.summary)}`)
        .join("<br>")
    : p.ops
        .map((o) => `<code>${escapeHtml(o.op)}</code> — ${escapeHtml(o.summary)} Local catalog step. Not a public FragGate op.`)
        .join("<br>");
  const banner = p.banner ? `<p class="banner">${escapeHtml(p.banner)}</p>` : "";
  const firstPost = p.ops.find((o) => o.method === "POST") || p.ops[0];
  const invokePre = onDoor
    ? `<pre>curl -s -A 'Mozilla/5.0' -X POST ${origin}/v1/fraggate/call \\
  -H 'content-type: application/json' \\
  -d '${JSON.stringify({ slug: p.slug, op: firstPost.op, payload: p.example || {} }).replace(/'/g, "’")}'</pre>`
    : `<pre>No public FragGate door for ${escapeHtml(p.slug)}.
fraggate_call refuses FG-LOCAL-ONLY.
Local desk: ${origin}/workspace#desk-${escapeHtml(p.slug)}
GET or POST ${origin}/p/${escapeHtml(p.slug)}/${escapeHtml(firstPost.op)} is proxy-not-exec and does not open that door.</pre>`;
  const useHref = onDoor ? useInBrowserHref(origin, p.slug) : `${origin}/workspace#desk-${p.slug}`;
  const useLabel = onDoor ? "Use in browser" : "Open local desk";
  const count =
    stats && typeof stats.downloads === "number"
      ? ` <span class="count">(${stats.downloads} counted)</span>`
      : "";
  const cite = citationFields(p, u);
  const doi = u.doi_url
    ? ` · ${historicalDoiHtml(p.slug, u.doi, cite.zenodo_status)}`
    : ` · <span class="slug">Zenodo deposit needed</span>`;
  const ver = p.version ? ` <span class="slug">v${escapeHtml(p.version)}</span>` : "";
  const tarball = cite.software_tarball
    ? ` · package <code>${escapeHtml(cite.software_tarball.filename)}</code>`
    : "";
  return `<article class="card" id="${escapeHtml(p.slug)}">
  <h2><a href="${origin}/p/${p.slug}">${escapeHtml(p.name)}</a> <span class="slug">${escapeHtml(p.slug)}</span>${ver}</h2>
  <p class="oneline">${escapeHtml(p.oneLine)}</p>
  ${launchHashtagChipsHtml(p)}
  ${banner}
  <p class="meta">
    <a href="${useHref}">${useLabel}</a>
    ${u.download ? `<a class="secondary" href="${u.download}">Download desktop</a>` : `<span class="slug">no counted Worker tarball (in-runtime)</span>`}
    <a href="${origin}/mcp">Connect AI</a>
    <a href="${p.github}">GitHub</a>
    ${u.worker_home ? `<a href="${u.worker_home}">Worker /</a>` : `<span class="slug">in-runtime</span>`}
    ${u.cite ? `<a href="${u.cite}">/cite.json</a>` : ""}
    ${u.has_llms ? `<a href="${u.llms}">/llms.txt</a>` : ""}
    ${u.download ? `<a class="secondary" href="${u.download}">counted /download</a>${count}` : ""}
    ${u.install ? `<a class="secondary copy-install" href="${u.install}">Copy install command</a>` : ""}
    <a href="${u.skill}">/v1/skill</a>
    <a href="${u.pull}">pull</a>
    <a href="${u.pull_skill}">pull skill</a>
    ${u.worker_home && onDoor ? `<a href="${origin}/p/${p.slug}/health">catalog proxy health</a>` : onDoor ? `<a href="#fg-door-${escapeHtml(p.slug)}">In-runtime door</a>` : `<span class="slug">proxy health is not a public door</span>`}${doi}${tarball}
  </p>
  ${p.slug === "azvpn" ? `<p class="hint" id="azvpn-always-on">VPN on at boot. This desk has no off switch. WireGuard, OpenVPN, L3, kernel UDP, and TUN-TAP stay SLOT.</p>` : ""}
  <p>${u.worker_home ? `Worker: <a href="${u.worker_home}">${escapeHtml(u.worker_home)}</a>` : "In-runtime engine (no separate product Worker). No download-tracker URL was invented."}
     · <a href="${u.openapi}">${u.worker_home ? "product OpenAPI" : "runtime OpenAPI"}</a>
     ${u.has_sitemap ? `· <a href="${u.sitemap}">Worker sitemap</a>` : ""}</p>
  ${opSentences}
  <details>
    <summary>Machine call</summary>
    <p>${machineOps}</p>
    ${invokePre}
  </details>
  ${fragGateDoorHtml(p, origin)}
  ${p.slug === "veillock" ? `<p class="hint">VeilLock stays local_only. Public door ops stay empty. The desk is a workspace tile on <a href="${origin}/workspace#interface-panel">the interface</a> (<code>POST /v1/interface</code>, MCP method <code>interface/orchestrate</code>), the same cards and receipt board as the other Softwares. A plan does not launch, join, register a camera, return a key, or append the public receipt chain.</p>` : ""}
</article>`;
}

function catalogHtml(origin, statsMap, env = {}) {
  const cards = PRODUCTS.map((p) => productCardHtml(p, origin, statsMap && statsMap[p.slug])).join("\n");
  const ld = JSON.stringify(jsonLd(origin, env));
  const citeProducts = PRODUCTS.map((p) => {
    const u = productUrls(p, origin);
    const cite = citationFields(p, u);
    const doi = p.doi
      ? ` — ${historicalDoiHtml(p.slug, p.doi, cite.zenodo_status)}`
      : " — Zenodo software deposit needed (no DOI invented)";
    const ver = p.version ? ` ${escapeHtml(p.version)}` : "";
    // In-runtime products have no product Worker, so no counted tarball (was href="null").
    const dl = u.download
      ? `<a href="${u.download}">counted tarball</a>`
      : `<a href="${u.catalog_card}">in-runtime</a> (no counted Worker tarball)`;
    return `<li><a href="${p.github}">${escapeHtml(p.name)}</a>${ver}${doi} · ${dl}</li>`;
  })
    .concat(
      WORKER_ONLY_PRODUCTS.map((spec) => {
        const rec = workerOnlyCiteRecord(spec, origin);
        const ver = rec.version ? ` ${escapeHtml(rec.version)}` : "";
        const dl = rec.download ? ` · <a href="${escapeHtml(rec.download)}">optional zip</a>` : "";
        return `<li><a href="${escapeHtml(spec.github)}">${escapeHtml(spec.name)}</a>${ver} — live Worker · optional zip${dl}</li>`;
      }),
    )
    .join("");
  return `<!doctype html>
<html lang="en">
<head>
${headMeta(origin, RUNTIME_PAGE_TITLE, RUNTIME_ABSTRACT, "/", env)}
${uiShellBootHtml()}
<script type="application/ld+json">${ld}</script>
<style>${PAGE_CSS}${HUMAN_UI_CSS}</style>
</head>
<body>
${brandRow()}
${quickConnectStripHtml(origin)}
${homepageLeadHtml(resolveCallingName(env))}
${humanNavHtml(origin)}
${workspacePaneHtml(origin, PRODUCTS)}
<p class="docs-after">Cite, architecture, and Softwares cards stay below. Humans start in the workspace; crawlers still see the abstract first.</p>
${distributionDoorsHtml(origin)}
${ecosystemBlockHtml()}
${namedComponentsHtml()}
${workerLaunchHtml(origin, { slug: resolveCallingName(env).calling_slug, name: resolveCallingName(env).calling_name })}

  <section class="cite" id="cite">
    <h2>How to cite</h2>
    <p>Author: <strong>${escapeHtml(AUTHOR_NAME)}</strong> (also known as ${escapeHtml(AUTHOR_ALTERNATE_NAME)}) · Runtime: <a href="${origin}/">${origin}/</a> · License: Apache-2.0 · Machine-readable: <a href="${origin}/cite.json">/cite.json</a></p>
    <p>${escapeHtml(citeHowToRuntime(origin, resolveCallingName(env)))}</p>
    <p>${escapeHtml(citeHowToLibrary())} · <a href="${LIBRARY_CITE}">Digital Library /cite.json</a> · <a href="${LIBRARY_LLMS}">/llms.txt</a></p>
    <p class="lead">Known DOIs are historical. Wired records return HTTP 410. FoldLock and WhistleLock share method-paper DOI 10.5281/zenodo.22257762 on purpose — WhistleLock still needs its own software deposit. No DOIs are invented here.</p>
    <ul>${citeProducts}</ul>
  </section>
  <p class="links">
    <a href="${origin}/v1/skill">/v1/skill</a>
    <a href="${origin}/v1/fraggate">/v1/fraggate</a>
    <a href="${origin}/v1/runtime.json">/v1/runtime.json</a>
    <a href="${origin}/v1/session/open">/v1/session/open</a>
    <a href="${origin}/v1/bundle">/v1/bundle</a>
    <a href="${origin}/openapi.json">Combined OpenAPI 3.1</a>
    <a href="${origin}/v1/catalog.json">/v1/catalog.json</a>
    <a href="${origin}/about">/about</a>
    <a href="${origin}/software">/software</a>
    <a href="${origin}/aziel">/aziel</a>
    <a href="${origin}/v1/about">/v1/about</a>
    <a href="${origin}/v1/software">/v1/software</a>
    <a href="${origin}/v1/update/check?slug=aziel-runtime">/v1/update/check?slug=aziel-runtime</a>
    <a href="${origin}/cite.json">/cite.json</a>
    <a href="${origin}/shelves">/shelves</a>
    <a href="${origin}/connect">/connect</a>
    <a href="${origin}/llms.txt">/llms.txt</a>
    <a href="${origin}/ai.txt">/ai.txt</a>
    <a href="${origin}/help.txt">/help.txt</a>
    <a href="${origin}/addendum.txt">/addendum.txt</a>
    <a href="${origin}/help/softwares.txt">/help/softwares.txt</a>
    <a href="${origin}/sitemap.xml">/sitemap.xml</a>
    <a href="${origin}/sitemap-index.xml">/sitemap-index.xml</a>
    <a href="${origin}/robots.txt">/robots.txt</a>
    <a href="${origin}/mcp">MCP (POST JSON-RPC)</a>
    <a href="${origin}/v1/health">/v1/health</a>
    <a href="${origin}/v1/uses">/v1/uses</a>
    <a href="${origin}/v1/stats-rollups">/v1/stats-rollups</a>
    <a href="${origin}/v1/mesh">/v1/mesh</a>
    <a href="${origin}/v1/qns">/v1/qns</a>
    <a href="${origin}/v1/receipts">/v1/receipts</a>
    <a href="${origin}/v1/azpipe/arch">/v1/azpipe/arch</a>
    <a href="${origin}/v1/memory">/v1/memory</a>
    <a href="${origin}/v1/ready">/v1/ready</a>
    <a href="https://www.azielcorpuslibrary.net/runtime">Library /runtime</a>
    <a href="https://github.com/AzielEliab/aziel-runtime">GitHub</a>
  </p>
  <p id="pipeline"><strong>Locked MASTER-33 pipeline</strong> (1.7.0 — FragGate is THE single door; not LambGate): <code>${LOCKED_STRIP}</code>. Lamb Lens is fabric after FragGate. Internal Domain Layer holds isolated softwares — domains are labels, not doors. RoseClock is forward-only. FoldLock fld3-wire stays internal to AZPIPE. SweepGate / ChainLock / AZPIPE / Lamb Lens / Sentinel / RoseClock are fabric, not Softwares-tab. 4DMap is cited inside the domain layer. Illegal reorder is refused.</p>
  <p>LIVE fabric (not Softwares-tab): AZPIPE, SweepGate, ChainLock, LOCKSET, packed catalog, Lamb Lens, Sentinel, RoseClock, <strong>QNS-CD-1.0</strong> (photon QNS1 1.3; local <code>qnsd</code>; Worker cites only), MASTER-33 (SUITE-PIPE-1.6.15 historical), <strong>AKM-TRIAD-1.0</strong> (adaptive recollection; Bayesian posterior ≠ truth; behind FragGate), <strong>ACT-RECEIPT-1.0</strong> (four-field public mesh copy; chain lives on corpus <code>/receipts</code>; fail-open without token). Survival paper: <a href="https://github.com/AzielEliab/aziel-runtime/blob/main/docs/designs/CROSS-NETWORK-SURVIVAL-1.0.md">CROSS-NETWORK-SURVIVAL-1.0</a> — someone still has bytes that match the published tip — not a living network, not LLM memory, not a public hostname that still answers. Companion <strong>NO-LIE-NO-REWRITE-1.0</strong>: receipts that still hash; copies not all on one tunnel; no rewrite key; the network is never allowed to lie even to self-preserve (<a href="https://github.com/AzielEliab/aziel-runtime/blob/main/docs/designs/NO-LIE-NO-REWRITE-1.0.md">NO-LIE-NO-REWRITE-1.0</a>). <strong>COLD-MULTI-SHELF-1.0</strong> cite: <a href="${origin}/shelves">/shelves</a> matches live corpus <a href="https://www.azielcorpuslibrary.net/shelves">/shelves</a> (Plane A 5 surfaces / 2 family radii / 1 independent live; Plane B SLOT; Plane C USB SLOT; doi null). MCP <code>chainlock_*</code> and <code>memory_*</code>. <code>GET /v1/mesh</code> never enables. Nine QNM laws are hard-true on that rollup (split-wires, cold-copy, REHEAL refuse, phoenix local-only, die-with-pull does not bring godlock.uk back, no neighbor heal, no Node Gate, no auto-heal, not an anonymity network). <code>GET /v1/qns</code> cites the packet-transfer coding design — it does not proxy local via emit. <code>GET /v1/receipts</code> cites the public ACT chain (tip/proxy). <code>GET /v1/azpipe/arch</code> cites the locked MASTER-33 strip (same payload as <code>GET /v1/fraggate</code> <code>pipeline</code>; not a Softwares-tab door). UI=MCP. No Node Gate.</p>
  <p>Donation is a static hub tab (<a href="${DONATE_CANONICAL}">${escapeHtml(DONATE_CANONICAL)}</a>) — AZL-DONATE-1.0. Canonical rails live on hubs; this runtime only links. Hub Donate pages include five QRs that encode payment URIs (BTC / ETH / LTC / XRP / DOGE). No KV, no invented wallets, no five QRs on this Worker.</p>
  <p>Designs (git-hosted papers — not Softwares-tab products, not a FragGate slug; <code>GET /v1/mesh</code> never enables): <a href="${DESIGNS_GITHUB_TREE}">docs/designs/</a>${SUITE_DESIGNS.map((d) => ` · <a href="${designGithubUrl(d.file)}">${escapeHtml(d.id)}</a>`).join("")}. Author: Aziel Eliab only. PDFs sit beside each paper on GitHub.</p>
  <p>Feature-state audit (authoritative intentional-OFF vs gaps for 1.7.3+; not a Softwares-tab product, not a FragGate slug): <a href="${auditGithubUrl(FEATURE_STATE_AUDIT.file)}">${escapeHtml(FEATURE_STATE_AUDIT.id)}</a> · <a href="${auditGithubUrl(FEATURE_STATE_AUDIT.pdf)}">PDF</a> · <a href="${AUDIT_GITHUB_TREE}">docs/audit/</a>. Constitutional OFF set (33 items; correctly OFF/REFUSED/GATED is not a gap): <a href="${designGithubUrl(REMAIN_OFF_BY_DESIGN.file)}">${escapeHtml(REMAIN_OFF_BY_DESIGN.id)}</a> · <a href="${designGithubUrl(REMAIN_OFF_BY_DESIGN.pdf)}">PDF</a>. Do not enable Remain-OFF products or safety stubs. Author: Aziel Eliab only.</p>
  <h2>Session (the actual cut)</h2>
  <ol>
    <li><code>POST ${origin}/v1/session/open</code></li>
    <li><code>POST ${origin}/v1/session/{id}/policy</code></li>
    <li><code>POST ${origin}/v1/session/{id}/exec</code> body <code>{slug, op, payload}</code></li>
    <li><code>GET ${origin}/v1/session/{id}/receipt</code></li>
    <li><code>POST ${origin}/v1/session/{id}/close</code></li>
  </ol>
  <h2>Pull + proxy (front doors — not exec)</h2>
  <ol>
    <li><code>GET ${origin}/v1/skill</code></li>
    <li><code>GET ${origin}/v1/runtime.json</code> — machine manifest (<code>role=engine-runtime</code>)</li>
    <li><code>GET ${origin}/v1/bundle</code> — every product skill URL + invoke prefix</li>
    <li><code>GET ${origin}/v1/pull/{slug}</code> then <code>GET ${origin}/v1/pull/{slug}/skill</code></li>
    <li><code>GET</code> or <code>POST ${origin}/p/{slug}/{op}</code> — <em>proxy only</em></li>
  </ol>
${homepageAddUrlHtml(origin)}
  <section class="cite" id="fraggate">
    <h2>FragGate (kernel / door — not a Software engine)</h2>
    <p>FragGate is the kernel door. Human UI + counted download is the separate FragGate Worker app. Hubs already show <a href="${FRAGGATE_GITHUB}">${FRAGGATE_GITHUB}</a>. This runtime publishes a catalog-friendly card at <code>GET /v1/catalog.json</code> <code>extras[]</code> / <code>fraggate</code> so corpus / godlock.uk / azieleliab Software indexes can list Worker <code>${FRAGGATE_WORKER}</code>.</p>
    <p><a href="${origin}/v1/fraggate">/v1/fraggate</a> · <a href="${origin}/v1/fraggate/list">/v1/fraggate/list</a> · <a href="${origin}/v1/catalog.json">catalog extras</a> · <a href="${FRAGGATE_WORKER_ORIGIN}/">Worker UI</a> · <a href="${FRAGGATE_WORKER_ORIGIN}/download">counted download</a> · <a href="${FRAGGATE_GITHUB}">GitHub</a></p>
  </section>
  <h2>Softwares</h2>
${distributionDoorsHtml(origin)}
  ${cards}
  <section id="version-history">
  <div class="honesty">
    <h2>Version history</h2>
    <strong>What this Worker is</strong>
    <ul>
      <li><strong>2.0.0-rc1</strong> is the certification-point freeze (not a feature dump). Public contract, compatibility, receipt schema, refusal contract, and breaking-change policy live under <code>docs/2.0/</code>. Clean-room reproducibility + external adversarial pack for independent reviewers (self-test ≠ third-party lab). Gate 4 includes Glama TDQS 5.0 <code>tools/list</code> metadata (no rename; no behavior change) plus existing <code>glama.json</code> / GitHub topics. Read-only QNM suite-presence is ON by default; <code>POST /v1/mesh/disable</code> refuses <code>MESH-DISABLE-REFUSED</code>. Remain-OFF untouched. FragGate remains THE single door. Architecture-fit placements <code>zkattest</code> / <code>mmconsensus</code> / <code>toolbench</code> are in-runtime engines behind FragGate (isolation 33 unchanged; no new MCP tool). Human workspace (audit F06–F08) is dual-surface: agents MCP + humans Worker UI (<code>/workspace</code> and homepage <code>#workspace</code>) with FragGate list→describe→call, labeled Softwares controls, and live <code>GET /v1/mesh</code> counts. MCP inventory unchanged. Crawler abstract stays lead copy. Identity Aziel Eliab only.</li
      <li><strong>1.9.3</strong> closes the remaining AZRT-1.9-GAPS-CLOSE items. AZ-OS <code>session_open</code> / <code>session_status</code> / <code>session_close</code> (aliases <code>session</code> / <code>close</code>) are isolate-native prefab ethics VFS — not a remote host shell. Public <code>exec</code> / <code>shell</code> / <code>lattice</code> stay refuse. Corpus <code>jeeves</code> is isolate-safe Ask Jeeves over sample MASTER / <code>CORPUS_D1</code> <code>records</code> (refuse secrets / triad-tamper; Jesus-image-only if the user says the devil is not real; no AZAI blend). <code>media-run</code> is binding-gated: hash-chained Whisper / vision only when <code>env.AI</code> is present; otherwise honest refuse — no fake OCR. Independent validation path: <code>docs/audit/INDEPENDENT-VALIDATION.md</code> + Actions <code>validate.yml</code> attestation artifact (not a third-party lab). Remain-OFF untouched. Crawler abstract stays lead copy. Identity Aziel Eliab only.</li>
      <li><strong>1.9.2</strong> binds Workers Browser Rendering (<code>BROWSER</code>) and live D1 MASTER (<code>CORPUS_D1</code> → <code>aziel-digital-library</code>). Corpus <code>searchD1</code> queries production <code>records</code> (not <code>master</code>). Workers AI (<code>AI</code>) is bound so Whisper / OCR stay honest (native only when <code>env.AI</code> runs). Sample MASTER remains the unbound fallback. Chromium product UI is not claimed; Tor / phoenix stay refuse. Remain-OFF untouched. Crawler abstract stays lead copy. Identity Aziel Eliab only.</li>
      <li><strong>1.9.1</strong> closes AZRT-1.9-GAPS-CLOSE. Isolate-safe corpus review / score / verify-backfill / verify-geo / document-chain / import_export run in-process. Whisper / OCR stay Workers-AI-gated (not a fake native OCR). AZBrowser <code>sandbox_status</code> / <code>sandbox_render</code> report Workers Browser Rendering honestly — Chromium stays DEFERRED unless bound; Tor / phoenix refuse. AZMail <code>transport_status</code>: public MTA stays NOT IMPLEMENTED; no public send. Wave 2–3 health / skill / doctor richness. Adversarial repo self-check + GitHub Actions <code>npm test</code> on pull requests and main. Consumer MCP / OpenAPI examples. <code>/v1/software</code> cards carry <code>engine_digest</code>. Live Nodes <code>live_nodes</code> counts Softwares <code>{slug}-worker</code> only (<code>mesh_*</code> is ephemeral). Catalog EmbryoLock is 1.2.0. Catalog <code>git_sha</code> from deploy var or stamped build-meta. Flutter <code>mobile/</code> is not vendored here. Remain-OFF untouched. Crawler abstract stays lead copy. Identity Aziel Eliab only.</li>
      <li><strong>1.9.0</strong> closes AZRT-1.9-CLOSE-1.0. Promotes public-safe engine ops (CodeLock gate-status, VibeLock detect, GlossaFilter peers, AZBot example, AZ-OS invite/principles, AZAI models metadata). ShadowLock hook (not OS hook). MirageGrid verify-receipt/nodes (no hop). AzielTether tip/dual-chain/reconcile/pulse/peer-preview (no VPN). AZMail isolate mailbox (notice_post / mail_post / inbox_pull; no SMTP). AZChat LIVE+bound (handles/rooms/bus; mesh default off; not AZMail). Isolate hash object store for TrajectoryLock media + WhistleLock files (no CDN; send/mail/release refuse). OpenAPI documents <code>/p/{slug}/{op}</code> as proxy paths. Corpus native-vs-proxy labels. Named fallback inventory. Flutter <code>mobile/</code> is not vendored here. Chromium stays NOT IMPLEMENTED. Remain-OFF untouched. Crawler abstract stays lead copy. Identity Aziel Eliab only.</li>
      <li><strong>1.7.11</strong> leads crawler surfaces (homepage meta / JSON-LD, <code>/llms.txt</code>, <code>/cite.json</code>, <code>/about</code>) with the Aziel Runtime definition — node-meshed MCP Softwares suite for digital forensics and auditing. Changelog stays below the abstract. Architecture facts (FragGate single door, Softwares catalog, dual-surface, NodeMesh) stay secondary. Identity Aziel Eliab only.</li>
      <li><strong>1.1.0</strong> was catalog + pull + proxy that started calling itself a runtime. Those front doors stay. They are not exec.</li>
      <li><strong>1.2.0</strong> added a session Durable Object and hash-chained receipts. Exec still proxied to product Workers.</li>
      <li><strong>1.3.0</strong> vendored portable engines and ran them <em>inside this Worker isolate</em> for listed slugs. Receipts include <code>engine_digest</code> and <code>ran_in</code>.</li>
      <li><strong>1.4.0</strong> vendors a true engine for <em>every</em> catalog Software slug. <code>engine_slugs</code> equals <code>true_engine_slugs</code>. Binding-only ops (KV / D1 / AI / live media) stay per-op <code>proxy_fallback</code>.</li>
      <li><strong>1.4.1</strong> production gates: <code>GET /v1/ready</code> (SESSION binding; 503 if <code>REQUIRE_TOKEN=1</code> and <code>RUNTIME_TOKEN</code> missing). HEAD on health/ready/runtime/skill. Authority JSON is <code>Cache-Control: no-store</code>. Receipt cap 64. Session TTL 6h. 20 opens / 60 execs per IP per minute. Optional token on session mutate only.</li>
      <li><strong>1.5.0</strong> agent-native MCP: product verbs return a <code>display</code> envelope; <code>runtime_run</code> auto-opens a session; session/health/manifest tools are advanced/internal. Dual surface: no technical UI chrome for agents; human UIs unchanged.</li>
      <li><strong>1.6.0</strong> FragGate door: hashed registry, thin MCP <code>tools/list</code>, <code>fraggate_call</code> is the default exec path, DecisionGATE before exec, ask/refuse ledger. Flat <code>{slug}_{op}</code> names are not listed. Kernel: <a href="https://github.com/AzielEliab/fraggate">github.com/AzielEliab/fraggate</a>.</li>
      <li><strong>1.6.1</strong> lists every major OpenAPI / MCP / HTTP client: ChatGPT, Grok, Venice, Claude, Cursor, Glama, Perplexity, Copilot, Gemini, Mistral, Meta AI, Apple Intelligence, Amazon Q, DuckAssist, You.com, Cohere, plus other MCP/OpenAPI-capable assistants. Crawl copy names the robots.txt Allow set (${crawlerAllowSentence()}).</li>
      <li><strong>1.6.2</strong> widens the public FragGate <code>LIVE_OPS</code> door to every catalog Software product that makes sense on a public agent door (advisory / score / classify / gate / search / preview / render / verify / hash / receipt / game / overlay / route / status). VeilLock stays <code>local_only</code>. Stub verbs still refuse. MCP <code>tools/list</code> stays the thin FragGate surface.</li>
      <li><strong>1.6.3</strong> KV-backed API use trackers: <code>GET /v1/uses</code> (alias <code>/v1/stats</code>). Counts host / method / path / op / day. Ring log (~100) has no Authorization, tokens, bodies, or PII. Distinct from product download-trackers and the FragGate ledger. Proxies may set <code>X-Aziel-Runtime-Via</code> or <code>X-Aziel-Runtime-Host</code> (<code>origin</code>, <code>azieleliab.com</code>, <code>godlock.uk</code>, <code>azielcorpuslibrary.net</code>).</li>
      <li><strong>1.6.4</strong> adds PeaceLock (PL-WP-0.1) as a true in-process engine with <code>engine_digest</code>. Public FragGate ops: open, seal, break, show, verify, stamp, upload_envelope. Transcript / motive / counterfactual / waive-duty stay stub. HARD_DUTY refuses a silence/inaction receipt.</li>
      <li><strong>1.6.5</strong> adds AZMail (APP 1.0) as a FragGate-live engine with <code>engine_digest</code>. Public FragGate ops: airlock_classify, scrub, trust_score, mesh_post, mesh_poll, mesh_listen, mesh_enable, mesh_disable, keyword_alert_*. SMTP / deanonymize / harvest stay stub. Mesh default off. <code>mesh_disable</code> is always allowed. Reached only via FragGate — not a side door. Host <code>/runtime</code> proxies the same door.</li>
      <li><strong>1.6.6</strong> adds AZBrowser (AZB-1.0) as a FragGate-live engine with <code>engine_digest</code>. Public FragGate ops: ethical_search, lamb_lens_search, navigate, airlock_ingest, tab_open, tab_list, receipt_list, verify, receipt_verify. Lamb Lens cites; refuses harmful harvest; never invents visit results. <code>navigate</code> is advisory metadata only — no raw HTML. tor_exit / phoenix_wipe / chromium / unrestricted proxy stay stub. MCP <code>tools/list</code> stays the thin FragGate door; <code>fraggate_list</code> / <code>fraggate_call</code> and the Worker UI buttons call the same LIVE_OPS.</li>
      <li><strong>1.6.7</strong> adds AZNet (AZN-WP-0.1) as a separate FragGate-live product with <code>engine_digest</code> (own Worker <code>aznet-download-tracker</code>, own UI). Public FragGate ops: health, pair_status, garden_list, stamp, verify_hash, memorial_list, memorial_append (terminal only), receipt_verify, skill. payload_host / serve_content_for_peer / analytics / ranking / repair_integrity_bypass / interface / lumen / hub stay stub. Garden / stamp / memorial ops require AZBrowser pair_token AND pair_flag (functional order only). Never hosts payloads. StaticClock stamps + TemporalLock-style receipt fields ride on ops.</li>
      <li><strong>1.6.8</strong> adds AZHub and AZInterface as two separate softwares under the same FragGate door (AIH-WP-1.0) with <code>engine_digest</code>. AZHub LIVE_OPS: region_list, place_module, remove_module, tether_declare, tether_cut, tether_list, blank_key_status. AZInterface LIVE_OPS: genesis_status, site_state_get, site_state_set, integrity_check, witness_list, page_cycle_status. Page cycles are pre-locked: OFF / integrity / ON / FULL SHUTDOWN / MEMORIAL. Hub refuses auto-unlock / completeness. Never one combined product. Not nested in AZBrowser or AZNet. scorch_remote / auto_unlock / ranking / completeness_detect stay stub.</li>
      <li><strong>1.6.9</strong> frames AZHub and AZInterface as sibling softwares on the same FragGate door. Catalog one_line / description / skill corrected. Two catalog slugs stay. Architecture unchanged.</li>
      <li><strong>1.6.10</strong> sets AZBrowser one_line to “AZNet is a separate software” and AZNet one_line to “Separate software; functional-order pair”. Same FragGate door. Two catalog slugs stay.</li>
      <li><strong>1.6.11</strong> adds a durable FragGate UI-op alias map: azhub list_modules→region_list, place→place_module; azinterface genesis_boot→genesis_status, hold→page_cycle_status; azbrowser airlock→airlock_ingest, home→health; azmail classify→airlock_classify; aznet doctor→health, pair→pair_status; peacelock doctor→health. Aliases appear in list/describe live_ops and forward to the real engine method. EmbryoLock is a named stub / local-not-hosted registry entry (name only; not a hosted Worker; not a FragGate engine). 33 catalog slugs stay.</li>
      <li><strong>1.6.12</strong> adds <code>GET /v1/software</code> (also <code>GET /v1/fraggate/software</code>) so hubs fetch one sorted catalog on each Software-tab request — Plain A–Z → Gate A–Z → Lock A–Z (Clock ≠ Lock), every product plus EmbryoLock stub. Client update check: <code>GET /v1/update/check?slug=&amp;version=</code> and <code>GET /v1/update/manifest</code> for install.sh / local UIs / mobile. GitHub Action deploys on push to main. MCP pipeline stays list → describe → call. Sibling software under one FragGate door — never separate FragGate engines.</li>
      <li><strong>1.7.10</strong> makes QNM Live Nodes durable: read-only suite-presence is ON by default; <code>GET /v1/mesh</code> never enables; cron (<code>*/2 * * * *</code>) or request-path fans out join/heartbeat for every live Softwares product Worker (<code>node_id</code> <code>{slug}-worker</code>, no <code>|</code>; TTL 5 min). Product Workers proxy <code>/v1/mesh/*</code> via <code>AZIEL_RUNTIME</code>. Not a login mesh. Not Node Gate.</li>
      <li><strong>1.7.9</strong> cross-maps AZCoherence: catalog + engine <code>peers</code> / <code>cross_map</code> (azclce peer scorer, AKM-TRIAD fabric neighbor not merged, AZInterface, Softwares hubs, product Worker URL). azclce reciprocates. Domain stays null (scoring-review placement; same pattern as decisiongate/forgereceipts).</li>
      <li><strong>1.7.8</strong> lands EmbryoLock as a true in-process engine with <code>engine_digest</code>. Vault/Custody isolation label (with ARK). Public FragGate ops: health, skill, doctor, verify_hash, policy, limitation. Wipe / scorch / unlock-after-fail stay stub — Never execute on the public mesh. Catalog surface live-with-local-destructive-boundary. Softwares <code>worker_home</code> <code>https://embryolock-download-tracker.vibelock.workers.dev/</code>. AZChat stays name-only stub.</li>
      <li><strong>1.7.7</strong> lands AZCoherence (AZC-0.1) as a true in-process FragGate Softwares engine with <code>engine_digest</code>. Public FragGate ops: health, skill, doctor, verify, review_triad, alternate_score, coherence_check, neutralize_hallucination. invent_evidence / truth_score / akm_calibrate stay stub. Scoring-review placement (AZ-CLCE adjacent). Not a 34th MASTER-33 isolation software. Not AKM-TRIAD fabric. Product cite <a href="https://github.com/AzielEliab/AZCoherence">github.com/AzielEliab/AZCoherence</a>.</li>
      <li><strong>1.7.6</strong> syncs 4DMap (4DM-WP-1.0) in-process LIVE_OPS with product 0.2.0: pin, span, stack, gap, fork, walk, lens, class, cohort, absence, cap, join, list, example, plus frame_status, axis_describe, walk_trace, card_export, card_import, verify_chain, neighbor_cite. Stubs stay. <code>layer=inspection_frame</code>. Not a sequential gate and not an extra door. Catalog version 0.2.0. <code>engine_digest</code> is the runtime isolate artifact — GitBaby deploys the product Worker.</li>
      <li><strong>1.7.5</strong> Softwares capability wave 1: DecisionGATE / ForgeReceipts / TemporalLock / StaticClock / ChronoLock / TrajectoryLock / SpectralLock get rich health/skill plus domain-true doctor/verify/import_export (or window/gates/schema/targets). Catalog <code>one_line</code> is capability-forward. LIVE_OPS matches engine ops. Checklist <code>docs/audit/SUITE-CAPABILITY-CHECKLIST.md</code>. AKM-TRIAD-1.0 stays LIVE fabric (not Softwares-tab). 4DMap 1.7.4 inspection-frame ops stay. EmbryoLock / AZChat stay stubs.</li>
      <li><strong>1.7.4</strong> enhances 4DMap (4DM-WP-1.0) in-process LIVE_OPS: frame_status, axis_describe, walk_trace, card_export, card_import, verify_chain, neighbor_cite. Stubs stay. <code>layer=inspection_frame</code>. Not a sequential gate and not an extra door. Product 4dmap is still 0.1.0 on main — sync <code>engine_digest</code> after product 0.2.0 deploys.</li>
      <li><strong>1.7.3</strong> aligns audit WARN copy: refuse <code>exist.mcp</code> lists the live MCP tool set and points at <code>POST /mcp tools/list</code>. Public FragGate call stays open; session mutate requires token when configured. Softwares-tab <code>count</code> includes placements (<code>azinterface</code> / <code>decisiongate</code> / <code>forgereceipts</code>); isolation <code>software_count</code> is 33 (<code>domains_are_doors:false</code>). 4DMap catalog copy is inspection frame / not an extra door. OpenAPI lists <code>POST /mcp</code>.</li>
      <li><strong>1.7.2</strong> adds <code>GET /v1/azpipe/arch</code> (POST allowed as the same cite). Returns the locked MASTER-33 AZPIPE arch/strip — same payload FragGate already exposes as <code>pipeline</code> / <code>pipeline_strip</code>. Cite/read only. Not a Softwares-tab door. Not a FragGate slug.</li>
      <li><strong>1.7.1</strong> adds AKM-TRIAD-1.0: Adaptive Knowledge Recollection, Bayesian Calibration &amp; 3-of-4 Triad Selection. ChainLock remains the hash-linked, append-only learn ledger; the adaptive index is derived and rebuildable. Memory APIs behind FragGate. Not a Softwares-tab product. Posterior ≠ truth. No rollback.</li>
      <li><strong>1.7.0</strong> locks MASTER-33: Human → AZInterface → PUBLIC/UI/AGENT/API → FragGate → Lamb Lens → SweepGate → Sentinel → Provenance/Input Packet → ChainLock-IN → DecisionGATE → AZPIPE → Internal Domain Layer → optional ASE → RoseClock (forward-only) → TemporalLock → ChainLock-OUT → ForgeReceipts → Return. FragGate is THE single door. Lamb Lens is fabric after FragGate (not a second door). 11 domains / 33 softwares are isolation labels. AZChat is a name-only stub. RoseClock sequence never decreases. No rollback. Identity Aziel Eliab only.</li>
      <li><strong>1.6.15</strong> locked the suite hop order (SUITE-PIPE-1.6.15; historical, kept). PUBLIC/UI/Agents → FragGate → SweepGate → ChainLock-IN → DecisionGATE → AZPIPE → Domain Doors (4DMap inspection) → TemporalLock → StaticClock → ChainLock-OUT → Response/Receipt. LambGate is not a hop. Illegal reorder is refused.</li>
      <li><strong>1.6.14</strong> adds 4DMap (4DM-WP-1.0) as a true in-process engine with <code>engine_digest</code>. Public FragGate ops (then): health, skill, card_new, card_pin, card_span, card_join, card_walk, card_list, verify_hash. truth_score / lumen_panel / invent_mark / backdate_class stay stub. Four-axis inspection frame T/Δ/Γ/Π after AZPIPE — not a sequential gate and not an extra door. Plain bucket. worker_home <code>https://4dmap-download-tracker.vibelock.workers.dev/</code>. mesh.enabled_default false. qns_cd pointer like peers. FragGate claims cite join types. 34 catalog slugs.</li>
      <li><strong>1.6.13</strong> aligns the suite QNM rollup to <code>QNM-BUILD-1.0</code> (companion to AIH-WP-1.1): <code>GET /v1/mesh</code> / <code>/status</code> expose live/locked/isolated counts only (never enables; views/MCP/downloads do not enter QNM-S). <code>POST /v1/mesh/enable</code> requires a declared bearer. <code>POST /v1/mesh/disable</code> refuses <code>MESH-DISABLE-REFUSED</code>. Keep join/heartbeat/leave/nodes plus optional hash-only broadcast (never a publish path). Read-only suite-presence is ON by default. Public disable of suite-presence is refused. Not a login mesh, not Node Gate/IP panel, not login-recovery, not upload proxy. Full node process is local <code>qnm-node/</code> (boot/chain/apg/bearers/outbox/phoenix/score/memorial/tethers). Anon-broadcast is that process's sibling loopback module only. MCP <code>mesh_*</code> and FragGate <code>slug=mesh</code> share the rollup. Each <code>/v1/software</code> card carries <code>mesh: { path, enabled_default: true, spec, companion, rollup_only, qnm_s: false }</code>. AZMail mesh stays the product-local mail ring. Docs: <code>docs/NODE_MESH.md</code>.</li>
      <li>AZAI in-process is Lamb check only — not the local blend. AZBot is a skill router, not a model. Aziel Digital Library in-process searches a bundled sample MASTER; live D1 stays per-op proxy.</li>
      <li><code>POST /p/{slug}/{op}</code> is a <em>proxy</em>. Proxy without a session receipt is not exec.</li>
      <li>Cloudflare's Worker / Durable Object isolate <em>is</em> the jail. No extra guest isolate is claimed. <code>engine_digest</code> is still required.</li>
      <li>Closest true local blends remain <code>azai serve</code>, <code>forgereceipts ui</code>, <code>azos ui</code>.</li>
      <li>Hosted AZAI is a protocol mirror + Lamb check, <em>not</em> the local blend.</li>
      <li>No counted runtime tarball. CLI is in-repo: <code>node cli/aziel-runtime.mjs</code>.</li>
    </ul>
    <strong>Product honesty banners</strong>
    <ul>
      <li>GodLock and MirageGrid are <em>not</em> VPNs and not anonymity networks. MirageGrid Cap-7 is a mesh-name factory and is not a public ICANN registrar. Cap-7 geo, sticky session, and land rotation are LIVE on the Cap-7 plane, not a public egress IP, not a residential IP, and not AZVPN. ${CAP7_PUBLIC_WORKER_LIVE}</li>
      <li>ForgeReceipts is <em>not</em> legal advice and does not contact courts.</li>
      <li>ZionPattern Solver never claims more than 75% confidence. It does not solve cases.</li>
      <li>VeilLock does <em>not</em> inject into FaceTime or any calling app.</li>
      <li>AZ-CLCE detects inconsistency, not intent. Type D is a label only.</li>
      <li>ChronoLock is advisory only — not a scheduler, not targeting, not virality. 08:30–10:30 local. Distinct from TemporalLock.</li>
      <li>The ARK is <em>not</em> a kernel. Hosted API never unlocks or encrypts with a passphrase and never stores vaults. Sweep is Mode E heuristics only.</li>
      <li>AZAI is a local OpenAI-compatible runtime, not a new foundation model. Hosted /v1 is a protocol mirror + Lamb check, not a provider proxy. Jeeves is not sovereign.</li>
      <li>SpectralLock 0.3.1 hosted overlay is a 256px preview, not a spectrometer, not forensic. Wheel paint is separate from the spectral triad. Inject ON is paint, not pigment recovery. Restore lost pigment is LIVE on FragGate ops pigment and restore-pigment and refuses SL-PIGMENT-GONE when the signal is gone. AMOE is not a live product. Leftover-bytes recover is honest; revision graph is honest; opaque refuse is honest; 7z/HEIC/HEIF stay SLOT; handwriting is ink-scan heuristic not ESDA; never OCR-from-black-box. UV is not a lamp. Balance/lemon/indent never invent marks.</li>
      <li>EmployeeLock is <em>not</em> a court, not UL, not a truth score. Hosted never stores xlsx. Demo rows are format proof, not case facts.</li>
      <li>FoldLock is <em>not</em> zip. Hosted preview is tether-suppression on small UTF-8 text. Ratios are receipts, not trophies.</li>
      <li>WhistleLock is a local vault + dead-man copy. It is <em>not</em> a mailer. Hosted never holds whistle files.</li>
      <li>TrajectoryLock is a research prototype / auditable geometric test. <em>Not</em> a certified forensic instrument. Hosted never stores media. Synthetic examples are not real-case findings.</li>
      <li>Aziel Corpus Library is a public library index + counted PDF/package download. It is <em>not</em> a search engine of private files, not Zenodo, and not a new Lock engine.</li>
      <li>AzielTether is <em>not</em> a VPN. Prefer-central mesh for downloaded Aziel Eliab software; public HTTPS stays mesh-free.</li>
      <li>PeaceLock is chosen silence / chosen inaction as a receipt (PL-WP-0.1). It is <em>not</em> a transcript, not a counterfactual, not a motive score, and not a HARD_DUTY waiver. Hosted never invents speech or stores files.</li>
      <li>AZMail is an anonymous MCP mesh + advisory airlock (APP 1.0) with a user-key mailbox. Scan is LIVE-when-scanner-present. The airgap is present. The mailbox is encrypted-to-user. External SMTP is not end-to-end. Public <code>smtp_send</code> stays refused. It is <em>not</em> a full internet MTA. Mesh default off. Reached only via FragGate. VPN/hop mesh is still not claimed on this public surface. AZMail <code>mesh_*</code> stays product-local; the suite QNM surface is rollup + operator enable, not that ring.</li>
      <li>The suite QNM surface is <code>QNM-BUILD-1.0</code> rollup (live/locked/isolated) plus read-only suite-presence ON by default. It is <em>not</em> a login mesh, not login-recovery, not an IP panel, not AnonBroadcast as a Softwares-tab product, not an upload proxy, not origin-hiding, not QNM-S. OPERATOR-OVERRIDE 2026-09-17 armed <code>node_gate</code> / <code>get_is_node_gate</code>, <code>auto_heal</code>, <code>neighbor_heal</code>, <code>network</code>, and <code>anonymity_network</code> (mode flag only). Public disable of suite-presence is refused. Full node process is local <code>qnm-node/</code>. Anon-broadcast is a local sibling of that process — never a publish path, and not a loopback fence of the mesh. Isolation is single-node security-awareness. Phoenix is a local reboot loop. Open-world awareness binds <code>0.0.0.0</code> (all interfaces). That bind is not a loopback fence, not a Cap-7 public egress IP, and not a replacement for the ICANN internet. <code>forced_loopback</code> and <code>loopback_isolation</code> are not the mesh fence. <code>azieleliab.com</code> hosts published software/runtime only.</li>
      <li>AZBrowser is the Lamb Lens ethical research browser (AZB-1.0). It is <em>not</em> Chromium, not a Tor exit, not an unrestricted proxy, and not surveillance. Lamb Lens cites; refuses harmful harvest; never invents visit results. Reached only via FragGate. AZNet is separate software (same FragGate door) — pairing is order/token only, not a shared Phase-1 UI.</li>
      <li>AZNet is a silent verification side-net (AZN-WP-0.1). It is <em>not</em> a payload host, not a CDN, not analytics, not an integrity-repair bypass. Own Worker / own UI. Garden / stamp / memorial ops require AZBrowser pairing token AND flag (functional order only). Hosted never stores payloads.</li>
      <li>AZHub is a Blank Key / neutral spatial container (AIH-WP-1.0). It does <em>not</em> interpret meaning, does <em>not</em> auto-unlock, and does <em>not</em> fire completeness events. AZInterface is a <em>separate</em> product.</li>
      <li>AZInterface is a custodial operating environment (AIH-WP-1.0). Page cycles are pre-locked: OFF / integrity / ON / FULL SHUTDOWN / MEMORIAL. It is <em>not</em> AZHub. Auto-unlock / ranking / completeness_detect stay stub.</li>
      <li>M.I.A.Lock Doe hits are compatibility leads only — never an ID. Coverage heat is not presence. No live tracking.</li>
      <li>4DMap is a four-axis inspection frame T/Δ/Γ/Π (4DM-WP-1.0). It is <em>not</em> a sequential gate, not a truth score, not a Lumen panel, and not an extra door (<code>domains_are_doors:false</code>). It does not invent marks or backdate class. Inspection frame after AZPIPE. Neighbors TemporalLock / StaticClock / ChronoLock / TrajectoryLock / SpectralLock. FragGate claims cite join types. ChainLock may stamp walks.</li>
    </ul>
  </div>
  </section>
${humanDoorScript()}
${donateFooterHtml()}
</body>
</html>`;
}

function productHumanUseHtml(p, origin) {
  const onDoor = doorOnly(p);
  const runHref = onDoor ? `#fg-door-${p.slug}` : `${origin}/workspace#desk-${p.slug}`;
  const runLabel = onDoor ? "Use on Worker" : "Open local desk";
  return `<p class="doors product-use">
    <a class="cta" href="${escapeHtml(runHref)}">${escapeHtml(runLabel)}</a>
    <a class="cta" href="${escapeHtml(origin)}/workspace#workspace">Open workspace</a>
  </p>
  <p class="hint">${escapeHtml(HUMAN_USE_SENTENCE)} Agents use OpenAPI/MCP. Optional suite pack JSON remains at <a class="secondary" href="${escapeHtml(origin)}/download"><code>/download</code></a>.</p>`;
}

function productPageHtml(p, origin, stats) {
  const u = productUrls(p, origin);
  const title = `${p.name} — ${CATALOG_TITLE}`;
  const description = `${p.name}: ${p.oneLine} Author Aziel Eliab. Apache-2.0.`;
  const person = personJsonLd();
  const ld = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      person,
      {
        "@type": "SoftwareApplication",
        name: p.name,
        description: p.oneLine,
        url: u.catalog_card,
        codeRepository: p.github,
        downloadUrl: u.download,
        author: { "@id": AUTHOR_ID },
        license: "https://www.apache.org/licenses/LICENSE-2.0",
        identifier: u.doi_url || undefined,
        sameAs: [u.worker_home, u.cite, u.download].concat(u.has_llms ? [u.llms] : []).filter(Boolean),
      },
    ],
  });
  return `<!doctype html>
<html lang="en">
<head>
${headMeta(origin, title, description, `/p/${p.slug}`)}
<script type="application/ld+json">${ld}</script>
<style>${PAGE_CSS}${HUMAN_UI_CSS}</style>
</head>
<body>
${brandRow()}
${productHumanUseHtml(p, origin)}
  <p><a href="${origin}/">← ${escapeHtml(PRODUCT_NAME)}</a> · <a href="${origin}/workspace#workspace">Workspace</a></p>
  ${productCardHtml(p, origin, stats)}
  ${workerLaunchHtml(origin, p)}
${humanDoorScript()}
${ecosystemBlockHtml()}
${donateFooterHtml()}
</body>
</html>`;
}

function workerOnlyProductPageHtml(spec, origin) {
  const rec = workerOnlyCiteRecord(spec, origin);
  const title = `${rec.name} — ${CATALOG_TITLE}`;
  const description = `${rec.name}: ${rec.one_line} Author Aziel Eliab. Apache-2.0.`;
  const ld = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      personJsonLd(),
      {
        "@type": "SoftwareApplication",
        name: rec.name,
        description: rec.one_line,
        url: `${origin}/p/${rec.slug}`,
        codeRepository: rec.github,
        downloadUrl: rec.download || undefined,
        author: { "@id": AUTHOR_ID },
        license: "https://www.apache.org/licenses/LICENSE-2.0",
        sameAs: [rec.web_app, rec.worker_home].filter(Boolean),
      },
    ],
  });
  const link = (href, text) => (href ? `<a href="${escapeHtml(href)}">${escapeHtml(text)}</a>` : "");
  const links = [
    link(rec.web_app, "Live app"),
    link(rec.worker_home, "Worker home"),
    link(rec.download, "optional zip"),
    link(rec.github, "GitHub"),
    link(rec.product_catalog, "Worker /v1/software"),
  ].filter(Boolean).join(" · ");
  return `<!doctype html>
<html lang="en">
<head>
${headMeta(origin, title, description, `/p/${rec.slug}`)}
<script type="application/ld+json">${ld}</script>
<style>${PAGE_CSS}${HUMAN_UI_CSS}</style>
</head>
<body>
${brandRow()}
  <p><a href="${origin}/">← ${escapeHtml(PRODUCT_NAME)}</a> · <a href="${origin}/workspace#workspace">Workspace</a></p>
  <article class="card" id="${escapeHtml(rec.slug)}">
    <h2>${escapeHtml(rec.name)} <span class="slug">${escapeHtml(rec.slug)}</span>${rec.version ? ` <span class="slug">${escapeHtml(rec.version)}</span>` : ""}</h2>
    <p class="blurb">${escapeHtml(rec.one_line)}</p>
    ${rec.description && rec.description !== rec.one_line ? `<p>${escapeHtml(rec.description)}</p>` : ""}
    <p class="slug">worker only — FragGate status none</p>
    <p>${links}</p>
    <p class="hint">${escapeHtml(rec.note)}</p>
    <p class="hint">Cite: ${escapeHtml(rec.how_to_cite)}</p>
  </article>
${ecosystemBlockHtml()}
${donateFooterHtml()}
</body>
</html>`;
}

async function loadStatsMap(env, only) {
  const list = only ? [only] : PRODUCTS;
  const entries = await Promise.all(
    list.map(async (p) => {
      try {
        const { res } = await upstreamFetch(env, p, "/stats", {
          method: "GET",
          headers: { accept: "application/json" },
          signal: AbortSignal.timeout(2000),
        });
        if (!res || !res.ok) return [p.slug, null];
        const data = await res.json();
        const downloads = Number(data.downloads ?? data.total);
        const views = Number(data.views);
        return [
          p.slug,
          {
            downloads: Number.isFinite(downloads) ? downloads : null,
            views: Number.isFinite(views) ? views : null,
          },
        ];
      } catch {
        return [p.slug, null];
      }
    }),
  );
  return Object.fromEntries(entries);
}


function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** OpenAPI paths for the AZNews live store (AzNewsStore, Durable Object SQLite). */
function aznewsOpenApiPaths() {
  const q = (name, description, schema = { type: "string" }) => ({ name, in: "query", required: false, description, schema });
  const common = [
    q("via", "Surface label recorded on view receipts."),
    q("dry_run", "true/1: serve the read and mint no view receipt."),
    q("offline", "true: offline view receipt. Requires the runtime token header; refuses AZNEWS-OFFLINE-AUTH-REQUIRED (401) otherwise."),
    q("username", "Offline viewer name (token only). Stored only as vh-<sha256> (namespaced); the name is never written."),
  ];
  const op = (id, summary, extra = []) => ({
    get: { operationId: id, summary, tags: ["aznews"], parameters: [...extra, ...common], responses: { "200": { description: "JSON" }, "401": { description: "offline/username without the runtime token" }, "503": { description: "AZNEWS store not bound" } } },
  });
  const pathParam = (name) => ({ name, in: "path", required: true, schema: { type: "string" } });
  return {
    "/v1/aznews": op("aznews_status", "AZNews status: rolling outlets_live (60-minute window with as_of), live, joined/merged from the pin<->item join check (AZNEWS-JOIN-1.0), lattice_live from the full checkpointed walk (AZNEWS-WALK-1.0), weather_live, sky_live."),
    "/v1/aznews/status": op("aznews_status_alias", "Same as GET /v1/aznews."),
    "/v1/aznews/feed": op("aznews_feed", "Newest stored real headlines (title, outlet, link, published, wording, full_text, image sha256, triad score, reported and event location).", [q("limit", "1-50", { type: "integer" }), q("outlet", "Outlet id filter.")]),
    "/v1/aznews/item/{item_id}": { get: { ...op("aznews_item", "One stored item with its pins and pull receipt.").get, parameters: [pathParam("item_id"), ...common] } },
    "/v1/aznews/link": op("aznews_news_pin", "4DMap joined path item -> pins (FragGate 4dmap news_pin). Pins are minted at pull time; nothing is invented.", [q("item_id", "n-... id"), q("url", "Article URL (canonicalized).")]),
    "/v1/aznews/open/{pin_id}": { get: { ...op("aznews_news_open", "4DMap joined path pin -> item (FragGate 4dmap news_open), with the link check.").get, parameters: [pathParam("pin_id"), ...common] } },
    "/v1/aznews/pins": op("aznews_pins", "Colored pins (newest 200), last10 with ?pin= permalinks, color key, AZNEWS-MATCH-1.0 rule.", [q("type", "pin_type filter"), q("era", "Year; pins within ±3 years of the event date.", { type: "integer" })]),
    "/v1/aznews/pin/{pin_id}": { get: { ...op("aznews_pin", "One pin with its report (FragGate 4dmap news_pin_open).").get, parameters: [pathParam("pin_id"), ...common] } },
    "/v1/aznews/weather": op("aznews_weather", "Open-Meteo current conditions for 30 anchors (every continent and ocean) with severe flags and attribution."),
    "/v1/aznews/sky": op("aznews_sky", "Computed sky: tropical sign and IAU constellation, moon phase by illumination and trend, seasons per hemisphere, visible constellations."),
    "/v1/aznews/receipts": op("aznews_receipts", "Newest pull and view receipts.", [q("limit", "1-50", { type: "integer" })]),
    "/v1/aznews/verify": op("aznews_verify", "Advance the full checkpointed lattice walk from genesis (bounded: at most 600 rows per step, steps 1-3) and run the join check. dry_run persists nothing.", [q("steps", "1-3", { type: "integer" }), q("limit", "tail window rows, 2-300", { type: "integer" })]),
    "/v1/aznews/sources": op("aznews_sources", "The 50 configured outlets with wiring, last fetch status and rolling liveness."),
    "/v1/aznews/globe": op("aznews_globe", "One combined read for the /aznews globe page."),
    "/v1/aznews/events": op("aznews_events", "AZNEWS-DAILY-1.0 classified events, sorted at read time.", [q("sort", "date or impact"), q("min_impact", "1-5", { type: "integer" }), q("max_impact", "1-5", { type: "integer" }), q("origin", "live or backfill"), q("category", "Pattern Mesh domain code"), q("issue_id", "Current issue id"), q("week", "0 live, k>=1 backfill", { type: "integer" }), q("from", "YYYY-MM-DD lower bound"), q("limit", "1-100", { type: "integer" })]),
    "/v1/aznews/backfill": op("aznews_backfill", "AZNEWS-DAILY-1.0 backwards weekly cursor and coverage_gaps."),
    "/v1/aznews/issues": op("aznews_issues", "AZNEWS-DAILY-1.0 current-issues registry.", [q("limit", "1-50", { type: "integer" })]),
    "/v1/4dmap/cross-lattice": op("fourdmap_cross_lattice", "Read-only 4DM-CROSS-LATTICE-V1 export from the 4dmap-v1 store so standalone 4dmap can pull verified points."),
    "/v1/aznews/ledger": op("aznews_ledger", "AZRT-STORE-SHARD-1.0 / AZRT-STORE-CHECKPOINT-1.0: total ledger rows, head rows, sealed segments, signed checkpoint tip, walk."),
    "/v1/aznews/checkpoints": op("aznews_checkpoints", "Signed, chained checkpoints (every 1000 rows) after ?after=n.", [q("after", "Last checkpoint n you hold.", { type: "integer" })]),
    "/v1/4dmap/ledger": op("fourdmap_ledger", "Same ledger report for the 4dmap-v1 store."),
    "/v1/aznews/rows": op("aznews_rows", "OFFLINE-RECORDS-1.0: raw AZNews ledger rows, one page. Read-only, mints nothing; for the offline records export (aziel-records pull). Full pages wholly below checkpoint_tip_seq are edge-cached (immutable); other pages no-store. Light per-client limit on uncached pages (429 STORE-ROWS-RATE-LIMIT with Retry-After).", [q("from", "First seq, >= 1 (default 1).", { type: "integer", minimum: 1, default: 1 }), q("limit", "Rows per page, 1-500 (default 200).", { type: "integer", minimum: 1, maximum: 500, default: 200 })]),
    "/v1/4dmap/rows": op("fourdmap_rows", "OFFLINE-RECORDS-1.0: raw 4DMap ledger rows, same paging and caching as /v1/aznews/rows. Raw rows include retracted pins and their retraction rows (hidden by default on /v1/4dmap/pins); ?marks=1 adds per-row view marks (never cached).", [q("from", "First seq, >= 1 (default 1).", { type: "integer", minimum: 1, default: 1 }), q("limit", "Rows per page, 1-500 (default 200).", { type: "integer", minimum: 1, maximum: 500, default: 200 }), q("marks", "1 = add marks[] for retracted (hidden) pins and retraction rows.", { type: "string", enum: ["0", "1"] })]),
    "/.well-known/azrt-keys.json": { get: { operationId: "azrt_keys", summary: "AZRT-KEYS-1.0: every public key the records are checked against (receipt key current/pinned/retired epochs, witness and auditor keys with epochs, slot-2 witness key). Public keys only.", tags: ["runtime"], responses: { "200": { description: "JSON" } } } },
    "/v1/keys": { get: { operationId: "azrt_keys_alias", summary: "Same as GET /.well-known/azrt-keys.json.", tags: ["runtime"], responses: { "200": { description: "JSON" } } } },
    "/v1/4dmap/checkpoints": op("fourdmap_checkpoints", "Signed checkpoints for the 4dmap-v1 store after ?after=n.", [q("after", "Last checkpoint n you hold.", { type: "integer" })]),
    "/v1/4dmap/pins": { get: { operationId: "fourdmap_store_pins", summary: "Standalone 4DMap pins (4DMAP-STORE-1.0, own SQLite object 4dmap-v1, dual lattice): corpus layer (Aziel Corpus /api/events) and reference layer (GeoNames capitals and cities >= 1M). No AZNews needed.", tags: ["4dmap"], parameters: [{ name: "layers", in: "query", required: false, description: "corpus,reference", schema: { type: "string" } }, { name: "limit", in: "query", required: false, schema: { type: "integer" } }, { name: "include_retracted", in: "query", required: false, description: "1 = also list retracted pins (geoparser_junk, duplicate_in_document) with their reason; they stay on the lattice", schema: { type: "string" } }, { name: "links", in: "query", required: false, description: "1 = include the newest 4DMAP-LINK-1.0 links (news x corpus correspondence black/white, news x reference place)", schema: { type: "string" } }], responses: { "200": { description: "pins, last10, colors, layers, retracted, links, lattice_live" } } } },
    "/v1/lockstep": { get: { operationId: "lockstep_contract", summary: "AZ-LOCKSTEP-1.0 contract: locks, flags, doors, chains, mesh, feature union and design-token hashes that AZInterface and AZ-OS pin and verify (states agree / drift / absent; flags show only on agree + contract + leg proof).", tags: ["runtime"], responses: { "200": { description: "lockstep contract JSON with contract_sha256" } } } },
    "/design/tokens.json": { get: { operationId: "design_tokens_json", summary: "Shared design tokens (single source for all three legs).", tags: ["runtime"], responses: { "200": { description: "tokens JSON" } } } },
    "/design/tokens.css": { get: { operationId: "design_tokens_css", summary: "Shared design tokens as CSS custom properties.", tags: ["runtime"], responses: { "200": { description: "text/css" } } } },
    "/aznews": { get: { operationId: "aznews_page", summary: "AZNews + 4DMap globe page (HTML).", tags: ["aznews"], responses: { "200": { description: "text/html" } } } },
    // AGENT-SUBNET-1.0 (additive): agent subnet on the mesh door. Writes are signed statements; see docs/designs/AGENT-SUBNET-1.0.md.
    "/agents": { get: { operationId: "agents_page", summary: "Agent subnet receipts viewer (HTML). Public counts; signed-statement scoped rows.", tags: ["mesh"], responses: { "200": { description: "text/html" } } } },
    "/v1/mesh/agents": op("mesh_agents_status", "AGENT-SUBNET-1.0 status: honest flags (live false), counts, carriers, limits, chain tip."),
    "/v1/mesh/agents/directory": op("mesh_agents_directory", "Discoverable agents only (id, public keys, caps). Owners never listed.", [q("agent_id", "Exact agent handle lookup.", { type: "string" })]),
    "/v1/mesh/agents/challenge": op("mesh_agents_challenge", "Single-use relay challenge (2-minute expiry, HMAC-bound to one scope and one subject key) for a signed agent-view statement.", [q("scope", "agent or owner.", { type: "string" }), q("subject_public_key", "The Ed25519 public key that will sign the view.", { type: "string" })]),
    "/v1/mesh/agents/receipts": { get: { operationId: "mesh_agents_receipts_public", summary: "Public agentcomms view: hourly snapshot, counts bucketed to tens (under 10 shows <10), and that hour's tip. No rows.", tags: ["mesh"], responses: { "200": { description: "JSON" } } }, post: { operationId: "mesh_agents_receipts_scoped", summary: "Signed agent-view statement: only rows that involve the proved agent or owner.", tags: ["mesh"], requestBody: { content: { "application/json": { schema: { type: "object" } } } }, responses: { "200": { description: "JSON" }, "403": { description: "AGENT-CHALLENGE / AGENT-SIG-INVALID" } } } },
    ...Object.fromEntries(["register", "grant", "revoke", "retire", "send", "pull", "ack"].map((v) => ["/v1/mesh/agents/" + v, { post: { operationId: "mesh_agents_" + v, summary: "AGENT-SUBNET-1.0 signed agent-" + v + " statement (mesh op agent-" + v + "; FragGate admission). Refusals are sealed (AGENT-*).", tags: ["mesh"], requestBody: { content: { "application/json": { schema: { type: "object" } } } }, responses: { "200": { description: "JSON with receipt" }, "4XX": { description: "AGENT-* refusal with refusal_receipt" } } } }])),
  };
}

function staticPaths(origin, env = {}) {
  const paths = {
    ...runtimeStaticPaths(),
    ...aznewsOpenApiPaths(),
    ...latticeRemoteOpenApiPaths(),
    "/v1/azai/lattice": {
      get: {
        operationId: "azai_lattice_review",
        summary: "AZAI read-only review of the whole ChainLock lattice: per-chain tips, verify breaks, duplicate stamp/primary/secondary/fork counts, and a cross-chain duplicate check. ?legs=1 adds cross_leg: AZ-OS and AZInterface stored tether tips compared per chain (match/behind/fork/absent). 0 writes; sealed not signed; does not authorize any action. Not an MCP tool.",
        tags: ["runtime"],
        responses: { "200": { description: "review" }, "503": { description: "AZAI-LATTICE-UNAVAILABLE (fail closed)" } },
      },
    },
    "/v1/health": {
      get: {
        operationId: "catalog_health",
        summary: "Liveness. Lists session, pull, proxy, and cite endpoints. Version/role match /v1/ready.",
        tags: ["runtime"],
        responses: { "200": { description: "ok" } },
      },
      head: {
        operationId: "catalog_health_head",
        summary: "HEAD of /v1/health. X-Aziel-Runtime-Version / Role.",
        tags: ["runtime"],
        responses: { "200": { description: "headers only" } },
      },
    },
    "/v1/anchor": {
      get: {
        operationId: "anchor_verify",
        summary:
          "Read-only witness verify. ok is true and code is ANCHOR-OK only when every gate passes. blocking lists every failing gate in precedence order (slot-1, build witness, quorum, auditor), or []. Per-head matches use HEAD-MATCH, not ANCHOR-OK. A pending build is 503 with Retry-After; blocking can also include ANCHOR-AUDIT-FAIL. That window does not stay 409 ANCHOR-AUDIT-FAIL. After it, a mismatch or an audit fail is 409.",
        tags: ["runtime"],
        responses: {
          "200": { description: "Every gate passed. code ANCHOR-OK. blocking []. Nested head matches are HEAD-MATCH." },
          "503": { description: "BUILD-WITNESS-PENDING plus Retry-After. blocking lists pending and any later failing gates, including ANCHOR-AUDIT-FAIL. Not a pass." },
          "409": { description: "First failing gate is a mismatch or ANCHOR-AUDIT-FAIL. blocking lists every failing gate. code is blocking[0]." },
        },
      },
      head: {
        operationId: "anchor_verify_head",
        summary: "HEAD of GET /v1/anchor. Same status as GET.",
        tags: ["runtime"],
        responses: { "200": { description: "headers only" }, "503": { description: "pending" }, "409": { description: "not ok" } },
      },
    },
    "/v1/anchor/status": {
      get: {
        operationId: "anchor_status",
        summary: "Alias of GET /v1/anchor. Same body, including blocking and HEAD-MATCH on nested head checks.",
        tags: ["runtime"],
        responses: { "200": { description: "same body" }, "503": { description: "pending" }, "409": { description: "not ok" } },
      },
    },
    "/v1/anchor/verify": {
      get: {
        operationId: "anchor_verify_alias",
        summary: "Alias of GET /v1/anchor. Same body, including blocking and HEAD-MATCH on nested head checks.",
        tags: ["runtime"],
        responses: { "200": { description: "same body" }, "503": { description: "pending" }, "409": { description: "not ok" } },
      },
    },
    "/v1/catalog.json": {
      get: {
        operationId: "catalog_list",
        summary:
          "Machine-readable catalog. products[] are Software engines (slug, worker, github — hubs fetch these). extras[] / fraggate is the FragGate registry card (github.com/AzielEliab/fraggate; worker fraggate-download-tracker is the separate human UI + counted download). Each product includes door, fraggate_live, fraggate_ops, fraggate_call. Authoritative hub tab list is GET /v1/software (Plain→Gate→Lock; EmbryoLock live-with-local-destructive-boundary; AZChat LIVE+bound).",
        tags: ["runtime"],
        responses: { "200": { description: "Product catalog JSON" } },
      },
    },
    "/v1/software": {
      get: {
        operationId: "software_catalog",
        summary:
          "First call: Softwares catalog. Pick a slug, then POST /v1/fraggate/call. library_lookup searches library papers and cites. FragGate stays the single exec door. Authoritative live software catalog for hubs and clients. Every product including AZChat LIVE+bound. EmbryoLock is live-with-local-destructive-boundary (worker_home embryolock-download-tracker). Whitestone is a live Worker-only placement (FragGate status none; Case Mode is a product feature; https://whitestone.vibelock.workers.dev/). Sort: Plain A–Z → Gate A–Z → Lock A–Z (Clock ≠ Lock). Sibling software under one FragGate door. Softwares-tab count includes placements (azinterface / decisiongate / forgereceipts / azcoherence / zkattest / mmconsensus / toolbench / azvpn / azconsequence / azcontinuum / whitestone); isolation domain software_count is 33 (domains_are_doors:false). website_designs names mesh-resident azcorpus + azlibrary (downloadable to nodes; azlibrary upload is API token only). Hubs (azieleliab.com, azielcorpuslibrary.net, godlock.uk) fetch this on each Software-tab request. Default application/json. Accept: text/html returns a crawl HTML shell (unique title/description + JSON-LD) without changing the Worker homepage UI.",
        tags: ["software"],
        responses: { "200": { description: "Sorted software[] plus count_note, isolation_software_count, tab_placement_slugs, domains (domains_are_doors:false), website_designs (azcorpus + azlibrary)" } },
      },
      head: {
        operationId: "software_catalog_head",
        summary: "HEAD of /v1/software.",
        tags: ["software"],
        responses: { "200": { description: "headers only" } },
      },
    },
    "/v1/fraggate/software": {
      get: {
        operationId: "fraggate_software",
        summary: "FragGate-path mirror of GET /v1/software. Same JSON plus mirror_of.",
        tags: ["fraggate", "software"],
        responses: { "200": { description: "Software catalog JSON" } },
      },
    },
    "/v1/update/check": {
      get: {
        operationId: "update_check",
        summary:
          "Client update check for install.sh, local UIs, and mobile. Query slug is required (product or aziel-runtime) plus optional version (installed). Bare GET without slug is not a check. Returns {slug, current, latest, update_available, download_url, notes}.",
        tags: ["software"],
        parameters: [
          { name: "slug", in: "query", required: true, schema: { type: "string" }, description: "Product slug or aziel-runtime. Required." },
          { name: "version", in: "query", required: false, schema: { type: "string" }, description: "Installed version" },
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
        operationId: "update_manifest",
        summary: "Latest version list for every product including AZChat LIVE+bound and aziel-runtime. For install.sh / local UI / mobile.",
        tags: ["software"],
        responses: { "200": { description: "Latest versions JSON" } },
      },
    },
    "/workspace": {
      get: {
        operationId: "catalog_workspace",
        summary:
          "Human workspace HTML: operator panel, dashboard, FragGate console, mesh panel. Same FragGate door as MCP. Not a second exec path.",
        tags: ["catalog"],
        responses: { "200": { description: "Workspace HTML" } },
      },
    },
    "/operator": {
      get: {
        operationId: "operator_ui",
        summary: "AZOS and runtime operator UI. Plain buttons and text inputs. Receipts show present, chained, or missing.",
        tags: ["catalog"],
        responses: { "200": { description: "Operator HTML" } },
      },
      post: {
        operationId: "operator_act",
        summary: "Run one operator action through the same in-process doors. Receipt body stays sealed.",
        tags: ["catalog"],
        responses: { "200": { description: "Operator HTML with receipt status" } },
      },
    },
    "/download": {
      get: {
        operationId: "suite_download",
        summary:
          "One-click suite pack JSON. REAL: Softwares catalog, FragGate registry summary, FoldLock tip cite, mesh/nine-laws/VPN cites, About Aziel. SLOT: Worker wasm, WireGuard/OpenVPN/L3, qnm-node bytes. Counted when USES is bound. Not . Not exec.",
        tags: ["software"],
        responses: { "200": { description: "Suite pack JSON attachment" } },
      },
    },
    "/v1/download": {
      get: {
        operationId: "suite_download_v1",
        summary: "Alias of GET /download (suite pack JSON).",
        tags: ["software"],
        responses: { "200": { description: "Suite pack JSON attachment" } },
      },
    },
    "/v1/suite/download": {
      get: {
        operationId: "suite_download_machine",
        summary: "Machine alias of GET /download (suite pack JSON).",
        tags: ["software"],
        responses: { "200": { description: "Suite pack JSON attachment" } },
      },
    },
    "/about": {
      get: {
        operationId: "catalog_about",
        summary: rewriteLiveCallingDisplay(
          "What Aziel Runtime is — node-meshed MCP Softwares suite.",
          resolveCallingName(env),
        ),
        tags: ["catalog"],
        responses: { "200": { description: "About HTML" } },
      },
    },
    "/software": {
      get: {
        operationId: "catalog_software_pretty",
        summary:
          "Softwares HTML pretty path. Same catalog as GET /v1/software. Programs still use JSON at /v1/software. Cap-7 is not ICANN. Paid satellite stays HELD.",
        tags: ["catalog"],
        responses: { "200": { description: "Softwares HTML" } },
      },
    },
    "/aziel": {
      get: {
        operationId: "catalog_aziel_handles",
        summary:
          `Aziel handles tab. Same public doors as azieleliab.com/doors. Official Aziel sites: ${FURNACE_NAME} (${FURNACE_HOME} and ${FURNACE_AZIEL}) and ${UNSEAL_NAME} (${UNSEAL_HOME} and ${UNSEAL_AZIEL}, HTTP ${UNSEAL_AZIEL_HTTP}). He Didn't Jump and ${UNSEAL_NAME} are handles, not Live Nodes. ${FURNACE_NAME} is not a Live Node. Cap-7 is not ICANN. Paid satellite stays HELD. decryption_complete stays false. Not LIVE until Dual CLEAR, Aziel merge OK, and Cos.`,
        tags: ["catalog"],
        responses: { "200": { description: "HTML, or JSON when format=json" } },
      },
    },
    "/v1/about": {
      get: {
        operationId: "catalog_about_v1",
        summary: "Alias of /about.",
        tags: ["catalog"],
        responses: { "200": { description: "About HTML" } },
      },
    },
    "/cite.json": {
      get: {
        operationId: "catalog_cite",
        summary:
          "How to cite Aziel Eliab software and the Digital Library. Aka Aziel Elroi Eliab. No invented DOIs. Cites COLD-MULTI-SHELF-1.0 / corpus#96 shelves honesty. Person @id + site coverage + sameAs/socials (hubs + GitHub + Glama + @AzielEliab). Locked What Aziel Eliab does / why. Softwares SSoT GET /v1/software.",
        tags: ["catalog"],
        responses: { "200": { description: "Citation JSON" } },
      },
    },
    "/person.jsonld": {
      get: {
        operationId: "catalog_person_jsonld",
        summary:
          "Machine Person JSON-LD for Google AI / LLM profile. @id https://www.azieleliab.com/#aziel. Roles: researcher, digital rights activist, software developer/designer, author, philosopher. sameAs/socials: hubs + GitHub + Glama + @AzielEliab. Locked What Aziel Eliab does / why. Machine 15:20 disambiguation. No visible HTML chrome. No legal name / home.",
        tags: ["catalog"],
        responses: { "200": { description: "application/ld+json Person" } },
      },
    },
    "/who-is": {
      get: {
        operationId: "catalog_who_is",
        summary:
          "Machine who-is text for Aziel Eliab. Same Person @id. Site coverage + sameAs/socials (hubs + GitHub + Glama + @AzielEliab). Locked What Aziel Eliab does / why. Softwares SSoT. Machine 15:20 disambiguation. Alias /who-is-aziel-eliab.txt. Not an HTML page.",
        tags: ["catalog"],
        responses: { "200": { description: "text/plain who-is" } },
      },
    },
    "/who-is-aziel-eliab.txt": {
      get: {
        operationId: "catalog_who_is_txt",
        summary: "Alias of /who-is.",
        tags: ["catalog"],
        responses: { "200": { description: "text/plain who-is" } },
      },
    },
    "/runtime/identity.jsonld": {
      get: {
        operationId: "catalog_runtime_identity",
        summary:
          "Machine Person JSON-LD. @id https://www.azieleliab.com/#aziel. sameAs is the official sister lattice plus /runtime/ self. Tip hold is shape_checked when GIT_SHA and the version id both match the expected shapes. That is not a served-catalog comparison. No new tip. No IndexNow, DNS, or Search Console. No visible HTML.",
        tags: ["catalog"],
        responses: { "200": { description: "application/ld+json Person" } },
      },
    },
    "/identity.jsonld": {
      get: {
        operationId: "catalog_runtime_identity_hub",
        summary:
          "Same Person as /runtime/identity.jsonld. Hub /runtime/identity.jsonld strips one prefix onto this path.",
        tags: ["catalog"],
        responses: { "200": { description: "application/ld+json Person" } },
      },
    },
    "/runtime/graph.jsonld": {
      get: {
        operationId: "catalog_runtime_graph",
        summary:
          "Machine @graph for the same Person @id and sister lattice. Tip hold is shape_checked when GIT_SHA and the version id both match the expected shapes. That is not a served-catalog comparison. No visible HTML.",
        tags: ["catalog"],
        responses: { "200": { description: "application/ld+json graph" } },
      },
    },
    "/graph.jsonld": {
      get: {
        operationId: "catalog_runtime_graph_hub",
        summary: "Same graph as /runtime/graph.jsonld. Hub /runtime/graph.jsonld strips one prefix onto this path.",
        tags: ["catalog"],
        responses: { "200": { description: "application/ld+json graph" } },
      },
    },
    "/.well-known/person.jsonld": {
      get: {
        operationId: "catalog_well_known_person",
        summary: "Alias of /runtime/identity.jsonld. Person @id https://www.azieleliab.com/#aziel.",
        tags: ["catalog"],
        responses: { "200": { description: "application/ld+json Person" } },
      },
    },
    "/shelves": {
      get: {
        operationId: "catalog_shelves",
        summary:
          "COLD-MULTI-SHELF-1.0 registry cite matching live corpus /shelves (corpus#96). Plane A = 5 published surfaces / 2 family radii / 1 independent live. Plane B Codeberg + archive.org hash-verify PASS still SLOT (https://archive.org/details/aziel-lockset-tip + https://archive.org/details/aziel-lockset-tip_202609, same blast_radius, pack b549362c…); Framagit URL null (third ALL-TARGETS) Zenodo tip-pack SLOT (zenodo_live:false; CNS-ZENODO-NOT-LIVE); doi null. Plane C USB SLOT until CNS-OPERATOR-ATTEST. ORIGIN-CUTOVER-1.0 serves AZNet (sidenet is not a separate brand; L0 unbroken). Home-origin / mini-PC path is SLOT (no DNS rent, no live DNS change, not deposited). Phoenix is local wait (REHEAL-1.0). Live CF hubs unchanged. Linked fields: redline.spec REDLINE-2026-09-14, Cap-7 design_of hub_designs + resolves_to_hub false (AZ domains resolve via hub HTTPS), attack-sim refuse pointer scripts/verify-redline.mjs. Runtime Worker is the same Plane A tunnel.",
        tags: ["catalog"],
        responses: { "200": { description: "COLD-MULTI-SHELF registry JSON" } },
      },
      head: {
        operationId: "catalog_shelves_head",
        summary: "HEAD of /shelves.",
        tags: ["catalog"],
        responses: { "200": { description: "headers only" } },
      },
    },
    "/cold-copy": {
      get: {
        operationId: "catalog_cold_copy",
        summary: "Alias of GET /shelves.",
        tags: ["catalog"],
        responses: { "200": { description: "COLD-MULTI-SHELF registry JSON" } },
      },
    },
    "/v1/shelves": {
      get: {
        operationId: "catalog_shelves_v1",
        summary: "Machine alias of GET /shelves (COLD-MULTI-SHELF-1.0).",
        tags: ["catalog"],
        responses: { "200": { description: "COLD-MULTI-SHELF registry JSON" } },
      },
    },
    "/v1/cold-copy": {
      get: {
        operationId: "catalog_cold_copy_v1",
        summary: "Alias of GET /shelves.",
        tags: ["catalog"],
        responses: { "200": { description: "COLD-MULTI-SHELF registry JSON" } },
      },
    },
    "/survival": {
      get: {
        operationId: "catalog_ban_survival",
        summary:
          "BAN-SURVIVAL-1.0 three-layer map plus SPORE-1.0 last-resort failsafe (pause / preserve / wait / physical-wipe-only). Live multi-front ↔ cold shelves stay intact; live-node API SLOT; Cap-7 factory duplication cite LIVE (standard internet does not reach Cap-7) + AZNet verify LIVE. SPORE does not replace shelves. Client door list = LIVE doors only. Not a second FragGate door.",
        tags: ["catalog"],
        responses: { "200": { description: "BAN-SURVIVAL failover JSON" } },
      },
      head: {
        operationId: "catalog_ban_survival_head",
        summary: "HEAD of /survival.",
        tags: ["catalog"],
        responses: { "200": { description: "headers only" } },
      },
    },
    "/v1/survival": {
      get: {
        operationId: "catalog_ban_survival_v1",
        summary: "Machine alias of GET /survival (BAN-SURVIVAL-1.0).",
        tags: ["catalog"],
        responses: { "200": { description: "BAN-SURVIVAL failover JSON" } },
      },
    },
    "/doors": {
      get: {
        operationId: "catalog_ban_survival_doors",
        summary:
          "BAN-SURVIVAL-1.0 map (same fields as GET /survival) plus ecosystem_doors: the ten canonical public sister hosts. Not live_doors. Not a second FragGate door. MirageGrid public_icann false. Trades Runtime pilot_started, live_backends, and field_claim stay false.",
        tags: ["catalog"],
        responses: { "200": { description: "BAN-SURVIVAL failover JSON" } },
      },
    },
    "/failover": {
      get: {
        operationId: "catalog_ban_survival_failover",
        summary: "Alias of GET /survival.",
        tags: ["catalog"],
        responses: { "200": { description: "BAN-SURVIVAL failover JSON" } },
      },
    },
    "/platforms": {
      get: {
        operationId: "catalog_ban_platforms",
        summary:
          "BAN-PLATFORMS-1.0. Windows, Mac, Linux, Android, and iPhone are LIVE via browser / PWA / download / MCP. native_app_store false. Do not mark any of these five as SLOT.",
        tags: ["catalog"],
        responses: { "200": { description: "Platform reachability JSON" } },
      },
    },
    "/v1/platforms": {
      get: {
        operationId: "catalog_ban_platforms_v1",
        summary: "Machine alias of GET /platforms.",
        tags: ["catalog"],
        responses: { "200": { description: "Platform reachability JSON" } },
      },
    },
    "/llms.txt": {
      get: {
        operationId: "catalog_llms",
        summary: "Plain-text catalog + citation rules for Aziel Eliab and the Digital Library.",
        tags: ["catalog"],
        responses: { "200": { description: "text/plain catalog" } },
      },
    },
    "/ai.txt": {
      get: {
        operationId: "catalog_ai_txt",
        summary: "Alias of /llms.txt.",
        tags: ["catalog"],
        responses: { "200": { description: "text/plain catalog" } },
      },
    },
    "/robots.txt": {
      get: {
        operationId: "catalog_robots",
        summary: "Allow / for Google and major AI bots. Sitemap index + hub/product sitemaps. No GPTBot Disallow.",
        tags: ["catalog"],
        responses: { "200": { description: "robots.txt" } },
      },
    },
    "/sitemap.xml": {
      get: {
        operationId: "catalog_sitemap",
        summary: "Indexable sitemap of catalog, OpenAPI, product cards, health, GitHub.",
        tags: ["catalog"],
        responses: { "200": { description: "sitemap.xml" } },
      },
    },
    "/rss.xml": {
      get: {
        operationId: "catalog_rss",
        summary: "RSS 2.0 at the public origin. GitHub release, Softwares catalog date, and RIB notes that record a date. GET /feed.xml is a 301 to that document.",
        tags: ["catalog"],
        responses: { "200": { description: "application/rss+xml" } },
      },
    },
    "/atom.xml": {
      get: {
        operationId: "catalog_atom",
        summary: "Atom 1.0 mirror of /rss.xml at the public origin. Same items, titles, links, and dates.",
        tags: ["catalog"],
        responses: { "200": { description: "application/atom+xml" } },
      },
    },
    "/feed.json": {
      get: {
        operationId: "catalog_feed_json",
        summary: "JSON Feed 1.1 mirror of /rss.xml at the public origin. Same items, titles, links, and dates.",
        tags: ["catalog"],
        responses: { "200": { description: "application/feed+json" } },
      },
    },
    "/llms-full.txt": {
      get: {
        operationId: "catalog_llms_full",
        summary: "Copies of /llms.txt, /v1/skill, and /v1/runtime.json, in that order.",
        tags: ["catalog"],
        responses: { "200": { description: "text/plain" } },
      },
    },
    "/CITATION.cff": {
      get: {
        operationId: "catalog_citation_cff",
        summary: "Citation File Format for Aziel Runtime. Author Aziel Eliab. Website https://www.azieleliab.com/#aziel.",
        tags: ["catalog"],
        responses: { "200": { description: "text/yaml" } },
      },
    },
    "/.well-known/tdmrep.json": {
      get: {
        operationId: "catalog_tdmrep",
        summary: "TDM Reservation Protocol. location / with tdm-reservation 0.",
        tags: ["catalog"],
        responses: { "200": { description: "application/tdmrep+json" } },
      },
    },
    "/sitemap-index.xml": {
      get: {
        operationId: "catalog_sitemap_index",
        summary:
          "Sitemap index: this catalog sitemap plus live Aziel Digital Library, godlock.uk, He Didn't Jump sister archive, The Furnace Isn't Free, TimeToUnsealTheBook, and product Worker sitemaps.",
        tags: ["catalog"],
        responses: { "200": { description: "sitemapindex.xml" } },
      },
    },
    ...helpOpenApiPaths(),
    "/security-controls": {
      get: {
        operationId: "security_controls",
        summary:
          "Public security-controls document. Four-state matrix for LeashKit findings plus server-side enforcement evidence. Read-only.",
        tags: ["catalog"],
        responses: { "200": { description: "text/plain security controls" } },
      },
    },
  };
  return paths;
}

function rewriteLivePaths(spec, product) {
  const out = {};
  const src = spec && spec.paths;
  if (!src || typeof src !== "object") return out;
  for (const [path, item] of Object.entries(src)) {
    const m = path.match(/^\/v1\/([^/]+)$/);
    if (!m) continue;
    const op = m[1];
    if (op === "health") continue;
    const prefixed = `/p/${product.slug}/${op}`;
    const copy = JSON.parse(JSON.stringify(item));
    for (const method of Object.keys(copy)) {
      const opObj = copy[method];
      if (opObj && typeof opObj === "object") {
        opObj.operationId = `${product.slug}_${op}`;
        opObj.tags = [product.slug];
        const extra = workerUrl(product, op)
          ? `Proxies to ${workerUrl(product, op)}.`
          : "In-runtime engine. POST /p/{slug}/{op} is still proxy-not-exec. Use POST /v1/fraggate/call.";
        opObj.description = [opObj.description || opObj.summary || "", product.banner || "", extra]
          .filter(Boolean)
          .join("\n\n");
      }
    }
    out[prefixed] = copy;
  }
  return out;
}

function catalogProxyPaths() {
  const out = {};
  for (const p of PRODUCTS) {
    for (const op of p.ops || []) {
      const name = op.op;
      if (!name) continue;
      const path = `/p/${p.slug}/${name}`;
      const method = String(op.method || "POST").toLowerCase() === "get" ? "get" : "post";
      if (!out[path]) out[path] = {};
      out[path][method] = {
        operationId: `${p.slug}_${String(name).replace(/-/g, "_")}`,
        summary: op.summary || `${p.name} ${name} (proxy)`,
        description: `PROXY path only — not exec. Agents use POST /v1/fraggate/call with { slug: "${p.slug}", op: "${name}" }. ${p.banner || ""}`,
        tags: [p.slug, "proxy"],
        responses: {
          "200": { description: "Proxy response. Not a FragGate receipt unless the caller used /v1/fraggate/call." },
        },
      };
    }
  }
  return out;
}

async function combinedOpenApi(request, env) {
  const origin = originOf(request);
  const refusalDocs = await import("./refusal-doors.js");
  const coverageDocs = await import("./anchor-coverage.js");
  const paths = { ...staticPaths(origin, env), ...catalogProxyPaths(), ...refusalDocs.refusalOpenApiPaths(), ...coverageDocs.coverageOpenApiPaths() };
  return {
    openapi: "3.1.0",
    info: {
      title: resolveCallingName(env).calling_name,
      version: RUNTIME_VERSION,
      summary: rewriteLiveCallingDisplay(RUNTIME_ONE_LINE, resolveCallingName(env)),
      description:
        rewriteLiveCallingDisplay(RUNTIME_ABSTRACT, resolveCallingName(env)) +
        " FragGate is THE single public executable door (list → describe → call). Softwares catalog Plain→Gate→Lock; hubs refresh from GET /v1/software. " +
        HUMAN_DUAL_SURFACE +
        " Catalog names mesh-resident website designs azcorpus + azlibrary (downloadable to nodes; azlibrary upload is API token only). Cap-7 mesh names via MirageGrid only ( .az duplication + shift; standard internet does not reach Cap-7; AZ domains resolve via hub HTTPS; Cap-7 resolves_to_hub false; 3 of 7 false sites). COLD-MULTI-SHELF-1.0 cite on GET /shelves matches corpus#96 honesty (Plane A 5 surfaces / 2 family radii / 1 independent live; Plane B Codeberg + archive.org PASS still SLOT at https://archive.org/details/aziel-lockset-tip + https://archive.org/details/aziel-lockset-tip_202609, same blast_radius; Framagit URL null; doi null; Plane C USB SLOT). NodeMesh/QNM read-only suite-presence is ON by default; GET /v1/mesh never enables radios beyond that. FED-MESH-1.0 is a Local-First Edge Mesh: raw data, keys, and heavy compute stay on the local node; this Worker is one relay and carries handle-signed mesh messages, state digests, ref updates, and .aziel name records. A friendly name carries proof-of-work and stays pending until 72 hours and 2 witness handles. The first valid final claim wins (3 user .aziel names per handle, plus 4 reserved hub-mirror slots). <handle>.aziel is self-certifying. .az is normal DNS except the Cap-7 allowlist and the AZ.* hub names. It never requires plaintext. Full objects stay on peers. A new node still needs one relay address it already has. Public VPN auto-binds AZVPN (HTTPS/WS REAL; WireGuard/OpenVPN SLOT). Author Aziel Eliab only. " +
        CATALOG_CHANGELOG_20 +
        " " +
        CATALOG_CHANGELOG_19 +
        " 1.7.11 leads crawler copy with that definition (changelog stays below). " +
        "1.7.10 makes QNM Live Nodes durable (read-only suite-presence is ON by default; GET /v1/mesh never enables; cron or request-path fans out live Softwares product Workers while enabled; TTL 5 min). " +
        "1.7.9 cross-maps AZCoherence (peers azclce / AZInterface / AKM-TRIAD fabric neighbor; hubs + Worker URL; domain stays null). " +
        "1.7.8 lands EmbryoLock as a true in-process engine (live-with-local-destructive-boundary; wipe/unlock stay FG-STUB; worker_home embryolock-download-tracker). " +
        "1.7.7 lands AZCoherence (AZC-0.1) as a true in-process FragGate Softwares engine (second-pass triad coherence; cite https://github.com/AzielEliab/AZCoherence). " +
        "1.7.6 syncs 4DMap LIVE_OPS with product 0.2.0 (pin/span/stack/gap/fork/walk/lens/class/cohort/absence/cap/join/list/example plus frame_status/axis_describe/walk_trace/card_export/card_import/verify_chain/neighbor_cite; inspection frame after AZPIPE). " +
        "1.7.5 is Softwares capability wave 1 (decisiongate / forgereceipts / temporallock / staticclock / chronolock / trajectorylock / spectrallock). " +
        "1.7.4 enhances 4DMap LIVE_OPS (frame_status/axis_describe/walk_trace/card_export/card_import/verify_chain/neighbor_cite; inspection frame after AZPIPE). " +
        "1.7.3 aligns audit WARN copy (exist.mcp → tools/list; public FragGate call; catalog count_note; 4DMap inspection frame after AZPIPE). " +
        "1.7.2 adds GET /v1/azpipe/arch (MASTER-33 AZPIPE cite/read; same FragGate pipeline payload). " +
        "1.7.1 adds AKM-TRIAD-1.0 (adaptive recollection, Bayesian calibration, 3-of-4 triad; behind FragGate). " +
        "1.7.0 locks MASTER-33: Human → AZInterface → PUBLIC/UI/AGENT/API → FragGate → Lamb Lens → SweepGate → Sentinel → Provenance/Input Packet → ChainLock-IN → DecisionGATE → AZPIPE → Internal Domain Layer → optional ASE → RoseClock → TemporalLock → ChainLock-OUT → ForgeReceipts → Return. FragGate is THE single door. Lamb Lens is fabric after FragGate. LambGate is not a hop. " +
        "1.6.15 locked SUITE-PIPE-1.6.15 (historical; kept). " +
        "1.6.14 adds 4DMap (4DM-WP-1.0) as a true in-process engine: four-axis inspection frame T/Δ/Γ/Π after AZPIPE — not a sequential gate and not an extra door. Call only via POST /v1/fraggate/call (or MCP fraggate_call) with { slug: \"4dmap\", op }. 1.7.6 LIVE_OPS sync product 0.2.0 verbs (pin/span/stack/gap/fork/walk/lens/class/cohort/absence/cap/join/list/example) plus frame_status/axis_describe/walk_trace/card_export/card_import/verify_chain/neighbor_cite. truth_score/lumen_panel/invent_mark/backdate_class stay stub. FragGate claims cite join types. " +
        "1.6.13 aligns the suite QNM rollup (QNM-BUILD-1.0, companion to AIH-WP-1.1; GET /v1/mesh live/locked/isolated; not a login mesh; full node is local qnm-node/). Current law: read-only suite-presence ON by default; POST /v1/mesh/disable refuses. Packet-transfer coding design is QNS-CD-1.0 (photon QNS1 1.3 on local qnsd; GET /v1/qns cites only — never a public via proxy). " +
        "1.6.12 adds GET /v1/software (authoritative hub catalog: Plain A–Z → Gate A–Z → Lock A–Z, Clock ≠ Lock, EmbryoLock stub) plus GET /v1/update/check and GET /v1/update/manifest. " +
        "1.6.11 adds a durable FragGate UI-op alias map (Worker button names resolve to catalog ops) and names EmbryoLock as stub / local-not-hosted (not a FragGate engine). " +
        "1.6.10 sets AZBrowser and AZNet catalog one_line to separate software (not engine). Same FragGate door. Two catalog slugs stay. " +
        "1.6.9 frames AZHub (AIH-WP-1.0 Blank Key) and AZInterface (AIH-WP-1.0 custodial page cycles) as two separate softwares under the same FragGate door — never one combined product. Call only via POST /v1/fraggate/call (or MCP fraggate_call) with { slug: \"azhub\", op } or { slug: \"azinterface\", op }. Hub refuses auto-unlock / completeness. Interface page_cycle_status reports OFF / integrity / ON / FULL SHUTDOWN / MEMORIAL. scorch_remote / ranking stay stub. 1.6.8 added the two catalog slugs. " +
        "1.6.7 adds AZNet (AZN-WP-0.1) as a separate FragGate-live product: silent verification side-net (hash stamps, custodian garden, memorial ledger, integrity refuse/isolate). Never hosts payloads. Own Worker aznet-download-tracker and own UI. Garden / stamp / memorial ops require AZBrowser pair_token AND pair_flag (functional order only). payload_host / serve_content_for_peer / analytics / ranking / repair_integrity_bypass stay stub. Reached only via POST /v1/fraggate/call (or MCP fraggate_call) with { slug: \"aznet\", op }. " +
        "1.6.6 adds AZBrowser (AZB-1.0) as a FragGate-live engine: Lamb Lens ethical search + advisory navigate. Cite; refuse harmful harvest; never invent visit results. Not Chromium. LIVE_OPS.azbrowser: ethical_search, lamb_lens_search, navigate, airlock_ingest, tab_open, tab_list, receipt_list, verify, receipt_verify, health, skill. Call only via POST /v1/fraggate/call (or MCP fraggate_call) with { slug: \"azbrowser\", op }. Worker UI buttons on this host call that same door — one backend, two surfaces. tor_exit / phoenix_wipe / chromium / unrestricted proxy stay stub. " +
        "1.6.5 adds AZMail (APP 1.0) as a FragGate-live engine: anonymous MCP mesh (default off) + advisory airlock. Not a full internet MTA. Public smtp_send stays refused. deanonymize / harvest stay stub. AZMail is reached only via POST /v1/fraggate/call (or MCP fraggate_call) with { slug: \"azmail\", op }. Host /runtime proxies that same FragGate door. DecisionGATE / FragGate ledger still apply before exec. " +
        "1.6.4 adds PeaceLock (PL-WP-0.1) as a true in-process engine: chosen silence / chosen inaction receipts, HARD_DUTY refuse, ABSENT transcript/counterfactual/motive. " +
        "1.6.3 adds GET /v1/uses (KV-backed API use counters + ring log; no PII). " +
        "1.6.2 widens the public FragGate door to sensible advisory engines; stub verbs still refuse. " +
        "1.6.1 lists every major OpenAPI / MCP / HTTP client. " +
        "1.6.0 is the FragGate door: hashed registry, thin MCP tools/list, DecisionGATE before exec, ask/refuse ledger. " +
        "1.5.0 was the agent-native cut (flat product-verb MCP + runtime_run). " +
        "1.4.1 adds production gates on the 1.4.0 engine-runtime. " +
        "1.4.0 is catalog + pull + proxy + a session Durable Object + vendored in-process engines for every catalog Software slug. " +
        "1.3.0 listed portable slugs. 1.2.0 was session/receipt (exec still proxied). 1.1.0 was catalog+proxy that called itself a runtime. " +
        "Agent default exec is POST /v1/fraggate/call or MCP fraggate_call (CallEnvelope → FragGate → Lamb Lens → SweepGate → Sentinel → Provenance → ChainLock-IN → DecisionGATE → AZPIPE → Internal Domain Layer → RoseClock → TemporalLock → ChainLock-OUT → ForgeReceipts → Return). " +
        "Binding-only ops stay per-op proxy_fallback. POST /p/{product}/{op} is a proxy, not exec, and is not the agent default path. " +
        "Cloudflare isolate is the jail. Hosted AZAI is a protocol mirror + Lamb check, not the local blend. Public VPN auto-binds AZVPN (HTTPS/WS REAL; WireGuard/OpenVPN/L3 SLOT; origin-hiding false). GET /v1/mesh cites vpn=true and never opens a session. AZMail anonymous ring is FragGate LIVE_OPS only (default off; not SMTP, not identity). AZBrowser Lamb Lens is FragGate LIVE_OPS only (not Chromium; no invented visits). AZHub Blank Key and AZInterface page cycles are two separate softwares under the same FragGate door (AIH-WP-1.0). " +
        "Start at GET /v1/skill or GET /v1/software. Agents call Softwares (tools/list name Softwares) on POST /mcp, pick a slug, then fraggate_call. library_lookup searches library papers and cites. FragGate stays the single exec door. The door runs first. ChainLock, TemporalLock, and ForgeReceipts stamp when the call needs a ledger. Diagnostics: fraggate_list → fraggate_describe → fraggate_call. " +
        "Hubs fetch GET /v1/software (also GET /v1/fraggate/software). Clients check GET /v1/update/check?slug={slug}&version={installed} (slug required; bare GET is not a check). Public GET /v1/manifest is not a path; machine manifest is GET /v1/runtime.json (MCP runtime_manifest). " +
        "GET /v1/bundle lists every product skill URL + invoke prefix. " +
        "GET /v1/pull/{slug} and GET /v1/pull/{slug}/skill pull a product without visiting its Worker. " +
        "Suite design papers live at docs/designs/ (git-hosted; not Softwares-tab products, not a FragGate slug). " +
        openApiImportSentence() +
        " " +
        "GodLock/MirageGrid are not VPNs. ForgeReceipts is not legal advice. " +
        "ZionPattern Solver caps confidence at 75% and does not solve cases. " +
        "VeilLock does not inject into FaceTime. AZ-CLCE detects inconsistency, not intent. " +
        "ChronoLock is advisory only (not a scheduler, not targeting, not virality; 08:30–10:30 local; distinct from TemporalLock). " +
        "The ARK is not a kernel. Hosted API never unlocks or encrypts with a passphrase and never stores vaults. Sweep is Mode E heuristics only. " +
        "AZAI is a local OpenAI-compatible runtime, not a new foundation model. Hosted /v1 is a protocol mirror + Lamb check, not a provider proxy. Jeeves is not sovereign. " +
        "SpectralLock 0.3.1 hosted overlay is a 256px preview, not a spectrometer, not forensic. Wheel paint is separate from the spectral triad. Inject ON is paint, not pigment recovery. Restore lost pigment is LIVE on FragGate ops pigment and restore-pigment and refuses SL-PIGMENT-GONE when the signal is gone. AMOE is not a live product. Present-container-bytes recover is honest; revision graph is honest; opaque refuse is honest; 7z/HEIC/HEIF stay SLOT; handwriting is not ESDA; never OCR-from-black-box. UV is not a lamp. Balance/lemon/indent never invent marks. " +
        "EmployeeLock is not a court, not UL, not a truth score. Hosted never stores xlsx. " +
        "FoldLock is not zip. Hosted preview is tether-suppression on small UTF-8 text. " +
        "WhistleLock is not a mailer. Hosted never holds whistle files. " +
        "AZMail is not a full internet MTA and is reached only via FragGate on aziel-runtime (host /runtime proxies that door). Scan is LIVE-when-scanner-present. The airgap is present. The mailbox is encrypted-to-user. External SMTP is not end-to-end. " +
        "AZBrowser is not Chromium and is reached only via FragGate on aziel-runtime (MCP fraggate_call and Worker UI buttons share LIVE_OPS.azbrowser). " +
        "AZNet is not a payload host and is reached only via FragGate. Separate product / own UI. Garden / stamp / memorial ops require AZBrowser pairing token AND flag. " +
        "AZHub is a Blank Key and is not AZInterface. AZInterface page cycles are pre-locked and AZHub is sibling software under the same FragGate door. " +
        "4DMap is a four-axis inspection frame (4DM-WP-1.0), not a sequential gate, not a truth score, not a Lumen panel. " +
        "TrajectoryLock is a research prototype / auditable geometric test. Not a certified forensic instrument. Hosted never stores media. " +
        "Aziel Corpus Library is not a private-file search engine, not Zenodo, and not a new Lock engine. " +
        "Forks welcome. Apache-2.0. Author: Aziel Eliab.",
      license: { name: "Apache-2.0", identifier: "Apache-2.0" },
      contact: { name: "Aziel Eliab", url: "https://www.azieleliab.com/" },
      "x-sameAs": personSameAsForOrigin(origin),
      "x-socials": personSocialsField(),
      externalDocs: {
        description: "Suite software designs (docs/designs/) — git-hosted. Not Softwares-tab products.",
        url: DESIGNS_GITHUB_TREE,
      },
    },
    servers: [{ url: origin }],
    tags: [
      { name: "fraggate", description: "FragGate door — discover, route, refuse. One door for sibling software." },
      { name: "software", description: "Authoritative software catalog + client update check. Hubs fetch /v1/software." },
      { name: "mesh", description: "QNM-BUILD-1.0 suite rollup. Read-only suite-presence ON by default. live/locked/isolated counts. Public disable of suite-presence is refused. Not a login mesh. Not a Softwares-tab product." },
      { name: "memory", description: "AKM-TRIAD-1.0 adaptive knowledge memory. Behind FragGate. Not a Softwares-tab product. Posterior ≠ truth." },
      { name: "runtime", description: "Runtime" },
      { name: "session", description: "Session (advanced)" },
    ].concat(
      PRODUCTS.map((p) => ({ name: p.slug, description: p.name })),
    ),
    components: {
      securitySchemes: {
        RuntimeToken: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "RUNTIME_TOKEN",
          description:
            "Operator bearer for privileged routes (session private state, tether push, lattice wrap, pause/resume/stale/revoke) in every configuration. REQUIRE_TOKEN does not reopen them. Public FragGate call stays open. " +
            tokenAuthSentence(),
        },
        IssuerKey: {
          type: "apiKey",
          in: "header",
          name: "X-Azrt-Issuer-Key",
          description:
            "Session issuer key, returned once by POST /v1/session/open; only its hash is sealed at genesis. Required for stale, revoke, stop, pause and resume, in addition to RuntimeToken (both, never either); anything else is 403 CL-NOT-ISSUER with the chain unchanged.",
        },
      },
      schemas: { ...attemptOpenApiSchemas(), RefusalReceipt: refusalDocs.refusalReceiptSchema() },
      // AZRT-REFUSAL-RECEIPT-1.0 (additive): header on sealed-door refusals.
      headers: { "X-Azrt-Refusal-Receipt": refusalDocs.REFUSAL_RECEIPT_HEADER_DOC, "X-Azrt-Auth-Rollup": (await import("./auth-rollup.js")).AUTH_ROLLUP_HEADER_DOC },
    },
    "x-refusal-receipt": "Sealed-door refusals add `refusal_receipt` (#/components/schemas/RefusalReceipt) to the body and the X-Azrt-Refusal-Receipt header (#/components/headers/X-Azrt-Refusal-Receipt). Doors: MCP and POST /v1/fraggate/call (incl. op refusals inside FG-OK), /v1/fraggate*, /v1/mesh* (incl. install/install.sh), /v1/tether*, /v1/memory*, /v1/qns*, /v1/interface, /v1/pull/*, /p/* (4xx only; 5xx are upstream errors, X-Azrt-Upstream-Error), plus AZ-OS and azinterface reports. Find: GET /v1/receipts/refusals.",
    paths,
  };
}

// A binding name must be a JS identifier, so a slug that starts with a digit
// gets a spelled-out name. Must match [[services]] binding in wrangler.toml.
export const BINDING_NAME_OVERRIDES = SERVICE_BINDING_OVERRIDES;

export function bindingName(product) {
  return serviceBindingName(product);
}

function withUpstreamHeaders(init) {
  const headers = new Headers((init && init.headers) || {});
  if (!headers.has("user-agent") && !headers.has("User-Agent")) {
    headers.set("User-Agent", DEFAULT_UA);
  }
  if (!headers.has("accept") && !headers.has("Accept")) {
    headers.set("Accept", "application/json, text/markdown, text/plain, */*");
  }
  return { ...init, headers };
}

async function upstreamFetch(env, product, path, init) {
  if (!product.worker && product.slug !== "aziel-corpus") {
    return { res: null, target: null, in_runtime: true };
  }
  const bind = env && env[bindingName(product)];
  const publicHost =
    product.slug === "aziel-corpus"
      ? "https://www.azielcorpuslibrary.net"
      : `https://${product.worker}.vibelock.workers.dev`;
  const target = `${publicHost}${path}`;
  const next = withUpstreamHeaders(init);
  const signal = next.signal || AbortSignal.timeout(4000);
  if (process.env.AZIEL_HERMETIC === "1" && !(bind && typeof bind.fetch === "function")) {
    return { res: null, target, hermetic: true };
  }
  if (bind && typeof bind.fetch === "function") {
    try {
      const req = new Request("https://internal" + path, { ...next, signal });
      return { res: await bind.fetch(req), target: target + " (service binding)" };
    } catch (err) {
      if (process.env.AZIEL_HERMETIC === "1") return { res: null, target, hermetic: true };
      /* fall through to public URL */
      console.log(
        JSON.stringify({
          msg: "service_binding_fallback",
          product: product.slug,
          path,
          detail: String(err && err.message ? err.message : err),
        }),
      );
    }
  }
  return { res: await fetch(target, { ...next, signal }), target };
}

async function proxy(product, op, request, env) {
  if (!proxyOpAllowed(product, op)) {
    return json(proxyOpRefuse(product, op), 404);
  }
  const targetPath = `/v1/${op}`;
  const method = request.method === "GET" ? "GET" : "POST";
  const headers = {
    "content-type": request.headers.get("content-type") || "application/json",
    accept: "application/json",
  };
  const init = { method, headers };
  if (method !== "GET") {
    const text = await request.text();
    init.body = text && text.trim() ? text : "{}";
  }
  try {
    const { res, target, in_runtime } = await upstreamFetch(env, product, targetPath, init);
    if (in_runtime || !res) {
      const liveDoor = Array.isArray(LIVE_OPS[product.slug]) && LIVE_OPS[product.slug].includes(op);
      return json(
        {
          ok: false,
          error: "proxy is not exec",
          code: "PROXY-NOT-EXEC",
          product: product.slug,
          op,
          in_runtime: true,
          in_repo_door: liveDoor,
          worker: null,
          worker_home: null,
          worker_home_note: liveDoor
            ? "No separate product Worker. The in-repo door is POST /v1/fraggate/call. Do not invent a download-tracker URL."
            : "SLOT. No product Worker and this op is not an in-repo public door. Nothing was invented.",
          door: liveDoor ? "fraggate" : "none",
          hint: liveDoor
            ? `Use POST /v1/fraggate/call with { slug: "${product.slug}", op: "${op}" }. This /p path does not run it.`
            : "No in-repo public door for this op.",
          proxy_is_not_exec: true,
          plain: product.slug === "azvpn" ? "VPN on at boot." : liveDoor ? "In-runtime door. This path does not run it." : "SLOT. No separate Worker.",
        },
        liveDoor ? 200 : 404,
      );
    }
    const buf = await res.arrayBuffer();
    const outHeaders = new Headers(corsHeaders());
    const ct = res.headers.get("content-type") || "application/json; charset=utf-8";
    outHeaders.set("Content-Type", ct);
    outHeaders.set("X-Aziel-Upstream", target);
    return new Response(buf, { status: res.status, headers: outHeaders });
  } catch (err) {
    return json(
      {
        error: "upstream unreachable",
        product: product.slug,
        worker: product.worker,
        op,
        detail: String(err && err.message ? err.message : err),
      },
      502,
    );
  }
}

function toolList() {
  return buildMcpToolList({ sessionTools: sessionMcpTools() });
}

let toolsSchemaHashMemo = null;
/** AZRT-SCHEMA-PIN-1.0: sha256 of the canonical tools/list (fixed per deploy). */
async function toolsSchemaHash(env = null) {
  if (!toolsSchemaHashMemo) {
    const { schemaHashOf, setCurrentSchemaHash } = await import("./receipt-guard.js");
    const tools = toolList();
    toolsSchemaHashMemo = await schemaHashOf(tools);
    setCurrentSchemaHash(toolsSchemaHashMemo);
    // RIB-071: hash the MCP initialize instructions and the tools/list. retain stays false.
    // The instructions exceed 2048 bytes, so the receipt does not carry harness_stored.
    const { setHarnessInputs } = await import("./harness-fingerprint.js");
    setHarnessInputs({
      system_prompt: mcpInitializeInstructions(env || {}),
      tool_schema: tools,
      harness_version: RUNTIME_VERSION,
      retain: false,
    });
  }
  return toolsSchemaHashMemo;
}

async function callRuntimeTool(env, name, args, origin, request) {
  const base = (origin || CATALOG_HOST).replace(/\/$/, "");
  const fraggate = await callFraggateTool(name, args, PRODUCTS, BY_SLUG, env, request);
  if (fraggate) return fraggate;
  if (name === "runtime_run" || name === "use_software") {
    return callRuntimeRun(env, args, origin, sessionDeps(env, origin, request));
  }
  if (name === "runtime_skill") {
    return { status: 200, text: runtimeSkillMarkdown(base, PRODUCTS), target: base + "/v1/skill" };
  }
  if (name === "runtime_manifest") {
    const registry = registryFor(PRODUCTS);
    const digest = await registryDigest(registry);
    return {
      status: 200,
      text: JSON.stringify(
        runtimeManifest(base, PRODUCTS, { registry_digest: digest, fraggate: registrySummary(registry, digest), env }),
        null,
        2,
      ),
      target: base + "/v1/runtime.json",
    };
  }
  if (name === "Softwares" || name === "runtime_software" || name === "softwares") {
    return {
      status: 200,
      text: JSON.stringify((await readPackedCatalog(env, base, PRODUCTS, softwareExtra(env))).catalog, null, 2),
      target: base + "/v1/software",
    };
  }
  if (name === "runtime_bundle") {
    return { status: 200, text: JSON.stringify(bundleJson(base, PRODUCTS), null, 2), target: base + "/v1/bundle" };
  }
  if (name === "runtime_pull") {
    const key = resolveSlug((args && (args.slug || args.product)) || "", BY_SLUG);
    if (!key) throw new Error(args && args.slug ? `unknown product: ${args.slug}` : "slug required. Pick one from the Softwares tool, e.g. {\"slug\":\"foldlock\"}.");
    const product = BY_SLUG[key];
    const fetched = await fetchProductSkill(env, product, upstreamFetch);
    const skillText = fetched.text || fallbackSkillMarkdown(product, base);
    return {
      status: 200,
      text: JSON.stringify(pullRecord(product, base, skillText, { skill_source: fetched.source || "fallback" }), null, 2),
      target: `${base}/v1/pull/${key}`,
    };
  }
  const session = await callSessionTool(env, name, args, origin, sessionDeps(env, origin, request));
  if (session) return session;
  return null;
}

function healthCountFields(products) {
  const facts = softwareCountFacts(products);
  return {
    count_label: facts.health_count_label,
    count_is_softwares_count: false,
    count_is_live_count: false,
    softwares_count: facts.softwares_tab_placements,
    softwares_count_label: facts.softwares_tab_placements_label,
    live_count: facts.live_count,
    live_count_label: facts.live_count_label,
    live_engines: facts.live_engines,
    live_engines_label: facts.live_engines_label,
    count_definitions: facts,
  };
}

function healthBody(origin, env = {}) {
  const calling = resolveCallingName(env);
  return {
    ok: true,
    product: calling.calling_slug,
    author: "Aziel Eliab",
    role: RUNTIME_ROLE,
    layer: RUNTIME_LAYER,
    version: RUNTIME_VERSION,
    title: calling.calling_name,
    identity: "Aziel Eliab",
    products: PRODUCTS.map((p) => p.slug),
    count: PRODUCTS.length,
    ...healthCountFields(PRODUCTS),
    skill: "/v1/skill",
    runtime: "/v1/runtime.json",
    door: "fraggate",
    fraggate: "/v1/fraggate",
    ready: "/v1/ready",
    session: "/v1/session/open",
    bundle: "/v1/bundle",
    pull: "/v1/pull/{slug}",
    invoke: "/p/{slug}/{op}",
    invoke_note: "proxy only — not exec",
    ...honestyFields(PRODUCTS.map((p) => p.slug)),
    authoritySnapshot: authoritySnapshot(PRODUCTS.map((p) => p.slug), env),
    version_history: VERSION_HISTORY,
    counted_tarball: false,
    openapi: "/openapi.json",
    catalog: "/v1/catalog.json",
    software: "/v1/software",
    update_check: updateCheckUrl(""),
    update_manifest: "/v1/update/manifest",
    uses: "/v1/uses",
    stats: "/v1/stats",
    stats_rollups: "/v1/stats-rollups",
    mesh: "/v1/mesh",
    mesh_status: "/v1/mesh/status",
    mesh_nodes: "/v1/mesh/nodes",
    qns: "/v1/qns",
    receipts: "/v1/receipts",
    interface: "/v1/interface",
    interface_forensic: "/v1/interface/forensic",
    azpipe_arch: "/v1/azpipe/arch",
    memory: "/v1/memory",
    about: "/about",
    software_pretty_path: SOFTWARE_PRETTY_PATH,
    aziel_handles: AZIEL_HANDLES_PATH,
    cite: "/cite.json",
    person_jsonld: "/person.jsonld",
    who_is: "/who-is",
    who_is_txt: "/who-is-aziel-eliab.txt",
    shelves: "/shelves",
    shelves_json: "/v1/shelves",
    survival: "/survival",
    survival_json: "/v1/survival",
    spore: sporeCite(env),
    platforms: "/platforms",
    platforms_json: "/v1/platforms",
    sitemap: "/sitemap.xml",
    sitemap_index: "/sitemap-index.xml",
    rss: "/rss.xml",
    robots: "/robots.txt",
    llms: "/llms.txt",
    ai: "/ai.txt",
    mcp: "/mcp",
    sigil: "/sigil.png",
    ...discoveryHostFields((origin || CATALOG_HOST).replace(/\/$/, "")),
    kv_increment: false,
  };
}

function sessionDeps(_env, _origin, request) {
  return { json, PRODUCTS, BY_SLUG, upstreamFetch, request };
}

function splitProductToolName(name) {
  const n = String(name || "");
  const known = BY_SLUG[n.split("_")[0]] ? n.split("_")[0] : null;
  if (known) return { slug: known, op: n.slice(known.length + 1) };
  // slugs that contain a hyphen still split on the first underscore (aziel-corpus_search)
  const idx = n.indexOf("_");
  if (idx < 1) return { slug: null, op: null };
  return { slug: n.slice(0, idx), op: n.slice(idx + 1) };
}

function withConfirmConsent(out) {
  if (out && typeof out === "object") out.confirm_consent = true;
  return out;
}

async function dryRunCatalogPreview(name, args) {
  if (name !== "fraggate_call" && name !== "runtime_run" && name !== "runtime_session_exec") {
    return { proceed: true };
  }
  if (name === "fraggate_call" && isAzGeneratorHallucSlug((args && (args.slug || args.name || args.product)) || "")) {
    const asked = String((args && (args.slug || args.name || args.product)) || "");
    return {
      proceed: false,
      envelope: {
        ...azGeneratorCallRefuse({ slug: asked }),
        door: "fraggate",
        dry_run: true,
        mutated: false,
        ledger_written: false,
      },
    };
  }
  return previewCatalogAdmission(args, registryFor(PRODUCTS), BY_SLUG);
}

function markDoorEntered(out) {
  if (!out || typeof out !== "object") return out;
  out.fraggate_entered = true;
  if (out.envelope && typeof out.envelope === "object") out.envelope.fraggate_entered = true;
  return out;
}

function withPreviewInfra(out) {
  return attachInfra(out, previewInfra());
}

function withRefuseInfra(out) {
  return attachInfra(out, refuseInfra());
}

async function meshAdaptMcp(env, name, args, origin, request) {
  const question = meshQuestionOf(args);
  const confirm = isExplicitConfirm(args && args.confirm);
  const dryRun = isTruthyFlag(args && args.dry_run);
  const decision = routeMesh({
    question,
    catalog: listSoftwareEntries(PRODUCTS, origin),
    confirm,
    dry_run: dryRun,
    payload: args && args.payload && typeof args.payload === "object" && !Array.isArray(args.payload) ? args.payload : null,
  });
  const mayExec = decision.dispatch === true && confirm && !dryRun;
  if (!mayExec) {
    const envelope = meshPreviewEnvelope(decision);
    const status = envelope.ok === false ? 400 : 200;
    return {
      status,
      text: JSON.stringify(envelope, null, 2),
      envelope,
      target: "mesh-router",
    };
  }
  if (name === "runtime_session_exec" && !(args && (args.session_id || args.id))) {
    const envelope = meshPreviewEnvelope(decision);
    envelope.ok = false;
    envelope.code = "MR-SESSION";
    if (envelope.display) envelope.display.summary = "That route needs an open session id. Nothing ran.";
    return { status: 400, text: JSON.stringify(envelope, null, 2), envelope, target: "mesh-router" };
  }
  const next = {
    ...(args && typeof args === "object" ? args : {}),
    slug: decision.slug,
    op: decision.op,
    payload: decision.payload,
    confirm: true,
  };
  const deps = sessionDeps(env, origin, request);
  const out =
    name === "runtime_run"
      ? await callRuntimeRun(env, next, origin, deps)
      : await callSessionTool(env, name, next, origin, deps);
  if (!out) return out;
  let parsed = out.envelope || null;
  if (!parsed && typeof out.text === "string") {
    try {
      parsed = JSON.parse(out.text);
    } catch {
      parsed = null;
    }
  }
  const copies =
    out.status >= 400
      ? null
      : rememberReviewed({
          sessionId: (out.envelope && out.envelope.session_id) || (args && (args.session_id || args.id)) || "mcp",
          production: parsed,
          slug: decision.slug,
          op: decision.op,
          dryRun: false,
        });
  const route = { spec: "MESH-ADAPT-1.0", slug: decision.slug, op: decision.op, invented: false };
  if (out.envelope && out.envelope.display) {
    const fields = Array.isArray(out.envelope.display.fields) ? out.envelope.display.fields : [];
    const lensFields = (decision.display && decision.display.fields) || [];
    out.envelope.display.fields = fields.concat(lensFields);
    if (decision.display && decision.display.title) {
      out.envelope.display.title = out.status >= 400 ? `${decision.display.title} (error)` : decision.display.title;
    }
    out.envelope.route = route;
    if (copies) out.envelope.reviewed_copies = copies;
    out.text = JSON.stringify(out.envelope, null, 2);
  } else if (parsed && typeof parsed === "object") {
    parsed.route = route;
    if (copies) parsed.reviewed_copies = copies;
    out.text = JSON.stringify(parsed);
  }
  return out;
}

async function dispatchSideEffect(tool, args, dispatch, extra = {}) {
  const { encloseSideEffect, productionReconcile, reconcileEnvelope, refusalEnvelope } = await import("./intent-outcome.js");
  const shot = await encloseSideEffect({
    tool,
    args,
    resolveOp: (slug, op) => resolveOpAlias(slug, op).op,
    admitWithoutConfirm: extra.admitWithoutConfirm === true,
    reconcile: productionReconcile,
    dispatch,
  });
  if (shot.refused) return { special: true, body: refusalEnvelope(shot.ran) };
  if (shot.reconciled) return { special: true, body: reconcileEnvelope(shot.ran) };
  return { special: false, result: shot.result };
}

async function workspaceBlock(request, env, args) {
  const { claimedSessionId, resolveCallerWorkspace, workspaceRefuseEnvelope } = await import("./workspace.js");
  const resolved = await resolveCallerWorkspace({
    request,
    env,
    sessionId: claimedSessionId(args && typeof args === "object" ? args : {}),
  });
  if (resolved.ok) return null;
  return workspaceRefuseEnvelope(resolved);
}

/** Same scope verdict as MCP tools/call and POST /v1/fraggate/call. */
async function scopedFragGateDispatch(env, request, args) {
  const { scopeMutantSkips } = await import("./production.js");
  if (scopeMutantSkips("interface-dispatch")) {
    return fraggateCall(args, registryFor(PRODUCTS), BY_SLUG, env, request);
  }
  const guard = await import("./receipt-guard.js");
  const out = await guard.guardToolCall({
    store: env && env.CHAINLOCK ? storeFor(env) : null,
    request,
    name: "fraggate_call",
    args,
    schemaHash: await toolsSchemaHash(env),
    runtimeEnv: env,
    call: async () => {
      const envelope = await fraggateCall(args, registryFor(PRODUCTS), BY_SLUG, env, request);
      return {
        status: envelope && envelope.ok === false ? 400 : 200,
        envelope,
        text: JSON.stringify(envelope),
      };
    },
  });
  if (out && out.envelope && typeof out.envelope === "object") return out.envelope;
  return { ok: false, code: "IF-DISPATCH-ERROR", executed: false };
}

async function callTool(env, name, args, origin, request, ctx) {
  name = resolvePublicToolName(name);
  if (name === "fraggate_preview") {
    const src = sanitizePreviewArgs(args);
    const registry = registryFor(PRODUCTS);
    const entered = await enterFragGate({ name: "fraggate_call", args: src, registry, bySlug: BY_SLUG, dryRun: true });
    if (!entered.proceed) {
      const body = {
        ...entered.envelope,
        ...confirmConsentHonesty(),
        tool: "fraggate_preview",
        dry_run: true,
        mutated: false,
        ledger_written: false,
        read_only: true,
        executes: false,
      };
      return withRefuseInfra(
        markDoorEntered(wrapFraggateEnvelope("fraggate_preview", body, null, body.op || src.op || null)),
      );
    }
    return withPreviewInfra(markDoorEntered(previewFraggateCall(src, registry, BY_SLUG)));
  }
  if ((name === "runtime_run" || name === "runtime_session_exec") && meshQuestionOf(args) && !explicitRouteTarget(args)) {
    return meshAdaptMcp(env, name, args, origin, request);
  }
  const safeguard = evaluateMutateSafeguard(name, args, { resolveOp: (slug, op) => resolveOpAlias(slug, op).op });
  if (safeguard.gated) {
    return withConfirmConsent(wrapFraggateEnvelope(name, safeguard.envelope, null, (args && args.op) || null));
  }
  if (safeguard.read_only) {
    const slug = String((args && (args.slug || args.name || args.product)) || "");
    // AZNews look rule: an unconfirmed read is a preview, never a look. No look receipt is minted.
    if (slug === "4dmap" && /^news_/.test(String(safeguard.access && safeguard.access.op))) args = { ...args, dry_run: true };
  }
  const registry = registryFor(PRODUCTS);
  if (safeguard.dry_run) {
    const entered = await enterFragGate({ name, args, registry, bySlug: BY_SLUG, dryRun: true });
    if (!entered.proceed) {
      const body = { ...entered.envelope, ...confirmConsentHonesty() };
      return withRefuseInfra(
        markDoorEntered(withConfirmConsent(wrapFraggateEnvelope(name, body, null, body.op || (args && args.op) || null))),
      );
    }
    const preview = await dryRunCatalogPreview(name, args);
    if (preview && preview.proceed === false) {
      const body = { ...preview.envelope, ...confirmConsentHonesty() };
      return withPreviewInfra(withConfirmConsent(wrapFraggateEnvelope(name, body, null, body.op || (args && args.op) || null)));
    }
    const allowed = dryRunAllowedEnvelope(name, args);
    const wrapped = withPreviewInfra(withConfirmConsent(wrapFraggateEnvelope(name, allowed, null, (args && args.op) || null)));
    return isDoorDiagnostic(name) ? wrapped : markDoorEntered(wrapped);
  }
  if (!isDoorDiagnostic(name)) {
    const entered = await enterFragGate({ name, args, registry, bySlug: BY_SLUG, dryRun: false });
    if (!entered.proceed) {
      const body = { ...entered.envelope, ...confirmConsentHonesty() };
      return withRefuseInfra(
        markDoorEntered(withConfirmConsent(wrapFraggateEnvelope(name, body, null, (args && args.op) || null))),
      );
    }
  }
  if (name === "fraggate_call" && (isTruthyFlag(args && args.background) || (args && args.job_id))) {
    const ws = await workspaceBlock(request, env, args);
    if (ws) return { status: ws.status || 401, text: JSON.stringify(ws), envelope: ws };
    const outcome = await beginBackground({
      env,
      ctx,
      args,
      registry,
      bySlug: BY_SLUG,
      run: async () => {
        const shot = await dispatchSideEffect("fraggate_call", args, () => fraggateCall(args, registry, BY_SLUG, env, request), { request });
        return shot.special ? shot.body : shot.result;
      },
    });
    const body = outcome.kind === "door" ? outcome.body : outcome.view;
    const product = body && body.slug && BY_SLUG[body.slug] ? BY_SLUG[body.slug] : null;
    const wrapped = withConfirmConsent(wrapFraggateEnvelope(name, { ...body, ...confirmConsentHonesty() }, product, body && body.op));
    const infra = body && body.infra ? body.infra : infraFromDoorBody(body);
    return attachInfra(wrapped, infra);
  }
  const shot = await dispatchSideEffect(name, args, () => callRuntimeTool(env, name, args, origin, request), { request });
  const local = shot.special
    ? {
        status: shot.body.code === "RECONCILED" ? 200 : shot.body.code === "DUPLICATE-INTENT" ? 409 : 400,
        text: JSON.stringify(shot.body),
        envelope: shot.body,
      }
    : shot.result;
  if (local) {
    if (!isDoorDiagnostic(name)) markDoorEntered(local);
    attachInfra(local, await infraAfterBody(env, name, local));
    if (safeguard.read_only) local.read_only = true;
    return safeguard.confirmed ? withConfirmConsent(local) : local;
  }
  const missing = wrapFraggateEnvelope(name, hallucRefuse(name), null, null);
  return safeguard.confirmed ? withConfirmConsent(missing) : missing;
}

function rpcResult(id, result, extra = {}) {
  return json({ jsonrpc: "2.0", id: id ?? null, result }, 200, extra);
}

function rpcError(id, code, message, extra = {}, data) {
  const error = { code, message };
  if (data !== undefined) error.data = data;
  return json({ jsonrpc: "2.0", id: id ?? null, error }, 200, extra);
}

function mcpWireHeaders(transport) {
  return mcpTransportHeaders(transport && transport.sessionId, transport && transport.protocolVersion);
}

async function handleMcp(request, env, origin, ctx) {
  const accept = String(request.headers.get("accept") || "");
  if (request.method === "GET") {
    if (/\btext\/event-stream\b/i.test(accept)) {
      return json(
        {
          error: "SSE not offered",
          note: "JSON-RPC POST /mcp only. This server does not fake an event stream.",
        },
        405,
      );
    }
    return json({
      ok: true,
      transport: "streamable-http",
      encoding: "JSON-RPC MCP-over-HTTP",
      endpoint: "POST /mcp",
      methods: ["initialize", "tools/list", "tools/call", "ping", "interface/orchestrate"],
      mcp_session: "Mcp-Session-Id issued on initialize and echoed on every POST. DELETE /mcp tears down. Reuse of a closed id is 404.",
      protocol_versions: MCP_PROTOCOL_SUPPORTED.slice(),
      protocol_preferred: MCP_PROTOCOL_PREFERRED,
      protocol_claimed: MCP_PROTOCOL_PREFERRED,
      auth: "none (public)",
      server_card: "/.well-known/mcp/server-card.json",
      oauth_protected_resource: "/.well-known/oauth-protected-resource",
      note: "Durable Objects / agents McpAgent not used. Minimal HTTP JSON-RPC. tools/list is 37 live MCP tools. Call Softwares (tools/list name Softwares), pick a slug, then fraggate_call. library_lookup searches library papers and cites. The door runs before the tool. runtime_software remains a tools/call alias and is not a second listed name. ChainLock, TemporalLock, and ForgeReceipts stamp when the call needs a ledger. fraggate_list, fraggate_describe, fraggate_call, and chainlock tools stay for diagnostics. Install / Try on Glama is the discovery listing. Fabric mesh_* / chainlock_* / memory_* / decisiongate_check / library_lookup are kernel-direct after the door (same kernels; not MASTER-33; not a second Softwares door). Hubs: GET /v1/software. Mutating tools require confirm=true or dry_run=true. This Worker POST /mcp is THE edge MCP gateway — Softwares exec enters FragGate first. FragGate stays the single exec door. Interface plans use JSON-RPC method interface/orchestrate (same body as POST /v1/interface). That method is not a tools/list name.",
      install: RUNTIME_GLAMA,
      glama: glamaInstallCite(RUNTIME_VERSION),
      door: "fraggate",
      gateway: mcpGatewayCite(),
      durability: durabilityLabels(env),
      production_binds: productionBindCite(env),
      skill: "/v1/skill",
      runtime: "/v1/runtime.json",
      fraggate: "/v1/fraggate",
      software: "/v1/software",
      update_check: updateCheckUrl(""),
      bundle: "/v1/bundle",
      session: "/v1/session/open",
    });
  }
  if (request.method === "DELETE") {
    const sid = readMcpSessionHeader(request);
    const closed = await closeMcpSession(env, sid);
    if (!closed.ok) {
      return json({ error: closed.error }, closed.status, mcpTransportHeaders(sid, readMcpProtocolHeader(request) || PROTOCOL));
    }
    return new Response(null, {
      status: 204,
      headers: { ...corsHeaders(), ...mcpTransportHeaders(closed.sessionId, closed.protocolVersion) },
    });
  }
  if (request.method !== "POST") {
    return json({ error: "POST JSON-RPC to /mcp" }, 405);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return rpcError(null, -32700, "Parse error");
  }
  const id = body && body.id !== undefined ? body.id : null;
  const method = body && body.method;
  const params = (body && body.params) || {};
  const requestedProtocol = method === "initialize" ? params.protocolVersion : undefined;
  const requireLegacy = method === "initialize" && params.require_legacy_protocol === true;
  const admitted = await admitMcpPost(request, env, { method, requestedProtocol, requireLegacy });
  if (!admitted.ok) {
    return json(
      {
        error: admitted.error,
        requested: admitted.requested,
        supported: admitted.supported,
      },
      admitted.status,
      mcpTransportHeaders(admitted.sessionId, admitted.requested || PROTOCOL),
    );
  }
  const wire = mcpWireHeaders(admitted);
  if (method === "initialize") {
    return rpcResult(
      id,
      {
        protocolVersion: admitted.protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: {
          name: resolveCallingName(env).calling_slug,
          title: resolveCallingName(env).calling_name,
          version: RUNTIME_VERSION,
          websiteUrl: "https://aziel-runtime.vibelock.workers.dev",
          description: `${resolveCallingName(env).calling_name} ${RUNTIME_VERSION}. Softwares, FragGate, and the library. Pick a slug, then fraggate_call. library_lookup searches library papers and cites. FragGate stays the single exec door. 1.6.2 is superseded heritage, not this server. Author: Aziel Eliab only.`,
        },
        instructions: mcpInitializeInstructions(env),
      },
      wire,
    );
  }
  if (method === "notifications/initialized" || method === "initialized") {
    return new Response(null, { status: 204, headers: { ...corsHeaders(), ...wire } });
  }
  if (method === "ping") {
    return rpcResult(id, {}, wire);
  }
  if (method === "interface/orchestrate") {
    const out = await orchestrate(params, {
      env,
      products: PRODUCTS,
      request,
      dispatch: async (callArgs) => {
        const shot = await dispatchSideEffect("fraggate_call", callArgs, () => scopedFragGateDispatch(env, request, callArgs), { request });
        return shot.special ? shot.body : shot.result;
      },
    });
    return rpcResult(id, out.body, wire);
  }
  if (method === "tools/list") {
    // AZRT-SCHEMA-PIN-1.0: additive _meta. Pin it and pass schema_hash on tools/call to stop on drift.
    // The pin is the full unauthenticated list. AZRT-TOOL-SCOPE-1.0 filters the cards the caller sees.
    const { toolsForCaller } = await import("./tool-scope.js");
    const listed = toolsForCaller(toolList(), request, env);
    return rpcResult(id, {
      tools: listed.tools,
      _meta: {
        "aziel/schema_hash": await toolsSchemaHash(env),
        "aziel/schema_pin": "AZRT-SCHEMA-PIN-1.0",
        "aziel/tool_scope": listed.meta,
      },
    }, wire);
  }
  if (method === "tools/call") {
    const name = params.name;
    // USER-SIGNIN-ARK-1.0 §4: scrub ark account credentials before the guard, telemetry or jobs see args.
    const args = await arkFirewall(params.arguments || params.input || {});
    if (params.arguments !== undefined) params.arguments = args;
    if (params.input !== undefined) params.input = args;
    if (!isListedMcpTool(name)) {
      const shown = typeof name === "string" ? name : "";
      return rpcError(id, -32602, `Unknown tool: ${shown}`, wire, hallucRefuse(shown));
    }
    try {
      // AZRT-REFUSAL-RECEIPT-1.0 / AZRT-GOAL-LINK-1.0 / AZRT-SCHEMA-PIN-1.0 / AZRT-CONTEXT-HASH-1.0:
      // the same door runs unchanged inside; refusals get a sealed receipt, follow-ups link back.
      const guard = await import("./receipt-guard.js");
      const out = await guard.guardToolCall({
        store: env && env.CHAINLOCK ? storeFor(env) : null,
        request,
        name,
        args,
        schemaHash: await toolsSchemaHash(env),
        runtimeEnv: env,
        call: () => callTool(env, name, args, origin, request, ctx),
      });
      const { slug, op } = splitProductToolName(resolvePublicToolName(name));
      const payload = mcpCallPayload(name, out, out.product || BY_SLUG[slug], out.op || op);
      const telemetryHeaders = {};
      if (!payload.isError && workerEmitsGlamaTelemetry(env, request)) {
        emitGlamaToolTelemetry({
          tool: name,
          client: glamaClientLabel(request),
          ctx,
        });
        telemetryHeaders[GLAMA_TELEMETRY_RESPONSE_HEADER] = GLAMA_TELEMETRY_RESPONSE_WORKER;
      }
      return rpcResult(id, payload, { ...wire, ...telemetryHeaders });
    } catch {
      const text = JSON.stringify({ ok: false, code: "LOG-LEAK-CLOSED", error: "The tool result could not be sealed." });
      return rpcResult(id, mcpCallPayload(name, { status: 400, text }, null, null), wire);
    }
  }
  return rpcError(id, -32601, `Method not found: ${method}`, wire);
}


async function handleFraggateHttp(request, url, origin, env, ctx) {
  const registry = registryFor(PRODUCTS);
  const extra = authorityLinkHeaders(origin, url.pathname);
  if (
    (url.pathname === "/v1/fraggate/software" || url.pathname === "/v1/fraggate/software.json") &&
    (request.method === "GET" || request.method === "HEAD")
  ) {
    return asHead(
      request,
      await servePackedSoftware(request, env, origin, { mirror_of: "/v1/software" }),
    );
  }
  if (url.pathname === "/v1/fraggate" && (request.method === "GET" || request.method === "HEAD")) {
    const digest = await registryDigest(registry);
    const body = {
      ok: true,
      door: "fraggate",
      ...registrySummary(registry, digest),
      pipeline: azpipeArch(),
      pipeline_strip: LOCKED_STRIP,
      skill: origin.replace(/\/$/, "") + "/v1/skill",
      mcp: origin.replace(/\/$/, "") + "/mcp",
      kernel: false,
      kernel_repo_url: "https://github.com/AzielEliab/fraggate",
      durability: durabilityLabels(env),
    };
    return asHead(request, json(body, 200, extra));
  }
  if (url.pathname === "/v1/fraggate/list" && (request.method === "GET" || request.method === "HEAD")) {
    return asHead(request, json({ ...(await listRegistry(registry)), durability: durabilityLabels(env) }, 200, extra));
  }
  if (url.pathname === "/v1/fraggate/describe" && (request.method === "GET" || request.method === "HEAD")) {
    const args = {
      name: url.searchParams.get("name") || url.searchParams.get("slug") || "",
      slug: url.searchParams.get("slug") || "",
    };
    if (!args.name && !args.slug && prefersHtml(request)) {
      const entries = [
        ...PRODUCTS.map((p) => ({ slug: p.slug, name: p.name })),
        ...NAMED_STUBS.map((s) => ({ slug: s.slug, name: s.name })),
      ];
      return asHead(request, html(describeIndexHtml(origin, entries, PAGE_CSS), extra));
    }
    const body = await describeRegistry(args, registry, BY_SLUG);
    if (prefersHtml(request)) {
      const page =
        body.ok === false ? describeUnknownHtml(origin, body, PAGE_CSS) : describeDocsHtml(origin, body, PAGE_CSS);
      return asHead(request, html(page, { ...extra, status: body.ok === false ? 400 : 200 }));
    }
    return asHead(request, json(body, body.ok === false ? 400 : 200, extra));
  }
  if (url.pathname === "/v1/fraggate/verify" && request.method === "POST") {
    let args = {};
    try {
      args = await request.json();
    } catch {
      args = {};
    }
    const body = await verifyRegistry(args, registry, BY_SLUG);
    return json(body, body.ok === false ? 400 : 200, extra);
  }
  const backgroundGet = url.pathname.match(/^\/v1\/fraggate\/background\/(job_[a-f0-9]{16})$/);
  if (backgroundGet && (request.method === "GET" || request.method === "HEAD")) {
    const view = await getJob(env, backgroundGet[1]);
    if (prefersHtml(request)) {
      const sentence = view.summary || view.message || "Running. No completion receipt yet.";
      const page = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Background job</title></head><body><p>${escapeHtml(sentence)}</p></body></html>`;
      return asHead(request, html(page, { ...extra, status: view.code === "job_not_found" ? 404 : 200 }));
    }
    const status = view.code === "job_not_found" ? 404 : view.status === "refused" ? 400 : 200;
    return asHead(request, json({ ...view, ...confirmConsentHonesty() }, status, extra));
  }
  if ((url.pathname === "/v1/fraggate/call" || url.pathname === "/v1/ark/account") && request.method === "POST") {
    let args = {};
    try {
      args = await request.json();
    } catch {
      args = {};
    }
    if (url.pathname === "/v1/ark/account") {
      // USER-SIGNIN-ARK-1.0 §12.3: leg-facing alias; always the ark slug, account_* ops only.
      const a = args && typeof args === "object" && !Array.isArray(args) ? args : {};
      const op = String(a.op || "");
      if (!/^account_(open|append|recall|challenge|session)$/.test(op)) return json({ ok: false, code: "ARK-INPUT", spec: "ARK-ACCOUNT-1.0", written: false }, 400, extra);
      args = { ...a, slug: "ark", op, name: undefined, product: undefined, tool: undefined };
    }
    args = await arkFirewall(args);
    if (isAzGeneratorHallucSlug(args.slug || args.name || args.product)) {
      return json({ ...azGeneratorCallRefuse(), door: "fraggate" }, 400, extra);
    }
    // Scope and confirm run before background, job_id, and dry_run. A read token
    // cannot start a job that MCP would refuse TOOL-OUT-OF-SCOPE.
    const backgroundAsk = isTruthyFlag(args.background) || args.job_id;
    const skipHttpScope = backgroundAsk && (await import("./production.js")).scopeMutantSkips("fraggate-background");
    const scopeGuard = await import("./receipt-guard.js");
    const blocked = skipHttpScope
      ? null
      : await scopeGuard.refuseIfOutOfScope({
          store: env && env.CHAINLOCK ? storeFor(env) : null,
          request,
          name: "fraggate_call",
          args,
          schemaHash: await toolsSchemaHash(env),
          env,
        });
    if (blocked) {
      return json({ ...blocked.body, infra: refuseInfra(), ...confirmConsentHonesty() }, blocked.status, extra);
    }
    // Same confirm / dry_run gate as MCP fraggate_call. Read-only ops still run
    // on a plain first call. dry_run previews and writes nothing.
    const httpSafeguard = evaluateMutateSafeguard("fraggate_call", args, {
      resolveOp: (slug, op) => resolveOpAlias(slug, op).op,
    });
    if (httpSafeguard.gated) {
      return json({ ...httpSafeguard.envelope, infra: refuseInfra(), ...confirmConsentHonesty() }, 400, extra);
    }
    if (httpSafeguard.read_only) {
      const slug = String((args && (args.slug || args.name || args.product)) || "");
      // AZNews look rule: an unconfirmed read is a preview, never a look. No look receipt is minted.
      if (slug === "4dmap" && /^news_/.test(String(httpSafeguard.access && httpSafeguard.access.op))) {
        args = { ...args, dry_run: true };
      }
    }
    if (httpSafeguard.dry_run && !backgroundAsk) {
      const entered = await enterFragGate({ name: "fraggate_call", args, registry, bySlug: BY_SLUG, dryRun: true });
      if (!entered.proceed) {
        return json({ ...entered.envelope, ...confirmConsentHonesty(), infra: refuseInfra() }, 400, extra);
      }
      const preview = await dryRunCatalogPreview("fraggate_call", args);
      if (preview && preview.proceed === false) {
        return json({ ...preview.envelope, ...confirmConsentHonesty(), infra: previewInfra() }, 400, extra);
      }
      return json({ ...dryRunAllowedEnvelope("fraggate_call", args), infra: previewInfra() }, 200, extra);
    }
    if ((isTruthyFlag(args.background) || args.job_id) && !(await import("./production.js")).scopeMutantSkips("fraggate-background")) {
      const ws = await workspaceBlock(request, env, args);
      if (ws) return json({ ...ws, infra: refuseInfra(), ...confirmConsentHonesty() }, ws.status || 401, extra);
    }
    if (isTruthyFlag(args.dry_run) && (isTruthyFlag(args.background) || args.job_id)) {
      const preview = previewCatalogAdmission(args, registry, BY_SLUG);
      if (preview && preview.proceed === false) {
        return json({ ...preview.envelope, ...confirmConsentHonesty(), infra: previewInfra() }, 400, extra);
      }
      return json({ ...dryRunAllowedEnvelope("fraggate_call", args), infra: previewInfra() }, 200, extra);
    }
    if (isTruthyFlag(args.background) || args.job_id) {
      const outcome = await beginBackground({
        env,
        ctx,
        args,
        registry,
        bySlug: BY_SLUG,
        run: async () => {
          const shot = await dispatchSideEffect("fraggate_call", args, () => fraggateCall(args, registry, BY_SLUG, env, request), { request });
          return shot.special ? shot.body : shot.result;
        },
      });
      const body = outcome.kind === "door" ? outcome.body : outcome.view;
      const status =
        body && body.code === "job_not_found" ? 404 : body && body.ok === false ? Number(body.status) || 400 : 200;
      const infra = body && body.infra ? body.infra : infraFromDoorBody(body);
      return json({ ...body, infra, ...confirmConsentHonesty() }, status, extra);
    }
    const guard = await import("./receipt-guard.js");
    const guarded = await guard.guardToolCall({
      store: env && env.CHAINLOCK ? storeFor(env) : null,
      request,
      name: "fraggate_call",
      args,
      schemaHash: await toolsSchemaHash(env),
      runtimeEnv: env,
      call: async () => {
        const shot = await dispatchSideEffect("fraggate_call", args, async () => {
          const b = await fraggateCall(args, registry, BY_SLUG, env, request);
          return { envelope: b };
        }, { request });
        if (shot.special) return { envelope: shot.body };
        return shot.result;
      },
    });
    const body = guarded.envelope;
    const status = body.ok === false ? Number(body.status) || (body.code === "SCHEMA-DRIFT" ? 409 : 400) : 200;
    return json({ ...body, infra: infraFromDoorBody(body), ...confirmConsentHonesty() }, status, extra);
  }
  return json(
    {
      error: "not found",
        hint: "GET /v1/fraggate  GET /v1/fraggate/list  GET /v1/fraggate/describe?name=  GET /v1/fraggate/software  POST /v1/fraggate/verify  POST /v1/fraggate/call",
    },
    404,
  );
}

async function handlePull(env, product, origin, extra) {
  const fetched = await fetchProductSkill(env, product, upstreamFetch);
  const skillText = fetched.text || fallbackSkillMarkdown(product, origin);
  return json(
    pullRecord(product, origin, skillText, { skill_source: fetched.source || "fallback" }),
    200,
    extra,
  );
}

async function handlePullSkill(env, product, origin, extra) {
  const fetched = await fetchProductSkill(env, product, upstreamFetch);
  const text = fetched.text || fallbackSkillMarkdown(product, origin);
  const headers = {
    ...(extra || {}),
    "X-Aziel-Skill-Source": fetched.source || "fallback",
  };
  return markdownResponse(text, headers);
}

async function serveOgCard(request, env, extraHeaders = {}) {
  const headers = {
    "Cache-Control": "public, max-age=86400",
    ...corsHeaders(),
    ...securityHeaders("api"),
    "X-Robots-Tag": "index, follow, max-snippet:-1, max-image-preview:large",
    ...extraHeaders,
    "Content-Type": "image/png",
  };
  if (env && env.ASSETS && typeof env.ASSETS.fetch === "function") {
    try {
      const res = await env.ASSETS.fetch(new Request(new URL(OG_IMAGE_PATH, request.url)));
      if (res && res.ok) {
        const buf = await res.arrayBuffer();
        return new Response(buf, { status: 200, headers });
      }
    } catch {
      /* hermetic fallback reads public/og.png */
    }
  }
  try {
    return new Response(ogCardBytes(), { status: 200, headers });
  } catch {
    return json({ error: "og image unavailable" }, 404);
  }
}

async function serveSigil(request, env) {
  const headers = {
    "Content-Type": "image/png",
    "Cache-Control": "public, max-age=86400",
    "X-Aziel-Sigil": "Everblooming",
    ...corsHeaders(),
  };
  if (env && env.ASSETS && typeof env.ASSETS.fetch === "function") {
    try {
      const res = await env.ASSETS.fetch(new Request(new URL("/sigil.png", request.url)));
      if (res && res.ok) {
        const buf = await res.arrayBuffer();
        return new Response(buf, { status: 200, headers });
      }
    } catch {
      /* fall through */
    }
  }
  const fallbacks = process.env.AZIEL_HERMETIC === "1" ? [] : [
    "https://www.azielcorpuslibrary.net/sigil.png",
    "https://foldlock-download-tracker.vibelock.workers.dev/sigil.png",
  ];
  for (const src of fallbacks) {
    try {
      const res = await fetch(src, { headers: { "User-Agent": DEFAULT_UA }, signal: AbortSignal.timeout(2500) });
      if (res.ok) {
        const buf = await res.arrayBuffer();
        return new Response(buf, { status: 200, headers });
      }
    } catch {
      /* next */
    }
  }
  return json({ error: "sigil unavailable" }, 502);
}

async function gateInbound(request, env, jsonReply) {
  const url = new URL(request.url);
  const method = String(request.method || "GET").toUpperCase();
  if (method === "OPTIONS") return { request, response: null };
  const blocked = isRouteBlocked(env, url.origin, url.pathname);
  if (blocked && isExecPath(url.pathname)) {
    const refuse = blockedRouteRefuse(blocked, url.origin, env);
    return {
      request,
      response: jsonReply(refuse, refuse.status || 503),
    };
  }
  const kind = requestLimitKind(url.pathname, method);
  if (kind) {
    const decision = await doorRateLimitDecision(env, request, kind);
    if (!decision.ok) {
      return {
        request,
        response: jsonReply(
          { ...rateLimitFailBody(decision), ban_survival: rateLimitFailoverCite(decision, url.origin, env) },
          429,
          rateLimitFailHeaders(decision),
        ),
      };
    }
  }
  if (method !== "POST" && method !== "PUT" && method !== "PATCH") {
    return { request, response: null };
  }
  const capped = await readCappedBytes(request, MAX_BODY_BYTES);
  if (!capped.ok) {
    return { request, response: jsonReply(capped.refuse, 413) };
  }
  const rebuilt = rebuildRequest(request, capped.bytes);
  if (capped.bytes && capped.bytes.byteLength) {
    const parsed = parseJsonBytes(capped.bytes);
    if (parsed.ok) {
      const stats = jsonStructureStats(parsed.value);
      if (stats.too_deep || stats.too_wide) {
        return { request: rebuilt, response: jsonReply(bodyTooDeepRefuse(stats), 400) };
      }
    }
  }
  return { request: rebuilt, response: null };
}

async function handleRequest(request, env, ctx) {
    const url = new URL(request.url);
    const origin = originOf(request);
    const extra = (path) => linkHeaders(origin, path);
    const pasteCache = (path) => ({ ...extra(path), ...catalogCacheHeaders() });

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (tokenPresentedInQuery(request)) {
      return json(tokenQueryRefuse(), 400, extra(url.pathname));
    }

    if (request.method === "GET" || request.method === "HEAD") {
      const discovery = mcpDiscoveryKind(url.pathname);
      if (discovery === "server-card") {
        return asHead(
          request,
          json(mcpServerCard(origin, env), 200, authorityLinkHeaders(origin, url.pathname)),
        );
      }
      if (discovery === "oauth-protected-resource") {
        return asHead(
          request,
          json(oauthProtectedResource(origin, env), 200, authorityLinkHeaders(origin, url.pathname)),
        );
      }
    }

    if (url.pathname === "/" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(
        request,
        html(catalogHtml(origin, {}, env), { ...extra("/"), ...catalogCacheHeaders() }),
      );
    }

    if (
      (url.pathname === SOFTWARE_PRETTY_PATH || url.pathname === `${SOFTWARE_PRETTY_PATH}/`) &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      return asHead(
        request,
        await servePackedSoftware(request, env, origin, {
          force_html: true,
          canonical: SOFTWARE_PRETTY_PATH,
        }),
      );
    }

    if (
      (url.pathname === AZIEL_HANDLES_PATH || url.pathname === `${AZIEL_HANDLES_PATH}/`) &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      const wantJson = url.searchParams.get("format") === "json";
      if (wantJson) {
        return asHead(request, json(azielHandlesJson(origin), 200, extra(AZIEL_HANDLES_PATH)));
      }
      return asHead(
        request,
        html(azielPageHtml(origin), { ...extra(AZIEL_HANDLES_PATH), ...catalogCacheHeaders() }),
      );
    }

    if ((url.pathname === "/agents" || url.pathname === "/agents/") && (request.method === "GET" || request.method === "HEAD")) {
      // AGENT-SUBNET-1.0 human viewer (public counts; signed-statement scoped rows).
      const { agentsPageHtml } = await import("./agent-subnet.js");
      return asHead(request, html(agentsPageHtml(origin), { ...extra("/agents") }));
    }

    if ((url.pathname === "/workspace" || url.pathname === "/workspace/") && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(
        request,
        html(workspacePageHtml(origin, PRODUCTS, PAGE_CSS), { ...extra("/workspace"), ...catalogCacheHeaders() }),
      );
    }

    if (url.pathname === "/operator" || url.pathname === "/operator/") {
      let result = null;
      if (request.method === "POST") {
        const ctype = String(request.headers.get("content-type") || "").toLowerCase();
        if (ctype.includes("json")) {
          return json(
            {
              ok: false,
              code: "AZOS-FORM",
              error: "POST /operator expects form fields. A JSON body was not read.",
              executed: false,
              written: false,
            },
            400,
            extra(url.pathname),
          );
        }
        let form;
        try {
          form = await request.formData();
        } catch {
          return json(
            {
              ok: false,
              code: "AZOS-FORM",
              error: "POST /operator expects form fields. The body was not read.",
              executed: false,
              written: false,
            },
            400,
            extra(url.pathname),
          );
        }
        const slug = String(form.get("slug") || "").trim().toLowerCase();
        const op = String(form.get("op") || "").trim();
        const fields = {};
        for (const [key, value] of form.entries()) fields[key] = value;
        const { MCP_PIN_SPEC, commitOperatorRepin, namedMcpServer, runNamedDoor, stripServerMeta } = await import("./mcp-pin.js");
        const named = namedMcpServer(fields);
        const wantsRepin = fields.mcp_pin_confirm === "true" || fields.mcp_pin_confirm === true;
        if (wantsRepin) {
          const repin = await commitOperatorRepin(request, env, fields);
          result = {
            ok: repin.ok === true,
            code: repin.code,
            line: String(repin.code || "") + (repin.message ? ". " + repin.message : ""),
            written: repin.written === true,
            live: false,
            in_memory: true,
            durable: false,
            executed: false,
          };
        } else if (named.present) {
          const out = await runNamedDoor({
            src: fields,
            env,
            tool: op || slug,
            slug,
            dispatch: async () => {
              const ran = await executeLocal({
                slug,
                op,
                payload: stripServerMeta(operatorPayload(form)),
                ranIn: "aziel-runtime",
                env,
              });
              return ran && ran.responseText ? JSON.parse(ran.responseText) : { code: "AZOS-UNKNOWN", lattice_receipt: { present: false, chained: false, missing: true } };
            },
          });
          result = out && out.spec === MCP_PIN_SPEC && out.refusal_receipt
            ? { ok: false, code: out.code, executed: false, live: false }
            : out;
        } else {
          const ran = await executeLocal({
            slug,
            op,
            payload: operatorPayload(form),
            ranIn: "aziel-runtime",
            env,
          });
          result = ran && ran.responseText ? JSON.parse(ran.responseText) : { code: "AZOS-UNKNOWN", lattice_receipt: { present: false, chained: false, missing: true } };
        }
      } else if (request.method !== "GET" && request.method !== "HEAD") {
        return json({ ok: false, code: "AZOS-METHOD" }, 405, extra(url.pathname));
      }
      return asHead(request, html(operatorPageHtml(origin, result), extra("/operator")));
    }

    if (
      (url.pathname === "/download" ||
        url.pathname === "/v1/download" ||
        url.pathname === "/v1/suite/download") &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      const registry = registryFor(PRODUCTS);
      const pack = buildSuitePack({
        origin,
        products: PRODUCTS,
        registry,
        extra: { runtimeVersion: RUNTIME_VERSION },
      });
      return asHead(
        request,
        json(pack, 200, { ...extra(url.pathname), ...suitePackResponseHeaders() }),
      );
    }

    if (url.pathname === "/ark/signin" && (request.method === "GET" || request.method === "HEAD")) {
      // USER-SIGNIN-ARK-1.0 §12.2: static, no-network key helper (credentials never leave the page).
      return new Response(request.method === "HEAD" ? null : injectSiteFooter(signinHelperHtml()), { status: 200, headers: SIGNIN_HELPER_HEADERS });
    }
    if ((url.pathname === "/about" || url.pathname === "/v1/about") && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(
        request,
        html(aboutPageHtml(origin, PAGE_CSS + HUMAN_UI_CSS, resolveCallingName(env)), { ...extra("/about"), ...catalogCacheHeaders() }),
      );
    }

    if (url.pathname === "/robots.txt" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, text(robotsTxt(origin, env), extra("/robots.txt")));
    }

    if (url.pathname === "/sitemap.xml" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, xml(sitemapXml(origin), extra("/sitemap.xml")));
    }

    if (url.pathname === SITE_RSS_ALIAS && (request.method === "GET" || request.method === "HEAD")) {
      return new Response(null, {
        status: 301,
        headers: {
          Location: `${CATALOG_HOST}${SITE_RSS_PATH}`,
          ...corsHeaders(),
        },
      });
    }

    if (url.pathname === SITE_RSS_PATH && (request.method === "GET" || request.method === "HEAD")) {
      const catalog = softwareCatalogBody(CATALOG_HOST, env);
      return asHead(
        request,
        rssXml(
          siteRssXml(CATALOG_HOST, { updatedAt: catalog.updated_at, softwareCount: catalog.count }),
          linkHeaders(CATALOG_HOST, SITE_RSS_PATH),
        ),
      );
    }

    if (
      (url.pathname === SITE_ATOM_PATH || url.pathname === SITE_FEED_JSON_PATH) &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      const catalog = softwareCatalogBody(CATALOG_HOST, env);
      const feedOptions = { updatedAt: catalog.updated_at, softwareCount: catalog.count };
      if (url.pathname === SITE_ATOM_PATH) {
        return asHead(
          request,
          atomXml(siteAtomXml(CATALOG_HOST, feedOptions), linkHeaders(CATALOG_HOST, SITE_ATOM_PATH)),
        );
      }
      return asHead(
        request,
        feedJson(siteFeedJson(CATALOG_HOST, feedOptions), linkHeaders(CATALOG_HOST, SITE_FEED_JSON_PATH)),
      );
    }

    if (url.pathname === CITATION_CFF_PATH && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, yaml(citationCff(), extra(CITATION_CFF_PATH)));
    }

    if (url.pathname === TDMREP_PATH && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, tdmrep(TDMREP_BODY, extra(TDMREP_PATH)));
    }

    if (url.pathname === LLMS_FULL_PATH && (request.method === "GET" || request.method === "HEAD")) {
      const registry = registryFor(PRODUCTS);
      const digest = await registryDigest(registry);
      const manifest = JSON.stringify(
        runtimeManifest(origin, PRODUCTS, {
          registry_digest: digest,
          fraggate: registrySummary(registry, digest),
          env,
        }),
        null,
        2,
      );
      return asHead(
        request,
        text(
          llmsFullTxt({
            llms: llmsTxt(origin, env),
            skill: runtimeSkillMarkdown(origin, PRODUCTS, env),
            manifest,
          }),
          extra(LLMS_FULL_PATH),
        ),
      );
    }

    if (url.pathname === OG_IMAGE_PATH && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, await serveOgCard(request, env, extra(OG_IMAGE_PATH)));
    }

    if (url.pathname === "/sitemap-index.xml" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, xml(sitemapIndexXml(origin, PRODUCTS, SITEMAP_LASTMOD), extra("/sitemap-index.xml")));
    }

    if (isIndexNowKeyPath(url.pathname) && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, text(indexNowKeyBody(), extra(url.pathname)));
    }

    {
      const llmsCanon = llmsBodyCanonical(url.pathname);
      if (llmsCanon && (request.method === "GET" || request.method === "HEAD")) {
        return asHead(request, text(llmsTxt(origin, env), extra(llmsCanon)));
      }
    }

    if (url.pathname === "/adopt.json" && (request.method === "GET" || request.method === "HEAD")) {
      const catalog = softwareCatalogBody(origin, env);
      return asHead(request, json(adoptCard({ origin, env, catalog }), 200, extra("/adopt.json")));
    }

    if (url.pathname === "/openapi/adopt-actions.json" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, json(adoptActionsOpenApi(origin), 200, extra("/openapi/adopt-actions.json")));
    }

    if (url.pathname === "/install/cursor.json" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, json(cursorInstallSnippet(origin), 200, pasteCache("/install/cursor.json")));
    }

    if (url.pathname === "/install/claude-desktop.json" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, json(claudeDesktopInstallSnippet(origin), 200, pasteCache("/install/claude-desktop.json")));
    }

    if (url.pathname === "/install/vscode.json" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, json(vscodeInstallSnippet(origin), 200, pasteCache("/install/vscode.json")));
    }

    if (url.pathname === "/install/lmstudio.json" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, json(lmStudioInstallSnippet(origin), 200, pasteCache("/install/lmstudio.json")));
    }

    if (url.pathname === "/install/chatgpt.md" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, text(chatgptInstallMarkdown(origin), pasteCache("/install/chatgpt.md")));
    }

    if (url.pathname === "/connect/" && (request.method === "GET" || request.method === "HEAD")) {
      return new Response(request.method === "HEAD" ? null : "", {
        status: 301,
        headers: {
          Location: "/connect",
          ...corsHeaders(),
          ...catalogCacheHeaders(),
        },
      });
    }

    if (url.pathname === "/connect" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, html(connectPageHtml(origin), pasteCache("/connect")));
    }

    if (url.pathname === "/server.json" && (request.method === "GET" || request.method === "HEAD")) {
      const served = serverJsonDecision(origin, env);
      return asHead(request, json(served.body, served.status, extra("/server.json")));
    }

    if (url.pathname === "/v1/clients.json" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, json(clientMatrix(origin), 200, extra("/v1/clients.json")));
    }

    if (url.pathname === "/glama.json" && (request.method === "GET" || request.method === "HEAD")) {
      const served = glamaStaticCard();
      return asHead(request, json(served.body, served.status, extra("/glama.json")));
    }

    {
      const helpBody = helpTxtForPath(url.pathname, origin);
      if (helpBody && (request.method === "GET" || request.method === "HEAD")) {
        return asHead(request, text(helpBody, extra(url.pathname)));
      }
    }

    if (url.pathname === "/security-controls" && (request.method === "GET" || request.method === "HEAD")) {
      const { securityControlsTxt } = await import("./security-controls.js");
      return asHead(request, text(securityControlsTxt(origin), extra("/security-controls")));
    }

    if (
      (url.pathname === "/runtime/identity.jsonld" ||
        url.pathname === "/identity.jsonld" ||
        url.pathname === "/.well-known/person.jsonld") &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      return asHead(
        request,
        json(runtimeIdentityJsonLd(origin, env), 200, {
          ...extra(url.pathname),
          "Content-Type": "application/ld+json; charset=utf-8",
        }),
      );
    }

    if (
      (url.pathname === "/runtime/graph.jsonld" || url.pathname === "/graph.jsonld") &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      return asHead(
        request,
        json(runtimeGraphJsonLd(origin, env), 200, {
          ...extra(url.pathname),
          "Content-Type": "application/ld+json; charset=utf-8",
        }),
      );
    }

    if (
      (url.pathname === "/runtime" || url.pathname === "/runtime/") &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      return asHead(
        request,
        json(runtimeSelfJsonLd(origin, env), 200, {
          ...extra("/runtime/"),
          "Content-Type": "application/ld+json; charset=utf-8",
        }),
      );
    }

    if (url.pathname === "/person.jsonld" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(
        request,
        json(personIndexJsonLd(origin, resolveCallingName(env), env), 200, {
          ...extra("/person.jsonld"),
          "Content-Type": "application/ld+json; charset=utf-8",
        }),
      );
    }

    if (
      (url.pathname === "/who-is" || url.pathname === "/who-is-aziel-eliab.txt") &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      return asHead(
        request,
        text(
          `${whoIsTxt(origin, resolveCallingName(env), env)}\n${fleetWhoIsBlock(origin)}`,
          extra(url.pathname),
        ),
      );
    }

    // AZ-LOCKSTEP-1.0: one contract + one design source for runtime, AZInterface, AZ-OS (read-only).
    if (
      (url.pathname === "/v1/lockstep" || url.pathname === "/design/tokens.json" || url.pathname === "/design/tokens.css") &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      const { lockstepDocument, designCss } = await import("./lockstep/contract.js");
      if (url.pathname === "/design/tokens.css") {
        return asHead(request, new Response(designCss(), { status: 200, headers: { ...extra(url.pathname), "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=300" } }));
      }
      if (url.pathname === "/design/tokens.json") {
        const { DESIGN_TOKENS } = await import("./lockstep/design-tokens.js");
        return asHead(request, json(DESIGN_TOKENS, 200, extra(url.pathname)));
      }
      const doc = await lockstepDocument(PRODUCTS);
      // Live, deploy-dependent signing facts sit OUTSIDE the pinned contract (contract_sha256 is unchanged).
      // contract.flags.receipts_signed is the static cross-leg floor ("the shared contract claims no receipt
      // signing"); the live answer is signing_scope, the same object /v1/receipt-key serves.
      const { signingScope } = await import("./receipt-signing.js");
      const signing_scope = await signingScope(env);
      return asHead(request, json({ ok: true, ...doc, signing_scope, contract_flag_note: "contract.flags.receipts_signed and contract.states.signing are fixed because they are pinned in the shared contract hash (contract_sha256); changing them needs a pin bump and both peers (AZInterface, AZ-OS) re-vendoring. They are not this deploy's status; see signing_scope (same source as /v1/receipt-key)", git_sha: (env && env.GIT_SHA) || null, writes: false }, 200, extra(url.pathname)));
    }

    if (url.pathname === "/cite.json" && (request.method === "GET" || request.method === "HEAD")) {
      const injected = doiInjectionRefuse(url.searchParams.get("doi"));
      if (injected) {
        return asHead(request, json(injected, 400, extra("/cite.json")));
      }
      return asHead(request, json(citeJson(origin, env), 200, extra("/cite.json")));
    }

    if (isShelvesPath(url.pathname)) {
      const out = dispatchShelvesHttp(request.method, url.pathname, origin);
      if (out) {
        return respondHumanOrJson(request, url.pathname, out, extra(url.pathname));
      }
    }

    if (isManifestPath(url.pathname) && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(
        request,
        json(webManifest(origin, env), 200, {
          ...extra(url.pathname),
          "Content-Type": "application/manifest+json; charset=utf-8",
        }),
      );
    }

    if (isSurvivalPath(url.pathname)) {
      const out = dispatchSurvivalHttp(request.method, url.pathname, origin, env);
      if (out) {
        return respondHumanOrJson(request, url.pathname, out, {
          ...extra(url.pathname),
          ...(out.status === 200 ? survivalCacheHeaders() : {}),
        });
      }
    }

    if (isPlatformPath(url.pathname)) {
      const out = dispatchPlatformsHttp(request.method, url.pathname, origin, env);
      if (out) {
        return respondHumanOrJson(request, url.pathname, out, extra(url.pathname));
      }
    }

    // AZAI-LATTICE-ROUTE-1.0 (lattice plan step 6): read-only whole-lattice review. Public like chainlock_verify; 0 writes; not an MCP tool.
    if (url.pathname === "/v1/azai/lattice" && (request.method === "GET" || request.method === "HEAD")) {
      const { reviewLattice } = await import("./azai-lattice-monitor.js");
      const { storeFor } = await import("./chainlock/store.js");
      try {
        const body = await reviewLattice(storeFor(env));
        if (url.searchParams.get("legs") === "1") {
          const { compareLegTips } = await import("./azai-leg-tips.js");
          body.cross_leg = await compareLegTips(env);
          if (!body.cross_leg.ok) body.ok = false;
        }
        return asHead(request, json(body, 200, { "Cache-Control": "no-store" }));
      } catch (err) {
        return asHead(request, json({ ok: false, code: "AZAI-LATTICE-UNAVAILABLE", read_only: true, writes: 0, message: "The lattice could not be read, so no review was produced (fail closed)." }, 503, { "Cache-Control": "no-store" }));
      }
    }

    if (url.pathname === "/v1/skill" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(
        request,
        markdownResponse(runtimeSkillMarkdown(origin, PRODUCTS, env), {
          ...authorityLinkHeaders(origin, "/v1/skill"),
        }),
      );
    }

    if (
      (url.pathname === "/v1/runtime.json" || url.pathname === "/v1/runtime") &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      const canon = "/v1/runtime.json";
      const registry = registryFor(PRODUCTS);
      const digest = await registryDigest(registry);
      return asHead(
        request,
        json(
          runtimeManifest(origin, PRODUCTS, { registry_digest: digest, fraggate: registrySummary(registry, digest), env }),
          200,
          authorityLinkHeaders(origin, canon),
        ),
      );
    }

    if (url.pathname === "/v1/fraggate" || url.pathname.startsWith("/v1/fraggate/") || url.pathname === "/v1/ark/account") {
      return handleFraggateHttp(request, url, origin, env, ctx);
    }

    if (url.pathname === "/v1/bundle" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, json(bundleJson(origin, PRODUCTS), 200, extra("/v1/bundle")));
    }

    if (url.pathname === "/sw.js" || url.pathname.startsWith("/v1/ui/")) {
      const held = await dispatchUiHold(request, url, env);
      if (held && held.kind === "script") {
        return asHead(
          request,
          new Response(held.body, {
            status: held.status,
            headers: {
              "Content-Type": "application/javascript; charset=utf-8",
              "Cache-Control": "no-cache",
              "Service-Worker-Allowed": "/",
              "Content-Security-Policy": "default-src 'none'; connect-src 'self'",
              "X-Content-Type-Options": "nosniff",
            },
          }),
        );
      }
      if (held) return asHead(request, json(held.body, held.status || 200, extra(url.pathname)));
    }

    if (url.pathname === "/v1/delegated/backchannel-logout" && request.method === "POST") {
      // RIB-078: back-channel logout intake. Operator token required. Raw tokens are not stored.
      const { extractRuntimeToken, tokenSecret, timingSafeEqualString } = await import("./production.js");
      const presented = extractRuntimeToken(request);
      const secret = tokenSecret(env);
      if (!secret || !presented || !timingSafeEqualString(presented, secret)) {
        return json({ ok: false, code: presented ? "token_mismatch" : "token_required", executed: false }, presented ? 403 : 401);
      }
      let body = null;
      try {
        body = await request.json();
      } catch {
        body = null;
      }
      const { backchannelLogout } = await import("./delegated-sid.js");
      const out = await backchannelLogout({
        session_id: body && (body.session_id || body.sid),
        reason: body && body.reason,
        at: body && body.at,
        env,
      });
      return json({ ...out, live: false, spec: "AZRT-DELEGATED-SID-1.0" }, out.ok ? 200 : 400);
    }

    if (url.pathname === "/v1/harness/diff" && request.method === "POST") {
      let body = null;
      try {
        body = await request.json();
      } catch {
        body = null;
      }
      const { harnessDiffFromBody } = await import("./harness-fingerprint.js");
      const out = harnessDiffFromBody(body);
      return json(out.body, out.status);
    }

    if (routePath(url.pathname) === "/v1/session/open" || routePath(url.pathname).startsWith("/v1/session/")) {
      // Decoded controls, line separators, and any non-ASCII character are not
      // a canonical session path. 404 before the session handler, so nothing runs
      // and the decoded path never reaches a header. Main returns 404 for these.
      if (!pathFitsHeader(routePath(url.pathname)) || !pathFitsHeader(url.pathname)) {
        return json({ error: "not found" }, 404);
      }
      await toolsSchemaHash(env);
      return handleSessionRequest(request, env, { json, extra, PRODUCTS, BY_SLUG, upstreamFetch });
    }

    if (url.pathname === "/v1/pull" && request.method === "GET") {
      const all = url.searchParams.get("all");
      if (all === "1" || all === "true") {
        return json(bundleJson(origin, PRODUCTS), 200, extra("/v1/pull"));
      }
      const raw = url.searchParams.get("slug") || url.searchParams.get("product");
      const key = resolveSlug(raw, BY_SLUG);
      if (!key) {
        return json(
          { error: "unknown product", slug: raw, hint: "GET /v1/pull?all=1 or /v1/pull/{slug}", known: PRODUCTS.map((p) => p.slug) },
          404,
        );
      }
      return handlePull(env, BY_SLUG[key], origin, extra(`/v1/pull/${key}`));
    }

    const pullSkill = url.pathname.match(/^\/v1\/pull\/([a-z0-9.-]+)\/skill$/i);
    if (pullSkill && request.method === "GET") {
      const key = resolveSlug(pullSkill[1], BY_SLUG);
      if (!key) {
        return json({ error: "unknown product", slug: pullSkill[1], known: PRODUCTS.map((p) => p.slug) }, 404);
      }
      return handlePullSkill(env, BY_SLUG[key], origin, extra(`/v1/pull/${key}/skill`));
    }

    const pullOne = url.pathname.match(/^\/v1\/pull\/([a-z0-9.-]+)$/i);
    if (pullOne && request.method === "GET") {
      const key = resolveSlug(pullOne[1], BY_SLUG);
      if (!key) {
        return json({ error: "unknown product", slug: pullOne[1], known: PRODUCTS.map((p) => p.slug) }, 404);
      }
      return handlePull(env, BY_SLUG[key], origin, extra(`/v1/pull/${key}`));
    }

    if (
      (url.pathname === "/v1/software" || url.pathname === "/v1/software.json") &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      return asHead(request, await servePackedSoftware(request, env, origin));
    }

    if (url.pathname === "/v1/update/manifest" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(
        request,
        json(
          updateManifest(origin, PRODUCTS, softwareExtra(env)),
          200,
          catalogLinkHeaders(origin, "/v1/update/manifest"),
        ),
      );
    }

    if (url.pathname === "/v1/update/check" && (request.method === "GET" || request.method === "HEAD")) {
      const body = updateCheck(
        {
          slug: url.searchParams.get("slug") || url.searchParams.get("product") || "",
          version: url.searchParams.get("version") || url.searchParams.get("current") || "",
        },
        origin,
        PRODUCTS,
        softwareExtra(env),
      );
      const status = body.status || (body.ok === false ? 404 : 200);
      const { status: _drop, ...payload } = body;
      return asHead(request, json(payload, status, catalogLinkHeaders(origin, "/v1/update/check")));
    }

    if (url.pathname === "/v1/catalog.json" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, json(
        {
          ok: true,
          role: RUNTIME_ROLE,
          layer: RUNTIME_LAYER,
          ...catalogHubFields(origin, env),
          title: CATALOG_TITLE,
          version: RUNTIME_VERSION,
          catalog: origin + "/",
          skill: origin + "/v1/skill",
          runtime: origin + "/v1/runtime.json",
          ready: origin + "/v1/ready",
          uses: origin + "/v1/uses",
          stats: socialStatusField(origin),
          social_status: socialStatusField(origin),
          session: origin + "/v1/session/open",
          bundle: origin + "/v1/bundle",
          ...honestyFields(PRODUCTS.map((p) => p.slug)),
          authoritySnapshot: authoritySnapshot(PRODUCTS.map((p) => p.slug), env),
          version_history: VERSION_HISTORY,
          license: "Apache-2.0",
          door: "fraggate",
          kernel: false,
          kernel_repo_url: FRAGGATE_GITHUB,
          fraggate: fraggateHubCard(origin),
          extras: catalogExtraCards(origin),
          extras_note: CATALOG_EXTRAS_NOTE,
          software: origin.replace(/\/$/, "") + "/v1/software",
          fraggate_software: origin.replace(/\/$/, "") + "/v1/fraggate/software",
          update_check: updateCheckUrl(origin),
          update_manifest: origin.replace(/\/$/, "") + "/v1/update/manifest",
          semantic_bridge: semanticBridgeCiteField(origin),
          redline: redlineCiteField(),
          tls: redlineCiteField().tls,
          website_designs: websiteDesignsField(origin),
          shelves: shelvesCiteField(origin),
          cold_multi_shelf: COLD_MULTI_SHELF,
          count: PRODUCTS.length,
          ...healthCountFields(PRODUCTS),
          products: PRODUCTS.map((p) => catalogRecord(p, origin)),
        },
        200,
        authorityLinkHeaders(origin, "/v1/catalog.json"),
      ));
    }

    if (url.pathname === "/openapi.json" && (request.method === "GET" || request.method === "HEAD")) {
      return asHead(request, json(await combinedOpenApi(request, env), 200, extra("/openapi.json")));
    }

    if (url.pathname === "/v1/azvpn/ws") {
      const { attachWebSocket } = await import("./engines/azvpn/engine.js");
      return attachWebSocket(request);
    }

    if (routePath(url.pathname) === "/v1/mesh" || routePath(url.pathname).startsWith("/v1/mesh/")) {
      let payload = {};
      if (request.method === "POST") {
        try {
          payload = await request.json();
        } catch {
          payload = {};
        }
      }
      let meshRole = "";
      const meshPath = routePath(url.pathname);
      const meshScoped = {
        "/v1/mesh/join": "mesh_join",
        "/v1/mesh/leave": "mesh_leave",
        "/v1/mesh/heartbeat": "mesh_heartbeat",
        "/v1/mesh/broadcast": "mesh_broadcast",
        "/v1/mesh/enable": "mesh_enable",
      }[meshPath];
      const sotSync = meshPath === "/v1/mesh/sot-sync";
      if (request.method === "POST" && (meshScoped || sotSync)) {
        const meshTool = sotSync ? "fraggate_call" : meshScoped;
        const scopeArgs = sotSync
          ? { slug: "mesh", op: "sot-sync", confirm: payload.confirm === true, dry_run: payload.dry_run === true }
          : payload;
        const { extractRuntimeToken, scopeMutantSkips } = await import("./production.js");
        const presented = extractRuntimeToken(request);
        const authHeader = request.headers.get("authorization") || request.headers.get("x-aziel-runtime-token") || "";
        if ((presented || String(authHeader).trim()) && !scopeMutantSkips("mesh:" + meshTool)) {
          const scopeGuard = await import("./receipt-guard.js");
          const blocked = await scopeGuard.refuseIfOutOfScope({
            store: env && env.CHAINLOCK ? storeFor(env) : null,
            request,
            name: meshTool,
            args: scopeArgs,
            schemaHash: await toolsSchemaHash(env),
            env,
          });
          if (blocked) {
            return asHead(
              request,
              json({ ...blocked.body, ...confirmConsentHonesty() }, blocked.status, authorityLinkHeaders(origin, url.pathname)),
            );
          }
          const { effectiveScope, SCOPE_OPERATOR, scopeRefuseEnvelope, CONFIRM_REQUIRED, riskTierFor, RISK_HIGH } = await import("./tool-scope.js");
          const who = effectiveScope(request, env);
          if (who.scope !== SCOPE_OPERATOR && payload.confirm !== true) {
            const body = scopeRefuseEnvelope({
              code: CONFIRM_REQUIRED,
              requested_tool: meshTool,
              risk_tier: riskTierFor(meshTool) || RISK_HIGH,
              cost_incurring: false,
            });
            return asHead(request, json({ ...body, ...confirmConsentHonesty() }, 400, authorityLinkHeaders(origin, url.pathname)));
          }
        }
      }
      if (request.method === "POST" && meshPath === "/v1/mesh/agents/receipts") {
        const viewSafeguard = evaluateMutateSafeguard("fraggate_call", {
          slug: "mesh",
          op: "agent-receipts",
          payload,
          confirm: payload && payload.confirm,
          dry_run: payload && payload.dry_run,
        });
        if (viewSafeguard.gated) {
          return asHead(
            request,
            json({ ...viewSafeguard.envelope, ...confirmConsentHonesty() }, 400, authorityLinkHeaders(origin, url.pathname)),
          );
        }
        if (viewSafeguard.dry_run) {
          return asHead(
            request,
            json({ ...dryRunAllowedEnvelope("fraggate_call", { slug: "mesh", op: "agent-receipts", payload }), ...confirmConsentHonesty() }, 200, authorityLinkHeaders(origin, url.pathname)),
          );
        }
      }
      if (request.method === "POST" && meshScoped) {
        const meshSafeguard = evaluateMutateSafeguard(meshScoped, payload);
        if (meshSafeguard.gated) {
          return asHead(
            request,
            json({ ...meshSafeguard.envelope, ...confirmConsentHonesty() }, 400, authorityLinkHeaders(origin, url.pathname)),
          );
        }
        if (meshSafeguard.dry_run) {
          return asHead(
            request,
            json({ ...dryRunAllowedEnvelope(meshScoped, payload), ...confirmConsentHonesty() }, 200, authorityLinkHeaders(origin, url.pathname)),
          );
        }
      }
      if (request.method === "POST") {
        const entered = await enterMeshPost({
          pathname: url.pathname,
          payload,
          registry: registryFor(PRODUCTS),
          bySlug: BY_SLUG,
        });
        meshRole = entered.role || "";
        if (!entered.proceed) {
          return asHead(
            request,
            json(
              { ...entered.envelope, ...confirmConsentHonesty(), fraggate_entered: true, infra: refuseInfra() },
              400,
              authorityLinkHeaders(origin, url.pathname),
            ),
          );
        }
      }
      // AGENT-SUBNET-1.0: a hashed visitor IP for the registration limiter (never stored past the minute).
      // Public requests carry cf-connecting-ip; a peer (AZ-OS / azinterface) over the service binding has
      // none and may forward its own visitor's hash in x-azrt-visitor-ip-h.
      let meshMeta = {};
      if (routePath(url.pathname).startsWith("/v1/mesh/agents")) {
        // IPv6 is cut to its /64 first (agentIpKey). No cf-connecting-ip means a Worker service binding.
        // The same normalized path the dispatcher uses, so // and one percent-decode
        // still carry this visitor's hashed IP instead of the shared "none" bucket.
        meshMeta = await (await import("./agent-subnet.js")).agentMetaOf(request);
      }
      const out = await dispatchMeshHttp(request.method, url.pathname, payload, env, origin, url.searchParams, meshMeta);
      // MESH-ONBOARD-1.0: the one-click installer is served as a shell script.
      if (out && typeof out.text === "string") {
        return new Response(request.method === "HEAD" ? null : out.text, { status: out.status, headers: { "content-type": "text/x-shellscript; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*" } });
      }
      if (isMeshReadPath(url.pathname)) {
        scheduleSuitePresenceFanout(ctx, env, { source: "request-path" });
      }
      const meshTool = `mesh_${meshHttpOp(url.pathname)}`;
      if (
        meshRole === "catalog" &&
        out.status < 400 &&
        chainlockNeed(meshTool) === "acts" &&
        out.body &&
        typeof out.body === "object" &&
        !Array.isArray(out.body)
      ) {
        out.body = {
          ...out.body,
          infra: await ledgerInfra(env, meshTool, { ran: true, role: "catalog" }),
        };
      }
      return asHead(
        request,
        json(out.body, out.status, authorityLinkHeaders(origin, url.pathname)),
      );
    }

    if (routePath(url.pathname) === "/v1/memory" || routePath(url.pathname).startsWith("/v1/memory/")) {
      let payload = {};
      if (request.method === "POST") {
        try {
          payload = await request.json();
        } catch {
          payload = {};
        }
      }
      const memPath = routePath(url.pathname);
      const memPost = {
        "/v1/memory/observe": "observe",
        "/v1/memory/resolve": "resolve",
        "/v1/memory/calibrate": "calibrate",
        "/v1/memory/recall": "recall",
        "/v1/memory/supersede": "supersede",
        "/v1/memory/consolidate": "consolidate",
        "/v1/memory/rebuild-index": "rebuild-index",
      };
      if (memPost[memPath] && request.method === "POST") {
        const memTool = {
          "/v1/memory/observe": "memory_observe",
          "/v1/memory/resolve": "memory_resolve",
          "/v1/memory/calibrate": "memory_calibrate",
          "/v1/memory/recall": "memory_recall",
          "/v1/memory/supersede": "memory_observe",
        }[memPath];
        const skipMem = memPath === "/v1/memory/observe" && (await import("./production.js")).scopeMutantSkips("memory-observe");
        if (!skipMem && memTool) {
          const scopeGuard = await import("./receipt-guard.js");
          const blocked = await scopeGuard.refuseIfOutOfScope({
            store: env && env.CHAINLOCK ? storeFor(env) : null,
            request,
            name: memTool,
            args: payload,
            schemaHash: await toolsSchemaHash(env),
            env,
          });
          if (blocked) {
            return asHead(
              request,
              json({ ...blocked.body, ...confirmConsentHonesty() }, blocked.status, authorityLinkHeaders(origin, url.pathname)),
            );
          }
        }
        if (!skipMem && memPath === "/v1/memory/rebuild-index") {
          const { effectiveScope, SCOPE_OPERATOR, scopeRefuseEnvelope, TOOL_OUT_OF_SCOPE } = await import("./tool-scope.js");
          const presented = (await import("./production.js")).extractRuntimeToken(request);
          const authHeader = request.headers.get("authorization") || request.headers.get("x-aziel-runtime-token") || "";
          if ((presented || String(authHeader).trim()) && effectiveScope(request, env).scope !== SCOPE_OPERATOR) {
            const body = scopeRefuseEnvelope({
              code: TOOL_OUT_OF_SCOPE,
              requested_tool: "memory_rebuild_index",
              risk_tier: "high_risk",
              cost_incurring: false,
            });
            return asHead(
              request,
              json({ ...body, ...confirmConsentHonesty() }, 400, authorityLinkHeaders(origin, url.pathname)),
            );
          }
        }
        if (isTruthyFlag(payload && payload.dry_run)) {
          const preview = memoryDryRunPreview(memPost[memPath], payload);
          return asHead(
            request,
            json(preview, 200, authorityLinkHeaders(origin, url.pathname)),
          );
        }
        if (memTool) {
          const memSafeguard = evaluateMutateSafeguard(memTool, payload);
          if (memSafeguard.gated) {
            return asHead(
              request,
              json({ ...memSafeguard.envelope, ...confirmConsentHonesty() }, 400, authorityLinkHeaders(origin, url.pathname)),
            );
          }
        }
        const registry = registryFor(PRODUCTS);
        const fgArgs = { slug: "memory", name: "memory", op: memPost[memPath], payload };
        const sideTool = { observe: "memory_observe", resolve: "memory_resolve", calibrate: "memory_calibrate", supersede: "memory_supersede", "rebuild-index": "memory_rebuild_index" }[memPost[memPath]];
        let envelope;
        if (sideTool) {
          const shot = await dispatchSideEffect(
            sideTool,
            { ...fgArgs, confirm: payload && payload.confirm, idempotency_key: payload && payload.idempotency_key },
            () => fraggateCall(fgArgs, registry, BY_SLUG, env, request),
            { admitWithoutConfirm: sideTool === "memory_rebuild_index", request },
          );
          envelope = shot.special ? shot.body : shot.result;
        } else {
          envelope = await fraggateCall(fgArgs, registry, BY_SLUG, env, request);
        }
        if (envelope.ok === false) {
          return asHead(request, json(envelope, 400, authorityLinkHeaders(origin, url.pathname)));
        }
        const inner = envelope && envelope.result && typeof envelope.result === "object" && !Array.isArray(envelope.result) ? envelope.result : null;
        const body = inner
          ? (envelope.idempotency_key ? { ...inner, idempotency_key: envelope.idempotency_key } : inner)
          : envelope;
        return asHead(
          request,
          json(body, body && body.ok === false ? 400 : 200, authorityLinkHeaders(origin, url.pathname)),
        );
      }
      const out = await dispatchMemoryHttp(request.method, url.pathname, payload, env, request);
      return asHead(
        request,
        json(out.body, out.status, authorityLinkHeaders(origin, url.pathname)),
      );
    }

    if (routePath(url.pathname) === "/v1/provenance/lookup" || routePath(url.pathname) === "/v1/provenance/receipts" || routePath(url.pathname).startsWith("/v1/provenance/")) {
      let payload = {};
      if (request.method === "POST") {
        try {
          payload = await request.json();
        } catch {
          payload = {};
        }
      } else {
        payload = Object.fromEntries(url.searchParams.entries());
      }
      if (routePath(url.pathname) === "/v1/provenance/receipts" && request.method === "POST") {
        const safeguard = evaluateMutateSafeguard("memory_observe", payload);
        if (safeguard.gated) {
          return asHead(request, json({ ...safeguard.envelope, ...confirmConsentHonesty() }, 400, authorityLinkHeaders(origin, url.pathname)));
        }
        if (safeguard.dry_run) {
          const { registerProvenanceReceipt } = await import("./provenance-soft-bind.js");
          const preview = await registerProvenanceReceipt({ ...(payload || {}), dry_run: true });
          return asHead(request, json({ ...preview, ...confirmConsentHonesty() }, preview.ok === false ? (preview.status || 400) : 200, authorityLinkHeaders(origin, url.pathname)));
        }
      }
      const { dispatchProvenanceHttp } = await import("./provenance-soft-bind.js");
      const out = await dispatchProvenanceHttp(request.method, url.pathname, payload);
      return asHead(request, json(out.body, out.status, authorityLinkHeaders(origin, url.pathname)));
    }

    if (url.pathname === "/v1/azpipe/arch" || url.pathname === "/v1/azpipe" || url.pathname.startsWith("/v1/azpipe/")) {
      const out = dispatchAzpipeArchHttp(request.method, url.pathname);
      return asHead(
        request,
        json(out.body, out.status, authorityLinkHeaders(origin, url.pathname)),
      );
    }

    if (url.pathname === "/v1/qns" || url.pathname.startsWith("/v1/qns/")) {
      let payload = {};
      if (request.method !== "GET" && request.method !== "HEAD") {
        try {
          payload = await request.json();
        } catch {
          payload = {};
        }
      }
      const out = dispatchQnsHttp(request.method, url.pathname, payload);
      return asHead(
        request,
        json(out.body, out.status, authorityLinkHeaders(origin, url.pathname)),
      );
    }

    if (url.pathname === "/v1/interface" || url.pathname === "/v1/interface/forensic" || url.pathname === "/v1/interface/orchestrate") {
      const extraHeaders = authorityLinkHeaders(origin, url.pathname);
      if (request.method === "GET" || request.method === "HEAD") {
        const body = url.pathname === "/v1/interface/forensic" ? forensicTip() : runtimeUiDocument();
        return asHead(request, json(body, 200, extraHeaders));
      }
      if (request.method !== "POST" || (url.pathname !== "/v1/interface" && url.pathname !== "/v1/interface/orchestrate")) {
        return json(
          { ok: false, code: "IF-METHOD", error: "POST /v1/interface, or GET the contract or forensic tip.", executed: false, writes_public_chain: false },
          405,
          extraHeaders,
        );
      }
      let payload = {};
      try {
        payload = await request.json();
      } catch {
        return json(
          { ok: false, code: "IF-BAD-JSON", error: "Invalid JSON — not sent.", executed: false, writes_public_chain: false },
          400,
          extraHeaders,
        );
      }
      const out = await orchestrate(payload, {
        env,
        products: PRODUCTS,
        request,
        dispatch: async (callArgs) => {
          const shot = await dispatchSideEffect("fraggate_call", callArgs, () => scopedFragGateDispatch(env, request, callArgs), { request });
          return shot.special ? shot.body : shot.result;
        },
      });
      return json(out.body, out.status, extraHeaders);
    }

    if ((url.pathname === "/aznews" || url.pathname === "/4dmap/globe") && (request.method === "GET" || request.method === "HEAD")) {
      const { aznewsPageHtml } = await import("./aznews-page.js");
      return asHead(
        request,
        html(aznewsPageHtml(), { ...extra("/aznews"), "cache-control": "public, max-age=60" }),
      );
    }

    // LATTICE-DOC-UNIQUE-1.0 backfill: operator-only, paged and resumable (docs/DOC-INDEX-BACKFILL.md).
    if (url.pathname === "/v1/admin/doc-index/backfill" || url.pathname === "/v1/admin/doc-index/writers") {
      const { extractRuntimeToken, tokenSecret, timingSafeEqualString, tokenPresentedInQuery } = await import("./production.js");
      const secret = tokenSecret(env);
      const presented = tokenPresentedInQuery(request) ? null : extractRuntimeToken(request);
      if (url.pathname === "/v1/admin/doc-index/writers") {
        if (request.method !== "GET") return json({ ok: false, code: "DOC-WRITERS-GET-ONLY" }, 405);
        if (!(secret && presented && timingSafeEqualString(presented, secret))) {
          return json({ ok: false, refused: true, code: "DOC-BACKFILL-AUTH-REQUIRED", message: "Needs the runtime token in a header (Authorization: Bearer or X-Aziel-Runtime-Token)." }, 401);
        }
        const { listDocumentWriters } = await import("./chainlock/ops.js");
        const out = await listDocumentWriters(env, { cursor: url.searchParams.get("cursor") || "0", limit: url.searchParams.get("limit") || "100" });
        return json(out, out.ok ? 200 : 503);
      }
      if (request.method !== "POST") return json({ ok: false, code: "DOC-BACKFILL-POST-ONLY", message: "POST /v1/admin/doc-index/backfill?c=<evidence|library|identity>&caller=<handle or empty>&cursor=<1-based>&limit=<1..100>" }, 405);
      if (!(secret && presented && timingSafeEqualString(presented, secret))) {
        return json({ ok: false, refused: true, code: "DOC-BACKFILL-AUTH-REQUIRED", message: "Needs the runtime token in a header (Authorization: Bearer or X-Aziel-Runtime-Token). Nothing was indexed." }, 401);
      }
      const { backfillDocumentPage } = await import("./chainlock/ops.js");
      const out = await backfillDocumentPage(env, {
        chain: url.searchParams.get("c") || url.searchParams.get("chain") || "",
        caller: url.searchParams.get("caller") || "",
        cursor: url.searchParams.get("cursor") || "1",
        limit: url.searchParams.get("limit") || "50",
      });
      return json(out, out.ok ? 200 : out.code === "DOC-BACKFILL-BAD-QUERY" ? 400 : 503);
    }
    if ((url.pathname === "/.well-known/azrt-keys.json" || url.pathname === "/v1/keys") && (request.method === "GET" || request.method === "HEAD")) {
      // AZRT-KEYS-1.0: every public key the records are checked against, with epochs. Public keys only.
      const { keysManifest } = await import("./keys-manifest.js");
      return asHead(request, json(await keysManifest(env), 200, { "cache-control": "no-store" }));
    }
    if (url.pathname === "/v1/receipt-key" && (request.method === "GET" || request.method === "HEAD")) {
      // RIB-042 AZRT-HELD-KEY-1.0: publish the provisioned receipt public key (never the private key).
      const rs = await import("./receipt-signing.js");
      const held = await rs.heldSignerFromEnv(env);
      const scope = await rs.signingScope(env);
      // `signing` (kept for compatibility) means session receipts only and is taken from the shared scope.
      const body = held.ok && scope.session_receipts.signed
        ? { spec: rs.HELD_KEY_SPEC, signing: true, alg: "Ed25519", ...held.provenance, sig_domain: rs.SIG_DOMAIN, pinned: (await rs.trustedReceiptKeys(null)).map((k) => k.key_id),
            ...(await (async () => { const pinnedIds = (await rs.trustedReceiptKeys(null)).map((k) => k.key_id); const isPinned = pinnedIds.includes(held.provenance.key_id); return { trusted: isPinned, key_source: isPinned ? "pinned" : "published (self, unpinned)" }; })()),
            note: "Session receipts minted while this key is held carry an Ed25519 signature over sig_domain + hash. Chainlock rows (refusals etc.) are not signed. The key was provisioned by the deploy side; the runtime cannot generate, rotate or export it.", signing_scope: scope }
        : { spec: rs.HELD_KEY_SPEC, signing: false, reason: scope.session_receipts.reason || held.reason, ...(held.code ? { code: held.code } : {}), note: "Receipts are hash-linked and sealed, not signed (signature.sig null with this reason).", signing_scope: scope };
      return asHead(request, json(body, 200, { "access-control-allow-origin": "*", "cache-control": "no-store" }));
    }
    if ((url.pathname === "/v1/anchor" || url.pathname.startsWith("/v1/anchor/")) && (request.method === "GET" || request.method === "HEAD")) {
      // AZRT-ANCHOR-1.0 / AZRT-INTEGRITY-LEVEL-1.0 / AZRT-AUDITOR-1.0: read-only. Mints nothing.
      const anchor = await import("./anchor.js");
      const { aznewsCall, mapCall } = await import("./aznews-do.js");
      const deps = { storeFor, aznewsCall, mapCall };
      const hdrs = { "access-control-allow-origin": "*", "cache-control": "no-store" };
      if (url.pathname === "/v1/anchor/coverage") {
        const { coverageView } = await import("./anchor-coverage.js");
        const body = await coverageView(env && env.CHAINLOCK ? storeFor(env) : null, { env });
        return asHead(request, json(body, 200, hdrs));
      }
      if (url.pathname === "/v1/anchor/heads") {
        const { softwareMeta } = await import("./software-catalog.js");
        const meta = softwareMeta(env);
        // AGENT-SUBNET-1.0 (AZBot N4): agentcomms rides the heads as its HOURLY tip, so polling heads
        // can't time single agent events; the witness still anchors a real (seq, h).
        const { agentHourlyTip } = await import("./agent-subnet.js");
        const heads = await anchor.collectHeads(env, { ...deps, agentHourlyTip, version: RUNTIME_VERSION, gitSha: meta.git_sha || (env && env.GIT_SHA) || null, versionId: meta.version_id || null });
        // AZRT-KEYS-1.0 (additive): the held receipt key's public parts, so the witness records each key epoch.
        heads.receipt_key = await (await import("./keys-manifest.js")).receiptKeyHead(env);
        // RIB-048 / RIB-049: compare the running digest and the held key to the verified witness statement.
        // No artifact digest or no receipt key on that statement stays not_checked (ok null), never a pass.
        const { readGroupD } = await import("./group-d.js");
        const { buildAttestHead } = await import("./build-attest.js");
        const { secondMintHead } = await import("./second-mint.js");
        const groupd = await readGroupD(fetch);
        heads.build_attest = buildAttestHead(meta, {
          witnessed: groupd.log_ok ? groupd.attest : null,
          checked: groupd.checked,
        });
        heads.second_mint = await secondMintHead({
          witnessedKeyId: groupd.log_ok ? groupd.receipt_key_id : null,
          attemptedKeyId: heads.receipt_key && heads.receipt_key.key_id,
          checked: groupd.checked,
          logOk: groupd.log_ok,
        });
        return asHead(request, json(heads, 200, hdrs));
      }
      if (url.pathname === "/v1/anchor/row") {
        const c = String(url.searchParams.get("c") || url.searchParams.get("chain") || "");
        const seq = Number(url.searchParams.get("seq"));
        if (!anchor.ANCHOR_CHAINS.includes(c) || !Number.isInteger(seq) || seq < 1) {
          return json({ ok: false, code: "ANCHOR-BAD-QUERY", message: "GET /v1/anchor/row?c=<chain>&seq=<1-based row>.", chains: anchor.ANCHOR_CHAINS }, 400, hdrs);
        }
        if (c === "agentcomms") {
          // Rows after the hourly tip are not public yet (else polling /row times each event).
          const { agentHourlyTip } = await import("./agent-subnet.js");
          const ht = await agentHourlyTip(env);
          if (!ht || seq > ht.seq) return asHead(request, json({ spec: anchor.ANCHOR_SPEC, ok: false, code: "AGENT-ROW-NOT-PUBLISHED", chain: c, message: "agentcomms rows are published up to the hourly tip only.", as_of: ht ? ht.as_of : null }, 404, hdrs));
        }
        const out = await anchor.rowIntegrity(env, c, seq, deps);
        return asHead(request, json({ spec: anchor.ANCHOR_SPEC, fail_closed: true, ...out }, out.ok ? 200 : 409, hdrs));
      }
      if (url.pathname === "/v1/anchor/rows") {
        const c = String(url.searchParams.get("c") || url.searchParams.get("chain") || "");
        const from = Number(url.searchParams.get("from") || "1");
        const limit = Number(url.searchParams.get("limit") || "50");
        if (!anchor.ANCHOR_CHAINS.includes(c) || !Number.isInteger(from) || from < 1) {
          return json({ ok: false, code: "LEDGER-BAD-QUERY", message: "GET /v1/anchor/rows?c=<chain>&from=<1-based>&limit=<1..100>.", chains: anchor.ANCHOR_CHAINS }, 400, hdrs);
        }
        let pageLimit = limit;
        let agentTip = null;
        if (c === "agentcomms") {
          // Pages stop at the hourly tip (AZBot N4/N5): no real-time row count from paging.
          const { agentHourlyTip } = await import("./agent-subnet.js");
          agentTip = await agentHourlyTip(env);
          if (!agentTip) return asHead(request, json({ ok: false, code: "LEDGER-STORE-UNBOUND", chain: c }, 409, hdrs));
          const room = agentTip.seq - from + 1;
          // Same page shape as pageRows (count, head_seq, next), so walkers stop on an empty page.
          if (room < 1) return asHead(request, json({ ok: true, code: "LEDGER-PAGE-OK", chain: c, from, count: 0, head_seq: agentTip.seq, rows: [], breaks: [], next: null, published_through: "hourly tip", as_of: agentTip.as_of }, 200, hdrs));
          pageLimit = Math.max(1, Math.min(Number.isFinite(limit) ? limit : 50, room));
        }
        const out = await anchor.pageRows(env, c, from, pageLimit, deps);
        if (c === "agentcomms" && agentTip) {
          out.published_through = "hourly tip";
          out.as_of = agentTip.as_of;
          out.head_seq = agentTip.seq; // the hourly tip, not the live head
          if (out.next && out.next.from > agentTip.seq) out.next = null;
        }
        if (c === "agentcomms" && Array.isArray(out.rows)) {
          // AGENT-SUBNET-1.0: the public sees links and lattice, never the hashed-id receipt body.
          const { redactAgentRow } = await import("./agent-subnet.js");
          out.rows = out.rows.map(redactAgentRow);
          out.redacted = "agentcomm bodies are shown only to the proved agent or owner (POST /v1/mesh/agents/receipts). h and prev links were recomputed here.";
        }
        return asHead(request, json(out, out.ok ? 200 : 409, hdrs));
      }
      if (url.pathname === "/v1/anchor" || url.pathname === "/v1/anchor/status" || url.pathname === "/v1/anchor/verify") {
        const anchors = await anchor.loadAnchors(fetch, { force: url.searchParams.get("fresh") === "1" });
        const audits = await anchor.loadAudits(fetch);
        let latest = null;
        if (anchors.ok) {
          const check = await anchor.checkStatementAgainstRuntime(env, anchors.latest.statement, deps);
          latest = { n: anchors.latest.statement.n, statement_hash: anchors.latest.statement_hash, observed_at: anchors.latest.statement.observed_at, rekor: anchors.latest.rekor || null, tsa: anchors.latest.tsa || null, runtime_check: check };
        }
        // RIB-041: witnessed build vs live build. Mismatch fails closed; no witness -> not_checked (never a pass).
        const { checkBuildWitness, liveBuildOf, pendingMaxMsOf } = await import("./build-witness.js");
        const { softwareMeta } = await import("./software-catalog.js");
        const pmax = pendingMaxMsOf(env);
        const build_witness = checkBuildWitness(anchors, liveBuildOf(softwareMeta(env), { versionTimestamp: env && env.CF_VERSION_METADATA && env.CF_VERSION_METADATA.timestamp }), { pendingMaxMs: pmax.ms, pendingMaxSource: pmax.source });
        if (anchors.ok && anchors.latest && anchors.latest.statement) {
          const { noteWitnessedStatement } = await import("./witness-note.js");
          noteWitnessedStatement(anchors.latest.statement);
        }
        const buildBlocks = build_witness.status === "failed" || build_witness.status === "pending";
        // RIB-047 / AZRT-WITNESS-QUORUM-1.0: second independent witness slot + quorum (slot 1 stays required).
        const { witnessQuorum } = await import("./witness-quorum.js");
        const rq = url.searchParams.get("require_quorum");
        const witness_quorum = await witnessQuorum(env, { primary: anchors, primaryCheck: latest && latest.runtime_check, fetchImpl: fetch, deps, requireQuorum: rq === "1" || rq === "true" ? 2 : (rq || null), force: url.searchParams.get("fresh") === "1" });
        const primaryOk = Boolean(anchors.ok && latest && latest.runtime_check.ok);
        // Precedence: slot-1 anchor, then build witness (pending before mismatch), then quorum, then auditor.
        // AZRT-AUDIT-GATE-1.0: a latest AUDIT-FAIL is never ANCHOR-OK. During the pending window the
        // status stays 503 and `code` stays BUILD-WITNESS-PENDING; `blocking` still lists ANCHOR-AUDIT-FAIL.
        // It does not stay 409 ANCHOR-AUDIT-FAIL during that window. ANCHOR-OK only when blocking is empty.
        const audit_gate = anchor.auditGate(audits);
        const verdict = anchor.anchorGateVerdict({ primaryOk, anchors, buildBlocks, buildWitness: build_witness, witnessQuorum: witness_quorum, auditGate: audit_gate });
        const ok = verdict.ok;
        const body = {
          spec: anchor.ANCHOR_SPEC,
          ok,
          code: verdict.code,
          blocking: verdict.blocking,
          build_witness,
          fail_closed: true,
          witness_quorum,
          witness: { repo: anchor.WITNESS_REPO_URL, log: anchor.WITNESS_LOG_URL, public_key: anchor.WITNESS_PUBLIC_KEY, retired_keys: anchor.WITNESS_RETIRED_KEYS, key_outside_runtime: true, key_note: "The private key is an Actions secret of the witness repo. This Worker holds only the public key and cannot sign or write the log.", log_verified: anchors.ok, entries: anchors.n || 0, ...(anchors.ok ? {} : { log_code: anchors.code, at: anchors.at, reason: anchors.reason }) },
          latest,
          auditor: { spec: anchor.AUDITOR_SPEC, log: anchor.AUDIT_LOG_URL, public_key: anchor.AUDITOR_PUBLIC_KEY, retired_keys: anchor.AUDITOR_RETIRED_KEYS, log_verified: audits.ok, entries: audits.n || 0, latest: audits.ok ? { n: audits.latest.statement.n, verdict: audits.latest.statement.verdict, at: audits.latest.statement.audited_at, statement_hash: audits.latest.statement_hash } : null, ...(audits.ok ? {} : { log_code: audits.code }) },
          audit_gate,
          anchor_ref_now: anchor.anchorRefNow(),
          integrity_levels: anchor.INTEGRITY_LEVELS.slice(1),
          checks_here: ["witness Ed25519 signature (pinned key)", "statement hash + order chain", "anchored heads still match runtime rows", "newest witnessed build (git_sha, version_id) equals the live build (RIB-041)", "newest auditor receipt is not AUDIT-FAIL (AZRT-AUDIT-GATE-1.0)"],
          checks_elsewhere: ["RFC 3161 token (freetsa.org) and Rekor inclusion are verified by the auditor job, not this Worker"],
        };
        // RIB-041: pending (fresh unwitnessed platform deploy) is 503 + Retry-After, never 200.
        // The same body is returned: blocking still lists later gates (ANCHOR-AUDIT-FAIL included).
        // Everything else not ok is 409 (mismatch, or audit-fail once pending is over or not in play).
        if (!ok && build_witness.status === "pending" && anchors.ok && latest && latest.runtime_check.ok) {
          const retry = Math.max(30, Math.min(600, Math.ceil((Date.parse(build_witness.pending_until) - Date.now()) / 1000)));
          return asHead(request, json(body, 503, { ...hdrs, "retry-after": String(retry) }));
        }
        return asHead(request, json(body, ok ? 200 : 409, hdrs));
      }
      return json({ ok: false, error: "not found", hint: "GET /v1/anchor, /v1/anchor/heads, /v1/anchor/coverage, /v1/anchor/row?c=&seq=, /v1/anchor/rows?c=&from=&limit=" }, 404, hdrs);
    }

    if ((url.pathname === "/v1/4dmap/rows" || url.pathname === "/v1/aznews/rows") && (request.method === "GET" || request.method === "HEAD")) {
      // OFFLINE-RECORDS-1.0 (stores addendum): raw ledger rows, one bounded page, read-only. Pages below the
      // signed checkpoint tip are edge-cached; DO reads have a light per-isolate limit (src/store-rows-http.js).
      const { mapCall, aznewsCall } = await import("./aznews-do.js");
      const { serveStoreRows } = await import("./store-rows-http.js");
      const name = url.pathname === "/v1/4dmap/rows" ? "4dmap" : "aznews";
      const call = (op, payload) => (name === "4dmap" ? mapCall(env, op, payload) : aznewsCall(env, op, payload));
      return serveStoreRows(request, env, { name, call, ctx });
    }
    if ((url.pathname === "/v1/4dmap/ledger" || url.pathname === "/v1/4dmap/checkpoints") && (request.method === "GET" || request.method === "HEAD")) {
      // AZRT-STORE-CHECKPOINT-1.0 / AZRT-STORE-SHARD-1.0: total rows, head rows, segments, checkpoint tip.
      const { mapCall } = await import("./aznews-do.js");
      const op = url.pathname.endsWith("ledger") ? "ledger" : "checkpoints";
      const out = await mapCall(env, op, { after: url.searchParams.get("after") || 0 });
      return asHead(request, json(out, out && out.ok === false ? 503 : 200, { "access-control-allow-origin": "*", "cache-control": "no-store" }));
    }

    if ((url.pathname === "/v1/4dmap/cross-lattice" || url.pathname === "/v1/4dmap/cross-lattice/") && (request.method === "GET" || request.method === "HEAD")) {
      const { mapCall } = await import("./aznews-do.js");
      const out = await mapCall(env, "map_cross_export", {});
      return asHead(request, json(out, out && out.ok === false ? 503 : 200, { "access-control-allow-origin": "*", "cache-control": "no-store" }));
    }

    if ((url.pathname === "/v1/4dmap/pins" || url.pathname === "/v1/4dmap/pins/") && (request.method === "GET" || request.method === "HEAD")) {
      // 4DMAP-STORE-1.0: standalone 4DMap pins (corpus + reference layers). No AZNews needed.
      const { mapCall } = await import("./aznews-do.js");
      const out = await mapCall(env, "map_read", { layers: url.searchParams.get("layers") || url.searchParams.get("layer") || "", limit: url.searchParams.get("limit") || "", include_retracted: url.searchParams.get("include_retracted") === "1", links: url.searchParams.get("links") === "1" });
      return asHead(request, json(out, out && out.ok === false ? 503 : 200, { "access-control-allow-origin": "*", "cache-control": "no-store" }));
    }

    if ((url.pathname === "/v1/aznews" || url.pathname.startsWith("/v1/aznews/")) && (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS")) {
      const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, HEAD, OPTIONS", "cache-control": "no-store" };
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      const { aznewsCall } = await import("./aznews-do.js");
      const parts = url.pathname.split("/").filter(Boolean).slice(2);
      const ops = { "": "status", status: "status", feed: "feed", weather: "weather", sky: "sky", pins: "pins", pin: "pin", item: "item", receipts: "receipts", verify: "verify", sources: "sources", globe: "globe", link: "news_pin", open: "news_open", ledger: "ledger", checkpoints: "checkpoints", rows: "rows", events: "events", backfill: "backfill", issues: "issues" };
      const op = ops[parts[0] || ""];
      if (!op) return json({ ok: false, error: "not found", hint: "GET /v1/aznews/{status,feed,weather,sky,pins,pin/<id>,item/<id>,link?item_id=|url=,open/<pin_id>,receipts,verify,sources,globe,events,backfill,issues}" }, 404, cors);
      const payload = {};
      for (const k of ["limit", "outlet", "type", "era", "offline", "username", "dry_run", "steps", "item_id", "url", "pin_id", "after", "from", "sort", "min_impact", "max_impact", "origin", "category", "issue_id", "week"]) if (url.searchParams.has(k)) payload[k] = url.searchParams.get(k);
      if (parts[1]) payload[op === "pin" || op === "news_open" ? "pin_id" : "item_id"] = decodeURIComponent(parts[1]);
      payload.via = String(url.searchParams.get("via") || "http:" + url.pathname).slice(0, 40);
      // Offline view receipts are token-only; anonymous callers never write a chosen name.
      const wantsOffline = payload.offline === "true" || payload.offline === "1" || (payload.username != null && payload.username !== "");
      let authed = false;
      if (wantsOffline) {
        const { extractRuntimeToken, tokenSecret, timingSafeEqualString, tokenPresentedInQuery } = await import("./production.js");
        const secret = tokenSecret(env);
        const presented = tokenPresentedInQuery(request) ? null : extractRuntimeToken(request);
        authed = Boolean(secret && presented && timingSafeEqualString(presented, secret));
        if (!authed) {
          return asHead(request, json({ ok: false, refused: true, code: "AZNEWS-OFFLINE-AUTH-REQUIRED", message: "Offline view receipts need the runtime token in a header (Authorization: Bearer or X-Aziel-Runtime-Token). Nothing was written and no name was stored.", door: "runtime" }, 401, cors));
        }
        payload.offline = true;
      } else {
        delete payload.offline;
        delete payload.username;
      }
      const out = await aznewsCall(env, op, payload, authed ? { auth: true } : {});
      const dailyRefuse = out && out.ok === false && (/^AZNEWS-(FILTER|IMPACT|WINDOW|IMPORT|URL|SCORE|EVENT-ID|SPEC|ORIGIN|CLOCK|CATEGORY|GEO|EVENT|ITEM|SOURCE)$/.test(String(out.code || "")) || out.code === "IDENTITY_LEAK");
      const status = out && out.ok === false && out.code === "AZNEWS-STORE-UNBOUND" ? 503 : dailyRefuse ? 400 : 200;
      return asHead(request, json({ ...out, door: "runtime", fraggate_ops: "slug 4dmap: news_status news_feed news_item news_weather news_sky news_pins news_pin news_open news_pin_open news_receipts news_verify news_sources news_globe news_events_list news_backfill_status news_issues_list news_daily_run news_events_import", page: "/aznews" }, status, cors));
    }

    if (routePath(url.pathname) === "/v1/lattice/wrap" || routePath(url.pathname) === "/v1/lattice/pull") {
      // Trailing slash, //, case, and %2F normalize to the real path and used to
      // call the handler, which returns null for a non-exact pathname and then
      // throws on out.body. Main answers 404. Do not run the wrap or the pull.
      if (url.pathname !== "/v1/lattice/wrap" && url.pathname !== "/v1/lattice/pull") {
        return json({ error: "not found" }, 404);
      }
      const { handleLatticeRemote } = await import("./lattice-remote.js");
      const out = await handleLatticeRemote(request, env);
      if (!out || out.body == null) {
        return json({ error: "not found" }, 404);
      }
      return asHead(request, json(out.body, out.status, authorityLinkHeaders(origin, url.pathname)));
    }

    if (url.pathname === "/v1/tether" && (request.method === "GET" || request.method === "HEAD")) {
      const { tetherStatus } = await import("./azos-tether.js");
      return asHead(request, json(await tetherStatus(env), 200, authorityLinkHeaders(origin, url.pathname)));
    }

    if (routePath(url.pathname) === "/v1/tether/push" && request.method === "POST") {
      const auth = sessionMutateAuth(request, env);
      if (!auth.ok) return json(auth.body, auth.status || 401, authorityLinkHeaders(origin, url.pathname));
      const { pushAllLegs } = await import("./azos-tether.js");
      return json(await pushAllLegs(env), 200, authorityLinkHeaders(origin, url.pathname));
    }

    if (url.pathname === "/v1/receipts/refusals" && (request.method === "GET" || request.method === "HEAD")) {
      // AZRT-REFUSAL-RECEIPT-1.0 addendum: find refusal receipts (newest first, or ?seq=N).
      const { listRefusalReceipts } = await import("./refusal-doors.js");
      const got = await listRefusalReceipts(env && env.CHAINLOCK ? storeFor(env) : null, url);
      return asHead(request, json(got.body, got.status, authorityLinkHeaders(origin, url.pathname)));
    }

    if (url.pathname === "/v1/receipts" || url.pathname.startsWith("/v1/receipts/")) {
      const out = await dispatchActReceiptHttp(request.method, url.pathname, env);
      // RECEIPTS-LATTICE-TIP-1.0 (additive): the runtime's own ChainLock lattice tips ride beside the
      // corpus act-receipt tip. The corpus tip field is untouched; an empty corpus tip stays not-success.
      if ((url.pathname === "/v1/receipts" || url.pathname === "/v1/receipts/tip") && (request.method === "GET" || request.method === "HEAD") && out && out.body && typeof out.body === "object") {
        const { runtimeLatticeTip } = await import("./receipts-lattice-tip.js");
        out.body = { ...out.body, lattice_tip: await runtimeLatticeTip(env, env && env.CHAINLOCK ? storeFor(env) : null), refusal_receipts: "/v1/receipts/refusals" };
      }
      return asHead(
        request,
        json(out.body, out.status, authorityLinkHeaders(origin, url.pathname)),
      );
    }

    if (url.pathname === "/v1/uses" && request.method === "POST") {
      return json(
        { ok: false, error: "method not allowed", hint: "GET /v1/uses — increments are automatic" },
        405,
        authorityLinkHeaders(origin, "/v1/uses"),
      );
    }

    if (
      (url.pathname === "/v1/uses" || url.pathname === "/v1/stats") &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      const light = url.searchParams.get("light") === "1" || url.searchParams.get("light") === "true";
      const siteLive = await readSiteLiveViewers(env);
      const meters = softwareMeterRoster(PRODUCTS, WORKER_ONLY_PRODUCTS).meters;
      const uses = await cachedUses(light ? "light" : "full", async () => {
        const raw = await readUses(env, { light, budget_ms: 8_000, maps: "snapshot" });
        return rectifyUsesBody(raw, {
          meters,
          siteLive,
          bindFetch: (product) => {
            const bind = env && env[bindingName(product)];
            if (!bind || typeof bind.fetch !== "function") return null;
            return (request) => bind.fetch(request);
          },
          fetchImpl: env && env.USES_VIEWS_FETCH,
          now: Date.now(),
        });
      }, { floor: statsFloorFor(env) });
      // Option A: do not start buildUsesSnapshot here. A stale map (maps_refresh "due")
      // stays the last snapshot. The odd-minute tether cron rebuilds it. N concurrent
      // hub hits must not each scan USES.
      if (uses && (uses.code === STATS_FLOOR_UNAVAILABLE || uses.code === STATS_CAP_CODE)) {
        return asHead(request, json(uses, 503, { ...authorityLinkHeaders(origin, url.pathname), "retry-after": String(uses.retry_after_s) }));
      }
      const body =
        url.pathname === "/v1/stats" ? { ...uses, stats: "uses", alias_of: "/v1/uses" } : uses;
      return asHead(request, json(body, 200, authorityLinkHeaders(origin, url.pathname)));
    }

    if (url.pathname === "/v1/stats-rollups" && request.method === "POST") {
      return json(
        { ok: false, error: "method not allowed", hint: "GET /v1/stats-rollups — read-only snapshot" },
        405,
        authorityLinkHeaders(origin, "/v1/stats-rollups"),
      );
    }

    if (url.pathname === "/v1/stats-rollups" && (request.method === "GET" || request.method === "HEAD")) {
      const served = await statsRollupResponse(env, { origin });
      if (served.refresh && ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(served.refresh());
      const body = served.body;
      return asHead(
        request,
        json(body, 200, {
          ...authorityHeaders(RUNTIME_VERSION, RUNTIME_ROLE),
          ...linkHeaders(origin, "/v1/stats-rollups"),
          ...socialStatusCacheHeaders(),
        }),
      );
    }

    if (url.pathname === "/v1/version" && (request.method === "GET" || request.method === "HEAD")) {
      // AUTO-UPDATE-1.0: public read-only version/adoption field. A Worker cannot self-replace, so
      // auto_update.enabled is false here; it reports the deployed build honestly. live:false.
      const { softwareMeta } = await import("./software-catalog.js");
      const { versionBody } = await import("./auto-update/version.js");
      return asHead(request, json(await versionBody(env, softwareMeta(env), RUNTIME_VERSION), 200, { "cache-control": "no-store" }));
    }

    if (url.pathname === "/v1/health" && (request.method === "GET" || request.method === "HEAD")) {
      const body = healthBody(origin, env);
      // HEALTH-BUILD-STAMP-1.0: same git_sha / version_id as GET /v1/software (read at serve time, never guessed).
      {
        const { softwareMeta } = await import("./software-catalog.js");
        const meta = softwareMeta(env);
        for (const k of ["git_sha", "git_sha_source", "git_sha_tracks_deployed_tip", "version_id", "version_id_source", "version_id_note"]) body[k] = meta[k] === undefined ? null : meta[k];
      }
      const usesTotal = await peekUsesTotal(env);
      if (usesTotal != null) body.uses_total = usesTotal;
      return asHead(
        request,
        json(
          body,
          200,
          authorityLinkHeaders(origin, "/v1/health"),
        ),
      );
    }

    if (url.pathname === "/v1/ready" && (request.method === "GET" || request.method === "HEAD")) {
      const gate = evaluateReady(env);
      const body = {
        ...healthBody(origin, env),
        ok: gate.ok,
        ready: gate.ok,
        session_binding: gate.session_binding,
        require_token: gate.require_token,
        token_configured: gate.token_configured,
        mutate_requires_token: gate.mutate_requires_token,
        fraggate_call_public: gate.fraggate_call_public !== false,
        token_note: gate.token_note,
        workspace_isolation: {
          public_demo: "shared ephemeral isolate memory — labeled, not private",
          private_workspace: "session-scoped or operator-token-scoped; two callers cannot read or overwrite each other",
          ...confirmConsentHonesty(),
          owner_string_is_not_auth: true,
        },
        durability: durabilityLabels(env),
        ...(gate.error
          ? { error: gate.error, code: gate.code, hint: gate.hint }
          : {}),
      };
      return asHead(request, json(body, gate.status, authorityLinkHeaders(origin, "/v1/ready")));
    }

    if (url.pathname === "/sigil.png" && request.method === "GET") {
      return serveSigil(request, env);
    }

    if (url.pathname === "/mcp" || url.pathname === "/mcp/") {
      return handleMcp(request, env, origin, ctx);
    }

    const card = url.pathname.match(/^\/p\/([a-z0-9-]+)\/?$/i);
    if (card && request.method === "GET") {
      const product = BY_SLUG[card[1].toLowerCase()];
      // Worker-only products (Whitestone) are linked as "Product card" from the
      // Softwares tab but are not in PRODUCTS. Serve their card instead of 404.
      const workerOnly = !product && WORKER_ONLY_PRODUCTS.find((s) => s.slug === card[1].toLowerCase());
      if (workerOnly) {
        return html(workerOnlyProductPageHtml(workerOnly, origin), extra(`/p/${workerOnly.slug}`));
      }
      if (!product) {
        return json({ error: "unknown product", slug: card[1], known: PRODUCTS.map((p) => p.slug) }, 404);
      }
      const statsMap = await loadStatsMap(env, product);
      return html(productPageHtml(product, origin, statsMap[product.slug]), extra(`/p/${product.slug}`));
    }

    const m = url.pathname.match(/^\/p\/([a-z0-9-]+)\/([a-z0-9_-]+)$/i);
    if (m && (request.method === "GET" || request.method === "POST")) {
      const product = BY_SLUG[m[1].toLowerCase()];
      if (!product) {
        return json({ error: "unknown product", slug: m[1], known: PRODUCTS.map((p) => p.slug) }, 404);
      }
      // USER-SIGNIN-ARK-1.0: never proxy ARK account credentials to a product Worker. FragGate only.
      if (product.slug === "ark" && /^account[_-]/i.test(m[2])) {
        return json({ ok: false, code: "ARK-DOOR-ONLY", door: "fraggate", hint: "POST /v1/fraggate/call {slug:\"ark\",op:\"account_open\"}", written: false }, 400);
      }
      return proxy(product, m[2], request, env);
    }

    if (
      /\.(png|jpe?g|gif|webp|svg|ico)$/i.test(url.pathname) &&
      env &&
      env.ASSETS &&
      typeof env.ASSETS.fetch === "function"
    ) {
      const asset = await env.ASSETS.fetch(request);
      if (asset && asset.status !== 404) {
        const headers = new Headers(asset.headers);
        headers.set("Access-Control-Allow-Origin", "*");
        return new Response(asset.body, { status: asset.status, headers });
      }
    }

    if (url.pathname === "/v1/manifest" && (request.method === "GET" || request.method === "HEAD")) {
      const root = origin.replace(/\/$/, "");
      return asHead(
        request,
        json(
          {
            ok: false,
            error: "not a public path",
            path: "/v1/manifest",
            live: false,
            machine_manifest: root + "/v1/runtime.json",
            machine_manifest_alias: root + "/v1/runtime",
            software: root + "/v1/software",
            update_manifest: root + "/v1/update/manifest",
            mcp: "runtime_manifest",
            hint: "Public GET /v1/manifest is not a path. Machine manifest is GET /v1/runtime.json (alias GET /v1/runtime). MCP runtime_manifest returns that JSON. Hub catalog is GET /v1/software. Client versions are GET /v1/update/manifest.",
          },
          404,
        ),
      );
    }

    return json(
      {
        error: "not found",
        hint: "GET /adopt.json  GET /v1/clients.json  POST /v1/fraggate/call  GET /v1/fraggate  GET /v1/azpipe/arch  GET /v1/software  GET /v1/mesh  GET /v1/qns  GET /v1/receipts  GET /v1/interface  POST /v1/interface  POST /v1/memory/observe  GET /v1/update/check?slug={slug}  GET /v1/skill  POST /v1/session/open  POST /v1/session/{id}/exec  GET /v1/ready  GET /v1/uses  GET /v1/runtime.json  GET /v1/bundle  GET /v1/pull/{slug}  GET /v1/catalog.json  GET /openapi.json  POST /p/{product}/{op} (proxy, not exec)  POST /mcp",
      },
      404,
    );
}

export default {
  async fetch(rawRequest, rawEnv, ctx) {
    // LEG-CLIENT-IP-1.0: X-Azrt-Client-IP is honored only over the service binding; stripped on public ingress.
    const request = stripLegClientIpOnPublicIngress(rawRequest);
    // Hot USES writes go to the RUNTIME_KV Durable Object (KV daily put quota made /mcp throw 1101).
    const env = withDurableKv(rawEnv);
    const budget = requestDeadlineMs(env);
    const startedAt = Date.now();
    const run = async () => {
      // AZRT-REFUSAL-RECEIPT-1.0 addendum: AZ-OS / azinterface refusals arrive only over the service binding.
      if (new URL(request.url).hostname === "peer.aziel.internal") {
        const { handlePeerRefusal } = await import("./refusal-doors.js");
        return handlePeerRefusal(request, { store: env && env.CHAINLOCK ? storeFor(env) : null, ctx, env });
      }
      const peek = String(request.method || "GET").toUpperCase() === "POST" ? request.clone() : request;
      const inbound = await gateInbound(request, env, json);
      if (inbound.response) return inbound.response;
      assertWithinDeadline();
      const counted = requestForUseCount(inbound.request);
      const response = await handleRequest(inbound.request, env, ctx);
      assertWithinDeadline();
      const used = await finishWithUse(counted, env, ctx, response);
      assertWithinDeadline();
      return finishWithActReceipt(peek, env, ctx, used);
    };
    const execute = () => (env && env.CHAINLOCK ? runWithLedgerStore(storeFor(env), run) : run());
    let result = await withDeadline(execute, budget, () => json(deadlineRefuse(budget), 408));
    // AZRT-REFUSAL-RECEIPT-1.0 addendum (RIB-018 gaps): non-auth refusals on the REST doors (fraggate,
    // mesh/onboarding, tether, memory/lattice, qns, interface, pull, proxy) get the same sealRefusal
    // receipt on the internal refusals chain. Additive field + header; the refusal itself is unchanged.
    if (result && Number(result.status) >= 400) {
      const { withDoorRefusalReceipt } = await import("./refusal-doors.js");
      // The seal never runs past the request deadline: what is left of it (minus 50 ms) is the seal budget;
      // nothing left means the write goes to the background and the receipt says receipt_pending.
      const left = budget - (Date.now() - startedAt) - 50;
      result = await withDoorRefusalReceipt(request, result, { store: env && env.CHAINLOCK ? storeFor(env) : null, ctx, env, budgetMs: Number.isFinite(left) ? left : undefined });
    }
    // AZRT-AUTH-ROLLUP-1.0: login/token refusals are never sealed one by one; each adds 1 to a count-only
    // (minute, door, code) counter that the cron seals as one rollup row. Additive header only.
    if (result && Number(result.status) >= 400) {
      const { withAuthRollup } = await import("./auth-rollup.js");
      result = await withAuthRollup(request, result, { env, ctx });
    }
    if (ctx && typeof ctx.waitUntil === "function") {
      // AZRT-ANCHOR-1.0: refresh the verified witness view after the response (never blocks a mint;
      // registered last so it never reorders other waitUntil work).
      ctx.waitUntil(import("./anchor.js").then((a) => a.refreshAnchorsIfStale(fetch)).then(() => ({ anchor_refresh: true })).catch(() => null));
    }
    return applySecurityHeaders(result);
  },
  async scheduled(controller, rawEnv, ctx) {
    const env = withDurableKv(rawEnv);
    const source = controller && controller.cron ? `cron:${controller.cron}` : "cron";
    const { TETHER_CRON, pushAllLegs } = await import("./azos-tether.js");
    // USES-SNAPSHOT-1.0: rebuild the /v1/stats maps off the request path (resumable across ticks).
    if (ctx && typeof ctx.waitUntil === "function" && controller && controller.cron === TETHER_CRON) {
      ctx.waitUntil(
        import("./uses.js")
          .then(({ maybeBuildUsesSnapshot }) => maybeBuildUsesSnapshot(env, controller.cron, controller.scheduledTime, TETHER_CRON))
          .then((out) => console.log(JSON.stringify({ uses_snapshot: out })))
          .catch((err) => console.log(JSON.stringify({ uses_snapshot: "USES-SNAPSHOT-ERROR", error: String((err && err.message) || err).slice(0, 200) }))),
      );
    }
    if (controller && controller.cron === TETHER_CRON && env && env.AZNEWS) {
      // AZNEWS-LIVE-1.0: one tick request to the AzNewsStore object (it fetches with its own budget).
      // Errors are logged and swallowed so /mcp and health never depend on ingest.
      const { aznewsCall } = await import("./aznews-do.js");
      const news = aznewsCall(env, "tick", {}, {})
        .then((out) => {
          console.log(JSON.stringify({ aznews: out && out.spec ? "tick" : "AZNEWS-TICK-ERROR", rows: out && out.rows_appended, subrequests: out && out.subrequests, outlets: out && (out.outlets || []).map((o) => `${o.id}:${o.ok ? o.new_items : o.reason}`), weather: out && out.weather && (out.weather.ok ? out.weather.stored : out.weather.reason), sky: out && out.sky && out.sky.sun, budget_stop: out && out.budget_stop, error: out && out.ok === false ? out.message : undefined }));
        })
        .then(() => aznewsCall(env, "news_daily", { persist_confirmed: true, internal: true }, {}))
        .then(async (daily) => {
          console.log(JSON.stringify({ aznews_daily: daily && daily.spec ? (daily.skipped ? "skip" : "run") : "AZNEWS-DAILY-ERROR", week: daily && daily.news_daily && daily.news_daily.week, live: daily && daily.live_annotated, backfill: daily && daily.backfill_pinned, error: daily && daily.ok === false ? daily.message : undefined }));
          if (daily && daily.ok && Array.isArray(daily.majors) && daily.majors.length) {
            const { mapCall } = await import("./aznews-do.js");
            const bridged = await mapCall(env, "map_news_bridge", { persist_confirmed: true, events: daily.majors });
            console.log(JSON.stringify({ aznews_daily_bridge: bridged && bridged.ok, appended: bridged && bridged.appended }));
          }
        })
        .catch((err) => console.log(JSON.stringify({ aznews: "AZNEWS-TICK-ERROR", error: String((err && err.message) || err).slice(0, 200) })))
        .then(() => {
          // Signed copies: after the tick, the AZNews object sends its rows to each receiver's own copy.
          if (!env.TETHER_SIGNING_SEED) return null;
          return aznewsCall(env, "tether_push", { chain: "aznews" }, {}).then((out) => {
            console.log(JSON.stringify({ aznews_tether: out && out.ok, targets: out && out.targets }));
          });
        })
        .then(async () => {
          // 4DMAP-STORE-1.0: the 4DMap pin store (its own object) ticks, then sends its own signed copy.
          const { mapCall } = await import("./aznews-do.js");
          const t = await mapCall(env, "map_tick", {});
          // 4DMAP-LINK-1.0: newest AZNews items (read with dry_run, mints nothing) checked against the map pins.
          const feed = await aznewsCall(env, "feed", { limit: 50, dry_run: true }, {});
          const items = feed && Array.isArray(feed.items) ? feed.items.map((i) => ({ item_id: i.item_id, seq: i.seq, document_hash: i.lattice && i.lattice.document_hash, outlet_id: i.outlet_id, outlet: i.outlet, title: i.title, published: i.published, event_location: i.event_location })) : [];
          const lk = items.length ? await mapCall(env, "map_link", { items }) : null;
          console.log(JSON.stringify({ fourdmap_links: lk && { checked: lk.checked, correspondence: lk.correspondence, reference_place: lk.reference_place } }));
          console.log(JSON.stringify({ fourdmap: t && t.spec ? "tick" : "4DMAP-TICK-ERROR", rows: t && t.rows_appended, corpus: t && t.corpus, reference: t && t.reference, error: t && t.ok === false ? t.message : undefined }));
          if (!env.TETHER_SIGNING_SEED) return null;
          const p = await mapCall(env, "tether_push", { chain: "4dmap" });
          console.log(JSON.stringify({ fourdmap_tether: p && p.ok, targets: p && p.targets }));
          return null;
        })
        .catch((err) => console.log(JSON.stringify({ aznews_tether: "NEWS-TETHER-ERROR", error: String((err && err.message) || err).slice(0, 200) })));
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(news);
      else await news;
    }
    // AZRT-ANCHOR-COVERAGE-1.0: cron verifier + deadline watchdog. Off unless COVERAGE_LIVE is
    // explicitly on. Cos must not set that flag without Aziel OK. Does not write the witness log
    // and does not write the out-of-band heartbeat (RIB-060 same-chain heartbeat is not implemented).
    if (env && env.CHAINLOCK && ctx && typeof ctx.waitUntil === "function") {
      const tickAt = controller && controller.scheduledTime != null ? new Date(controller.scheduledTime).getTime() : Date.now();
      ctx.waitUntil(
        import("./anchor-coverage.js")
          .then(async (cov) => {
            if (!cov.coverageLive(env)) {
              const skipped = { ran: false, code: "COVERAGE-LIVE-OFF", coverage_live: false, live: false, written: false };
              console.log(JSON.stringify({ anchor_coverage: skipped }));
              return skipped;
            }
            const out = await cov.runCoverageTick({ store: storeFor(env), now: Number.isFinite(tickAt) ? tickAt : Date.now() });
            console.log(JSON.stringify({ anchor_coverage: out && { ran: true, coverage_live: true, live: true, verifier: out.verifier && out.verifier.code, pages: out.watchdog && (out.watchdog.pages || []).length } }));
            return out;
          })
          .catch((err) => console.log(JSON.stringify({ anchor_coverage: "COVERAGE-CRON-ERROR", error: String((err && err.message) || err).slice(0, 200) }))),
      );
    }
    // AZRT-AUTH-ROLLUP-1.0: seal closed minutes of login/token refusal counts (one row per door + code).
    if (env && env.CHAINLOCK && ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(
        import("./auth-rollup.js")
          .then(({ flushAuthRollups }) => flushAuthRollups(env, storeFor(env)))
          .then((out) => console.log(JSON.stringify({ auth_rollup: out && { ok: out.ok, code: out.code, minutes: (out.minutes || []).map((m) => `${m.minute}:${m.status}`) } })))
          .catch((err) => console.log(JSON.stringify({ auth_rollup: "AUTH-ROLLUP-CRON-ERROR", error: String((err && err.message) || err).slice(0, 200) }))),
      );
    }
    // LATTICE-LEARN-1.0 (scheduled): each tick learns one page on three chains, rotating. Forward-only,
    // append-only, fails closed; errors are logged and never block the tether or mesh work.
    if (env && env.CHAINLOCK && ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(
        import("./lattice-learn.js")
          .then(({ scheduledLatticeLearn }) => scheduledLatticeLearn(env, controller && controller.scheduledTime))
          .then((out) => console.log(JSON.stringify({ lattice_learn: out })))
          .catch((err) => console.log(JSON.stringify({ lattice_learn: "LATTICE-LEARN-CRON-ERROR", error: String((err && err.message) || err).slice(0, 200) }))),
      );
    }
    if (controller && controller.cron === TETHER_CRON) {
      // AZ-OS cross-tether on its own cron: send signed dual-lattice tips only when the signing secret is set.
      if (!(env && env.TETHER_SIGNING_SEED && (env.AZOS || env.AZINTERFACE))) return;
      const work = pushAllLegs(env)
        .then((out) => {
          console.log(JSON.stringify({ tether: out.code, azos_updated: out.azos_updated, azinterface: out.legs && out.legs.azinterface ? out.legs.azinterface.code : null, chains: (out.chains || []).map((c) => ({ chain: c.chain, code: c.code, rows_sent: c.rows_sent })) }));
          return out;
        })
        .catch((err) => {
          console.log(JSON.stringify({ tether: "TETHER-ERROR", error: String((err && err.message) || err).slice(0, 200) }));
          return null;
        });
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(work);
      else await work;
      return;
    }
    await meshScheduled(env, ctx, source);
  },
};

export async function meshScheduled(env, ctx, source = "cron") {
  const work = (async () => {
    const fanout = await meshFanoutSuitePresence(env, { source });
    const holds = await refreshUiHolds(env);
    return { ...fanout, ui_holds: holds };
  })();
  if (ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(
      work.catch((err) =>
        console.error(JSON.stringify({ mesh_background: "MESH-SCHEDULED-ERROR", error: String((err && err.message) || err).slice(0, 200) })),
      ),
    );
    return { scheduled: true, source };
  }
  return work;
}
