/**
 * RIB-073 / AZRT-MCP-PIN-1.0 — pinned MCP server hash (idea from @f1tym1).
 *
 * Extends RIB-039 (src/server-provenance.js). That stamp records server_path and a
 * server hash and flags drift when a receipt is verified. This module fails closed
 * before dispatch when a call names an MCP server.
 *
 * The check is opt-in: a call that does not name a server is not checked. It
 * observes this process only. It does not read a remote server's bytes. It is not
 * a claim that every MCP server on a network is blocked.
 *
 * Hash, not a bundle digest:
 * - stdio: sha256 of the startup entry file only (the resolved launcher). Imported
 *   modules are not in that hash.
 * - worker: sha256 of the deploy identity (version_id + git_sha). Not the bundle bytes.
 *
 * The registry and these receipts are process-local. They are not a durable store.
 * A new isolate starts empty. Not LIVE. Not an AZBot CLEAR.
 * Cap-7 is not ICANN. Paid satellite stays HELD. No key is minted here.
 * Receipts are in-memory and hash-linked.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { canonicalize, sha256Hex, ZERO_HASH } from "./session-core.js";
import { serverProvenance } from "./server-provenance.js";
import { GITHUB_VERSION } from "./version-log.js";
import { extractRuntimeToken, sessionMutateAuth, timingSafeEqualString, tokenPresentedInQuery, tokenSecret } from "./production.js";

export const MCP_PIN_SPEC = "AZRT-MCP-PIN-1.0";
/** The check runs. This is not an AZBot CLEAR and not a LIVE law. */
export const MCP_PIN_LIVE = false;
/**
 * Public identity label written on pin receipts.
 * This is a label, not a key and not a credential.
 */
export const MCP_PIN_OPERATOR_LABEL = "Aziel Eliab";
/** In-memory window. An uncapped list of 50,000 refusals was about 23 MB. */
export const MCP_PIN_RECEIPT_CAP = 64;

const HEX64 = /^[0-9a-f]{64}$/;
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:/#@-]{0,159}$/;
const VER_RE = /^[A-Za-z0-9._:+-]{1,64}$/;
const KEY_SLOT = Object.freeze({
  mcpserver: "mcp_server",
  serverid: "server_id",
});

const registry = new Map();
const kept = [];
const refusals = [];
let receiptSeq = 0;
let evicted = 0;
let sealQueue = Promise.resolve();

export function resetMcpPinState() {
  registry.clear();
  kept.length = 0;
  refusals.length = 0;
  receiptSeq = 0;
  evicted = 0;
  sealQueue = Promise.resolve();
}

/** Key spelling: case, space, dot, `_`, and `-` do not matter. The value stays case-sensitive. */
export function normalizeServerKey(key) {
  return String(key == null ? "" : key).replace(/[\s._-]/g, "").toLowerCase();
}

export function cleanServerId(raw) {
  if (typeof raw !== "string") return null;
  const id = raw.trim();
  if (!ID_RE.test(id) || id.includes("..")) return null;
  return id;
}

function readServerNames(src) {
  const found = {};
  if (!src || typeof src !== "object" || Array.isArray(src)) return found;
  for (const [key, value] of Object.entries(src)) {
    const slot = KEY_SLOT[normalizeServerKey(key)];
    if (!slot || Object.prototype.hasOwnProperty.call(found, slot)) continue;
    found[slot] = value;
  }
  return found;
}

/**
 * A call names an MCP server when a normalized mcp_server or server_id key is present.
 * Both keys are read. Different values are a mismatch. Neither key means the call is not checked.
 */
export function namedMcpServer(src) {
  const names = readServerNames(src);
  const hasMcp = Object.prototype.hasOwnProperty.call(names, "mcp_server");
  const hasServer = Object.prototype.hasOwnProperty.call(names, "server_id");
  if (!hasMcp && !hasServer) return { present: false, id: null, mismatch: false };
  const mcpId = hasMcp ? cleanServerId(names.mcp_server) : null;
  const serverId = hasServer ? cleanServerId(names.server_id) : null;
  if (hasMcp && hasServer && String(names.mcp_server == null ? "" : names.mcp_server).trim() !== String(names.server_id == null ? "" : names.server_id).trim()) {
    return { present: true, id: null, mismatch: true, mcp_server: mcpId, server_id: serverId };
  }
  return { present: true, id: hasMcp ? mcpId : serverId, mismatch: false, mcp_server: mcpId, server_id: serverId };
}

/** Copy of the server-name keys, original spelling kept. */
export function serverNameFields(src) {
  const out = {};
  if (!src || typeof src !== "object" || Array.isArray(src)) return out;
  for (const [key, value] of Object.entries(src)) {
    if (!KEY_SLOT[normalizeServerKey(key)]) continue;
    out[key] = value;
  }
  return out;
}

/** Drop server-name keys so they are not engine payload. Normalized spellings included. */
export function stripServerMeta(src) {
  if (!src || typeof src !== "object" || Array.isArray(src)) return {};
  const out = {};
  for (const [key, value] of Object.entries(src)) {
    if (KEY_SLOT[normalizeServerKey(key)]) continue;
    out[key] = value;
  }
  return out;
}

export function mcpServerRegistry() {
  return [...registry.entries()]
    .map(([server_id, pin]) => ({
      server_id,
      pinned_version: pin.pinned_version,
      pinned_hash: pin.pinned_hash,
      pinned_identity: pin.pinned_identity,
    }))
    .sort((a, b) => (a.server_id < b.server_id ? -1 : a.server_id > b.server_id ? 1 : 0));
}

export function mcpPinReceipts() {
  return refusals.map((row) => ({ ...row }));
}

/** Re-pin receipts. Refusals do not evict this ring. */
export function mcpPinKeptReceipts() {
  return kept.map((row) => ({ ...row }));
}

export function mcpPinEvicted() {
  return evicted;
}

function cleanVersion(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return VER_RE.test(text) ? text : null;
}

function cleanHash(value) {
  if (typeof value !== "string") return null;
  const text = value.trim().toLowerCase();
  return HEX64.test(text) ? text : null;
}

/** Stable server identity. The tool suffix on a stdio path is not part of it. */
export function serverIdentityOf(obs) {
  if (!obs || typeof obs !== "object") return null;
  if (obs.kind === "stdio" && typeof obs.server_path === "string" && obs.server_path.startsWith("stdio://")) {
    const cut = obs.server_path.indexOf("#");
    return cut >= 0 ? obs.server_path.slice(0, cut) : obs.server_path;
  }
  if (obs.kind === "worker") return "worker://aziel-runtime";
  return null;
}

/**
 * Observation from a RIB-039 provenance object.
 * stdio hash: startup entry file only. Worker hash: deploy identity. Never guessed.
 */
export async function observationFromProvenance(prov) {
  const basis = prov && prov.server_basis && typeof prov.server_basis === "object" ? prov.server_basis : {};
  const kind = typeof basis.kind === "string" ? basis.kind : null;
  const server_path = prov && typeof prov.server_path === "string" ? prov.server_path : null;
  let hash = null;
  let version = null;
  let reason = prov && prov.server_reason ? String(prov.server_reason) : null;
  if (kind === "stdio") {
    hash = cleanHash(basis.module_sha256);
    version = cleanVersion(GITHUB_VERSION);
    if (!hash) reason = reason || "startup entry file hash unreadable";
  } else if (kind === "worker") {
    version = cleanVersion(basis.version_id);
    if (basis.version_id || basis.git_sha) {
      hash = await sha256Hex(canonicalize({
        spec: MCP_PIN_SPEC,
        kind: "deploy-identity",
        version_id: basis.version_id || null,
        git_sha: basis.git_sha || null,
      }));
    }
    if (!hash) reason = reason || "deploy identity unreadable";
  } else {
    reason = reason || "server hash unreadable";
  }
  const draft = { hash, version, reason, kind, server_path };
  return { ...draft, identity: serverIdentityOf(draft) };
}

/** Reuse RIB-039 serverProvenance. The pin hash is not the per-tool stamp. */
export async function observeRunningServer(opts = {}) {
  const prov = await serverProvenance({
    env: opts.env || null,
    tool: opts.tool || null,
    slug: opts.slug || null,
    engine_digest: opts.engine_digest || null,
    registry_digest: opts.registry_digest || null,
    upstream: opts.upstream || null,
    unreached: opts.unreached || null,
  });
  return observationFromProvenance(prov);
}

function fail(code, reason, expected, observed) {
  return {
    ok: false,
    code,
    reason,
    expected_hash: expected.hash,
    observed_hash: observed.hash,
    expected_version: expected.version,
    observed_version: observed.version,
    expected_identity: expected.identity,
    observed_identity: observed.identity,
  };
}

/**
 * Pure pin decision. The pin is bound to the named server identity, not only the hash.
 * Missing pin, unreadable hash, identity mismatch, and hash or version mismatch all fail closed.
 */
export function evaluateMcpPin(pin, observed) {
  const seen = {
    hash: cleanHash(observed && observed.hash),
    version: cleanVersion(observed && observed.version),
    identity: observed && typeof observed.identity === "string" && observed.identity ? observed.identity : null,
  };
  if (!pin || typeof pin.pinned_hash !== "string" || typeof pin.pinned_version !== "string" || typeof pin.pinned_identity !== "string") {
    return fail("MCP-PIN-ABSENT", "missing pin", { hash: null, version: null, identity: null }, seen);
  }
  const expected = {
    hash: cleanHash(pin.pinned_hash),
    version: cleanVersion(pin.pinned_version),
    identity: pin.pinned_identity,
  };
  if (!expected.hash || !expected.version || !expected.identity) {
    return fail("MCP-PIN-ABSENT", "missing pin", { hash: null, version: null, identity: null }, seen);
  }
  if (!seen.hash) {
    return fail("MCP-PIN-UNREADABLE", "unreadable hash", expected, seen);
  }
  if (seen.identity !== expected.identity || seen.hash !== expected.hash || seen.version !== expected.version) {
    return fail("MCP-PIN-MISMATCH", "server identity, hash, or version does not match the pin", expected, seen);
  }
  return { ok: true, code: null, reason: null };
}

function messageFor(code) {
  if (code === "MCP-PIN-MISMATCH") return "MCP server identity, hash, or version does not match the pin. Nothing ran.";
  if (code === "MCP-PIN-UNREADABLE") return "MCP server hash is unreadable. Nothing ran.";
  return "MCP server has no pin in this process. Nothing ran.";
}

function enqueueSeal(fn) {
  const run = sealQueue.then(fn, fn);
  sealQueue = run.then(
    () => {},
    () => {},
  );
  return run;
}

async function writeReceipt(eventBody) {
  const src = eventBody && typeof eventBody === "object" ? { ...eventBody } : {};
  const authenticated = src.authenticated === true;
  delete src.authenticated;
  delete src.operator_label;
  delete src.operator;
  const ring = src.event === "repin" ? kept : refusals;
  receiptSeq += 1;
  const prev = ring.length ? ring[ring.length - 1].hash : ZERO_HASH;
  const body = {
    spec: MCP_PIN_SPEC,
    seq: receiptSeq,
    prev,
    in_memory: true,
    hash_linked: true,
    live: MCP_PIN_LIVE,
    ...(authenticated ? { operator_label: MCP_PIN_OPERATOR_LABEL } : {}),
    ...src,
  };
  const hash = await sha256Hex(canonicalize(body));
  const receipt = { ...body, hash };
  ring.push(receipt);
  if (ring.length > MCP_PIN_RECEIPT_CAP) {
    const drop = ring.length - MCP_PIN_RECEIPT_CAP;
    ring.splice(0, drop);
    evicted += drop;
  }
  return { ...receipt };
}

/** Serialized. seq and prev are read inside the lock, after the previous write finishes. */
async function sealReceipt(eventBody) {
  return enqueueSeal(() => writeReceipt(eventBody));
}

export async function verifyMcpPinReceipts(rows = refusals) {
  const errors = [];
  const list = Array.isArray(rows) ? rows : [];
  const unproven = list.length === 0 && evicted > 0;
  const headCut = list.length > 0 && list[0].prev !== ZERO_HASH;
  if (unproven || headCut) {
    errors.push({ seq: list.length ? list[0].seq : null, code: "MCP-PIN-TRUNCATED", evicted, unproven });
  }
  let prev = list.length ? list[0].prev : ZERO_HASH;
  for (const rec of list) {
    if (!rec || typeof rec !== "object") {
      errors.push({ seq: null, code: "MCP-PIN-HASH-MISS" });
      break;
    }
    if (rec.sealed === true) {
      errors.push({ seq: rec.seq, code: "MCP-PIN-SEAL-OVERCLAIM" });
      break;
    }
    if (rec.prev !== prev) {
      errors.push({ seq: rec.seq, code: "MCP-PIN-BROKEN-PREV", expected: prev, got: rec.prev });
      break;
    }
    const { hash, ...body } = rec;
    let again = null;
    try {
      again = await sha256Hex(canonicalize(body));
    } catch {
      again = null;
    }
    if (!again || again !== hash) {
      errors.push({ seq: rec.seq, code: "MCP-PIN-HASH-MISS" });
      break;
    }
    prev = hash;
  }
  return {
    spec: MCP_PIN_SPEC,
    ok: errors.length === 0,
    live: MCP_PIN_LIVE,
    in_memory: true,
    hash_linked: !unproven && errors.every((row) => row.code === "MCP-PIN-TRUNCATED"),
    truncated: headCut || unproven,
    unproven,
    evicted,
    durable: false,
    cap: MCP_PIN_RECEIPT_CAP,
    errors,
    n: list.length,
  };
}

/**
 * Explicit operator re-pin for this process only. confirm true is required.
 * A caller-supplied operator name is ignored. The stored identity is the server id.
 * This does not survive a new isolate. Not LIVE.
 */
/**
 * Header-only operator token, same compare as other operator writes.
 * Anonymous, a bad token, a query token, or a missing secret all fail closed.
 * This does not mint a key.
 */
export function operatorPinAuth(request, env) {
  if (tokenPresentedInQuery(request)) {
    return { ok: false, status: 400, code: "TOKEN-QUERY-REFUSED", written: false };
  }
  const auth = sessionMutateAuth(request, env);
  if (!auth.ok) {
    return {
      ok: false,
      status: auth.status || 401,
      code: auth.body && auth.body.code ? auth.body.code : "token_required",
      written: false,
    };
  }
  const presented = extractRuntimeToken(request);
  const secret = tokenSecret(env);
  if (!presented || !secret || !timingSafeEqualString(presented, secret)) {
    return { ok: false, status: 401, code: presented ? "token_mismatch" : "token_required", written: false };
  }
  return { ok: true, status: 200, code: null };
}

export async function commitOperatorRepin(request, env, fields) {
  const auth = operatorPinAuth(request, env);
  if (!auth.ok) {
    return {
      ok: false,
      written: false,
      durable: false,
      in_memory: true,
      live: MCP_PIN_LIVE,
      code: auth.code,
      status: auth.status,
      receipt: null,
      executed: false,
      message: "Re-pin needs the operator token in a header. Nothing was written.",
    };
  }
  const named = namedMcpServer(fields || {});
  return repinServer({
    server_id: named.id || (fields && (fields.server_id || fields.mcp_server)),
    pinned_version: fields && fields.pinned_version,
    pinned_hash: fields && fields.pinned_hash,
    confirm: true,
    authenticated: true,
  });
}

export async function repinServer({ server_id, pinned_version, pinned_hash, confirm, authenticated = false } = {}) {
  if (confirm !== true) {
    return {
      ok: false,
      written: false,
      durable: false,
      in_memory: true,
      live: MCP_PIN_LIVE,
      code: "MCP-PIN-CONFIRM",
      spec: MCP_PIN_SPEC,
      message: "Re-pin is an explicit operator action. Pass confirm true. Nothing was written.",
    };
  }
  const id = cleanServerId(server_id);
  const version = cleanVersion(pinned_version);
  const hash = cleanHash(pinned_hash);
  if (!id || !version || !hash) {
    return {
      ok: false,
      written: false,
      durable: false,
      in_memory: true,
      live: MCP_PIN_LIVE,
      code: "MCP-PIN-INVALID",
      spec: MCP_PIN_SPEC,
      message: "Re-pin needs a server id, a pinned_version, and a 64-hex pinned_hash. A short hash is not stored. Nothing was written.",
    };
  }
  const prev = registry.get(id) || null;
  const receipt = await sealReceipt({
    event: "repin",
    code: "MCP-PIN-REPIN",
    server_id: id,
    pinned_version: version,
    pinned_hash: hash,
    pinned_identity: id,
    prev_pinned_version: prev ? prev.pinned_version : null,
    prev_pinned_hash: prev ? prev.pinned_hash : null,
    executed: false,
    authenticated: authenticated === true,
  });
  registry.set(id, { pinned_version: version, pinned_hash: hash, pinned_identity: id });
  return {
    ok: true,
    written: true,
    durable: false,
    in_memory: true,
    live: MCP_PIN_LIVE,
    code: "MCP-PIN-REPIN",
    spec: MCP_PIN_SPEC,
    server_id: id,
    pinned_version: version,
    pinned_hash: hash,
    pinned_identity: id,
    receipt,
    message: "Operator re-pinned this MCP server in this process. The receipt is in-memory and hash-linked. It is not a durable store and it is not LIVE.",
  };
}

export async function guardMcpPin({ server_id, observed, name_mismatch = null } = {}) {
  if (name_mismatch && name_mismatch.mismatch) {
    const refusal_receipt = await sealReceipt({
      event: "refusal",
      code: "MCP-PIN-MISMATCH",
      server_id: null,
      mcp_server: name_mismatch.mcp_server || null,
      server_id_value: name_mismatch.server_id || null,
      expected_hash: null,
      observed_hash: null,
      expected_version: null,
      observed_version: null,
      expected_identity: name_mismatch.mcp_server || null,
      observed_identity: name_mismatch.server_id || null,
      executed: false,
      reason: "mcp_server and server_id name different servers",
    });
    return {
      ok: false,
      spec: MCP_PIN_SPEC,
      live: MCP_PIN_LIVE,
      code: "MCP-PIN-MISMATCH",
      server_id: null,
      message: "mcp_server and server_id disagree. Nothing ran.",
      expected_hash: null,
      observed_hash: null,
      expected_version: null,
      observed_version: null,
      expected_identity: name_mismatch.mcp_server || null,
      observed_identity: name_mismatch.server_id || null,
      executed: false,
      written: false,
      refusal_receipt,
    };
  }
  const id = cleanServerId(server_id);
  const pin = id ? registry.get(id) || null : null;
  const verdict = evaluateMcpPin(pin, observed);
  if (verdict.ok) return { ok: true, spec: MCP_PIN_SPEC, live: MCP_PIN_LIVE, server_id: id, code: null };
  const refusal_receipt = await sealReceipt({
    event: "refusal",
    code: verdict.code,
    server_id: id,
    expected_hash: verdict.expected_hash,
    observed_hash: verdict.observed_hash,
    expected_version: verdict.expected_version,
    observed_version: verdict.observed_version,
    expected_identity: verdict.expected_identity,
    observed_identity: verdict.observed_identity,
    executed: false,
    reason: verdict.reason,
  });
  return {
    ok: false,
    spec: MCP_PIN_SPEC,
    live: MCP_PIN_LIVE,
    code: verdict.code,
    server_id: id,
    message: messageFor(verdict.code),
    expected_hash: verdict.expected_hash,
    observed_hash: verdict.observed_hash,
    expected_version: verdict.expected_version,
    observed_version: verdict.observed_version,
    expected_identity: verdict.expected_identity,
    observed_identity: verdict.observed_identity,
    executed: false,
    written: false,
    refusal_receipt,
  };
}

/**
 * Run dispatch only when the named server's pin matches this process.
 * A match returns dispatch() unchanged. A refusal returns before dispatch.
 */
export async function callPinnedServer({ server_id, observed, dispatch } = {}) {
  const gate = await guardMcpPin({ server_id, observed });
  if (!gate.ok) return gate;
  return dispatch();
}

/**
 * Shared choke point for every door that can name an MCP server.
 * No name: dispatch runs unchanged. A name: the pin is checked first.
 */
export async function runNamedDoor({ src, env = null, tool = null, slug = null, registry_digest = null, dispatch } = {}) {
  const named = namedMcpServer(src);
  if (!named.present) return dispatch();
  if (named.mismatch) return guardMcpPin({ name_mismatch: named });
  const observed = await observeRunningServer({ env, tool, slug, registry_digest });
  return callPinnedServer({ server_id: named.id || "", observed, dispatch });
}

/** Compact copy safe to bind onto a session receipt. */
export function compactPinReceipt(gate) {
  const row = gate && gate.refusal_receipt;
  if (!row || typeof row.hash !== "string") return null;
  return {
    spec: MCP_PIN_SPEC,
    hash: row.hash,
    prev: row.prev,
    seq: row.seq,
    code: row.code,
    server_id: row.server_id ?? null,
    expected_hash: row.expected_hash ?? null,
    observed_hash: row.observed_hash ?? null,
    expected_identity: row.expected_identity ?? null,
    observed_identity: row.observed_identity ?? null,
    in_memory: true,
    hash_linked: true,
    live: false,
    durable: false,
  };
}
