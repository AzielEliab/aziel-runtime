/**
 * F03 — inbound body / depth / deadline gates (FragGate HTTP + MCP + other POST).
 * Honest refuse codes from MASTER-ARCHITECTURE-2.0: RATE_LIMIT, BODY_TOO_LARGE,
 * plus BODY_TOO_DEEP and REQUEST_DEADLINE. Not a second door.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { routePath } from "./route-path.js";

export const MAX_BODY_BYTES = 256 * 1024;
export const MAX_JSON_DEPTH = 12;
export const MAX_JSON_NODES = 4096;
export const REQUEST_DEADLINE_MS = 25_000;

export const CODE_RATE_LIMIT = "RATE_LIMIT";
export const CODE_BODY_TOO_LARGE = "BODY_TOO_LARGE";
export const CODE_BODY_TOO_DEEP = "BODY_TOO_DEEP";
export const CODE_REQUEST_DEADLINE = "REQUEST_DEADLINE";

const BODY_METHODS = new Set(["POST", "PUT", "PATCH"]);

export function requestDeadlineMs(env) {
  const raw = env && env.REQUEST_DEADLINE_MS;
  const n = Number(raw);
  if (Number.isFinite(n) && n >= 1 && n <= 60_000) return Math.floor(n);
  return REQUEST_DEADLINE_MS;
}

export function deadlineExceeded(startedAt, now, budgetMs) {
  const start = Number(startedAt);
  const t = Number(now);
  const budget = Number(budgetMs);
  if (!Number.isFinite(start) || !Number.isFinite(t) || !Number.isFinite(budget)) return false;
  return t - start >= budget;
}

function meshRoute(pathname) {
  // Same normalizer the mesh, memory, and session dispatchers use. Lowercase
  // and a trailing slash are not enough: // and one percent-decode must match
  // or a variant of a limited POST skips the bucket.
  const path = routePath(pathname);
  if (path === "/v1/fedmesh" || path.startsWith("/v1/fedmesh/")) {
    return "/v1/mesh/relay" + path.slice("/v1/fedmesh".length);
  }
  return path;
}

export function requestLimitKind(pathname, method) {
  const path = meshRoute(pathname);
  const m = String(method || "").toUpperCase();
  if (path === "/mcp") {
    return m === "POST" || m === "DELETE" ? "mcp" : null;
  }
  if (path === "/v1/fraggate" || path.startsWith("/v1/fraggate/")) {
    if (path === "/v1/fraggate/call" && m === "POST") return "fraggate_call";
    return "fraggate_read";
  }
  // Seal on these paths can dispatch a live FragGate op. Bill both as a call, not a read.
  if ((path === "/v1/interface" || path === "/v1/interface/orchestrate") && m === "POST") return "fraggate_call";
  // AGENT-SUBNET-1.0 (AZBot N2): every POST /v1/mesh/agents/* shares mesh_mutate; the status, directory
  // and challenge GETs get their own per-IP agent_read limit. GET receipts is the cached hourly snapshot.
  if (path === "/v1/mesh/agents" || path.startsWith("/v1/mesh/agents/")) {
    if (m === "POST") return "mesh_mutate";
    if ((m === "GET" || m === "HEAD") && (path === "/v1/mesh/agents" || path === "/v1/mesh/agents/directory" || path === "/v1/mesh/agents/challenge")) return "agent_read";
    return null;
  }
  // Every mesh POST shares mesh_mutate, including enable, disable, sot-sync, rewrite, and lie.
  // GET, HEAD, HTML, and crawler reads stay outside this bucket.
  if (m === "POST" && (path === "/v1/mesh" || path.startsWith("/v1/mesh/"))) return "mesh_mutate";
  if (m === "POST" && (path === "/v1/memory" || path.startsWith("/v1/memory/"))) return "memory_mutate";
  if (path === "/v1/harness/diff" && m === "POST") return "harness_diff";
  return null;
}

export function jsonStructureStats(value, maxDepth = MAX_JSON_DEPTH, maxNodes = MAX_JSON_NODES) {
  let nodes = 0;
  let depth = 0;
  function walk(v, d) {
    nodes += 1;
    if (nodes > maxNodes) return;
    if (v && typeof v === "object") {
      if (d > depth) depth = d;
      if (d > maxDepth) return;
      if (Array.isArray(v)) {
        for (const item of v) walk(item, d + 1);
      } else {
        for (const key of Object.keys(v)) walk(v[key], d + 1);
      }
    }
  }
  walk(value, 1);
  return { depth, nodes, too_deep: depth > maxDepth, too_wide: nodes > maxNodes };
}

export function bodyTooLargeRefuse(bytes, cap = MAX_BODY_BYTES) {
  return {
    ok: false,
    error: "request body exceeds size cap",
    code: CODE_BODY_TOO_LARGE,
    bytes,
    cap,
    hint: `Send at most ${cap} bytes before parse.`,
  };
}

export function bodyTooDeepRefuse(stats, cap = MAX_JSON_DEPTH) {
  return {
    ok: false,
    error: stats && stats.too_wide ? "request JSON exceeds node cap" : "request JSON exceeds depth cap",
    code: CODE_BODY_TOO_DEEP,
    depth: stats && stats.depth,
    nodes: stats && stats.nodes,
    cap,
    node_cap: MAX_JSON_NODES,
    reason: stats && stats.too_wide ? "nodes" : "depth",
  };
}

export function deadlineRefuse(budgetMs = REQUEST_DEADLINE_MS) {
  return {
    ok: false,
    error: "request deadline exceeded",
    code: CODE_REQUEST_DEADLINE,
    budget_ms: budgetMs,
  };
}

export function rateLimitRefuse(decision) {
  return {
    ok: false,
    error: "rate limit exceeded",
    code: CODE_RATE_LIMIT,
    scope: decision && decision.scope,
    limit: decision && decision.limit,
    window_seconds: decision && decision.window_seconds,
    retry_after: decision && decision.retry_after,
    enforcement: (decision && decision.enforcement) || "isolate",
  };
}

export function refuseStatus(code) {
  if (code === CODE_RATE_LIMIT) return 429;
  if (code === CODE_BODY_TOO_LARGE) return 413;
  if (code === CODE_REQUEST_DEADLINE) return 408;
  if (code === CODE_BODY_TOO_DEEP) return 400;
  return 400;
}

export function contentLengthOf(request) {
  if (!request || !request.headers) return null;
  const raw = request.headers.get("content-length") || request.headers.get("Content-Length");
  if (raw == null || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export async function readCappedBytes(request, maxBytes = MAX_BODY_BYTES) {
  const declared = contentLengthOf(request);
  if (declared != null && declared > maxBytes) {
    return { ok: false, refuse: bodyTooLargeRefuse(declared, maxBytes), bytes: null };
  }
  if (!request) {
    return { ok: true, bytes: new Uint8Array(0).buffer, refuse: null };
  }
  // AUD-045: stream request.body and cancel immediately once accumulated bytes exceed maxBytes.
  if (request.body && typeof request.body.getReader === "function") {
    const reader = request.body.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || !value.byteLength) continue;
        total += value.byteLength;
        if (total > maxBytes) {
          try { await reader.cancel(); } catch {}
          return { ok: false, refuse: bodyTooLargeRefuse(total, maxBytes), bytes: null };
        }
        chunks.push(value);
      }
    } finally {
      try { reader.releaseLock(); } catch {}
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return { ok: true, bytes: out.buffer, refuse: null };
  }
  if (typeof request.arrayBuffer !== "function") {
    return { ok: true, bytes: new Uint8Array(0).buffer, refuse: null };
  }
  const buf = await request.arrayBuffer();
  if (buf.byteLength > maxBytes) {
    return { ok: false, refuse: bodyTooLargeRefuse(buf.byteLength, maxBytes), bytes: null };
  }
  return { ok: true, bytes: buf, refuse: null };
}

export function rebuildRequest(request, bytes) {
  const method = String(request.method || "GET").toUpperCase();
  const init = { method, headers: request.headers };
  if (BODY_METHODS.has(method) && bytes && bytes.byteLength) {
    init.body = bytes;
  }
  return new Request(request.url, init);
}

export function parseJsonBytes(bytes) {
  if (!bytes || !bytes.byteLength) return { ok: true, value: {} };
  const text = new TextDecoder().decode(bytes);
  if (!text.trim()) return { ok: true, value: {} };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, error: "invalid JSON", code: "bad_json" };
  }
}

const deadlineAls = new AsyncLocalStorage();

export class DeadlineExceededError extends Error {
  constructor(budgetMs) {
    super("request deadline exceeded");
    this.name = "DeadlineExceededError";
    this.code = CODE_REQUEST_DEADLINE;
    this.budget_ms = budgetMs;
  }
}

export function currentDeadlineSignal() {
  const store = deadlineAls.getStore();
  return store ? store.signal : null;
}

export function assertWithinDeadline() {
  const store = deadlineAls.getStore();
  if (store && store.signal && store.signal.aborted) {
    throw new DeadlineExceededError(store.budgetMs);
  }
}

export async function withDeadline(work, budgetMs, onTimeout) {
  const budget = Number(budgetMs);
  if (!Number.isFinite(budget) || budget <= 0) {
    return typeof work === "function" ? work(null) : work;
  }
  const controller = new AbortController();
  let timer = null;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      controller.abort(new DeadlineExceededError(budget));
      resolve({ __deadline: true });
    }, budget);
  });
  const workPromise =
    typeof work === "function"
      ? Promise.resolve().then(() => deadlineAls.run({ signal: controller.signal, budgetMs: budget }, () => work(controller.signal)))
      : Promise.resolve(work);
  try {
    const raced = await Promise.race([
      workPromise.then((value) => ({ __deadline: false, value })),
      timeout,
    ]);
    if (raced && raced.__deadline) {
      // Suppress post-timeout DeadlineExceededError rejections from fenced background work.
      workPromise.catch(() => {});
      return onTimeout();
    }
    return raced.value;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
