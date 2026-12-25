/**
 * ACT-RECEIPT-1.0 — public mesh copy of four-field action receipts.
 *
 * Origin: https://www.azielcorpuslibrary.net/receipts
 * Append: POST /v1/receipts/append with header x-aziel-receipt
 *   when RECEIPT_APPEND_TOKEN (or LIBRARY_RECEIPT_TOKEN) is set.
 * Fail-open: missing token or corpus errors never break engines.
 *
 * Four fields: hash (SHA-256 including previous_hash), one-sentence request,
 * one-sentence output, event metadata (surface/path/method/status/tool/spec/
 * runtime version). No user / IP / geo.
 *
 * Not a Softwares-tab product. Not a FragGate slug. Remain-OFF untouched.
 * MESH-VAULT lite: catalog / download / mesh events may mint when token set.
 * Author: Aziel Eliab only.
 * SPDX-License-Identifier: Apache-2.0
 */

import { canonicalize, sha256Hex, ZERO_HASH } from "./session-core.js";
import { actEventAttempt } from "./receipt-attempt.js";
import { PUBLIC_MCP_TOOLS } from "./fraggate/codes.js";
import { DEFAULT_UA, RUNTIME_VERSION } from "./runtime-api.js";

export const RECEIPTS_SPEC = "ACT-RECEIPT-1.0";
export const RECEIPTS_AUTHOR = "Aziel Eliab";
export const LIBRARY_RECEIPTS_ORIGIN = "https://www.azielcorpuslibrary.net";
export const LIBRARY_RECEIPTS_PUBLIC = `${LIBRARY_RECEIPTS_ORIGIN}/receipts`;
export const LIBRARY_RECEIPTS = `${LIBRARY_RECEIPTS_ORIGIN}/v1/receipts/append`;
export const LIBRARY_RECEIPTS_TIP = `${LIBRARY_RECEIPTS_ORIGIN}/v1/receipts/tip`;
export const LIBRARY_RECEIPTS_READ = `${LIBRARY_RECEIPTS_ORIGIN}/v1/receipts`;
export const RECEIPTS_PAPER = "docs/designs/ACT-RECEIPT-1.0.md";
export const RECEIPTS_HEADER = "x-aziel-receipt";
export const HEX64 = /^[a-f0-9]{64}$/;

export const ACT_RECEIPT_NOTE =
  "Public ACT-RECEIPT-1.0 chain lives on https://www.azielcorpuslibrary.net/receipts. Runtime appends after FragGate list/call, POST /mcp, and significant POST /v1/* when RECEIPT_APPEND_TOKEN is set. Missing token is fail-open append-skip (engines still work). Empty or dark public tip is SLOT / refuse — not a live tip and not success. No user/IP/geo. Not a Softwares-tab product.";

export const ACT_RECEIPT_TIP_EMPTY = "ACT-RECEIPT-TIP-EMPTY";
export const ACT_RECEIPT_TIP_DARK = "ACT-RECEIPT-TIP-DARK";
export const ACT_RECEIPT_TIP_SLOT = "ACT-RECEIPT-TIP-SLOT";

const SKIP_MINT = new Set([
  "/",
  "/about",
  "/v1/about",
  "/robots.txt",
  "/sitemap.xml",
  "/sitemap-index.xml",
  "/llms.txt",
  "/ai.txt",
  "/security-controls",
  "/cite.json",
  "/person.jsonld",
  "/who-is",
  "/who-is-aziel-eliab.txt",
  "/shelves",
  "/cold-copy",
  "/v1/shelves",
  "/v1/cold-copy",
  "/survival",
  "/v1/survival",
  "/platforms",
  "/v1/platforms",
  "/doors",
  "/v1/doors",
  "/failover",
  "/v1/failover",
  "/openapi.json",
  "/sigil.png",
  "/favicon.ico",
  "/v1/health",
  "/v1/ready",
  "/v1/uses",
  "/v1/stats",
  "/v1/stats-rollups",
  "/v1/qns",
  "/v1/azpipe/arch",
  "/v1/azpipe",
  "/v1/interface",
  "/v1/interface/forensic",
]);

const MESH_VAULT_GET = new Set([
  "/v1/software",
  "/v1/software.json",
  "/v1/fraggate/software",
  "/v1/fraggate/software.json",
  "/v1/catalog.json",
  "/v1/update/check",
  "/v1/update/manifest",
  "/v1/bundle",
  "/v1/pull",
]);

export function actReceiptHint() {
  return {
    spec: RECEIPTS_SPEC,
    public_chain: LIBRARY_RECEIPTS_PUBLIC,
    append: LIBRARY_RECEIPTS,
    path: "/v1/receipts",
    software_tab: false,
    fraggate_slug: false,
    fail_open: true,
    fail_open_means: "append-skip only — empty tip is not a live receipt",
    empty_tip_is_not_success: true,
    note: "Public chain lives on corpus /receipts. Runtime appends when RECEIPT_APPEND_TOKEN is set. Empty tip is SLOT, not success.",
  };
}

export function isEmptyActTipHash(hash) {
  const h = String(hash || "").toLowerCase();
  return !HEX64.test(h) || h === ZERO_HASH;
}

/**
 * Public tip read honesty: genesis ZERO_HASH / null / dark corpus are SLOT, not success.
 * Fail-open remains the append-skip law (engines still return). ForgeReceipts is not this tip.
 */
export function classifyPublicActTip(proxied = {}) {
  const hash = proxied && proxied.hash != null ? String(proxied.hash) : "";
  const dark = proxied.proxied === false || proxied.status === 0 || proxied.fail_open === true;
  const empty = isEmptyActTipHash(hash);
  if (dark && empty) {
    return {
      live: false,
      empty: true,
      dark: true,
      code: ACT_RECEIPT_TIP_DARK,
      status: "slot",
    };
  }
  if (empty) {
    return {
      live: false,
      empty: true,
      dark: false,
      code: ACT_RECEIPT_TIP_EMPTY,
      status: "slot",
      genesis: hash === ZERO_HASH,
    };
  }
  if (dark) {
    return {
      live: false,
      empty: false,
      dark: true,
      code: ACT_RECEIPT_TIP_DARK,
      status: "slot",
    };
  }
  return {
    live: true,
    empty: false,
    dark: false,
    code: "ACT-RECEIPT-TIP",
    status: "live",
  };
}

export function receiptAppendToken(env) {
  const raw = env && (env.RECEIPT_APPEND_TOKEN || env.LIBRARY_RECEIPT_TOKEN);
  const token = String(raw || "").trim();
  return token || "";
}

export function oneSentence(text) {
  const raw = String(text || "")
    .replace(/\s+/g, " ")
    .trim();
  if (!raw) return "";
  const cut = raw.split(/(?<=[.!?])\s+/)[0] || raw;
  return cut.length <= 240 ? cut : cut.slice(0, 239) + "…";
}

const CANONICAL_TOOLS = new Set([
  ...PUBLIC_MCP_TOOLS,
  "runtime_software",
  "runtime_catalog",
  "runtime_pull",
  "runtime_session",
  "runtime_session_open",
  "mesh",
  "memory",
  "tether_push",
  "lattice",
  "mcp",
]);

const MCP_METHODS = new Set(["initialize", "tools/list", "tools/call", "ping", "notifications/initialized"]);

const SESSION_RECEIPT_ACTIONS = new Set([
  "status", "policy", "exec", "close", "pause", "resume", "stale", "revoke", "stop",
  "change", "audit", "party", "counterparty", "probe", "aer", "receipt", "receipts", "tip", "spec",
]);

/** Public receipt text drops these words. Pinned by scripts/verify-repair-register-auth.mjs. */
export const SENSITIVE_PUBLIC_TEXT = /secret|password|token|bearer|authorization|cookie/i;

export function canonicalTool(value, fallback = "") {
  const raw = String(value || "");
  if (CANONICAL_TOOLS.has(raw) || MESH_PUBLIC_OPS.has(raw)) return raw;
  return CANONICAL_TOOLS.has(fallback) ? fallback : "";
}

export function canonicalMcpMethod(value) {
  const raw = String(value || "");
  return MCP_METHODS.has(raw) ? raw : "";
}

/**
 * Registered route template. Dynamic ids stay placeholders.
 * Unknown paths return null so caller free text is not a public path.
 */
export function registeredReceiptRoute(method, pathname) {
  const verb = String(method || "GET").toUpperCase();
  const path = normalizeReceiptPath(pathname);
  if (!path || SKIP_MINT.has(path) || isReceiptReadPath(path)) return null;
  if (path === "/mcp" && verb === "POST") return { template: "/mcp", surface: "mcp", tool: "mcp" };
  if (path === "/v1/fraggate/list") return { template: path, surface: "fraggate", tool: "fraggate_list" };
  if (path === "/v1/fraggate/call") return { template: path, surface: "fraggate", tool: "fraggate_call" };
  if (path === "/v1/fraggate/verify" && verb === "POST") return { template: path, surface: "fraggate", tool: "fraggate_verify" };
  if (path === "/v1/fraggate/describe") return { template: path, surface: "fraggate", tool: "fraggate_describe" };
  if (path === "/v1/pull" || path.startsWith("/v1/pull/")) {
    return { template: "/v1/pull/{slug}", surface: "mesh-vault", tool: "runtime_pull" };
  }
  if (MESH_VAULT_GET.has(path)) {
    const tool = path.includes("catalog") ? "runtime_catalog" : "runtime_software";
    return { template: path, surface: "mesh-vault", tool };
  }
  const meshOp = path.match(/^\/v1\/mesh\/([a-z0-9-]{1,40})$/);
  if (verb === "POST" && meshOp) {
    if (MESH_PUBLIC_OPS.has(meshOp[1])) return { template: path, surface: "mesh-vault", tool: meshOp[1] };
    return { template: "/v1/mesh/{op}", surface: "mesh-vault", tool: "mesh" };
  }
  if (verb === "POST" && /^\/v1\/memory\/[a-z0-9-]{1,40}$/.test(path)) {
    return { template: "/v1/memory/{op}", surface: "http", tool: "memory" };
  }
  if (path === "/v1/session/open" && verb === "POST") {
    return { template: path, surface: "http", tool: "runtime_session_open" };
  }
  const sess = path.match(/^\/v1\/session\/sess_[a-f0-9]{32}\/([a-z]+)$/);
  if (sess && SESSION_RECEIPT_ACTIONS.has(sess[1])) {
    return { template: `/v1/session/{id}/${sess[1]}`, surface: "http", tool: "runtime_session" };
  }
  if (path === "/v1/tether/push" && verb === "POST") return { template: path, surface: "http", tool: "tether_push" };
  if ((path === "/v1/lattice/wrap" || path === "/v1/lattice/pull") && verb === "POST") {
    return { template: path, surface: "http", tool: "lattice" };
  }
  return null;
}

const PUBLIC_TEMPLATES = new Set(["/v1/mesh/{op}", "/v1/memory/{op}", "/v1/pull/{slug}", "/runtime"]);

export function publicReceiptPath(pathname, method = "GET") {
  const route = registeredReceiptRoute(method, pathname);
  if (route) return route.template;
  const path = normalizeReceiptPath(pathname);
  if (PUBLIC_TEMPLATES.has(path)) return path;
  if (/^\/v1\/session\/\{id\}\/[a-z]+$/.test(path)) return path;
  if (path === "/") return "/runtime";
  return "";
}

export function normalizeReceiptPath(pathname) {
  let p = String(pathname || "/").split("?")[0].split("#")[0];
  if (!p.startsWith("/")) p = "/" + p;
  p = p.replace(/\/{2,}/g, "/");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p.toLowerCase() || "/";
}

function isReceiptReadPath(path) {
  return path === "/v1/receipts" || path.startsWith("/v1/receipts/");
}

export function classifyActSurface(method, pathname) {
  const route = registeredReceiptRoute(method, pathname);
  return route ? route.surface : null;
}

export function shouldMintActReceipt(method, pathname) {
  const verb = String(method || "GET").toUpperCase();
  if (verb === "OPTIONS" || verb === "HEAD") return false;
  const path = normalizeReceiptPath(pathname);
  if (isReceiptReadPath(path)) return false;
  if (SKIP_MINT.has(path)) return false;
  if (/\.(png|jpe?g|gif|webp|svg|ico|css|js|map|woff2?|ttf)$/i.test(path)) return false;
  return registeredReceiptRoute(verb, path) != null;
}

function toolFromPath(path, extra = {}, method = "GET") {
  const route = registeredReceiptRoute(method, path);
  const mcpName = canonicalTool(extra.tool);
  if (route && route.template === "/mcp" && mcpName) return mcpName;
  if (route) return canonicalTool(route.tool, route.tool);
  return canonicalTool(extra.tool);
}

export function requestSentence(meta) {
  const surface = meta.surface;
  const tool = meta.tool;
  const mcp = meta.mcp_method;
  if (surface === "mcp") {
    if (mcp === "tools/call" && tool) return `MCP tools/call invoked ${tool}.`;
    if (mcp === "tools/list") return "MCP tools/list requested the public FragGate roster.";
    if (mcp === "initialize") return "MCP initialize negotiated the FragGate door.";
    return `MCP ${canonicalMcpMethod(mcp) || "request"} was posted.`;
  }
  if (meta.path === "/v1/fraggate/list") return "FragGate listed the hashed registry.";
  if (meta.path === "/v1/fraggate/call") {
    return tool && tool !== "fraggate_call" ? `FragGate called ${tool}.` : "FragGate executed a CallEnvelope.";
  }
  if (surface === "mesh-vault") return `MESH-VAULT lite recorded ${meta.method} ${meta.path}.`;
  return `${meta.method} ${meta.path} was accepted by the runtime.`;
}

/**
 * A refused verdict, including any HTTP status of 400 or above, uses a neutral
 * request sentence. 400, 401, and 503 still must not say the refusal was recorded.
 */
export function requestSentenceForStatus(meta, http, verdict) {
  const n = Number(http) || 0;
  const outcome = verdict && typeof verdict === "object" ? verdict.verdict : "";
  if (outcome === "unconfirmed") {
    return `${meta.method || "POST"} ${meta.path || "/runtime"} was not confirmed.`;
  }
  if (outcome === "refused" || n >= 400) {
    return `${meta.method || "POST"} ${meta.path || "/runtime"} was refused.`;
  }
  return requestSentence(meta);
}

export function outputSentence(status) {
  const n = Number(status) || 0;
  if (n >= 200 && n < 300) return `Returned ${n} without breaking the engine path.`;
  if (n >= 400) return `Returned ${n}; engines stayed on the fail-open path.`;
  return `Completed with HTTP ${n}.`;
}

const PUBLIC_SURFACES = new Set(["mcp", "fraggate", "mesh-vault", "http", "aziel-runtime", "mesh", "fed-mesh"]);
const MESH_PUBLIC_OPS = new Set([
  "sot-sync",
  "sot-status",
  "relay",
  "join",
  "leave",
  "heartbeat",
  "enable",
  "disable",
  "broadcast",
  "status",
  "nodes",
  "site-presence",
  "outlets",
  "health",
  "skill",
]);
const PUBLIC_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const PUBLIC_VERDICTS = new Set(["accepted", "refused", "unknown", "unconfirmed"]);
const SAFE_CODE = /^[A-Z0-9-]{1,64}$/;
const TRANSPORT_REFUSAL_STATUS = new Set([400, 401, 503]);

function safeCode(value) {
  const raw = String(value || "");
  if (!/^[A-Z][A-Z0-9-]{0,63}$/.test(raw)) return "";
  return SAFE_CODE.test(raw) ? raw : "";
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

const REFUSAL_WORDS = new Set(["refused", "refuse", "error", "failed", "failure"]);
const SUCCESS_WORDS = new Set(["accepted", "accept", "ok", "success", "succeeded", "completed"]);

function refusalWord(value) {
  return typeof value === "string" && REFUSAL_WORDS.has(value.trim().toLowerCase());
}

function successWord(value) {
  return typeof value === "string" && SUCCESS_WORDS.has(value.trim().toLowerCase());
}

const ACCEPTED_SLOT = { outcome: "accepted" };

function refusedSlot(code) {
  return { outcome: "refused", refused: true, code: code || "" };
}

function unconfirmedSlot(reason) {
  return { outcome: "unconfirmed", unconfirmed: true, code: "", reason: reason || "shape" };
}

function refusalCode(node) {
  const err = isPlainObject(node.error) ? node.error : null;
  const errData = err && isPlainObject(err.data) ? err.data : null;
  const fromErrorList = Array.isArray(node.error) && isPlainObject(node.error[0]) ? node.error[0].code : "";
  const fromErrors = Array.isArray(node.errors) && isPlainObject(node.errors[0]) ? node.errors[0].code : "";
  return (
    safeCode(errData && errData.code) ||
    safeCode(node.code) ||
    safeCode(err && err.code) ||
    safeCode(fromErrorList) ||
    safeCode(fromErrors)
  );
}

/** Explicit refusal fields. A code with no other field is a refusal, not a success. */
function explicitRefusalNode(node) {
  if (!isPlainObject(node)) return false;
  if (node.ok === false || node.refused === true || node.isError === true) return true;
  if (node.allowed === false || node.success === false) return true;
  if (refusalWord(node.status) || refusalWord(node.verdict)) return true;
  if (typeof node.error === "string" && node.error.trim()) return true;
  if (Array.isArray(node.error) || isPlainObject(node.error)) return true;
  if (Array.isArray(node.errors) && node.errors.length > 0) return true;
  return false;
}

function explicitSuccessNode(node) {
  if (!isPlainObject(node) || explicitRefusalNode(node)) return false;
  if (node.ok === true) return true;
  return successWord(node.status) || successWord(node.verdict);
}

const NEST_KEYS = ["result", "structuredContent", "data", "output"];
const VERDICT_DEPTH = 8;

function codeOnlyNode(node) {
  if (!isPlainObject(node)) return false;
  const keys = Object.keys(node);
  return keys.length === 1 && keys[0] === "code";
}

function blockingSlot(slot) {
  if (!slot) return null;
  if (slot.outcome === "refused") return slot;
  if (slot.outcome === "unconfirmed" && (slot.reason === "nested" || slot.reason === "limit")) return slot;
  return null;
}

/**
 * An array under a success or an FG-OK result stays accepted when it is empty
 * or its elements are not refusals. A refusal element there is unconfirmed.
 * The same array with no success parent is refused when an element is a refusal,
 * and stays a shape otherwise. [{}] under a success stays accepted.
 */
function classifyArray(value, depth, underSuccess, doorEngine) {
  const claimed = Boolean(underSuccess || doorEngine);
  if (value.length === 0) return claimed ? ACCEPTED_SLOT : unconfirmedSlot("shape");
  for (const item of value) {
    const child = classifyEngineSlot(item, depth + 1, { underSuccess: claimed, doorEngine: false });
    const block = blockingSlot(child);
    if (!block) continue;
    if (claimed) return unconfirmedSlot(block.reason === "limit" ? "limit" : "nested");
    return block;
  }
  return claimed ? ACCEPTED_SLOT : unconfirmedSlot("shape");
}

/**
 * Refusal arrays under keys other than result, structuredContent, data, and
 * output. A plain object is not itself a refusal here. Only an array that
 * holds a refusal element blocks. Past depth 8 the slot is unconfirmed.
 */
function unwalkedArrayVeto(value, depth, underSuccess) {
  if (depth > VERDICT_DEPTH) return unconfirmedSlot("limit");
  if (Array.isArray(value)) return blockingSlot(classifyArray(value, depth, underSuccess, false));
  if (!isPlainObject(value)) return null;
  const childUnder = underSuccess || explicitSuccessNode(value);
  for (const key of Object.keys(value)) {
    const raw = value[key];
    if (raw == null || typeof raw !== "object") continue;
    const hit = unwalkedArrayVeto(raw, depth + 1, childUnder);
    if (hit) return hit;
  }
  return null;
}

/**
 * Walk result and structuredContent (and data / output) at every depth.
 * A refusal under ok:true, when that parent is not the FG-OK door slot, is
 * unconfirmed. An array is inspected even when no success parent claims it.
 * A refusal element is refused in that case, and unconfirmed when a success
 * or an FG-OK result does claim the array. Arrays under other keys, including
 * items and results, follow the same rule. null, an empty array, and [{}]
 * under a success stay accepted. Past depth 8 the slot is unconfirmed.
 */
function classifyEngineSlot(value, depth, ctx) {
  const underSuccess = Boolean(ctx && ctx.underSuccess);
  const doorEngine = Boolean(ctx && ctx.doorEngine);
  if (depth > VERDICT_DEPTH) return unconfirmedSlot("limit");
  if (value == null) {
    if (underSuccess || doorEngine) return ACCEPTED_SLOT;
    return unconfirmedSlot("shape");
  }
  if (Array.isArray(value)) return classifyArray(value, depth, underSuccess, doorEngine);
  if (typeof value !== "object") {
    if (typeof value === "string" && refusalWord(value)) {
      return underSuccess && !doorEngine ? unconfirmedSlot("nested") : refusedSlot("");
    }
    return underSuccess || doorEngine ? ACCEPTED_SLOT : unconfirmedSlot("shape");
  }
  const success = explicitSuccessNode(value);
  const refusal = explicitRefusalNode(value);
  if (codeOnlyNode(value) || (refusal && !success)) {
    if (underSuccess && !doorEngine) return unconfirmedSlot("nested");
    return refusedSlot(refusalCode(value) || safeCode(value.code));
  }
  if (refusal && success) return refusedSlot(refusalCode(value));
  if (Object.keys(value).length === 0) return ACCEPTED_SLOT;
  let acceptedChild = false;
  for (const key of NEST_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
    const childCtx = value.code === "FG-OK" && key === "result"
      ? { underSuccess: false, doorEngine: true }
      : { underSuccess: underSuccess || success, doorEngine: false };
    const child = classifyEngineSlot(value[key], depth + 1, childCtx);
    if (child.outcome === "refused" && childCtx.doorEngine) return child;
    if (child.outcome === "refused") {
      if (success || underSuccess) return unconfirmedSlot("nested");
      return child;
    }
    if (child.outcome === "unconfirmed" && (child.reason === "nested" || child.reason === "limit")) {
      if (success || underSuccess || doorEngine) return unconfirmedSlot(child.reason);
      return child;
    }
    if (child.outcome === "accepted" || child.outcome === "unconfirmed") acceptedChild = true;
  }
  for (const key of Object.keys(value)) {
    if (NEST_KEYS.includes(key)) continue;
    const raw = value[key];
    if (raw == null || typeof raw !== "object") continue;
    const hit = unwalkedArrayVeto(raw, depth + 1, underSuccess || success);
    if (!hit) continue;
    if (hit.outcome === "refused") {
      if (success || underSuccess) return unconfirmedSlot("nested");
      return hit;
    }
    if (success || underSuccess || doorEngine) return unconfirmedSlot(hit.reason);
    return hit;
  }
  if (success || acceptedChild || doorEngine) return ACCEPTED_SLOT;
  return unconfirmedSlot();
}

/** Any envelope, not only code FG-OK. MCP still enters through structuredContent. */
function engineVerdict(node) {
  if (!isPlainObject(node)) return null;
  return classifyEngineSlot(node, 0, { underSuccess: false, doorEngine: false });
}

function refusalFromRpcItem(item) {
  if (!isPlainObject(item)) return null;
  const data = isPlainObject(item.data) ? item.data : null;
  const rpcError = isPlainObject(item.error) ? item.error : null;
  const errorData = rpcError && isPlainObject(rpcError.data) ? rpcError.data : null;
  const structured = item.result && isPlainObject(item.result.structuredContent) ? item.result.structuredContent : null;
  const nested = structured && isPlainObject(structured.result) ? structured.result : null;
  const restInner = engineVerdict(item);
  const mcpInner = structured ? engineVerdict(structured) : null;
  const innerHit = [restInner, mcpInner].find((hit) => hit && (hit.refused || hit.unconfirmed)) || restInner || mcpInner;
  const code =
    safeCode(innerHit && innerHit.code) ||
    safeCode(errorData && errorData.code) ||
    safeCode(data && data.code) ||
    safeCode(structured && structured.code) ||
    safeCode(nested && nested.code) ||
    safeCode(item.code === "FG-OK" ? "" : item.code);
  const refused =
    item.error != null ||
    (item.result && item.result.isError === true) ||
    (data && data.ok === false) ||
    (errorData && errorData.ok === false) ||
    item.ok === false ||
    item.isError === true ||
    (structured && structured.ok === false) ||
    (innerHit && innerHit.refused);
  if (refused) return { refused: true, unconfirmed: false, code };
  if (innerHit && innerHit.unconfirmed) return { refused: false, unconfirmed: true, code: "" };
  return null;
}

export function applicationVerdict(httpStatus, body) {
  const http = Number(httpStatus) || 0;
  const shapeless =
    body == null ||
    typeof body === "string" ||
    typeof body === "number" ||
    typeof body === "boolean" ||
    (isPlainObject(body) && Object.keys(body).length === 0) ||
    (Array.isArray(body) && (body.length === 0 || body.some((item) => !isPlainObject(item))));
  if (shapeless) {
    if (http >= 400) return { outcome: "refused", verdict: "refused", http, code: "" };
    if (http >= 200 && http < 300) return { outcome: "unconfirmed", verdict: "unconfirmed", http, code: "" };
    return { outcome: "unknown", verdict: "unknown", http, code: "" };
  }
  const items = Array.isArray(body) ? body : [body];
  let refused = http >= 400;
  let unconfirmed = false;
  let code = "";
  for (const item of items) {
    const hit = refusalFromRpcItem(item);
    if (!hit) continue;
    if (hit.unconfirmed) unconfirmed = true;
    if (!hit.refused) continue;
    refused = true;
    if (!code && hit.code) code = hit.code;
  }
  if (refused) return { outcome: "refused", verdict: "refused", http, code };
  if (unconfirmed) return { outcome: "unconfirmed", verdict: "unconfirmed", http, code: "" };
  if (http >= 200 && http < 300) return { outcome: "accepted", verdict: "accepted", http, code };
  return { outcome: "unknown", verdict: "unknown", http, code };
}

export async function readApplicationVerdict(response) {
  const http = response && typeof response.status === "number" ? response.status : 0;
  if (!response || typeof response.clone !== "function") return applicationVerdict(http, null);
  let text = "";
  try {
    text = await response.clone().text();
  } catch {
    text = "";
  }
  if (!String(text || "").trim()) return applicationVerdict(http, null);
  try {
    return applicationVerdict(http, JSON.parse(text));
  } catch {
    return applicationVerdict(http, null);
  }
}

export function outputSentenceFromVerdict(verdict) {
  const row = verdict && typeof verdict === "object" ? verdict : { verdict: "unknown", http: 0, code: "" };
  const http = Number(row.http) || 0;
  const code = row.code && SAFE_CODE.test(row.code) ? ` ${row.code}` : "";
  if (row.verdict === "refused") return `Refused${code}. Transport status was ${http}.`;
  if (row.verdict === "accepted") return `Accepted. Transport status was ${http}.`;
  if (row.verdict === "unconfirmed") return `Completed with outcome unconfirmed at transport status ${http}.`;
  return `Completed with outcome unknown. Transport status was ${http}.`;
}

function publicSentence(text, fallback) {
  const sentence = oneSentence(text);
  if (!sentence || SENSITIVE_PUBLIC_TEXT.test(sentence)) return fallback;
  return sentence;
}

function scrubAttempt(attempt) {
  if (!attempt || attempt.error) return null;
  const out = { ...attempt };
  for (const key of ["request_id", "correlation_id", "parent_receipt_id"]) {
    if (out[key] != null && SENSITIVE_PUBLIC_TEXT.test(String(out[key]))) delete out[key];
  }
  if (out.outcome && !["retry", "failed", "completed"].includes(out.outcome)) delete out.outcome;
  return out;
}

export function eventMetadata(meta) {
  const src = meta && typeof meta === "object" ? meta : {};
  const method = PUBLIC_METHODS.has(String(src.method || "GET").toUpperCase())
    ? String(src.method || "GET").toUpperCase()
    : "GET";
  const surface = PUBLIC_SURFACES.has(src.surface) ? src.surface : "http";
  const path = publicReceiptPath(src.path || "/runtime", method) || "/runtime";
  const statusNum = Number(src.status);
  const status = Number.isFinite(statusNum) && statusNum >= 0 && statusNum <= 599 ? Math.floor(statusNum) : 0;
  const event = {
    surface,
    path,
    method,
    status,
    tool: canonicalTool(src.tool),
    spec: RECEIPTS_SPEC,
    runtime_version: RUNTIME_VERSION,
  };
  if (PUBLIC_VERDICTS.has(src.verdict)) event.verdict = src.verdict;
  const attempt = scrubAttempt(actEventAttempt(src));
  if (attempt) Object.assign(event, attempt);
  return event;
}

export async function hashActReceipt(unsigned) {
  return sha256Hex(canonicalize(unsigned));
}

export async function mintActReceipt(input = {}) {
  const previous_hash = HEX64.test(String(input.previous_hash || ""))
    ? String(input.previous_hash)
    : ZERO_HASH;
  const request = oneSentence(input.request || input.action);
  const output = oneSentence(input.output);
  const event = eventMetadata(input.event || input);
  const unsigned = { previous_hash, request, output, event };
  const hash = await hashActReceipt(unsigned);
  return { hash, request, output, event, previous_hash };
}

function peekJsonHash(body) {
  if (!body || typeof body !== "object") return "";
  const candidates = [
    body.hash,
    body.tip && body.tip.hash,
    body.receipt && body.receipt.hash,
    body.chain && body.chain.hash,
  ];
  for (const h of candidates) {
    if (HEX64.test(String(h || ""))) return String(h);
  }
  return "";
}

function receiptFetch(fetchImpl) {
  const network = globalThis.__azielHermeticFetch;
  const bare = process.env.AZIEL_HERMETIC === "1" && (typeof fetchImpl !== "function" || fetchImpl === network || (network == null && fetchImpl === globalThis.fetch));
  if (bare) return async () => new Response("", { status: 503, headers: { "x-aziel-hermetic": "1" } });
  return fetchImpl;
}

export async function fetchCorpusTip(env, fetchImpl = fetch) {
  fetchImpl = receiptFetch(fetchImpl);
  try {
    const headers = { "User-Agent": DEFAULT_UA, Accept: "application/json" };
    const token = receiptAppendToken(env);
    if (token) headers[RECEIPTS_HEADER] = token;
    const res = await fetchImpl(LIBRARY_RECEIPTS_TIP, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(2500),
    });
    if (!res || !res.ok) return { ok: false, hash: ZERO_HASH, status: res ? res.status : 0 };
    const json = await res.json().catch(() => ({}));
    const hash = peekJsonHash(json) || ZERO_HASH;
    return { ok: true, hash, status: res.status, tip: json };
  } catch {
    return { ok: false, hash: ZERO_HASH, status: 0, fail_open: true };
  }
}

/** Corpus canonical JSON. Same key sort as aziel-corpus ledger.canonicalJson. */
export function corpusCanonical(value) {
  if (value === null || value === undefined) return "null";
  const t = typeof value;
  if (t === "number") {
    if (!Number.isFinite(value)) return "null";
    return JSON.stringify(value);
  }
  if (t === "boolean") return value ? "true" : "false";
  if (t === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map((item) => corpusCanonical(item)).join(",") + "]";
  if (t === "object") {
    const keys = Object.keys(value).sort();
    return "{" + keys.map((k) => JSON.stringify(k) + ":" + corpusCanonical(value[k])).join(",") + "}";
  }
  return JSON.stringify(String(value));
}

/** Metadata the corpus receiver keeps. Status is a string. Spec is the receipt spec. */
export function corpusMetadataFromEvent(event) {
  const src = event && typeof event === "object" ? event : {};
  const meta = {
    spec: RECEIPTS_SPEC,
    runtime_version: String(src.runtime_version || RUNTIME_VERSION),
  };
  if (src.surface) meta.surface = String(src.surface);
  if (src.path) meta.path = String(src.path);
  if (src.method) meta.method = String(src.method).toUpperCase();
  if (src.status != null && src.status !== "") meta.status = String(src.status);
  if (src.tool) meta.tool = String(src.tool);
  return meta;
}

export async function hashCorpusReceipt(fields) {
  return sha256Hex(
    corpusCanonical({
      action: fields.action,
      output: fields.output,
      metadata: fields.metadata,
      previous_hash: fields.previous_hash,
    }),
  );
}

export function classifyCorpusAppend(status, json, corpusHash) {
  const http = Number(status) || 0;
  const body = json && typeof json === "object" ? json : {};
  const isolated = body.isolated === true || (body.receipt && body.receipt.isolated === true);
  const returned = peekJsonHash(body);
  const hashMatch = Boolean(returned) && returned === corpusHash;
  const base = {
    status: http,
    hash: corpusHash,
    hash_match: hashMatch,
    isolated: isolated === true,
    principal_chain: false,
    published: false,
    verified: false,
    refused: false,
    skipped: false,
    schema_refused: false,
    unconfirmed: false,
    receipt: body.receipt || null,
    refuse: body.refuse || body.error || null,
  };
  if (returned && returned !== corpusHash) {
    return { ...base, ok: false, refused: true, schema_refused: true, refuse: "schema-hash-mismatch" };
  }
  if (isolated) {
    return { ...base, ok: false, verified: hashMatch, refuse: body.refuse || "isolated" };
  }
  if (body.ok === true && (http === 200 || http === 201) && !returned) {
    return {
      ...base,
      ok: false,
      published: false,
      verified: false,
      principal_chain: false,
      unconfirmed: true,
      hash_match: false,
      refuse: "hash-unconfirmed",
    };
  }
  if (body.ok === true && (http === 200 || http === 201) && hashMatch) {
    return { ...base, ok: true, published: true, verified: true, principal_chain: true, refuse: null };
  }
  return { ...base, ok: false, refused: true };
}

export async function appendActReceipt(env, receipt, fetchImpl = fetch) {
  fetchImpl = receiptFetch(fetchImpl);
  const token = receiptAppendToken(env);
  if (!token) return { ok: false, refuse: "no-token", published: false };
  const httpStatus = Number(receipt.event && receipt.event.status) || 0;
  const transportRefusal = TRANSPORT_REFUSAL_STATUS.has(httpStatus);
  const action = publicSentence(
    receipt.request || receipt.action,
    transportRefusal ? `The call was refused. Transport status was ${httpStatus}.` : "A runtime action was recorded.",
  );
  const output = publicSentence(
    receipt.output,
    transportRefusal ? `Refused. Transport status was ${httpStatus}.` : "The runtime recorded an outcome.",
  );
  const actionText = transportRefusal && /\brecorded\b/i.test(action)
    ? `The call was refused. Transport status was ${httpStatus}.`
    : action;
  const outputText = transportRefusal && /\brecorded\b/i.test(output)
    ? `Refused. Transport status was ${httpStatus}.`
    : output;
  const metadata = corpusMetadataFromEvent(receipt.event || {});
  const previous_hash = HEX64.test(String(receipt.previous_hash || "")) ? String(receipt.previous_hash) : ZERO_HASH;
  const corpusHash = await hashCorpusReceipt({ action: actionText, output: outputText, metadata, previous_hash });
  const wire = {
    spec: RECEIPTS_SPEC,
    schema: RECEIPTS_SPEC,
    hash: corpusHash,
    previous_hash,
    action: actionText,
    request: actionText,
    output: outputText,
    surface: metadata.surface,
    path: metadata.path,
    method: metadata.method,
    status: metadata.status,
    tool: metadata.tool,
    runtime_version: metadata.runtime_version,
    metadata,
    event: receipt.event,
  };
  try {
    const res = await fetchImpl(LIBRARY_RECEIPTS, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "User-Agent": DEFAULT_UA,
        [RECEIPTS_HEADER]: token,
      },
      body: JSON.stringify(wire),
      signal: AbortSignal.timeout(2500),
    });
    const json = await res.json().catch(() => ({}));
    return classifyCorpusAppend(res.status, json, corpusHash);
  } catch (err) {
    return {
      ok: false,
      refuse: "corpus-unreachable",
      published: false,
      principal_chain: false,
      verified: false,
      isolated: false,
      fail_open: true,
      detail: "corpus-unreachable",
    };
  }
}

/** Existing publisher — four-field mint + fail-open append. */
export async function publishLibraryReceipt(env, input = {}, fetchImpl = fetch) {
  const token = receiptAppendToken(env);
  if (!token) return { ok: false, refuse: "no-token", published: false };
  const request = oneSentence(input.action || input.request);
  const output = oneSentence(input.output);
  if (!request || !output) return { ok: false, refuse: "need-action-and-output", published: false };
  const tip = await fetchCorpusTip(env, fetchImpl);
  if (!tip.ok) {
    return {
      ok: false,
      published: false,
      skipped: true,
      refuse: tip.status ? "corpus-dark" : "corpus-unreachable",
      fail_open: true,
    };
  }
  const receipt = await mintActReceipt({
    previous_hash: tip.hash,
    request: publicSentence(request, "A runtime action was recorded."),
    output: publicSentence(output, "The runtime recorded an outcome."),
    event: {
      surface: input.surface || "aziel-runtime",
      path: input.path || "/runtime",
      method: input.method || "POST",
      status: Number(input.status) || 200,
      tool: input.tool || "",
      spec: RECEIPTS_SPEC,
      runtime_version: RUNTIME_VERSION,
      verdict: input.verdict,
      ...(input.request_id !== undefined ? { request_id: input.request_id } : {}),
      ...(input.attempt_n !== undefined ? { attempt_n: input.attempt_n } : {}),
      ...(input.parent_receipt_id !== undefined ? { parent_receipt_id: input.parent_receipt_id } : {}),
      ...(input.correlation_id !== undefined ? { correlation_id: input.correlation_id } : {}),
      ...(input.outcome !== undefined ? { outcome: input.outcome } : {}),
    },
  });
  return appendActReceipt(env, receipt, fetchImpl);
}

async function parseMintHints(request) {
  const hints = {};
  if (!request || String(request.method || "").toUpperCase() !== "POST") return hints;
  try {
    const body = await request.clone().json();
    if (!body || typeof body !== "object") return hints;
    if (String(body.method || "") === "interface/orchestrate") hints.skip = "interface-orchestrator-owns-append";
    hints.mcp_method = canonicalMcpMethod(body.method);
    const params = body.params || {};
    const name = canonicalTool(params.name || body.name);
    if (name) hints.tool = name;
    const args = params.arguments && typeof params.arguments === "object" ? params.arguments : {};
    const payload = body.payload && typeof body.payload === "object" ? body.payload : args.payload;
    for (const key of ["request_id", "attempt_n", "parent_receipt_id", "correlation_id", "outcome"]) {
      if (Object.prototype.hasOwnProperty.call(body, key) && body[key] !== undefined) hints[key] = body[key];
      else if (Object.prototype.hasOwnProperty.call(args, key) && args[key] !== undefined) hints[key] = args[key];
      else if (payload && Object.prototype.hasOwnProperty.call(payload, key) && payload[key] !== undefined) hints[key] = payload[key];
    }
  } catch {
    /* body already consumed or not JSON */
  }
  return hints;
}

export async function mintFromHttp(request, response, extra = {}) {
  const url = new URL(request.url);
  const method = String(request.method || "GET").toUpperCase();
  const route = registeredReceiptRoute(method, url.pathname);
  const path = route ? route.template : "/runtime";
  const surface = route ? route.surface : "http";
  const verdict = await readApplicationVerdict(response);
  const tool = canonicalTool(extra.tool, route ? route.tool : "");
  const mcp_method = canonicalMcpMethod(extra.mcp_method);
  return mintActReceipt({
    previous_hash: extra.previous_hash,
    request: requestSentenceForStatus({ surface, path, method, tool, mcp_method }, verdict.http, verdict),
    output: outputSentenceFromVerdict(verdict),
    event: {
      surface,
      path,
      method,
      status: verdict.http,
      tool,
      verdict: verdict.verdict,
      spec: RECEIPTS_SPEC,
      runtime_version: RUNTIME_VERSION,
      ...(extra.request_id !== undefined ? { request_id: extra.request_id } : {}),
      ...(extra.attempt_n !== undefined ? { attempt_n: extra.attempt_n } : {}),
      ...(extra.parent_receipt_id !== undefined ? { parent_receipt_id: extra.parent_receipt_id } : {}),
      ...(extra.correlation_id !== undefined ? { correlation_id: extra.correlation_id } : {}),
      ...(extra.outcome !== undefined ? { outcome: extra.outcome } : {}),
    },
  });
}

export async function recordActReceipt(env, request, response, fetchImpl = fetch) {
  if (!receiptAppendToken(env)) return { ok: true, skipped: true, refuse: "no-token" };
  if (!request) return { ok: true, skipped: true };
  const path = normalizeReceiptPath(new URL(request.url).pathname);
  if (!shouldMintActReceipt(request.method, path)) return { ok: true, skipped: true };
  try {
    const hints = await parseMintHints(request);
    if (hints.skip === "interface-orchestrator-owns-append") {
      return { ok: true, skipped: true, refuse: "interface-orchestrator-owns-append" };
    }
    const tip = await fetchCorpusTip(env, fetchImpl);
    if (!tip.ok) {
      return {
        ok: false,
        published: false,
        skipped: true,
        refuse: tip.status ? "corpus-dark" : "corpus-unreachable",
        fail_open: true,
      };
    }
    const receipt = await mintFromHttp(request, response, { ...hints, previous_hash: tip.hash });
    return appendActReceipt(env, receipt, fetchImpl);
  } catch (err) {
    return {
      ok: false,
      refuse: "fail-open",
      published: false,
      fail_open: true,
      detail: "act-receipt-failed",
    };
  }
}

export async function finishWithActReceipt(request, env, ctx, response, fetchImpl = fetch) {
  const work = Promise.resolve()
    .then(() => recordActReceipt(env, request, response, fetchImpl))
    .catch(() => {
      console.log(
        JSON.stringify({
          msg: "act_receipt_failed",
          detail: "act-receipt-failed",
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

export function actReceiptStatus(extra = {}) {
  return {
    ok: true,
    code: "ACT-RECEIPT-OK",
    author: RECEIPTS_AUTHOR,
    identity: "Aziel Eliab",
    spec: RECEIPTS_SPEC,
    software_tab: false,
    fraggate_slug: false,
    fail_open: true,
    fail_open_means: "append-skip only — empty or dark public tip is not success",
    empty_tip_is_not_success: true,
    public_tip_status: extra.public_tip_status || "slot",
    public_chain: LIBRARY_RECEIPTS_PUBLIC,
    append: LIBRARY_RECEIPTS,
    tip: extra.tip || null,
    tip_path: "/v1/receipts/tip",
    proxy_path: "/v1/receipts/proxy",
    fields: ["hash", "request", "output", "event"],
    event_fields: ["surface", "path", "method", "status", "tool", "spec", "runtime_version"],
    event_attempt_fields: ["request_id", "attempt_n", "parent_receipt_id", "correlation_id"],
    attempt_fields_hashed_inside_event: true,
    software_slug: false,
    content_addressed: true,
    forgereceipts: "isolate hash store — not this public ACT tip",
    no_user_ip_geo: true,
    token_configured: extra.token_configured === true,
    paper: RECEIPTS_PAPER,
    note: ACT_RECEIPT_NOTE,
    mesh_vault_lite: true,
    remain_off_untouched: true,
    act_receipt: actReceiptHint(),
  };
}

export function actReceiptRefuse(code, message, extra = {}) {
  return {
    ok: false,
    code,
    author: RECEIPTS_AUTHOR,
    identity: "Aziel Eliab",
    spec: RECEIPTS_SPEC,
    software_tab: false,
    public_chain: LIBRARY_RECEIPTS_PUBLIC,
    message,
    note: ACT_RECEIPT_NOTE,
    ...extra,
  };
}

export async function proxyCorpusReceipts(env, kind = "tip", fetchImpl = fetch) {
  fetchImpl = receiptFetch(fetchImpl);
  const url = kind === "read" ? LIBRARY_RECEIPTS_READ : LIBRARY_RECEIPTS_TIP;
  try {
    const headers = { "User-Agent": DEFAULT_UA, Accept: "application/json" };
    const token = receiptAppendToken(env);
    if (token) headers[RECEIPTS_HEADER] = token;
    const res = await fetchImpl(url, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(2500),
    });
    if (!res || !res.ok) {
      return {
        ok: false,
        proxied: false,
        dark: true,
        empty: true,
        live_tip: false,
        status: res ? res.status : 0,
        public_chain: LIBRARY_RECEIPTS_PUBLIC,
        note: ACT_RECEIPT_NOTE,
        tip: null,
        hash: null,
        fail_open: false,
        fail_open_append: true,
        code: ACT_RECEIPT_TIP_DARK,
        tip_status: "slot",
        zero_hash_is_not_a_tip: true,
        content_addressed: true,
        forgereceipts: "isolate hash store — not this public ACT tip",
      };
    }
    const json = await res.json().catch(() => ({}));
    const hash = peekJsonHash(json) || "";
    const empty = isEmptyActTipHash(hash);
    return {
      ok: !empty,
      proxied: true,
      dark: false,
      empty,
      live_tip: !empty,
      status: res.status,
      public_chain: LIBRARY_RECEIPTS_PUBLIC,
      note: ACT_RECEIPT_NOTE,
      tip: json,
      hash: empty ? null : hash,
      genesis_zero: hash === ZERO_HASH,
      zero_hash_is_not_a_tip: true,
      fail_open: false,
      fail_open_append: true,
      code: empty ? ACT_RECEIPT_TIP_EMPTY : "ACT-RECEIPT-TIP",
      tip_status: empty ? "slot" : "live",
      content_addressed: true,
      forgereceipts: "isolate hash store — not this public ACT tip",
    };
  } catch {
    return {
      ok: false,
      proxied: false,
      dark: true,
      empty: true,
      live_tip: false,
      fail_open: false,
      fail_open_append: true,
      public_chain: LIBRARY_RECEIPTS_PUBLIC,
      note: ACT_RECEIPT_NOTE,
      tip: null,
      hash: null,
      code: ACT_RECEIPT_TIP_DARK,
      tip_status: "slot",
      zero_hash_is_not_a_tip: true,
      content_addressed: true,
      forgereceipts: "isolate hash store — not this public ACT tip",
    };
  }
}

/**
 * Optional read door. GET/HEAD cite + tip/proxy. POST refused (append is corpus-only).
 */
export async function dispatchActReceiptHttp(method, pathname, env, fetchImpl = fetch) {
  const verb = String(method || "GET").toUpperCase();
  const path = normalizeReceiptPath(pathname);
  const tail = path === "/v1/receipts" ? "" : path.replace(/^\/v1\/receipts\/?/, "").toLowerCase();

  if (verb === "GET" || verb === "HEAD") {
    if (tail === "tip" || tail === "proxy") {
      const proxied = await proxyCorpusReceipts(env, "tip", fetchImpl);
      const classified = classifyPublicActTip(proxied);
      const cite = actReceiptStatus({
        token_configured: !!receiptAppendToken(env),
        public_tip_status: classified.status,
        tip: proxied.tip || null,
      });
      const body = {
        ...cite,
        ...proxied,
        ok: classified.live,
        code: classified.live ? "ACT-RECEIPT-OK" : classified.code,
        tip_status: classified.status,
        success: classified.live,
        empty: classified.empty,
        dark: classified.dark,
        live_tip: classified.live,
        fail_open: false,
        fail_open_append: true,
        empty_tip_is_not_success: true,
        public_tip_status: classified.status,
        content_addressed: true,
        forgereceipts: "isolate hash store — not this public ACT tip",
        hash: classified.live ? proxied.hash : null,
        message: classified.live
          ? "Public ACT tip is content-addressed."
          : "Public ACT tip is empty or unreachable. SLOT cite — not a live receipt. Fail-open applies to append-skip only.",
      };
      return { status: 200, body };
    }
    return {
      status: 200,
      body: actReceiptStatus({ token_configured: !!receiptAppendToken(env), public_tip_status: "slot" }),
    };
  }

  return {
    status: 405,
    body: actReceiptRefuse(
      "ACT-RECEIPT-CORPUS-ONLY",
      "Runtime does not accept public append. POST corpus /v1/receipts/append when RECEIPT_APPEND_TOKEN is set. GET /v1/receipts cites the public chain.",
      { path, method: verb, hint: "GET /v1/receipts  GET /v1/receipts/tip" },
    ),
  };
}

export function actReceiptSkillText() {
  return `# ACT-RECEIPT-1.0

Public four-field action receipts. The chain lives on [Aziel Corpus Library /receipts](${LIBRARY_RECEIPTS_PUBLIC}).

${ACT_RECEIPT_NOTE}

Fields: **hash** (SHA-256 including previous_hash), one-sentence **request**, one-sentence **output**, **event** metadata (surface / path / method / status / tool / spec / runtime version). No user, IP, or geo.

Runtime appends after FragGate list/call, POST /mcp, and significant POST /v1/* when \`RECEIPT_APPEND_TOKEN\` is set (header \`${RECEIPTS_HEADER}\`). MESH-VAULT lite may mint catalog / download / mesh events. Missing token is fail-open append-skip — engines still work. Empty or dark public tip is SLOT (\`ACT-RECEIPT-TIP-EMPTY\` / \`ACT-RECEIPT-TIP-DARK\`) — not success.

Read: \`GET /v1/receipts\` (cite) · \`GET /v1/receipts/tip\` / \`GET /v1/receipts/proxy\` (corpus tip; empty tip is not a live receipt).

Not a Softwares-tab product. Not a FragGate slug. Remain-OFF untouched. Author: Aziel Eliab only.
`;
}
