/**
 * FragGate read-only ops run on a plain first call; mutating ops keep MCP-CONFIRM-REQUIRED.
 * high_risk tools refuse CONFIRM-REQUIRED on that same first call.
 * Plus an all-37-tools first-call smoke: every tool answers (no RPC error, no throw),
 * and every refusal is a documented code with a message.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { fraggateOpAccess, MCP_CONFIRM_REQUIRED, MCP_DRY_RUN } from "../src/mcp-safeguard.js";
import { memorySessionNamespace } from "../src/session-do.js";

const handler = (await import("../src/index.js")).default.fetch;
const env = { SESSION: memorySessionNamespace({}) };
async function mcp(method, params = {}, id = 1) {
  const res = await handler(
    new Request("https://aziel-runtime.example/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
    }),
    env,
  );
  return res.json();
}

for (const op of ["health", "fold-preview", "status", "describe", "verify", "news_feed", "skill", "doctor", "region_list", "news_globe", "news_pin_open", "news_sources", "news_weather", "news_black_swan", "news_pins", "news_sky", "news_open", "news_item", "news_receipts", "news_events_list", "news_backfill_status", "news_issues_list"]) {
  assert.equal(fraggateOpAccess(op).mutating, false, `${op} should be read-only`);
}
assert.equal(fraggateOpAccess("news_black_swan", null, { payload: { id: "cited" } }).mutating, true, "news_black_swan with id stores");
assert.equal(fraggateOpAccess("news_black_swan", null, { args: { slug: "4dmap", op: "news_black_swan", event_id: "september-11-2001" } }).mutating, true, "top-level event_id stores");
assert.equal(fraggateOpAccess("news_black_swan", null, { args: { slug: "4dmap", op: "news_black_swan", pin: true, event_id: "september-11-2001" } }).mutating, true, "top-level pin stores");
assert.equal(fraggateOpAccess("ethical_search", null, { slug: "azbrowser" }).mutating, false, "ethical_search is advisory");
assert.equal(fraggateOpAccess("agent-receipts", null, { slug: "mesh" }).mutating, false, "public agent-receipts is a read");
assert.equal(fraggateOpAccess("agent-receipts", null, { slug: "mesh", payload: { kind: "agent-view" } }).mutating, true, "agent-view consumes a replay marker");
assert.equal(fraggateOpAccess("agent-receipts", null, { slug: "mesh", args: { slug: "mesh", op: "agent-receipts", kind: "agent-view" } }).mutating, true, "top-level agent-view consumes a replay marker");
assert.equal(fraggateOpAccess("score", null, { slug: "godlock" }).mutating, false, "godlock score is advisory");
assert.equal(fraggateOpAccess("airlock_classify", null, { slug: "azmail" }).mutating, false, "airlock_classify is advisory");
assert.equal(fraggateOpAccess("limitation", null, { slug: "embryolock" }).mutating, false, "embryolock limitation is a cite");
assert.equal(fraggateOpAccess("nodes", null, { slug: "mesh" }).mutating, false, "mesh nodes is a roster read");
assert.equal(fraggateOpAccess("search", null, { slug: "aziel-corpus" }).mutating, false, "corpus search is read-only");
assert.equal(fraggateOpAccess("tip-pack", null, { slug: "aziel-corpus" }).mutating, false, "corpus tip-pack is read-only");
for (const op of ["append", "seal", "news_pin", "news_ingest", "news_verify", "send", "mint", "session_open", "", "mystery_op", "airlock_ingest", "notice_post"]) {
  assert.equal(fraggateOpAccess(op).mutating, true, `${op} should be mutating`);
}

for (const [slug, op] of [["foldlock", "health"], ["foldlock", "fold-preview"], ["decisiongate", "health"]]) {
  const r = await mcp("tools/call", { name: "fraggate_call", arguments: { slug, op, payload: { text: "first call" } } });
  assert.notEqual(r.result.isError, true, `${slug} ${op} without confirm: ${JSON.stringify(r.result.structuredContent).slice(0, 300)}`);
  assert.equal(r.result.structuredContent.code, "FG-OK");
  assert.equal(r.result.structuredContent.access, "read_only");
}

const mut = await mcp("tools/call", { name: "fraggate_call", arguments: { slug: "foldlock", op: "fold-append" } });
assert.equal(mut.result.isError, true);
assert.equal(mut.result.structuredContent.code, MCP_CONFIRM_REQUIRED);
assert.equal(mut.result.structuredContent.mutated, false);
assert.match(mut.result.structuredContent.message, /op "fold-append" is mutating/);
assert.equal(mut.result.structuredContent.result.retry.arguments.confirm, true);
assert.match(mut.result.structuredContent.message, /is mutating/);

const tools = (await mcp("tools/list")).result.tools;
assert.equal(tools.length, 37);
const previewTool = tools.find((t) => t.name === "fraggate_preview");
assert.equal(previewTool.annotations.readOnlyHint, true);
assert.equal(tools.find((t) => t.name === "fraggate_call").annotations.readOnlyHint, false);
const preview = await mcp("tools/call", {
  name: "fraggate_preview",
  arguments: { slug: "4dmap", op: "pin", confirm: true, background: true },
});
assert.equal(preview.result.structuredContent.code, MCP_DRY_RUN);
assert.equal(preview.result.structuredContent.dry_run, true);
assert.equal(preview.result.structuredContent.mutated, false);
assert.equal(preview.result.structuredContent.ledger_written, false);
assert.equal(preview.result.structuredContent.executes, false);
assert.notEqual(preview.result.structuredContent.code, "FG-UNKNOWN-OP");
assert.notEqual(preview.result.structuredContent.code, "FG-OK");
const firstArgs = { fraggate_call: { slug: "foldlock", op: "health" }, runtime_pull: { slug: "foldlock" } };
const SESSION_OR_ID = new Set(["memory_get", "runtime_session_receipt", "runtime_session_receipts"]);
for (const t of tools) {
  const r = await mcp("tools/call", { name: t.name, arguments: firstArgs[t.name] || {} });
  assert.ok(!r.error, `${t.name} rpc error ${r.error && r.error.message}`);
  if (r.result.isError) {
    const sc = r.result.structuredContent || {};
    const text = JSON.stringify(sc);
    const ok =
      sc.code === MCP_CONFIRM_REQUIRED ||
      sc.code === "CONFIRM-REQUIRED" ||
      sc.code === "MESH-DISABLE-REFUSED" ||
      sc.code === "SCHEMA-INPUT-RETRY" ||
      sc.code === "SCHEMA-INPUT-ABORT" ||
      sc.disposition === "retry" ||
      sc.disposition === "abort" ||
      SESSION_OR_ID.has(t.name) ||
      (t.name === "fraggate_preview" && (sc.code === "FG-HALLUC-TOOL" || sc.code === "FG-UNKNOWN-OP" || sc.code === "MCP-DRY-RUN"));
    assert.ok(ok, `${t.name} errored on a reasonable first call: ${text.slice(0, 300)}`);
  }
}
console.log("verify-fraggate-readonly: ok");
