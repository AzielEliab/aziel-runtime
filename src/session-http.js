/**
 * HTTP + MCP adapter for the session object.
 * Records intent, runs a local engine when vendored, else explicit proxy_fallback.
 * Author: Aziel Eliab.
 */

import { anchorRefNow } from "./anchor.js";
import { anchorForProofExport, buildReceiptProof, parseSeq, proofExportAuth } from "./receipt-proof.js";
import { contextOf, currentSchemaHash, expectSpecOf, guardToolCall, verdictOf } from "./receipt-guard.js";
import { digestText, newSessionId, SESSION_ID_RE } from "./session-core.js";
import { RUNTIME_VERSION } from "./runtime-api.js";
import { executeLocal, proxyFallbackMeta } from "./engines/runner.js";
import { attachExecDisplay } from "./display.js";
import { confirmConsentHonesty, isExplicitConfirm, isTruthyFlag } from "./mcp-safeguard.js";
import { meshQuestionOf, routeMesh } from "./mesh-router.js";
import { listSoftwareEntries } from "./software-catalog.js";
import { ledgerInfra } from "./auto-gate.js";
import {
  CONFIRM_PARAM_NOTE,
  sessionIdProps,
  tdqsDescription,
  toolEnvelopeOutputSchema,
  withConfirmProperties,
} from "./mcp-schema.js";
import {
  configuredScopeToken,
  copyTokenHeaders,
  extractRuntimeToken,
  isSessionMutatePath,
  operationAuthClass,
  rateLimitFailBody,
  rateLimitFailHeaders,
  scopeMutantSkips,
  sessionMutateAuth,
} from "./production.js";
import { privilegedRateLimitDecision } from "./rate-quota.js";
import { attachWorkspace, sessionWorkspaceView } from "./workspace.js";
import { routePath } from "./route-path.js";

function sessionStub(env, id) {
  if (!env || !env.SESSION) return null;
  if (typeof env.SESSION.getByName === "function") {
    return env.SESSION.getByName(id);
  }
  const nid = env.SESSION.idFromName(id);
  return env.SESSION.get(nid);
}

async function stubFetch(env, id, path, init) {
  const stub = sessionStub(env, id);
  if (!stub) {
    return new Response(
      JSON.stringify({
        error: "SESSION Durable Object binding missing",
        code: "session_binding_missing",
        hint: "Deploy with [[durable_objects.bindings]] name=SESSION class_name=RuntimeSession (migration tag v1). Local tests should pass env.SESSION.",
      }),
      { status: 503, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
  return stub.fetch(new Request("https://session/" + path.replace(/^\//, ""), init));
}

async function copyJson(res, json, { consent = false, issuerKey = null } = {}) {
  let body;
  try {
    body = await res.json();
  } catch {
    body = { error: "session object returned non-JSON", status: res.status };
  }
  if (consent && body && typeof body === "object" && !Array.isArray(body)) {
    Object.assign(body, confirmConsentHonesty());
  }
  // RIB-015: the issuer key is returned once, on a fresh open only; only its hash is sealed.
  if (issuerKey && res.status === 200 && body && body.ok === true && !body.already) {
    body.issuer_key = issuerKey;
    body.issuer_key_note = "Shown once and never stored. Send it as X-Azrt-Issuer-Key to append stale, revoke, or stop stamps or to pause or resume; anyone else gets CL-NOT-ISSUER.";
  }
  return json(body, res.status);
}

function payloadTextOf(payload) {
  if (payload === undefined) return "{}";
  if (typeof payload === "string") return payload;
  return JSON.stringify(payload);
}

function bodyTokenRefuse(json) {
  return json(
    {
      ok: false,
      error: "operator token is header-only",
      code: "TOKEN-BODY-REFUSED",
      hint: "Authorization: Bearer … or X-Aziel-Runtime-Token",
    },
    400,
  );
}

function bodyHasOperatorToken(body) {
  if (!body || typeof body !== "object") return false;
  return Boolean(body.runtime_token || body.RUNTIME_TOKEN || body.operator_token || body.aziel_runtime_token);
}

function scopedSessionTool(pathname) {
  const path = routePath(pathname);
  if (path === "/v1/session/open") return "runtime_session_open";
  const hit = path.match(/^\/v1\/session\/sess_[a-f0-9]{32}\/(policy|exec|close)$/i);
  if (!hit) return null;
  return {
    policy: "runtime_session_policy",
    exec: "runtime_session_exec",
    close: "runtime_session_close",
  }[hit[1].toLowerCase()];
}

async function scopeBlock(request, env, name, args, json) {
  if (scopeMutantSkips("session:" + name)) return null;
  const { refuseIfOutOfScope } = await import("./receipt-guard.js");
  const { storeFor } = await import("./chainlock/store.js");
  const blocked = await refuseIfOutOfScope({
    store: env && env.CHAINLOCK ? storeFor(env) : null,
    request,
    name,
    args,
    schemaHash: currentSchemaHash(),
    env,
  });
  if (!blocked) return null;
  return json(blocked.body, blocked.status);
}

async function gateSessionMutate(request, env, json) {
  const url = new URL(request.url);
  const path = routePath(url.pathname);
  if (operationAuthClass(path, request.method) !== "privileged") return null;
  if (!path.startsWith("/v1/session/")) return null;
  const auth = sessionMutateAuth(request, env);
  const presented = extractRuntimeToken(request);
  const scopedDoor = scopedSessionTool(path);
  const scopeInstead =
    !auth.ok &&
    auth.body &&
    auth.body.code === "token_mismatch" &&
    scopedDoor &&
    configuredScopeToken(presented, env) &&
    !scopeMutantSkips("session-auth");
  if (!auth.ok && !scopeInstead) {
    if (auth.body && auth.body.code === "token_required") {
      const decision = await privilegedRateLimitDecision(env, request, "anon_mutate");
      if (!decision.ok) {
        return json(rateLimitFailBody(decision), 429, rateLimitFailHeaders(decision));
      }
    }
    const authBody = auth.body && typeof auth.body === "object" ? { ...auth.body, ...confirmConsentHonesty() } : auth.body;
    return json(authBody, auth.status);
  }
  const kind = isSessionMutatePath(path, request.method)
    ? path === "/v1/session/open"
      ? "open"
      : path.endsWith("/exec")
        ? "exec"
        : null
    : null;
  if (kind) {
    const decision = await privilegedRateLimitDecision(env, request, kind);
    if (!decision.ok) {
      return json(rateLimitFailBody(decision), 429, rateLimitFailHeaders(decision));
    }
  }
  return null;
}

/** Runtime-computed additive receipt fields. Callers never supply the anchor or schema hash. */
function additiveForSession(_body) {
  const anchor = anchorRefNow();
  const schema_hash = currentSchemaHash();
  return { ...(anchor ? { anchor } : {}), ...(schema_hash ? { schema_hash } : {}) };
}

function contextFields(ctx) {
  return ctx ? { context_hash: ctx.context_hash, context_n: ctx.context_n, node_ids: ctx.node_ids } : {};
}

export async function handleSessionRequest(request, env, deps) {
  const { json, PRODUCTS, BY_SLUG, upstreamFetch, extra } = deps;
  const url = new URL(request.url);
  const path = routePath(url.pathname);

  const gated = await gateSessionMutate(request, env, json);
  if (gated) return gated;

  if (path === "/v1/session/open" && request.method === "POST") {
    let body = {};
    try {
      const text = await request.text();
      body = text && text.trim() ? JSON.parse(text) : {};
    } catch {
      return json({ error: "invalid JSON", code: "bad_json" }, 400);
    }
    if (bodyHasOperatorToken(body)) return bodyTokenRefuse(json);
    const openScope = await scopeBlock(request, env, "runtime_session_open", body, json);
    if (openScope) return openScope;
    const { recorderOf } = await import("./audit-path.js");
    const namedRecorder = body.recorder != null || body.audit_health != null;
    const expect = await expectSpecOf(body.expect);
    if (expect && expect.ok === false) return json(expect, 400);
    // RIB-052: frozen artifacts are validated here and re-normalized in applyOpen (stamp #1 only).
    const { frozenArtifactsOf } = await import("./frozen-artifacts.js");
    const frozen = await frozenArtifactsOf(body.frozen_artifacts);
    if (frozen && frozen.ok === false) return json(frozen, 400);
    const id = SESSION_ID_RE.test(String(body.id || "")) ? body.id : newSessionId();
    if (namedRecorder) {
      const rec = await recorderOf(body.recorder, body.audit_health, { sessionId: id });
      if (!rec || rec.ok === false) return json(rec, rec && rec.status ? rec.status : 400);
    }
    const { newIssuerKey } = await import("./issuer-append.js");
    const issuer = await newIssuerKey();
    const res = await stubFetch(env, id, "open", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        id,
        version: RUNTIME_VERSION,
        source: body.source || "worker",
        now: new Date().toISOString(),
        ...additiveForSession(body),
        ...(expect ? { expect: expect.expect, expect_hash: expect.expect_hash } : {}),
        ...(frozen ? { frozen_artifacts: frozen.frozen_artifacts } : {}),
        ...(namedRecorder ? { recorder: body.recorder, audit_health: body.audit_health } : {}),
        issuer_key_hash: issuer.key_hash,
      }),
    });
    return copyJson(res, json, { consent: true, issuerKey: issuer.key });
  }

  const m = path.match(/^\/v1\/session\/(sess_[a-f0-9]{32})(?:\/([a-z]+))?$/i);
  if (!m) {
    return json(
      {
        error: "not a session route",
        hint: "POST /v1/session/open  POST /v1/session/{id}/policy  POST /v1/session/{id}/exec  GET /v1/session/{id}/receipt  GET /v1/session/{id}/receipts  GET /v1/session/{id}/proof  GET /v1/session/{id}/tip  POST /v1/session/{id}/tip  POST /v1/session/{id}/party  POST /v1/session/{id}/counterparty  POST /v1/session/{id}/verify  POST /v1/session/{id}/probe  POST /v1/session/{id}/aer  GET /v1/session/{id}/aer  POST /v1/session/{id}/change  POST /v1/session/{id}/audit  POST /v1/session/{id}/stale  POST /v1/session/{id}/revoke  POST /v1/session/{id}/stop  GET /v1/session/{id}/spec  POST /v1/session/{id}/pause  POST /v1/session/{id}/resume  POST /v1/session/{id}/close",
      },
      404,
      extra ? extra(path) : {},
    );
  }

  const id = m[1];
  const action = (m[2] || "status").toLowerCase();

  if (action === "status" && request.method === "GET") {
    return copyJson(await stubFetch(env, id, "status", { method: "GET" }), json);
  }
  if (action === "policy" && request.method === "POST") {
    let body = {};
    try {
      const text = await request.text();
      body = text && text.trim() ? JSON.parse(text) : {};
    } catch {
      return json({ error: "invalid JSON", code: "bad_json" }, 400);
    }
    if (bodyHasOperatorToken(body)) return bodyTokenRefuse(json);
    const policyScope = await scopeBlock(request, env, "runtime_session_policy", body, json);
    if (policyScope) return policyScope;
    return copyJson(
      await stubFetch(env, id, "policy", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
      json,
      { consent: true },
    );
  }
  if ((action === "receipt" || action === "receipts") && request.method === "GET") {
    return copyJson(await stubFetch(env, id, action, { method: "GET" }), json);
  }
  if (action === "proof" && request.method === "GET") {
    const noStore = { "cache-control": "no-store" };
    const auth = proofExportAuth(request, env);
    if (!auth.ok) return json(auth.body, auth.status, noStore);
    let body;
    try {
      const res = await stubFetch(env, id, "proof", { method: "GET" });
      body = await res.json();
      if (!res.ok) return json(body, res.status, noStore);
    } catch {
      return json({ ok: false, live: false, code: "PROOF-NOT-FOUND", error: "session proof could not be read" }, 404, noStore);
    }
    const seq = url.searchParams.get("seq");
    const hash = url.searchParams.get("hash");
    if (seq != null && seq !== "" && parseSeq(seq) == null) {
      return json({ ok: false, live: false, code: "PROOF-BAD-QUERY", error: "seq must be a strict integer starting at 1" }, 400, noStore);
    }
    if (hash != null && hash !== "" && !/^[a-f0-9]{64}$/.test(hash)) {
      return json({ ok: false, live: false, code: "PROOF-BAD-QUERY", error: "hash must be 64 hex characters" }, 400, noStore);
    }
    const { storeFor } = await import("./chainlock/store.js");
    const store = env && (env.CHAINLOCK || env.__aziel_chainlock) ? storeFor(env) : null;
    const covered = await anchorForProofExport(body, { store });
    if (!covered.ok) return json({ ok: false, live: false, code: covered.code, error: covered.error }, covered.status, noStore);
    const built = await buildReceiptProof({
      receipts: body.receipts,
      seq,
      hash,
      chain_id: id,
      sealed: true,
      anchor: covered.anchor,
      tip: covered.tip,
      witness: covered.witness,
      witnessAuthority: "runtime",
    });
    if (!built.ok) return json({ ok: false, live: false, code: built.code, error: built.error }, built.status || 400, noStore);
    return json({ ok: true, live: false, bundle: built.bundle }, 200, noStore);
  }
  if (action === "tip" && request.method === "GET") {
    return copyJson(await stubFetch(env, id, "tip", { method: "GET" }), json);
  }
  if (action === "tip" && request.method === "POST") {
    const { rewriteRefusal } = await import("./forensic-collab.js");
    return json(rewriteRefusal(), 409);
  }
  if (action === "party" && request.method === "POST") {
    let partyBody = {};
    try {
      const text = await request.text();
      partyBody = text && text.trim() ? JSON.parse(text) : {};
    } catch {
      return json({ error: "invalid JSON", code: "bad_json" }, 400);
    }
    if (bodyHasOperatorToken(partyBody)) return bodyTokenRefuse(json);
    return copyJson(
      await stubFetch(env, id, "party", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(partyBody),
      }),
      json,
    );
  }
  if (action === "verify" && request.method === "POST") {
    let body = {};
    try {
      const text = await request.text();
      body = text && text.trim() ? JSON.parse(text) : {};
    } catch {
      return json({ error: "invalid JSON", code: "bad_json" }, 400);
    }
    if (bodyHasOperatorToken(body)) return bodyTokenRefuse(json); // RIB072-BODY-TOKEN
    return copyJson(await stubFetch(env, id, "verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), json);
  }
  if (action === "counterparty" && request.method === "POST") {
    let body = {};
    try {
      const text = await request.text();
      body = text && text.trim() ? JSON.parse(text) : {};
    } catch {
      return json({ error: "invalid JSON", code: "bad_json" }, 400);
    }
    if (bodyHasOperatorToken(body)) return bodyTokenRefuse(json);
    return copyJson(await stubFetch(env, id, "counterparty", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), json);
  }
  if (action === "probe" && request.method === "POST") {
    let body = {};
    try {
      const text = await request.text();
      body = text && text.trim() ? JSON.parse(text) : {};
    } catch {
      return json({ error: "invalid JSON", code: "bad_json" }, 400);
    }
    if (bodyHasOperatorToken(body)) return bodyTokenRefuse(json);
    return copyJson(await stubFetch(env, id, "probe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), json);
  }
  if (action === "aer" && request.method === "GET") {
    const q = url.search || "";
    return copyJson(await stubFetch(env, id, "aer" + q, { method: "GET" }), json);
  }
  if (action === "aer" && request.method === "POST") {
    let body = {};
    try {
      const text = await request.text();
      body = text && text.trim() ? JSON.parse(text) : {};
    } catch {
      return json({ error: "invalid JSON", code: "bad_json" }, 400);
    }
    if (bodyHasOperatorToken(body)) return bodyTokenRefuse(json);
    const { origin: _callerOrigin, ...rest } = body;
    return copyJson(await stubFetch(env, id, "aer", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...rest, origin: url.origin }) }), json);
  }
  if (action === "close" && request.method === "POST") {
    let closeBody = {};
    try {
      const text = await request.text();
      closeBody = text && text.trim() ? JSON.parse(text) : {};
    } catch {
      return json({ error: "invalid JSON", code: "bad_json" }, 400);
    }
    const closeScope = await scopeBlock(request, env, "runtime_session_close", closeBody, json);
    if (closeScope) return closeScope;
    const verdict = verdictOf(closeBody.verdict);
    if (verdict && verdict.ok === false) return json(verdict, 400);
    return copyJson(
      await stubFetch(env, id, "close", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...(verdict ? { verdict: verdict.verdict } : {}),
          ...(closeBody.delivered_artifacts != null ? { delivered_artifacts: closeBody.delivered_artifacts } : {}),
          ...(closeBody.observer_records != null ? { observer_records: closeBody.observer_records } : {}),
        }),
      }),
      json,
      { consent: true },
    );
  }
  if (action === "audit" && request.method === "POST") {
    // RIB-055: seal recorder health. Token-gated. A down stamp needs no beat; healthy again needs beat_hash.
    let ab = {};
    try {
      const text = await request.text();
      ab = text && text.trim() ? JSON.parse(text) : {};
    } catch {
      return json({ error: "invalid JSON", code: "bad_json" }, 400);
    }
    if (bodyHasOperatorToken(ab)) return bodyTokenRefuse(json);
    return copyJson(
      await stubFetch(env, id, "audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: ab && ab.status, ...(ab && ab.reason != null ? { reason: ab.reason } : {}), ...(ab && ab.beat_hash != null ? { beat_hash: ab.beat_hash } : {}) }),
      }),
      json,
      { consent: true },
    );
  }
  if (action === "change" && request.method === "POST") {
    // RIB-052: declared change to a frozen artifact. Token-gated (isSessionMutatePath); append-only.
    let cb = {};
    try {
      const text = await request.text();
      cb = text && text.trim() ? JSON.parse(text) : {};
    } catch {
      return json({ error: "invalid JSON", code: "bad_json" }, 400);
    }
    if (bodyHasOperatorToken(cb)) return bodyTokenRefuse(json);
    return copyJson(
      await stubFetch(env, id, "change", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ artifact: cb && cb.artifact, new_sha256: cb && cb.new_sha256, reason: cb && cb.reason }),
      }),
      json,
      { consent: true },
    );
  }
  if (action === "stale" && request.method === "POST") {
    // RIB-014: append-only stale stamp against the sealed spec. Token-gated (isSessionMutatePath) AND
    // issuer-only (RIB-015, X-Azrt-Issuer-Key); refused SESSION-PAUSED while paused (session-core.js).
    let staleBody = {};
    try {
      const text = await request.text();
      staleBody = text && text.trim() ? JSON.parse(text) : {};
    } catch {
      return json({ error: "invalid JSON", code: "bad_json" }, 400);
    }
    const { staleRequestOf } = await import("./spec-stale.js");
    const req = staleRequestOf(staleBody);
    if (!req.ok) return json(req, 400);
    return copyJson(
      await stubFetch(env, id, "stale", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ new_world_version: req.new_world_version, reason: req.reason, issuer_key: request.headers.get("x-azrt-issuer-key") || null }),
      }),
      json,
      { consent: true },
    );
  }
  if (action === "stop" && request.method === "POST") {
    // RIB-050: runtime stop. Token-gated and issuer-only. Does not undo an external effect.
    let sb = {};
    try {
      const text = await request.text();
      sb = text && text.trim() ? JSON.parse(text) : {};
    } catch {
      return json({ error: "invalid JSON", code: "bad_json" }, 400);
    }
    return copyJson(
      await stubFetch(env, id, "stop", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          reason: sb && sb.reason,
          ...(Array.isArray(sb && sb.side_effects) ? { side_effects: sb.side_effects } : {}),
          issuer_key: request.headers.get("x-azrt-issuer-key") || null,
        }),
      }),
      json,
      { consent: true },
    );
  }
  if (action === "revoke" && request.method === "POST") {
    // RIB-015: revocation. Token-gated (isSessionMutatePath) AND issuer-only (X-Azrt-Issuer-Key). Append-only and
    // permanent; refused SESSION-PAUSED while paused so a paused session can always resume.
    let rb = {};
    try {
      const text = await request.text();
      rb = text && text.trim() ? JSON.parse(text) : {};
    } catch {
      return json({ error: "invalid JSON", code: "bad_json" }, 400);
    }
    return copyJson(
      await stubFetch(env, id, "revoke", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: rb && rb.reason, issuer_key: request.headers.get("x-azrt-issuer-key") || null }),
      }),
      json,
      { consent: true },
    );
  }
  if (action === "spec" && request.method === "GET") {
    // RIB-015: read-only spec state for the run/deploy path (no write path from here).
    return copyJson(await stubFetch(env, id, "spec", { method: "GET" }), json);
  }
  if ((action === "pause" || action === "resume") && request.method === "POST") {
    // RIB-044 / AZRT-RESUME-ANCHOR-1.0: freeze head queued for the witness; resume is anchor-gated.
    // Token-gated (isSessionMutatePath) and issuer-only (X-Azrt-Issuer-Key, else 403 CL-NOT-ISSUER).
    let b = {};
    try {
      const text = await request.text();
      b = text && text.trim() ? JSON.parse(text) : {};
    } catch {
      return json({ error: "invalid JSON", code: "bad_json" }, 400);
    }
    return copyJson(
      await stubFetch(env, id, action, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...(action === "resume" ? { strict: b.strict === true } : {}), issuer_key: request.headers.get("x-azrt-issuer-key") || null }) }),
      json,
      { consent: true },
    );
  }
  if (action === "exec" && request.method === "POST") {
    return handleExec(request, env, id, { json, PRODUCTS, BY_SLUG, upstreamFetch });
  }

  return json({ error: "unknown session action", action, session_id: id }, 404);
}

async function handleExec(request, env, id, { json, PRODUCTS, BY_SLUG, upstreamFetch }) {
  let body = {};
  try {
    const text = await request.text();
    body = text && text.trim() ? JSON.parse(text) : {};
  } catch {
    return json({ error: "invalid JSON", code: "bad_json" }, 400);
  }
  if (bodyHasOperatorToken(body) || bodyHasOperatorToken(body.payload)) return bodyTokenRefuse(json);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({
      ok: false,
      code: "SCHEMA-INPUT-ABORT",
      disposition: "abort",
      spec: "AZRT-SCHEMA-DISPOSITION-1.0",
      executed: false,
      message: "Session exec body must be a JSON object. Disposition is abort.",
    }, 422);
  }
  const typeBad = (path, message) => json({
    ok: false,
    code: "SCHEMA-INPUT-RETRY",
    disposition: "retry",
    spec: "AZRT-SCHEMA-DISPOSITION-1.0",
    executed: false,
    errors: [{ path, keyword: "type", message }],
    message: "Schema validation failed. Disposition is retry. Nothing was coerced.",
  }, 400);
  if (body.slug !== undefined && typeof body.slug !== "string") return typeBad("slug", "expected string");
  if (body.product !== undefined && typeof body.product !== "string") return typeBad("product", "expected string");
  if (body.op !== undefined && typeof body.op !== "string") return typeBad("op", "expected string");
  if (body.confirm !== undefined && typeof body.confirm !== "boolean") return typeBad("confirm", "expected boolean");
  if (body.dry_run !== undefined && typeof body.dry_run !== "boolean") return typeBad("dry_run", "expected boolean");
  if (body.payload !== undefined && body.payload !== null && typeof body.payload !== "string" && (typeof body.payload !== "object" || Array.isArray(body.payload))) {
    return typeBad("payload", "expected object or string");
  }
  let chainStore = null;
  if (env && env.CHAINLOCK) {
    const { storeFor } = await import("./chainlock/store.js");
    chainStore = storeFor(env);
  }
  const guarded = await guardToolCall({
    store: chainStore,
    request,
    name: "runtime_session_exec",
    args: {
      ...body,
      session_id: typeof body.session_id === "string" && body.session_id ? body.session_id : id,
    },
    schemaHash: currentSchemaHash(),
    runtimeEnv: env,
    call: () => finishSessionExec(request, env, id, body, { PRODUCTS, BY_SLUG, upstreamFetch }),
  });
  const envBody = guarded && guarded.envelope && typeof guarded.envelope === "object"
    ? guarded.envelope
    : { ok: false, code: "SCHEMA-OUTPUT-ABORT", disposition: "abort" };
  const status = Number.isInteger(guarded && guarded.status) ? guarded.status : (envBody.ok === false ? 400 : 200);
  return json(envBody, status);
}

async function finishSessionExec(request, env, id, body, { PRODUCTS, BY_SLUG, upstreamFetch }) {
  const json = (envelope, status) => ({ status, envelope });
  let slug = String(body.slug || body.product || "").trim().toLowerCase();
  let op = String(body.op || "").trim();
  let payload = body.payload !== undefined ? body.payload : {};
  // RIB-076: the coverage declaration may sit at the top level or inside payload (RECEIPT-SCHEMA §18).
  // Read it before payload is routed or digested, and strip it from payload so it is never forwarded to the engine.
  const { scopeCoverageFromArgs } = await import("./scope-coverage.js");
  const declaredCoverage = scopeCoverageFromArgs(body);
  if (payload && typeof payload === "object" && !Array.isArray(payload) && "scope_coverage" in payload) {
    payload = { ...payload };
    delete payload.scope_coverage;
  }
  const routeQuestion = meshQuestionOf(body);
  if (!slug && routeQuestion) {
    const decision = routeMesh({
      question: routeQuestion,
      catalog: listSoftwareEntries(PRODUCTS, ""),
      confirm: isExplicitConfirm(body.confirm),
      dry_run: isTruthyFlag(body.dry_run),
      payload: payload && typeof payload === "object" && !Array.isArray(payload) ? payload : null,
    });
    const mayExec = decision.dispatch === true && isExplicitConfirm(body.confirm) && !isTruthyFlag(body.dry_run);
    if (!mayExec) {
      return json({ ...decision, executed: false, mutated: false }, decision.ok === false || decision.needs_confirm ? 400 : 200);
    }
    slug = decision.slug;
    op = decision.op;
    payload = decision.payload || {};
  }
  const callerStamps = String(request.headers.get("x-aziel-auto-infra") || "") === "caller";
  const product = BY_SLUG[slug];
  const known = new Set(PRODUCTS.map((p) => p.slug));
  const payloadText = payloadTextOf(payload);

  const intentRes = await stubFetch(env, id, "intent", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      slug,
      op,
      payload,
      payload_text: payloadText,
      known_slugs: [...known],
      banner: product ? product.banner : null,
      schema_hash: currentSchemaHash(),
      // RIB-043: DecisionGATE decision + goal for gated execs (checked and sealed by the session).
      ...(body.decision && typeof body.decision === "object" ? { decision: body.decision } : {}),
      ...(body.goal != null || body.goal_id != null ? { goal: String(body.goal ?? body.goal_id) } : {}),
      ...(body.writer_epoch != null ? { writer_epoch: body.writer_epoch } : {}),
      ...(body.writer_id != null ? { writer_id: body.writer_id } : {}),
    }),
  });
  if (!intentRes.ok) {
    return copyJson(intentRes, json, { consent: true });
  }
  const intentBody = await intentRes.json();
  const intent = intentBody.intent;

  const spec = product && product.ops ? product.ops.find((o) => o.op === op) : null;
  const method = spec && spec.method === "GET" ? "GET" : "POST";
  const reqDig = await digestText(payloadText);

  // RIB-055: intent already passed. This serialized read sees an audit that landed after intent.
  // When it blocks, the engine does not start. Commit still re-checks and is what refuses.
  const { isHighImpactOp } = await import("./audit-path.js");
  let engineWithheld = false;
  if (isHighImpactOp(slug, op)) {
    const gateRes = await stubFetch(env, id, "audit-gate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug, op }),
    });
    if (gateRes.ok) {
      const gate = await gateRes.json();
      if (gate && gate.block === true) engineWithheld = true;
    }
  }
  if (engineWithheld) {
    const commitRes = await stubFetch(env, id, "commit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        intent,
        status: 409,
        latency_ms: 0,
        request_digest: reqDig.sha256,
        response_digest: reqDig.sha256,
        response_bytes: 0,
        error: "AUDIT-PATH-DOWN",
        engine_withheld: true,
      }),
    });
    const commitBody = await commitRes.json();
    return json({ ...commitBody, ...confirmConsentHonesty() }, commitRes.status);
  }

  let status = 502;
  let responseText = "";
  let upstream = null;
  let error = null;
  let contentType = "application/json; charset=utf-8";
  let latencyMs = 0;
  let engine = null;
  let parsedBody = null;

  // RIB-073: session exec uses the same named-server choke point as the other doors.
  const { namedMcpServer, runNamedDoor, compactPinReceipt } = await import("./mcp-pin.js");
  const pinNames = namedMcpServer(body);
  if (pinNames.present) {
    let pinMatched = false;
    const gate = await runNamedDoor({
      src: body,
      env,
      tool: slug + "." + op,
      slug,
      dispatch: async () => {
        pinMatched = true;
        return { pin_ok: true };
      },
    });
    if (!pinMatched) {
      const pinHttpStatus = 409;
      const commitRes = await stubFetch(env, id, "commit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          intent,
          status: pinHttpStatus,
          latency_ms: 0,
          request_digest: reqDig.sha256,
          response_digest: reqDig.sha256,
          response_bytes: 0,
          error: gate.code,
          mcp_pin_receipt: compactPinReceipt(gate),
        }),
      });
      const commitBody = await commitRes.json();
      return json(
        {
          ...commitBody,
          ok: false,
          code: gate.code,
          executed: false,
          expected_hash: gate.expected_hash,
          observed_hash: gate.observed_hash,
          expected_version: gate.expected_version,
          observed_version: gate.observed_version,
          expected_identity: gate.expected_identity,
          observed_identity: gate.observed_identity,
          refusal_receipt: gate.refusal_receipt,
          mcp_pin_receipt: compactPinReceipt(gate),
          ...confirmConsentHonesty(),
        },
        pinHttpStatus,
      );
    }
  }

  const isolatedEnv = attachWorkspace(env && typeof env === "object" ? env : {}, sessionWorkspaceView(id));
  const local = await executeLocal({ slug, op, payload, ranIn: "aziel-runtime", env: isolatedEnv });
  if (local && !local.unsupported) {
    status = local.status;
    responseText = local.responseText;
    error = local.error;
    contentType = local.content_type;
    latencyMs = local.latency_ms;
    engine = {
      mode: "local",
      true_engine_runtime: true,
      engine_digest: local.engine_digest,
      engine_slug: local.engine_slug,
      engine_op: local.engine_op,
      ran_in: local.ran_in,
    };
    try {
      parsedBody = JSON.parse(responseText);
    } catch {
      parsedBody = null;
    }
  } else {
    const started = Date.now();
    try {
      if (!product) {
        throw Object.assign(new Error(`no local engine and unknown product: ${slug}`), { status: 404 });
      }
      const init = {
        method,
        headers: { "content-type": "application/json", accept: "application/json" },
      };
      if (method !== "GET") init.body = payloadText;
      const out = await upstreamFetch(env, product, `/v1/${op}`, init);
      upstream = out.target;
      status = out.res.status;
      contentType = out.res.headers.get("content-type") || contentType;
      responseText = await out.res.text();
    } catch (err) {
      error = String(err && err.message ? err.message : err);
      status = err && err.status ? err.status : 502;
    }
    latencyMs = Date.now() - started;
    engine = proxyFallbackMeta({ slug, op, upstream, status, error });
  }

  const resDig = await digestText(responseText);
  // RIB-039: server path + sha256 of server_basis (deploy identity + tool digest); null with a reason, never a guess.
  const { serverProvenance } = await import("./server-provenance.js");
  // RIB-068: provider model id/version only. A non-model response leaves this empty.
  const { modelProvenance } = await import("./model-provenance.js");
  const model = modelProvenance({
    request: {
      payload,
      requested_alias: body.requested_alias,
      model_alias: body.model_alias,
      alias: body.alias,
      model: body.model,
    },
    response: parsedBody,
  }) || {};
  const server = await serverProvenance({
    env,
    tool: slug + "." + op,
    slug,
    engine_digest: engine && engine.mode === "local" ? engine.engine_digest || null : null,
    upstream: engine && engine.mode === "local" ? null : error ? null : upstream || null,
    unreached: engine && engine.mode === "local" ? null : error || !upstream ? String(error || "no upstream answered") : null,
  });

  const commitRes = await stubFetch(env, id, "commit", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      intent,
      status,
      latency_ms: latencyMs,
      request_digest: reqDig.sha256,
      response_digest: resDig.sha256,
      response_bytes: resDig.bytes,
      content_type: contentType,
      error,
      upstream: engine && engine.mode === "local" ? null : upstream,
      engine,
      request_id: body.request_id != null ? body.request_id : payload && payload.request_id,
      attempt_n: body.attempt_n != null ? body.attempt_n : payload && payload.attempt_n,
      parent_receipt_id:
        body.parent_receipt_id !== undefined ? body.parent_receipt_id : payload && payload.parent_receipt_id,
      correlation_id: body.correlation_id != null ? body.correlation_id : payload && payload.correlation_id,
      outcome: body.outcome != null ? body.outcome : payload && payload.outcome,
      ...model,
      ...additiveForSession(body),
      ...contextFields(await contextOf(body)),
      ...server,
      ...(body && body.evidence && typeof body.evidence === "object" ? { evidence: body.evidence } : {}),
      // RIB-076: the caller's coverage declaration. commitExec normalizes it and stamps audit/check ops only.
      ...(declaredCoverage !== null && declaredCoverage !== undefined ? { scope_coverage: declaredCoverage } : {}),
    }),
  });
  const commitBody = await commitRes.json();
  if (commitBody && commitBody.code === "AUDIT-PATH-DOWN") {
    return json({ ...commitBody, ...confirmConsentHonesty() }, commitRes.status);
  }
  const localNote =
    engine && engine.mode === "local"
      ? "Ran inside this Worker isolate. Receipt includes engine_digest of the loaded artifact."
      : "mode=proxy_fallback. Proxy without a session receipt is not exec. This receipt is owned by aziel-runtime.";
  const envelope = attachExecDisplay({
    product,
    slug,
    op,
    parsedBody,
    receipt: commitBody.receipt,
    session_id: id,
  });
  const infra =
    !callerStamps && commitRes.status < 400
      ? await ledgerInfra(env, "runtime_session_exec", {
          ran: false,
          role: "raw-session",
          reason: "session file is not the door",
        })
      : null;
  return json(
    {
      ...commitBody,
      ...(infra ? { infra } : {}),
      ...confirmConsentHonesty(),
      display: envelope.display,
      result: parsedBody,
      exec: {
        slug,
        op,
        status,
        latency_ms: latencyMs,
        mode: engine && engine.mode,
        true_engine_runtime: engine && engine.true_engine_runtime === true,
        engine_digest: engine && engine.engine_digest,
        engine_slug: engine && engine.engine_slug,
        engine_op: engine && engine.engine_op,
        ran_in: engine && engine.ran_in,
        upstream: engine && engine.mode === "local" ? null : upstream,
        error,
        response_digest: resDig.sha256,
        response_bytes: resDig.bytes,
        result: parsedBody,
        note: localNote,
      },
    },
    commitRes.status,
  );
}

export function sessionMcpTools() {
  return [
    {
      name: "runtime_session_open",
      description: tdqsDescription({
        action: "Open a raw session object (session.id). First step of open → policy → exec → receipt(s) → close. Not the default exec path",
        when: "you were explicitly asked for raw session plumbing",
        notFor: "the default agent exec path or attaching policy to an existing id",
        instead: "fraggate_call (default) or runtime_session_policy (existing session_id)",
        effects:
          "Write: creates a session with a 6h TTL and receipt cap 64. Re-open on an existing id returns already=true without resetting the chain. Expired sessions refuse session_expired (410). When REQUIRE_TOKEN=1, session mutate needs RUNTIME_TOKEN; missing SESSION binding returns session_binding_missing (503). Prefer leaving sessions to TTL expire. Not chainlock_seal",
        params:
          "Empty {} mints sess_ + 32 hex. Optional id is accepted only when it already matches that pattern; otherwise bad_session_id. source is open metadata (default worker). " +
          CONFIRM_PARAM_NOTE,
        returns: "session.id plus the first receipt in the display envelope",
      }),
      inputSchema: withConfirmProperties({
        type: "object",
        additionalProperties: true,
        description:
          "No required arguments. Empty {} mints a sess_ + 32 hex id. Extra keys may be stored as open metadata. Mutation requires confirm=true or dry_run=true.",
        properties: {
          id: {
            type: "string",
            description:
              "Optional caller-chosen session id. Must already match sess_ + 32 lowercase hex or the open refuses bad_session_id. Omit to mint one.",
            pattern: "^sess_[a-f0-9]{32}$",
          },
          source: {
            type: "string",
            description: "Optional open metadata label. Default worker. Not a permission and not a catalog slug.",
          },
        },
      }),
      outputSchema: toolEnvelopeOutputSchema(
        "Open body: session.id, receipts[0], already=true when the id already exists. Errors: bad_session_id, session_binding_missing, session_expired.",
      ),
    },
    {
      name: "runtime_session_policy",
      description: tdqsDescription({
        action: "Attach allow rules on an already-open raw session (allow_slugs / allow_ops). Policy overlay — not open and not exec. Identity remains Aziel Eliab",
        when: "an already-open session needs tighter allow_slugs / allow_ops before exec",
        notFor: "executing an op or opening a session",
        instead: "runtime_session_exec or runtime_session_open (prefer fraggate_call, which applies defaults)",
        effects:
          "Write: mutates session policy only. A sealed session refuses session_closed (409). Expired sessions refuse session_expired (410). Missing both session_id and id fails before the door runs. Does not exec and does not mint a new id",
        params:
          "session_id or id (aliases) required. allow_slugs / allow_ops replace the allow overlay when sent; omit them to leave the current lists. max_payload_bytes and kv_increment are optional overlays, not exec payload. Nested policy{} is accepted as the same overlay. " +
          CONFIRM_PARAM_NOTE,
        returns: "updated session policy plus a policy receipt",
      }),
      inputSchema: withConfirmProperties({
        type: "object",
        additionalProperties: true,
        description:
          "session_id or id required. Other fields are optional policy overlays (also accepted nested under policy). Mutation requires confirm=true or dry_run=true.",
        properties: {
          ...sessionIdProps("Required."),
          allow_slugs: {
            type: "array",
            items: { type: "string" },
            description: "Optional replacement allowlist of catalog slugs this session may exec. Omit to keep the current list.",
          },
          allow_ops: {
            type: "array",
            items: { type: "string" },
            description: "Optional replacement allowlist of ops this session may exec. Omit to keep the current list.",
          },
          max_payload_bytes: {
            type: "integer",
            minimum: 1,
            maximum: 1048576,
            description:
              "Optional max payload size in bytes for later exec (integer 1..1048576). Overlay only; not the exec body. Out of range refuses bad_policy.",
          },
          kv_increment: {
            type: "boolean",
            description: "Optional. When true, allow KV increment side effects on later exec. Not an increment itself.",
          },
        },
        required: ["session_id"],
      }),
      outputSchema: toolEnvelopeOutputSchema(
        "Policy body: updated session allow lists and a policy receipt. Refuses session_id required, session_not_found, session_closed, session_expired.",
      ),
    },
    {
      name: "runtime_session_exec",
      description: tdqsDescription({
        action:
          "Raw session exec on an already-open session_id (FragGate-admitted). Not fraggate_call and not runtime_run auto-open",
        when: "you already have a session_id and were asked for raw session exec",
        notFor: "the default agent exec path or opening a session",
        instead: "fraggate_call or runtime_session_open",
        effects:
          "Side effects are operation-dependent (read, write, or refuse). Does not mint a session_id — missing id fails before admit. Sealed sessions refuse session_closed (409); TTL 6h refuses session_expired (410); receipt cap 64 refuses receipt_cap (409). Rate-limited (exec). Binding-only ops stay per-op proxy_fallback. Prefer fraggate_call",
        params:
          "session_id or id, plus slug and op, are required for an explicit exec. A question in q, question, or text with slug omitted asks the mesh router to pick one live Softwares slug and op. That pick does not exec unless confirm=true. dry_run=true returns the pick and writes nothing. payload is optional and engine-specific; leftover keys are not auto-payload the way fraggate_call leftover keys are. Unknown slugs refuse FG-HALLUC-TOOL; stubs refuse FG-STUB. " +
          CONFIRM_PARAM_NOTE,
        returns: "exec result with engine_slug, engine_op, engine_digest, ran_in, receipt, and refusal when gated",
      }),
      inputSchema: withConfirmProperties({
        type: "object",
        additionalProperties: true,
        description:
          "session_id (or id), slug, and op are required. Extra keys besides payload are not treated as the op payload. Mutation requires confirm=true or dry_run=true.",
        properties: {
          ...sessionIdProps("Required."),
          slug: {
            type: "string",
            description:
              "Required catalog slug to exec. Alias: product. Unknown slugs refuse FG-HALLUC-TOOL. This tool does not auto-open.",
          },
          product: {
            type: "string",
            description: "Alias of slug. Do not send two different values.",
          },
          op: {
            type: "string",
            description: "Required allowlisted op. Stubs refuse FG-STUB. UI aliases still forward only after FragGate admit.",
          },
          payload: {
            type: "object",
            additionalProperties: true,
            description:
              "Optional op payload object. Engine-specific. Unlike fraggate_call, leftover top-level keys are not used as payload.",
          },
          request_id: {
            type: "string",
            description:
              "Optional logical request id shared by retries of one action. Same value across attempts. Omitted mints a new id for this exec.",
          },
          attempt_n: {
            type: "integer",
            minimum: 1,
            description:
              "Optional 1-based attempt number. Omitted increments from the prior session receipt with the same request_id, or 1.",
          },
          parent_receipt_id: {
            type: "string",
            nullable: true,
            description:
              "Optional prior attempt receipt hash. Null on the first attempt. Omitted links to the prior session receipt with the same request_id. Not FragGate ledger prev.",
          },
          correlation_id: {
            type: "string",
            nullable: true,
            description: "Optional client correlation id. Sealed on the session receipt. Null when omitted.",
          },
          outcome: {
            type: "string",
            enum: ["retry", "failed", "completed"],
            description:
              "Optional sealed status. completed marks the attempt that finished the action. retry and failed are earlier attempts. Defaults from HTTP status when omitted.",
          },
        },
        required: ["session_id", "slug", "op"],
      }),
      outputSchema: toolEnvelopeOutputSchema(
        "Exec body: session, receipt, engine_slug, engine_op, engine_digest, ran_in, refusal when gated. Errors: session_id required, session_closed, session_expired, receipt_cap, FG-HALLUC-TOOL, FG-STUB.",
      ),
    },
    {
      name: "runtime_session_receipt",
      description: tdqsDescription({
        action: "Read the last receipt only for a raw session — not the full chain",
        when: "the user asked for the latest receipt on an open or sealed session",
        notFor: "the full receipt chain or product output the user did not ask to audit",
        instead: "runtime_session_receipts (full chain) or the product display from fraggate_call",
        effects:
          "Does not mutate the session. Unknown id returns session_not_found. An empty receipt list returns receipt=null rather than inventing one. Prefer product output (display) unless the user asked for the chain",
        params: "session_id or id (aliases) required. No view/limit — this is always the last receipt plus a chain verified flag",
        returns: "the last receipt object (or null) and verified",
      }),
      inputSchema: {
        type: "object",
        additionalProperties: true,
        description: "session_id or id required. Extra keys are ignored.",
        properties: sessionIdProps("Required."),
        required: ["session_id"],
      },
      outputSchema: toolEnvelopeOutputSchema(
        "Last-receipt body: receipt (or null), verified chain flag, public session. Errors: session_id required, session_not_found.",
      ),
    },
    {
      name: "runtime_session_receipts",
      description: tdqsDescription({
        action: "Read the full receipt chain for a raw session — not the last receipt only",
        when: "the user asked for the whole receipt chain",
        notFor: "only the last receipt or ordinary product output",
        instead: "runtime_session_receipt or the product display from fraggate_call",
        effects:
          "Does not mutate the session. Unknown id returns session_not_found. List is the stored chain (cap 64), oldest to newest, plus verified. Prefer product output unless the user asked for the chain",
        params: "session_id or id (aliases) required. No pagination — the cap is the runtime receipt cap, not a cursor",
        returns: "the receipt list (capped at 64) and verified",
      }),
      inputSchema: {
        type: "object",
        additionalProperties: true,
        description: "session_id or id required. Extra keys are ignored. No cursor/limit.",
        properties: sessionIdProps("Required."),
        required: ["session_id"],
      },
      outputSchema: toolEnvelopeOutputSchema(
        "Receipt-chain body: receipts[] (cap 64), verified, public session. Errors: session_id required, session_not_found.",
      ),
    },
    {
      name: "runtime_session_close",
      description: tdqsDescription({
        action:
          "Seal a raw session so further exec or policy on that session_id is rejected. End of the raw lifecycle — not a LOCKSET seal and not a FragGate call",
        when: "the user asked to close the session",
        notFor: "ordinary completion, writing a ChainLock LOCKSET, or default product work",
        instead: "leaving the session to TTL expire (6h), chainlock_seal for a lockset, or fraggate_call for new work",
        effects:
          "Destructive to further exec/policy on that session_id only (session_closed 409). Does not delete receipts. A second close does not reopen — it returns session_closed (409) while the session stays sealed. Missing session returns session_not_found. Prefer leaving sessions to expire unless asked",
        params: "session_id or id (aliases) required. No force flag on the public tool — TTL expiry is the automatic close path. " + CONFIRM_PARAM_NOTE,
        returns: "sealed session status, close receipt, and verified",
      }),
      inputSchema: withConfirmProperties({
        type: "object",
        additionalProperties: true,
        description: "session_id or id required. Extra keys are ignored. This is not chainlock_seal. Mutation requires confirm=true or dry_run=true.",
        properties: sessionIdProps("Required."),
        required: ["session_id"],
      }),
      outputSchema: toolEnvelopeOutputSchema(
        "Close body: sealed session, close receipt, verified. Errors: session_id required, session_not_found, session_closed (already sealed; does not reopen).",
      ),
    },
  ];
}

const SESSION_TOOL_NAMES = new Set([
  "runtime_session_open",
  "runtime_session_policy",
  "runtime_session_exec",
  "runtime_session_receipt",
  "runtime_session_receipts",
  "runtime_session_close",
]);

export async function callSessionTool(env, name, args, origin, deps) {
  if (!SESSION_TOOL_NAMES.has(name)) return null;
  const base = (origin || "https://aziel-runtime.vibelock.workers.dev").replace(/\/$/, "");
  const sid = args && (args.session_id || args.id);
  const tokenHeaders = copyTokenHeaders(deps && deps.request, {});
  if (args && (args.runtime_token || args.RUNTIME_TOKEN || args.operator_token)) {
    return {
      status: 400,
      text: JSON.stringify({
        ok: false,
        error: "operator token is header-only",
        code: "TOKEN-BODY-REFUSED",
        hint: "Authorization: Bearer … or X-Aziel-Runtime-Token",
      }),
      target: base + "/v1/session",
    };
  }
  if (name === "runtime_session_open") {
    const req = new Request(base + "/v1/session/open", {
      method: "POST",
      headers: { "content-type": "application/json", ...tokenHeaders },
      body: JSON.stringify(args && typeof args === "object" ? args : {}),
    });
    const res = await handleSessionRequest(req, env, deps);
    return { status: res.status, text: await res.text(), target: base + "/v1/session/open" };
  }
  if (!sid) throw new Error("session_id required");
  const map = {
    runtime_session_policy: { method: "POST", path: `/v1/session/${sid}/policy` },
    runtime_session_exec: { method: "POST", path: `/v1/session/${sid}/exec` },
    runtime_session_receipt: { method: "GET", path: `/v1/session/${sid}/receipt` },
    runtime_session_receipts: { method: "GET", path: `/v1/session/${sid}/receipts` },
    runtime_session_close: { method: "POST", path: `/v1/session/${sid}/close` },
  };
  const spec = map[name];
  if (!spec) return null;
  const body = { ...(args || {}) };
  delete body.session_id;
  delete body.id;
  const init = {
    method: spec.method,
    headers: { "content-type": "application/json", ...tokenHeaders, "x-aziel-auto-infra": "caller" },
  };
  if (spec.method === "POST") init.body = JSON.stringify(body);
  const req = new Request(base + spec.path, init);
  const res = await handleSessionRequest(req, env, deps);
  return { status: res.status, text: await res.text(), target: base + spec.path };
}
