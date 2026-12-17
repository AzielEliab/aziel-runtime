/**
 * In-process (or local-jail) engine exec.
 * Resolve slug → local module, hash the artifact, run the op, wipe scratch.
 * Author: Aziel Eliab.
 */
import { digestText } from "../session-core.js";
import { explicitToolError, redactLogText } from "../run-observability.js";
import { resolveOpAlias } from "../fraggate/registry.js";
import { embeddedDigest, ENGINE_RUNNERS, isTrueEngineSlug } from "./registry.js";
import { SEAL_SLUGS, guardianAudit, withReceipt } from "../operator-surfaces.js";

/**
 * Honest isolation. Every in-process engine shares this Worker isolate.
 * That is not a per-engine operating-system boundary and not a per-caller
 * operating-system boundary. Caller-owned bytes that this runtime can
 * separate (AZHub, AZInterface, AZ-OS ethics sessions, isolate hash objects)
 * are keyed by the verified workspace. Public-demo stays shared.
 * confirm does not upgrade that boundary. Wipe of scratch is a best-effort
 * fill of tracked views in a finally block. It is not a claim that every
 * copy is gone.
 */
export const ENGINE_ISOLATION = Object.freeze({
  platform_isolate_shared: true,
  per_engine_os_isolation: false,
  per_caller_os_isolation: false,
  per_caller_workspace: true,
  scratch_wipe: "finally-best-effort",
  absolute_erasure: false,
  confirm_upgrades_isolation: false,
  note:
    "Engines run in one Worker isolate. Workspace keys separate caller state where this runtime holds it. Public-demo is shared. Scratch wipe runs in finally and only fills tracked buffers.",
});

const ENGINE_SECRET_KEYS = Object.freeze([
  "RUNTIME_TOKEN",
  "RECEIPT_APPEND_TOKEN",
  "LIBRARY_RECEIPT_TOKEN",
]);

/** Engines see bindings and the workspace. They do not see operator or receipt secrets. */
export function compartmentEngineEnv(env) {
  if (!env || typeof env !== "object") return env;
  const view = Object.create(env);
  for (const key of ENGINE_SECRET_KEYS) {
    if (Object.prototype.hasOwnProperty.call(env, key) || key in env) {
      Object.defineProperty(view, key, { value: undefined, enumerable: true, configurable: true });
    }
  }
  return view;
}

export function wipeScratch(scratch) {
  if (!scratch || !scratch.length) return;
  for (const item of scratch) {
    try {
      if (item instanceof Uint8Array) item.fill(0);
      else if (ArrayBuffer.isView(item) && item.buffer) {
        new Uint8Array(item.buffer, item.byteOffset, item.byteLength).fill(0);
      } else if (item instanceof ArrayBuffer) {
        new Uint8Array(item).fill(0);
      }
    } catch {
      /* best-effort wipe */
    }
  }
  scratch.length = 0;
}

export async function executeLocal({ slug, op, payload, ranIn, env }) {
  const key = String(slug || "").trim().toLowerCase();
  const action = resolveOpAlias(key, String(op || "").trim()).op;
  const entry = ENGINE_RUNNERS[key];
  if (!entry) return null;

  const digest = embeddedDigest(key);
  const started = Date.now();
  const scratch = [];
  const scoped = compartmentEngineEnv(env);
  let body;
  let status = 200;
  let error = null;
  try {
    try {
      body = await entry.run(action, payload && typeof payload === "object" ? payload : {}, scratch, scoped);
      if (body && body.unsupported) {
        return { unsupported: true, slug: key, op: action, engine_digest: digest };
      }
      if (body && SEAL_SLUGS.has(key)) {
        const audit = guardianAudit(key, action, payload);
        body = {
          ...body,
          guardian: "On",
          guardian_enabled: true,
          guardian_can_disable: false,
          guardian_audit: audit,
        };
        body = await withReceipt(key, action, body, env);
      }
      if (body && body.code === "RECEIPT-UNCHAINED") {
        status = 400;
        error = "RECEIPT-UNCHAINED";
      } else if (body && body.error) {
        status = Number(body.status) || 400;
        error = redactLogText(String(body.error));
        if (!body.code) {
          body = { ...body, ok: false, error, code: "TOOL-FAILED", tool_error: explicitToolError({ status, error, code: "TOOL-FAILED" }) };
        }
      } else if (body && body.ok === false && !body.code) {
        const reason = redactLogText(String(body.message || body.reason || "tool failed"));
        body = { ...body, code: "TOOL-FAILED", tool_error: explicitToolError({ status: status >= 400 ? status : 400, error: reason, code: "TOOL-FAILED" }) };
      }
    } catch (err) {
      error = redactLogText(String(err && err.message ? err.message : err));
      status = err && err.status ? err.status : 400;
      body = {
        ok: false,
        code: "TOOL-THROWN",
        error,
        slug: key,
        op: action,
        tool_error: explicitToolError({ status, error, code: "TOOL-THROWN", thrown: true }),
      };
    }
    const latencyMs = Date.now() - started;
    const responseText = JSON.stringify(body);
    const resDig = await digestText(responseText);
    body = null;
    return {
      mode: "local",
      true_engine_runtime: true,
      ran_in: ranIn || "aziel-runtime",
      engine_digest: digest,
      engine_slug: key,
      engine_op: action,
      status,
      error,
      responseText,
      response_digest: resDig.sha256,
      response_bytes: resDig.bytes,
      content_type: "application/json; charset=utf-8",
      latency_ms: latencyMs,
      upstream: null,
    };
  } finally {
    wipeScratch(scratch);
  }
}

export function proxyFallbackMeta({ slug, op, upstream, status, error }) {
  return {
    mode: "proxy_fallback",
    true_engine_runtime: false,
    ran_in: null,
    engine_digest: null,
    engine_slug: slug,
    engine_op: op,
    upstream: upstream || null,
    status,
    error: error || null,
    note: isTrueEngineSlug(slug)
      ? "Local engine exists but this op is not implemented in-process; proxy_fallback is explicit."
      : "No local engine module for this slug. Proxy is not exec. Receipt marks proxy_fallback.",
  };
}
