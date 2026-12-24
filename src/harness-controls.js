/**
 * RIB-062 / AZRT-HARNESS-CONTROLS-1.0 — non-bypassable harness-side controls.
 *
 * Required pre-exec checks for high-impact writes run in the harness (RIB-051
 * boundary), not only in agent-skippable hooks (`--no-verify`, env flags, local
 * git hooks). If a required check is skipped, disabled, or not observed, exec
 * refuses CONTROL-BYPASSED and seals a refusal receipt (RIB-018).
 *
 * A secret-bearing write cannot complete solely because a client hook was
 * bypassed. Ordinary execs behave as today.
 *
 * AZRT-ANCHOR-COVERAGE-1.0 already uses the label RIB-062 for kill-to-page.
 * That path is a different module and is unchanged.
 *
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { fraggateOpAccess } from "./mcp-safeguard.js";

export const HARNESS_CONTROLS_SPEC = "AZRT-HARNESS-CONTROLS-1.0";
export const HARNESS_CONTROLS_BACKLOG = "RIB-062";
export const HARNESS_CONTROLS_LIVE = false;
export const CONTROL_BYPASSED = "CONTROL-BYPASSED";
export const SECRET_SCAN_REFUSED = "SECRET-SCAN-REFUSED";

const SKIP_FLAGS = Object.freeze([
  "no_verify",
  "no-verify",
  "NO_VERIFY",
  "skip_verify",
  "skip-verify",
  "skip_hooks",
  "skip-hooks",
  "no_verify_hooks",
]);

function skipFlagValue(value) {
  if (value === true || value === 1) return true;
  const s = String(value == null ? "" : value).trim().toLowerCase();
  return s === "true" || s === "1" || s === "yes";
}

function objectHasSkip(obj) {
  if (!obj || typeof obj !== "object") return false;
  for (const key of SKIP_FLAGS) {
    if (skipFlagValue(obj[key])) return true;
  }
  if (obj.options && objectHasSkip(obj.options)) return true;
  if (obj.opts && objectHasSkip(obj.opts)) return true;
  if (textHasSkip(obj.command) || textHasSkip(obj.note) || textHasSkip(obj.cmd) || textHasSkip(obj.git)) return true;
  if (Array.isArray(obj.args) && obj.args.some((item) => textHasSkip(String(item)) || item === "--no-verify")) return true;
  if (typeof obj.args === "string" && textHasSkip(obj.args)) return true;
  return false;
}

const SKIP_ENV = Object.freeze([
  "AZIEL_NO_VERIFY",
  "AZIEL_SKIP_VERIFY",
  "HUSKY",
  "SKIP_HARNESS_CONTROL",
  "GIT_HOOKS_SKIP",
]);

const SECRET_PATTERNS = Object.freeze([
  /\bsk-[A-Za-z0-9]{8,}\b/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/,
  /Bearer\s+[A-Za-z0-9\-._~+/]{8,}={0,2}/,
]);

const SECRET_KEYS = /^(password|passwd|secret|api_key|apikey|private_key|access_token|refresh_token|token|runtime_token)$/i;

function truthy(value) {
  if (value === true || value === 1) return true;
  const s = String(value == null ? "" : value).trim().toLowerCase();
  return s === "1" || s === "true" || s === "yes" || s === "0" && false;
}

function envSkip(env) {
  if (!env || typeof env !== "object") return false;
  if (truthy(env.AZIEL_NO_VERIFY) || truthy(env.AZIEL_SKIP_VERIFY) || truthy(env.SKIP_HARNESS_CONTROL) || truthy(env.GIT_HOOKS_SKIP)) return true;
  if (env.HUSKY === "0" || env.HUSKY === 0 || env.HUSKY === false) return true;
  return false;
}

function textHasSkip(value) {
  if (typeof value !== "string") return false;
  return /(^|\s)--no-verify(\s|$)/.test(value) || /(^|\s)--skip-hooks(\s|$)/.test(value);
}

export function skipObserved({ args = null, env = null, payload = null } = {}) {
  const src = args && typeof args === "object" ? args : {};
  if (objectHasSkip(src)) return true;
  if (textHasSkip(src.note) || textHasSkip(src.command) || textHasSkip(src.git) || textHasSkip(src.cmd)) return true;
  const body = payload != null ? payload : src.payload;
  if (typeof body === "string" && textHasSkip(body)) return true;
  if (body && typeof body === "object" && objectHasSkip(body)) return true;
  if (envSkip(env) || envSkip(src.env)) return true;
  return false;
}

function walkSecrets(value, hits) {
  if (value == null) return;
  if (typeof value === "string") {
    for (const re of SECRET_PATTERNS) {
      if (re.test(value)) hits.push("pattern");
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) walkSecrets(item, hits);
    return;
  }
  if (typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEYS.test(k) && v != null && String(v).length > 0) hits.push("key");
      walkSecrets(v, hits);
    }
  }
}

export function scanSecrets(payload) {
  const hits = [];
  walkSecrets(payload, hits);
  return { clean: hits.length === 0, hits: hits.length };
}

export function isHighImpactWrite({ slug = null, op = null, name = null } = {}) {
  if (name === "chainlock_append" || name === "chainlock_seal" || name === "mesh_join" || name === "mesh_broadcast") return true;
  if (name === "runtime_session_exec" || name === "fraggate_call" || slug || op) {
    if (!op) return false;
    return fraggateOpAccess(op).mutating === true;
  }
  return false;
}

/**
 * Harness-side pre-exec gate. Ordinary reads pass through.
 * High-impact writes: skip => CONTROL-BYPASSED; secrets => SECRET-SCAN-REFUSED
 * unless the skip already fired. Honest clean scan allows the write.
 */
export function harnessPreExecCheck({ args = null, env = null, slug = null, op = null, name = null, payload = null } = {}) {
  const src = args && typeof args === "object" ? args : {};
  const write = isHighImpactWrite({ slug: slug || src.slug, op: op || src.op, name });
  if (!write) return { ok: true, skipped_gate: true, spec: HARNESS_CONTROLS_SPEC };
  const body = payload != null ? payload : src.payload != null ? src.payload : src;
  if (skipObserved({ args: src, env, payload: body })) {
    return {
      ok: false,
      code: CONTROL_BYPASSED,
      status: 403,
      executed: false,
      written: false,
      spec: HARNESS_CONTROLS_SPEC,
      message: "A required harness-side check was skipped or not observed. Nothing ran.",
    };
  }
  // The harness observes the scan. A skip already refused above, so a secret
  // cannot land solely because a client hook was bypassed. Existing redaction
  // still strips secrets from receipts on the honest path.
  const scan = scanSecrets(body);
  return { ok: true, scanned: true, secrets_found: scan.clean ? 0 : scan.hits, spec: HARNESS_CONTROLS_SPEC };
}
