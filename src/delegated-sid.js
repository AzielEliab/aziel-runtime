/**
 * RIB-078 / AZRT-DELEGATED-SID-1.0 — session id (sid) on delegated tokens.
 *
 * Delegated caller/agent token verification at the MCP door extracts session_id
 * (sid) and stamps a non-secret session-binding digest into call receipts
 * (alongside optional RIB-060 agent_id / grantor_id / grant_snapshot_hash).
 * Raw tokens and secrets are never logged.
 *
 * A runtime revoked-session registry plus back-channel logout intake records
 * revocation timestamp and reason on a hash-linked log, keyed by session_id.
 * Every MCP tool call carrying a delegated token checks sid against that
 * registry before execution. A revoked sid is refused fail-closed with
 * SESSION_REVOKED and a sealed refusal receipt.
 *
 * Optional strict mode refuses delegated tokens missing sid
 * (DELEGATED_TOKEN_MISSING_SID). Default stays backward-compatible for
 * non-delegated callers.
 *
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { canonicalize, sha256Hex, ZERO_HASH } from "./session-core.js";
import { timingSafeEqualString, tokenSecret } from "./production.js";

export const DELEGATED_SID_SPEC = "AZRT-DELEGATED-SID-1.0";
export const DELEGATED_SID_BACKLOG = "RIB-078";
export const DELEGATED_SID_LIVE = false;
export const SESSION_REVOKED = "SESSION_REVOKED";
export const DELEGATED_TOKEN_MISSING_SID = "DELEGATED_TOKEN_MISSING_SID";
export const DELEGATED_TOKEN_INVALID = "DELEGATED_TOKEN_INVALID";
export const TOKEN_PREFIX = "azdt1.";
export const DELEGATED_HEADER = "x-aziel-delegated-token";

const SID_RE = /^[A-Za-z0-9._:-]{8,80}$/;
const HEX64 = /^[a-f0-9]{64}$/;
const ID_RE = /^[a-z0-9][a-z0-9._:-]{0,79}$/;

const sidAls = new AsyncLocalStorage();

function emptyRegistry() {
  return { spec: DELEGATED_SID_SPEC, revoked: new Map(), log: [], tip: ZERO_HASH };
}

let registry = emptyRegistry();

export function resetDelegatedSidState() {
  registry = emptyRegistry();
}

export function currentRevocationLog() {
  return registry.log.map((row) => ({ ...row }));
}

function b64urlEncode(bytes) {
  return Buffer.from(bytes).toString("base64url");
}

function b64urlDecode(text) {
  return Buffer.from(String(text), "base64url");
}

async function hmacHex(secret, text) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(secret)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(String(text)));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function delegatedSecret(env) {
  const named = env && env.DELEGATED_TOKEN_SECRET != null ? String(env.DELEGATED_TOKEN_SECRET).trim() : "";
  if (named) return named;
  return tokenSecret(env);
}

export function strictSidRequired(env) {
  const v = env && (env.DELEGATED_TOKEN_REQUIRE_SID ?? env.DELEGATED_SID_STRICT);
  if (v === 1 || v === true) return true;
  const s = String(v == null ? "" : v).trim().toLowerCase();
  return s === "1" || s === "true" || s === "yes";
}

export async function mintDelegatedToken(payload, secret) {
  const body = payload && typeof payload === "object" ? { ...payload, kind: "delegated", v: 1 } : { kind: "delegated", v: 1 };
  const json = canonicalize(body);
  const mac = await hmacHex(secret, json);
  return TOKEN_PREFIX + b64urlEncode(new TextEncoder().encode(json)) + "." + mac;
}

export function extractDelegatedToken(request) {
  if (!request || !request.headers || typeof request.headers.get !== "function") return "";
  const named = request.headers.get(DELEGATED_HEADER) || request.headers.get("X-Aziel-Delegated-Token");
  if (named && String(named).trim()) return String(named).trim();
  const auth = request.headers.get("Authorization") || request.headers.get("authorization") || "";
  const m = String(auth).match(/^Bearer\s+(\S+)/i);
  const presented = m ? m[1].trim() : "";
  return presented.startsWith(TOKEN_PREFIX) ? presented : "";
}

export async function verifyDelegatedToken(token, env) {
  const raw = String(token || "").trim();
  if (!raw.startsWith(TOKEN_PREFIX)) return { ok: false, code: DELEGATED_TOKEN_INVALID, delegated: false };
  const rest = raw.slice(TOKEN_PREFIX.length);
  const dot = rest.lastIndexOf(".");
  if (dot < 1) return { ok: false, code: DELEGATED_TOKEN_INVALID, delegated: true };
  const payloadB64 = rest.slice(0, dot);
  const mac = rest.slice(dot + 1);
  let json;
  try {
    json = new TextDecoder().decode(b64urlDecode(payloadB64));
  } catch {
    return { ok: false, code: DELEGATED_TOKEN_INVALID, delegated: true };
  }
  const secret = delegatedSecret(env);
  if (!secret) return { ok: false, code: DELEGATED_TOKEN_INVALID, delegated: true };
  const expect = await hmacHex(secret, json);
  if (!timingSafeEqualString(mac, expect)) return { ok: false, code: DELEGATED_TOKEN_INVALID, delegated: true };
  let payload;
  try {
    payload = JSON.parse(json);
  } catch {
    return { ok: false, code: DELEGATED_TOKEN_INVALID, delegated: true };
  }
  if (!payload || payload.kind !== "delegated") return { ok: false, code: DELEGATED_TOKEN_INVALID, delegated: true };
  const sid = payload.sid != null ? String(payload.sid) : payload.session_id != null ? String(payload.session_id) : "";
  return {
    ok: true,
    delegated: true,
    sid: sid || null,
    agent_id: typeof payload.agent_id === "string" && ID_RE.test(payload.agent_id) ? payload.agent_id : null,
    grantor_id: typeof payload.grantor_id === "string" && ID_RE.test(payload.grantor_id) ? payload.grantor_id : null,
    grant_snapshot_hash: typeof payload.grant_snapshot_hash === "string" && HEX64.test(payload.grant_snapshot_hash)
      ? payload.grant_snapshot_hash
      : null,
    scopes: Array.isArray(payload.scopes) ? payload.scopes.filter((s) => typeof s === "string").slice(0, 32) : null,
    skill_revision: typeof payload.skill_revision === "string" ? payload.skill_revision.slice(0, 80) : null,
  };
}

export async function sessionBindingDigest(sid) {
  if (!sid) return null;
  return sha256Hex(canonicalize({ spec: DELEGATED_SID_SPEC, sid: String(sid) }));
}

export async function backchannelLogout({ session_id, reason = "backchannel_logout", at = null } = {}) {
  const sid = session_id != null ? String(session_id).trim() : "";
  if (!SID_RE.test(sid)) {
    return { ok: false, code: "SID-INVALID", written: false };
  }
  const revoked_at = at || new Date().toISOString();
  const why = String(reason || "backchannel_logout").slice(0, 120);
  const prev = registry.tip;
  const unsigned = {
    spec: DELEGATED_SID_SPEC,
    seq: registry.log.length + 1,
    session_id_digest: await sessionBindingDigest(sid),
    revoked_at,
    reason: why,
    prev_hash: prev,
  };
  const hash = await sha256Hex(canonicalize(unsigned));
  const row = { ...unsigned, hash };
  registry.log.push(row);
  registry.tip = hash;
  registry.revoked.set(sid, { revoked_at, reason: why, hash });
  return { ok: true, sealed: true, receipt: { ...row }, session_id_digest: unsigned.session_id_digest };
}

export function isSessionRevoked(sid) {
  if (!sid) return false;
  return registry.revoked.has(String(sid));
}

export function revocationOf(sid) {
  if (!sid) return null;
  return registry.revoked.get(String(sid)) || null;
}

export async function verifyRevocationLog(rows = registry.log) {
  const list = Array.isArray(rows) ? rows : [];
  let prev = ZERO_HASH;
  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    if (!row || row.prev_hash !== prev) return { ok: false, error: "prev_hash_mismatch", seq: i + 1 };
    const { hash, ...unsigned } = row;
    const expect = await sha256Hex(canonicalize(unsigned));
    if (hash !== expect) return { ok: false, error: "hash_mismatch", seq: i + 1 };
    prev = hash;
  }
  return { ok: true, count: list.length, tip: prev === ZERO_HASH ? null : prev };
}

export function runWithDelegatedBinding(binding, fn) {
  return sidAls.run(binding || null, fn);
}

export function currentDelegatedBinding() {
  return sidAls.getStore() || null;
}

export function delegatedReceiptFields(binding) {
  if (!binding || typeof binding !== "object") return {};
  const out = {};
  if (typeof binding.session_binding_digest === "string" && HEX64.test(binding.session_binding_digest)) {
    out.session_binding_digest = binding.session_binding_digest;
  }
  if (typeof binding.agent_id === "string" && ID_RE.test(binding.agent_id)) out.agent_id = binding.agent_id;
  if (typeof binding.grantor_id === "string" && ID_RE.test(binding.grantor_id)) out.grantor_id = binding.grantor_id;
  if (typeof binding.grant_snapshot_hash === "string" && HEX64.test(binding.grant_snapshot_hash)) {
    out.grant_snapshot_hash = binding.grant_snapshot_hash;
  }
  return out;
}

/**
 * MCP-door check. Non-delegated callers pass through unchanged.
 * Returns { ok:true, binding } or { ok:false, code, status, envelope }.
 */
export async function checkDelegatedCall({ request, env } = {}) {
  const token = extractDelegatedToken(request);
  if (!token) return { ok: true, delegated: false, binding: null };
  const verified = await verifyDelegatedToken(token, env);
  if (!verified.ok) {
    return {
      ok: false,
      delegated: true,
      code: verified.code,
      status: 401,
      envelope: {
        ok: false,
        code: verified.code,
        executed: false,
        spec: DELEGATED_SID_SPEC,
        message: "The delegated token did not verify. Nothing ran.",
      },
    };
  }
  if (!verified.sid) {
    if (strictSidRequired(env)) {
      return {
        ok: false,
        delegated: true,
        code: DELEGATED_TOKEN_MISSING_SID,
        status: 403,
        envelope: {
          ok: false,
          code: DELEGATED_TOKEN_MISSING_SID,
          executed: false,
          spec: DELEGATED_SID_SPEC,
          message: "Strict mode refuses a delegated token that carries no session_id. Nothing ran.",
        },
      };
    }
    return { ok: true, delegated: true, binding: delegatedReceiptFields(verified) };
  }
  if (!SID_RE.test(verified.sid)) {
    return {
      ok: false,
      delegated: true,
      code: DELEGATED_TOKEN_INVALID,
      status: 401,
      envelope: {
        ok: false,
        code: DELEGATED_TOKEN_INVALID,
        executed: false,
        spec: DELEGATED_SID_SPEC,
        message: "The delegated session_id is not a usable id. Nothing ran.",
      },
    };
  }
  if (isSessionRevoked(verified.sid)) {
    const rec = revocationOf(verified.sid);
    const digest = await sessionBindingDigest(verified.sid);
    return {
      ok: false,
      delegated: true,
      code: SESSION_REVOKED,
      status: 403,
      binding: {
        session_binding_digest: digest,
        agent_id: verified.agent_id,
        grantor_id: verified.grantor_id,
        grant_snapshot_hash: verified.grant_snapshot_hash,
      },
      envelope: {
        ok: false,
        code: SESSION_REVOKED,
        executed: false,
        spec: DELEGATED_SID_SPEC,
        session_binding_digest: digest,
        revoked_at: rec ? rec.revoked_at : null,
        message: "This delegated session_id was revoked. Nothing ran.",
      },
    };
  }
  const binding = {
    session_binding_digest: await sessionBindingDigest(verified.sid),
    agent_id: verified.agent_id,
    grantor_id: verified.grantor_id,
    grant_snapshot_hash: verified.grant_snapshot_hash,
    skill_revision: verified.skill_revision,
    scopes: verified.scopes,
  };
  return { ok: true, delegated: true, binding };
}

export function checkDelegatedReceipts(rows) {
  const list = (rows || []).filter(Boolean);
  const errors = [];
  for (const r of list) {
    if (r.session_binding_digest == null) continue;
    if (typeof r.session_binding_digest !== "string" || !HEX64.test(r.session_binding_digest)) {
      errors.push({ seq: r.seq, error: "SESSION-BINDING-INVALID" });
    }
    const blob = JSON.stringify(r);
    if (blob.includes(TOKEN_PREFIX) || /Bearer\s+azdt1\./.test(blob)) {
      errors.push({ seq: r.seq, error: "SESSION-BINDING-SECRET" });
    }
  }
  return { spec: DELEGATED_SID_SPEC, ok: errors.length === 0, errors };
}
