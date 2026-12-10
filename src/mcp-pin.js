/**
 * RIB-073 / AZRT-MCP-PIN-1.0 — pinned MCP server hash (idea from @f1tym1).
 *
 * Extends RIB-039 (src/server-provenance.js). That stamp records server_path and the
 * binary hash and flags drift when a receipt is verified. This module fails closed
 * before dispatch: a registered MCP server call runs only when the observed hash and
 * version match the pin. A missing pin or an unreadable hash refuses too.
 *
 * Re-pin is an explicit operator action (confirm true). It is hash-linked and sealed.
 * The check runs. It is not an AZBot CLEAR and it is not a LIVE law.
 * Cap-7 is not ICANN. Paid satellite stays HELD. No key is minted here.
 * Receipts are hash-linked and sealed.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { canonicalize, sha256Hex, ZERO_HASH } from "./session-core.js";
import { serverProvenance } from "./server-provenance.js";
import { GITHUB_VERSION } from "./version-log.js";

export const MCP_PIN_SPEC = "AZRT-MCP-PIN-1.0";
/** The check runs. This is not an AZBot CLEAR and not a LIVE law. */
export const MCP_PIN_LIVE = false;
export const MCP_PIN_OPERATOR = "Aziel Eliab";

const HEX64 = /^[0-9a-f]{64}$/;
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:/#@-]{0,159}$/;
const VER_RE = /^[A-Za-z0-9._:+-]{1,64}$/;

const registry = new Map();
const receipts = [];

export function resetMcpPinState() {
  registry.clear();
  receipts.length = 0;
}

export function cleanServerId(raw) {
  if (typeof raw !== "string") return null;
  const id = raw.trim();
  if (!ID_RE.test(id) || id.includes("..")) return null;
  return id;
}

/** Top-level mcp_server or server_id. Absent means this call does not name an MCP server. */
export function namedMcpServer(src) {
  if (!src || typeof src !== "object") return { present: false, id: null };
  const hasMcp = Object.prototype.hasOwnProperty.call(src, "mcp_server");
  const hasServer = Object.prototype.hasOwnProperty.call(src, "server_id");
  if (!hasMcp && !hasServer) return { present: false, id: null };
  const raw = src.mcp_server != null ? src.mcp_server : src.server_id;
  return { present: true, id: cleanServerId(raw) };
}

export function mcpServerRegistry() {
  return [...registry.entries()]
    .map(([server_id, pin]) => ({
      server_id,
      pinned_version: pin.pinned_version,
      pinned_hash: pin.pinned_hash,
    }))
    .sort((a, b) => (a.server_id < b.server_id ? -1 : a.server_id > b.server_id ? 1 : 0));
}

export function mcpPinReceipts() {
  return receipts.map((row) => ({ ...row }));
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

/**
 * Binary observation from a RIB-039 provenance object.
 * stdio: module file sha256 (the binary) and the package version.
 * worker: sha256 of the deploy identity (version_id + git_sha), version is version_id.
 * upstream / unreached / missing identity: hash null (unreadable). Never guessed.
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
    if (!hash) reason = reason || "local module hash unreadable";
  } else if (kind === "worker") {
    version = cleanVersion(basis.version_id);
    if (basis.version_id || basis.git_sha) {
      hash = await sha256Hex(canonicalize({
        spec: MCP_PIN_SPEC,
        kind: "worker-binary",
        version_id: basis.version_id || null,
        git_sha: basis.git_sha || null,
      }));
    }
    if (!hash) reason = reason || "deploy identity unreadable";
  } else {
    reason = reason || "server hash unreadable";
  }
  return { hash, version, reason, kind, server_path };
}

/** Reuse RIB-039 serverProvenance. The pin hash is the binary, not the per-tool stamp. */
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
  };
}

/**
 * Pure pin decision. Missing pin, unreadable hash, and hash or version mismatch all fail closed.
 * A match is the only ok result.
 */
export function evaluateMcpPin(pin, observed) {
  const seen = {
    hash: cleanHash(observed && observed.hash),
    version: cleanVersion(observed && observed.version),
  };
  if (!pin || typeof pin.pinned_hash !== "string" || typeof pin.pinned_version !== "string") {
    return fail("MCP-PIN-ABSENT", "missing pin", { hash: null, version: null }, seen);
  }
  const expected = { hash: cleanHash(pin.pinned_hash), version: cleanVersion(pin.pinned_version) };
  if (!expected.hash || !expected.version) {
    return fail("MCP-PIN-ABSENT", "missing pin", { hash: null, version: null }, seen);
  }
  if (!seen.hash) {
    return fail("MCP-PIN-UNREADABLE", "unreadable hash", expected, seen);
  }
  if (seen.hash !== expected.hash || seen.version !== expected.version) {
    return fail("MCP-PIN-MISMATCH", "hash or version mismatch", expected, seen);
  }
  return { ok: true, code: null, reason: null };
}

function messageFor(code) {
  if (code === "MCP-PIN-MISMATCH") return "MCP server hash or version does not match the pin. Nothing ran.";
  if (code === "MCP-PIN-UNREADABLE") return "MCP server hash is unreadable. Nothing ran.";
  return "MCP server has no pin. Nothing ran.";
}

async function sealReceipt(eventBody) {
  const prev = receipts.length ? receipts[receipts.length - 1].hash : ZERO_HASH;
  const body = {
    spec: MCP_PIN_SPEC,
    seq: receipts.length + 1,
    prev,
    sealed: true,
    live: MCP_PIN_LIVE,
    operator: MCP_PIN_OPERATOR,
    ...eventBody,
  };
  const hash = await sha256Hex(canonicalize(body));
  const receipt = { ...body, hash };
  receipts.push(receipt);
  return { ...receipt };
}

export async function verifyMcpPinReceipts(rows = receipts) {
  const errors = [];
  let prev = ZERO_HASH;
  const list = Array.isArray(rows) ? rows : [];
  for (const rec of list) {
    if (!rec || rec.sealed !== true) {
      errors.push({ seq: rec && rec.seq, code: "MCP-PIN-UNSEALED" });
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
    sealed: errors.length === 0,
    errors,
    n: list.length,
  };
}

/**
 * Explicit operator re-pin. confirm true is required. A caller-supplied operator name is ignored.
 * The new pin is stored only after the receipt is sealed.
 */
export async function repinServer({ server_id, pinned_version, pinned_hash, confirm } = {}) {
  if (confirm !== true) {
    return {
      ok: false,
      written: false,
      code: "MCP-PIN-CONFIRM",
      spec: MCP_PIN_SPEC,
      live: MCP_PIN_LIVE,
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
      code: "MCP-PIN-INVALID",
      spec: MCP_PIN_SPEC,
      live: MCP_PIN_LIVE,
      message: "Re-pin needs a server id, a pinned_version, and a 64-hex pinned_hash. Nothing was written.",
    };
  }
  const prev = registry.get(id) || null;
  const receipt = await sealReceipt({
    event: "repin",
    code: "MCP-PIN-REPIN",
    server_id: id,
    pinned_version: version,
    pinned_hash: hash,
    prev_pinned_version: prev ? prev.pinned_version : null,
    prev_pinned_hash: prev ? prev.pinned_hash : null,
    executed: false,
  });
  registry.set(id, { pinned_version: version, pinned_hash: hash });
  return {
    ok: true,
    written: true,
    code: "MCP-PIN-REPIN",
    spec: MCP_PIN_SPEC,
    live: MCP_PIN_LIVE,
    server_id: id,
    pinned_version: version,
    pinned_hash: hash,
    receipt,
    message: "Operator re-pinned this MCP server. The receipt is hash-linked and sealed.",
  };
}

export async function guardMcpPin({ server_id, observed } = {}) {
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
    executed: false,
    written: false,
    refusal_receipt,
  };
}

/**
 * Run dispatch only when the pin matches. The match path returns dispatch() unchanged.
 * A refusal returns before dispatch and carries a sealed receipt naming expected and observed hash.
 */
export async function callPinnedServer({ server_id, observed, dispatch } = {}) {
  const gate = await guardMcpPin({ server_id, observed });
  if (!gate.ok) return gate;
  return dispatch();
}
