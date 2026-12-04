/**
 * AZRT-TOOL-SCOPE-1.0 — scoped tools/list, risk tier, confirm, sealed refusals.
 * Not live. The ack-clock RIB-066 module is a different gate and stays as it is.
 * Receipts are hash-linked, sealed, and tamper-evident.
 * Cap-7 is not ICANN. Paid satellite stays HELD. No paid provider path.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
  COST_FIXTURE_NAME,
  COST_HELD,
  COST_INCURRING_TOOLS,
  PAID_PROVIDER_ENABLED,
  RISK_HIGH,
  RISK_LOW,
  RISK_READ,
  RISK_TIERS,
  TOOL_OUT_OF_SCOPE,
  TOOL_SCOPE_LIVE,
  TOOL_SCOPE_SPEC,
  assessDeclared,
  boundary,
  declareToolScope,
  runCostFixture,
} from "../src/tool-scope.js";
import { sha256Hex } from "../src/session-core.js";
import { boundRequestedTool, sealRefusal } from "../src/receipt-guard.js";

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
assert.equal(PUBLIC_MCP_TOOLS.length, 36);
assert.equal(readFileSync(new URL("../src/ack-clock.js", import.meta.url), "utf8").includes("AZRT-ACK-CLOCK-1.0"), true);

const anonEnv = envFor();
const anon = await mcp(anonEnv, "tools/list");
assert.equal(anon.result.tools.length, 36, "unauthenticated tools/list stays 36");
assert.equal(anon.result._meta["aziel/tool_scope"].scope, "public");
assert.equal(anon.result._meta["aziel/tool_scope"].full_count, 36);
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
assert.equal(opList.result.tools.length, 36, "operator tools/list stays 36");
assert.equal(opList.result._meta["aziel/tool_scope"].scope, "operator");

const stranger = await mcp(opEnv, "tools/list", {}, { authorization: "Bearer not-a-scope-token" });
assert.ok(stranger.result.tools.length < 36, "an unrecognized bearer is not the public list");
assert.equal(stranger.result._meta["aziel/tool_scope"].scope, "read");
assert.equal(stranger.result.tools.every((t) => t.risk_tier === RISK_READ), true);
const malformed = await mcp(opEnv, "tools/list", {}, { authorization: "Basic not-a-bearer" });
assert.equal(malformed.result._meta["aziel/tool_scope"].scope, "read");
assert.ok(malformed.result.tools.length < 36);

const readList = await mcp(opEnv, "tools/list", {}, { "x-aziel-runtime-token": READ });
assert.equal(readList.result._meta["aziel/tool_scope"].scope, "read");
assert.ok(readList.result.tools.length > 0);
assert.ok(readList.result.tools.length < 36);
const readNames = readList.result.tools.map((t) => t.name);
for (const tool of readList.result.tools) {
  assert.equal(tool.risk_tier, RISK_READ, tool.name);
  assert.equal(tool.cost_incurring, false, tool.name);
}
for (const hidden of ["fraggate_call", "chainlock_seal", "mesh_leave", "runtime_run", "runtime_session_exec", "decisiongate_check", "chainlock_append"]) {
  assert.equal(readNames.includes(hidden), false, hidden);
}
assert.ok(readNames.includes("runtime_skill"));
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

const opened = await http(opEnv, "POST", "/v1/session/open", {});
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

const plain = await http(anonEnv, "POST", "/v1/session/open", {});
const plainExec = await http(anonEnv, "POST", `/v1/session/${plain.data.session.id}/exec`, {
  slug: "foldlock",
  op: "health",
  payload: {},
});
assert.equal(plainExec.data.code, CONFIRM_REQUIRED);
assert.equal(plainExec.data.refusal_receipt.sealed, true);
const plainClose = await http(anonEnv, "POST", `/v1/session/${plain.data.session.id}/close`, {});
assert.equal(plainClose.data.code, CONFIRM_REQUIRED);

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

const unpaid = runCostFixture({});
assert.equal(unpaid.code, CONFIRM_REQUIRED);
assert.equal(unpaid.provider_called, false);
assert.equal(unpaid.paid_provider_enabled, false);
assert.equal(unpaid.executed, false);
const paid = runCostFixture({ confirm: true, dry_run: true });
assert.equal(paid.code, COST_HELD);
assert.equal(paid.provider_called, false);
assert.equal(paid.paid_provider_enabled, false);
assert.equal(PUBLIC_MCP_TOOLS.includes(COST_FIXTURE_NAME), false);
assert.equal(COST_INCURRING_TOOLS.includes(COST_FIXTURE_NAME), false);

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

console.log("verify-tool-scope: ok");
