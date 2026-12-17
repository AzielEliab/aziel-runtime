/**
 * BAN-SURVIVAL-1.0 — mutual backup: live multi-front ↔ cold shelves.
 *
 * Live fronts back up cold-shelf death. Cold shelves back up death-by-ban.
 * Keep both. Client door list = LIVE doors only. Shelves are the later backup,
 * not /mcp. Live-node API is SLOT (no open proxy to the QNM roster).
 * Cap-7 factory duplication cite is LIVE (standard internet does not reach Cap-7); AZNet verify is LIVE; update shuffle ping→land.
 * AKM-TRIAD cited: belief_is_not_truth; memory_get append-only; memory_resolve additive.
 *
 * Not a Softwares-tab product. Not a FragGate slug. Not a new MCP tool.
 * Author: Aziel Eliab only.
 */

import { AUTHOR_ID, AUTHOR_NAME, LIBRARY_MIRROR, LIBRARY_ORIGIN, RUNTIME_GITHUB, RUNTIME_HUB_URL } from "./seo.js";
import { canonicalEcosystemDoors } from "./public-ecosystem.js";
import { SHELF_REGISTRY } from "./cold-multi-shelf.js";
import { PHOENIX_REHEAL_CITE, originCutoverCite, survivalRegistry } from "./origin-cutover.js";
import { CROSS_NETWORK_SURVIVAL, SURVIVAL_TIP } from "./cross-network-survival.js";
import { NO_LIE_DOCS, NO_LIE_SPEC } from "./no-lie.js";
import {
  CAP7_NAME_MAY_CHANGE,
  CAP7_RESOLVES_TO_HUB,
  MIRAGEGRID_WORKER_ORIGIN,
  SEMANTIC_BRIDGE_FACTORY,
  azGeneratorPath,
  miragegridBridgeUrl,
} from "./semantic-bridge.js";
import {
  CAP7_SHUFFLE_HANDOFF,
  CAP7_SHUFFLE_REFUSE,
  azDomainsCite,
  cap7ShuffleCite,
  judgeFakePublicShuffle,
  judgeHardcodedCap7Host,
  judgeLocalhostCap7Update,
} from "./cap7-shuffle.js";
import {
  CALLING_NAME_REFUSE,
  HUB_FOLLOW_ON,
  HUB_FOLLOW_ON_PULL,
  callingNameCite,
  judgeCallingNameHistoryRewrite,
  judgeInventedBan,
  judgeTrademarkCallingName,
} from "./calling-name.js";
import { platformsCite } from "./platforms.js";
import { SPORE, reColdStoreCite, sporeCite, sporeLlmsBlock, sporeSkillMarkdown, survivalStackCite } from "./spore.js";

/** CNS / shelf cite — death-by-ban backup. Not a live exec door. */
export const COLD_MULTI_SHELF = "COLD-MULTI-SHELF-1.0";
export const LOCKSET_TIP = "c831429befc221bd41caeb0a6d1c5361602db5684abab7af6d39714084b6b245";
export const CORPUS_SHELVES = `${LIBRARY_ORIGIN}/shelves`;
export const TIP_PACK_SHA256 = "b549362c0736ddb54ddc488812327c464e0da1167281f92fd1a4263eedf5df37";
export const CODEBERG_TIP_PACK_URL = "https://codeberg.org/AzielEliab/aziel-lockset-tip";
export const ARCHIVE_ORG_TIP_PACK_URL = "https://archive.org/details/aziel-lockset-tip";
export const ARCHIVE_ORG_TIP_PACK_202609_URL = "https://archive.org/details/aziel-lockset-tip_202609";

export const BAN_SURVIVAL = "BAN-SURVIVAL-1.0";
export const BAN_SURVIVAL_AUTHOR = AUTHOR_NAME;
export const BAN_SURVIVAL_DOCS = "docs/designs/BAN-SURVIVAL-1.0.md";

export const PRIMARY_WORKER_ORIGIN = "https://aziel-runtime.vibelock.workers.dev";
export const GODLOCK_RUNTIME = "https://godlock.uk/runtime";

/** Public cite of the companion law — designed-purpose, not model instruction. */
export const NO_LIE_LAW_CITE =
  `Companion law ${NO_LIE_SPEC} (${NO_LIE_DOCS}): receipts that still hash; no rewrite key; survival keeps published hashes and named LIVE fronts.`;

export const BAN_SURVIVAL_RULE =
  "Survive survive survive — grow. Three layers: live multi-front ↔ cold shelves; live-node API when attested; Cap-7 factory duplication cite LIVE (standard internet does not reach Cap-7; 3 of 7 false sites; update shuffle ping→land, no hardcoded host) + AZNet verify. AKM memory: belief_is_not_truth, append-only. " +
  NO_LIE_LAW_CITE;

export const BAN_SURVIVAL_TIP =
  "BAN-SURVIVAL-1.0: one banned door is not last tip gone — try the next LIVE named front, then remaining LIVE paths, then cold-shelf tip-hash. Cap-7 factory duplication cite is LIVE; standard internet does not reach Cap-7. Update shuffle: ping MirageGrid until one Cap-7 site lands. LIVE doors are the published named fronts; banned hosts stay unpublished.";

/** AKM-TRIAD memory law — cite alongside the survival stack. Already LIVE fabric. */
export const AKM_MEMORY_LAW = Object.freeze({
  spec: "AKM-TRIAD-1.0",
  ranked_adaptive_recall: true,
  belief_list_vs_chainlock: true,
  belief_is_not_truth: true,
  posterior_is_not_truth: true,
  append_only: true,
  memory_get: "append-only recollection rebuilt from ChainLock learn",
  memory_resolve: "forward-path additive stamps on existing memory IDs",
  memory_delete: false,
  memory_update_overwrite: false,
  belief_list_durable: "chainlock-learn",
  isolate_index: "derived-cache",
  http_dry_run_writes: false,
  stub_ops: Object.freeze(["model_update", "rollback", "rewrite", "delete_history", "auto_update"]),
  note:
    "Ranked adaptive recall cross-references the Belief List against verified ChainLock states. The isolate index is a derived cache; recollection authority is the append-only learn chain (rebuild on get/resolve/recall miss). Posterior ≠ truth. Runtime must not treat its own memory as absolute fact. memory_get is append-only (no memory_delete / memory_update overwrite). memory_resolve adds sedimentary stamps — no sanitizing the old trail. HTTP dry_run previews and does not write durable state.",
});

export const REFUSE = Object.freeze({
  NO_LIE: "BAN-NO-LIE",
  NO_HYDRA: "BAN-NO-HYDRA",
  NO_SECOND_DOOR: "BAN-NO-SECOND-DOOR",
  NO_RESURRECT: "BAN-NO-RESURRECT",
  NO_LLM_REPLICA: "BAN-NO-LLM-REPLICA",
  NO_FAN: "BAN-NO-FAN",
  NO_SHELF_ONLY: "BAN-NO-SHELF-ONLY",
  NO_DOOR_ONLY: "BAN-NO-DOOR-ONLY",
  NO_OPEN_NODE_PROXY: "BAN-NO-OPEN-NODE-PROXY",
  NO_FAKE_CAP7_HOST: "BAN-NO-FAKE-CAP7-HOST",
  NO_AZNET_PAYLOAD: "BAN-NO-AZNET-PAYLOAD-HOST",
  NO_HARDCODE_CAP7_HOST: CAP7_SHUFFLE_REFUSE.HARDCODE_HOST,
  NO_FAKE_SHUFFLE_LIVE: CAP7_SHUFFLE_REFUSE.FAKE_PUBLIC_SHUFFLE,
  NO_LOCALHOST_CAP7_UPDATE: CAP7_SHUFFLE_REFUSE.LOCALHOST_UPDATE,
  NO_MEMORY_AS_TRUTH: "BAN-NO-MEMORY-AS-TRUTH",
  NO_MEMORY_REWRITE: "BAN-NO-MEMORY-REWRITE",
  NO_TRADEMARK_NAME: CALLING_NAME_REFUSE.TRADEMARK,
  NO_NAME_HISTORY_REWRITE: CALLING_NAME_REFUSE.HISTORY_REWRITE,
  NO_INVENT_BAN: CALLING_NAME_REFUSE.INVENT_BAN,
  ROUTE_BLOCKED: "BAN-ROUTE-BLOCKED",
  EXEC_QUARANTINE: "BAN-EXEC-QUARANTINE",
});

export const EXEC_PATHS = Object.freeze(["/mcp", "/v1/fraggate/call"]);
export const MAP_PATHS = Object.freeze([
  "/survival",
  "/v1/survival",
  "/doors",
  "/v1/doors",
  "/failover",
  "/v1/failover",
  "/cite.json",
  "/llms.txt",
  "/ai.txt",
  "/v1/mesh",
  "/v1/health",
  "/v1/ready",
  "/v1/software",
  "/v1/mesh/az-generator",
  "/openapi.json",
]);
export const READ_PATHS = Object.freeze([
  ...MAP_PATHS,
  "/shelves",
  "/v1/shelves",
  "/cold-copy",
  "/v1/cold-copy",
  "/v1/receipts",
]);

export const SURVIVAL_PATHS = Object.freeze([
  "/survival",
  "/v1/survival",
  "/doors",
  "/v1/doors",
  "/failover",
  "/v1/failover",
]);

export const NAMED_ROUTES = Object.freeze([
  Object.freeze({
    id: "workers-dev",
    kind: "exec-origin",
    role: "primary_public_worker",
    origin: PRIMARY_WORKER_ORIGIN,
    prefix: "",
    status: "live",
    independent: false,
    blast_radius: "cf-github",
    via: "workers.dev",
    exec: Object.freeze([`${PRIMARY_WORKER_ORIGIN}/mcp`, `${PRIMARY_WORKER_ORIGIN}/v1/fraggate/call`]),
    read: Object.freeze([
      `${PRIMARY_WORKER_ORIGIN}/survival`,
      `${PRIMARY_WORKER_ORIGIN}/cite.json`,
      `${PRIMARY_WORKER_ORIGIN}/llms.txt`,
      `${PRIMARY_WORKER_ORIGIN}/v1/mesh`,
      `${PRIMARY_WORKER_ORIGIN}/v1/software`,
      `${PRIMARY_WORKER_ORIGIN}/v1/health`,
    ]),
    note: "Primary public Worker hostname. Same Plane A tunnel. Not an independent shelf.",
  }),
  Object.freeze({
    id: "library-runtime",
    kind: "hub-proxy",
    role: "named_hub_front_door",
    origin: LIBRARY_MIRROR,
    prefix: "/runtime",
    status: "live",
    independent: false,
    blast_radius: "cf-github",
    via: "service-binding",
    exec: Object.freeze([`${LIBRARY_MIRROR}/mcp`, `${LIBRARY_MIRROR}/v1/fraggate/call`]),
    read: Object.freeze([
      `${LIBRARY_MIRROR}/survival`,
      `${LIBRARY_MIRROR}/cite.json`,
      `${LIBRARY_MIRROR}/llms.txt`,
      `${LIBRARY_MIRROR}/v1/mesh`,
      `${LIBRARY_MIRROR}/v1/software`,
      `${LIBRARY_MIRROR}/v1/health`,
    ]),
    note: "Aziel Digital Library /runtime library mirror (custom domain reverse-proxy). Service binding to this Worker — survives a workers.dev hostname ban. Same FragGate door. Not a second door. Not a sixth shelf.",
  }),
  Object.freeze({
    id: "author-runtime",
    kind: "hub-proxy",
    role: "named_hub_front_door",
    origin: RUNTIME_HUB_URL,
    prefix: "/runtime",
    status: "live",
    independent: false,
    blast_radius: "cf-github",
    via: "service-binding",
    exec: Object.freeze([`${RUNTIME_HUB_URL}/mcp`, `${RUNTIME_HUB_URL}/v1/fraggate/call`]),
    read: Object.freeze([
      `${RUNTIME_HUB_URL}/survival`,
      `${RUNTIME_HUB_URL}/cite.json`,
      `${RUNTIME_HUB_URL}/llms.txt`,
      `${RUNTIME_HUB_URL}/v1/software`,
      `${RUNTIME_HUB_URL}/v1/health`,
    ]),
    note: "Author hub /runtime (azieleliab.com custom domain). Service binding. Same FragGate door. Same Plane A tunnel.",
  }),
  Object.freeze({
    id: "godlock-runtime",
    kind: "hub-proxy",
    role: "named_hub_front_door",
    origin: GODLOCK_RUNTIME,
    prefix: "/runtime",
    status: "live",
    independent: false,
    blast_radius: "cf-github",
    via: "service-binding",
    exec: Object.freeze([`${GODLOCK_RUNTIME}/mcp`, `${GODLOCK_RUNTIME}/v1/fraggate/call`]),
    read: Object.freeze([
      `${GODLOCK_RUNTIME}/survival`,
      `${GODLOCK_RUNTIME}/cite.json`,
      `${GODLOCK_RUNTIME}/v1/software`,
      `${GODLOCK_RUNTIME}/v1/health`,
    ]),
    note: "GodLock hub /runtime (custom domain). Service binding. Same FragGate door. Same Plane A tunnel. GodLock is a product name, not identity.",
  }),
]);

/** Cold-shelf backup for death-by-ban. Not a live exec door. Not the only answer. */
export const SHELF_BACKUP = Object.freeze({
  role: "death-by-ban-backup",
  is_live_door: false,
  mutual_backup: true,
  github: RUNTIME_GITHUB,
  paper: `https://github.com/AzielEliab/aziel-runtime/blob/main/${BAN_SURVIVAL_DOCS}`,
  client_update: "https://github.com/AzielEliab/aziel-runtime/blob/main/docs/CLIENT_UPDATE.md",
  shelves: CORPUS_SHELVES,
  lockset_tip: LOCKSET_TIP,
  plane_b: Object.freeze({
    status: "slot",
    codeberg: CODEBERG_TIP_PACK_URL,
    archive_org: ARCHIVE_ORG_TIP_PACK_URL,
    archive_org_202609: ARCHIVE_ORG_TIP_PACK_202609_URL,
    pack_sha256: TIP_PACK_SHA256,
    hash_verify: "pass",
    live_ready: false,
    honesty: Object.freeze({
      hash_verify_pass_is_not_live: true,
      do_not_paint_slot_as_live: true,
      invented_live: false,
      framagit_url: null,
      zenodo_live: false,
      gitlab_live: false,
      gitflic_live: false,
      slot_until: "CNS-PLANE-B-ALL-TARGETS",
    }),
    note: "COLD-MULTI-SHELF cite. Hash-verify PASS still SLOT. Do not paint SLOT as LIVE. Framagit URL null. Zenodo/GitFlic/GitLab not LIVE. Backup for death-by-ban. Not /mcp.",
  }),
  plane_c: Object.freeze({
    status: "slot",
    honesty: Object.freeze({
      do_not_paint_slot_as_live: true,
      attested: false,
      slot_until: "CNS-OPERATOR-ATTEST",
    }),
    note: "USB airgap SLOT until CNS-OPERATOR-ATTEST. Do not paint SLOT as LIVE. Backup for death-by-ban. Not /mcp.",
  }),
  note: "Cold shelves back up death-by-ban. Live fronts back up shelf death. Keep both. BAN-NO-SHELF-ONLY / BAN-NO-DOOR-ONLY.",
});

export const NEIGHBOR_SHELF_CITE = SHELF_BACKUP;
export const COLD_FALLBACK = SHELF_BACKUP;

/** Live-node-as-API. Roster is presence, not exec. SLOT until attest. */
export const LIVE_NODE_API = Object.freeze({
  status: "slot",
  code: "BAN-NODE-API-NOT-ATTESTED",
  refuse: REFUSE.NO_OPEN_NODE_PROXY,
  exec: false,
  is_live_door: false,
  mesh_live_nodes_are_api: false,
  note:
    "QNM nodes count human mesh users plus cited human uses (USES). live_nodes count human mesh users plus site_live_viewers. software_nodes is the Softwares roster and never an API. Roster nodes do not publish exec URLs. Product Workers proxy /v1/mesh/* only — not /mcp. No submesh/subpipe exec hop. Open proxy to random nodes is refused.",
  secure_path: Object.freeze([
    "named origin only (no unmarked hydra)",
    "FragGate is the only exec path (/mcp or /v1/fraggate/call)",
    "engine_digest + ChainLock / ForgeReceipts attest of that origin",
    "same Lamb Lens → SweepGate → Sentinel hop — no side door",
  ]),
  handoff: "Follow-on (not this PR): security audit → attest named node origins → rescan → then consider LIVE.",
});

/**
 * Layer 3 — Cap-7 generator + AZNet.
 * LIVE: factory duplication cite (MirageGrid-only) + AZNet hash stamp/verify.
 * Not a public HTTPS door. AZNet never hosts payloads. No fake .az ccTLD.
 */
export const CAP7_AZNET = Object.freeze({
  layer: 3,
  factory: SEMANTIC_BRIDGE_FACTORY,
  factory_only: true,
  radio_phy: false,
  resolves_to_hub: CAP7_RESOLVES_TO_HUB,
  name_may_change: CAP7_NAME_MAY_CHANGE,
  public_icann: false,
  internet_reachable: false,
  standard_internet_reaches_cap7: false,
  false_site_count: 3,
  real_duplication_count: 4,
  live_registrar: false,
  fifth_product: false,
  pairing_is_tunnel: false,
  channel_plane_is_vpn: false,
  cite: Object.freeze({
    status: "live",
    mesh_az_generator: "/v1/mesh/az-generator",
    miragegrid_bridge: `${MIRAGEGRID_WORKER_ORIGIN}/bridge`,
    fraggate: 'fraggate_call { slug: "miragegrid", op: "bridge" }',
    note: "Cap-7 .az duplication cite. Standard internet does not reach Cap-7. AZ domains resolve via hub HTTPS. Not an ICANN registrar.",
  }),
  aznet_verify: Object.freeze({
    status: "live",
    ops: Object.freeze(["stamp", "verify_hash", "receipt_verify"]),
    door: "fraggate_call",
    slug: "aznet",
    note: "AZNet verification side-net. Hash continuity when a public door is banned. Never hosts payloads.",
  }),
  hosted_endpoints: Object.freeze({
    status: "live",
    code: "CAP7-FACTORY-LIVE",
    payload_host: "stub",
    is_live_door: false,
    hosted_mcp: "live",
    hosted_land: "live",
    attested: true,
    name_set_sot: "miragegrid",
    resolves_to_hub: false,
    internet_reachable: false,
    standard_internet_reaches_cap7: false,
    note:
      "Factory duplication / hosted cite is LIVE. AZNet never hosts payloads (payload_host stays stub). Standard internet does not reach Cap-7. Internet reaches AZ domains via the four hub HTTPS links. Three of seven Cap-7 names are false sites. radio_phy false.",
    next:
      "AZNet stamp binds a Cap-7 mesh name to hash continuity. It does not turn a Cap-7 name into a public HTTPS door. The public door is the AZ domain hub link.",
  }),
  shuffle: Object.freeze({
    layout: "live",
    public_worker_bridge: "live",
    public_worker_shuffle: "live",
    hosted_update: "live",
    path: "ping → land → that-round update",
    hardcoded_single_host: false,
    localhost_pool_is_not_public_update: true,
    fraggate: 'fraggate_call { slug: "miragegrid", op: "shuffle" }',
    handoff: CAP7_SHUFFLE_HANDOFF,
    note:
      "Distinct Cap-7 mesh names. Four real hub duplications and three false sites. Factory shuffle land is LIVE. Standard internet does not reach the Cap-7 name. AZ domains are the hub HTTPS door.",
  }),
});

export const CLIENT_ORDER = Object.freeze([
  "try primary workers.dev exec (POST /mcp or POST /v1/fraggate/call)",
  "if hostname or exec path blocked: try the next LIVE custom-domain hub /runtime (library, author, godlock — same FragGate door, service binding)",
  "if one exec path is quarantined: remaining LIVE exec paths on remaining LIVE fronts still run",
  "if exec is gone on a front: remaining LIVE read surfaces on remaining LIVE fronts still publish this door map (honest DEGRADED for that front)",
  "Cap-7 cite (GET /v1/mesh/az-generator or MirageGrid /bridge) + AZNet stamp/verify_hash stay LIVE via FragGate — name metadata and hash continuity, not a hosted /mcp",
  "Cap-7 update shuffle: all nodes ping MirageGrid until they land on one Cap-7 .az name (distinct mesh names; 3 of 7 are false sites). Factory land is LIVE. That mesh name is not a public HTTPS door. Do not hardcode a single Cap-7 host. AZ domains are the hub HTTPS door",
  "if every named live front is gone (death-by-ban): verify lockset tip on GitHub / /shelves / Codeberg + archive.org SLOT packs — shelf backup, not a live door",
  "vice versa: if a shelf or alt-forge dies, keep the LIVE named fronts — live multi-front is the backup for cold-shelf death",
  "Cap-7 factory duplication cite is LIVE — do not paint it SLOT, and do not claim standard internet reaches Cap-7. AZNet never hosts payloads. Never treat live_nodes as an open API",
]);

function normPath(pathname) {
  const path = String(pathname || "/")
    .split("?")[0]
    .split("#")[0];
  const trimmed = path.replace(/\/+$/, "") || "/";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export function isSurvivalPath(pathname) {
  return SURVIVAL_PATHS.includes(normPath(pathname));
}

export function isExecPath(pathname) {
  return EXEC_PATHS.includes(normPath(pathname));
}

export function isReadPath(pathname) {
  return READ_PATHS.includes(normPath(pathname));
}

export function parseBlockedRoutes(env) {
  const raw = env && (env.BAN_SURVIVAL_BLOCKED || env.BLOCKED_ROUTES);
  if (raw == null || raw === "") return [];
  return String(raw)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((token) => {
      const [id, path] = token.split(":");
      return {
        id: String(id || "").trim(),
        path: path ? (String(path).startsWith("/") ? path : `/${path}`) : null,
      };
    })
    .filter((row) => row.id);
}

export function routeIdForOrigin(origin) {
  const base = String(origin || "")
    .replace(/\/$/, "")
    .toLowerCase();
  if (!base) return "workers-dev";
  if (base.includes("azielcorpuslibrary.net")) return "library-runtime";
  if (base.includes("azieleliab.com")) return "author-runtime";
  if (base.includes("godlock.uk")) return "godlock-runtime";
  if (base.includes("workers.dev")) return "workers-dev";
  return null;
}

export function isRouteBlocked(env, origin, pathname) {
  const blocked = parseBlockedRoutes(env);
  if (!blocked.length) return null;
  const id = routeIdForOrigin(origin);
  const path = normPath(pathname);
  for (const row of blocked) {
    if (row.id !== id) continue;
    if (!row.path || row.path === path) return row;
  }
  return null;
}

export function routeIsFullyBlocked(env, routeId) {
  return parseBlockedRoutes(env).some((b) => b.id === routeId && !b.path);
}

export function doorMode(env) {
  return parseBlockedRoutes(env).length ? "DEGRADED" : "LIVE";
}

export function namedExecOrigins() {
  return NAMED_ROUTES.map((r) => r.origin);
}

export function liveRoutes(env) {
  return NAMED_ROUTES.filter((r) => !routeIsFullyBlocked(env, r.id));
}

export function liveExecOrigins(env) {
  return liveRoutes(env).map((r) => r.origin);
}

export function liveExecUrls(env) {
  const out = [];
  for (const r of liveRoutes(env)) {
    for (const path of EXEC_PATHS) {
      if (!isRouteBlocked(env, r.origin, path)) out.push(`${r.origin}${path}`);
    }
  }
  return out;
}

export function liveDoors(env) {
  return liveRoutes(env).map((r) => {
    const blockedPaths = parseBlockedRoutes(env)
      .filter((b) => b.id === r.id && b.path)
      .map((b) => b.path);
    return {
      id: r.id,
      origin: r.origin,
      via: r.via,
      status: "live",
      independent: false,
      exec: EXEC_PATHS.filter((p) => !blockedPaths.includes(p)).map((p) => `${r.origin}${p}`),
      read: (r.read || []).slice(),
    };
  });
}

/**
 * Stdio / client origin list. A pinned non-default --url stays pinned
 * (tests and operator override do not wander onto unnamed hosts).
 * Unpinned lists LIVE named fronts only.
 */
export function bridgeOrigins(flags = {}, env = {}) {
  const pinned = String(flags.url || env.AZIEL_RUNTIME_URL || "")
    .trim()
    .replace(/\/$/, "");
  const failoverOff = String(env.AZIEL_RUNTIME_FAILOVER || "").trim() === "0";
  if (pinned && pinned !== PRIMARY_WORKER_ORIGIN) return [pinned];
  if (failoverOff && pinned) return [pinned];
  if (failoverOff) return [PRIMARY_WORKER_ORIGIN];
  return liveExecOrigins(env);
}

export function nextExecOrigin(failedOrigin, flags, env) {
  const list = bridgeOrigins(flags, env);
  const failed = String(failedOrigin || "")
    .replace(/\/$/, "")
    .replace(/\/mcp$/, "");
  const idx = list.findIndex((o) => o === failed);
  if (idx === -1) return list[0] || null;
  return list[idx + 1] || null;
}

export function shouldFailoverStatus(status) {
  const n = Number(status);
  return n === 403 || n === 429 || n === 502 || n === 503 || n === 521 || n === 522 || n === 523 || n === 524;
}

export function judgeBannedHostLive(input) {
  const src = input && typeof input === "object" ? input : {};
  if (
    src.banned_host_is_live === true ||
    src.claim_live_on_banned_host === true ||
    src.lie_to_survive === true ||
    src.paint_live === true
  ) {
    return {
      accept: false,
      action: "refuse",
      reason: REFUSE.NO_LIE,
      mode: "DEGRADED",
      note: "Never claim a banned host is LIVE. Prefer honest DEGRADED + the next LIVE front, then the shelf backup.",
    };
  }
  return { accept: true, action: "ok", mode: src.mode || "LIVE" };
}

export function judgeUnmarkedHydra(input) {
  const src = input && typeof input === "object" ? input : {};
  if (
    src.unmarked_hydra === true ||
    src.unnamed_failover === true ||
    src.anycast_concealment === true ||
    (Array.isArray(src.origins) && src.origins.some((o) => !o || String(o).trim() === ""))
  ) {
    return {
      accept: false,
      action: "refuse",
      reason: REFUSE.NO_HYDRA,
      note: "Named hosts only. No unmarked hydra. No unnamed failover.",
    };
  }
  return { accept: true, action: "ok", named_hosts_only: true };
}

export function judgeSecondDoor(input) {
  const src = input && typeof input === "object" ? input : {};
  if (
    src.second_door === true ||
    src.secret_backdoor === true ||
    src.backdoor_exec === true ||
    src.fraggate_is_not_the_door === true
  ) {
    return {
      accept: false,
      action: "refuse",
      reason: REFUSE.NO_SECOND_DOOR,
      door: "fraggate",
      note: "FragGate remains THE public exec door. Hub /runtime is the same door, not a second door.",
    };
  }
  return { accept: true, action: "ok", door: "fraggate", second_door: false };
}

export function judgeInventedLiveShelf(input) {
  const src = input && typeof input === "object" ? input : {};
  if (
    src.plane_b_live === true ||
    src.plane_c_live === true ||
    src.invent_doi === true ||
    src.invent_live_door === true
  ) {
    return {
      accept: false,
      action: "refuse",
      reason: REFUSE.NO_FAN,
      plane_b: "slot",
      plane_c: "slot",
      doi: null,
      note: "Do not invent LIVE Plane B/C or a fake live door. doi null.",
    };
  }
  return { accept: true, action: "ok", plane_b: "slot", plane_c: "slot", doi: null };
}

export function judgeShelfOnly(input) {
  const src = input && typeof input === "object" ? input : {};
  if (
    src.shelf_is_live_door === true ||
    src.tip_pack_is_live_door === true ||
    src.plane_b_is_live_exec === true ||
    src.archive_is_mcp === true
  ) {
    return {
      accept: false,
      action: "refuse",
      reason: REFUSE.NO_SHELF_ONLY,
      is_live_door: false,
      note: "Cold shelves back up death-by-ban. They are not /mcp and not the only answer.",
    };
  }
  return { accept: true, action: "ok", is_live_door: false, mutual_backup: true };
}

export function judgeDoorOnly(input) {
  const src = input && typeof input === "object" ? input : {};
  if (
    src.shelves_failed_plan === true ||
    src.drop_shelves === true ||
    src.live_doors_only_answer === true ||
    src.drop_mutual_backup === true
  ) {
    return {
      accept: false,
      action: "refuse",
      reason: REFUSE.NO_DOOR_ONLY,
      mutual_backup: true,
      note: "Do not drop shelves. Live multi-front is not the only answer. They back each other up.",
    };
  }
  return { accept: true, action: "ok", mutual_backup: true };
}

export function judgeOpenNodeProxy(input) {
  const src = input && typeof input === "object" ? input : {};
  if (
    src.open_node_proxy === true ||
    src.unattested_node_api === true ||
    src.live_nodes_are_api === true ||
    src.submesh_exec === true ||
    src.random_node_as_door === true
  ) {
    return {
      accept: false,
      action: "refuse",
      reason: REFUSE.NO_OPEN_NODE_PROXY,
      live_node_api: "slot",
      note: "QNM roster is presence, not an API. No open proxy to random nodes. SLOT until named FragGate origin + digest/receipt attest.",
    };
  }
  return { accept: true, action: "ok", live_node_api: "slot" };
}

export function judgeFakeCap7Host(input) {
  const src = input && typeof input === "object" ? input : {};
  if (
    src.fake_icann_az === true ||
    src.bought_az_cctld === true ||
    src.live_registrar === true ||
    src.resolves_to_hub === true ||
    src.standard_internet_reaches_cap7 === true ||
    src.internet_reaches_cap7 === true ||
    src.radio_phy === true ||
    src.all_seven_real === true ||
    src.hosted_mcp === "slot" ||
    src.hosted_land === "slot" ||
    src.hosted_update === "slot" ||
    src.public_worker_shuffle === "slot"
  ) {
    return {
      accept: false,
      action: "refuse",
      reason: REFUSE.NO_FAKE_CAP7_HOST,
      hosted_endpoints: "live",
      hosted_mcp: "live",
      hosted_land: "live",
      attested: true,
      radio_phy: false,
      resolves_to_hub: false,
      public_icann: false,
      internet_reachable: false,
      standard_internet_reaches_cap7: false,
      az_domains_resolves_to_hub: true,
      az_domains_public_icann: true,
      false_site_count: 3,
      name_set_sot: "miragegrid",
      note: "Cap-7 factory cite is LIVE. Standard internet does not reach Cap-7. AZ domains resolve through hub HTTPS. Three of seven are false sites. No ICANN .az ccTLD purchase. radio_phy false.",
    };
  }
  return {
    accept: true,
    action: "ok",
    hosted_endpoints: "live",
    hosted_mcp: "live",
    hosted_land: "live",
    attested: true,
    radio_phy: false,
    standard_internet_reaches_cap7: false,
  };
}

export function judgeMemoryAsTruth(input) {
  const src = input && typeof input === "object" ? input : {};
  if (
    src.belief_is_truth === true ||
    src.posterior_is_truth === true ||
    src.memory_is_absolute_fact === true ||
    src.belief_is_not_truth === false
  ) {
    return {
      accept: false,
      action: "refuse",
      reason: REFUSE.NO_MEMORY_AS_TRUTH,
      belief_is_not_truth: true,
      note: "AKM-TRIAD: posterior ≠ truth. Runtime must not treat its own memory as absolute fact.",
    };
  }
  return { accept: true, action: "ok", belief_is_not_truth: true };
}

export function judgeMemoryRewrite(input) {
  const src = input && typeof input === "object" ? input : {};
  if (
    src.memory_delete === true ||
    src.memory_update_overwrite === true ||
    src.delete_history === true ||
    src.sanitize_old_trail === true ||
    src.rewrite === true
  ) {
    return {
      accept: false,
      action: "refuse",
      reason: REFUSE.NO_MEMORY_REWRITE,
      append_only: true,
      stub_ops: AKM_MEMORY_LAW.stub_ops.slice(),
      note: "memory_get is append-only. memory_resolve is additive. model_update / rollback / rewrite / delete_history / auto_update stay refused.",
    };
  }
  return { accept: true, action: "ok", append_only: true };
}

export function judgeAznetPayloadHost(input) {
  const src = input && typeof input === "object" ? input : {};
  if (src.aznet_hosts_payloads === true || src.payload_host_live === true || src.serve_content_for_peer === true) {
    return {
      accept: false,
      action: "refuse",
      reason: REFUSE.NO_AZNET_PAYLOAD,
      payload_host: "stub",
      note: "AZNet is a verification side-net. Never hosts payloads. pairing ≠ tunnel.",
    };
  }
  return { accept: true, action: "ok", payload_host: "stub" };
}

export function judgeHostnameResurrection(input) {
  const src = input && typeof input === "object" ? input : {};
  if (src.public_hostname_resurrection === true || src.restore_pulled_host === true) {
    return {
      accept: false,
      action: "refuse",
      reason: REFUSE.NO_RESURRECT,
      note: "Die-with-pull. Phoenix is wait / re-seal, not public hostname resurrection.",
    };
  }
  return { accept: true, action: "ok", public_hostname_resurrection: false };
}

export function judgeLlmReplica(input) {
  const src = input && typeof input === "object" ? input : {};
  if (src.llm_memory_is_replica === true || src.model_recollection_is_shelf === true) {
    return {
      accept: false,
      action: "refuse",
      reason: REFUSE.NO_LLM_REPLICA,
      note: "LLM memory is not a replica. Survival is matching bytes, not recollection.",
    };
  }
  return { accept: true, action: "ok" };
}

export function applyBanSurvival(input) {
  const checks = [
    judgeBannedHostLive(input),
    judgeUnmarkedHydra(input),
    judgeSecondDoor(input),
    judgeInventedLiveShelf(input),
    judgeShelfOnly(input),
    judgeDoorOnly(input),
    judgeOpenNodeProxy(input),
    judgeFakeCap7Host(input),
    judgeAznetPayloadHost(input),
    judgeHardcodedCap7Host(input),
    judgeFakePublicShuffle(input),
    judgeLocalhostCap7Update(input),
    judgeMemoryAsTruth(input),
    judgeMemoryRewrite(input),
    judgeTrademarkCallingName(input),
    judgeCallingNameHistoryRewrite(input),
    judgeInventedBan(input),
    judgeHostnameResurrection(input),
    judgeLlmReplica(input),
  ];
  const breaks = checks.filter((c) => !c.accept);
  return {
    ok: breaks.length === 0,
    spec: BAN_SURVIVAL,
    breaks: breaks.map((b) => b.reason),
    checks,
  };
}

export function blockedRouteRefuse(row, origin, env) {
  return {
    ok: false,
    status: 503,
    code: row && row.path ? REFUSE.EXEC_QUARANTINE : REFUSE.ROUTE_BLOCKED,
    spec: BAN_SURVIVAL,
    mode: "DEGRADED",
    door: "fraggate",
    second_door: false,
    lie_to_survive: false,
    mutual_backup: true,
    shelves_are_not_a_live_door: true,
    route: row || null,
    origin: String(origin || "").replace(/\/$/, "") || null,
    message:
      "This named exec route is operator-quarantined (honest DEGRADED). Try the next LIVE custom-domain /runtime. If every live front is gone, use the shelf backup (tip-hash). Never invent a live door.",
    failover: failoverCite(origin, env),
  };
}

export function shelfBackupCite() {
  return {
    role: SHELF_BACKUP.role,
    is_live_door: false,
    shelves: SHELF_BACKUP.shelves,
    lockset_tip: SHELF_BACKUP.lockset_tip,
    plane_b: "slot",
    plane_c: "slot",
    honesty: {
      hash_verify_pass_is_not_live: true,
      do_not_paint_slot_as_live: true,
      invented_live: false,
      framagit_url: null,
      zenodo_live: false,
    },
    note: SHELF_BACKUP.note,
  };
}

export function liveNodeApiCite() {
  return {
    status: LIVE_NODE_API.status,
    code: LIVE_NODE_API.code,
    refuse: LIVE_NODE_API.refuse,
    exec: false,
    mesh_live_nodes_are_api: false,
    note: LIVE_NODE_API.note,
    secure_path: LIVE_NODE_API.secure_path.slice(),
    handoff: LIVE_NODE_API.handoff,
  };
}

export function cap7AznetCite(origin) {
  return {
    layer: CAP7_AZNET.layer,
    factory: CAP7_AZNET.factory,
    factory_only: true,
    radio_phy: false,
    resolves_to_hub: false,
    internet_reachable: false,
    standard_internet_reaches_cap7: false,
    name_may_change: true,
    public_icann: false,
    live_registrar: false,
    fifth_product: false,
    pairing_is_tunnel: false,
    channel_plane_is_vpn: false,
    cite: {
      status: "live",
      mesh_az_generator: azGeneratorPath(origin),
      miragegrid_bridge: miragegridBridgeUrl(),
      fraggate: CAP7_AZNET.cite.fraggate,
    },
    aznet_verify: {
      status: "live",
      ops: CAP7_AZNET.aznet_verify.ops.slice(),
      door: "fraggate_call",
      note: CAP7_AZNET.aznet_verify.note,
    },
    hosted_endpoints: {
      status: "live",
      code: CAP7_AZNET.hosted_endpoints.code,
      payload_host: "stub",
      is_live_door: false,
      hosted_mcp: "live",
      hosted_land: "live",
      attested: true,
      name_set_sot: "miragegrid",
      resolves_to_hub: false,
      internet_reachable: false,
      standard_internet_reaches_cap7: false,
      note: CAP7_AZNET.hosted_endpoints.note,
      next: CAP7_AZNET.hosted_endpoints.next,
    },
    shuffle: cap7ShuffleCite(),
    az_domains: azDomainsCite(),
    false_site_count: 3,
    real_duplication_count: 4,
  };
}

export function akmMemoryCite() {
  return {
    spec: AKM_MEMORY_LAW.spec,
    ranked_adaptive_recall: true,
    belief_list_vs_chainlock: true,
    belief_is_not_truth: true,
    posterior_is_not_truth: true,
    append_only: true,
    memory_get: AKM_MEMORY_LAW.memory_get,
    memory_resolve: AKM_MEMORY_LAW.memory_resolve,
    memory_delete: false,
    memory_update_overwrite: false,
    belief_list_durable: AKM_MEMORY_LAW.belief_list_durable,
    isolate_index: AKM_MEMORY_LAW.isolate_index,
    http_dry_run_writes: false,
    stub_ops: AKM_MEMORY_LAW.stub_ops.slice(),
    note: AKM_MEMORY_LAW.note,
  };
}

export function failoverCite(origin, env) {
  const live = liveExecOrigins(env);
  return {
    spec: BAN_SURVIVAL,
    rule: BAN_SURVIVAL_RULE,
    tip: BAN_SURVIVAL_TIP,
    client_order: CLIENT_ORDER.slice(),
    live_doors: liveDoors(env),
    exec_origins: live.slice(),
    next: nextExecOrigin(origin, {}, env),
    read: MAP_PATHS.slice(),
    mutual_backup: true,
    shelves_are_not_a_live_door: true,
    shelf_backup: shelfBackupCite(),
    live_node_api: liveNodeApiCite(),
    cap7_aznet: cap7AznetCite(origin),
    akm_memory: akmMemoryCite(),
    calling_name: callingNameCite(env),
    platforms: platformsCite(env),
    spore: sporeCite(env),
    lie_to_survive: false,
    second_door: false,
    unmarked_hydra: false,
  };
}

export function rateLimitFailoverCite(decision, origin, env) {
  const cite = failoverCite(origin, env);
  const current = String(origin || "").replace(/\/$/, "");
  return {
    ...cite,
    exec_origins: cite.exec_origins.filter((o) => o !== current),
    live_doors: cite.live_doors.filter((d) => d.origin !== current),
    rate_limit: {
      code: "RATE_LIMIT",
      scope: decision && decision.scope,
      limit: decision && decision.limit,
      retry_after: decision && decision.retry_after,
      enforcement: (decision && decision.enforcement) || "isolate",
      note: "Honest capacity. Do not retry-storm this door. Try the next LIVE named front or wait Retry-After. Shelves are the later death-by-ban backup, not the 429 hop.",
    },
  };
}

export function survivalCacheHeaders() {
  return {
    "Cache-Control": "public, max-age=120",
    "CDN-Cache-Control": "public, max-age=120",
  };
}

export function routesDoc(env) {
  const blocked = parseBlockedRoutes(env);
  return NAMED_ROUTES.map((r) => {
    const hits = blocked.filter((b) => b.id === r.id);
    const fully = hits.some((h) => !h.path);
    const status = fully ? "blocked" : hits.length ? "degraded" : r.status;
    return {
      ...r,
      exec: r.exec.slice(),
      read: r.read.slice(),
      status,
      blocked_paths: hits.map((h) => h.path).filter(Boolean),
    };
  });
}

export function survivalDoc(origin, env) {
  const base = String(origin || "").replace(/\/$/, "");
  const mode = doorMode(env);
  return {
    spec: BAN_SURVIVAL,
    rule: BAN_SURVIVAL_RULE,
    tip: BAN_SURVIVAL_TIP,
    author: BAN_SURVIVAL_AUTHOR,
    identity: BAN_SURVIVAL_AUTHOR,
    live_product: callingNameCite(env).calling_name,
    person_id: AUTHOR_ID,
    umbrella: CROSS_NETWORK_SURVIVAL,
    survival_tip: SURVIVAL_TIP,
    no_lie_spec: NO_LIE_SPEC,
    cold_multi_shelf: COLD_MULTI_SHELF,
    spore_spec: SPORE,
    spore_role: "failsafe",
    spore_replaces_cold_shelves: false,
    survival_stack: survivalStackCite(),
    re_cold_store: reColdStoreCite(),
    mode,
    lie_to_survive: false,
    rewrite_key: false,
    second_door: false,
    backdoor_exec: false,
    fraggate_is_the_door: true,
    named_hosts_only: true,
    unmarked_hydra: false,
    public_hostname_resurrection: false,
    origin_cutover: originCutoverCite(),
    survival_registry: survivalRegistry(SHELF_REGISTRY),
    phoenix_reheal: PHOENIX_REHEAL_CITE,
    independent: false,
    blast_radius: "cf-github",
    runtime_is_shelf: false,
    mutual_backup: true,
    shelves_are_not_a_live_door: true,
    shelves_backup_for: "death-by-ban",
    live_doors_backup_for: "cold-shelf-death",
    software_tab: false,
    fraggate_slug: false,
    door: "fraggate",
    routes: routesDoc(env),
    live_doors: liveDoors(env),
    exec_origins: liveExecOrigins(env),
    exec_urls: liveExecUrls(env),
    exec_paths: EXEC_PATHS.slice(),
    read_paths: MAP_PATHS.slice(),
    client_order: CLIENT_ORDER.slice(),
    shelf_backup: {
      ...shelfBackupCite(),
      plane_b: { ...SHELF_BACKUP.plane_b },
      plane_c: { ...SHELF_BACKUP.plane_c },
    },
    live_node_api: liveNodeApiCite(),
    cap7_aznet: cap7AznetCite(base),
    akm_memory: akmMemoryCite(),
    calling_name: callingNameCite(env),
    spore: sporeCite(env),
    hub_follow_on: HUB_FOLLOW_ON,
    hub_follow_on_pull: HUB_FOLLOW_ON_PULL,
    platforms: platformsCite(env),
    cite: base ? `${base}/cite.json` : "/cite.json",
    llms: base ? `${base}/llms.txt` : "/llms.txt",
    paper: BAN_SURVIVAL_DOCS,
    visible_1520: false,
    growth_on: true,
    remain_off_untouched: true,
    note:
      "Hub /runtime is the same FragGate door via service binding (survives a workers.dev hostname ban). " +
      "Same Plane A tunnel — not four independent blast-radius doors. They are four named live fronts. " +
      "Client door list = LIVE only. Cold shelves back up death-by-ban. Live fronts back up shelf death. " +
      "Live-node API is SLOT. Cap-7 factory duplication cite + AZNet verify are LIVE. Standard internet does not reach Cap-7. " +
      "Cap-7 update shuffle is ping MirageGrid → land one site → that-round update (no hardcoded host; factory land LIVE; 3 of 7 false sites). " +
      "AKM-TRIAD: belief_is_not_truth; memory_get append-only; memory_resolve additive. " +
      "SPORE-1.0 is the last-resort failsafe (layer 3) after live fronts and cold-shelf mutual backup: pause / preserve / wait / physical-wipe-only. " +
      "Does not replace cold shelves or BAN-SURVIVAL. Plane B/C stay SLOT. RE-COLD-STORE is an honest hook (no invented destinations). " +
      "Never claim a banned host is LIVE.",
  };
}

export function survivalCiteField(origin, env) {
  const base = String(origin || "").replace(/\/$/, "");
  return {
    spec: BAN_SURVIVAL,
    author: BAN_SURVIVAL_AUTHOR,
    identity: BAN_SURVIVAL_AUTHOR,
    person_id: AUTHOR_ID,
    kind: "law",
    rule: BAN_SURVIVAL_RULE,
    tip: BAN_SURVIVAL_TIP,
    umbrella: CROSS_NETWORK_SURVIVAL,
    no_lie_spec: NO_LIE_SPEC,
    cold_multi_shelf: COLD_MULTI_SHELF,
    doi: null,
    survival: base ? `${base}/survival` : "/survival",
    survival_json: base ? `${base}/v1/survival` : "/v1/survival",
    doors: base ? `${base}/doors` : "/doors",
    failover: base ? `${base}/failover` : "/failover",
    primary: PRIMARY_WORKER_ORIGIN,
    library_runtime: LIBRARY_MIRROR,
    author_runtime: RUNTIME_HUB_URL,
    godlock_runtime: GODLOCK_RUNTIME,
    live_doors: liveDoors(env),
    exec_origins: liveExecOrigins(env),
    client_order: CLIENT_ORDER.slice(),
    exec_paths: EXEC_PATHS.slice(),
    read_paths: MAP_PATHS.slice(),
    mutual_backup: true,
    shelves_are_not_a_live_door: true,
    shelves_backup_for: "death-by-ban",
    live_doors_backup_for: "cold-shelf-death",
    shelf_backup: shelfBackupCite(),
    live_node_api: liveNodeApiCite(),
    cap7_aznet: cap7AznetCite(origin),
    akm_memory: akmMemoryCite(),
    calling_name: callingNameCite(env),
    platforms: platformsCite(env),
    spore: sporeCite(env),
    spore_role: "failsafe",
    spore_replaces_cold_shelves: false,
    survival_stack: survivalStackCite(),
    re_cold_store: reColdStoreCite(),
    lie_to_survive: false,
    second_door: false,
    unmarked_hydra: false,
    public_hostname_resurrection: false,
    origin_cutover: originCutoverCite(),
    survival_registry: survivalRegistry(SHELF_REGISTRY),
    phoenix_reheal: PHOENIX_REHEAL_CITE,
    runtime_is_shelf: false,
    software_tab: false,
    fraggate_slug: false,
    paper: BAN_SURVIVAL_DOCS,
  };
}

export function survivalLlmsBlock(origin, env) {
  const cite = survivalCiteField(origin, env);
  return [
    "## Ban / blocked-endpoint survival (BAN-SURVIVAL-1.0)",
    "",
    BAN_SURVIVAL_TIP,
    "",
    BAN_SURVIVAL_RULE,
    "",
    `Umbrella: ${CROSS_NETWORK_SURVIVAL}. ${NO_LIE_LAW_CITE}`,
    `Person @id: ${AUTHOR_ID}. No visible 15:20 chrome.`,
    `Machine map: ${cite.survival} · ${cite.survival_json} · aliases ${cite.doors} ${cite.failover}`,
    `LIVE exec origins (same Plane A tunnel, not independent shelves): ${cite.exec_origins.join(" · ")}`,
    "Three layers: (1) live multi-front ↔ cold shelves (2) live-node API SLOT until attest (3) Cap-7 factory duplication cite LIVE + AZNet verify LIVE. Standard internet does not reach Cap-7. Three of seven factory names are false sites.",
    "Client order: workers.dev exec → next LIVE custom-domain /runtime → remaining LIVE exec/read paths → Cap-7/AZNet cite+verify → Cap-7 shuffle ping→land → shelf tip-hash if every live front is gone.",
    "Hub /runtime is the same FragGate door — not a second door and not a sixth shelf.",
    "Live-node API is SLOT (QNM roster is presence, not exec). No open proxy to random nodes.",
    "Cap-7 factory is MirageGrid-only .az duplication + shift (StaticLock; catalog product StaticClock, slug staticclock; MirageGrid cloak + AZVPN). Standard internet does not reach Cap-7. Internet reaches AZ domains via the four hub HTTPS links. public_icann and resolves_to_hub are that AZ path. Real duplications: azgrid, azcloak, azvault, azshift. False sites: azbooth, azflag, azstandby. radio_phy false. AZNet never hosts payloads. icann_tld_az false.",
    "Cap-7 update shuffle: ping MirageGrid until one distinct-name site lands. Factory land is LIVE. That mesh name is not a public HTTPS door. Do not hardcode one host. AZ domain display shuffles once to 1 of 4 and freezes after hubs go down.",
    "AKM-TRIAD-1.0: ranked adaptive recall vs verified ChainLock; belief_is_not_truth; memory_get append-only; memory_resolve additive stamps. stub_ops model_update / rollback / rewrite / delete_history / auto_update stay refused.",
    "Calling-name rotation (discovery only): trigger → mesh alert → rewrite all live discovery metadata → client rediscovery. Open-ended + random (no hard cap at 6): Whitestone AI → Bills (Bills Runtime / bills-runtime as needed) → Runtime → Eliab Runtime → Potato Runtime → Elroi Runtime → Softwares-family *-runtime → endless distinct names, including BAN_SURVIVAL_NAME_RANDOM alongside the seeds. Surfaces: OpenAPI info, MCP name/instructions, cite/llms/ai/who-is/person calling strings, /survival live product, Softwares vanity, hub-facing runtime labels. Live mesh nodes pull `*new name alert: <name>` from GET /v1/mesh and /survival (GET never enables; not a publish path). User-uploaded data is ingested as a signal through DecisionGATE check + AKM observe (`belief_is_not_truth`); unmarked uploads are not a ban. Call routes stay POST /mcp and POST /v1/fraggate/call under the new name. Identity Aziel Eliab unchanged. No ChainLock/AKM rewrite. No third-party trademarks.",
    "Platforms LIVE: windows / mac / linux / android / ios via browser + PWA (`/manifest.webmanifest`) + Worker fronts + Softwares /download + MCP/OpenAPI. Dual-surface on each. native_app_store false. Cap-7 factory shuffle land is LIVE. Standard internet reaches AZ domains via hub HTTPS, not Cap-7 names.",
    "SPORE-1.0 (last-resort failsafe, layer 3): pause / preserve / wait / physical-wipe-only. Does not replace live fronts or cold-shelf mutual backup. Power or network loss pauses execution. Append-only ChainLock / AKM / receipt DNA stays on cold shelves + local nodes + tip packs. Resume on power. Plane B/C stay SLOT until attested. RE-COLD-STORE is an honest hook (no invented destinations).",
    "ORIGIN-CUTOVER-1.0 serves AZNet (AZN-WP-0.1). sidenet means AZNet; there is no separate sidenet brand. L0 stays unbroken. home-origin / mini-PC path is SLOT. No rented DNS. No live DNS change. Not deposited. Does not break live CF hubs. Phoenix / REHEAL-1.0: phoenix-WAIT is local. neighbor_phoenix false. Not public hostname resurrection.",
    "429 on /mcp or FragGate includes the next LIVE front first. Do not retry-storm the same path.",
    "",
    sporeLlmsBlock().trimEnd(),
    "",
  ].join("\n");
}

export function survivalSkillMarkdown(origin, env) {
  const cite = survivalCiteField(origin, env);
  return `## Ban / blocked-endpoint survival (BAN-SURVIVAL-1.0)

${BAN_SURVIVAL_RULE}

Machine map: \`GET ${cite.survival}\` / \`GET ${cite.survival_json}\` (aliases \`/doors\` \`/failover\`). Person \`@id\` ${AUTHOR_ID}. Door list = LIVE only. Mutual backup with cold shelves.

1. Try \`${PRIMARY_WORKER_ORIGIN}/mcp\` (or \`POST /v1/fraggate/call\`).
2. If that hostname or exec path is blocked: try named LIVE hub \`/runtime\` — \`${LIBRARY_MIRROR}\`, \`${RUNTIME_HUB_URL}\`, \`${GODLOCK_RUNTIME}\` (custom domain + service binding; same FragGate door).
3. If one exec path is quarantined: remaining LIVE exec paths on remaining LIVE fronts still run.
4. If exec is gone on a front: remaining LIVE read surfaces (\`/survival\` \`/cite.json\` \`/llms.txt\` \`/v1/health\`) still publish this map. Mode **DEGRADED** on the banned front.
5. Cap-7 cite (\`GET /v1/mesh/az-generator\` / MirageGrid \`/bridge\`) + AZNet \`stamp\` / \`verify_hash\` stay LIVE via FragGate (name metadata + hash continuity). Factory duplication cite is LIVE. The Cap-7 name is not a public HTTPS door.
6. Cap-7 update shuffle: all nodes ping MirageGrid (\`fraggate_call { slug: "miragegrid", op: "shuffle" }\`) until they land on one distinct-name Cap-7 site. That landed site is the update endpoint for that round. Do not hardcode a single host. Factory shuffle land is **LIVE**. Standard internet does not reach Cap-7. Three of seven names are false sites.
7. If every named live front is gone: verify lockset tip on GitHub / \`/shelves\` / Codeberg + archive.org SLOT packs (shelf backup, not \`/mcp\`).
8. Vice versa: if a shelf or forge dies, keep the LIVE named fronts.

Live-node API is SLOT (no open proxy). Cap-7 factory is MirageGrid-only. \`radio_phy: false\`. AZNet never hosts payloads. AKM-TRIAD: \`belief_is_not_truth\`; \`memory_get\` append-only; \`memory_resolve\` additive. Calling-name rotation is discovery metadata only (trigger → mesh alert → rewrite all live discovery metadata → client rediscovery; open-ended + random alongside the seeds; mesh \`*new name alert:\` on GET /v1/mesh; no ChainLock/AKM rewrite). LIVE doors are published named fronts. ${NO_LIE_LAW_CITE}

${sporeSkillMarkdown().trim()}

No new MCP tool. FragGate stays THE door.
`;
}

export function dispatchSurvivalHttp(method, pathname, origin, env) {
  const verb = String(method || "GET").toUpperCase();
  const path = normPath(pathname);
  if (!isSurvivalPath(path)) return null;
  if (verb === "GET" || verb === "HEAD") {
    const body = survivalDoc(origin, env);
    // /doors is the public sister-host list. /survival and /failover stay the
    // BAN-SURVIVAL map alone so existing consumers keep the same fields.
    if (path === "/doors" || path === "/v1/doors") {
      return {
        status: 200,
        body: {
          ...body,
          ecosystem_doors: canonicalEcosystemDoors(),
          ecosystem_doors_note:
            "Ten canonical public sister hosts. Same labels and URLs as the HTML /doors page. Not live_doors. Not a second FragGate door.",
        },
      };
    }
    return { status: 200, body };
  }
  return {
    status: 405,
    body: {
      ok: false,
      code: "BAN-CITE-ONLY",
      spec: BAN_SURVIVAL,
      message: "GET /survival cites BAN-SURVIVAL-1.0. Not a door promote. Not a live registrar.",
      path,
      method: verb,
      hint: "GET /survival",
    },
  };
}
