/**
 * Regression suite for Wave 1 audit security hardening (10 confirmed defects):
 * AUD-034, AUD-031, AUD-037, AUD-045, AUD-050, AUD-043, AUD-027, AUD-036, AUD-032, AUD-047.
 * Pure local / hermetic checks; zero network; zero spend.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 * SPDX-License-Identifier: Apache-2.0
 */
import { withHttpConfirm } from "./http-confirm.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";

import { arkFirewall, scrubCredentialKeys } from "../src/account/firewall.js";
import { evaluateMutateSafeguard } from "../src/mcp-safeguard.js";
import {
  MAX_JSON_DEPTH,
  readCappedBytes,
  withDeadline,
  assertWithinDeadline,
  DeadlineExceededError,
} from "../src/request-limits.js";
import { fetchSiblingJson } from "../src/social-status.js";
import { normalizeAttemptLink, linkSessionAttempt } from "../src/receipt-attempt.js";
import { fraggateCall } from "../src/fraggate/door.js";
import { buildRegistry, resolveOpAlias } from "../src/fraggate/registry.js";
import { resetLedger } from "../src/fraggate/ledger.js";
import { PRODUCTS } from "../src/index.js";
import { evaluateReady } from "../src/production.js";
import { expectSpecOf, contextOf } from "../src/receipt-guard.js";
import { redactValue } from "../src/run-observability.js";

let passed = 0;
const ok = (label) => { passed++; };

// 1. AUD-034: arkFirewall recursively strips nested credentials inside payload
{
  const secretPassphrase = "nested-passphrase-value-034";
  const secretPwd = "nested-pwd-value-034";
  const scrubbed = await arkFirewall({
    slug: "ark",
    op: "account_open",
    payload: {
      note: "keep-me",
      a: { passphrase: secretPassphrase, deep: [{ pwd: secretPwd, ok: true }] },
    },
  });
  const serialized = JSON.stringify(scrubbed);
  assert.equal(serialized.includes(secretPassphrase), false, "AUD-034 nested passphrase must be stripped");
  assert.equal(serialized.includes(secretPwd), false, "AUD-034 nested pwd must be stripped");
  assert.equal(scrubbed.payload.note, "keep-me");
  assert.equal(scrubbed.payload.a.deep[0].ok, true);
  ok("AUD-034");
}

// 2. AUD-031: scrubCredentialKeys aligns with MAX_JSON_DEPTH (12) and fails closed on overflow
{
  // Build nested object at depth 10 with password + username
  let nested = { password: "deep-secret-depth10", username: "deep-user-depth10", keep: "yes" };
  for (let i = 0; i < 9; i++) nested = { wrap: nested };
  const cleaned = scrubCredentialKeys(nested);
  const json = JSON.stringify(cleaned);
  assert.equal(json.includes("deep-secret-depth10"), false, "AUD-031 depth-10 password scrubbed");
  assert.equal(json.includes("deep-user-depth10"), false, "AUD-031 depth-10 username scrubbed");
  assert.equal(json.includes("yes"), true);

  // Depth > MAX_JSON_DEPTH (14) must fail closed, never returning unscrubbed secret
  let tooDeep = { password: "overflow-secret-depth14" };
  for (let i = 0; i < MAX_JSON_DEPTH + 2; i++) tooDeep = { wrap: tooDeep };
  const overflowOut = scrubCredentialKeys(tooDeep);
  const overflowJson = JSON.stringify(overflowOut);
  assert.equal(overflowJson.includes("overflow-secret-depth14"), false, "AUD-031 depth overflow fails closed");
  assert.equal(overflowJson.includes("[REDACTED:depth]"), true);

  // MCP confirm-required retry hint must not echo depth-10 credentials
  const gated = evaluateMutateSafeguard("fraggate_call", { slug: "ark", op: "account_open", payload: nested });
  assert.equal(gated.gated, true);
  const envJson = JSON.stringify(gated.envelope);
  assert.equal(envJson.includes("deep-secret-depth10"), false, "AUD-031 MCP retry hint scrubs depth-10 secret");
  assert.equal(envJson.includes("deep-user-depth10"), false, "AUD-031 MCP retry hint scrubs depth-10 user");
  ok("AUD-031");
}

// 3. AUD-037: withDeadline propagates AbortSignal and fences post-timeout mutations
{
  let mutated = false;
  let signalAborted = false;
  let fencedError = null;
  const out = await withDeadline(
    async (signal) => {
      signal.addEventListener("abort", () => { signalAborted = true; });
      await new Promise((r) => setTimeout(r, 40));
      try {
        assertWithinDeadline();
        mutated = true;
      } catch (err) {
        fencedError = err;
        throw err;
      }
      return "late";
    },
    5,
    () => ({ timed_out: true }),
  );
  assert.deepEqual(out, { timed_out: true });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(signalAborted, true, "AUD-037 AbortSignal must abort on deadline");
  assert.equal(mutated, false, "AUD-037 mutation must not land after timeout");
  assert.ok(fencedError instanceof DeadlineExceededError, "AUD-037 assertWithinDeadline throws DeadlineExceededError");
  ok("AUD-037");
}

// 4. AUD-045: readCappedBytes streams and cancels immediately on overflow (no full buffering)
{
  let chunksPulled = 0;
  const totalChunks = 20;
  const chunkSize = 64 * 1024; // 64 KiB
  const stream = new ReadableStream({
    pull(controller) {
      if (chunksPulled >= totalChunks) {
        controller.close();
        return;
      }
      chunksPulled++;
      controller.enqueue(new Uint8Array(chunkSize));
    },
  });
  const req = new Request("https://aziel-runtime.example/v1/fraggate/call", {
    method: "POST",
    body: stream,
    duplex: "half",
  });
  const res = await readCappedBytes(req, 256 * 1024);
  assert.equal(res.ok, false);
  assert.equal(res.refuse.code, "BODY_TOO_LARGE");
  assert.ok(chunksPulled <= 6, `AUD-045 should stop streaming near cap, pulled ${chunksPulled}/${totalChunks}`);
  ok("AUD-045");
}

// 5. AUD-050: fetchSiblingJson streams sibling response and cancels immediately on >64 KiB overflow
{
  let chunksPulled = 0;
  const totalChunks = 20;
  const chunkSize = 32 * 1024; // 32 KiB
  const stream = new ReadableStream({
    pull(controller) {
      if (chunksPulled >= totalChunks) {
        controller.close();
        return;
      }
      chunksPulled++;
      controller.enqueue(new Uint8Array(chunkSize));
    },
  });
  const fakeFetch = async () =>
    new Response(stream, {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  const out = await fetchSiblingJson("https://sibling.example/status.json", { fetch: fakeFetch });
  assert.equal(out.ok, false);
  assert.equal(out.error, "body_too_large");
  assert.ok(chunksPulled <= 4, `AUD-050 should stop streaming near 64 KiB cap, pulled ${chunksPulled}/${totalChunks}`);
  ok("AUD-050");
}

// 6. AUD-043: parent_receipt_id validated (attempt_n=1 with parent refused; bogus parent refused; valid chain allowed)
{
  const badFirst = normalizeAttemptLink({ request_id: "req_aud043", attempt_n: 1, parent_receipt_id: "f".repeat(64) });
  assert.equal(badFirst.ok, false, "AUD-043 attempt_n 1 with parent must be refused");

  const badSession = linkSessionAttempt(
    { receipts: [] },
    { request_id: "req_aud043", attempt_n: 2, parent_receipt_id: "f".repeat(64) },
  );
  assert.equal(badSession.ok, false, "AUD-043 session bogus parent must be refused");

  resetLedger();
  const registry = buildRegistry(PRODUCTS);
  const bogusDoor = await fraggateCall(
    {
      slug: "forgereceipts",
      op: "receipt",
      note: "bogus parent test",
      request_id: "req_aud043_door",
      attempt_n: 7,
      parent_receipt_id: "not-a-receipt-hash",
    },
    registry,
    registry.bySlug,
    {},
  );
  assert.equal(bogusDoor.ok, false, "AUD-043 malformed parent_receipt_id must be refused");
  assert.equal(bogusDoor.code, "FG-GATE-REFUSE");

  // In-isolate: a well-formed parent that names no recorded attempt of a known request_id is refused.
  const knownFirst = await fraggateCall(
    { slug: "forgereceipts", op: "receipt", note: "known", request_id: "req_aud043_known", attempt_n: 1 },
    registry,
    registry.bySlug,
    {},
  );
  assert.equal(knownFirst.code, "FG-OK");
  const forgedInIsolate = await fraggateCall(
    { slug: "forgereceipts", op: "receipt", note: "forged", request_id: "req_aud043_known", attempt_n: 2, parent_receipt_id: "f".repeat(64) },
    registry,
    registry.bySlug,
    {},
  );
  assert.equal(forgedInIsolate.ok, false, "AUD-043 in-isolate forged parent_receipt_id must be refused");
  assert.equal(forgedInIsolate.code, "FG-GATE-REFUSE");

  // Legitimate attempt 1 -> attempt 2 chain still succeeds
  const a1 = await fraggateCall(
    {
      slug: "forgereceipts",
      op: "receipt",
      note: "first attempt",
      request_id: "req_aud043_valid",
      attempt_n: 1,
      parent_receipt_id: null,
    },
    registry,
    registry.bySlug,
    {},
  );
  assert.equal(a1.code, "FG-OK");
  const a2 = await fraggateCall(
    {
      slug: "forgereceipts",
      op: "receipt",
      note: "second attempt",
      request_id: "req_aud043_valid",
      attempt_n: 2,
      parent_receipt_id: a1.result.receipt.hash,
    },
    registry,
    registry.bySlug,
    {},
  );
  assert.equal(a2.code, "FG-OK");
  assert.equal(a2.parent_receipt_id, a1.result.receipt.hash);
  ok("AUD-043");
}

// 7. AUD-027: evaluateReady reports mutate_requires_token: true when REQUIRE_TOKEN=1 and token unset
{
  const ready = evaluateReady({ REQUIRE_TOKEN: "1", SESSION: { idFromName: () => ({}), get: () => ({}) } });
  assert.equal(ready.ok, false);
  assert.equal(ready.status, 503);
  assert.equal(ready.code, "token_not_configured");
  assert.equal(ready.mutate_requires_token, true, "AUD-027 mutate_requires_token must be true on ready_blocked");
  ok("AUD-027");
}

// 8. AUD-036: receipt-guard enforces UTF-8 byte length instead of UTF-16 code units
{
  const cjk = "\u4e2d".repeat(1500); // 1500 UTF-16 chars = 4500 UTF-8 bytes (> 2048)
  const specRes = await expectSpecOf({ spec: cjk, verdict_criteria: "ok" });
  assert.equal(specRes.ok, false, "AUD-036 1500 CJK chars (4500 UTF-8 bytes) must be refused");
  assert.equal(specRes.code, "EXPECT-SPEC-INVALID");

  // 200 CJK chars = 600 UTF-8 bytes (> 256 CONTEXT_REF_BYTES) must be dropped from context_refs
  const ctxRes = await contextOf({ context_refs: ["\u4e2d".repeat(200)] });
  assert.equal(ctxRes, null, "AUD-036 >256 UTF-8 byte context_ref must be rejected");
  ok("AUD-036");
}

// 9. AUD-032: redaction marker uses per-process random HMAC salt (not unsalted SHA-256)
{
  const sample = "123456";
  const unsalted = createHash("sha256").update(sample).digest("hex").slice(0, 16);
  const redacted = redactValue({ password: sample }).password;
  assert.match(redacted, /^\[REDACTED:password:[a-f0-9]{16}\]$/);
  assert.notEqual(redacted, `[REDACTED:password:${unsalted}]`, "AUD-032 marker must not be unsalted sha256");
  // Same process correlates consistently
  assert.equal(redactValue({ password: sample }).password, redacted);
  // Separate process produces a different marker
  const otherProc = execFileSync(
    process.execPath,
    ["-e", 'import("./src/run-observability.js").then(m => console.log(m.redactValue({ password: "123456" }).password))'],
    { cwd: new URL("..", import.meta.url), encoding: "utf8" },
  ).trim();
  assert.match(otherProc, /^\[REDACTED:password:[a-f0-9]{16}\]$/);
  assert.notEqual(otherProc, redacted, "AUD-032 marker must vary across processes");
  ok("AUD-032");
}

// 10. AUD-047: constructor / __proto__ resolve to unknown-slug refusal (FG-HALLUC-TOOL), not FG-LOCAL-ONLY
{
  resetLedger();
  const registry = buildRegistry(PRODUCTS);
  for (const protoSlug of ["constructor", "__proto__", "toString", "valueOf"]) {
    const res = await fraggateCall({ slug: protoSlug, op: "health" }, registry, registry.bySlug, {});
    assert.equal(res.ok, false);
    assert.equal(res.code, "FG-HALLUC-TOOL", `AUD-047 ${protoSlug} must return FG-HALLUC-TOOL, got ${res.code}`);
  }
  ok("AUD-047");
}

// 11. AUD-047 regression: prototype names refuse cleanly on the HTTP door and MCP (no TypeError / LOG-LEAK-CLOSED)
{
  resetLedger();
  const handler = (await import("../src/index.js")).default.fetch;
  const origin = "https://aziel-runtime.example";
  for (const body of [{ slug: "constructor", op: "health" }, { slug: "__proto__", op: "health" }, { name: "constructor/health" }, { slug: "toString", op: "health" }]) {
    const res = await handler(
      new Request(origin + "/v1/fraggate/call", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(withHttpConfirm("/v1/fraggate/call", body)) }),
      {},
    );
    assert.equal(res.status, 400, "AUD-047 HTTP " + JSON.stringify(body) + " must be 400");
    const json = await res.json();
    assert.equal(json.code, "FG-HALLUC-TOOL", "AUD-047 HTTP " + JSON.stringify(body) + " must be FG-HALLUC-TOOL");
  }
  for (const body of [{ slug: "constructor", op: "health" }, { slug: "__proto__", op: "health" }, { name: "constructor/health", confirm: true }]) {
    const res = await handler(
      new Request(origin + "/mcp", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "fraggate_call", arguments: body } }),
      }),
      {},
    );
    const text = await res.text();
    assert.ok(text.includes("FG-HALLUC-TOOL"), "AUD-047 MCP " + JSON.stringify(body) + " must be FG-HALLUC-TOOL");
    assert.ok(!text.includes("LOG-LEAK-CLOSED"), "AUD-047 MCP " + JSON.stringify(body) + " must not be LOG-LEAK-CLOSED");
  }
  for (const [slug, op] of [["constructor", "constructor"], ["__proto__", "toString"], ["toString", "constructor"]]) {
    const resolved = resolveOpAlias(slug, op);
    assert.equal(resolved.aliased, false, "AUD-047 resolveOpAlias(" + slug + ", " + op + ") must not alias");
    assert.equal(resolved.op, op);
    assert.equal(typeof resolved.op, "string");
  }
  ok("AUD-047-regression");
}

// 12. AUD-043 regression: linked retry survives a cold / different isolate; in-isolate forgery still refused
{
  const registry = buildRegistry(PRODUCTS);
  const call = (args, env = {}) => fraggateCall({ slug: "forgereceipts", op: "receipt", note: "retry", ...args }, registry, registry.bySlug, env);
  resetLedger();
  const a1 = await call({ request_id: "req_aud043_cold", attempt_n: 1 });
  assert.equal(a1.code, "FG-OK");
  const parent = a1.result.receipt.hash;
  resetLedger(); // cold isolate: no in-isolate memory of req_aud043_cold
  const forgedCold = await call({ request_id: "req_aud043_cold", attempt_n: 2, parent_receipt_id: "zz" + "f".repeat(62) });
  assert.equal(forgedCold.code, "FG-GATE-REFUSE", "AUD-043 non-hex parent refused even on a cold isolate");
  // AUD-043 fail closed: with no in-isolate record and no durable mirror, even the real parent is unproven.
  const a2 = await call({ request_id: "req_aud043_cold", attempt_n: 2, parent_receipt_id: parent });
  assert.equal(a2.code, "FG-GATE-REFUSE", "AUD-043 cold isolate with no durable mirror refuses an unproven parent (fail closed)");
  const forgedKnown = await call({ request_id: "req_aud043_cold", attempt_n: 3, parent_receipt_id: "e".repeat(64) });
  assert.equal(forgedKnown.code, "FG-GATE-REFUSE", "AUD-043 forged parent refused once the isolate knows the request_id");
  const dup = await call({ request_id: "req_aud043_cold", attempt_n: 2, parent_receipt_id: parent });
  assert.equal(dup.code, "FG-GATE-REFUSE", "AUD-043 duplicate attempt_n refused in-isolate");

  // Refused attempt 1 ledger tip is not a retry parent.
  resetLedger();
  const refused = await fraggateCall({ slug: "nosuch", op: "health", request_id: "req_aud043_refused", attempt_n: 1 }, registry, registry.bySlug, {});
  assert.equal(refused.code, "FG-HALLUC-TOOL");
  const tipParent = await call({ request_id: "req_aud043_refused", attempt_n: 2, parent_receipt_id: refused.ledger_tip.tip });
  assert.equal(tipParent.code, "FG-GATE-REFUSE", "AUD-043 refused attempt's ledger tip must not be accepted as parent");

  // Durable mirror: a retry on a cold isolate is checked against the durable store when one is bound.
  const store = new Map();
  const env = { USES: { get: async (k) => (store.has(k) ? store.get(k) : null), put: async (k, v) => { store.set(k, v); } } };
  resetLedger();
  const d1 = await call({ request_id: "req_aud043_durable", attempt_n: 1 }, env);
  assert.equal(d1.code, "FG-OK");
  resetLedger();
  const dForged = await call({ request_id: "req_aud043_durable", attempt_n: 2, parent_receipt_id: "d".repeat(64) }, env);
  assert.equal(dForged.code, "FG-GATE-REFUSE", "AUD-043 durable mirror refuses a forged parent on a cold isolate");
  const d2 = await call({ request_id: "req_aud043_durable", attempt_n: 2, parent_receipt_id: d1.result.receipt.hash }, env);
  assert.equal(d2.code, "FG-OK", "AUD-043 durable mirror accepts the valid parent on a cold isolate");
  ok("AUD-043-regression");
}

// 13. AUD-043 fail closed: a supplied parent_receipt_id with no matching prior attempt anywhere is refused.
{
  const registry = buildRegistry(PRODUCTS);
  const call = (args, env = {}) => fraggateCall({ slug: "forgereceipts", op: "receipt", note: "failclosed", ...args }, registry, registry.bySlug, env);
  const worker = (await import("../src/index.js")).default;
  const forged = "f".repeat(64);
  const store = new Map();
  const env = { USES: { get: async (k) => (store.has(k) ? store.get(k) : null), put: async (k, v) => { store.set(k, v); } } };
  const http = async (args, e) => {
    const res = await worker.fetch(
      new Request("https://aziel-runtime.example/v1/fraggate/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: "forgereceipts", op: "receipt", note: "failclosed", confirm: true, ...args }),
      }),
      e,
      { waitUntil() {}, passThroughOnException() {} },
    );
    return { status: res.status, body: await res.json() };
  };

  // 1. Never-seen request_id + forged 64-hex parent, attempt_n 2 and 7, durable USES bound.
  for (const n of [2, 7]) {
    resetLedger();
    const before = [...store.keys()].filter((k) => k.startsWith("fraggate:attempt:")).length;
    const unseen = await call({ request_id: "req_aud043_unseen_" + n, attempt_n: n, parent_receipt_id: forged }, env);
    assert.equal(unseen.code, "FG-GATE-REFUSE", "AUD-043 unseen request_id attempt_n " + n + " with forged parent refused");
    const h = await http({ request_id: "req_aud043_unseen_http_" + n, attempt_n: n, parent_receipt_id: forged }, env);
    assert.equal(h.status, 400, "AUD-043 unseen request_id attempt_n " + n + " HTTP 400");
    assert.equal(h.body.code, "FG-GATE-REFUSE");
    const after = [...store.keys()].filter((k) => k.startsWith("fraggate:attempt:")).length;
    assert.equal(after, before, "AUD-043 forged attempt is not written to the durable mirror");
  }
  assert.equal([...store.keys()].some((k) => k.includes("req_aud043_unseen")), false);

  // 2. Cold isolate with no USES binding + forged parent.
  resetLedger();
  const noKv = await call({ request_id: "req_aud043_nokv", attempt_n: 2, parent_receipt_id: forged }, {});
  assert.equal(noKv.code, "FG-GATE-REFUSE", "AUD-043 no durable mirror + forged parent refused");
  const noKv7 = await http({ request_id: "req_aud043_nokv7", attempt_n: 7, parent_receipt_id: forged }, {});
  assert.equal(noKv7.status, 400);
  assert.equal(noKv7.body.code, "FG-GATE-REFUSE");

  // 3. USES.get throwing + forged parent.
  const throwing = { USES: { get: async () => { throw new Error("kv down"); }, put: async () => {} } };
  resetLedger();
  const thrown = await call({ request_id: "req_aud043_throw", attempt_n: 2, parent_receipt_id: forged }, throwing);
  assert.equal(thrown.code, "FG-GATE-REFUSE", "AUD-043 throwing durable read + forged parent refused");
  // Corrupt durable record is also unproven.
  const corrupt = { USES: { get: async () => "{not json", put: async () => {} } };
  const corruptOut = await call({ request_id: "req_aud043_corrupt", attempt_n: 2, parent_receipt_id: forged }, corrupt);
  assert.equal(corruptOut.code, "FG-GATE-REFUSE", "AUD-043 corrupt durable record + forged parent refused");

  // 4. Valid cross-isolate retry via the durable mirror; forged parent on the same cold isolate refused.
  resetLedger();
  const c1 = await call({ request_id: "req_aud043_xiso", attempt_n: 1 }, env);
  assert.equal(c1.code, "FG-OK");
  resetLedger();
  const cForged = await call({ request_id: "req_aud043_xiso", attempt_n: 2, parent_receipt_id: forged }, env);
  assert.equal(cForged.code, "FG-GATE-REFUSE", "AUD-043 forged parent on cold isolate refused");
  const c2 = await http({ request_id: "req_aud043_xiso", attempt_n: 2, parent_receipt_id: c1.result.receipt.hash }, env);
  assert.equal(c2.status, 200, "AUD-043 valid cross-isolate retry HTTP 200");
  assert.equal(c2.body.code, "FG-OK", "AUD-043 valid cross-isolate retry accepted via durable mirror");
  ok("AUD-043-fail-closed");
}

console.log(`ok audit-wave1: ${passed}/13 confirmed Wave 1 fixes verified`);
