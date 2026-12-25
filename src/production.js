/**
 * aziel-runtime 1.4.1 production gates — ready, token, rate-limit, TTL, receipt cap.
 * 1.5.0 / 1.6.0 / 1.6.1 / 1.6.2 / 1.6.3 / 1.6.4 / 1.6.5 / 1.6.6 / 1.6.7 / 1.6.8 / 1.6.9 / 1.6.10 / 1.6.11 / 1.6.12 / 1.6.13 / 1.6.14 / 1.6.15 / 1.7.0 keep these gates unchanged.
 * Session mutate keeps its isolate windows. F03 also covers FragGate HTTP + MCP
 * (distributed RATE Durable Object when bound; isolate otherwise).
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */

import { CODE_RATE_LIMIT } from "./request-limits.js";
import { edgeIpKey } from "./agent-ip.js";
import { routePath } from "./route-path.js";

export const RECEIPT_CAP = 64;
export const SESSION_TTL_MS = 6 * 60 * 60 * 1000;
export const RATE_WINDOW_MS = 60_000;
export const RATE_OPEN_PER_MIN = 20;
export const RATE_EXEC_PER_MIN = 60;
export const RATE_ANON_MUTATE_PER_MIN = 10;
export const RATE_FRAGGATE_CALL_PER_MIN = 240;
export const RATE_FRAGGATE_READ_PER_MIN = 360;
export const RATE_MCP_PER_MIN = 240;
/** Presence-only join/heartbeat/leave/broadcast. Not a login mesh. Tighter than FragGate. */
export const RATE_MESH_MUTATE_PER_MIN = 30;
/** Direct AKM HTTP. FragGate-wrapped memory still uses fraggate_call. */
export const RATE_MEMORY_MUTATE_PER_MIN = 60;
/** AGENT-SUBNET-1.0: GET /v1/mesh/agents (status), /directory, /challenge per client IP. */
export const RATE_AGENT_READ_PER_MIN = 60;
/** POST /v1/harness/diff. Read-only compare. Not a session mutate. */
export const RATE_HARNESS_DIFF_PER_MIN = 60;
/** Test and operator overrides cannot raise a bucket above this. Above it, the published default is used. */
export const RATE_OVERRIDE_MAX = 1_000_000;

export const TOKEN_HEADER = "X-Aziel-Runtime-Token";
export const VERSION_HEADER = "X-Aziel-Runtime-Version";
export const ROLE_HEADER = "X-Aziel-Runtime-Role";

/** Honest token / isolation note. Public read discovery stays open. Privileged routes fail closed. */
export const TOKEN_NOTE =
  "Public FragGate call stays open on the shared public-demo workspace (ephemeral, not isolated). " +
  "Public read discovery (catalog, health, skill, FragGate list/describe/verify, tools/list) stays open. " +
  "Privileged routes (session private state, tether push, lattice wrap) require a verified operator token in every configuration. " +
  "A missing RUNTIME_TOKEN fail-closes those routes. REQUIRE_TOKEN does not reopen them. " +
  "One RUNTIME_TOKEN is shared operator custody. Session principals are separate. " +
  "confirm:true is not authentication. A client-supplied owner or workspace_id is not authorization.";

export function authorityHeaders(version, role) {
  return {
    [VERSION_HEADER]: String(version),
    [ROLE_HEADER]: String(role),
  };
}

export function noStoreHeaders() {
  return {
    "Cache-Control": "no-store",
    "CDN-Cache-Control": "no-store",
  };
}

export function sessionExpiresAt(session) {
  if (!session || !session.opened_at) return null;
  const opened = Date.parse(session.opened_at);
  if (!Number.isFinite(opened)) return null;
  return new Date(opened + SESSION_TTL_MS).toISOString();
}

export function isSessionExpired(session, now = new Date()) {
  if (!session || !session.opened_at) return false;
  const opened = Date.parse(session.opened_at);
  if (!Number.isFinite(opened)) return false;
  const t = typeof now === "string" ? Date.parse(now) : now instanceof Date ? now.getTime() : Number(now);
  if (!Number.isFinite(t)) return false;
  return t - opened >= SESSION_TTL_MS;
}

export function receiptCapReached(session) {
  return ((session && session.receipts) || []).length >= RECEIPT_CAP;
}

export function tokenSecret(env) {
  const raw = env && env.RUNTIME_TOKEN;
  if (raw == null) return "";
  return String(raw).trim();
}

export function requireTokenFlag(env) {
  const v = env && env.REQUIRE_TOKEN;
  if (v === 1 || v === true) return true;
  const s = String(v == null ? "" : v)
    .trim()
    .toLowerCase();
  return s === "1" || s === "true" || s === "yes";
}

export function tokenConfigured(env) {
  return tokenSecret(env).length > 0;
}

export function tokenGateState(env) {
  const require_token = requireTokenFlag(env);
  const token_configured = tokenConfigured(env);
  return {
    require_token,
    token_configured,
    // /v1/ready stays a public read unless the operator asked the flag to prove the secret exists.
    ready_blocked: require_token && !token_configured,
    // Privileged routes fail closed whether or not REQUIRE_TOKEN is set.
    mutate_requires_token: true,
    mutate_blocked: !token_configured,
    privileged_fail_closed: true,
    // Public FragGate call is never gated by REQUIRE_TOKEN.
    fraggate_call_public: true,
  };
}

/**
 * authoritySnapshot.token. Privileged routes require the operator token in
 * every configuration, so the stamp does not flip back to optional when
 * REQUIRE_TOKEN is off. A missing RUNTIME_TOKEN still fail-closes ready
 * (503 token_not_configured) when that flag is on. Public reads stay open.
 */
export function authorityTokenLabel(_env) {
  return "required-on-privileged";
}

export function sessionBindingUp(env) {
  return Boolean(
    env &&
      env.SESSION &&
      (typeof env.SESSION.getByName === "function" || typeof env.SESSION.idFromName === "function"),
  );
}

export function evaluateReady(env) {
  const gate = tokenGateState(env);
  const session_binding = sessionBindingUp(env);
  if (!session_binding) {
    return {
      ok: false,
      status: 503,
      session_binding: false,
      require_token: gate.require_token,
      token_configured: gate.token_configured,
      mutate_requires_token: gate.mutate_requires_token,
      fraggate_call_public: true,
      token_note: TOKEN_NOTE,
      code: "session_binding_missing",
      error: "SESSION Durable Object binding missing",
      hint: "Deploy with [[durable_objects.bindings]] name=SESSION class_name=RuntimeSession (migration tag v1).",
    };
  }
  if (gate.ready_blocked) {
    return {
      ok: false,
      status: 503,
      session_binding: true,
      require_token: true,
      token_configured: false,
      mutate_requires_token: gate.mutate_requires_token,
      fraggate_call_public: true,
      token_note: TOKEN_NOTE,
      code: "token_not_configured",
      error: "REQUIRE_TOKEN=1 but RUNTIME_TOKEN secret is missing",
      hint: "npx wrangler secret put RUNTIME_TOKEN",
    };
  }
  return {
    ok: true,
    status: 200,
    session_binding: true,
    require_token: gate.require_token,
    token_configured: gate.token_configured,
    mutate_requires_token: gate.mutate_requires_token,
    fraggate_call_public: true,
    token_note: TOKEN_NOTE,
    code: null,
    error: null,
    hint: null,
  };
}

const TOKEN_QUERY_KEYS = Object.freeze([
  "token",
  "runtime_token",
  "RUNTIME_TOKEN",
  "aziel_runtime_token",
  "bearer",
  "access_token",
]);

/** Operator token is header-only. Query / fragment presentation is a leak attempt. */
export function tokenPresentedInQuery(request) {
  if (!request || !request.url) return false;
  try {
    const url = new URL(request.url);
    for (const key of TOKEN_QUERY_KEYS) {
      const v = url.searchParams.get(key);
      if (v != null && String(v).trim()) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Header-only operator token. Never reads query, body, or env from the URL.
 * Authorization: Bearer … or X-Aziel-Runtime-Token.
 */
export function extractRuntimeToken(request) {
  if (!request || !request.headers) return "";
  const named = request.headers.get(TOKEN_HEADER) || request.headers.get("x-aziel-runtime-token");
  if (named && String(named).trim()) return String(named).trim();
  const auth = request.headers.get("Authorization") || request.headers.get("authorization") || "";
  const m = String(auth).match(/^Bearer\s+(\S+)/i);
  return m ? m[1].trim() : "";
}

/** Constant-time string compare. Empty presented token never matches. */
export function timingSafeEqualString(a, b) {
  const left = String(a ?? "");
  const right = String(b ?? "");
  const enc = new TextEncoder();
  const lb = enc.encode(left);
  const rb = enc.encode(right);
  const len = Math.max(lb.length, rb.length, 1);
  const padL = new Uint8Array(len);
  const padR = new Uint8Array(len);
  padL.set(lb);
  padR.set(rb);
  let diff = lb.length ^ rb.length;
  for (let i = 0; i < len; i++) diff |= padL[i] ^ padR[i];
  return diff === 0 && left.length > 0 && right.length > 0;
}

function trimmedSecret(raw) {
  return raw == null ? "" : String(raw).trim();
}

/**
 * A probe id skips that one scope door. The setter lives in a test module
 * the worker entry does not import. Unset, every door stays closed.
 */
export function scopeMutantSkips(id) {
  if (process.env.AZIEL_SCOPE_PROBES !== "1") return false;
  const scopeMutant = globalThis[Symbol.for("aziel.scopeMutant")] || null;
  return scopeMutant != null && (scopeMutant === id || scopeMutant === "*");
}

/** Configured read or write scope secret. Not the operator token. */
export function configuredScopeToken(presented, env) {
  if (!presented) return false;
  const read = trimmedSecret(env && env.RUNTIME_READ_TOKEN);
  const write = trimmedSecret(env && env.RUNTIME_WRITE_TOKEN);
  if (read && timingSafeEqualString(presented, read)) return "read";
  if (write && timingSafeEqualString(presented, write)) return "write";
  return false;
}

export function sessionMutateAuth(request, env) {
  if (tokenPresentedInQuery(request)) {
    return {
      ok: false,
      status: 400,
      body: {
        ok: false,
        error: "operator token is header-only",
        code: "TOKEN-QUERY-REFUSED",
        hint: "Authorization: Bearer … or X-Aziel-Runtime-Token",
      },
    };
  }
  if (!tokenConfigured(env)) {
    const flagged = requireTokenFlag(env);
    return {
      ok: false,
      status: 503,
      class: "privileged",
      body: {
        ok: false,
        error: flagged
          ? "REQUIRE_TOKEN=1 but RUNTIME_TOKEN secret is missing"
          : "privileged route refused: RUNTIME_TOKEN is not configured",
        code: "token_not_configured",
        hint: "npx wrangler secret put RUNTIME_TOKEN",
        privileged_fail_closed: true,
      },
    };
  }
  const presented = extractRuntimeToken(request);
  if (!presented) {
    return {
      ok: false,
      status: 401,
      body: {
        ok: false,
        error: "runtime token required",
        code: "token_required",
        hint: "Authorization: Bearer … or X-Aziel-Runtime-Token",
      },
    };
  }
  if (!timingSafeEqualString(presented, tokenSecret(env))) {
    // Mutation probe only: widen this gate so the party/aer test fails.
    if (scopeMutantSkips("session-auth") && configuredScopeToken(presented, env)) {
      return { ok: true };
    }
    return {
      ok: false,
      status: 401,
      body: {
        ok: false,
        error: "runtime token mismatch",
        code: "token_mismatch",
      },
    };
  }
  return { ok: true, class: "privileged", auth: "runtime_token" };
}

export const AUTH_PUBLIC_READ = "public-read";
export const AUTH_PRIVILEGED = "privileged";

const SESSION_PRIVATE_READS = new Set(["status", "receipt", "receipts", "tip", "spec", "aer", "proof"]);

/**
 * Per-operation class. Privileged routes fail closed in authorizeOperation
 * regardless of REQUIRE_TOKEN. Public read discovery stays public-read.
 */
export function operationAuthClass(pathname, method) {
  const path = String(pathname || "");
  const verb = String(method || "GET").toUpperCase();
  if (path === "/v1/tether/push" && verb === "POST") return AUTH_PRIVILEGED;
  if (path === "/v1/lattice/wrap" && verb === "POST") return AUTH_PRIVILEGED;
  if (isSessionMutatePath(path, verb)) return AUTH_PRIVILEGED;
  const sess = path.match(/^\/v1\/session\/(sess_[a-f0-9]{32})(?:\/([a-z]+))?$/i);
  if (sess) {
    const action = (sess[2] || "status").toLowerCase();
    if (verb === "GET" && SESSION_PRIVATE_READS.has(action)) return AUTH_PRIVILEGED;
    if (verb === "POST") return AUTH_PRIVILEGED;
  }
  return AUTH_PUBLIC_READ;
}

export function authorizeOperation(request, env) {
  let pathname = "";
  let method = "GET";
  try {
    pathname = new URL(request.url).pathname;
    method = request.method || "GET";
  } catch {
    pathname = "";
  }
  const klass = operationAuthClass(pathname, method);
  if (klass === AUTH_PUBLIC_READ) return { ok: true, class: klass };
  const auth = sessionMutateAuth(request, env);
  return { ...auth, class: klass };
}

/**
 * LEG-CLIENT-IP-1.0. AZ-OS and AZInterface proxy callers to this runtime over a service binding. A binding
 * request carries no CF-Connecting-IP (Cloudflare sets that header only on public ingress, and the legs
 * never forward it), so a leg names its caller in X-Azrt-Client-IP. That header is trusted only when the
 * request came over the binding (no CF-Connecting-IP). On public ingress it is stripped at the edge of
 * the fetch handler (stripLegClientIpOnPublicIngress) and ignored here, so a public caller cannot pick
 * its own rate-limit bucket.
 */
export const LEG_CLIENT_IP_HEADER = "X-Azrt-Client-IP";

export function isIpLiteral(value) {
  const v = String(value || "").trim();
  if (!v || v.length > 45) return false;
  if (/^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(v)) return true;
  return /^[0-9a-fA-F:.]+$/.test(v) && v.includes(":") && (v.match(/::/g) || []).length <= 1;
}

export function viaServiceBinding(request) {
  const cf = request && request.headers ? request.headers.get("CF-Connecting-IP") : null;
  return !(cf && cf.trim());
}

/** Public ingress (CF-Connecting-IP present): drop X-Azrt-Client-IP so nothing downstream can see it. */
export function stripLegClientIpOnPublicIngress(request) {
  if (!request || !request.headers || !request.headers.has(LEG_CLIENT_IP_HEADER)) return request;
  if (viaServiceBinding(request)) return request;
  const headers = new Headers(request.headers);
  headers.delete(LEG_CLIENT_IP_HEADER);
  return new Request(request, { headers });
}

export function clientIp(request) {
  if (!request || !request.headers) return "local";
  const cf = request.headers.get("CF-Connecting-IP") || request.headers.get("cf-connecting-ip");
  if (cf && cf.trim()) return cf.trim();
  // Over the service binding only (no CF-Connecting-IP): the leg's caller, when it is an IP literal.
  const leg = request.headers.get(LEG_CLIENT_IP_HEADER);
  if (leg && isIpLiteral(leg)) return leg.trim();
  // AGENT-SUBNET-1.0 (additive): a peer (AZ-OS / azinterface) over the service binding has no
  // cf-connecting-ip and forwards its own visitor's hashed IP, so limiters key per visitor, not "local".
  // Trust boundary (AZBot N7): Cloudflare sets cf-connecting-ip on every public request, so its absence
  // means a Worker service binding. Any Worker on this account bound to the runtime could rotate this
  // header and so rotate its own buckets; only AZ-OS and azinterface are bound today.
  // Trusted ingress is CF-Connecting-IP (and the service-binding leg header above).
  // X-Forwarded-For is not a quota identity. A spoofed value must not move the bucket.
  const vh = String(request.headers.get("x-azrt-visitor-ip-h") || "");
  if (/^[a-f0-9]{16,64}$/.test(vh)) return "vh:" + vh.slice(0, 32);
  return "local";
}

/**
 * R5 (LOCKSTEP hardening): rate-limit key for a client IP. IPv6 callers are keyed by their /64 (one customer
 * site usually holds a whole /64, so per-address keys let one caller rotate through 2^64 buckets).
 * IPv4 (and IPv4-mapped IPv6) keep the full address. Anything else is returned unchanged.
 */
export function expandIpv6(v) {
  let s = String(v || "").trim().toLowerCase();
  if (!s.includes(":")) return null;
  s = s.replace(/^\[|\]$/g, "").split("%")[0];
  let tail = [];
  const m4 = s.match(/^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (m4) {
    const o = m4[2].split(".").map(Number);
    if (o.some((x) => x > 255)) return null;
    tail = [((o[0] << 8) | o[1]).toString(16), ((o[2] << 8) | o[3]).toString(16)];
    s = m4[1].endsWith("::") ? m4[1] : m4[1].slice(0, -1);
  }
  const parts = s.split("::");
  if (parts.length > 2) return null;
  const head = parts[0] ? parts[0].split(":") : [];
  const rest = parts.length === 2 && parts[1] ? parts[1].split(":") : [];
  const fill = 8 - head.length - rest.length - tail.length;
  if (parts.length === 1 && fill !== 0) return null;
  if (fill < 0) return null;
  const groups = [...head, ...Array(parts.length === 2 ? fill : 0).fill("0"), ...rest, ...tail];
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.map((g) => g.padStart(4, "0"));
}

export function rateKeyOf(ip) {
  const g = expandIpv6(ip);
  if (!g) return String(ip == null ? "local" : ip);
  // IPv4-mapped (::ffff:a.b.c.d): key on the IPv4 address.
  if (g.slice(0, 5).every((x) => x === "0000") && g[5] === "ffff") {
    const a = parseInt(g[6], 16), b = parseInt(g[7], 16);
    return [a >> 8, a & 255, b >> 8, b & 255].join(".");
  }
  return g.slice(0, 4).join(":") + "::/64";
}

function rateStore(env) {
  if (!env || typeof env !== "object") {
    throw new Error("rate limiter requires env object");
  }
  if (!env.__aziel_rate) {
    env.__aziel_rate = {
      open: new Map(),
      exec: new Map(),
      anon_mutate: new Map(),
      fraggate_call: new Map(),
      fraggate_read: new Map(),
      mcp: new Map(),
      mesh_mutate: new Map(),
      memory_mutate: new Map(),
      agent_read: new Map(),
      harness_diff: new Map(),
    };
  }
  return env.__aziel_rate;
}

export function rateLimitForKind(env, kind) {
  const bag = env && env.__aziel_rate_limits && typeof env.__aziel_rate_limits === "object" ? env.__aziel_rate_limits : {};
  const pick = (key, fallback) => {
    const n = Number(bag[key]);
    if (!Number.isFinite(n) || n < 1 || n > RATE_OVERRIDE_MAX) return fallback;
    return Math.floor(n);
  };
  if (kind === "open") return pick("open", RATE_OPEN_PER_MIN);
  if (kind === "exec") return pick("exec", RATE_EXEC_PER_MIN);
  if (kind === "anon_mutate") return pick("anon_mutate", RATE_ANON_MUTATE_PER_MIN);
  if (kind === "fraggate_call") return pick("fraggate_call", RATE_FRAGGATE_CALL_PER_MIN);
  if (kind === "fraggate_read") return pick("fraggate_read", RATE_FRAGGATE_READ_PER_MIN);
  if (kind === "mcp") return pick("mcp", RATE_MCP_PER_MIN);
  if (kind === "mesh_mutate") return pick("mesh_mutate", RATE_MESH_MUTATE_PER_MIN);
  if (kind === "memory_mutate") return pick("memory_mutate", RATE_MEMORY_MUTATE_PER_MIN);
  if (kind === "agent_read") return pick("agent_read", RATE_AGENT_READ_PER_MIN);
  if (kind === "harness_diff") return pick("harness_diff", RATE_HARNESS_DIFF_PER_MIN);
  return 0;
}

export function takeRateSlot(env, bucket, key, limit, now = Date.now()) {
  const store = rateStore(env);
  if (!store[bucket]) store[bucket] = new Map();
  const map = store[bucket];
  const t = typeof now === "number" ? now : Date.now();
  const times = (map.get(key) || []).filter((ts) => t - ts < RATE_WINDOW_MS);
  if (times.length >= limit) {
    const oldest = times[0];
    const retryAfter = Math.max(1, Math.ceil((RATE_WINDOW_MS - (t - oldest)) / 1000));
    return {
      ok: false,
      limit,
      remaining: 0,
      count: times.length,
      retry_after: retryAfter,
      window_seconds: Math.round(RATE_WINDOW_MS / 1000),
      enforcement: "isolate",
    };
  }
  times.push(t);
  map.set(key, times);
  return {
    ok: true,
    limit,
    remaining: limit - times.length,
    count: times.length,
    retry_after: 0,
    window_seconds: Math.round(RATE_WINDOW_MS / 1000),
    enforcement: "isolate",
  };
}

const RATE_SCOPES = {
  open: "session_open",
  exec: "session_exec",
  anon_mutate: "anon_mutate",
  fraggate_call: "fraggate_call",
  fraggate_read: "fraggate_read",
  mcp: "mcp",
  mesh_mutate: "mesh_mutate",
  memory_mutate: "memory_mutate",
  agent_read: "agent_read",
  harness_diff: "harness_diff",
};

/**
 * Rate-limit identity.
 * CF-Connecting-IP, when it is an IP literal, is the key. Forwarded headers
 * do not move that bucket.
 * When CF-Connecting-IP is absent, the only extra key is X-Azrt-Client-IP
 * and only if it is an IP literal. Public ingress strips that header before
 * this runs. X-Forwarded-For and x-azrt-visitor-ip-h are not rate keys.
 * This does not prove that a deployed Cloudflare edge overwrites a
 * client-supplied CF-Connecting-IP. The counter is per isolate unless RATE
 * is bound.
 */
export function rateIngress(request) {
  const headers = request && request.headers;
  const cf = headers && (headers.get("CF-Connecting-IP") || headers.get("cf-connecting-ip"));
  const present = cf && String(cf).trim();
  if (present && isIpLiteral(present)) {
    return { ip: String(present).trim(), source: "cf-connecting-ip" };
  }
  if (!present) {
    const leg = headers && (headers.get(LEG_CLIENT_IP_HEADER) || headers.get("x-azrt-client-ip"));
    if (leg && isIpLiteral(leg)) return { ip: String(leg).trim(), source: "leg-client-ip" };
  }
  return {
    ip: "ingress-unidentified",
    source: present ? "cf-connecting-ip-unparsed" : "no-platform-client-ip",
  };
}

export function ingressLimitFields(request) {
  const row = rateIngress(request);
  return {
    ingress_source: row.source,
    forwarded_headers_trusted: false,
    cf_overwrite_proven: false,
    global_quota: false,
  };
}

/** Agent-subnet kinds key the visitor's IPv6 /64 (and the IPv4 inside ::ffff:), AZBot round 3. */
const IP64_KINDS = new Set(["mesh_mutate", "agent_read"]);
export function limiterIp(request, kind) {
  const ip = rateIngress(request).ip;
  return IP64_KINDS.has(kind) ? edgeIpKey(ip) : ip;
}

export function rateLimitDecision(env, request, kind, now = Date.now()) {
  const ip = limiterIp(request, kind);
  const limit = rateLimitForKind(env, kind);
  if (limit >= 1 && RATE_SCOPES[kind]) {
    const slot = takeRateSlot(env, kind, rateKeyOf(ip), limit, now);
    return {
      ...slot,
      scope: RATE_SCOPES[kind],
      ip,
      rate_key: rateKeyOf(ip),
      enforcement: slot.enforcement || "isolate",
      shared_across_isolates: false,
      ...ingressLimitFields(request),
    };
  }
  return { ok: true, scope: kind, ip, limit: 0, remaining: 0, count: 0, retry_after: 0, window_seconds: 60, enforcement: "isolate" };
}

export function rateLimitFailBody(decision) {
  const degraded = Boolean(decision && decision.code === "RATE-DEGRADED");
  const body = {
    ok: false,
    error: degraded ? "quota degraded; privileged write refused" : "rate limit exceeded",
    code: degraded ? "RATE-DEGRADED" : CODE_RATE_LIMIT,
    scope: decision.scope,
    limit: decision.limit,
    window_seconds: decision.window_seconds,
    retry_after: decision.retry_after,
    enforcement: (decision && decision.enforcement) || "isolate",
  };
  if (degraded) {
    body.degraded = true;
    body.degradation_explicit = true;
  }
  return body;
}

export function rateLimitFailHeaders(decision) {
  return {
    "Retry-After": String(decision.retry_after || 1),
    "X-RateLimit-Limit": String(decision.limit),
    "X-RateLimit-Remaining": "0",
  };
}

export function isSessionMutatePath(pathname, method) {
  const path = routePath(pathname);
  const m = String(method || "").toUpperCase();
  if (path === "/v1/session/open" && m === "POST") return true;
  const hit = path.match(/^\/v1\/session\/sess_[a-f0-9]{32}\/(policy|exec|close|pause|resume|stale|revoke|stop|change|audit|party|counterparty|probe|aer|verify)$/i);
  return Boolean(hit && m === "POST");
}

export function copyTokenHeaders(fromRequest, headers = {}) {
  const out = { ...headers };
  if (!fromRequest || !fromRequest.headers) return out;
  const named = fromRequest.headers.get(TOKEN_HEADER) || fromRequest.headers.get("x-aziel-runtime-token");
  if (named) out[TOKEN_HEADER] = named;
  const auth = fromRequest.headers.get("Authorization") || fromRequest.headers.get("authorization");
  if (auth) out.Authorization = auth;
  return out;
}
