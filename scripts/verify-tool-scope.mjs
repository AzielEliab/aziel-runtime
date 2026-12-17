/**
 * AZRT-TOOL-SCOPE-1.0 — scoped tools/list, risk tier, confirm, sealed refusals.
 * Not live. The ack-clock RIB-066 module is a different gate and stays as it is.
 * Receipts are hash-linked, sealed, and tamper-evident.
 * Cap-7 is not ICANN. Paid satellite stays HELD. No paid provider path.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { memorySessionNamespace } from "../src/session-do.js";
import { memoryChainWriterNamespace } from "../src/chainlock/writer-do.js";
import { storeFor } from "../src/chainlock/store.js";
import { stampSha256 } from "../src/chainlock/ops.js";
import { applyOpen, commitExec, newSessionId, openSession, recordIntent, verifyChainStrict } from "../src/session-core.js";
import { PUBLIC_MCP_TOOLS } from "../src/fraggate/codes.js";
import { PAID_SATELLITE_HELD } from "../src/qnm-honesty.js";
import {
  ACK_CLOCK_SPEC,
  CONFIRM_REQUIRED,
  COST_HELD,
  COST_INCURRING_TOOLS,
  PAID_PROVIDER_ENABLED,
  RISK_HIGH,
  RISK_LOW,
  RISK_READ,
  RISK_TIERS,
  TARGET_CONFLICT,
  TOOL_OUT_OF_SCOPE,
  TOOL_SCOPE_LIVE,
  TOOL_SCOPE_SPEC,
  assessDeclared,
  boundary,
  declareToolScope,
  dispatchableSlugOps,
  fraggateCallTier,
} from "../src/tool-scope.js";
import { setScopeMutant, setTestCostTool } from "../src/scope-test-hooks.js";
import { sha256Hex } from "../src/session-core.js";
import { boundRequestedTool, sealRefusal } from "../src/receipt-guard.js";
import { isSessionMutatePath, scopeMutantSkips } from "../src/production.js";
import { routePath } from "../src/route-path.js";
import { resolveCallerWorkspace } from "../src/workspace.js";
import { uiDomainForSlug } from "../src/ui-domains.js";
import { LIVE_OPS } from "../src/fraggate/registry.js";

const handler = (await import("../src/index.js")).default.fetch;
const READ = "read-scope-token";
const OPERATOR = "operator-scope-token";
const WRITE = "write-scope-token";

function envFor(extra = {}) {
  return {
    SESSION: memorySessionNamespace({}),
    CHAINLOCK: memoryChainWriterNamespace({}),
    ...extra,
  };
}

async function mcp(env, method, params = {}, headers = {}) {
  const res = await handler(
    new Request("https://aziel-runtime.example/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
    env,
  );
  return res.json();
}

function sc(r) {
  if (!r.result) throw new Error(JSON.stringify(r).slice(0, 400));
  return r.result.structuredContent || JSON.parse(r.result.content[0].text);
}

assert.equal(process.env.AZIEL_SCOPE_PROBES, undefined);
assert.equal(scopeMutantSkips("route-path"), false);
globalThis[Symbol.for("aziel.scopeMutant")] = "route-path";
assert.equal(scopeMutantSkips("route-path"), false, "a probe symbol without the test setter stays off");
assert.equal(routePath("/V1/Mesh/Leave/"), "/v1/mesh/leave");
globalThis[Symbol.for("aziel.scopeMutant")] = null;

const bounds = boundary();
assert.equal(TOOL_SCOPE_LIVE, false);
assert.equal(bounds.live, false);
assert.equal(bounds.ack_clock_unchanged, true);
assert.equal(bounds.ack_clock_spec, ACK_CLOCK_SPEC);
assert.equal(PAID_PROVIDER_ENABLED, false);
assert.equal(bounds.paid_provider_enabled, false);
assert.equal(PAID_SATELLITE_HELD.held, true);
assert.equal(PAID_SATELLITE_HELD.enabled, false);
assert.equal(PAID_SATELLITE_HELD.live, false);
assert.equal(PAID_SATELLITE_HELD.spend, false);
assert.equal(bounds.paid_satellite_held, true);
assert.equal(bounds.paid_satellite_enabled, false);
assert.equal(bounds.cap7_is_icann, false);
assert.equal(COST_INCURRING_TOOLS.length, 0);
assert.equal(PUBLIC_MCP_TOOLS.length, 37);
assert.equal(PUBLIC_MCP_TOOLS.includes("fraggate_preview"), true);
assert.equal(readFileSync(new URL("../src/ack-clock.js", import.meta.url), "utf8").includes("AZRT-ACK-CLOCK-1.0"), true);

const anonEnv = envFor();
const anon = await mcp(anonEnv, "tools/list");
assert.equal(anon.result.tools.length, 37, "unauthenticated tools/list is the full catalog");
assert.equal(anon.result.tools.some((t) => t.name === "fraggate_preview"), true);
assert.equal(anon.result._meta["aziel/tool_scope"].scope, "public");
assert.equal(anon.result._meta["aziel/tool_scope"].full_count, 37);
assert.equal(anon.result._meta["aziel/tool_scope"].live, false);
assert.equal(anon.result._meta["aziel/tool_scope"].paid_provider_enabled, false);
assert.equal(anon.result._meta["aziel/tool_scope"].paid_satellite, "HELD");
for (const tool of anon.result.tools) {
  assert.ok(RISK_TIERS.includes(tool.risk_tier), tool.name);
  assert.equal(typeof tool.cost_incurring, "boolean", tool.name);
  assert.equal(tool.cost_incurring, false, tool.name);
}
const declared = declareToolScope({ name: "runtime_skill" });
assert.equal(declared.risk_tier, RISK_READ);
assert.equal(declared.cost_incurring, false);

const opEnv = envFor({ RUNTIME_TOKEN: OPERATOR, RUNTIME_READ_TOKEN: READ, RUNTIME_WRITE_TOKEN: WRITE });
const opList = await mcp(opEnv, "tools/list", {}, { authorization: `Bearer ${OPERATOR}` });
assert.equal(opList.result.tools.length, 37, "operator tools/list is the full catalog");
assert.equal(opList.result._meta["aziel/tool_scope"].scope, "operator");

const stranger = await mcp(opEnv, "tools/list", {}, { authorization: "Bearer not-a-scope-token" });
assert.ok(stranger.result.tools.length < 37, "an unrecognized bearer is not the public list");
assert.equal(stranger.result._meta["aziel/tool_scope"].scope, "read");
assert.equal(stranger.result.tools.every((t) => t.risk_tier === RISK_READ), true);
const malformed = await mcp(opEnv, "tools/list", {}, { authorization: "Basic not-a-bearer" });
assert.equal(malformed.result._meta["aziel/tool_scope"].scope, "read");
assert.ok(malformed.result.tools.length < 37);

const readList = await mcp(opEnv, "tools/list", {}, { "x-aziel-runtime-token": READ });
assert.equal(readList.result._meta["aziel/tool_scope"].scope, "read");
assert.ok(readList.result.tools.length > 0);
assert.ok(readList.result.tools.length < 37);
const readNames = readList.result.tools.map((t) => t.name);
for (const tool of readList.result.tools) {
  assert.equal(tool.risk_tier, RISK_READ, tool.name);
  assert.equal(tool.cost_incurring, false, tool.name);
}
for (const hidden of ["fraggate_call", "chainlock_seal", "mesh_leave", "runtime_run", "runtime_session_exec", "decisiongate_check", "chainlock_append"]) {
  assert.equal(readNames.includes(hidden), false, hidden);
}
assert.ok(readNames.includes("runtime_skill"));
assert.ok(readNames.includes("fraggate_preview"));
assert.ok(readNames.includes("fraggate_list"));

const writeList = await mcp(opEnv, "tools/list", {}, { authorization: `Bearer ${WRITE}` });
const writeNames = writeList.result.tools.map((t) => t.name);
assert.ok(writeNames.includes("fraggate_call"));
assert.equal(writeNames.includes("chainlock_seal"), false);
assert.equal(writeNames.includes("runtime_run"), false);
for (const tool of writeList.result.tools) {
  assert.notEqual(tool.risk_tier, RISK_HIGH, tool.name);
}

const held = assessDeclared({
  requested_tool: "paid-provider",
  risk_tier: RISK_LOW,
  cost_incurring: true,
  effective_risk: RISK_LOW,
  in_scope: true,
  confirm: false,
  dry_run: false,
});
assert.equal(held.code, CONFIRM_REQUIRED);
assert.equal(held.ok, false);
const heldConfirm = assessDeclared({
  requested_tool: "paid-provider",
  risk_tier: RISK_LOW,
  cost_incurring: true,
  effective_risk: RISK_LOW,
  in_scope: true,
  confirm: true,
  dry_run: true,
});
assert.equal(heldConfirm.code, COST_HELD);
assert.equal(heldConfirm.ok, false);
assert.equal(heldConfirm.paid_provider_enabled, false);
assert.equal(heldConfirm.paid_satellite, "HELD");

const skill = sc(await mcp(opEnv, "tools/call", { name: "runtime_skill", arguments: {} }, { authorization: `Bearer ${READ}` }));
assert.equal(skill.risk_tier, RISK_READ);
assert.equal(skill.cost_incurring, false);
assert.notEqual(skill.code, TOOL_OUT_OF_SCOPE);
assert.notEqual(skill.code, CONFIRM_REQUIRED);

const health = sc(await mcp(anonEnv, "tools/call", { name: "fraggate_call", arguments: { slug: "foldlock", op: "health" } }));
assert.equal(health.code, "FG-OK");
assert.equal(health.risk_tier, RISK_LOW);
assert.equal(health.cost_incurring, false);
const ledger = await storeFor(anonEnv).loadRecords("fraggate");
const healthRow = ledger.find((row) => row.op === "health" && row.risk_tier === RISK_LOW);
assert.ok(healthRow, "call receipt stamps risk_tier");
assert.equal(healthRow.cost_incurring, false);

const noConfirm = sc(await mcp(anonEnv, "tools/call", { name: "chainlock_seal", arguments: {} }));
assert.equal(noConfirm.code, CONFIRM_REQUIRED);
assert.equal(noConfirm.risk_tier, RISK_HIGH);
assert.equal(noConfirm.cost_incurring, false);
assert.equal(noConfirm.mutated, false);
assert.equal(noConfirm.paid_provider_enabled, false);
assert.equal(noConfirm.refusal_receipt.sealed, true);
assert.equal(noConfirm.refusal_receipt.code, CONFIRM_REQUIRED);
assert.equal(noConfirm.refusal_receipt.risk_tier, RISK_HIGH);
assert.equal(noConfirm.refusal_receipt.cost_incurring, false);
assert.equal(noConfirm.refusal_receipt.requested_tool, "chainlock_seal");

const preview = sc(await mcp(anonEnv, "tools/call", { name: "chainlock_seal", arguments: { dry_run: true } }));
assert.notEqual(preview.code, CONFIRM_REQUIRED);
assert.equal(preview.mutated, false);
assert.equal(preview.cost_incurring, false);

const outside = sc(await mcp(opEnv, "tools/call", {
  name: "chainlock_seal",
  arguments: { confirm: true },
}, { authorization: `Bearer ${READ}` }));
assert.equal(outside.code, TOOL_OUT_OF_SCOPE);
assert.equal(outside.requested_tool, "chainlock_seal");
assert.equal(outside.mutated, false);
assert.equal(outside.paid_provider_enabled, false);
assert.equal(outside.refusal_receipt.sealed, true);
assert.equal(outside.refusal_receipt.requested_tool, "chainlock_seal");
assert.equal(outside.refusal_receipt.risk_tier, RISK_HIGH);
const rows = await storeFor(opEnv).loadRecords("refusals");
const sealed = rows.find((row) => row.refusal && row.refusal.requested_tool === "chainlock_seal" && row.refusal.code === TOOL_OUT_OF_SCOPE);
assert.ok(sealed, "out-of-scope refusal is sealed with the requested tool name");
assert.equal(sealed.refusal.tool, "chainlock_seal");
assert.equal(sealed.refusal.risk_tier, RISK_HIGH);
assert.equal(sealed.refusal.cost_incurring, false);
assert.equal(await stampSha256(sealed), sealed.stamp_sha256);

const session = openSession({ id: newSessionId(), now: "2026-12-04T00:00:00Z", version: "2.0.0-rc1" });
await applyOpen(session, "2026-12-04T00:00:00Z", {});
const { intent } = await recordIntent(session, { slug: "foldlock", op: "health", payload: {}, payloadText: "{}" }, "2026-12-04T00:00:01Z");
const exec = await commitExec(session, { intent, status: 200, latencyMs: 1, requestDigest: "a", responseDigest: "b" }, "2026-12-04T00:00:02Z");
assert.equal(exec.risk_tier, RISK_HIGH);
assert.equal(exec.cost_incurring, false);
assert.equal((await verifyChainStrict(session.receipts)).ok, true);

async function http(env, method, path, body, headers = {}) {
  const res = await handler(
    new Request("https://aziel-runtime.example" + path, {
      method,
      headers: { "content-type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env,
  );
  return { status: res.status, data: await res.json() };
}

const bg = await http(opEnv, "POST", "/v1/fraggate/call", {
  slug: "ark",
  op: "account_open",
  background: true,
}, { authorization: `Bearer ${READ}` });
assert.equal(bg.data.code, TOOL_OUT_OF_SCOPE);
assert.notEqual(bg.data.code, "FG-BACKGROUND");
assert.equal(bg.status, 400);
assert.equal(bg.data.refusal_receipt.sealed, true);
assert.equal(bg.data.requested_tool, "fraggate_call");
assert.match(bg.data.refusal_receipt.requested_tool_sha256, /^[0-9a-f]{64}$/);

const job = await http(opEnv, "POST", "/v1/fraggate/call", {
  slug: "ark",
  op: "account_open",
  job_id: "job_0123456789abcdef",
}, { authorization: `Bearer ${READ}` });
assert.equal(job.data.code, TOOL_OUT_OF_SCOPE);
assert.equal(job.data.refusal_receipt.sealed, true);

const operatorHeaders = { authorization: `Bearer ${OPERATOR}` };
const opened = await http(opEnv, "POST", "/v1/session/open", {}, operatorHeaders);
assert.equal(opened.status, 200, JSON.stringify(opened.data).slice(0, 200));
const sid = opened.data.session.id;
const readExec = await http(opEnv, "POST", `/v1/session/${sid}/exec`, {
  slug: "foldlock",
  op: "health",
  payload: {},
  confirm: true,
}, { authorization: `Bearer ${READ}` });
assert.equal(readExec.data.code, TOOL_OUT_OF_SCOPE);
assert.equal(readExec.data.refusal_receipt.sealed, true);
assert.equal(readExec.data.requested_tool, "runtime_session_exec");
const readClose = await http(opEnv, "POST", `/v1/session/${sid}/close`, { confirm: true }, { authorization: `Bearer ${READ}` });
assert.equal(readClose.data.code, TOOL_OUT_OF_SCOPE);
assert.equal(readClose.data.refusal_receipt.sealed, true);

const absentToken = await http(anonEnv, "POST", "/v1/session/open", {});
assert.equal(absentToken.status, 503);
assert.equal(absentToken.data.code, "token_not_configured");
assert.equal(absentToken.data.privileged_fail_closed, true);
const plain = await http(opEnv, "POST", "/v1/session/open", {}, operatorHeaders);
assert.equal(plain.status, 200);
const plainExec = await http(opEnv, "POST", `/v1/session/${plain.data.session.id}/exec`, {
  slug: "foldlock",
  op: "health",
  payload: {},
}, operatorHeaders);
assert.equal(plainExec.data.code, CONFIRM_REQUIRED);
assert.equal(plainExec.data.refusal_receipt.sealed, true);
const plainClose = await http(opEnv, "POST", `/v1/session/${plain.data.session.id}/close`, {}, operatorHeaders);
assert.equal(plainClose.data.code, CONFIRM_REQUIRED);
const drySid = plain.data.session.id;
const receiptsBeforeDry = (await http(opEnv, "GET", `/v1/session/${drySid}/receipts`, undefined, operatorHeaders)).data.receipts.length;
const dryExec = await http(opEnv, "POST", `/v1/session/${drySid}/exec`, {
  slug: "foldlock",
  op: "health",
  payload: {},
  dry_run: true,
}, operatorHeaders);
assert.equal(dryExec.status, 400);
assert.equal(dryExec.data.code, CONFIRM_REQUIRED);
assert.equal(dryExec.data.refusal_receipt.sealed, true);
assert.equal(dryExec.data.mutated, false);
assert.equal((await http(opEnv, "GET", `/v1/session/${drySid}/receipts`, undefined, operatorHeaders)).data.receipts.length, receiptsBeforeDry);
const dryClose = await http(opEnv, "POST", `/v1/session/${drySid}/close`, { dry_run: true }, operatorHeaders);
assert.equal(dryClose.status, 400);
assert.equal(dryClose.data.code, CONFIRM_REQUIRED);
assert.notEqual(dryClose.data.session && dryClose.data.session.closed, true);
const stillOpen = await http(opEnv, "GET", `/v1/session/${drySid}`, undefined, operatorHeaders);
assert.equal(stillOpen.data.session.closed, false);
const confirmedClose = await http(opEnv, "POST", `/v1/session/${drySid}/close`, { confirm: true }, operatorHeaders);
assert.equal(confirmedClose.data.session.closed, true);
const nulSession = await http(anonEnv, "POST", "/v1/session/open%00", {});
assert.equal(nulSession.status, 404);
assert.notEqual(nulSession.status, 500);

const latinSid = (await http(opEnv, "POST", "/v1/session/open", {}, operatorHeaders)).data.session.id;
const latinBefore = (await http(opEnv, "GET", `/v1/session/${latinSid}/receipts`, undefined, operatorHeaders)).data.receipts.length;
const latinPaths = [
  "/v1/session/open%E2%80%A8",
  "/v1/session/open%E4%B8%AD",
  "/v1/session/open%F0%9F%98%80",
  "/v1/session/%E4%B8%AD",
  `/v1/session/${latinSid}%E4%B8%AD/close`,
  `/v1/session/${latinSid}/close%E4%B8%AD`,
  `/v1/session/${latinSid}/receipts%E4%B8%AD`,
  `/v1/session/${latinSid}/exec%E4%B8%AD`,
];
for (const path of latinPaths) {
  for (const method of ["GET", "POST"]) {
    const body = method === "POST" ? { confirm: true, slug: "foldlock", op: "health", payload: {} } : undefined;
    const res = await http(anonEnv, method, path, body);
    assert.equal(res.status, 404, `${method} ${path} ${res.status}`);
  }
}
assert.equal((await http(opEnv, "GET", `/v1/session/${latinSid}/receipts`, undefined, operatorHeaders)).data.receipts.length, latinBefore);
assert.equal((await http(opEnv, "GET", `/v1/session/${latinSid}`, undefined, operatorHeaders)).data.session.closed, false);

const gated = envFor({
  REQUIRE_TOKEN: "1",
  RUNTIME_TOKEN: OPERATOR,
  RUNTIME_READ_TOKEN: READ,
  RUNTIME_WRITE_TOKEN: WRITE,
});
const mismatch = await http(gated, "POST", "/v1/session/open", {}, { authorization: "Bearer nope" });
assert.equal(mismatch.status, 401);
assert.equal(mismatch.data.code, "token_mismatch");
const readOpen = await http(gated, "POST", "/v1/session/open", {}, { authorization: `Bearer ${READ}` });
assert.equal(readOpen.data.code, TOOL_OUT_OF_SCOPE);
const writeOpen = await http(gated, "POST", "/v1/session/open", {}, { authorization: `Bearer ${WRITE}` });
assert.equal(writeOpen.status, 200, JSON.stringify(writeOpen.data).slice(0, 240));

setTestCostTool("fraggate_call");
const unpaid = await http(anonEnv, "POST", "/v1/fraggate/call", { slug: "foldlock", op: "health" });
assert.equal(unpaid.data.code, CONFIRM_REQUIRED);
assert.equal(unpaid.data.paid_provider_enabled, false);
assert.equal(unpaid.data.executed, false);
const paid = await http(anonEnv, "POST", "/v1/fraggate/call", { slug: "foldlock", op: "health", confirm: true });
assert.equal(paid.data.code, COST_HELD);
assert.equal(paid.data.paid_provider_enabled, false);
assert.equal(paid.data.executed, false);
assert.notEqual(paid.data.code, "FG-OK");
setTestCostTool(null);
assert.equal(COST_INCURRING_TOOLS.length, 0);

const loose = await http(anonEnv, "POST", "/v1/fraggate/call", { slug: "foldlock", op: "health" });
assert.notEqual(loose.data.code, CONFIRM_REQUIRED);
const notBool = sc(await mcp(anonEnv, "tools/call", { name: "chainlock_seal", arguments: { confirm: "true" } }));
assert.equal(notBool.code, CONFIRM_REQUIRED);
const numConfirm = sc(await mcp(anonEnv, "tools/call", { name: "chainlock_seal", arguments: { confirm: 1 } }));
assert.equal(numConfirm.code, CONFIRM_REQUIRED);
const yesConfirm = sc(await mcp(anonEnv, "tools/call", { name: "chainlock_seal", arguments: { confirm: "yes" } }));
assert.equal(yesConfirm.code, CONFIRM_REQUIRED);

const opHeaders = { authorization: `Bearer ${OPERATOR}` };
const readHeaders = { authorization: `Bearer ${READ}` };
const writeHeaders = { authorization: `Bearer ${WRITE}` };
const owned = await http(gated, "POST", "/v1/session/open", {}, opHeaders);
assert.equal(owned.status, 200, JSON.stringify(owned.data).slice(0, 180));
const ownedId = owned.data.session.id;
const sessionRoutes = ["policy", "exec", "close", "pause", "resume", "stale", "revoke", "stop", "change", "audit", "party", "counterparty", "probe", "aer"];
for (const action of sessionRoutes) {
  assert.equal(isSessionMutatePath(`/v1/session/${ownedId}/${action}`, "POST"), true, action);
}
for (const [label, headers] of [["read", readHeaders], ["write", writeHeaders]]) {
  for (const action of sessionRoutes) {
    const beforeReceipts = (await http(gated, "GET", `/v1/session/${ownedId}/receipts`, undefined, opHeaders)).data.receipts.length;
    const beforeRefusals = (await storeFor(gated).loadRecords("refusals")).length;
    const res = await http(gated, "POST", `/v1/session/${ownedId}/${action}`, {
      confirm: true,
      party_id: "scope-probe",
      slug: "foldlock",
      op: "health",
      payload: {},
      statement: "scope probe",
    }, { ...headers, "x-azrt-issuer-key": "not-the-issuer" });
    const code = res.data && res.data.code;
    const writePolicy = label === "write" && action === "policy";
    if (writePolicy) {
      assert.notEqual(res.status, 401, "write token reaches policy through the scope check");
      assert.notEqual(code, "token_mismatch");
      continue;
    }
    assert.ok(res.status === 401 || code === TOOL_OUT_OF_SCOPE, `${label} ${action} -> ${res.status} ${code}`);
    const afterReceipts = (await http(gated, "GET", `/v1/session/${ownedId}/receipts`, undefined, opHeaders)).data.receipts.length;
    assert.equal(afterReceipts, beforeReceipts, `${label} ${action} sealed a session receipt`);
    if (res.status === 401) {
      assert.equal((await storeFor(gated).loadRecords("refusals")).length, beforeRefusals, `${label} ${action} sealed a refusal`);
    }
  }
}
gated.LATTICE_REMOTE = "1";
for (const headers of [readHeaders, writeHeaders]) {
  const push = await http(gated, "POST", "/v1/tether/push", {}, headers);
  assert.equal(push.status, 401);
  assert.equal(push.data.code, "token_mismatch");
  const wrap = await http(gated, "POST", "/v1/lattice/wrap", { entry_hash: "ab".repeat(32) }, headers);
  assert.equal(wrap.status, 401);
  assert.equal(wrap.data.code, "token_mismatch");
  const wsReq = new Request("https://aziel-runtime.example/v1/session/open", { method: "POST", headers });
  const ws = await resolveCallerWorkspace({ request: wsReq, env: gated, sessionId: ownedId });
  assert.equal(ws.ok, false);
  assert.equal(ws.status, 401);
  assert.equal(ws.body && ws.body.code, "token_mismatch");
}

const writeCall = await http(gated, "POST", "/v1/fraggate/call", { slug: "foldlock", op: "health", confirm: true }, writeHeaders);
assert.notEqual(writeCall.data.code, "token_mismatch");
assert.notEqual(writeCall.status, 401);
const writeBg = await http(gated, "POST", "/v1/fraggate/call", { slug: "foldlock", op: "health", confirm: true, background: true }, writeHeaders);
assert.equal(writeBg.data.code, "FG-BACKGROUND");
assert.notEqual(writeBg.status, 401);
const writeMcp = sc(await mcp(gated, "tools/call", { name: "fraggate_call", arguments: { slug: "foldlock", op: "health", confirm: true } }, writeHeaders));
assert.notEqual(writeMcp.code, "token_mismatch");
const writeMem = await http(gated, "POST", "/v1/memory/observe", { subject: "scope", fact: "a write token can observe", confirm: true }, writeHeaders);
assert.notEqual(writeMem.status, 401);
assert.notEqual(writeMem.data.code, "token_mismatch");
for (const headers of [readHeaders]) {
  const readHealth = await http(gated, "POST", "/v1/fraggate/call", { slug: "foldlock", op: "health", confirm: true }, headers);
  assert.notEqual(readHealth.data.code, TOOL_OUT_OF_SCOPE);
  assert.notEqual(readHealth.data.code, "token_mismatch");
  assert.equal((await http(gated, "POST", "/v1/fraggate/call", { slug: "foldlock", op: "health", confirm: true, background: true }, headers)).data.code, TOOL_OUT_OF_SCOPE);
  assert.notEqual(sc(await mcp(gated, "tools/call", { name: "fraggate_call", arguments: { slug: "foldlock", op: "health", confirm: true } }, headers)).code, TOOL_OUT_OF_SCOPE);
  assert.equal((await http(gated, "POST", "/v1/memory/observe", { subject: "scope", fact: "read cannot observe", confirm: true }, headers)).data.code, TOOL_OUT_OF_SCOPE);
}

const leaveBody = { slug: "mesh", op: "leave", confirm: true, payload: { node_id: "scope-leave-1" } };
const writeLeaveCall = await http(gated, "POST", "/v1/fraggate/call", leaveBody, writeHeaders);
assert.equal(writeLeaveCall.data.code, TOOL_OUT_OF_SCOPE);
assert.equal(JSON.stringify(writeLeaveCall.data).includes("MESH-OK"), false);
const writeLeaveMcp = sc(await mcp(gated, "tools/call", { name: "fraggate_call", arguments: leaveBody }, writeHeaders));
assert.equal(writeLeaveMcp.code, TOOL_OUT_OF_SCOPE);
assert.equal(writeLeaveMcp.requested_tool_sha256, await sha256Hex("fraggate_call"));
const adminLeave = await http(gated, "POST", "/v1/fraggate/call", leaveBody, opHeaders);
assert.notEqual(adminLeave.data.code, TOOL_OUT_OF_SCOPE);

gated.__aziel_rate_limits = {
  fraggate_call: 1000000,
  mcp: 1000000,
  memory_mutate: 1000000,
  mesh_mutate: 1000000,
  anon_mutate: 1000000,
  exec: 1000000,
  open: 1000000,
};
const callers = [
  ["read", readHeaders],
  ["write", writeHeaders],
  ["admin", opHeaders],
];
let dispatchChecked = 0;
for (const pair of dispatchableSlugOps()) {
  const tier = fraggateCallTier({ slug: pair.slug, op: pair.op, confirm: true });
  const body = {
    slug: pair.slug,
    op: pair.op,
    confirm: true,
    payload: { node_id: "scope-dispatch-1", product: "foldlock", subject: "scope", fact: "scope" },
  };
  for (const [who, headers] of callers) {
    const allowed = who === "admin" || (!tier.unknown && (who === "read" ? tier.tier === RISK_READ : tier.tier === RISK_READ || tier.tier === RISK_LOW));
    const httpRes = await http(gated, "POST", "/v1/fraggate/call", body, headers);
    const mcpRes = sc(await mcp(gated, "tools/call", { name: "fraggate_call", arguments: body }, headers));
    if (allowed) {
      assert.notEqual(httpRes.data.code, TOOL_OUT_OF_SCOPE, `http ${who} ${pair.slug}/${pair.op}`);
      assert.notEqual(mcpRes.code, TOOL_OUT_OF_SCOPE, `mcp ${who} ${pair.slug}/${pair.op}`);
    } else {
      assert.equal(httpRes.data.code, TOOL_OUT_OF_SCOPE, `http ${who} ${pair.slug}/${pair.op} ${httpRes.data.code}`);
      assert.equal(mcpRes.code, TOOL_OUT_OF_SCOPE, `mcp ${who} ${pair.slug}/${pair.op} ${mcpRes.code}`);
    }
    dispatchChecked += 1;
  }
}
const unknownBody = { slug: "not-a-slug", op: "not-an-op", confirm: true };
assert.equal(fraggateCallTier(unknownBody).unknown, true);
assert.equal((await http(gated, "POST", "/v1/fraggate/call", unknownBody, readHeaders)).data.code, TOOL_OUT_OF_SCOPE);
assert.equal((await http(gated, "POST", "/v1/fraggate/call", unknownBody, writeHeaders)).data.code, TOOL_OUT_OF_SCOPE);
assert.notEqual((await http(gated, "POST", "/v1/fraggate/call", unknownBody, opHeaders)).data.code, TOOL_OUT_OF_SCOPE);
console.log(`dispatch checks ${dispatchChecked}`);

const clash = { name: "azos", slug: "foldlock", op: "session_open", confirm: true };
assert.equal(fraggateCallTier(clash).conflict, true);
assert.equal((await http(gated, "POST", "/v1/fraggate/call", clash, readHeaders)).data.code, TARGET_CONFLICT);
assert.equal(sc(await mcp(gated, "tools/call", { name: "fraggate_call", arguments: clash }, readHeaders)).code, TARGET_CONFLICT);
const verbClash = { slug: "foldlock", op: "health", verb: "invite", confirm: true };
assert.equal((await http(gated, "POST", "/v1/fraggate/call", verbClash, writeHeaders)).data.code, TARGET_CONFLICT);
assert.equal(JSON.stringify((await http(gated, "POST", "/v1/fraggate/call", clash, readHeaders)).data).includes("FG-OK"), false);
const parsedLeave = { name: "mesh_leave", confirm: true, payload: { node_id: "parsed-leave" } };
assert.equal(fraggateCallTier(parsedLeave).tool, "mesh_leave");
assert.equal((await http(gated, "POST", "/v1/fraggate/call", parsedLeave, readHeaders)).data.code, TOOL_OUT_OF_SCOPE);

const sameTarget = { slug: "mesh", name: "qnm", op: "status" };
assert.equal(fraggateCallTier(sameTarget).conflict, false);
assert.notEqual((await http(anonEnv, "POST", "/v1/fraggate/call", sameTarget)).data.code, TARGET_CONFLICT);
const differentTarget = { slug: "godlock", name: "mesh", op: "leave", confirm: true };
assert.equal((await http(anonEnv, "POST", "/v1/fraggate/call", differentTarget)).data.code, TARGET_CONFLICT);
const execClash = await http(gated, "POST", `/v1/session/${ownedId}/exec`, { slug: "godlock", name: "mesh", op: "leave", confirm: true }, opHeaders);
assert.equal(execClash.data.code, TARGET_CONFLICT);

const meshVariants = ["leave", "join", "heartbeat", "broadcast"];
const encodedMesh = {
  leave: "/v1/mesh/%6Ceave",
  join: "/v1/mesh/%6Aoin",
  heartbeat: "/v1/mesh/%68eartbeat",
  broadcast: "/v1/mesh/%62roadcast",
};
const variantOf = (action) => [
  `/v1/mesh/${action}/`,
  `/v1/mesh/${action.toUpperCase()}`,
  `/v1/mesh/${action[0].toUpperCase()}${action.slice(1)}/`,
  `/v1/mesh//${action}`,
  encodedMesh[action],
];
for (const action of meshVariants) {
  for (const path of variantOf(action)) {
    for (const [who, headers] of [["read", readHeaders], ["write", writeHeaders]]) {
      const body = action === "broadcast"
        ? { node_id: `var-${action}`, hash: "ab".repeat(32) }
        : { product: "foldlock", node_id: `var-${action}` };
      if (action === "leave") body.confirm = true;
      const res = await http(gated, "POST", path, body, headers);
      if (action === "leave" || who === "read") {
        assert.equal(res.data.code, TOOL_OUT_OF_SCOPE, `${who} ${path} ${res.data.code}`);
      } else {
        assert.equal(res.data.code, CONFIRM_REQUIRED, `${who} ${path} ${res.data.code}`);
      }
    }
  }
}
const memoryVariants = [
  "/v1/memory/calibrate/",
  "/v1/memory/CALIBRATE",
  "/v1/memory/Calibrate/",
  "/v1/memory//calibrate",
  "/v1/memory/%63alibrate",
];
for (const path of memoryVariants) {
  assert.equal((await http(gated, "POST", path, { subject: "v", fact: "v" }, readHeaders)).data.code, TOOL_OUT_OF_SCOPE, path);
  assert.notEqual((await http(gated, "POST", path, { subject: "v", fact: "v" }, writeHeaders)).data.code, TOOL_OUT_OF_SCOPE, path);
}
const sessionVariants = [
  `/v1/session/${ownedId}/party/`,
  `/v1/session/${ownedId}/PARTY`,
  `/v1/session/${ownedId}/Party/`,
  `/v1/session/${ownedId}//party`,
  `/v1/session/${ownedId}/%70arty`,
];
for (const path of sessionVariants) {
  for (const headers of [readHeaders, writeHeaders]) {
    const res = await http(gated, "POST", path, { party_id: "variant" }, headers);
    assert.equal(res.status, 401, path);
    assert.equal(res.data.code, "token_mismatch", path);
  }
}

for (const [door, run] of [
  ["http", () => http(gated, "POST", "/v1/mesh/sot-sync", { confirm: true }, readHeaders)],
  ["fraggate", () => http(gated, "POST", "/v1/fraggate/call", { slug: "mesh", op: "sot-sync", confirm: true }, readHeaders)],
  ["interface", () => http(gated, "POST", "/v1/interface", { call: "mesh_sot_sync", confirm: true }, readHeaders)],
  ["mcp-interface", () => mcp(gated, "interface/orchestrate", { call: "mesh_sot_sync", confirm: true }, readHeaders).then((row) => ({ data: row.result || {} }))],
]) {
  const res = await run();
  assert.equal(res.data.code, TOOL_OUT_OF_SCOPE, door);
  assert.notEqual(res.data.written, true, door);
}

const stringConfirm = await http(gated, "POST", "/v1/interface", { call: "route", q: "fold this note", confirm: "true" }, readHeaders);
assert.notEqual(stringConfirm.data.dispatched, true);
assert.notEqual(stringConfirm.data.executed, true);
assert.notEqual(stringConfirm.data.door && stringConfirm.data.door.code, "FG-OK");

gated.INTERFACE_LEDGER_CAP = 1000000;
const interfaceOps = dispatchableSlugOps().filter((pair) => pair.stub !== true && uiDomainForSlug(pair.slug) && (LIVE_OPS[pair.slug] || []).includes(pair.op));
for (let i = 0; i < interfaceOps.length; i += 8) {
  const steps = interfaceOps.slice(i, i + 8).map((pair) => ({ slug: pair.slug, op: pair.op }));
  const planned = await http(gated, "POST", "/v1/interface", { call: "worker_plan", steps });
  assert.equal(planned.data.ok, true, JSON.stringify(planned.data).slice(0, 240));
}
function ifaceCode(data) {
  if (data && data.door && data.door.code) return data.door.code;
  return data && data.code;
}
let interfaceChecked = 0;
for (const pair of interfaceOps) {
  const tier = fraggateCallTier({ slug: pair.slug, op: pair.op, confirm: true });
  const body = {
    call: "seal",
    confirm: true,
    slug: pair.slug,
    op: pair.op,
    payload: { node_id: "scope-iface", product: "foldlock", subject: "scope", fact: "scope", text: "scope" },
  };
  for (const [who, headers] of callers) {
    const allowed = who === "admin" || (!tier.unknown && (who === "read" ? tier.tier === RISK_READ : tier.tier === RISK_READ || tier.tier === RISK_LOW));
    const httpRes = await http(gated, "POST", "/v1/interface", body, headers);
    const mcpRaw = await mcp(gated, "interface/orchestrate", body, headers);
    const mcpBody = mcpRaw.result || {};
    const httpCode = ifaceCode(httpRes.data);
    const mcpCode = ifaceCode(mcpBody);
    if (allowed) {
      assert.notEqual(httpCode, TOOL_OUT_OF_SCOPE, `iface http ${who} ${pair.slug}/${pair.op}`);
      assert.notEqual(mcpCode, TOOL_OUT_OF_SCOPE, `iface mcp ${who} ${pair.slug}/${pair.op}`);
    } else {
      assert.equal(httpCode, TOOL_OUT_OF_SCOPE, `iface http ${who} ${pair.slug}/${pair.op} ${httpCode}`);
      assert.equal(mcpCode, TOOL_OUT_OF_SCOPE, `iface mcp ${who} ${pair.slug}/${pair.op} ${mcpCode}`);
      assert.notEqual(httpRes.data.executed, true, pair.slug + "/" + pair.op);
      assert.notEqual(mcpBody.executed, true, pair.slug + "/" + pair.op);
    }
    interfaceChecked += 1;
  }
}
console.log(`interface checks ${interfaceChecked}`);

const learnBefore = (await storeFor(gated).loadRecords("learn")).length;
for (const path of ["/v1/memory/calibrate", "/v1/memory/resolve", "/v1/memory/rebuild-index"]) {
  const readMem = await http(gated, "POST", path, { subject: "scope", fact: "no write" }, readHeaders);
  assert.equal(readMem.data.code, TOOL_OUT_OF_SCOPE, path);
}
assert.equal((await storeFor(gated).loadRecords("learn")).length, learnBefore);
for (const path of ["/v1/memory/calibrate", "/v1/memory/resolve"]) {
  const writeMem = await http(gated, "POST", path, { subject: "scope", fact: "write may try" }, writeHeaders);
  assert.notEqual(writeMem.data.code, TOOL_OUT_OF_SCOPE, path);
  assert.notEqual(writeMem.status, 401, path);
}
const writeRebuild = await http(gated, "POST", "/v1/memory/rebuild-index", {}, writeHeaders);
assert.equal(writeRebuild.data.code, TOOL_OUT_OF_SCOPE);
const adminRebuild = await http(gated, "POST", "/v1/memory/rebuild-index", {}, opHeaders);
assert.notEqual(adminRebuild.data.code, TOOL_OUT_OF_SCOPE);
for (const path of ["/v1/mesh/heartbeat", "/v1/mesh/broadcast"]) {
  const readMesh = await http(gated, "POST", path, { node_id: "scope-beat-1", hash: "ab".repeat(32) }, readHeaders);
  assert.equal(readMesh.data.code, TOOL_OUT_OF_SCOPE, path);
  const writeMesh = await http(gated, "POST", path, { node_id: "scope-beat-1", hash: "ab".repeat(32), confirm: true }, writeHeaders);
  assert.notEqual(writeMesh.data.code, TOOL_OUT_OF_SCOPE, path);
  assert.notEqual(writeMesh.data.code, CONFIRM_REQUIRED, path);
}

const readJoin = await http(gated, "POST", "/v1/mesh/join", { product: "foldlock", node_id: "read-scope-join" }, readHeaders);
assert.equal(readJoin.data.code, TOOL_OUT_OF_SCOPE);
const writeJoinLoose = await http(gated, "POST", "/v1/mesh/join", { product: "foldlock", node_id: "write-string-join", confirm: "true" }, writeHeaders);
assert.equal(writeJoinLoose.data.code, CONFIRM_REQUIRED);
const writeJoin = await http(gated, "POST", "/v1/mesh/join", { product: "foldlock", node_id: "write-scope-join1", confirm: true }, writeHeaders);
assert.notEqual(writeJoin.data.code, TOOL_OUT_OF_SCOPE);
assert.notEqual(writeJoin.data.code, CONFIRM_REQUIRED);
assert.notEqual(writeJoin.data.code, "token_mismatch");
const writeLeave = await http(gated, "POST", "/v1/mesh/leave", { node_id: "write-scope-join1", confirm: true }, writeHeaders);
assert.equal(writeLeave.data.code, TOOL_OUT_OF_SCOPE);

const mutants = [
  ["session-auth", async () => {
    const res = await http(gated, "POST", `/v1/session/${ownedId}/party`, { party_id: "mutant" }, readHeaders);
    assert.equal(res.status, 401);
  }],
  ["session:runtime_session_open", async () => {
    const res = await http(gated, "POST", "/v1/session/open", {}, readHeaders);
    assert.equal(res.data.code, TOOL_OUT_OF_SCOPE);
  }],
  ["session:runtime_session_policy", async () => {
    const res = await http(gated, "POST", `/v1/session/${ownedId}/policy`, { allow_slugs: ["foldlock"] }, readHeaders);
    assert.equal(res.data.code, TOOL_OUT_OF_SCOPE);
  }],
  ["session:runtime_session_exec", async () => {
    const res = await http(gated, "POST", `/v1/session/${ownedId}/exec`, { slug: "foldlock", op: "health", payload: {}, confirm: true }, readHeaders);
    assert.equal(res.data.code, TOOL_OUT_OF_SCOPE);
  }],
  ["session:runtime_session_close", async () => {
    const res = await http(gated, "POST", `/v1/session/${ownedId}/close`, { confirm: true }, readHeaders);
    assert.equal(res.data.code, TOOL_OUT_OF_SCOPE);
  }],
  ["fraggate-background", async () => {
    const res = await http(gated, "POST", "/v1/fraggate/call", { slug: "foldlock", op: "health", background: true }, readHeaders);
    assert.equal(res.data.code, TOOL_OUT_OF_SCOPE);
  }],
  ["mcp-call", async () => {
    const res = sc(await mcp(gated, "tools/call", { name: "fraggate_call", arguments: { slug: "mesh", op: "leave", confirm: true, payload: { node_id: "mcp-mut" } } }, readHeaders));
    assert.equal(res.code, TOOL_OUT_OF_SCOPE);
  }],
  ["interface-dispatch", async () => {
    const pair = interfaceOps.find((row) => fraggateCallTier({ slug: row.slug, op: row.op, confirm: true }).tier === RISK_LOW);
    assert.ok(pair);
    const res = await http(gated, "POST", "/v1/interface", { call: "seal", confirm: true, slug: pair.slug, op: pair.op, payload: {} }, readHeaders);
    const code = (res.data.door && res.data.door.code) || res.data.code;
    assert.equal(code, TOOL_OUT_OF_SCOPE);
  }],
  ["route-path", async () => {
    const res = await http(gated, "POST", "/v1/mesh/leave/", { node_id: "route-mut", confirm: true }, readHeaders);
    assert.equal(res.data.code, TOOL_OUT_OF_SCOPE);
  }],
  ["fraggate-op-tier", async () => {
    const res = await http(gated, "POST", "/v1/fraggate/call", { slug: "mesh", op: "leave", confirm: true, payload: { node_id: "tier-mut" } }, writeHeaders);
    assert.equal(res.data.code, TOOL_OUT_OF_SCOPE);
  }],
  ["mesh:mesh_join", async () => {
    const res = await http(gated, "POST", "/v1/mesh/join", { product: "foldlock", node_id: "mutant-join" }, readHeaders);
    assert.equal(res.data.code, TOOL_OUT_OF_SCOPE);
  }],
  ["mesh:mesh_leave", async () => {
    const res = await http(gated, "POST", "/v1/mesh/leave", { node_id: "mutant-leave", confirm: true }, readHeaders);
    assert.equal(res.data.code, TOOL_OUT_OF_SCOPE);
  }],
  ["memory-observe", async () => {
    const res = await http(gated, "POST", "/v1/memory/observe", { subject: "m", fact: "m", confirm: true }, readHeaders);
    assert.equal(res.data.code, TOOL_OUT_OF_SCOPE);
  }],
  ["workspace-scope", async () => {
    const res = await http(gated, "POST", "/v1/fraggate/call", { slug: "foldlock", op: "health", confirm: true }, writeHeaders);
    assert.notEqual(res.data.code, "token_mismatch");
  }],
];
let killed = 0;
for (const [id, check] of mutants) {
  setScopeMutant(id);
  let failed = false;
  try {
    await check();
  } catch {
    failed = true;
  } finally {
    setScopeMutant(null);
  }
  if (!failed) throw new Error(`mutant survived: ${id}`);
  killed += 1;
}
console.log(`mutants killed ${killed} / total ${mutants.length}`);

const longName = "tool-" + "n".repeat(200);
const capped = await boundRequestedTool(longName);
assert.equal(capped.requested_tool.length, 128);
assert.equal(capped.requested_tool_sha256, await sha256Hex(longName));
const longReceipt = await sealRefusal(storeFor(anonEnv), {
  code: CONFIRM_REQUIRED,
  tool: "fraggate_call",
  args: {},
  minuteBucket: 9,
  extra: { requested_tool: longName, risk_tier: RISK_LOW, cost_incurring: true },
});
assert.equal(longReceipt.sealed, true);
assert.equal(longReceipt.requested_tool, longName.slice(0, 128));
assert.equal(longReceipt.requested_tool_sha256, capped.requested_tool_sha256);
const longRow = (await storeFor(anonEnv).loadRecords("refusals")).find((row) => row.refusal && row.refusal.requested_tool_sha256 === capped.requested_tool_sha256);
assert.ok(longRow);
assert.equal(longRow.refusal.requested_tool.length, 128);
assert.equal(JSON.stringify(longRow).includes(longName), false);
assert.equal(await boundRequestedTool("   \n\t"), null);
const blankReceipt = await sealRefusal(storeFor(anonEnv), {
  code: CONFIRM_REQUIRED,
  tool: "fraggate_call",
  args: {},
  minuteBucket: 10,
  extra: { requested_tool: "   ", risk_tier: RISK_LOW },
});
assert.equal(blankReceipt.requested_tool, undefined);
assert.equal(JSON.stringify(blankReceipt).includes("requested_tool"), false);

const fixture = JSON.parse(readFileSync(new URL("../fixtures/session-receipt-chain.json", import.meta.url), "utf8"));
assert.equal((await verifyChainStrict(fixture.receipts)).ok, true, "older receipts stay valid");

const src = readFileSync(new URL("../src/tool-scope.js", import.meta.url), "utf8");
const paper = readFileSync(new URL("../docs/designs/AZRT-TOOL-SCOPE-1.0.md", import.meta.url), "utf8");
for (const text of [src, paper]) {
  assert.equal(/\bsigned\b/i.test(text), false);
  assert.equal(/\bimmutable\b/i.test(text), false);
}
assert.match(paper, /hash-linked/);
assert.match(paper, /sealed/);
assert.match(paper, /tamper-evident/);
assert.match(paper, /not live/);
assert.match(paper, /Paid satellite stays HELD/);
assert.match(paper, /Cap-7 is not ICANN/);
assert.equal(paper.includes("LIVE"), false);

const here = dirname(fileURLToPath(import.meta.url));
const bundled = [];
const seen = new Set();
function walkProduction(abs) {
  if (seen.has(abs) || !abs.endsWith(".js") || !existsSync(abs)) return;
  seen.add(abs);
  const text = readFileSync(abs, "utf8");
  bundled.push(text);
  const spec = /(?:from\s+|import\s*\(\s*)["'](\.[^"']+)["']/g;
  let match;
  while ((match = spec.exec(text))) {
    const next = match[1].endsWith(".js") ? match[1] : `${match[1]}.js`;
    walkProduction(resolve(dirname(abs), next));
  }
}
walkProduction(resolve(here, "../src/index.js"));
const bundleText = bundled.join("\n");
assert.equal(bundleText.includes("setScopeMutant"), false);
assert.equal(bundleText.includes("setTestCostTool"), false);
assert.ok(bundleText.includes("scopeMutantSkips"));

console.log("verify-tool-scope: ok");
