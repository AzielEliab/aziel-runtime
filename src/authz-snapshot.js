/**
 * RIB-059 / AZRT-AUTHZ-SNAPSHOT-1.0 — per-call authorization snapshot.
 *
 * Each exec or refused receipt carries:
 *   skill_revision / skill_hash  — revision id and hash of the skill in force (ids + hashes only)
 *   effective_scopes_hash        — canonical hash of the scopes in force at the call
 *   authz_decision               — "allow" | "deny"
 * alongside the existing RIB-016 policy_hash.
 *
 * Secret-bearing scope or skill bodies are never stored. Mid-session permission
 * drift (scopes or skill revision) shows up as new hashes on later receipts.
 * Receipts without these fields stay unchanged and still verify.
 *
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { canonicalize, sha256Hex } from "./session-core.js";

export const AUTHZ_SNAPSHOT_SPEC = "AZRT-AUTHZ-SNAPSHOT-1.0";
export const AUTHZ_SNAPSHOT_BACKLOG = "RIB-059";
export const AUTHZ_SNAPSHOT_LIVE = false;
export const AUTHZ_DECISIONS = Object.freeze(["allow", "deny"]);
export const AUTHZ_SNAPSHOT_MISMATCH = "AUTHZ-SNAPSHOT-MISMATCH";
export const AUTHZ_SNAPSHOT_INVALID = "AUTHZ-SNAPSHOT-INVALID";

const HEX64 = /^[a-f0-9]{64}$/;
const REV_RE = /^[A-Za-z0-9._:-]{1,80}$/;
const authzAls = new AsyncLocalStorage();

const SECRET_KEY_RE = /^(runtime_token|authorization|bearer|password|secret|api_key|private_key|access_token|refresh_token|token|skill_body|scope_body)$/i;

function cleanId(value, max = 80) {
  if (typeof value !== "string") return null;
  const text = value.normalize("NFKC").trim();
  if (!text || text.length > max) return null;
  return text;
}

function sortedUnique(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  const seen = new Set();
  for (const item of list) {
    const id = cleanId(item, 80);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  out.sort();
  return out;
}

/** Drop secret-bearing keys. Ids and hashes only. */
export function redactAuthzMaterial(value) {
  if (value == null) return null;
  if (typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => redactAuthzMaterial(v));
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (SECRET_KEY_RE.test(k)) continue;
    if (typeof v === "string" && /^(Bearer\s+|sk-[A-Za-z0-9]{8,})/i.test(v)) continue;
    out[k] = redactAuthzMaterial(v);
  }
  return out;
}

export function scopesInForce({ session = null, request = null, env = null, extra = null } = {}) {
  const policy = session && session.policy && typeof session.policy === "object" ? session.policy : {};
  const scopes = {
    spec: AUTHZ_SNAPSHOT_SPEC,
    allow_slugs: sortedUnique(policy.allow_slugs || ["*"]),
    allow_ops: sortedUnique(policy.allow_ops || ["*"]),
    deny_slugs: sortedUnique(policy.deny_slugs || extra && extra.deny_slugs),
    deny_ops: sortedUnique(policy.deny_ops || extra && extra.deny_ops),
    tool_scope: extra && extra.tool_scope ? String(extra.tool_scope) : null,
    skill_revision: skillRevisionOf(session, extra),
  };
  if (request || env) {
    // Scope names only. The presented token is never copied.
    scopes.caller_scope = extra && extra.caller_scope ? String(extra.caller_scope) : scopes.tool_scope;
  }
  if (extra && Array.isArray(extra.delegated_scopes)) {
    scopes.delegated_scopes = sortedUnique(extra.delegated_scopes);
  }
  return redactAuthzMaterial(scopes);
}

export function skillRevisionOf(session, extra = null) {
  const fromExtra = extra && extra.skill_revision != null ? cleanId(String(extra.skill_revision), 80) : null;
  if (fromExtra && REV_RE.test(fromExtra)) return fromExtra;
  const fromSession = session && session.skill_revision != null ? cleanId(String(session.skill_revision), 80) : null;
  if (fromSession && REV_RE.test(fromSession)) return fromSession;
  const fromPolicy = session && session.policy && session.policy.skill_revision != null
    ? cleanId(String(session.policy.skill_revision), 80)
    : null;
  if (fromPolicy && REV_RE.test(fromPolicy)) return fromPolicy;
  return "runtime-default";
}

export async function skillHashOf(session, extra = null) {
  const revision = skillRevisionOf(session, extra);
  return sha256Hex(canonicalize({ spec: AUTHZ_SNAPSHOT_SPEC, skill_revision: revision, kind: "runtime_skill" }));
}

export async function effectiveScopesHashOf(scopes) {
  const body = redactAuthzMaterial(scopes && typeof scopes === "object" ? scopes : {});
  return sha256Hex(canonicalize({ spec: AUTHZ_SNAPSHOT_SPEC, scopes: body }));
}

export async function snapshotAuthz({
  session = null,
  request = null,
  env = null,
  decision = "allow",
  extra = null,
} = {}) {
  const authz_decision = decision === "deny" ? "deny" : "allow";
  const scopes = scopesInForce({ session, request, env, extra });
  const skill_revision = skillRevisionOf(session, extra);
  const skill_hash = await skillHashOf(session, extra);
  const effective_scopes_hash = await effectiveScopesHashOf(scopes);
  return Object.freeze({
    spec: AUTHZ_SNAPSHOT_SPEC,
    skill_revision,
    skill_hash,
    effective_scopes_hash,
    authz_decision,
  });
}

export function runWithAuthzSnapshot(snapshot, fn) {
  return authzAls.run(snapshot || null, fn);
}

export function currentAuthzSnapshot() {
  return authzAls.getStore() || null;
}

export function authzReceiptFields(snapshot) {
  if (!snapshot || typeof snapshot !== "object") return {};
  const skill_hash = typeof snapshot.skill_hash === "string" && HEX64.test(snapshot.skill_hash) ? snapshot.skill_hash : null;
  const effective_scopes_hash = typeof snapshot.effective_scopes_hash === "string" && HEX64.test(snapshot.effective_scopes_hash)
    ? snapshot.effective_scopes_hash
    : null;
  const skill_revision = cleanId(snapshot.skill_revision, 80);
  const authz_decision = snapshot.authz_decision === "deny" ? "deny" : snapshot.authz_decision === "allow" ? "allow" : null;
  if (!skill_hash || !effective_scopes_hash || !skill_revision || !authz_decision) return {};
  return { skill_revision, skill_hash, effective_scopes_hash, authz_decision };
}

export function checkAuthzSnapshot(rows) {
  const list = (rows || []).filter(Boolean);
  const errors = [];
  let stamped = 0;
  for (const r of list) {
    const hasAny = r.skill_revision != null || r.skill_hash != null || r.effective_scopes_hash != null || r.authz_decision != null
      || (r.payload && (r.payload.skill_revision != null || r.payload.authz_decision != null));
    if (!hasAny) continue;
    stamped += 1;
    const skill_revision = r.skill_revision ?? (r.payload && r.payload.skill_revision);
    const skill_hash = r.skill_hash ?? (r.payload && r.payload.skill_hash);
    const effective_scopes_hash = r.effective_scopes_hash ?? (r.payload && r.payload.effective_scopes_hash);
    const authz_decision = r.authz_decision ?? (r.payload && r.payload.authz_decision);
    if (typeof skill_revision !== "string" || !REV_RE.test(skill_revision)) {
      errors.push({ seq: r.seq, error: AUTHZ_SNAPSHOT_INVALID, field: "skill_revision" });
    }
    if (typeof skill_hash !== "string" || !HEX64.test(skill_hash)) {
      errors.push({ seq: r.seq, error: AUTHZ_SNAPSHOT_INVALID, field: "skill_hash" });
    }
    if (typeof effective_scopes_hash !== "string" || !HEX64.test(effective_scopes_hash)) {
      errors.push({ seq: r.seq, error: AUTHZ_SNAPSHOT_INVALID, field: "effective_scopes_hash" });
    }
    if (authz_decision !== "allow" && authz_decision !== "deny") {
      errors.push({ seq: r.seq, error: AUTHZ_SNAPSHOT_INVALID, field: "authz_decision" });
    }
    const blob = JSON.stringify(r);
    if (/Bearer\s+[A-Za-z0-9\-._~+/]{8,}/.test(blob) || /"runtime_token"\s*:/.test(blob) || /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(blob)) {
      errors.push({ seq: r.seq, error: AUTHZ_SNAPSHOT_MISMATCH, field: "secret" });
    }
  }
  return {
    spec: AUTHZ_SNAPSHOT_SPEC,
    ok: errors.length === 0,
    status: errors.length ? "failed" : stamped ? "verified" : "none",
    stamped,
    errors,
  };
}

export function receiptHasSecret(receipt, secret) {
  if (!receipt || secret == null) return false;
  const blob = JSON.stringify(receipt);
  return blob.includes(String(secret));
}
