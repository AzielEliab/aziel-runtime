/**
 * Reproducible security-controls checker.
 * Local: full assertions, no operator secrets required from the environment.
 * Live URL: read-only plus fail-closed probes. Does not append to public chains.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 *
 * Run: node scripts/verify-security-controls.mjs
 *      node scripts/verify-security-controls.mjs https://aziel-runtime.vibelock.workers.dev
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PUBLIC_MCP_TOOLS } from "../src/fraggate/codes.js";
import { SECURITY_CONTROLS_MD } from "../src/security-controls.js";
import { memorySessionNamespace } from "../src/session-do.js";
import { memoryChainWriterNamespace } from "../src/chainlock/writer-do.js";
import { storeFor } from "../src/chainlock/store.js";
import { loadChain } from "../src/chainlock/ops.js";
import { newIssuerKey } from "../src/issuer-append.js";
import {
  RATE_ANON_MUTATE_PER_MIN,
  RATE_EXEC_PER_MIN,
  RATE_FRAGGATE_CALL_PER_MIN,
  RATE_MCP_PER_MIN,
  RATE_OPEN_PER_MIN,
  SESSION_TTL_MS,
} from "../src/production.js";
import { MAX_BODY_BYTES } from "../src/request-limits.js";
import { DEFAULT_MAX_OPS, DEFAULT_MAX_PAYLOAD_BYTES, openSession, applyOpen, recordIntent, newSessionId } from "../src/session-core.js";
import { RECEIPT_CAP } from "../src/production.js";
import { DELEGATED_SID_LIVE } from "../src/delegated-sid.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const liveUrl = process.argv[2] && /^https?:\/\//.test(process.argv[2]) ? process.argv[2].replace(/\/$/, "") : "";
const HINTS = ["readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"];
const TOPICS = ["revocation", "expir", "execution limits", "authorization", "isolation", "audit"];
const MATRIX = ["Present", "Absent", "Partial", "Not applicable"];
const LEASH = [
  "critical · no-revocation · All 37 tools",
  "critical · irreversible-uncapped · 5 of 37 tools",
  "high · no-expiry · All 37 tools",
  "high · no-audit-trail · All 37 tools",
  "high · uncapped-write · 12 of 37 tools",
  "low · uncapped-read · 20 of 37 tools",
];

let n = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  n += 1;
}

function coversDoc(text, label) {
  for (const row of LEASH) ok(text.includes(row), `${label} missing LeashKit row: ${row}`);
  for (const state of MATRIX) ok(text.includes(state), `${label} missing matrix state ${state}`);
  const lower = text.toLowerCase();
  for (const topic of TOPICS) ok(lower.includes(topic), `${label} missing topic ${topic}`);
  ok(text.includes("SPEC-REVOKED"), `${label} cites SPEC-REVOKED`);
  ok(text.includes("session_expired"), `${label} cites session_expired`);
  ok(text.includes("confirm: true") || text.includes("confirm:true"), `${label} cites confirm`);
  ok(text.includes("not tenant auth") || text.includes("not authentication"), `${label} says confirm is not tenant auth`);
  ok(text.includes("hash-linked and sealed"), `${label} uses hash-linked and sealed`);
  ok(!/\bsigned\b/i.test(text) || /not signed/.test(text), `${label} must not claim signed receipts`);
  ok(!/\bimmutable\b/i.test(text), `${label} must not say immutable`);
  ok(!/dual-lattice/i.test(text), `${label} must not say dual-lattice`);
  ok(text.includes("Aziel Eliab"), `${label} names Aziel Eliab`);
  ok(!/Indiana|Indianapolis/i.test(text), `${label} keeps location off the public page`);
  ok(text.includes("The absence of a declaration is not evidence that a control is absent"), `${label} quotes LeashKit caveat`);
  ok(text.includes("Peace → Clarity → Service"), `${label} Lamb Lens order`);
}

async function readJson(res) {
  const text = await res.text();
  try {
    return { status: res.status, body: JSON.parse(text), text, headers: res.headers };
  } catch {
    return { status: res.status, body: null, text, headers: res.headers };
  }
}

async function liveMain(base) {
  const get = (path) => fetch(base + path, { headers: { "user-agent": "Mozilla/5.0", accept: "text/plain, application/json" } });
  const post = (path, body) =>
    fetch(base + path, {
      method: "POST",
      headers: { "user-agent": "Mozilla/5.0", "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(body ?? {}),
    });

  const listed = await readJson(
    await post("/mcp", { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
  );
  const tools = listed.body && listed.body.result && listed.body.result.tools;
  ok(Array.isArray(tools) && tools.length === 37, `live tools/list is 37, got ${tools && tools.length}`);
  for (const tool of tools) {
    for (const hint of HINTS) ok(typeof tool.annotations?.[hint] === "boolean", `live ${tool.name} ${hint}`);
    ok(typeof tool.risk_tier === "string" && tool.risk_tier.length > 0, `live ${tool.name} risk_tier`);
  }

  const docRes = await get("/security-controls");
  ok(docRes.status === 200, `live GET /security-controls ${docRes.status}`);
  const docType = docRes.headers.get("content-type") || "";
  ok(/text\/plain/.test(docType), `live security-controls content-type ${docType}`);
  coversDoc(await docRes.text(), "live /security-controls");

  for (const [path, body] of [
    ["/v1/session/open", {}],
    ["/v1/session/sess_" + "a".repeat(32) + "/revoke", { reason: "probe" }],
  ]) {
    const res = await readJson(await post(path, body));
    ok(res.status === 401, `live ${path} status ${res.status}`);
    ok(res.body && res.body.code === "token_required", `live ${path} code ${res.body && res.body.code}`);
  }
  const close = await readJson(
    await post("/mcp", {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "runtime_session_close", arguments: { session_id: "sess_" + "a".repeat(32), confirm: true } },
    }),
  );
  const closeText = JSON.stringify(close.body || {});
  ok(closeText.includes("token_required"), "live runtime_session_close fails closed token_required");

  const observe = await readJson(await post("/v1/memory/observe", {}));
  ok(observe.status >= 400, `live unconfirmed observe status ${observe.status}`);
  ok(observe.body && (observe.body.code === "MCP-CONFIRM-REQUIRED" || observe.body.ok === false), "live unconfirmed observe refused");
  console.log(`verify-security-controls: live ${base} ${n} checks ok`);
}

async function localMain() {
  const disk = readFileSync(join(root, "docs/SECURITY-CONTROLS.md"), "utf8");
  coversDoc(disk, "docs/SECURITY-CONTROLS.md");
  coversDoc(SECURITY_CONTROLS_MD, "src/security-controls.js");
  ok(disk.trim() === SECURITY_CONTROLS_MD.trim(), "docs/SECURITY-CONTROLS.md matches src/security-controls.js");

  const handler = (await import("../src/index.js")).default.fetch;
  const TOKEN = "sec-controls-" + "t".repeat(24);
  const env = {
    SESSION: memorySessionNamespace({}),
    CHAINLOCK: memoryChainWriterNamespace({}),
    RUNTIME_TOKEN: TOKEN,
  };
  const origin = "https://aziel-runtime.example";
  const call = (path, init = {}, e = env) => handler(new Request(origin + path, init), e);
  const post = (path, body, headers = {}, e = env) =>
    call(
      path,
      {
        method: "POST",
        headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0", ...headers },
        body: JSON.stringify(body ?? {}),
      },
      e,
    );

  const listed = await readJson(await post("/mcp", { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }));
  const tools = listed.body.result.tools;
  ok(tools.length === 37, `tools/list ${tools.length}`);
  ok(PUBLIC_MCP_TOOLS.length === 37, "PUBLIC_MCP_TOOLS is 37");
  for (const tool of tools) {
    for (const hint of HINTS) ok(typeof tool.annotations?.[hint] === "boolean", `${tool.name} ${hint}`);
    ok(["read_only", "low_risk_write", "high_risk"].includes(tool.risk_tier), `${tool.name} risk_tier ${tool.risk_tier}`);
  }
  const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
  ok(byName.fraggate_call.annotations.readOnlyHint === false, "fraggate_call readOnlyHint false");
  ok(byName.fraggate_call.annotations.openWorldHint === true, "fraggate_call openWorldHint true");
  ok(byName.decisiongate_check.annotations.readOnlyHint === false, "decisiongate_check readOnlyHint false");
  ok(byName.runtime_session_close.annotations.destructiveHint === true, "runtime_session_close destructiveHint true");
  ok(byName.mesh_leave.annotations.destructiveHint === true, "mesh_leave destructiveHint true");

  const docRes = await call("/security-controls");
  ok(docRes.status === 200, "GET /security-controls 200");
  ok(/text\/plain/.test(docRes.headers.get("content-type") || ""), "security-controls text/plain");
  coversDoc(await docRes.text(), "GET /security-controls");
  const head = await call("/security-controls", { method: "HEAD" });
  ok(head.status === 200, "HEAD /security-controls 200");

  const llms = await (await call("/llms.txt")).text();
  ok(!llms.includes("Every call can leave a receipt"), "llms.txt no longer claims every call can leave a receipt");
  ok(llms.includes("refusals chain"), "llms.txt names refusals chain");
  ok(llms.includes("Read-only permitted calls emit no receipt"), "llms.txt names read-only gap");

  for (const [path, body] of [
    ["/v1/session/open", {}],
    ["/v1/session/sess_" + "b".repeat(32) + "/revoke", { reason: "probe" }],
  ]) {
    const res = await readJson(await post(path, body));
    ok(res.status === 401 && res.body.code === "token_required", `${path} unauthenticated ${res.status} ${res.body && res.body.code}`);
  }
  const close = await readJson(
    await post("/mcp", {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "runtime_session_close", arguments: { session_id: "sess_" + "b".repeat(32), confirm: true } },
    }),
  );
  ok(JSON.stringify(close.body).includes("token_required"), "runtime_session_close unauthenticated token_required");

  const store = storeFor(env);
  const learnBefore = (await loadChain(store, "learn")).length;
  const emptyObs = await readJson(await post("/v1/memory/observe", {}));
  ok(emptyObs.status === 400 && emptyObs.body.code === "MCP-CONFIRM-REQUIRED", "empty observe refused");
  const noConfirm = await readJson(await post("/v1/memory/observe", { fact: "must not land" }));
  ok(noConfirm.status === 400 && noConfirm.body.code === "MCP-CONFIRM-REQUIRED", "unconfirmed observe refused");
  ok((await loadChain(store, "learn")).length === learnBefore, "unconfirmed observe wrote nothing");
  const confirmed = await readJson(await post("/v1/memory/observe", { fact: "confirmed observe", confirm: true }));
  ok(confirmed.status === 200 && confirmed.body.ok === true, `confirmed observe ${confirmed.status} ${confirmed.body && confirmed.body.code}`);
  ok((await loadChain(store, "learn")).length === learnBefore + 1, "confirmed observe appended learn");

  const fgMut = await readJson(await post("/v1/fraggate/call", { slug: "memory", op: "observe", payload: { fact: "fg no confirm" } }));
  ok(fgMut.body.code === "MCP-CONFIRM-REQUIRED", "HTTP fraggate mutating without confirm refused");
  const fgDry = await readJson(
    await post("/v1/fraggate/call", { slug: "memory", op: "observe", dry_run: true, payload: { fact: "fg dry" } }),
  );
  ok(fgDry.body.dry_run === true && fgDry.body.mutated === false, "HTTP fraggate dry_run writes nothing");
  const fgRead = await readJson(await post("/v1/fraggate/call", { slug: "foldlock", op: "health" }));
  ok(fgRead.body.code === "FG-OK", "HTTP fraggate read-only health needs no confirm");
  for (const op of ["news_globe", "news_pin_open", "news_sources", "news_weather", "news_black_swan", "news_pins", "news_sky", "news_open", "news_status", "news_feed", "news_item", "news_receipts", "news_events_list", "news_backfill_status", "news_issues_list"]) {
    const read = await readJson(await post("/v1/fraggate/call", { slug: "4dmap", op, payload: { via: "page:/aznews" } }));
    ok(read.body.code !== "MCP-CONFIRM-REQUIRED", `HTTP ${op} read needs no confirm, got ${read.body.code}`);
    ok(read.status !== 400 || read.body.code !== "MCP-CONFIRM-REQUIRED", `HTTP ${op} was not refused for confirm`);
  }
  const swanWrite = await readJson(await post("/v1/fraggate/call", { slug: "4dmap", op: "news_black_swan", payload: { id: "cited-event" } }));
  ok(swanWrite.status === 400 && swanWrite.body.code === "MCP-CONFIRM-REQUIRED", "HTTP news_black_swan with id needs confirm");
  for (const body of [
    { slug: "4dmap", op: "news_black_swan", event_id: "september-11-2001" },
    { slug: "4dmap", op: "news_black_swan", id: "september-11-2001" },
    { slug: "4dmap", op: "news_black_swan", event_id: "september-11-2001", pin: true },
  ]) {
    const httpWrite = await readJson(await post("/v1/fraggate/call", body));
    ok(httpWrite.status === 400 && httpWrite.body.code === "MCP-CONFIRM-REQUIRED" && httpWrite.body.mutated === false, `HTTP top-level news_black_swan ${JSON.stringify(body)} needs confirm`);
    const dry = await readJson(await post("/v1/fraggate/call", { ...body, dry_run: true }));
    ok(dry.body.dry_run === true && dry.body.mutated === false, `HTTP top-level news_black_swan dry_run preview ${JSON.stringify(body)}`);
    const mcpWrite = await readJson(await post("/mcp", { jsonrpc: "2.0", id: 11, method: "tools/call", params: { name: "fraggate_call", arguments: body } }));
    const mcpText = JSON.stringify(mcpWrite.body || {});
    ok(mcpText.includes("MCP-CONFIRM-REQUIRED"), `MCP top-level news_black_swan needs confirm ${JSON.stringify(body)}`);
    const mcpDry = await readJson(await post("/mcp", { jsonrpc: "2.0", id: 12, method: "tools/call", params: { name: "fraggate_call", arguments: { ...body, dry_run: true } } }));
    const mcpDryText = JSON.stringify(mcpDry.body || {});
    ok(mcpDryText.includes("MCP-DRY-RUN") && mcpDryText.includes('"mutated":false') || mcpDryText.includes('"mutated": false'), `MCP top-level news_black_swan dry_run ${JSON.stringify(body)}`);
  }
  for (const [slug, op, payload] of [
    ["azbrowser", "ethical_search", { q: "medieval manuscripts" }],
    ["godlock", "score", { text: "ABAD does not layer on phi." }],
    ["azmail", "airlock_classify", { text: "hello from the anonymous ring" }],
    ["embryolock", "limitation", {}],
    ["azbrowser", "lamb_lens_search", { q: "medieval manuscripts" }],
    ["azmail", "classify", { text: "hello from the anonymous ring" }],
    ["azmail", "scrub", { text: "hello from the anonymous ring" }],
    ["mesh", "nodes", {}],
    ["embryolock", "policy", {}],
    ["memory", "recall", {}],
    ["4dmap", "layers_catalog", {}],
    ["4dmap", "viewer_config", {}],
    ["azbrowser", "home", {}],
    ["peacelock", "show", {}],
  ]) {
    const advisory = await readJson(await post("/v1/fraggate/call", { slug, op, payload }));
    ok(advisory.body.code !== "MCP-CONFIRM-REQUIRED", `HTTP ${slug}.${op} advisory/read needs no confirm, got ${advisory.body.code}`);
  }
  for (const op of ["news_ingest", "news_pin", "news_verify"]) {
    const mut = await readJson(await post("/v1/fraggate/call", { slug: "4dmap", op, payload: {} }));
    ok(mut.status === 400 && mut.body.code === "MCP-CONFIRM-REQUIRED" && mut.body.mutated === false, `HTTP ${op} without confirm refused`);
  }
  const { resetAzbrowserStore } = await import("../src/engines/azbrowser/engine.js");
  resetAzbrowserStore();
  const listedBefore = await readJson(await post("/v1/fraggate/call", { slug: "azbrowser", op: "receipt_list", payload: { limit: 16 } }));
  const receiptsBefore = listedBefore.body && listedBefore.body.result && Array.isArray(listedBefore.body.result.receipts) ? listedBefore.body.result.receipts.length : 0;
  for (const op of ["ethical_search", "lamb_lens_search"]) {
    const search = await readJson(await post("/v1/fraggate/call", { slug: "azbrowser", op, payload: { q: "medieval manuscripts" } }));
    ok(search.body.code === "FG-OK" && search.body.result && search.body.result.ok === true, `HTTP ${op} unconfirmed returns OK, got ${search.body.code}`);
    ok(!search.body.result.receipt, `HTTP ${op} unconfirmed writes no AZBrowser receipt`);
    const mcpSearch = await readJson(await post("/mcp", { jsonrpc: "2.0", id: 21, method: "tools/call", params: { name: "fraggate_call", arguments: { slug: "azbrowser", op, payload: { q: "medieval manuscripts" } } } }));
    const mcpSearchText = JSON.stringify(mcpSearch.body || {});
    ok(mcpSearchText.includes("FG-OK") && !mcpSearchText.includes("MCP-CONFIRM-REQUIRED"), `MCP ${op} unconfirmed returns OK`);
  }
  const payloadConfirm = await readJson(await post("/v1/fraggate/call", { slug: "azbrowser", op: "ethical_search", payload: { q: "medieval manuscripts", confirm: true } }));
  ok(payloadConfirm.body.code === "FG-OK" && payloadConfirm.body.result && !payloadConfirm.body.result.receipt, "payload.confirm does not persist an AZBrowser receipt");
  const listedAfter = await readJson(await post("/v1/fraggate/call", { slug: "azbrowser", op: "receipt_list", payload: { limit: 16 } }));
  const receiptsAfter = listedAfter.body && listedAfter.body.result && Array.isArray(listedAfter.body.result.receipts) ? listedAfter.body.result.receipts.length : -1;
  ok(receiptsAfter === receiptsBefore, `unconfirmed AZBrowser search wrote ${receiptsAfter - receiptsBefore} persistent receipts`);
  const confirmedSearch = await readJson(await post("/v1/fraggate/call", { slug: "azbrowser", op: "ethical_search", confirm: true, payload: { q: "medieval manuscripts" } }));
  ok(confirmedSearch.body.code === "FG-OK" && confirmedSearch.body.result && confirmedSearch.body.result.receipt, "confirmed ethical_search persists a receipt");

  const publicReceipts = await readJson(await post("/v1/fraggate/call", { slug: "mesh", op: "agent-receipts", payload: {} }));
  ok(publicReceipts.body.code !== "MCP-CONFIRM-REQUIRED", `public agent-receipts needs no confirm, got ${publicReceipts.body.code}`);
  for (const body of [
    { slug: "mesh", op: "agent-receipts", payload: { kind: "agent-view" } },
    { slug: "mesh", op: "agent-receipts", kind: "agent-view" },
  ]) {
    const view = await readJson(await post("/v1/fraggate/call", body));
    ok(view.status === 400 && view.body.code === "MCP-CONFIRM-REQUIRED" && view.body.mutated === false, `HTTP agent-receipts agent-view needs confirm ${JSON.stringify(body)}`);
    const dry = await readJson(await post("/v1/fraggate/call", { ...body, dry_run: true }));
    ok(dry.body.dry_run === true && dry.body.mutated === false, `HTTP agent-receipts agent-view dry_run ${JSON.stringify(body)}`);
    const mcpView = await readJson(await post("/mcp", { jsonrpc: "2.0", id: 22, method: "tools/call", params: { name: "fraggate_call", arguments: body } }));
    ok(JSON.stringify(mcpView.body || {}).includes("MCP-CONFIRM-REQUIRED"), `MCP agent-receipts agent-view needs confirm ${JSON.stringify(body)}`);
  }
  const httpView = await readJson(await post("/v1/mesh/agents/receipts", { kind: "agent-view" }));
  ok(httpView.status === 400 && httpView.body.code === "MCP-CONFIRM-REQUIRED", "HTTP POST /v1/mesh/agents/receipts agent-view needs confirm");

  const corpusSearch = await readJson(await post("/v1/fraggate/call", { slug: "aziel-corpus", op: "search", payload: { q: "Florence" } }));
  ok(corpusSearch.body.code !== "MCP-CONFIRM-REQUIRED", `HTTP corpus search needs no confirm, got ${corpusSearch.body.code}`);
  const tipPack = await readJson(await post("/v1/fraggate/call", { slug: "aziel-corpus", op: "tip-pack", payload: {} }));
  ok(tipPack.body.code !== "MCP-CONFIRM-REQUIRED", `HTTP tip-pack needs no confirm, got ${tipPack.body.code}`);

  const meshNo = await readJson(await post("/v1/mesh/join", { product: "foldlock", node_id: "sec-ctrl-node" }));
  ok(meshNo.body.code === "MCP-CONFIRM-REQUIRED", "HTTP mesh join without confirm refused");
  const meshYes = await readJson(await post("/v1/mesh/join", { product: "foldlock", node_id: "sec-ctrl-node", confirm: true }));
  ok(meshYes.status === 200 && meshYes.body.ok === true, "HTTP mesh join with confirm");

  const auth = { authorization: "Bearer " + TOKEN };
  const opened = await readJson(await post("/v1/session/open", { confirm: true }, auth));
  ok(opened.status === 200 && opened.body.session && opened.body.session.id, "session open with operator token");
  const sid = opened.body.session.id;
  const issuer = opened.body.issuer_key;
  ok(typeof issuer === "string" && issuer.length > 8, "issuer key returned once");
  const revoked = await readJson(
    await post(`/v1/session/${sid}/revoke`, { reason: "security-controls check" }, { ...auth, "x-azrt-issuer-key": issuer }),
  );
  ok(revoked.status === 200, `revoke status ${revoked.status} ${JSON.stringify(revoked.body).slice(0, 180)}`);
  const execRevoked = await readJson(
    await post(`/v1/session/${sid}/exec`, { slug: "foldlock", op: "health", confirm: true }, auth),
  );
  ok(execRevoked.body.code === "SPEC-REVOKED", `exec after revoke ${execRevoked.body.code}`);

  const expired = openSession({
    id: newSessionId(),
    now: new Date(Date.now() - SESSION_TTL_MS - 1).toISOString(),
    version: "2.0.0-rc1",
    source: "security-controls",
  });
  await applyOpen(expired, expired.opened_at);
  let ttlHit = false;
  try {
    await recordIntent(
      expired,
      { slug: "foldlock", op: "health", payload: {}, payloadText: "{}", knownSlugs: new Set(["foldlock"]) },
      new Date().toISOString(),
    );
  } catch (err) {
    ttlHit = err.code === "session_expired" && err.status === 410;
  }
  ok(ttlHit, "session 6h TTL refuses session_expired 410");

  ok(RATE_OPEN_PER_MIN === 20 && RATE_EXEC_PER_MIN === 60 && RATE_ANON_MUTATE_PER_MIN === 10, "session/anon rate constants");
  ok(RATE_MCP_PER_MIN === 240 && RATE_FRAGGATE_CALL_PER_MIN === 240, "mcp/fraggate rate constants");
  ok(MAX_BODY_BYTES === 256 * 1024, "body cap 256 KiB");
  ok(DEFAULT_MAX_PAYLOAD_BYTES === 65536, "session payload cap 65536");
  ok(DEFAULT_MAX_OPS === 64 && RECEIPT_CAP === 64, "session 64 ops / 64 receipts");

  const rateEnv = { ...env, SESSION: memorySessionNamespace({}), __aziel_rate_limits: { memory_mutate: 1 } };
  const ip = { "CF-Connecting-IP": "203.0.113.90" };
  const firstMem = await readJson(await post("/v1/memory/observe", { fact: "rate-1", confirm: true }, ip, rateEnv));
  ok(firstMem.status !== 429, "first memory mutate under override");
  const secondMem = await readJson(await post("/v1/memory/observe", { fact: "rate-2", confirm: true }, ip, rateEnv));
  ok(secondMem.status === 429, "memory mutate rate limit");

  const huge = "x".repeat(MAX_BODY_BYTES + 8);
  const tooBig = await call("/v1/memory/observe", {
    method: "POST",
    headers: { "content-type": "application/json", "content-length": String(huge.length) },
    body: huge,
  });
  ok(tooBig.status === 413, `body cap status ${tooBig.status}`);

  const stub = await readJson(await post("/v1/fraggate/call", { slug: "ark", op: "scorch", confirm: true }));
  ok(stub.body.code === "FG-STUB", "stub op fail-closed FG-STUB");
  const unknown = await readJson(await post("/v1/fraggate/call", { slug: "not-a-lock", op: "health", confirm: true }));
  ok(unknown.body.code === "FG-HALLUC-TOOL", "unknown slug fail-closed FG-HALLUC-TOOL");
  const localOnly = await readJson(await post("/v1/fraggate/call", { slug: "veillock", op: "apps", confirm: true }));
  ok(localOnly.body.code === "FG-LOCAL-ONLY" || localOnly.body.code === "FG-STUB", `local-only ${localOnly.body.code}`);

  const refusalsBefore = (await loadChain(store, "refusals")).length;
  const mcpRefuse = await readJson(
    await post("/mcp", {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "memory_observe", arguments: { fact: "no confirm" } },
    }),
  );
  ok(JSON.stringify(mcpRefuse.body).includes("MCP-CONFIRM-REQUIRED"), "MCP unconfirmed observe refused");
  const refusalsAfter = await loadChain(store, "refusals");
  ok(refusalsAfter.length >= refusalsBefore, "refusals chain readable");
  const sealed = refusalsAfter.find((row) => row && (row.code === "MCP-CONFIRM-REQUIRED" || (row.refusal && row.refusal.code === "MCP-CONFIRM-REQUIRED") || row.kind === "refusal"));
  ok(Boolean(sealed) || refusalsAfter.length > refusalsBefore, "MCP refusal sealed on refusals chain");

  ok(DELEGATED_SID_LIVE === false, "delegated-session revocation coded not live");
  const agentSrc = readFileSync(join(root, "src/agent-subnet.js"), "utf8");
  ok(/live:\s*false/.test(agentSrc), "agent-grant live false");

  const unusedIssuer = await newIssuerKey();
  ok(unusedIssuer && unusedIssuer.key, "issuer helper available for revoke tests");

  console.log(`verify-security-controls: local ${n} checks ok`);
}

if (liveUrl) await liveMain(liveUrl);
else await localMain();
