/**
 * Repair register: SEC-002, 003, 005, 006, 008, 009, 016, 017, 019, 020, 057, 058, 059, 062, 063.
 * Author: Aziel Eliab.
 */
import { withHttpConfirm } from "./http-confirm.mjs";
import assert from "node:assert/strict";
import { attachWorkspace, resolveCallerWorkspace } from "../src/workspace.js";
import { memorySessionNamespace } from "../src/session-do.js";
import { authorizeOperation, clientIp, operationAuthClass, rateKeyOf, rateLimitDecision } from "../src/production.js";
import { evaluateMutateSafeguard, isExplicitConfirm } from "../src/mcp-safeguard.js";
import { memoryRateQuotaNamespace, privilegedRateLimitDecision, takeDistributedRateSlot } from "../src/rate-quota.js";
import { visitorId } from "../src/packed-catalog.js";
import {
  appendActReceipt,
  corpusCanonical,
  corpusMetadataFromEvent,
  hashCorpusReceipt,
  mintFromHttp,
  outputSentenceFromVerdict,
  publishLibraryReceipt,
  applicationVerdict,
  readApplicationVerdict,
  requestSentenceForStatus,
  SENSITIVE_PUBLIC_TEXT,
} from "../src/library-receipts.js";
import { ZERO_HASH } from "../src/session-core.js";
import { ENGINE_ISOLATION, compartmentEngineEnv, executeLocal } from "../src/engines/runner.js";
import { ENGINE_RUNNERS } from "../src/engines/registry.js";
import { hashGet, hashPut, resetHashStore } from "../src/engines/hash-store.js";
import { resetAzosSessions, sessionOpen, sessionStatus } from "../src/engines/azos/session.js";
import { resetAzhubStore } from "../src/engines/azhub/engine.js";

const handler = (await import("../src/index.js")).default.fetch;
const origin = "https://aziel-runtime.example";
const TOKEN = "repair-operator-token";
const OTHER = "repair-other-token";

function envWith(extra = {}) {
  const env = { ...extra };
  env.SESSION = memorySessionNamespace(env);
  return env;
}

async function call(env, path, method, body, headers = {}) {
  const res = await handler(
    new Request(origin + path, {
      method,
      headers: { "content-type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(withHttpConfirm(path, body)),
    }),
    env,
  );
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

function bearer(token) {
  return { Authorization: "Bearer " + token };
}

// --- SEC-002, SEC-005, SEC-019: per-operation matrix, every configuration ---
const configs = [
  { name: "flag-off-no-secret", env: {} },
  { name: "flag-off-secret", env: { RUNTIME_TOKEN: TOKEN } },
  { name: "flag-zero-secret", env: { REQUIRE_TOKEN: "0", RUNTIME_TOKEN: TOKEN } },
  { name: "flag-false-secret", env: { REQUIRE_TOKEN: "false", RUNTIME_TOKEN: TOKEN } },
  { name: "flag-on-no-secret", env: { REQUIRE_TOKEN: "1" } },
  { name: "flag-on-secret", env: { REQUIRE_TOKEN: "1", RUNTIME_TOKEN: TOKEN } },
];

for (const cfg of configs) {
  const env = envWith(cfg.env);
  const health = await call(env, "/v1/health", "GET");
  assert.equal(health.status, 200, cfg.name + " health");
  const catalog = await call(env, "/v1/catalog.json", "GET");
  assert.equal(catalog.status, 200, cfg.name + " catalog");
  const listed = await call(env, "/v1/fraggate/list", "GET");
  assert.equal(listed.status, 200, cfg.name + " fraggate list");

  const secret = Boolean(cfg.env.RUNTIME_TOKEN);
  const absent = await call(env, "/v1/session/open", "POST", {});
  const wrong = await call(env, "/v1/session/open", "POST", {}, bearer(OTHER));
  const query = await call(env, "/v1/session/open?token=" + TOKEN, "POST", {}, secret ? bearer(TOKEN) : {});
  assert.equal(query.status, 400, cfg.name + " query token");
  assert.equal(query.data.code, "TOKEN-QUERY-REFUSED");
  if (!secret) {
    assert.equal(absent.status, 503, cfg.name + " absent");
    assert.equal(absent.data.code, "token_not_configured");
    assert.equal(wrong.status, 503, cfg.name + " wrong without secret");
  } else {
    assert.equal(absent.status, 401, cfg.name + " absent");
    assert.equal(absent.data.code, "token_required");
    assert.equal(wrong.status, 401, cfg.name + " wrong");
    assert.equal(wrong.data.code, "token_mismatch");
    const valid = await call(env, "/v1/session/open", "POST", {}, bearer(TOKEN));
    assert.equal(valid.status, 200, cfg.name + " valid open");
    const id = valid.data.session.id;
    const peek = await call(env, `/v1/session/${id}/receipts`, "GET");
    assert.equal(peek.status, 401, cfg.name + " private read absent");
    const peeked = await call(env, `/v1/session/${id}/receipts`, "GET", undefined, bearer(TOKEN));
    assert.equal(peeked.status, 200, cfg.name + " private read valid");
    assert.ok(Array.isArray(peeked.data.receipts));
    const pushAbsent = await call(env, "/v1/tether/push", "POST", {});
    assert.equal(pushAbsent.status, 401, cfg.name + " tether absent");
    const pushWrong = await call(env, "/v1/tether/push", "POST", {}, bearer(OTHER));
    assert.equal(pushWrong.status, 401, cfg.name + " tether wrong");
    const pushOk = await call(env, "/v1/tether/push", "POST", {}, bearer(TOKEN));
    assert.notEqual(pushOk.status, 401, cfg.name + " tether valid is not an auth refusal");
    assert.notEqual(pushOk.status, 503, cfg.name + " tether valid is not token_not_configured");
  }
  const klass = operationAuthClass("/v1/health", "GET");
  assert.equal(klass, "public-read");
  assert.equal(operationAuthClass("/v1/tether/push", "POST"), "privileged");
  assert.equal(operationAuthClass("/v1/session/open", "POST"), "privileged");
  const pub = authorizeOperation(new Request(origin + "/v1/health"), env);
  assert.equal(pub.ok, true);
  assert.equal(pub.class, "public-read");
}

// --- SEC-006: explicit confirm, separate from auth ---
for (const value of ["true", "yes", 1, "1", "TRUE", false, null, undefined]) {
  assert.equal(isExplicitConfirm(value), false, "ambiguous confirm " + String(value));
  const gate = evaluateMutateSafeguard("runtime_session_open", { confirm: value });
  assert.equal(gate.gated, true, "confirm " + String(value));
  assert.equal(gate.envelope.code, "MCP-CONFIRM-REQUIRED");
}
assert.equal(isExplicitConfirm(true), true);
const confirmed = evaluateMutateSafeguard("runtime_session_open", { confirm: true });
assert.equal(confirmed.confirmed, true);
assert.equal(confirmed.gated, false);
const confirmNotAuth = await call(envWith({ RUNTIME_TOKEN: TOKEN }), "/v1/session/open", "POST", { confirm: true });
assert.equal(confirmNotAuth.status, 401);
assert.equal(confirmNotAuth.data.code, "token_required");

// --- SEC-003, SEC-008: public receipt metadata allowlist ---
const leak = "super-secret-note";
const sess = "sess_" + "ab".repeat(16);
const leakedPath = `/v1/session/${sess}/exec`;
const minted = await mintFromHttp(
  new Request(origin + leakedPath + "?token=" + leak, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      slug: leak,
      op: "steal-" + leak,
      tool: leak,
      request_id: leak,
      note: leak,
    }),
  }),
  new Response(JSON.stringify({ ok: false, code: "MCP-CONFIRM-REQUIRED", error: leak }), { status: 200 }),
  { tool: leak + ":steal", mcp_method: leak },
);
const mintedText = JSON.stringify(minted);
assert.equal(String(SENSITIVE_PUBLIC_TEXT), "/secret|password|token|bearer|authorization|cookie/i");
for (const word of ["secret", "password", "token", "bearer", "authorization", "cookie"]) {
  assert.equal(SENSITIVE_PUBLIC_TEXT.test("note-" + word + "-x"), true, word);
  SENSITIVE_PUBLIC_TEXT.lastIndex = 0;
}
SENSITIVE_PUBLIC_TEXT.lastIndex = 0;
assert.equal(SENSITIVE_PUBLIC_TEXT.test("foldlock-health"), false);

assert.equal(mintedText.includes(leak), false);
assert.equal(mintedText.includes(sess), false);
assert.equal(minted.event.path, "/v1/session/{id}/exec");
assert.equal(minted.event.tool, "runtime_session");
assert.equal(minted.event.verdict, "refused");
assert.match(minted.output, /^Refused/);
assert.doesNotMatch(minted.output, /Returned 200/);

const calls = [];
const published = await publishLibraryReceipt(
  { RECEIPT_APPEND_TOKEN: "append-token" },
  {
    action: "Listed the registry. " + leak,
    output: "Accepted. Transport status was 200.",
    path: leakedPath,
    method: "POST",
    tool: leak,
    surface: leak,
    status: 200,
  },
  async (url, init) => {
    if (String(url).includes("/tip")) return new Response(JSON.stringify({ ok: true, hash: "cd".repeat(32) }), { status: 200 });
    const body = JSON.parse(init.body);
    calls.push(body);
    return new Response(JSON.stringify({ ok: true, isolated: false, receipt: { hash: body.hash } }), { status: 200 });
  },
);
assert.equal(published.published, true);
assert.equal(published.principal_chain, true);
const wire = JSON.stringify(calls[0]);
assert.equal(wire.includes(leak), false);
assert.equal(wire.includes(sess), false);
assert.equal(calls[0].path, "/v1/session/{id}/exec");
assert.equal(calls[0].metadata.path, "/v1/session/{id}/exec");
assert.equal(calls[0].tool || "", "");
assert.equal(calls[0].event.path, "/v1/session/{id}/exec");

// --- SEC-057, SEC-058, SEC-059 ---
const action = "FragGate executed a CallEnvelope.";
const output = "Accepted. Transport status was 200.";
const metadata = corpusMetadataFromEvent({
  surface: "fraggate",
  path: "/v1/fraggate/call",
  method: "POST",
  status: 200,
  tool: "fraggate_call",
  runtime_version: "2.0.0-rc1",
});
const corpusHash = await hashCorpusReceipt({ action, output, metadata, previous_hash: ZERO_HASH });
const again = await hashCorpusReceipt({ action, output, metadata, previous_hash: ZERO_HASH });
assert.equal(corpusHash, again);
assert.equal(
  corpusCanonical({ action, output, metadata, previous_hash: ZERO_HASH }),
  corpusCanonical({ previous_hash: ZERO_HASH, metadata, output, action }),
);

const isolated = await appendActReceipt(
  { RECEIPT_APPEND_TOKEN: "append-token" },
  {
    request: action,
    output,
    previous_hash: ZERO_HASH,
    event: { surface: "fraggate", path: "/v1/fraggate/call", method: "POST", status: 200, tool: "fraggate_call" },
  },
  async () =>
    new Response(JSON.stringify({ ok: false, isolated: true, receipt: { hash: corpusHash, isolated: true } }), { status: 200 }),
);
assert.equal(isolated.published, false);
assert.equal(isolated.principal_chain, false);
assert.equal(isolated.isolated, true);
assert.equal(isolated.ok, false);

const refusedHttp = await appendActReceipt(
  { RECEIPT_APPEND_TOKEN: "append-token" },
  {
    request: action,
    output,
    previous_hash: ZERO_HASH,
    event: { surface: "fraggate", path: "/v1/fraggate/call", method: "POST", status: 200, tool: "fraggate_call" },
  },
  async () => new Response(JSON.stringify({ ok: false, error: "rejected" }), { status: 200 }),
);
assert.equal(refusedHttp.published, false);
assert.equal(refusedHttp.refused, true);
assert.equal(refusedHttp.ok, false);

const mismatch = await appendActReceipt(
  { RECEIPT_APPEND_TOKEN: "append-token" },
  {
    request: action,
    output,
    previous_hash: ZERO_HASH,
    event: { surface: "fraggate", path: "/v1/fraggate/call", method: "POST", status: 200, tool: "fraggate_call" },
  },
  async () => new Response(JSON.stringify({ ok: true, receipt: { hash: "ee".repeat(32) } }), { status: 201 }),
);
assert.equal(mismatch.schema_refused, true);
assert.equal(mismatch.published, false);

const mcpRefusal = applicationVerdict(200, {
  jsonrpc: "2.0",
  result: { isError: true, structuredContent: { ok: false, code: "MCP-CONFIRM-REQUIRED" } },
});
assert.equal(mcpRefusal.verdict, "refused");
const sentence = outputSentenceFromVerdict(mcpRefusal);
assert.match(sentence, /Refused MCP-CONFIRM-REQUIRED/);
assert.match(sentence, /Transport status was 200/);
assert.doesNotMatch(sentence, /Returned 200/);
assert.doesNotMatch(sentence, /Accepted/);

const hallucBody = {
  jsonrpc: "2.0",
  id: 1,
  error: { code: -32602, message: "Unknown tool: not-a-tool", data: { ok: false, code: "FG-HALLUC-TOOL" } },
};
const halluc = applicationVerdict(200, hallucBody);
assert.equal(halluc.verdict, "refused");
assert.equal(halluc.code, "FG-HALLUC-TOOL");
const hallucMint = await mintFromHttp(
  new Request(origin + "/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "not-a-tool" } }),
  }),
  new Response(JSON.stringify(hallucBody), { status: 200 }),
  { mcp_method: "tools/call" },
);
assert.equal(hallucMint.event.verdict, "refused");
assert.match(hallucMint.output, /Refused FG-HALLUC-TOOL/);
assert.doesNotMatch(hallucMint.output, /Accepted/);

const batchBody = [
  { jsonrpc: "2.0", id: 1, error: { code: -32602, data: { ok: false, code: "FG-HALLUC-TOOL" } } },
  { jsonrpc: "2.0", id: 2, result: { isError: true } },
];
const batchVerdict = applicationVerdict(200, batchBody);
assert.equal(batchVerdict.verdict, "refused");
assert.equal(batchVerdict.code, "FG-HALLUC-TOOL");
const batchMint = await mintFromHttp(
  new Request(origin + "/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: "[]" }),
  new Response(JSON.stringify(batchBody), { status: 200 }),
  { mcp_method: "tools/call" },
);
assert.equal(batchMint.event.verdict, "refused");
assert.doesNotMatch(batchMint.output, /Accepted/);
assert.equal(applicationVerdict(200, { data: { ok: false, code: "FG-HALLUC-TOOL" } }).verdict, "refused");

for (const http of [400, 401, 503]) {
  const refusedMint = await mintFromHttp(
    new Request(origin + "/v1/session/open", { method: "POST" }),
    new Response(JSON.stringify({ ok: false, code: "token_required" }), { status: http }),
  );
  const text = refusedMint.request + " " + refusedMint.output;
  assert.equal(/\brecorded\b/i.test(text), false, "status " + http);
  assert.match(refusedMint.request, /was refused/);
  assert.match(refusedMint.output, /Refused/);
}
assert.equal(requestSentenceForStatus({ method: "POST", path: "/v1/session/open", surface: "http" }, 401).includes("recorded"), false);

const errorOnly = applicationVerdict(200, {
  jsonrpc: "2.0",
  id: 9,
  error: { code: -32603, message: "Internal error" },
});
assert.equal(errorOnly.verdict, "refused");

const isErrorOnly = applicationVerdict(200, {
  jsonrpc: "2.0",
  id: 10,
  result: { isError: true, content: [{ type: "text", text: "no" }] },
});
assert.equal(isErrorOnly.verdict, "refused");

const laterBatch = applicationVerdict(200, [
  { jsonrpc: "2.0", id: 1, result: { ok: true } },
  { jsonrpc: "2.0", id: 2, error: { code: -32602, message: "Unknown tool" } },
]);
assert.equal(laterBatch.verdict, "refused");

function fgOk(inner) {
  return { ok: true, code: "FG-OK", door: "fraggate", result: inner };
}
function mcpOf(inner) {
  return {
    jsonrpc: "2.0",
    id: 11,
    result: {
      isError: false,
      structuredContent: { code: "FG-OK", result: fgOk(inner) },
    },
  };
}
function nestOk(levels) {
  let node = { ok: true, code: "AZHUB-PLACED" };
  for (let i = 0; i < levels; i++) node = { ok: true, result: node };
  return node;
}
function nestUnderSuccess(marker, depth) {
  let node = marker;
  for (let i = 0; i < depth; i++) node = { ok: true, result: node };
  return node;
}
const bareMarkers = [
  ["ok false", { ok: false, code: "X-REFUSED" }, "X-REFUSED"],
  ["code-only", { code: "X-ONLY" }, "X-ONLY"],
  ["status refused", { status: "refused" }, ""],
  ["verdict refuse", { verdict: "refuse" }, ""],
  ["error string", { error: "region missing" }, ""],
];
for (const [name, marker, code] of bareMarkers) {
  for (let depth = 0; depth <= 8; depth++) {
    const body = nestUnderSuccess(marker, depth);
    const want = depth === 0 ? "refused" : "unconfirmed";
    const rest = applicationVerdict(200, body);
    assert.equal(rest.verdict, want, "rest " + name + " d" + depth);
    if (depth === 0) assert.equal(rest.code, code, name);
    assert.notEqual(rest.verdict, "accepted", "rest " + name + " d" + depth);
    const mcp = applicationVerdict(200, {
      jsonrpc: "2.0",
      id: 11,
      result: { isError: false, structuredContent: body },
    });
    assert.equal(mcp.verdict, want, "mcp " + name + " d" + depth);
    assert.notEqual(mcp.verdict, "accepted", "mcp " + name + " d" + depth);
  }
}
assert.equal(applicationVerdict(200, { ok: true, data: { ok: true, isError: true } }).verdict, "unconfirmed");
assert.equal(applicationVerdict(200, { ok: true, result: { ok: false, code: "X-REFUSED" } }).verdict, "unconfirmed");
assert.equal(applicationVerdict(200, { ok: true, structuredContent: { ok: false, code: "X-REFUSED" } }).verdict, "unconfirmed");
assert.equal(applicationVerdict(200, { ok: true, result: null }).verdict, "accepted");
assert.equal(applicationVerdict(200, { ok: true, result: {} }).verdict, "accepted");
assert.equal(applicationVerdict(200, { ok: true, result: [] }).verdict, "accepted");
assert.equal(applicationVerdict(200, { ok: true, result: [{}] }).verdict, "accepted");
assert.equal(applicationVerdict(200, fgOk(null)).verdict, "accepted");
assert.equal(applicationVerdict(200, fgOk([])).verdict, "accepted");
assert.equal(applicationVerdict(200, fgOk([{}])).verdict, "accepted");
assert.equal(applicationVerdict(200, fgOk({ ok: false, code: "X-REFUSED" })).verdict, "refused");
for (const key of ["result", "data", "output", "structuredContent"]) {
  const body = { ok: true, [key]: [{ ok: false, code: "X-REFUSED" }] };
  const verdict = applicationVerdict(200, body);
  assert.equal(verdict.verdict, "unconfirmed", key);
  assert.notEqual(verdict.verdict, "accepted", key);
}
assert.equal(applicationVerdict(200, fgOk([{ ok: false, code: "X-REFUSED" }])).verdict, "unconfirmed");
assert.equal(applicationVerdict(200, mcpOf([{ ok: false, code: "X-REFUSED" }])).verdict, "unconfirmed");
assert.equal(
  applicationVerdict(200, {
    jsonrpc: "2.0",
    id: 12,
    result: {
      isError: false,
      structuredContent: { ok: true, result: [{ ok: false, code: "X-REFUSED" }] },
    },
  }).verdict,
  "unconfirmed",
);
const bareArrayRefusals = [
  ["result ok false", { result: [{ ok: false }] }, "refused"],
  ["data ok false", { data: [{ ok: false }] }, "refused"],
  ["result refused string", { result: ["refused"] }, "refused"],
  ["result status refused", { result: [{ status: "refused" }] }, "refused"],
  ["result structuredContent array", { result: { structuredContent: [{ ok: false }] } }, "refused"],
  [
    "result structuredContent result array",
    { result: { structuredContent: { result: [{ ok: false }] } } },
    "refused",
  ],
  ["jsonrpc result array", { jsonrpc: "2.0", result: [{ ok: false }] }, "refused"],
  ["items array", { items: [{ ok: false }] }, "refused"],
  ["results array", { results: [{ ok: false }] }, "refused"],
  ["results status", { results: [{ status: "refused" }] }, "refused"],
  ["items string", { items: ["refused"] }, "refused"],
  ["result items", { result: { items: [{ ok: false }] } }, "refused"],
  ["data results", { data: { results: [{ status: "refused" }] } }, "refused"],
  ["output items", { output: { items: ["refused"] } }, "refused"],
  ["success items", { ok: true, items: [{ ok: false }] }, "unconfirmed"],
  ["success results", { ok: true, results: [{ status: "refused" }] }, "unconfirmed"],
];
for (const [name, body, want] of bareArrayRefusals) {
  const verdict = applicationVerdict(200, body);
  assert.equal(verdict.verdict, want, name);
  assert.notEqual(verdict.verdict, "accepted", name);
}
const batchArrayRefusal = applicationVerdict(200, [{ result: [{ ok: false }] }]);
assert.equal(batchArrayRefusal.verdict, "refused");
assert.notEqual(batchArrayRefusal.verdict, "accepted");
const mcpStructuredArray = applicationVerdict(200, {
  jsonrpc: "2.0",
  id: 13,
  result: {
    isError: false,
    content: [{ type: "text", text: "no" }],
    structuredContent: [{ ok: false }],
  },
});
assert.equal(mcpStructuredArray.verdict, "refused");
assert.notEqual(mcpStructuredArray.verdict, "accepted");
const mcpCodeOnly = applicationVerdict(200, mcpOf({ code: "AIH-REGION-REQUIRED" }));
assert.equal(mcpCodeOnly.verdict, "refused");
assert.equal(mcpCodeOnly.code, "AIH-REGION-REQUIRED");
assert.equal(applicationVerdict(200, fgOk({ ok: true, code: "AZHUB-PLACED" })).verdict, "accepted");
assert.equal(applicationVerdict(200, fgOk({ product: "azhub", name: "AZHub" })).verdict, "accepted");
assert.equal(applicationVerdict(200, fgOk({})).verdict, "accepted");
assert.equal(applicationVerdict(200, { ok: true, status: "refused" }).verdict, "refused");
assert.equal(applicationVerdict(200, { ok: true, error: "region missing" }).verdict, "refused");
assert.equal(applicationVerdict(200, { ok: true, isError: true }).verdict, "refused");
for (const shapeless of [{}, [], [null], 0, 42, true, false]) {
  const verdict = applicationVerdict(200, shapeless);
  assert.equal(verdict.verdict, "unconfirmed", JSON.stringify(shapeless));
  assert.notEqual(verdict.verdict, "accepted");
}
const pastDepth = applicationVerdict(200, nestUnderSuccess({ ok: true, code: "AZHUB-PLACED" }, 9));
assert.equal(pastDepth.verdict, "unconfirmed");
const withinDepth = applicationVerdict(200, nestUnderSuccess({ ok: true, code: "AZHUB-PLACED" }, 8));
assert.equal(withinDepth.verdict, "accepted");
const emptyBody = await readApplicationVerdict(new Response("", { status: 200 }));
const junkBody = await readApplicationVerdict(new Response("not-json", { status: 201 }));
assert.equal(emptyBody.verdict, "unconfirmed");
assert.equal(junkBody.verdict, "unconfirmed");
assert.equal(outputSentenceFromVerdict(emptyBody), "Completed with outcome unconfirmed at transport status 200.");
assert.equal(outputSentenceFromVerdict(junkBody), "Completed with outcome unconfirmed at transport status 201.");
assert.equal(applicationVerdict(200, null).verdict, "unconfirmed");
const unconfirmedMint = await mintFromHttp(
  new Request(origin + "/v1/fraggate/call", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  }),
  new Response("{}", { status: 200 }),
);
assert.equal(unconfirmedMint.event.verdict, "unconfirmed");
assert.equal(unconfirmedMint.request, "POST /v1/fraggate/call was not confirmed.");
assert.equal(unconfirmedMint.output, "Completed with outcome unconfirmed at transport status 200.");
assert.equal(outputSentenceFromVerdict({ verdict: "unconfirmed", http: 200, code: "" }), unconfirmedMint.output);
assert.equal(
  requestSentenceForStatus({ method: "POST", path: "/v1/fraggate/call", surface: "fraggate" }, 200, { verdict: "unconfirmed" }),
  unconfirmedMint.request,
);

const httpGuard = applicationVerdict(400, { ok: true, result: { ok: true, code: "FG-OK" } });
assert.equal(httpGuard.verdict, "refused");
assert.equal(applicationVerdict(200, { ok: true, result: { ok: true } }).verdict, "accepted");

const recordedPosts = [];
await appendActReceipt(
  { RECEIPT_APPEND_TOKEN: "append-token" },
  {
    request: "MESH-VAULT lite recorded POST /v1/mesh/join.",
    output: "The runtime recorded an outcome.",
    previous_hash: ZERO_HASH,
    event: { surface: "http", path: "/v1/session/open", method: "POST", status: 401, tool: "" },
  },
  async (_url, init) => {
    const posted = JSON.parse(init.body);
    recordedPosts.push(posted);
    return new Response(JSON.stringify({ ok: true, receipt: { hash: posted.hash } }), { status: 200 });
  },
);
assert.equal(recordedPosts.length, 1);
assert.equal(/\brecorded\b/i.test(recordedPosts[0].action), false);
assert.equal(/\brecorded\b/i.test(recordedPosts[0].output), false);
assert.match(recordedPosts[0].action, /was refused/);
assert.match(recordedPosts[0].output, /^Refused/);

const missingHash = await appendActReceipt(
  { RECEIPT_APPEND_TOKEN: "append-token" },
  {
    request: action,
    output,
    previous_hash: ZERO_HASH,
    event: { surface: "fraggate", path: "/v1/fraggate/call", method: "POST", status: 200, tool: "fraggate_call" },
  },
  async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
);
assert.equal(missingHash.published, false);
assert.equal(missingHash.unconfirmed, true);
assert.equal(missingHash.principal_chain, false);
assert.equal(missingHash.hash_match, false);
assert.equal(missingHash.ok, false);

const latticeMint = await mintFromHttp(
  new Request(origin + "/v1/lattice/wrap", { method: "POST" }),
  new Response(JSON.stringify({ ok: false, code: "LATTICE-REMOTE-OFF" }), { status: 403 }),
);
assert.match(latticeMint.request, /was refused/);
assert.doesNotMatch(latticeMint.request, /accepted/);
assert.match(latticeMint.output, /Refused LATTICE-REMOTE-OFF/);

const rateMint = await mintFromHttp(
  new Request(origin + "/v1/fraggate/call", { method: "POST" }),
  new Response(JSON.stringify({ ok: false, code: "RATE-DEGRADED" }), { status: 429 }),
);
assert.match(rateMint.request, /was refused/);
assert.doesNotMatch(rateMint.request, /executed/);
assert.doesNotMatch(rateMint.request, /accepted/);
assert.match(rateMint.output, /Refused RATE-DEGRADED/);

async function mintedDoor(path, body) {
  const raw = JSON.stringify(withHttpConfirm(path, body));
  const res = await handler(
    new Request(origin + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: raw,
    }),
    envWith({}),
  );
  const data = await res.clone().json();
  const minted = await mintFromHttp(
    new Request(origin + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: raw,
    }),
    res,
  );
  return { status: res.status, data, minted };
}

const restDoor = await mintedDoor("/v1/fraggate/call", { slug: "azhub", op: "place_module", payload: {} });
assert.equal(restDoor.status, 200);
assert.equal(restDoor.data.ok, true);
assert.equal(restDoor.data.code, "FG-OK");
assert.equal(restDoor.data.result.ok, false);
assert.equal(restDoor.data.result.refused, true);
assert.equal(restDoor.data.result.code, "AIH-REGION-REQUIRED");
assert.equal(restDoor.minted.event.verdict, "refused");
assert.match(restDoor.minted.output, /Refused AIH-REGION-REQUIRED/);
assert.doesNotMatch(restDoor.minted.output, /Accepted/);
assert.match(restDoor.minted.request, /was refused/);
assert.doesNotMatch(restDoor.minted.request, /executed/);
assert.doesNotMatch(restDoor.minted.request, /accepted/);

const mcpDoor = await mintedDoor("/mcp", {
  jsonrpc: "2.0",
  id: 7,
  method: "tools/call",
  params: {
    name: "fraggate_call",
    arguments: { slug: "azhub", op: "place_module", confirm: true, payload: {} },
  },
});
assert.equal(mcpDoor.status, 200);
const mcpInner = mcpDoor.data.result.structuredContent.result.result;
assert.equal(mcpDoor.data.result.structuredContent.result.ok, true);
assert.equal(mcpDoor.data.result.structuredContent.result.code, "FG-OK");
assert.equal(mcpDoor.data.result.isError, false);
assert.equal(mcpInner.ok, false);
assert.equal(mcpInner.refused, true);
assert.equal(mcpInner.code, "AIH-REGION-REQUIRED");
assert.equal(mcpDoor.minted.event.verdict, "refused");
assert.match(mcpDoor.minted.output, /Refused AIH-REGION-REQUIRED/);
assert.doesNotMatch(mcpDoor.minted.output, /Accepted/);
assert.match(mcpDoor.minted.request, /was refused/);

const healthDoor = await mintedDoor("/v1/fraggate/call", { slug: "peacelock", op: "health", payload: {} });
assert.equal(healthDoor.status, 200);
assert.equal(healthDoor.data.ok, true);
assert.equal(healthDoor.data.code, "FG-OK");
assert.equal(healthDoor.minted.event.verdict, "accepted");
assert.match(healthDoor.minted.output, /^Accepted/);

// --- SEC-009, SEC-017 ---
resetAzhubStore();
const iso = envWith({ RUNTIME_TOKEN: TOKEN, USES: { get: async () => null, put: async () => {} } });
const openA = await call(iso, "/v1/session/open", "POST", {}, bearer(TOKEN));
const openB = await call(iso, "/v1/session/open", "POST", {}, bearer(TOKEN));
const idA = openA.data.session.id;
const idB = openB.data.session.id;
assert.notEqual(idA, idB);
const place = await call(
  iso,
  `/v1/session/${idA}/exec`,
  "POST",
  { confirm: true, slug: "azhub", op: "place_module", payload: { region: "core", module_id: "only-a" } },
  bearer(TOKEN),
);
assert.equal(place.status, 200, JSON.stringify(place.data));
assert.equal(place.data.result.isolation.principal, "session");
assert.equal(place.data.result.isolation.shared_operator_custody, false);
assert.equal(place.data.result.isolation.revocable, true);
const readB = await call(
  iso,
  `/v1/session/${idB}/exec`,
  "POST",
  { confirm: true, slug: "azhub", op: "region_list", payload: {} },
  bearer(TOKEN),
);
const idsB = (readB.data.result.regions || []).flatMap((r) => (r.modules || []).map((m) => m.id));
assert.equal(idsB.includes("only-a"), false);
const stranger = await call(iso, `/v1/session/${idA}/receipts`, "GET");
assert.equal(stranger.status, 401);
const closed = await call(iso, `/v1/session/${idA}/close`, "POST", { confirm: true }, bearer(TOKEN));
assert.equal(closed.status, 200);
const after = await call(
  iso,
  `/v1/session/${idA}/exec`,
  "POST",
  { confirm: true, slug: "azhub", op: "region_list", payload: {} },
  bearer(TOKEN),
);
assert.equal(after.status, 409);
const opWs = await resolveCallerWorkspace({
  request: new Request(origin + "/v1/fraggate/call", { method: "POST", headers: bearer(TOKEN) }),
  env: iso,
});
assert.equal(opWs.workspace.shared_operator_custody, true);
assert.equal(opWs.workspace.principal, "operator");
assert.match(opWs.workspace.note, /Shared custody/);
assert.match(opWs.workspace.note, /owner decision/);

// --- SEC-016 ---
const boom = {
  getByName() {
    return {
      async take() {
        throw new Error("durable object down");
      },
      async fetch() {
        throw new Error("durable object down");
      },
    };
  },
};
const down = await privilegedRateLimitDecision({ RATE: boom, RUNTIME_TOKEN: TOKEN }, new Request(origin + "/v1/session/open"), "open");
assert.equal(down.ok, false);
assert.equal(down.code, "RATE-DEGRADED");
assert.equal(down.enforcement, "fail-closed");
assert.equal(down.degradation_explicit, true);
const readDown = await takeDistributedRateSlot({ RATE: boom }, "fraggate_read", "203.0.113.9", 5);
assert.equal(readDown.rate_backend, "isolate-fallback");
assert.equal(readDown.degraded, true);
assert.equal(readDown.degradation_explicit, true);
assert.equal(readDown.ok, true);
const unbound = await privilegedRateLimitDecision({ RUNTIME_TOKEN: TOKEN }, new Request(origin + "/v1/session/open", { headers: { "CF-Connecting-IP": "203.0.113.8" } }), "open");
assert.equal(unbound.ok, true);
assert.equal(unbound.rate_backend, "isolate");
assert.equal(unbound.degraded, false);
assert.equal(unbound.degradation_explicit, true);
assert.equal(unbound.durable_quota, false);
const shared = memoryRateQuotaNamespace();
const durable = await takeDistributedRateSlot({ RATE: shared }, "open", "203.0.113.8", 1);
assert.equal(durable.ok, true);
assert.equal(durable.rate_backend, "durable-object");
const durableStop = await takeDistributedRateSlot({ RATE: shared }, "open", "203.0.113.8", 1);
assert.equal(durableStop.ok, false);
assert.equal(durableStop.enforcement, "durable-object");

// --- SEC-020 ---
const spoofA = new Request(origin + "/", { headers: { "X-Forwarded-For": "198.51.100.10", "CF-Connecting-IP": "203.0.113.50" } });
const spoofB = new Request(origin + "/", { headers: { "X-Forwarded-For": "198.51.100.11", "CF-Connecting-IP": "203.0.113.50" } });
assert.equal(clientIp(spoofA), clientIp(spoofB));
assert.equal(clientIp(spoofA), "203.0.113.50");
const onlyA = new Request(origin + "/", { headers: { "X-Forwarded-For": "198.51.100.10" } });
const onlyB = new Request(origin + "/", { headers: { "X-Forwarded-For": "198.51.100.99" } });
assert.equal(clientIp(onlyA), "local");
assert.equal(clientIp(onlyB), "local");
assert.equal(await visitorId(onlyA), await visitorId(onlyB));
const quotaEnv = { __aziel_rate_limits: { open: 1 } };
const first = rateLimitDecision(quotaEnv, onlyA, "open");
const rotated = rateLimitDecision(quotaEnv, onlyB, "open");
assert.equal(first.rate_key, rotated.rate_key);
assert.equal(rotated.ok, false);
assert.equal(rateKeyOf(clientIp(onlyA)), rateKeyOf(clientIp(onlyB)));

// --- SEC-062 ---
const buf = new Uint8Array([7, 8, 9]);
const thrown = new Uint8Array([4, 5, 6]);
const previous = ENGINE_RUNNERS.sec062probe;
ENGINE_RUNNERS.sec062probe = {
  ops: ["boom"],
  run(_op, _payload, scratch) {
    scratch.push(buf);
    scratch.push(thrown);
    return { toJSON() { throw new Error("serialize-" + "boom"); } };
  },
};
let serializeThrew = false;
try {
  await executeLocal({ slug: "sec062probe", op: "boom", payload: {}, env: { RUNTIME_TOKEN: TOKEN } });
} catch (err) {
  serializeThrew = /serialize-boom/.test(String(err && err.message));
}
assert.equal(serializeThrew, true);
assert.deepEqual([...buf], [0, 0, 0]);
assert.deepEqual([...thrown], [0, 0, 0]);
const buf2 = new Uint8Array([1, 2, 3]);
ENGINE_RUNNERS.sec062probe = {
  ops: ["throw"],
  run() {
    const scratch = arguments[2];
    scratch.push(buf2);
    throw new Error("run-boom");
  },
};
const thrownRun = await executeLocal({ slug: "sec062probe", op: "throw", payload: {}, env: {} });
assert.equal(thrownRun.status, 400);
assert.deepEqual([...buf2], [0, 0, 0]);
if (previous) ENGINE_RUNNERS.sec062probe = previous;
else delete ENGINE_RUNNERS.sec062probe;

// --- SEC-063 ---
assert.equal(ENGINE_ISOLATION.platform_isolate_shared, true);
assert.equal(ENGINE_ISOLATION.per_engine_os_isolation, false);
assert.equal(ENGINE_ISOLATION.per_caller_os_isolation, false);
assert.equal(ENGINE_ISOLATION.per_caller_workspace, true);
assert.equal(ENGINE_ISOLATION.absolute_erasure, false);
assert.equal(ENGINE_ISOLATION.confirm_upgrades_isolation, false);
let seenToken = "unset";
ENGINE_RUNNERS.sec063probe = {
  ops: ["see"],
  run(_op, _payload, _scratch, env) {
    seenToken = env && env.RUNTIME_TOKEN;
    return { ok: true, saw_session: Boolean(env && env.SESSION) };
  },
};
const seen = await executeLocal({
  slug: "sec063probe",
  op: "see",
  payload: {},
  env: { RUNTIME_TOKEN: TOKEN, SESSION: iso.SESSION },
});
assert.equal(seen.status, 200);
assert.equal(seenToken, undefined);
assert.equal(JSON.parse(seen.responseText).saw_session, true);
delete ENGINE_RUNNERS.sec063probe;
const shadowed = compartmentEngineEnv({ RUNTIME_TOKEN: TOKEN, SESSION: iso.SESSION });
assert.equal(shadowed.RUNTIME_TOKEN, undefined);
assert.equal(shadowed.SESSION, iso.SESSION);

resetHashStore();
resetAzosSessions();
const demo = attachWorkspace({}, { contract: "public-demo", workspace_id: "public-demo" });
const priv = attachWorkspace({}, { contract: "private-workspace", workspace_id: "ws_operator_a" });
const putDemo = await hashPut("whistlelock", { text: "demo-bytes" }, demo);
assert.equal(putDemo.ok, true);
const hidden = hashGet("whistlelock", { hash: putDemo.hash }, priv);
assert.equal(hidden.ok, false);
assert.equal(hidden.status, 404);
const shown = hashGet("whistlelock", { hash: putDemo.hash }, demo);
assert.equal(shown.ok, true);
const azDemo = await sessionOpen({ note: "demo" }, demo);
const azPriv = await sessionStatus({ session_id: azDemo.session_id }, priv);
assert.equal(azPriv.ok, false);
assert.equal(azPriv.error, "session_not_found");
const azSame = await sessionStatus({ session_id: azDemo.session_id }, demo);
assert.equal(azSame.ok, true);

const rateDown = {
  RATE: {
    getByName() {
      return {
        take() {
          throw new Error("rate down");
        },
        async fetch() {
          throw new Error("rate down");
        },
      };
    },
  },
};
const mcpWrite = await handler(
  new Request(origin + "/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "fraggate_call",
        arguments: { slug: "azhub", op: "place_module", confirm: true, payload: { region: "core", module_id: "rate-outage" } },
      },
    }),
  }),
  rateDown,
);
const mcpWriteBody = await mcpWrite.json();
assert.equal(mcpWrite.status, 429);
assert.equal(mcpWriteBody.code, "RATE-DEGRADED");
assert.notEqual(mcpWriteBody.code, "FG-OK");

console.log("ok repair-register SEC-002,003,005,006,008,009,016,017,019,020,057,058,059,062,063");
