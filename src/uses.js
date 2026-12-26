/**
 * aziel-runtime API use trackers — KV-backed counters + ring log.
 *
 * Distinct from product download-trackers and from the in-isolate FragGate ledger.
 * No Authorization headers, tokens, request bodies, or PII.
 *
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */

import { githubIdentityFromEnv } from "./version-log.js";

export const USES_PRODUCT = "aziel-runtime";
export const USES_AUTHOR = "Aziel Eliab";
export const USES_LOG_KEY = "log";
export const USES_LOG_CAP = 100;
export const USES_TOTAL_KEY = "total";
/** Published total once RUNTIME_KV is bound: frozen legacy `total` plus the Durable Object delta. */
export const USES_TOTAL_SOURCE = "legacy-frozen+durable";

const SKIP_SEO = new Set([
  "/",
  "/about",
  "/v1/about",
  "/robots.txt",
  "/sitemap.xml",
  "/sitemap-index.xml",
  "/rss.xml",
  "/feed.xml",
  "/atom.xml",
  "/feed.json",
  "/llms.txt",
  "/llms-full.txt",
  "/citation.cff",
  "/og.png",
  "/ai.txt",
  "/security-controls",
  "/cite.json",
  "/person.jsonld",
  "/runtime/identity.jsonld",
  "/identity.jsonld",
  "/runtime/graph.jsonld",
  "/graph.jsonld",
  "/runtime",
  "/runtime/",
  "/.well-known/person.jsonld",
  "/who-is",
  "/who-is-aziel-eliab.txt",
  "/shelves",
  "/cold-copy",
  "/survival",
  "/platforms",
  "/doors",
  "/failover",
  "/openapi.json",
  "/sigil.png",
  "/favicon.ico",
  "/manifest.webmanifest",
  "/manifest.json",
  "/site.webmanifest",
]);

const SKIP_GET_READS = new Set([
  "/v1/health",
  "/v1/ready",
  "/v1/uses",
  "/v1/stats",
  "/v1/stats-rollups",
  "/v1/mesh",
  "/v1/mesh/status",
  "/v1/mesh/nodes",
  "/v1/mesh/site-presence",
  "/v1/mesh/site-heartbeat",
  "/v1/mesh/az-generator",
  "/v1/qns",
  "/v1/receipts",
  "/v1/shelves",
  "/v1/cold-copy",
  "/v1/survival",
  "/v1/platforms",
  "/v1/doors",
  "/v1/failover",
  "/v1/azpipe/arch",
  "/v1/memory",
  "/v1/ui/hold",
  "/v1/ui/resume",
]);

/** Hub / SEO catalog doors — full body, no USES get+put walk. */
const SKIP_CATALOG_GETS = new Set([
  "/v1/software",
  "/v1/software.json",
  "/v1/fraggate/software",
  "/v1/fraggate/software.json",
  "/v1/catalog.json",
  "/v1/update/check",
  "/v1/update/manifest",
]);

const HOST_ALIASES = {
  origin: "origin",
  "aziel-runtime.vibelock.workers.dev": "origin",
  "azieleliab.com": "azieleliab.com",
  "www.azieleliab.com": "azieleliab.com",
  "godlock.uk": "godlock.uk",
  "www.godlock.uk": "godlock.uk",
  "azielcorpuslibrary.net": "azielcorpuslibrary.net",
  "www.azielcorpuslibrary.net": "azielcorpuslibrary.net",
};

const ASSET_EXT = /\.(png|jpe?g|gif|webp|svg|ico|css|js|map|woff2?|ttf|txt)$/i;
const SESSION_ID_RE = /^[a-z0-9][a-z0-9._-]{7,127}$/i;

export function utcDay(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

export function normalizePath(pathname) {
  let p = String(pathname || "/").split("?")[0].split("#")[0];
  if (!p.startsWith("/")) p = "/" + p;
  p = p.replace(/\/{2,}/g, "/");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  p = p.toLowerCase();
  const parts = p.split("/");
  // /v1/session/{id}/… → /v1/session/{id}/…
  if (parts[1] === "v1" && parts[2] === "session" && parts[3] && parts[3] !== "open") {
    if (SESSION_ID_RE.test(parts[3])) parts[3] = "{id}";
  }
  p = parts.join("/") || "/";
  if (p.length > 180) p = p.slice(0, 180);
  return p;
}

export function sanitizeHostLabel(raw) {
  let s = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/^\[|\]$/g, "");
  const host = s.split(":")[0];
  if (!host || !/^[a-z0-9._-]{1,80}$/.test(host)) return "unknown";
  return HOST_ALIASES[host] || host;
}

export function sanitizeToken(raw) {
  const s = String(raw || "")
    .trim()
    .toLowerCase()
    .slice(0, 80);
  if (!s || !/^[a-z0-9][a-z0-9._|-]{0,79}$/.test(s)) return "";
  return s;
}

/** Fragment of an additive by_op key. Letters, digits, hyphen, underscore. */
export const USE_OP_TOKEN_MAX = 48;
/** Full additive by_op label, including the mcp. / fraggate.call. prefix. */
export const USE_OP_KEY_MAX = 80;

/**
 * Safe tool or slug fragment for an op key.
 * Slugs pass lower:true (catalog slugs are lowercase).
 * MCP tool names pass lower:false so Softwares and the softwares alias stay distinct.
 * Over-long values are rejected, not truncated. Dots, slashes, pipes, and spaces fail.
 */
export function sanitizeUseOpToken(raw, opts = {}) {
  if (typeof raw !== "string") return "";
  const lower = opts.lower !== false;
  const s = (lower ? raw.trim().toLowerCase() : raw.trim());
  if (!s || s.length > USE_OP_TOKEN_MAX) return "";
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(s)) return "";
  return s;
}

/** Full additive by_op key we built. Case preserved. Rejects pipes and other injection. */
export function sanitizeUseOpKey(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s || s.length > USE_OP_KEY_MAX) return "";
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(s)) return "";
  return s;
}

/**
 * Slug the FragGate door would read: name, then slug, then product.
 * `name/op` shorthand splits only when op is absent (same rule as parseTarget).
 * An unsafe chosen token is dropped. A later field is not substituted.
 * Softwares has no slug — callers must not use this for that tool.
 */
export function slugTokenFromArgs(args) {
  if (!args || typeof args !== "object" || Array.isArray(args)) return "";
  let raw = "";
  if (typeof args.name === "string" && args.name) raw = args.name;
  else if (typeof args.slug === "string" && args.slug) raw = args.slug;
  else if (typeof args.product === "string" && args.product) raw = args.product;
  else return "";
  const op = (typeof args.op === "string" && args.op.trim()) || (typeof args.verb === "string" && args.verb.trim()) || "";
  const head = !op && raw.includes("/") ? raw.split("/")[0] : raw;
  return sanitizeUseOpToken(head, { lower: true });
}

function slugFromDescribeSearch(search) {
  let params;
  try {
    params = new URLSearchParams(String(search || "").replace(/^\?/, ""));
  } catch {
    return "";
  }
  let raw = "";
  const name = params.get("name");
  const slug = params.get("slug");
  if (typeof name === "string" && name) raw = name;
  else if (typeof slug === "string" && slug) raw = slug;
  else return "";
  const head = raw.includes("/") ? raw.split("/")[0] : raw;
  return sanitizeUseOpToken(head, { lower: true });
}

function pushOp(ops, key) {
  const safe = sanitizeUseOpKey(key);
  if (!safe || ops.includes(safe)) return;
  ops.push(safe);
}

/**
 * Additive by_op labels for one already-counted request.
 * Generic mcp / fraggate.call / fraggate.describe stay on inferProductOp.
 * These extras do not add a second uses total.
 * Softwares (and runtime_software) never gain a slug key.
 */
export function detailOpsForUse({ method, path, search = "", body = null } = {}) {
  const m = String(method || "GET").toUpperCase();
  const p = normalizePath(path);
  const ops = [];
  let product = "";

  if (p === "/mcp" && m === "POST") {
    if (!body || typeof body !== "object" || Array.isArray(body) || body.method !== "tools/call") {
      return { ops, product };
    }
    const params = body.params && typeof body.params === "object" && !Array.isArray(body.params) ? body.params : {};
    const tool = sanitizeUseOpToken(params.name, { lower: false });
    if (tool) pushOp(ops, `mcp.${tool}`);
    if (tool === "fraggate_call" || tool === "fraggate_describe") {
      const args =
        params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments)
          ? params.arguments
          : params.input;
      const slug = slugTokenFromArgs(args);
      if (slug) {
        const kind = tool === "fraggate_call" ? "fraggate.call" : "fraggate.describe";
        pushOp(ops, `${kind}.${slug}`);
        product = slug;
      }
    }
    return { ops, product };
  }

  if (p === "/v1/fraggate/call" && m === "POST") {
    const slug = slugTokenFromArgs(body);
    if (slug) {
      pushOp(ops, `fraggate.call.${slug}`);
      product = slug;
    }
    return { ops, product };
  }

  if (p === "/v1/fraggate/describe" && (m === "GET" || m === "HEAD")) {
    const slug = slugFromDescribeSearch(search);
    if (slug) {
      pushOp(ops, `fraggate.describe.${slug}`);
      product = slug;
    }
    return { ops, product };
  }

  return { ops, product };
}

async function readJsonObject(request) {
  try {
    if (!request || typeof request.json !== "function") return null;
    const source = typeof request.clone === "function" ? request.clone() : request;
    const body = await source.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    return body;
  } catch {
    return null;
  }
}

export async function detailOpsFromRequest(request) {
  let pathname = "/";
  let search = "";
  try {
    const url = new URL(request.url);
    pathname = url.pathname;
    search = url.search || "";
  } catch {
    pathname = "/";
  }
  const method = String((request && request.method) || "GET").toUpperCase();
  const path = normalizePath(pathname);
  let body = null;
  if (method === "POST" && (path === "/mcp" || path === "/v1/fraggate/call")) {
    body = await readJsonObject(request);
  }
  return detailOpsForUse({ method, path, search, body });
}

/**
 * Clone POST /mcp and POST /v1/fraggate/call before the handler reads the body.
 * Other requests are returned as-is. A failed clone still counts the generic op.
 */
export function requestForUseCount(request) {
  const method = String((request && request.method) || "GET").toUpperCase();
  if (method !== "POST" || !request) return request;
  let path = "/";
  try {
    path = normalizePath(new URL(request.url).pathname);
  } catch {
    return request;
  }
  if (path !== "/mcp" && path !== "/v1/fraggate/call") return request;
  try {
    return typeof request.clone === "function" ? request.clone() : request;
  } catch {
    return request;
  }
}

function normalizeExtraOps(raw, primary) {
  const list = Array.isArray(raw) ? raw : [];
  const out = [];
  const seen = new Set();
  if (primary) seen.add(primary);
  for (const item of list) {
    const key = sanitizeUseOpKey(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

export function inferProductOp(pathname) {
  const path = normalizePath(pathname);
  const proxy = path.match(/^\/p\/([a-z0-9-]+)\/([a-z0-9_-]+)$/);
  if (proxy) return { product: proxy[1], op: `${proxy[1]}.${proxy[2]}` };
  const pull = path.match(/^\/v1\/pull\/([a-z0-9.-]+)(?:\/skill)?$/);
  if (pull) return { product: pull[1], op: `${pull[1]}.pull` };
  if (path === "/v1/fraggate/call") return { op: "fraggate.call" };
  if (path === "/v1/fraggate/list") return { op: "fraggate.list" };
  if (path === "/v1/fraggate/describe") return { op: "fraggate.describe" };
  if (path === "/v1/fraggate/verify") return { op: "fraggate.verify" };
  if (path === "/v1/fraggate") return { op: "fraggate" };
  if (path === "/v1/session/open") return { op: "session.open" };
  if (path === "/v1/session/{id}/exec") return { op: "session.exec" };
  if (path === "/v1/session/{id}/policy") return { op: "session.policy" };
  if (path === "/v1/session/{id}/close") return { op: "session.close" };
  if (path === "/v1/session/{id}/receipt") return { op: "session.receipt" };
  if (path === "/v1/session/{id}/receipts") return { op: "session.receipts" };
  if (path === "/v1/session/{id}/tip") return { op: "session.tip" };
  if (path === "/v1/session/{id}/party") return { op: "session.party" };
  if (path === "/v1/bundle" || path === "/v1/pull") return { op: "runtime.bundle" };
  if (path === "/v1/skill") return { op: "runtime.skill" };
  if (path === "/v1/runtime.json" || path === "/v1/runtime") return { op: "runtime.manifest" };
  if (path === "/v1/catalog.json") return { op: "runtime.catalog" };
  if (path === "/v1/software" || path === "/v1/software.json" || path === "/v1/fraggate/software") {
    return { op: "runtime.software" };
  }
  if (path === "/v1/update/check") return { op: "runtime.update_check" };
  if (path === "/v1/update/manifest") return { op: "runtime.update_manifest" };
  if (path === "/v1/mesh" || path === "/v1/mesh/status") return { op: "mesh.status" };
  if (path === "/v1/mesh/nodes") return { op: "mesh.nodes" };
  if (path === "/v1/mesh/az-generator") return { op: "mesh.az_generator" };
  if (path === "/v1/mesh/enable") return { op: "mesh.enable" };
  if (path === "/v1/mesh/disable") return { op: "mesh.disable" };
  if (path === "/v1/mesh/join") return { op: "mesh.join" };
  if (path === "/v1/mesh/heartbeat") return { op: "mesh.heartbeat" };
  if (path === "/v1/mesh/leave") return { op: "mesh.leave" };
  if (path === "/v1/mesh/site-presence" || path === "/v1/mesh/site-heartbeat") return { op: "mesh.site_presence" };
  if (path === "/v1/mesh/broadcast") return { op: "mesh.broadcast" };
  if (path === "/download" || path === "/v1/download" || path === "/v1/suite/download") {
    return { op: "runtime.suite_download" };
  }
  if (path === "/v1/azpipe/arch") return { op: "azpipe.arch" };
  // Generic key only. tools/call and FragGate slug detail are additive in detailOpsForUse.
  if (path === "/mcp") return { op: "mcp" };
  if (path === "/v1/receipts") return { op: "act_receipt.cite" };
  if (path === "/v1/receipts/tip" || path === "/v1/receipts/proxy") return { op: "act_receipt.tip" };
  return {};
}

export function shouldIncrementUse(method, pathname) {
  const m = String(method || "GET").toUpperCase();
  if (m === "OPTIONS" || m === "HEAD") return false;
  const path = normalizePath(pathname);
  if (SKIP_SEO.has(path)) return false;
  if (path.includes("/.well-known/")) return false;
  if (ASSET_EXT.test(path)) return false;
  if (path === "/v1/uses" || path === "/v1/stats" || path === "/v1/stats-rollups") return false;
  if (path === "/v1/receipts" || path.startsWith("/v1/receipts/")) return false;
  if (path === "/v1/mesh/site-presence" || path === "/v1/mesh/site-heartbeat") return false;
  if (m === "GET" && SKIP_GET_READS.has(path)) return false;
  if (m === "GET" && SKIP_CATALOG_GETS.has(path)) return false;
  if (m === "GET" && path === "/mcp") return false;
  if (m === "GET" && /^\/p\/[a-z0-9-]+$/.test(path)) return false;
  if (path === "/download" || path === "/v1/download" || path === "/v1/suite/download") return true;
  if (path.startsWith("/v1/")) return true;
  if (path === "/mcp") return m === "POST";
  if (/^\/p\/[a-z0-9-]+\/[a-z0-9_-]+$/.test(path)) return true;
  return false;
}

export function resolveUseHost(request) {
  const headers = request && request.headers;
  const via = headers && (headers.get("X-Aziel-Runtime-Via") || headers.get("x-aziel-runtime-via"));
  const override =
    (headers && (headers.get("X-Aziel-Runtime-Host") || headers.get("x-aziel-runtime-host"))) || via;
  let host = "";
  if (override) host = override;
  else if (headers) host = headers.get("Host") || headers.get("host") || "";
  if (!host) {
    try {
      host = new URL(request.url).host;
    } catch {
      host = "unknown";
    }
  }
  return { host: sanitizeHostLabel(host), via: via ? sanitizeHostLabel(via) : "" };
}

export function useDimsFromRequest(request, response) {
  let pathname = "/";
  try {
    pathname = new URL(request.url).pathname;
  } catch {
    pathname = "/";
  }
  const path = normalizePath(pathname);
  const inferred = inferProductOp(path);
  const { host, via } = resolveUseHost(request);
  const status = response && typeof response.status === "number" ? response.status : 0;
  return {
    host,
    via: via || undefined,
    method: String(request.method || "GET").toUpperCase(),
    path,
    status,
    product: inferred.product,
    op: inferred.op,
  };
}

function usesKv(env) {
  const kv = env && env.USES;
  if (!kv || typeof kv.get !== "function" || typeof kv.put !== "function") return null;
  return kv;
}

function usesCount(raw) {
  return Number(raw) || 0;
}

async function bumpKey(kv, key) {
  let cur = 0;
  try {
    // The total key's Durable Object value is the post-migration delta. Seeding it
    // from hybrid get would copy the frozen legacy total into the object, and
    // readUses would add that base a second time. Other keys still seed from the
    // hybrid read so a bumped host/day/path keeps its legacy value (snapshot overlay).
    if (key === USES_TOTAL_KEY && kv && kv.durable === true && kv.legacy && typeof kv.durableGet === "function") {
      const raw = await kv.durableGet(key);
      cur = raw == null || raw === "" ? 0 : usesCount(raw);
    } else {
      cur = Number(await kv.get(key)) || 0;
    }
  } catch {
    cur = 0;
  }
  const next = cur + 1;
  await kv.put(key, String(next));
  return next;
}

async function appendLog(kv, entry) {
  let arr = [];
  try {
    const raw = await kv.get(USES_LOG_KEY);
    if (raw) arr = JSON.parse(raw);
  } catch {
    arr = [];
  }
  if (!Array.isArray(arr)) arr = [];
  arr.unshift(entry);
  if (arr.length > USES_LOG_CAP) arr.length = USES_LOG_CAP;
  await kv.put(USES_LOG_KEY, JSON.stringify(arr));
  return arr;
}

export async function incrementUse(env, dims = {}) {
  const kv = usesKv(env);
  if (!kv) return { ok: false, skipped: "uses_unbound" };
  const host = sanitizeHostLabel(dims.host);
  const method = String(dims.method || "GET").toUpperCase().slice(0, 12);
  const path = normalizePath(dims.path || "/");
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(dims.day || "")) ? String(dims.day) : utcDay();
  const product = sanitizeToken(dims.product);
  const op = sanitizeToken(dims.op);
  const extraOps = normalizeExtraOps(dims.extra_ops, op);
  const via = dims.via ? sanitizeHostLabel(dims.via) : "";
  const status = Number(dims.status);
  const keys = [USES_TOTAL_KEY, `host|${host}`, `method|${method}`, `path|${path}`, `day|${day}`];
  if (op) keys.push(`op|${op}`);
  const counts = {};
  for (const key of keys) {
    counts[key] = await bumpKey(kv, key);
  }
  // Detail keys are additive on by_op only. They do not add another total, host, path, or day hit.
  for (const extra of extraOps) {
    counts[`op|${extra}`] = await bumpKey(kv, `op|${extra}`);
  }
  const entry = {
    at: typeof dims.at === "string" && dims.at ? dims.at : new Date().toISOString(),
    host,
    method,
    path,
    status: Number.isFinite(status) ? status : 0,
  };
  if (product) entry.product = product;
  if (op) entry.op = op;
  if (extraOps.length) entry.ops = op ? [op, ...extraOps] : extraOps.slice();
  if (via && via !== "unknown") entry.via = via;
  stampGithubIdentity(env, entry);
  await appendLog(kv, entry);
  return { ok: true, uses: counts[USES_TOTAL_KEY], entry };
}

/** Ring row and GET /v1/uses cite. Repo version, prerelease kept. Sha only when one was given. */
export function stampGithubIdentity(env, entry) {
  const id = githubIdentityFromEnv(env);
  const target = entry && typeof entry === "object" ? entry : {};
  target.version = id.version;
  if (id.git_sha) {
    target.git_sha = id.git_sha;
    target.git_sha_source = id.git_sha_source;
  }
  return id;
}

/**
 * USES total. On the hybrid facade this is the frozen legacy `total` plus the
 * Durable Object `total` (old base plus the post-migration delta). hybrid get
 * prefers the object, so the legacy base is hidden once the DO key exists.
 * Per-key maps stay an overlay in buildSnapshotFromDurable: a bumped host/day
 * key already includes its legacy value. The sum is not written back. Writing
 * it into the object as well would double-count.
 * A plain USES namespace (no Durable Object) is still one key read.
 */
async function readUsesTotal(kv) {
  const plain = async () => {
    try {
      return { uses: usesCount(await kv.get(USES_TOTAL_KEY)), cite: null };
    } catch {
      return { uses: 0, cite: null };
    }
  };
  const hybrid =
    kv &&
    kv.durable === true &&
    kv.legacy &&
    typeof kv.legacy.get === "function" &&
    typeof kv.durableGet === "function";
  if (!hybrid) return plain();
  let legacyRaw;
  let doRaw;
  try {
    legacyRaw = await kv.legacy.get(USES_TOTAL_KEY);
  } catch {
    return plain();
  }
  try {
    doRaw = await kv.durableGet(USES_TOTAL_KEY);
  } catch {
    return plain();
  }
  const uses_legacy = usesCount(legacyRaw);
  const uses_durable = doRaw == null || doRaw === "" ? 0 : usesCount(doRaw);
  return {
    uses: uses_legacy + uses_durable,
    cite: {
      uses_legacy,
      uses_durable,
      uses_total_source: USES_TOTAL_SOURCE,
      uses_total_note:
        "uses is the frozen legacy USES total plus the Durable Object total. The sum is computed on read and is not written back. The shared stats floor for this sum is its own series, so a floor raised before this sum is not applied.",
    },
  };
}

export async function readUses(env, options = {}) {
  const light = options.light === true;
  const budgetMs =
    Number.isFinite(Number(options.budget_ms)) && Number(options.budget_ms) > 0
      ? Number(options.budget_ms)
      : USES_READ_BUDGET_MS;
  const startedAt = Date.now();
  const identity = {};
  stampGithubIdentity(env, identity);
  const base = {
    ok: true,
    product: USES_PRODUCT,
    author: USES_AUTHOR,
    version: identity.version,
    ...(identity.git_sha ? { git_sha: identity.git_sha, git_sha_source: identity.git_sha_source } : {}),
    uses: 0,
    by_host: {},
    by_path: {},
    by_day: {},
    recent: [],
    uses_complete: true,
    uses_note: HUMAN_USES_NOTE,
  };
  const kv = usesKv(env);
  if (!kv) return { ...base, uses_kv: false, uses_complete: false };
  const total = await readUsesTotal(kv);
  const uses = total.uses;
  if (total.cite) Object.assign(base, total.cite);
  let recent = [];
  try {
    const raw = await kv.get(USES_LOG_KEY);
    recent = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(recent)) recent = [];
  } catch {
    recent = [];
  }
  if (light) {
    return {
      ...base,
      uses,
      recent,
      uses_kv: true,
      uses_complete: true,
      light: true,
    };
  }
  if (options.maps === "snapshot") return readUsesSnapshot(kv, base, uses, recent, startedAt, budgetMs);
  const [by_host, by_path, by_day, by_method, by_op] = await Promise.all([
    collectPrefixed(kv, "host|", startedAt, budgetMs),
    collectPrefixed(kv, "path|", startedAt, budgetMs),
    collectPrefixed(kv, "day|", startedAt, budgetMs),
    collectPrefixed(kv, "method|", startedAt, budgetMs),
    collectPrefixed(kv, "op|", startedAt, budgetMs),
  ]);
  const maps_complete =
    by_host.complete && by_path.complete && by_day.complete && by_method.complete && by_op.complete;
  return {
    ...base,
    uses,
    by_host: by_host.map,
    by_path: by_path.map,
    by_day: by_day.map,
    by_method: by_method.map,
    by_op: by_op.map,
    recent,
    uses_kv: true,
    uses_complete: maps_complete,
    uses_read_ms: Date.now() - startedAt,
    uses_read_budget_ms: budgetMs,
  };
}

export async function peekUsesTotal(env) {
  const kv = usesKv(env);
  if (!kv) return null;
  try {
    const n = Number(await kv.get(USES_TOTAL_KEY));
    return Number.isFinite(n) ? n : 0;
  } catch {
    return null;
  }
}

/** Live Nodes must never walk GET /v1/uses. One key. Honest 0 if unbound/failed. */
export const HUMAN_USES_NOTE =
  "human_uses is the USES interaction counter (no PII), not a unique-user count. Incomplete or unbound telemetry is reported as 0 with complete=false. Nodes and Live Nodes do not invent users from missing uses.";

export async function peekHumanUses(env) {
  const kv = usesKv(env);
  if (!kv) {
    return {
      uses: 0,
      uses_kv: false,
      complete: false,
      source: "unbound",
      note: HUMAN_USES_NOTE,
    };
  }
  try {
    const raw = await kv.get(USES_TOTAL_KEY);
    if (raw == null || raw === "") {
      return {
        uses: 0,
        uses_kv: true,
        complete: true,
        source: "uses.total",
        note: HUMAN_USES_NOTE,
      };
    }
    const text = String(raw).trim();
    if (!/^\d+$/.test(text)) {
      return {
        uses: 0,
        uses_kv: true,
        complete: false,
        source: "uses.total",
        note: HUMAN_USES_NOTE,
      };
    }
    const n = Number(text);
    if (!Number.isSafeInteger(n) || n < 0) {
      return {
        uses: 0,
        uses_kv: true,
        complete: false,
        source: "uses.total",
        note: HUMAN_USES_NOTE,
      };
    }
    return {
      uses: n,
      uses_kv: true,
      complete: true,
      source: "uses.total",
      note: HUMAN_USES_NOTE,
    };
  } catch {
    return {
      uses: 0,
      uses_kv: true,
      complete: false,
      source: "read_failed",
      note: HUMAN_USES_NOTE,
    };
  }
}

/** Stay under the 25s request deadline. Full prefix walks can exceed it. */
export const USES_READ_BUDGET_MS = 8_000;

async function collectPrefixed(kv, prefix, startedAt = Date.now(), budgetMs = USES_READ_BUDGET_MS) {
  const out = {};
  let complete = true;
  if (typeof kv.list !== "function") return { map: out, complete: true };
  let cursor;
  do {
    if (Date.now() - startedAt > budgetMs) {
      complete = false;
      break;
    }
    const page = await kv.list({ prefix, limit: 1000, cursor });
    const keys = (page && page.keys) || [];
    const names = keys.map((item) => item && item.name).filter((name) => name && name !== prefix);
    for (let i = 0; i < names.length; i += USES_GET_BATCH) {
      if (Date.now() - startedAt > budgetMs) {
        complete = false;
        break;
      }
      const batch = names.slice(i, i + USES_GET_BATCH);
      const vals = await Promise.all(batch.map((name) => kv.get(name)));
      batch.forEach((name, j) => {
        out[name.slice(prefix.length)] = Number(vals[j]) || 0;
      });
    }
    cursor = page && page.list_complete === false ? page.cursor : undefined;
  } while (cursor && complete);
  return { map: out, complete };
}

export async function recordApiUse(env, request, response) {
  const dims = useDimsFromRequest(request, response);
  if (!shouldIncrementUse(dims.method, dims.path)) return { ok: true, skipped: true };
  const detail = await detailOpsFromRequest(request);
  return incrementUse(env, {
    ...dims,
    product: dims.product || detail.product || undefined,
    extra_ops: detail.ops,
  });
}

export async function finishWithUse(request, env, ctx, response) {
  const work = Promise.resolve()
    .then(() => recordApiUse(env, request, response))
    .catch((err) => {
      console.log(
        JSON.stringify({
          msg: "uses_record_failed",
          detail: String(err && err.message ? err.message : err),
        }),
      );
    });
  if (ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(work);
    return response;
  }
  await work;
  return response;
}

/** In-memory KV stand-in for tests. */
export function memoryUsesKv(seed = {}) {
  const store = new Map(Object.entries(seed));
  return {
    async get(key) {
      return store.has(key) ? store.get(key) : null;
    },
    async put(key, value) {
      store.set(key, String(value));
    },
    async delete(key) {
      store.delete(key);
    },
    async list({ prefix = "", limit = 1000, cursor } = {}) {
      const names = [...store.keys()].filter((k) => k.startsWith(prefix)).sort();
      const start = cursor ? Number(cursor) || 0 : 0;
      const slice = names.slice(start, start + limit);
      return {
        keys: slice.map((name) => ({ name })),
        list_complete: start + slice.length >= names.length,
        cursor: start + slice.length < names.length ? String(start + slice.length) : undefined,
      };
    },
    _store: store,
  };
}

const USES_GET_BATCH = 50;
export const USES_SNAPSHOT_KEY = "agg|snapshot";
export const USES_SNAPSHOT_PROGRESS_KEY = "agg|progress";
export const USES_SNAPSHOT_SPEC = "USES-SNAPSHOT-1.0";
export const USES_SNAPSHOT_STALE_S = 3 * 60 * 60;
export const USES_SNAPSHOT_LEGACY_KEY = "agg|legacy";
// No-change skip: an unchanged snapshot is re-put at most this often (so its age stays meaningful).
export const USES_SNAPSHOT_REFRESH_MS = 2 * 60 * 60 * 1000;
export const USES_SNAPSHOT_EVERY_MIN = 30;
const SNAPSHOT_PREFIXES = Object.freeze([["by_host", "host|"], ["by_path", "path|"], ["by_day", "day|"], ["by_method", "method|"], ["by_op", "op|"]]);

/**
 * USES-SNAPSHOT-1.0: the per-host/path/day/method/op maps are aggregated off the request path by
 * the cron (resumable: progress is saved between runs, so a big KV is finished across several
 * ticks). /v1/stats then reads three KV keys (total, log, snapshot) instead of scanning.
 * A snapshot is published only after a full pass, with snapshot_at; nothing is estimated.
 */
export async function buildUsesSnapshot(env, { budget_ms = 20_000, now = Date.now() } = {}) {
  const kv = usesKv(env);
  if (kv && typeof kv.scan === "function") return buildSnapshotFromDurable(kv, { now });
  if (!kv || typeof kv.list !== "function") return { ok: false, code: "USES-KV-ABSENT" };
  const startedAt = Date.now();
  let prog = null;
  try {
    prog = JSON.parse((await kv.get(USES_SNAPSHOT_PROGRESS_KEY)) || "null");
  } catch {
    prog = null;
  }
  if (!prog || typeof prog !== "object" || !prog.maps) prog = { started_at: now, step: 0, cursor: null, maps: {} };
  while (prog.step < SNAPSHOT_PREFIXES.length) {
    const [field, prefix] = SNAPSHOT_PREFIXES[prog.step];
    const map = prog.maps[field] || (prog.maps[field] = {});
    let cursor = prog.cursor || undefined;
    do {
      if (Date.now() - startedAt > budget_ms) {
        prog.cursor = cursor || null;
        await kv.put(USES_SNAPSHOT_PROGRESS_KEY, JSON.stringify(prog));
        return { ok: true, published: false, resumable: true, step: prog.step };
      }
      const page = await kv.list({ prefix, limit: 1000, cursor });
      const names = ((page && page.keys) || []).map((k) => k && k.name).filter((n) => n && n !== prefix);
      for (let i = 0; i < names.length; i += USES_GET_BATCH) {
        const batch = names.slice(i, i + USES_GET_BATCH);
        const vals = await Promise.all(batch.map((n) => kv.get(n)));
        batch.forEach((n, j) => {
          map[n.slice(prefix.length)] = Number(vals[j]) || 0;
        });
      }
      cursor = page && page.list_complete === false ? page.cursor : undefined;
    } while (cursor);
    prog.step++;
    prog.cursor = null;
  }
  const snap = { spec: USES_SNAPSHOT_SPEC, snapshot_at: new Date(now).toISOString(), started_at: new Date(prog.started_at).toISOString(), complete: true, ...prog.maps };
  const skipped = await putSnapshotUnlessUnchanged(kv, snap, now);
  if (typeof kv.delete === "function") await kv.delete(USES_SNAPSHOT_PROGRESS_KEY);
  else await kv.put(USES_SNAPSHOT_PROGRESS_KEY, "");
  return { ok: true, published: !skipped, skipped_unchanged: skipped, snapshot_at: snap.snapshot_at };
}

async function mapsDigest(snap) {
  const body = {};
  for (const [f] of SNAPSHOT_PREFIXES) body[f] = Object.keys(snap[f] || {}).sort().map((k) => [k, snap[f][k]]);
  const bytes = new TextEncoder().encode(JSON.stringify(body));
  const d = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** No-change skip: same maps and the stored snapshot is younger than USES_SNAPSHOT_REFRESH_MS -> no put. */
async function putSnapshotUnlessUnchanged(kv, snap, now) {
  snap.maps_digest = await mapsDigest(snap);
  let prev = null;
  try {
    prev = JSON.parse((await kv.get(USES_SNAPSHOT_KEY)) || "null");
  } catch {
    prev = null;
  }
  if (prev && prev.maps_digest === snap.maps_digest && now - Date.parse(prev.snapshot_at) < USES_SNAPSHOT_REFRESH_MS) return true;
  await kv.put(USES_SNAPSHOT_KEY, JSON.stringify(snap));
  return false;
}

/**
 * USES-SNAPSHOT-1.1 (RUNTIME_KV Durable Object): the frozen legacy KV namespace is read ONCE and
 * kept as agg|legacy in the object; each run then reads the live counters with one DO scan per
 * prefix page (values included), overlays them on the legacy base, and puts only on change.
 */
async function buildSnapshotFromDurable(kv, { now }) {
  let base = null;
  try {
    base = JSON.parse((await kv.get(USES_SNAPSHOT_LEGACY_KEY)) || "null");
  } catch {
    base = null;
  }
  if (!base || base.complete !== true) {
    base = { complete: true, built_at: new Date(now).toISOString(), maps: {} };
    const legacy = kv.legacy;
    for (const [field, prefix] of SNAPSHOT_PREFIXES) {
      const map = (base.maps[field] = {});
      if (!legacy || typeof legacy.list !== "function") continue;
      let cursor;
      do {
        const page = await legacy.list({ prefix, limit: 1000, cursor });
        const names = ((page && page.keys) || []).map((k) => k && k.name).filter((n) => n && n !== prefix);
        for (let i = 0; i < names.length; i += USES_GET_BATCH) {
          const batch = names.slice(i, i + USES_GET_BATCH);
          const vals = await Promise.all(batch.map((n) => legacy.get(n)));
          batch.forEach((n, j) => {
            map[n.slice(prefix.length)] = Number(vals[j]) || 0;
          });
        }
        cursor = page && page.list_complete === false ? page.cursor : undefined;
      } while (cursor);
    }
    await kv.put(USES_SNAPSHOT_LEGACY_KEY, JSON.stringify(base));
  }
  const maps = {};
  let scans = 0;
  for (const [field, prefix] of SNAPSHOT_PREFIXES) {
    const map = (maps[field] = { ...(base.maps[field] || {}) });
    let after = "";
    for (;;) {
      const page = await kv.scan(prefix, after, 1000);
      scans += 1;
      const entries = (page && page.entries) || [];
      for (const [name, v] of entries) if (name !== prefix) map[name.slice(prefix.length)] = Number(v) || 0;
      if (!page || !page.more || !entries.length) break;
      after = entries[entries.length - 1][0];
    }
  }
  const snap = { spec: USES_SNAPSHOT_SPEC, snapshot_at: new Date(now).toISOString(), started_at: new Date(now).toISOString(), complete: true, source: "runtime-kv-do+legacy-base", ...maps };
  const skipped = await putSnapshotUnlessUnchanged(kv, snap, now);
  return { ok: true, published: !skipped, skipped_unchanged: skipped, do_scans: scans, snapshot_at: snap.snapshot_at };
}

function ringFields(recent) {
  const row = Array.isArray(recent) ? recent.find((r) => r && typeof r.at === "string" && r.at) : null;
  const ring_ts = row ? row.at : null;
  return {
    ring_ts,
    ring_note: ring_ts
      ? "Newest recent-log at. The ring is the USES log, not the per-host map clock."
      : "ring_ts is null. The recent log is empty or has no at. Nothing was invented.",
  };
}

/** True when a snapshot exists and is older than 3 hours, or a resumable build is in progress. A missing snapshot stays on the 30-minute schedule. */
export async function usesSnapshotNeedsRefresh(env, now = Date.now()) {
  const kv = usesKv(env);
  if (!kv || typeof kv.get !== "function") return false;
  let prog = null;
  try {
    prog = JSON.parse((await kv.get(USES_SNAPSHOT_PROGRESS_KEY)) || "null");
  } catch {
    prog = null;
  }
  if (prog && typeof prog === "object" && prog.maps) return true;
  let snap = null;
  try {
    snap = JSON.parse((await kv.get(USES_SNAPSHOT_KEY)) || "null");
  } catch {
    snap = null;
  }
  if (!snap || !snap.snapshot_at) return false;
  const ageS = Math.max(0, Math.round((now - Date.parse(snap.snapshot_at)) / 1000));
  return ageS > USES_SNAPSHOT_STALE_S;
}

/** Due minute, or a stale/in-progress snapshot. Does not publish a snapshot that has never been built unless the 30-minute mark is due. */
export async function maybeBuildUsesSnapshot(env, cron, scheduledTime, tetherCron) {
  const now = Number(scheduledTime) || Date.now();
  const due = snapshotDue(cron, scheduledTime, tetherCron);
  const refresh = await usesSnapshotNeedsRefresh(env, now);
  if (!due && !refresh) return { ok: true, skipped: true, reason: "not-due" };
  return buildUsesSnapshot(env, { budget_ms: 20_000, now });
}

/** One cron, every USES_SNAPSHOT_EVERY_MIN minutes (minute 1 and 31 of the odd-minute cron). */
export function snapshotDue(cron, scheduledTime, tetherCron) {
  if (cron !== tetherCron) return false;
  const m = new Date(Number(scheduledTime) || Date.now()).getUTCMinutes();
  return m % USES_SNAPSHOT_EVERY_MIN === 1;
}

/** USES-SNAPSHOT-1.0 /v1/stats path: total + log + cron snapshot (three KV gets, no scan). */
async function readUsesSnapshot(kv, base, uses, recent, startedAt, budgetMs) {
  // USES-SNAPSHOT-1.0: no scan on the request path. The total is live; the maps come from the
  // cron-built snapshot and say when they were built.
  let snap = null;
  try {
    snap = JSON.parse((await kv.get(USES_SNAPSHOT_KEY)) || "null");
  } catch {
    snap = null;
  }
  const ageS = snap && snap.snapshot_at ? Math.max(0, Math.round((Date.now() - Date.parse(snap.snapshot_at)) / 1000)) : null;
  const mapsOk = Boolean(snap && snap.complete === true && ageS != null && ageS <= USES_SNAPSHOT_STALE_S);
  const ring = ringFields(recent);
  return {
    ...base,
    uses,
    by_host: (snap && snap.by_host) || {},
    by_path: (snap && snap.by_path) || {},
    by_day: (snap && snap.by_day) || {},
    by_method: (snap && snap.by_method) || {},
    by_op: (snap && snap.by_op) || {},
    recent,
    ...ring,
    uses_kv: true,
    // uses (the total) is a complete live read; the maps are labelled separately.
    uses_complete: true,
    maps_source: USES_SNAPSHOT_SPEC,
    maps_snapshot_at: (snap && snap.snapshot_at) || null,
    maps_age_s: ageS,
    maps_complete: mapsOk,
    maps_refresh: mapsOk ? "idle" : snap && snap.snapshot_at ? "due" : "idle",
    maps_note: mapsOk
      ? "Per-host/path/day/method/op maps are the cron snapshot at maps_snapshot_at (published at :01 and :31, or on the next odd-minute tick when older than 3 hours; re-stored only on change or every 2 hours). This request does not scan. uses is live."
      : snap && snap.snapshot_at
        ? "Per-host/path/day/method/op maps are stale (no complete snapshot within 3 hours). maps_refresh is due. The tether cron rebuilds them. This request does not scan. uses is live. The stale maps are still the last snapshot, not a zero fill."
        : "Per-host/path/day/method/op maps are not available yet or are stale (no complete snapshot within 3 hours); uses is live.",
    uses_read_ms: Date.now() - startedAt,
    uses_read_budget_ms: budgetMs,
  };
}
