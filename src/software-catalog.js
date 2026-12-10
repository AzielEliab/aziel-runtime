/**
 * Authoritative live software catalog + client update check.
 *
 * Hubs (azieleliab.com, azielcorpuslibrary.net, godlock.uk) fetch
 * GET /v1/software on each Software-tab request so a GitHub drop that
 * updates this runtime refreshes hub tabs without hand-editing copy.
 *
 * Sort law: Plain A–Z → Gate A–Z → Lock A–Z. Clock ≠ Lock.
 * Framing: separate / sibling software under ONE FragGate door.
 * Never "separate FragGate engines".
 *
 * Public identity: Aziel Eliab only.
 * SPDX-License-Identifier: Apache-2.0
 */

import { BUILD_GIT_SHA } from "./build-meta.js";
import { CATALOG_ALIASES, VERSIONS } from "./catalog-meta.js";
import { SOFTWARE_HUBS as CROSS_MAP_HUBS, crossMapFields } from "./cross-map.js";
import { catalogSetsFromParts } from "./catalog-sets.js";
import { MASTER_33_SLUGS, TAB_PLACEMENT_SLUGS, WORKER_ONLY_TAB_SLUGS, domainFields, domainMapView } from "./domain-map.js";
import { softwareCountFacts, softwareCountNote } from "./software-counts.js";
import { meterFieldsFor, softwareMeterRoster } from "./software-meters.js";
import { embeddedDigest } from "./engines/digest.js";
import { JEEVES_SUITE_HELP } from "./engines/aziel-corpus/jeeves.js";
import { LIVE_OPS, NAMED_STUBS, STUB_OPS, buildRegistry } from "./fraggate/registry.js";
import { meshHint } from "./mesh.js";
import { cap7Honesty, PAID_SATELLITE_HELD, QNM_MEMBERSHIP, QNM_NAMED_LIVE, QNM_SEPARATED, TRAFFIC_PATHS } from "./qnm-honesty.js";
import { qnsHint } from "./qns.js";
import { actReceiptHint } from "./library-receipts.js";
import { survivalHint } from "./cross-network-survival.js";
import { shelvesCiteField } from "./cold-multi-shelf.js";
import {
  AUTHOR_ID,
  HUMAN_USE_SENTENCE,
  azcoherenceCiteField,
  discoveryHostFields,
  hubsCiteField,
  LIBRARY_ORIGIN,
  sisterProductCiteField,
} from "./seo.js";
import { socialStatusField } from "./social-status.js";
import { websiteDesignsField, websiteDesignsOnCorpusCard } from "./website-designs.js";
import { softwareDescription, softwareOneLine } from "./software-copy.js";
import { platformsCite } from "./platforms.js";
import { searchAssociationField } from "./search-association.js";
import { softwaresDecision } from "./auto-update/adopt.js";

/**
 * Live Worker products that are Softwares-tab cards but not FragGate engines.
 * Do not invent LIVE_OPS or engine_digest for these slugs.
 * Counted Whitestone zip uses the download-tracker Worker (ARK-style worker_home).
 * Live web app stays on the product Worker.
 * Author: Aziel Eliab only.
 */
export const WHITESTONE_TRACKER_WORKER = "whitestone-download-tracker";
export const WHITESTONE_TRACKER_ORIGIN = `https://${WHITESTONE_TRACKER_WORKER}.vibelock.workers.dev`;
export const WHITESTONE_APP_ORIGIN = "https://whitestone.vibelock.workers.dev";

export const WORKER_ONLY_PRODUCTS = Object.freeze([
  {
    slug: "whitestone",
    name: "Whitestone",
    worker: WHITESTONE_TRACKER_WORKER,
    web_app: `${WHITESTONE_APP_ORIGIN}/`,
    github: "https://github.com/AzielEliab/Whitestone",
    version: VERSIONS.whitestone || "1.6.0",
    author: "Aziel Eliab",
    identity: "Aziel Eliab",
    worker_only: true,
    engine: false,
    fraggate_engine: false,
  },
]);

export const SOFTWARE_SORT_LAW = "plain A–Z → gate A–Z → lock A–Z (Clock ≠ Lock)";
export const SOFTWARE_FRAMING =
  "Separate software / sibling software under one FragGate door. Never separate FragGate engines. Clock is not Lock.";
export const SOFTWARE_HUBS = CROSS_MAP_HUBS;
export const BUCKET_RANK = Object.freeze({ plain: 0, gate: 1, lock: 2 });
export const RUNTIME_SOFTWARE_SLUG = "aziel-runtime";

const RUNTIME_ALIASES = Object.freeze({
  runtime: RUNTIME_SOFTWARE_SLUG,
  "aziel-runtime": RUNTIME_SOFTWARE_SLUG,
  azielruntime: RUNTIME_SOFTWARE_SLUG,
  "aziel-eliab-runtime": RUNTIME_SOFTWARE_SLUG,
});

/**
 * Bucket from public name/slug. *clock is never lock (StaticClock ≠ Lock).
 * *gate is gate. *lock (and not clock) is lock. Else plain.
 */
export function softwareBucket(name, slug) {
  const n = String(name || "")
    .trim()
    .toLowerCase();
  const s = String(slug || "")
    .trim()
    .toLowerCase();
  const clock = n.endsWith("clock") || s.endsWith("clock");
  const lock = !clock && (n.endsWith("lock") || s.endsWith("lock"));
  const gate = n.includes("gate") || s.includes("gate");
  if (lock) return "lock";
  if (gate) return "gate";
  return "plain";
}

export function compareSoftwareEntries(a, b) {
  const ra = BUCKET_RANK[a && a.bucket] ?? 9;
  const rb = BUCKET_RANK[b && b.bucket] ?? 9;
  if (ra !== rb) return ra - rb;
  return String((a && a.name) || "").localeCompare(String((b && b.name) || ""), "en", {
    sensitivity: "base",
  });
}

export function sortSoftwareEntries(entries) {
  return (entries || []).slice().sort(compareSoftwareEntries);
}

/**
 * Softwares-card mesh stamp. Membership, default enable, and MESH_RADIOS
 * are on for every card. The three QNM named flags are on. Cap-7 factory
 * name-plane active use is on. Designed traffic paths (LAN, Wi-Fi,
 * Bluetooth, RF, photon, AM, FM, SDR satellite receive) are switched on
 * and live false. Paid satellite stays HELD. Radio PHY and Cap-7 public
 * ICANN stay false. Whitestone is not a software_nodes row.
 */
export function softwareMeshStamp(slug, { fanout = false } = {}) {
  const stamp = {
    mesh_default: QNM_MEMBERSHIP.mesh_default,
    product_mesh: QNM_MEMBERSHIP.product_mesh,
    mesh_membership: QNM_MEMBERSHIP.mesh_membership,
    mesh_radios: QNM_MEMBERSHIP.mesh_radios,
    radios: QNM_MEMBERSHIP.radios,
    get_never_enables: QNM_MEMBERSHIP.get_never_enables,
    ...QNM_NAMED_LIVE,
    radio_phy: QNM_SEPARATED.radio_phy,
    worker_hardware: QNM_SEPARATED.worker_hardware,
    worker_radios_live: QNM_SEPARATED.worker_radios_live,
    ...cap7Honesty(),
    traffic_paths_enabled: TRAFFIC_PATHS.enabled === true,
    traffic_paths_live: false,
    traffic_paths_open: TRAFFIC_PATHS.open_paths,
    traffic_paths_held: TRAFFIC_PATHS.held_paths,
    traffic_paths: TRAFFIC_PATHS.paths,
    paid_satellite_held: PAID_SATELLITE_HELD.held === true,
    paid_satellite_checkout: false,
    paid_satellite_skus: false,
    paid_satellite_plans: false,
    paid_satellite_spend: false,
    software_nodes_row: fanout === true,
  };
  if (slug === "azmail") {
    stamp.mail_ring_default = "off";
    stamp.mail_ring_packet_live = false;
    stamp.mail_ring_note =
      "Suite membership and the three QNM named flags are on. The anonymous mail ring stays default off and is not a packet path.";
  }
  if (slug === "whitestone") {
    stamp.software_nodes_row = false;
    stamp.fanout_note =
      "worker_only. Not a {slug}-worker software_nodes row. Softwares tab 42 is not software_nodes.";
  }
  return stamp;
}

export function workerHostOf(product) {
  if (!product || !product.slug) return null;
  if (product.slug === "aziel-corpus") return LIBRARY_ORIGIN;
  if (!product.worker) return null;
  return `https://${product.worker}.vibelock.workers.dev`;
}

function sanitizeGitSha(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  if (!/^[0-9a-f]{7,40}$/i.test(s)) return null;
  return s.toLowerCase();
}

/** Cloudflare Worker version ids are UUIDs. Anything else is not published. */
const VERSION_ID_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function sanitizeVersionId(raw) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s || /^null$/i.test(s)) return null;
  if (!VERSION_ID_UUID.test(s)) return null;
  return s.toLowerCase();
}

/** Cite shape. Bare GET /v1/update/check is not a check (slug required). */
export const UPDATE_CHECK_CITE = "/v1/update/check?slug={slug}&version={installed}";

export function updateCheckUrl(base) {
  const root = String(base || "").replace(/\/$/, "");
  return root ? `${root}${UPDATE_CHECK_CITE}` : UPDATE_CHECK_CITE;
}

/** Human catalog date. ISO timestamps collapse to YYYY-MM-DD. Other strings pass through. */
export function catalogDate(raw) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return null;
  const day = /^(\d{4}-\d{2}-\d{2})(?:$|T)/.exec(s);
  return day ? day[1] : s;
}

export function softwareMeta(env, extras = {}) {
  const meta = env && env.CF_VERSION_METADATA && typeof env.CF_VERSION_METADATA === "object" ? env.CF_VERSION_METADATA : {};
  const fromVar = sanitizeGitSha(env && env.GIT_SHA);
  const fromExtra = sanitizeGitSha(extras.git_sha);
  const fromTag = sanitizeGitSha(meta.tag);
  const fromId = sanitizeGitSha(meta.id);
  const fromBuild = sanitizeGitSha(BUILD_GIT_SHA);
  let sha = null;
  let git_sha_source = null;
  if (fromVar) {
    sha = fromVar;
    git_sha_source = "deploy_var";
  } else if (fromExtra) {
    sha = fromExtra;
    git_sha_source = "catalog_extra";
  } else if (fromTag) {
    sha = fromTag;
    git_sha_source = "cf_version_metadata";
  } else if (fromId) {
    sha = fromId;
    git_sha_source = "cf_version_metadata";
  } else if (fromBuild) {
    sha = fromBuild;
    git_sha_source = "build_meta";
  }
  const bundleRaw = String((env && env.BUNDLE_DIGEST) || "").trim().toLowerCase();
  const bundle_digest = /^[a-f0-9]{64}$/.test(bundleRaw) ? bundleRaw : null;
  const git_sha_tracks_deployed_tip = git_sha_source === "deploy_var";
  const deploy_lag = git_sha_tracks_deployed_tip ? null : "deploy lag";
  const deploy_lag_note = git_sha_tracks_deployed_tip
    ? "Deployed tip. GIT_SHA was set when this Worker was deployed. That sha is the deploy stamp. It is not a claim that a newer git commit is already running."
    : "deploy lag. This git sha is not a live deploy stamp, so the catalog does not claim the Worker is on git HEAD.";
  // Live deploy stamp beats the baked LASTMOD fallback (extras.updated_at)
  // so a tip deploy does not leave Softwares updated_at on an older wave.
  // env.UPDATED_AT stays an explicit operator override.
  const updated =
    catalogDate(env && env.UPDATED_AT) ||
    catalogDate(meta.timestamp) ||
    catalogDate(extras.updated_at) ||
    null;
  const fromBinding = sanitizeVersionId(meta.id);
  const versionFromVar = sanitizeVersionId(env && env.VERSION_ID);
  const versionFromExtra = sanitizeVersionId(extras.version_id);
  const version_id = fromBinding || versionFromVar || versionFromExtra || null;
  let version_id_source = null;
  if (fromBinding) version_id_source = "cf_version_metadata";
  else if (versionFromVar) version_id_source = "version_id_var";
  else if (versionFromExtra) version_id_source = "catalog_extra";
  const version_id_note = version_id
    ? version_id_source === "cf_version_metadata"
      ? "version_id is env.CF_VERSION_METADATA.id, read at serve time. It is not a baked constant."
      : version_id_source === "version_id_var"
        ? "version_id is the VERSION_ID deploy var. The Cloudflare version metadata binding was unset. It is not a baked constant."
        : "version_id was supplied with this catalog read. It is not a baked constant."
    : "GET /v1/software does not expose version_id. Cloudflare Worker version metadata (CF_VERSION_METADATA.id) is unbound in this isolate, and VERSION_ID is unset. No version_id was invented.";
  return {
    git_sha: sha,
    git_sha_source,
    git_sha_tracks_deployed_tip,
    deploy_lag,
    deploy_lag_note,
    updated_at: updated,
    version_id,
    version_id_source,
    version_id_note,
    bundle_digest,
    bundle_digest_source: bundle_digest ? "deploy_var" : null,
  };
}

/** Stamp a catalog body with the live deploy-sha cite. A baked pin is deploy lag, not git HEAD. */
export function applyCatalogGitHonesty(catalog, honesty) {
  if (!catalog || typeof catalog !== "object") return catalog;
  const git_sha = honesty && honesty.git_sha ? honesty.git_sha : catalog.git_sha || null;
  const tracks = honesty && honesty.git_sha_tracks_deployed_tip === true;
  const deploy_lag = tracks ? null : (honesty && honesty.deploy_lag) || "deploy lag";
  const deploy_lag_note = tracks
    ? (honesty && honesty.deploy_lag_note) || null
    : (honesty && honesty.deploy_lag_note) ||
      "deploy lag. This git sha is not a live deploy stamp, so the catalog does not claim the Worker is on git HEAD.";
  const software = Array.isArray(catalog.software)
    ? catalog.software.map((card) =>
        card && typeof card === "object" ? { ...card, git_sha, git_sha_tracks_deployed_tip: tracks } : card,
      )
    : catalog.software;
  return {
    ...catalog,
    git_sha,
    git_sha_source: (honesty && honesty.git_sha_source) || null,
    git_sha_tracks_deployed_tip: tracks,
    deploy_lag,
    deploy_lag_note,
    software,
  };
}

function catalogGitCite(extra = {}) {
  if (extra && extra.git_sha_source) {
    const tracks = extra.git_sha_tracks_deployed_tip === true;
    return {
      git_sha: sanitizeGitSha(extra.git_sha || extra.gitSha) || null,
      git_sha_source: extra.git_sha_source,
      git_sha_tracks_deployed_tip: tracks,
      deploy_lag: tracks ? null : extra.deploy_lag || "deploy lag",
      deploy_lag_note:
        extra.deploy_lag_note ||
        (tracks
          ? "Deployed tip. GIT_SHA was set when this Worker was deployed. That sha is the deploy stamp. It is not a claim that a newer git commit is already running."
          : "deploy lag. This git sha is not a live deploy stamp, so the catalog does not claim the Worker is on git HEAD."),
    };
  }
  if (extra && extra.env) return softwareMeta(extra.env, { updated_at: extra.updated_at, version_id: extra.version_id });
  if (extra && (extra.git_sha || extra.gitSha)) return softwareMeta({}, { git_sha: extra.git_sha || extra.gitSha });
  return {
    git_sha: null,
    git_sha_source: null,
    git_sha_tracks_deployed_tip: false,
    deploy_lag: "deploy lag",
    deploy_lag_note: "deploy lag. No deploy stamp was passed. This catalog does not claim the Worker is on git HEAD.",
  };
}

function doorHonesty(slug, kind) {
  const stubs = (STUB_OPS[slug] || []).slice();
  if (kind === "worker_only") {
    return {
      public_door: false,
      public_door_ops: [],
      stub_ops: stubs,
      door_label: "worker only — FragGate status none",
      open_live_door: false,
    };
  }
  if (kind === "stub") {
    return {
      public_door: false,
      public_door_ops: [],
      stub_ops: stubs,
      door_label: "stub — refuse on the public door",
      open_live_door: false,
    };
  }
  const ops = Array.isArray(LIVE_OPS[slug]) ? LIVE_OPS[slug].slice() : [];
  if (!ops.length) {
    return {
      public_door: false,
      public_door_ops: [],
      stub_ops: stubs,
      door_label: "local only — no public FragGate door",
      open_live_door: false,
    };
  }
  return {
    public_door: true,
    public_door_ops: ops,
    stub_ops: stubs,
    door_label: stubs.length ? "live FragGate door — named stub ops refuse" : "live FragGate door",
    open_live_door: true,
  };
}

function agentHints(base, slug, status) {
  const root = String(base || "").replace(/\/$/, "");
  const executes = status === "live";
  let pipeline = "fraggate_list → fraggate_describe → fraggate_call";
  if (status === "local_only") {
    pipeline = "fraggate_list → fraggate_describe. fraggate_call refuses FG-LOCAL-ONLY. No public door.";
  } else if (status === "stub") {
    pipeline = "fraggate_list → fraggate_describe. fraggate_call refuses FG-STUB. Not a live public door.";
  }
  return {
    mcp: `${root}/mcp`,
    skill: `${root}/v1/skill`,
    fraggate_list: `${root}/v1/fraggate/list`,
    fraggate_describe: `${root}/v1/fraggate/describe?slug=${encodeURIComponent(slug)}`,
    fraggate_call: `${root}/v1/fraggate/call`,
    fraggate_call_executes: executes,
    open_live_door: executes,
    software: `${root}/v1/software`,
    pull: status === "stub" ? null : `${root}/v1/pull/${slug}`,
    pipeline,
  };
}

function catalogDoorLive(slug) {
  const ops = LIVE_OPS[slug];
  return Array.isArray(ops) && ops.length > 0;
}

export function liveSoftwareCard(product, origin, meta = {}) {
  const base = String(origin || "").replace(/\/$/, "");
  const host = workerHostOf(product);
  const discovery = discoveryHostFields(base);
  const bucket = softwareBucket(product.name, product.slug);
  const domain = domainFields(product.slug);
  const doorLive = catalogDoorLive(product.slug);
  const honesty = doorHonesty(product.slug, doorLive ? "live" : "local_only");
  const worker_home_note = host
    ? null
    : doorLive
      ? "No separate product Worker. The in-repo door is FragGate on this runtime. Do not invent a download-tracker URL."
      : "SLOT. No product Worker and no public FragGate door. Nothing was invented.";
  return {
    slug: product.slug,
    name: product.name,
    bucket,
    domain: domain.domain,
    domain_id: domain.domain_id,
    placement: domain.placement,
    status: doorLive ? "live" : "local_only",
    fraggate_status: doorLive ? "live" : "local_only",
    ...honesty,
    version: product.version || null,
    one_line: product.oneLine || product.one_line || product.name,
    description: softwareDescription(product.slug, product),
    worker_home: host ? `${host}/` : null,
    worker_home_note,
    ...(host ? {} : doorLive ? { in_repo_home: `${base}/p/${product.slug}` } : {}),
    download_url: host ? `${host}/download` : null,
    host: discovery.primary_host,
    homepage: discovery.homepage,
    primary_host: discovery.primary_host,
    github: product.github || null,
    mcp: `${base}/mcp`,
    agent: agentHints(base, product.slug, doorLive ? "live" : "local_only"),
    engine_digest: embeddedDigest(product.slug) || null,
    updated_at: meta.updated_at || null,
    git_sha: meta.git_sha || null,
    git_sha_tracks_deployed_tip: meta.git_sha_tracks_deployed_tip === true,
    ...(product.slug === "azvpn" ? { plain_status: "VPN on at boot", opt_out: false } : {}),
    ...meterFieldsFor(product),
    door: doorLive ? "fraggate" : "none",
    kind: "software",
    mesh: meshHint("/v1/mesh"),
    qns_cd: qnsHint(),
    ...crossMapFields(product.slug),
    ...(doorLive
      ? {}
      : {
          local_only: true,
          note:
            "Device-local. FragGate status is local_only — no public door. Hub tab must not read this card as public-door live.",
        }),
    ...(product.local_destructive_boundary
      ? {
          local_destructive_boundary: true,
          surface: "live-with-local-destructive-boundary",
          public_mesh_destructive: false,
        }
      : {}),
    ...(product.slug === "aziel-corpus" ? websiteDesignsOnCorpusCard(base) : {}),
    ...(product.slug === "aziel-corpus" ? { suite_help: JEEVES_SUITE_HELP } : {}),
    ...softwareMeshStamp(product.slug, { fanout: true }),
  };
}

export function workerOnlySoftwareCard(spec, origin, meta = {}) {
  const base = String(origin || "").replace(/\/$/, "");
  const host = workerHostOf(spec);
  const discovery = discoveryHostFields(base);
  const bucket = softwareBucket(spec.name, spec.slug);
  const domain = domainFields(spec.slug);
  const oneLine = softwareOneLine(spec.slug, spec.one_line || spec.name);
  const honesty = doorHonesty(spec.slug, "worker_only");
  return {
    slug: spec.slug,
    name: spec.name,
    bucket,
    domain: domain.domain,
    domain_id: domain.domain_id,
    placement: domain.placement,
    status: "live",
    fraggate_status: "none",
    ...honesty,
    version: spec.version || VERSIONS[spec.slug] || null,
    one_line: oneLine,
    description: softwareDescription(spec.slug, spec),
    worker_home: host ? `${host}/` : null,
    download_url: host ? `${host}/download` : null,
    host: discovery.primary_host,
    homepage: discovery.homepage,
    primary_host: discovery.primary_host,
    web_app: spec.web_app || null,
    github: spec.github || null,
    mcp: `${base}/mcp`,
    agent: {
      mcp: `${base}/mcp`,
      skill: null,
      fraggate_list: null,
      fraggate_describe: null,
      fraggate_call: null,
      software: `${base}/v1/software`,
      pull: null,
      fraggate_call_executes: false,
      open_live_door: false,
      pipeline: "Live Worker only. FragGate status is none. Do not invent fraggate_call ops.",
    },
    engine_digest: null,
    updated_at: meta.updated_at || null,
    git_sha: meta.git_sha || null,
    door: "none",
    kind: "software",
    engine: false,
    fraggate_engine: false,
    worker_only: true,
    ...meterFieldsFor(spec),
    note:
      "Live Worker. FragGate status is none. Hub tab reads worker_home / download_url / web_app. Case Mode is a product feature. Session-only. Author: Aziel Eliab only. Do not invent fraggate_call ops.",
    mesh: meshHint("/v1/mesh"),
    qns_cd: qnsHint(),
    ...crossMapFields(spec.slug),
    ...softwareMeshStamp(spec.slug, { fanout: false }),
  };
}

export function stubSoftwareCard(spec, origin, meta = {}) {
  const base = String(origin || "").replace(/\/$/, "");
  const discovery = discoveryHostFields(base);
  const bucket = softwareBucket(spec.name, spec.slug);
  const domain = domainFields(spec.slug);
  const honesty = doorHonesty(spec.slug, "stub");
  return {
    slug: spec.slug,
    name: spec.name,
    bucket,
    domain: domain.domain,
    domain_id: domain.domain_id,
    placement: domain.placement,
    status: "stub",
    ...honesty,
    version: spec.version || null,
    one_line: spec.one_line || spec.description || spec.note || spec.name,
    description: spec.description || spec.one_line || spec.note || spec.name,
    worker_home: null,
    download_url: null,
    host: discovery.primary_host,
    homepage: discovery.homepage,
    primary_host: discovery.primary_host,
    github: spec.github || null,
    mcp: `${base}/mcp`,
    agent: agentHints(base, spec.slug, "stub"),
    updated_at: meta.updated_at || null,
    git_sha: meta.git_sha || null,
    door: "fraggate",
    kind: "software",
    local_not_hosted: true,
    engine: false,
    note: spec.note || "stub / local-not-hosted. Name only. FragGate status is stub.",
    mesh: meshHint("/v1/mesh"),
    qns_cd: qnsHint(),
    ...crossMapFields(spec.slug),
    ...softwareMeshStamp(spec.slug, { fanout: false }),
  };
}

export function listSoftwareEntries(products, origin, meta = {}) {
  const live = (products || []).map((p) => liveSoftwareCard(p, origin, meta));
  const stubs = (NAMED_STUBS || []).map((s) => stubSoftwareCard(s, origin, meta));
  const workerOnly = (WORKER_ONLY_PRODUCTS || []).map((s) => workerOnlySoftwareCard(s, origin, meta));
  return sortSoftwareEntries(live.concat(stubs, workerOnly));
}

function assertWorkerOnlyTabSlugs() {
  const fromCards = (WORKER_ONLY_PRODUCTS || []).map((s) => s.slug).slice().sort();
  const fromMap = WORKER_ONLY_TAB_SLUGS.slice().sort();
  if (fromCards.join("\0") !== fromMap.join("\0")) {
    throw new Error("WORKER_ONLY_PRODUCTS slugs must match WORKER_ONLY_TAB_SLUGS");
  }
}

/** Softwares tab vs FragGate registry/allowlist vs software_nodes fan-out. Membership is not merged. */
export function catalogSetsFor(products, softwareEntries) {
  assertWorkerOnlyTabSlugs();
  const software = Array.isArray(softwareEntries) ? softwareEntries : listSoftwareEntries(products, "https://catalog-sets.invalid");
  const expected = (products || [])
    .map((p) => p.slug)
    .concat(WORKER_ONLY_TAB_SLUGS)
    .slice()
    .sort();
  const actual = software.map((s) => s.slug).slice().sort();
  if (expected.join("\0") !== actual.join("\0")) {
    throw new Error("Softwares slugs must stay PRODUCTS plus WORKER_ONLY_TAB_SLUGS");
  }
  return catalogSetsFromParts(products, buildRegistry(products).entries, Object.keys(LIVE_OPS), WORKER_ONLY_TAB_SLUGS);
}

/** Null when the off decision matches the catalog. A mismatch is reported and does not throw. */
export function catalogAutoUpdateReport(software, decision) {
  const list = Array.isArray(software) ? software : [];
  const bad = !decision
    || decision.count !== list.length
    || decision.enabled !== false
    || decision.live !== false
    || decision.code !== "UPDATE-OFF";
  if (!bad) return null;
  return {
    ok: false,
    code: decision && typeof decision.code === "string" ? decision.code : "UPDATE-STATE",
    enabled: !!(decision && decision.enabled === true),
    live: false,
    decision_count: decision && Number.isFinite(decision.count) ? decision.count : null,
    catalog_count: list.length,
    message: "Softwares auto-update decision does not match the catalog. The catalog count is unchanged.",
  };
}

export function softwareCatalog(origin, products, extra = {}) {
  const base = String(origin || "").replace(/\/$/, "");
  const git = catalogGitCite(extra);
  const meta = {
    updated_at: extra.updated_at || extra.updatedAt || null,
    git_sha: git.git_sha,
    git_sha_tracks_deployed_tip: git.git_sha_tracks_deployed_tip === true,
  };
  const versionMeta = softwareMeta(extra.env || {}, { version_id: extra.version_id || null });
  const software = listSoftwareEntries(products, base, meta);
  const awareness = {
    ...socialStatusField(base),
    product_stats_template_is_probe_license: false,
  };
  const softwares_meters = softwareMeterRoster(products, WORKER_ONLY_PRODUCTS);
  let autoDecision = null;
  try {
    autoDecision = softwaresDecision(software.map((s) => s.slug));
  } catch (err) {
    autoDecision = { count: null, enabled: false, live: false, code: "UPDATE-STATE", message: String(err && err.message ? err.message : err) };
  }
  const autoUpdateReport = catalogAutoUpdateReport(software, autoDecision);
  const count_definitions = softwareCountFacts(products);
  const observed_live_count = software.filter((s) => s.status === "live").length;
  count_definitions.observed_tab = software.length;
  count_definitions.observed_live_count = observed_live_count;
  count_definitions.label_matches_tab =
    count_definitions.softwares_tab_placements === software.length && count_definitions.live_count === observed_live_count;
  return {
    ok: true,
    author: "Aziel Eliab",
    identity: "Aziel Eliab",
    author_id: AUTHOR_ID,
    search_association: searchAssociationField(base, extra.env),
    version: extra.runtimeVersion || extra.version || null,
    suite_calling_name: extra.calling_name || "Aziel Runtime",
    suite_calling_slug: extra.calling_slug || "aziel-runtime",
    calling_name_alert: extra.calling_name_alert || null,
    calling_name_rotated: extra.calling_name_rotated === true,
    door: "fraggate",
    kernel: false,
    kernel_repo_url: "https://github.com/AzielEliab/fraggate",
    framing: SOFTWARE_FRAMING,
    sort_law: SOFTWARE_SORT_LAW,
    updated_at: meta.updated_at,
    git_sha: git.git_sha,
    git_sha_source: git.git_sha_source,
    git_sha_tracks_deployed_tip: git.git_sha_tracks_deployed_tip === true,
    deploy_lag: git.deploy_lag,
    deploy_lag_note: git.deploy_lag_note,
    version_id: versionMeta.version_id,
    version_id_source: versionMeta.version_id_source,
    version_id_note: versionMeta.version_id_note,
    ...(autoUpdateReport ? { auto_update_report: autoUpdateReport } : {}),
    count: software.length,
    count_definitions,
    live_count: observed_live_count,
    local_only_count: software.filter((s) => s.status === "local_only").length,
    stub_count: software.filter((s) => s.status === "stub").length,
    worker_only_count: software.filter((s) => s.worker_only).length,
    suite_download: `${base}/download`,
    suite_download_v1: `${base}/v1/suite/download`,
    suite_download_note:
      "One-click suite pack JSON (REAL catalog + FoldLock tip + mesh cite). Worker wasm / WireGuard / OpenVPN SLOT. Counted GET /download. LIVE on Windows / Mac / Linux / Android / iPhone via browser + PWA + Worker UI (native_app_store false). Not . " +
      HUMAN_USE_SENTENCE +
      " Optional suite pack JSON remains at /download.",
    platforms: platformsCite(extra.env),
    isolation_software_count: MASTER_33_SLUGS.length,
    tab_placement_slugs: TAB_PLACEMENT_SLUGS.slice(),
    count_note: softwareCountNote(products),
    softwares_meters,
    catalog_sets: catalogSetsFor(products, software),
    ...discoveryHostFields(base),
    software,
    domains: domainMapView(),
    mcp: `${base}/mcp`,
    fraggate: `${base}/v1/fraggate`,
    fraggate_software: `${base}/v1/fraggate/software`,
    catalog: `${base}/v1/catalog.json`,
    stats: awareness,
    social_status: awareness,
    update_check: updateCheckUrl(base),
    update_manifest: `${base}/v1/update/manifest`,
    hubs: SOFTWARE_HUBS.slice(),
    hubs_crawl: hubsCiteField(),
    azcoherence: azcoherenceCiteField(base),
    sister_products: sisterProductCiteField(),
    mesh_get_never_enables: true,
    hubs_note:
      "Hubs (azieleliab.com, azielcorpuslibrary.net, godlock.uk) fetch GET /v1/software on each Software-tab request. A GitHub drop that updates this runtime refreshes those tabs without hand-editing hub copy.",
    note: SOFTWARE_FRAMING,
    mesh: {
      ...meshHint("/v1/mesh"),
      status: `${base}/v1/mesh/status`,
      nodes: `${base}/v1/mesh/nodes`,
      note: "QNM-BUILD-1.0 suite rollup (companion to AIH-WP-1.1). Read-only suite-presence is ON by default. GET /v1/mesh never enables radios beyond that. Public Nodes (nodes) count human mesh users plus cited human uses (USES). nodes_are_not_unique_humans. Do not paint nodes or human_uses as people. Public Live Nodes (live_nodes) count human mesh users plus concurrent site viewers (site_live_viewers). software_nodes is the {slug}-worker roster. Downloaded Softwares instances stay instance_nodes. Channel plane (wifi / bluetooth / rf / photon) is cite/operator-armed — live hardware on local qnm-node; Worker channel_plane stays cite-only (worker_hardware:false). Public VPN auto-binds AZVPN (cite-only on GET). Public disable of suite-presence is refused. NO-LIE / NO-REWRITE: receipts that still hash; copies not all on one tunnel; no rewrite key; never lie to survive. COLD-MULTI-SHELF-1.0: GET /shelves cites corpus#96 honesty. SPORE-1.0: last-resort failsafe after live fronts and cold shelves; power-loss pauses metabolism; preserve DNA; wait; physical-wipe-only; does not replace shelves. Full node is local qnm-node/. Anon-broadcast is a local sibling of that process, never a publish path. Isolation is single-node security-awareness (a bad peer or self), not a fence of the mesh to 127.0.0.1. Phoenix is a local reboot loop (wait / re-seal, phoenix_lock), not public hostname resurrection. Loopback is an optional L1 peer bearer. Cap-7 factory exec is LIVE on the Cap-7 plane and is not a public egress IP. Home-origin and cold shelves stay SLOT. Packet-transfer coding design is QNS-CD-1.0 (photon QNS1 1.3 on local qnsd; Worker cites only). Open-world awareness binds 0.0.0.0 beside suite radios. The operator lock is LIVE. The Worker does not open that socket (live-when-configured on local qnm-node). forced_loopback and loopback_isolation are not the mesh fence.",
      qns_cd: qnsHint(),
    },
    qns: `${base}/v1/qns`,
    qns_cd: qnsHint(),
    receipts: `${base}/v1/receipts`,
    act_receipt: actReceiptHint(),
    survival: survivalHint(),
    shelves: shelvesCiteField(base),
    azpipe_arch: `${base}/v1/azpipe/arch`,
    website_designs: websiteDesignsField(base),
  };
}

export function resolveSoftwareSlug(raw, products, extra = {}) {
  const key = String(raw || "")
    .trim()
    .toLowerCase();
  if (!key) return null;
  const liveSlug = String(extra.calling_slug || "").trim().toLowerCase();
  const liveName = String(extra.calling_name || "").trim().toLowerCase();
  if (liveSlug && key === liveSlug) return RUNTIME_SOFTWARE_SLUG;
  if (liveName && key === liveName) return RUNTIME_SOFTWARE_SLUG;
  if (RUNTIME_ALIASES[key]) return RUNTIME_SOFTWARE_SLUG;
  if (products && products.some((p) => p.slug === key)) return key;
  const aliased = CATALOG_ALIASES[key];
  if (aliased && products && products.some((p) => p.slug === aliased)) return aliased;
  if ((NAMED_STUBS || []).some((s) => s.slug === key)) return key;
  const stubAlias = CATALOG_ALIASES[key];
  if (stubAlias && (NAMED_STUBS || []).some((s) => s.slug === stubAlias)) return stubAlias;
  if ((WORKER_ONLY_PRODUCTS || []).some((s) => s.slug === key)) return key;
  const workerAlias = CATALOG_ALIASES[key];
  if (workerAlias && (WORKER_ONLY_PRODUCTS || []).some((s) => s.slug === workerAlias)) return workerAlias;
  const byName = (products || []).find((p) => String(p.name).toLowerCase() === key);
  if (byName) return byName.slug;
  const stubName = (NAMED_STUBS || []).find((s) => String(s.name).toLowerCase() === key);
  if (stubName) return stubName.slug;
  const workerName = (WORKER_ONLY_PRODUCTS || []).find((s) => String(s.name).toLowerCase() === key);
  if (workerName) return workerName.slug;
  return null;
}

/** Compare dotted numeric versions. Returns a-b (neg if a < b). Null if unparseable. */
export function compareVersions(a, b) {
  const pa = parseVersionParts(a);
  const pb = parseVersionParts(b);
  if (!pa || !pb) return null;
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x !== y) return x - y;
  }
  return 0;
}

export function parseVersionParts(raw) {
  const s = String(raw || "")
    .trim()
    .replace(/^v/i, "");
  if (!s) return null;
  const core = s.split(/[-+]/)[0];
  if (!/^\d+(\.\d+)*$/.test(core)) return null;
  return core.split(".").map((n) => Number(n));
}

function updateAvailable(current, latest) {
  if (!latest) return false;
  if (!current) return true;
  const cmp = compareVersions(current, latest);
  if (cmp != null) return cmp < 0;
  return String(current).trim() !== String(latest).trim();
}

export function updateCheck({ slug, version, current } = {}, origin, products, extra = {}) {
  const installed = version != null && version !== "" ? version : current;
  const raw = slug == null ? "" : String(slug).trim();
  if (!raw) {
    return {
      ok: false,
      error: "slug required",
      slug: null,
      hint: `GET ${UPDATE_CHECK_CITE}`,
      example: "GET /v1/update/check?slug=aziel-runtime",
      status: 400,
    };
  }
  const key = resolveSoftwareSlug(raw, products, extra);
  if (!key) {
    return {
      ok: false,
      error: "unknown product",
      slug: slug || null,
      hint: "GET /v1/software or GET /v1/update/manifest",
      status: 404,
    };
  }

  const base = String(origin || "").replace(/\/$/, "");
  const catalog = softwareCatalog(base, products, extra);
  const card = catalog.software.find((s) => s.slug === key);

  if (key === RUNTIME_SOFTWARE_SLUG) {
    const latest = extra.runtimeVersion || extra.version || null;
    const available = updateAvailable(installed, latest);
    return {
      ok: true,
      slug: RUNTIME_SOFTWARE_SLUG,
      current: installed != null && installed !== "" ? String(installed) : null,
      latest,
      update_available: available,
      download_url: `${base}/download`,
      notes:
        "Suite pack JSON at GET /download (REAL catalog + FoldLock tip + mesh cite; counted). Worker wasm / WireGuard / OpenVPN stay SLOT. Not a product-Worker tarball. Not . Hubs/clients refresh GET /v1/software. Redeploy or pull GitHub for isolate updates.",
      github: "https://github.com/AzielEliab/aziel-runtime",
      software: `${base}/v1/software`,
      status: 200,
    };
  }

  if (!card) {
    return {
      ok: false,
      error: "unknown product",
      slug: key,
      hint: "GET /v1/software or GET /v1/update/manifest",
      status: 404,
    };
  }

  const latest = card.version || null;
  const available = card.status === "stub" ? false : updateAvailable(installed, latest);
  const notes =
    card.status === "stub"
      ? "Stub / local-not-hosted. Name only. No Worker download. Not a FragGate engine. Hubs link describe?slug=" +
        card.slug +
        "."
      : available
        ? `Newer ${card.name} ${latest} is available. Counted package: ${card.download_url}. install.sh / local UI / mobile should offer update.`
        : latest
          ? `${card.name} ${latest} is current.`
          : `${card.name} has no published version yet.`;

  return {
    ok: true,
    slug: card.slug,
    current: installed != null && installed !== "" ? String(installed) : null,
    latest,
    update_available: available,
    download_url: card.download_url,
    notes,
    github: card.github,
    worker_home: card.worker_home,
    status: 200,
  };
}

export function updateManifest(origin, products, extra = {}) {
  const base = String(origin || "").replace(/\/$/, "");
  const catalog = softwareCatalog(base, products, extra);
  const items = catalog.software.map((s) => ({
    slug: s.slug,
    name: s.name,
    bucket: s.bucket,
    status: s.status,
    latest: s.version,
    download_url: s.download_url,
    github: s.github,
    check: `${base}/v1/update/check?slug=${encodeURIComponent(s.slug)}&version=`,
  }));
  items.push({
    slug: extra.calling_slug || RUNTIME_SOFTWARE_SLUG,
    name: extra.calling_name || "Aziel Runtime",
    bucket: "plain",
    status: "live",
    latest: extra.runtimeVersion || extra.version || null,
    download_url: `${base}/download`,
    github: "https://github.com/AzielEliab/aziel-runtime",
    check: `${base}/v1/update/check?slug=${encodeURIComponent(extra.calling_slug || RUNTIME_SOFTWARE_SLUG)}&version=`,
  });
  return {
    ok: true,
    author: "Aziel Eliab",
    identity: "Aziel Eliab",
    author_id: AUTHOR_ID,
    version: extra.runtimeVersion || extra.version || null,
    door: "fraggate",
    framing: SOFTWARE_FRAMING,
    updated_at: extra.updated_at || extra.updatedAt || null,
    git_sha: extra.git_sha || extra.gitSha || null,
    software: `${base}/v1/software`,
    check: `${base}/v1/update/check?slug={slug}&version={installed}`,
    platforms: platformsCite(extra.env),
    client_note:
      "install.sh, local UIs, and mobile (Windows / Mac / Linux / Android / iPhone): GET /v1/update/check?slug=<product>&version=<installed>. If update_available, fetch download_url (counted product Worker /download, or GET /download suite pack). LIVE via browser + PWA + Worker UI. native_app_store false. Hubs refresh tabs from GET /v1/software.",
    count: items.length,
    latest: items,
  };
}
