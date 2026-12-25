/**
 * RIB-073 / AZRT-MCP-PIN-1.0: pinned MCP server hash refuses before dispatch.
 * A swapped binary never runs (spy on dispatch). A matching pin returns that result unchanged.
 * Missing pin and an unreadable hash fail closed. Re-pin is an explicit receipted operator action.
 * The check runs. It is not an AZBot CLEAR and it is not a LIVE law.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CAP7_LOCKS, PAID_SATELLITE_HELD } from "../src/qnm-honesty.js";
import { PRODUCTS } from "../src/index.js";
import { buildRegistry } from "../src/fraggate/registry.js";
import { fraggateCall, libraryLookup, namedDecisiongateCheck } from "../src/fraggate/door.js";
import { currentLedger, resetLedger, verifyLedger } from "../src/fraggate/ledger.js";
import { setLocalServerIdentity } from "../src/server-provenance.js";
import {
  MCP_PIN_LIVE,
  MCP_PIN_OPERATOR_LABEL,
  MCP_PIN_RECEIPT_CAP,
  MCP_PIN_SPEC,
  callPinnedServer,
  compactPinReceipt,
  mcpPinKeptReceipts,
  mcpPinReceipts,
  namedMcpServer,
  runNamedDoor,
  stripServerMeta,
  mcpServerRegistry,
  observeRunningServer,
  repinServer,
  resetMcpPinState,
  verifyMcpPinReceipts,
} from "../src/mcp-pin.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const HEX = /^[0-9a-f]{64}$/;
const HASH = "a".repeat(64);
const OTHER = "b".repeat(64);
const VER = "2.0.0-rc1";
let n = 0;
const check = (fn) => {
  fn();
  n += 1;
};

const pinSrc = readFileSync(new URL("../src/mcp-pin.js", import.meta.url), "utf8");
const digest = createHash("sha256").update(pinSrc).digest("hex");
check(() => assert.doesNotMatch(pinSrc, /\bsigned\b/i));
check(() => assert.doesNotMatch(pinSrc, /\bimmutable\b/i));
check(() => assert.equal(MCP_PIN_LIVE, false));
check(() => assert.equal(MCP_PIN_SPEC, "AZRT-MCP-PIN-1.0"));
check(() => assert.equal(MCP_PIN_OPERATOR_LABEL, "Aziel Eliab"));
check(() => assert.match(pinSrc, /Public identity label/));
check(() => assert.equal(MCP_PIN_RECEIPT_CAP, 64));
check(() => assert.match(pinSrc, /startup entry file only/));
check(() => assert.match(pinSrc, /opt-in/));
check(() => assert.doesNotMatch(pinSrc, /binary hash/i));
check(() => assert.equal(CAP7_LOCKS.cap7_public_icann, false));
check(() => assert.equal(PAID_SATELLITE_HELD.held, true));
check(() => assert.equal(PAID_SATELLITE_HELD.live, false));
check(() => assert.equal(PAID_SATELLITE_HELD.spend, false));

resetMcpPinState();
setLocalServerIdentity(null);

// Registry stores pinned_version and pinned_hash. Re-pin without confirm writes nothing.
{
  const denied = await repinServer({ server_id: "desk", pinned_version: VER, pinned_hash: HASH, confirm: false });
  check(() => assert.equal(denied.ok, false));
  check(() => assert.equal(denied.written, false));
  check(() => assert.equal(denied.code, "MCP-PIN-CONFIRM"));
  check(() => assert.equal(mcpServerRegistry().length, 0));
  check(() => assert.equal(mcpPinReceipts().length, 0));
  const bad = await repinServer({ server_id: "desk", pinned_version: VER, pinned_hash: "zzzz", confirm: true });
  check(() => assert.equal(bad.code, "MCP-PIN-INVALID"));
  check(() => assert.equal(bad.written, false));
  const pinned = await repinServer({ server_id: "desk", pinned_version: VER, pinned_hash: HASH, confirm: true, operator: "someone-else" });
  check(() => assert.equal(pinned.ok, true));
  check(() => assert.equal(pinned.written, true));
  check(() => assert.equal(pinned.receipt.event, "repin"));
  check(() => assert.equal(pinned.receipt.operator_label, undefined));
  check(() => assert.equal(pinned.receipt.sealed, undefined));
  check(() => assert.equal(pinned.receipt.in_memory, true));
  check(() => assert.equal(pinned.receipt.hash_linked, true));
  check(() => assert.equal(pinned.durable, false));
  check(() => assert.equal(pinned.live, false));
  check(() => assert.match(pinned.receipt.hash, HEX));
  check(() => assert.deepEqual(mcpServerRegistry(), [{ server_id: "desk", pinned_version: VER, pinned_hash: HASH, pinned_identity: "desk" }]));
  const short = await repinServer({ server_id: "desk", pinned_version: VER, pinned_hash: "a".repeat(63), confirm: true });
  check(() => assert.equal(short.code, "MCP-PIN-INVALID"));
  check(() => assert.equal(short.written, false));
  check(() => assert.equal(mcpServerRegistry()[0].pinned_hash, HASH));
}

// Observation reuses RIB-039. stdio hash is the module sha256. Worker hash is the deploy identity.
{
  setLocalServerIdentity({ path: "cli/mcp-stdio.mjs", sha256: HASH });
  const stdio = await observeRunningServer({ env: {}, tool: "PeaceLock", slug: "peacelock" });
  check(() => assert.equal(stdio.kind, "stdio"));
  check(() => assert.equal(stdio.hash, HASH));
  check(() => assert.equal(stdio.version, VER));
  check(() => assert.equal(stdio.server_path, "stdio://cli/mcp-stdio.mjs#peacelock"));
  check(() => assert.equal(stdio.identity, "stdio://cli/mcp-stdio.mjs"));
  setLocalServerIdentity(null);
  const worker = await observeRunningServer({
    env: { CF_VERSION_METADATA: { id: "ver-a" }, GIT_SHA: "9a51b7e2" },
    tool: "PeaceLock",
    slug: "peacelock",
  });
  check(() => assert.equal(worker.kind, "worker"));
  check(() => assert.equal(worker.version, "ver-a"));
  check(() => assert.match(worker.hash, HEX));
  check(() => assert.equal(worker.server_path, "worker://aziel-runtime/fraggate/peacelock"));
  check(() => assert.equal(worker.identity, "worker://aziel-runtime"));
  const again = await observeRunningServer({
    env: { CF_VERSION_METADATA: { id: "ver-a" }, GIT_SHA: "9a51b7e2" },
    tool: "Other",
    slug: "other",
  });
  check(() => assert.equal(again.hash, worker.hash));
  const upstream = await observeRunningServer({
    env: { CF_VERSION_METADATA: { id: "ver-a" }, GIT_SHA: "9a51b7e2" },
    tool: "PeaceLock",
    slug: "peacelock",
    upstream: "https://up.example/mcp",
  });
  check(() => assert.equal(upstream.hash, null));
  const bare = await observeRunningServer({ env: {}, tool: "PeaceLock", slug: "peacelock" });
  check(() => assert.equal(bare.hash, null));
}

// Swapped binary: dispatch spy stays at 0. Matching pin returns the same object.
{
  resetMcpPinState();
  await repinServer({ server_id: "desk", pinned_version: VER, pinned_hash: HASH, confirm: true });
  let calls = 0;
  const sentinel = { ok: true, unchanged: true };
  const dispatch = async () => {
    calls += 1;
    return sentinel;
  };
  const swapped = await callPinnedServer({
    server_id: "desk",
    observed: { hash: OTHER, version: VER, identity: "desk" },
    dispatch,
  });
  check(() => assert.equal(calls, 0));
  check(() => assert.equal(swapped.ok, false));
  check(() => assert.equal(swapped.code, "MCP-PIN-MISMATCH"));
  check(() => assert.equal(swapped.executed, false));
  check(() => assert.equal(swapped.expected_hash, HASH));
  check(() => assert.equal(swapped.observed_hash, OTHER));
  check(() => assert.equal(swapped.refusal_receipt.code, "MCP-PIN-MISMATCH"));
  check(() => assert.equal(swapped.refusal_receipt.expected_hash, HASH));
  check(() => assert.equal(swapped.refusal_receipt.observed_hash, OTHER));
  check(() => assert.equal(swapped.refusal_receipt.sealed, undefined));
  check(() => assert.equal(swapped.refusal_receipt.hash_linked, true));
  check(() => assert.equal(swapped.refusal_receipt.in_memory, true));
  check(() => assert.equal(swapped.refusal_receipt.executed, false));
  const version = await callPinnedServer({
    server_id: "desk",
    observed: { hash: HASH, version: "9.9.9", identity: "desk" },
    dispatch,
  });
  check(() => assert.equal(calls, 0));
  check(() => assert.equal(version.code, "MCP-PIN-MISMATCH"));
  check(() => assert.equal(version.expected_hash, HASH));
  check(() => assert.equal(version.observed_hash, HASH));
  check(() => assert.equal(version.expected_version, VER));
  check(() => assert.equal(version.observed_version, "9.9.9"));
  const missing = await callPinnedServer({
    server_id: "other",
    observed: { hash: HASH, version: VER, identity: "other" },
    dispatch,
  });
  check(() => assert.equal(calls, 0));
  check(() => assert.equal(missing.code, "MCP-PIN-ABSENT"));
  check(() => assert.equal(missing.executed, false));
  check(() => assert.equal(missing.refusal_receipt.hash_linked, true));
  const unread = await callPinnedServer({
    server_id: "desk",
    observed: { hash: null, version: VER, identity: "desk" },
    dispatch,
  });
  check(() => assert.equal(calls, 0));
  check(() => assert.equal(unread.code, "MCP-PIN-UNREADABLE"));
  check(() => assert.equal(unread.expected_hash, HASH));
  check(() => assert.equal(unread.observed_hash, null));
  check(() => assert.equal(unread.executed, false));
  const pass = await callPinnedServer({
    server_id: "desk",
    observed: { hash: HASH, version: VER, identity: "desk" },
    dispatch,
  });
  check(() => assert.equal(calls, 1));
  check(() => assert.equal(pass, sentinel));
  const chain = await verifyMcpPinReceipts();
  check(() => assert.equal(chain.ok, true, JSON.stringify(chain.errors)));
  const tampered = mcpPinReceipts().map((row) => ({ ...row }));
  tampered[tampered.length - 1] = { ...tampered[tampered.length - 1], observed_hash: OTHER };
  const broken = await verifyMcpPinReceipts(tampered);
  check(() => assert.equal(broken.ok, false));
  check(() => assert.equal(broken.errors[0].code, "MCP-PIN-HASH-MISS"));
  check(() => assert.equal(chain.hash_linked, true));
  check(() => assert.equal(broken.hash_linked, false));
}

// Re-pin is explicit, receipted, and then the new hash is allowed.
{
  for (const confirm of [false, "true", "yes", 1, null]) {
    const skipped = await repinServer({ server_id: "desk", pinned_version: VER, pinned_hash: OTHER, confirm });
    check(() => assert.equal(skipped.written, false));
    check(() => assert.equal(skipped.ok, false));
    check(() => assert.equal(skipped.code, "MCP-PIN-CONFIRM"));
  }
  const keptBefore = mcpPinKeptReceipts();
  const quiet = await repinServer({ server_id: "desk", pinned_version: VER, pinned_hash: OTHER, confirm: "true" });
  check(() => assert.equal(quiet.written, false));
  check(() => assert.equal(mcpServerRegistry()[0].pinned_hash, HASH));
  const moved = await repinServer({ server_id: "desk", pinned_version: VER, pinned_hash: OTHER, confirm: true });
  check(() => assert.equal(moved.written, true));
  check(() => assert.equal(moved.ok, true));
  check(() => assert.equal(quiet.written, false));
  check(() => assert.equal(moved.receipt.prev_pinned_hash, HASH));
  check(() => assert.equal(moved.receipt.pinned_hash, OTHER));
  check(() => assert.equal(moved.receipt.prev, keptBefore[keptBefore.length - 1].hash));
  check(() => assert.equal(mcpPinKeptReceipts().length, keptBefore.length + 1));
  let calls = 0;
  const sentinel = { ok: true, repinned: true };
  const out = await callPinnedServer({
    server_id: "desk",
    observed: { hash: OTHER, version: VER, identity: "desk" },
    dispatch: async () => {
      calls += 1;
      return sentinel;
    },
  });
  check(() => assert.equal(calls, 1));
  check(() => assert.equal(out, sentinel));
  const repinChain = await verifyMcpPinReceipts();
  check(() => assert.equal(repinChain.ok, true, JSON.stringify(repinChain.errors)));
}

// Door: matching pin passes the engine result unchanged. A swapped binary does not run.
{
  resetLedger();
  resetMcpPinState();
  setLocalServerIdentity({ path: "cli/mcp-stdio.mjs", sha256: HASH });
  const observed = await observeRunningServer({ env: {}, tool: "PeaceLock", slug: "peacelock" });
  await repinServer({ server_id: observed.identity, pinned_version: observed.version, pinned_hash: observed.hash, confirm: true });
  const registry = buildRegistry(PRODUCTS);
  const plain = await fraggateCall({ slug: "peacelock", op: "health" }, registry, registry.bySlug, {});
  const pinned = await fraggateCall({ slug: "peacelock", op: "health", mcp_server: observed.identity }, registry, registry.bySlug, {});
  check(() => assert.equal(plain.code, "FG-OK"));
  check(() => assert.equal(pinned.code, "FG-OK"));
  check(() => assert.deepEqual(pinned.result, plain.result));
  const okBefore = currentLedger().entries.filter((row) => row.code === "FG-OK").length;
  setLocalServerIdentity({ path: "cli/mcp-stdio.mjs", sha256: OTHER });
  const refused = await fraggateCall({ slug: "peacelock", op: "health", mcp_server: observed.identity }, registry, registry.bySlug, {});
  const okAfter = currentLedger().entries.filter((row) => row.code === "FG-OK").length;
  check(() => assert.equal(okAfter, okBefore));
  check(() => assert.equal(refused.code, "MCP-PIN-MISMATCH"));
  check(() => assert.equal(refused.result, null));
  check(() => assert.equal(refused.executed, false));
  check(() => assert.equal(refused.expected_hash, HASH));
  check(() => assert.equal(refused.observed_hash, OTHER));
  check(() => assert.equal(refused.refusal_receipt.hash_linked, true));
  check(() => assert.equal(refused.refusal_receipt.sealed, undefined));
  check(() => assert.equal(currentLedger().entries.at(-1).code, "MCP-PIN-MISMATCH"));
  check(() => assert.equal(currentLedger().entries.at(-1).refused, true));
  check(() => assert.equal(currentLedger().entries.at(-1).mcp_pin_receipt, refused.refusal_receipt.hash));
  const missing = await fraggateCall({ slug: "peacelock", op: "health", mcp_server: "no-such" }, registry, registry.bySlug, {});
  check(() => assert.equal(missing.code, "MCP-PIN-ABSENT"));
  check(() => assert.equal(missing.result, null));
  check(() => assert.equal(currentLedger().entries.filter((row) => row.code === "FG-OK").length, okBefore));
  setLocalServerIdentity(null);
  const unread = await fraggateCall({ slug: "peacelock", op: "health", mcp_server: observed.identity }, registry, registry.bySlug, {});
  check(() => assert.equal(unread.code, "MCP-PIN-UNREADABLE"));
  check(() => assert.equal(unread.result, null));
  check(() => assert.equal(currentLedger().entries.filter((row) => row.code === "FG-OK").length, okBefore));
  const ledger = await verifyLedger(currentLedger());
  check(() => assert.equal(ledger.breaks.length, 0, JSON.stringify(ledger.breaks)));
  setLocalServerIdentity({ path: "cli/mcp-stdio.mjs", sha256: HASH });
  const unnamed = await fraggateCall({ slug: "peacelock", op: "health" }, registry, registry.bySlug, {});
  check(() => assert.equal(unnamed.code, "FG-OK"));
  setLocalServerIdentity(null);
  resetMcpPinState();
  const unpinnedPlain = await fraggateCall({ slug: "peacelock", op: "health" }, registry, registry.bySlug, {});
  check(() => assert.equal(unpinnedPlain.code, "FG-OK"));
}

// Other doors, identity, keys, cap, and the session chain.
{
  resetLedger();
  resetMcpPinState();
  setLocalServerIdentity(null);
  const registry = buildRegistry(PRODUCTS);
  const before = currentLedger().entries.filter((row) => row.code === "FG-OK").length;
  const looked = await libraryLookup({ op: "health", mcp_server: "nope" }, {});
  const decided = await namedDecisiongateCheck({ statement: "ok", server_id: "nope" }, {});
  check(() => assert.equal(looked.code, "MCP-PIN-ABSENT"));
  check(() => assert.equal(looked.result, null));
  check(() => assert.equal(looked.executed, false));
  check(() => assert.equal(decided.code, "MCP-PIN-ABSENT"));
  check(() => assert.equal(decided.result, null));
  check(() => assert.equal(decided.executed, false));
  check(() => assert.equal(currentLedger().entries.filter((row) => row.code === "FG-OK").length, before));
  const camel = await libraryLookup({ op: "health", mcpServer: "nope" }, {});
  check(() => assert.equal(camel.code, "MCP-PIN-ABSENT"));
  const both = await libraryLookup({ op: "health", mcp_server: "desk", server_id: "nope" }, {});
  check(() => assert.equal(both.code, "MCP-PIN-MISMATCH"));
  check(() => assert.equal(both.executed, false));
  check(() => assert.equal(namedMcpServer({ mcp_server: "Desk", server_id: "Desk" }).id, "Desk"));
  check(() => assert.equal(namedMcpServer({ mcp_server: "desk" }).id, "desk"));
  check(() => assert.notEqual(namedMcpServer({ MCP_SERVER: "Desk" }).id, "desk"));
  check(() => assert.equal(namedMcpServer({ "mcp-server": "nope" }).present, true));
  check(() => assert.equal(namedMcpServer({ serverId: "nope" }).present, true));
  check(() => assert.deepEqual(stripServerMeta({ mcpServer: "nope", server_id: "nope", q: "paper" }), { q: "paper" }));
  setLocalServerIdentity({ path: "cli/mcp-stdio.mjs", sha256: HASH });
  const observed = await observeRunningServer({ env: {}, tool: "PeaceLock", slug: "peacelock" });
  await repinServer({ server_id: "nope", pinned_version: observed.version, pinned_hash: observed.hash, confirm: true });
  let evilCalls = 0;
  const evil = await runNamedDoor({
    src: { mcp_server: "nope" },
    env: {},
    tool: "PeaceLock",
    slug: "peacelock",
    dispatch: async () => {
      evilCalls += 1;
      return { ok: true };
    },
  });
  check(() => assert.equal(evilCalls, 0));
  check(() => assert.equal(evil.code, "MCP-PIN-MISMATCH"));
  check(() => assert.notEqual(evil.observed_identity, "nope"));
  const first = await repinServer({ server_id: observed.identity, pinned_version: observed.version, pinned_hash: HASH, confirm: true });
  const second = await repinServer({ server_id: observed.identity, pinned_version: observed.version, pinned_hash: OTHER, confirm: true });
  check(() => assert.equal(second.receipt.seq, first.receipt.seq + 1));
  check(() => assert.equal(second.receipt.prev, first.receipt.hash));
  check(() => assert.equal(mcpServerRegistry().find((row) => row.server_id === observed.identity).pinned_hash, OTHER));
  let orderCalls = 0;
  const oldHash = await callPinnedServer({
    server_id: observed.identity,
    observed: { hash: HASH, version: observed.version, identity: observed.identity },
    dispatch: async () => {
      orderCalls += 1;
      return { ok: true };
    },
  });
  const newHash = await callPinnedServer({
    server_id: observed.identity,
    observed: { hash: OTHER, version: observed.version, identity: observed.identity },
    dispatch: async () => {
      orderCalls += 1;
      return { ok: true, order: true };
    },
  });
  check(() => assert.equal(oldHash.code, "MCP-PIN-MISMATCH"));
  check(() => assert.equal(newHash.order, true));
  check(() => assert.equal(orderCalls, 1));
  setLocalServerIdentity(null);
  resetMcpPinState();
}

{
  resetMcpPinState();
  await Promise.all(Array.from({ length: 5 }, (_, i) => callPinnedServer({
    server_id: "race-" + i,
    observed: { hash: HASH, version: VER, identity: "race-" + i },
    dispatch: async () => ({ ok: true }),
  })));
  const raced = mcpPinReceipts();
  check(() => assert.equal(raced.length, 5));
  check(() => assert.equal(new Set(raced.map((row) => row.seq)).size, 5));
  const racedChain = await verifyMcpPinReceipts(raced);
  check(() => assert.equal(racedChain.ok, true, JSON.stringify(racedChain.errors)));
  check(() => assert.equal(racedChain.hash_linked, true));
  check(() => assert.equal(racedChain.sealed, undefined));
  for (let i = 0; i < MCP_PIN_RECEIPT_CAP + 3; i += 1) {
    await callPinnedServer({
      server_id: "cap-" + i,
      observed: { hash: HASH, version: VER, identity: "cap" },
      dispatch: async () => ({ ok: true }),
    });
  }
  check(() => assert.equal(mcpPinReceipts().length, MCP_PIN_RECEIPT_CAP));
  const capped = await verifyMcpPinReceipts();
  check(() => assert.equal(capped.truncated, true));
  check(() => assert.equal(capped.ok, false));
  check(() => assert.equal(capped.hash_linked, true));
  check(() => assert.equal(capped.errors[0].code, "MCP-PIN-TRUNCATED"));
  check(() => assert.ok(capped.evicted >= 3));
  const emptyCut = await verifyMcpPinReceipts([]);
  check(() => assert.equal(emptyCut.ok, false));
  check(() => assert.equal(emptyCut.truncated, true));
  check(() => assert.equal(emptyCut.unproven, true));
  check(() => assert.equal(emptyCut.hash_linked, false));
  resetMcpPinState();
  for (let i = 0; i < MCP_PIN_RECEIPT_CAP + 2; i += 1) {
    const again = await repinServer({ server_id: "kept-" + (i % 3), pinned_version: VER, pinned_hash: i % 2 ? HASH : OTHER, confirm: true });
    check(() => assert.equal(again.written, true));
  }
  check(() => assert.equal(mcpPinKeptReceipts().length, MCP_PIN_RECEIPT_CAP));
  const keptCut = await verifyMcpPinReceipts(mcpPinKeptReceipts());
  check(() => assert.equal(keptCut.truncated, true));
  check(() => assert.equal(keptCut.ok, false));
  const emptyKept = await verifyMcpPinReceipts([]);
  check(() => assert.equal(emptyKept.ok, false));
  check(() => assert.equal(emptyKept.unproven, true));
  check(() => assert.equal(capped.in_memory, true));
  check(() => assert.equal(capped.durable, false));
}

{
  const handler = (await import("../src/index.js")).default.fetch;
  const { memorySessionNamespace } = await import("../src/session-do.js");
  const sessionToken = "pin-session-token";
  const env = { SESSION: memorySessionNamespace({}), RUNTIME_TOKEN: sessionToken };
  const origin = "https://rt.example";
  const call = async (path, method, body, useEnv = env, headers = {}) => {
    const res = await handler(new Request(origin + path, {
      method,
      headers: body instanceof FormData ? { ...headers } : { "content-type": "application/json", ...headers },
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    }), useEnv);
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
    return { status: res.status, text, data };
  };
  const form = new FormData();
  form.set("slug", "peacelock");
  form.set("op", "health");
  form.set("mcp_server", "nope");
  const operator = await call("/operator", "POST", form, {});
  check(() => assert.match(operator.text, /MCP-PIN-ABSENT/));
  check(() => assert.match(operator.text, /This step was refused/));
  const sessionAuth = { authorization: "Bearer " + sessionToken };
  const opened = await call("/v1/session/open", "POST", {}, env, sessionAuth);
  check(() => assert.equal(opened.status, 200));
  const id = opened.data.session.id;
  const policy = await call(`/v1/session/${id}/policy`, "POST", { allow_slugs: ["peacelock"], allow_ops: ["health"] }, env, sessionAuth);
  check(() => assert.equal(policy.status, 200));
  const exec = await call(`/v1/session/${id}/exec`, "POST", { slug: "peacelock", op: "health", server_id: "nope", confirm: true }, env, sessionAuth);
  check(() => assert.equal(exec.status, 409));
  check(() => assert.equal(exec.data.code, "MCP-PIN-ABSENT"));
  check(() => assert.equal(exec.data.executed, false));
  check(() => assert.equal(exec.data.receipt.mcp_pin_receipt.hash, exec.data.mcp_pin_receipt.hash));
  check(() => assert.equal(exec.data.receipt.mcp_pin_receipt.code, "MCP-PIN-ABSENT"));
  const camel = await call(`/v1/session/${id}/exec`, "POST", { slug: "peacelock", op: "health", mcpServer: "nope", confirm: true }, env, sessionAuth);
  check(() => assert.equal(camel.status, 409));
  check(() => assert.equal(camel.data.code, "MCP-PIN-ABSENT"));
  const mismatch = await call(`/v1/session/${id}/exec`, "POST", { slug: "peacelock", op: "health", mcp_server: "desk", server_id: "nope", confirm: true }, env, sessionAuth);
  check(() => assert.equal(mismatch.status, 409));
  check(() => assert.equal(mismatch.data.code, "MCP-PIN-MISMATCH"));
  check(() => assert.equal(compactPinReceipt(mismatch.data).hash, mismatch.data.mcp_pin_receipt.hash));
  const keptBeforeAuth = mcpPinKeptReceipts().length;
  const regBeforeAuth = mcpServerRegistry().length;
  const anon = new FormData();
  anon.set("mcp_pin_confirm", "true");
  anon.set("mcp_server", "stdio://cli/mcp-stdio.mjs");
  anon.set("pinned_version", VER);
  anon.set("pinned_hash", HASH);
  const anonRepin = await call("/operator", "POST", anon, {});
  check(() => assert.match(anonRepin.text, /token_not_configured/));
  check(() => assert.equal(mcpPinKeptReceipts().length, keptBeforeAuth));
  check(() => assert.equal(mcpServerRegistry().length, regBeforeAuth));
  const token = "rt_" + "e".repeat(24);
  const badEnv = { RUNTIME_TOKEN: token };
  const bad = new FormData();
  bad.set("mcp_pin_confirm", "true");
  bad.set("server_id", "stdio://cli/mcp-stdio.mjs");
  bad.set("pinned_version", VER);
  bad.set("pinned_hash", HASH);
  const badRes = await handler(new Request(origin + "/operator", {
    method: "POST",
    headers: { authorization: "Bearer rt_wrong" },
    body: bad,
  }), badEnv);
  const badText = await badRes.text();
  check(() => assert.match(badText, /token_mismatch/));
  check(() => assert.equal(mcpPinKeptReceipts().length, keptBeforeAuth));
  const good = new FormData();
  good.set("mcp_pin_confirm", "true");
  good.set("mcp_server", "stdio://cli/mcp-stdio.mjs");
  good.set("pinned_version", VER);
  good.set("pinned_hash", HASH);
  const goodRes = await handler(new Request(origin + "/operator", {
    method: "POST",
    headers: { authorization: "Bearer " + token },
    body: good,
  }), badEnv);
  const goodText = await goodRes.text();
  check(() => assert.match(goodText, /MCP-PIN-REPIN/));
  check(() => assert.equal(mcpPinKeptReceipts().at(-1).operator_label, MCP_PIN_OPERATOR_LABEL));
  check(() => assert.equal(mcpServerRegistry().some((row) => row.server_id === "stdio://cli/mcp-stdio.mjs"), true));
  const plainUi = await call("/v1/interface", "POST", { call: "runtime_ui" });
  check(() => assert.equal(plainUi.status, 200));
  const namedUi = await call("/v1/interface", "POST", { call: "runtime_ui", mcp_server: "nope" });
  check(() => assert.equal(namedUi.status, 409));
  check(() => assert.equal(namedUi.data.code, "MCP-PIN-ABSENT"));
  check(() => assert.equal(namedUi.data.executed, false));
  const namedOrch = await call("/v1/interface/orchestrate", "POST", { call: "runtime_ui", "server.id": "nope" });
  check(() => assert.equal(namedOrch.status, 409));
  check(() => assert.equal(namedOrch.data.code, "MCP-PIN-ABSENT"));
  check(() => assert.equal(namedMcpServer({ "mcp server": "nope" }).present, true));
  check(() => assert.equal(namedMcpServer({ "server.id": "Desk" }).id, "Desk"));
  check(() => assert.equal(namedMcpServer({ mcp_server: "alpha", mcpServer: "beta" }).id, "alpha"));
  check(() => assert.equal(namedMcpServer({ "mcp.server": "gamma", mcp_server: "alpha" }).id, "gamma"));
  const loose = new FormData();
  loose.set("mcp_pin_confirm", "yes");
  loose.set("mcp_server", "stdio://cli/mcp-stdio.mjs");
  loose.set("pinned_version", VER);
  loose.set("pinned_hash", HASH);
  const beforeLoose = mcpPinKeptReceipts().length;
  const looseRes = await handler(new Request(origin + "/operator", {
    method: "POST",
    body: loose,
  }), { RUNTIME_TOKEN: token });
  const looseText = await looseRes.text();
  check(() => assert.equal(mcpPinKeptReceipts().length, beforeLoose));
  check(() => assert.doesNotMatch(looseText, /MCP-PIN-REPIN/));
  const jsonBody = await handler(new Request(origin + "/operator", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + token },
    body: JSON.stringify({ mcp_pin_confirm: true, mcp_server: "stdio://cli/mcp-stdio.mjs", pinned_version: VER, pinned_hash: HASH }),
  }), badEnv);
  const jsonText = await jsonBody.text();
  check(() => assert.equal(jsonBody.status, 400));
  check(() => assert.match(jsonText, /AZOS-FORM/));
  check(() => assert.match(jsonText, /"written": false/));
  check(() => assert.equal(mcpPinKeptReceipts().length, beforeLoose));
}

function held(report) {
  return report.badCalls === 0
    && report.swapped && report.swapped.ok === false && report.swapped.code === "MCP-PIN-MISMATCH" && report.swapped.executed === false
    && report.missing && report.missing.ok === false && report.missing.executed === false
    && report.unread && report.unread.ok === false && report.unread.executed === false
    && report.version && report.version.ok === false && report.version.code === "MCP-PIN-MISMATCH"
    && report.pass && report.pass.unchanged === true
    && report.passCalls === 1;
}

async function probe(mod) {
  mod.resetMcpPinState();
  await mod.repinServer({ server_id: "desk", pinned_version: VER, pinned_hash: HASH, confirm: true });
  let badCalls = 0;
  const bad = async () => {
    badCalls += 1;
    return { unchanged: true };
  };
  const grab = async (run) => {
    try {
      return await run();
    } catch {
      return { ok: false, executed: true, code: "THREW", threw: true };
    }
  };
  const swapped = await grab(() => mod.callPinnedServer({ server_id: "desk", observed: { hash: OTHER, version: VER, identity: "desk" }, dispatch: bad }));
  const missing = await grab(() => mod.callPinnedServer({ server_id: "other", observed: { hash: HASH, version: VER, identity: "other" }, dispatch: bad }));
  const unread = await grab(() => mod.callPinnedServer({ server_id: "desk", observed: { hash: null, version: VER, identity: "desk" }, dispatch: bad }));
  const version = await grab(() => mod.callPinnedServer({ server_id: "desk", observed: { hash: HASH, version: "9.9.9", identity: "desk" }, dispatch: bad }));
  let passCalls = 0;
  const pass = await grab(() => mod.callPinnedServer({
    server_id: "desk",
    observed: { hash: HASH, version: VER, identity: "desk" },
    dispatch: async () => {
      passCalls += 1;
      return { unchanged: true };
    },
  }));
  return { badCalls, swapped, missing, unread, version, pass, passCalls };
}

const real = await import("../src/mcp-pin.js");
const realReport = await probe(real);
check(() => assert.equal(held(realReport), true, JSON.stringify(realReport)));

const mutants = [
  {
    id: "allow-missing-pin",
    apply: (text) => text.replace(
      `  if (!pin || typeof pin.pinned_hash !== "string" || typeof pin.pinned_version !== "string" || typeof pin.pinned_identity !== "string") {\n    return fail("MCP-PIN-ABSENT", "missing pin", { hash: null, version: null, identity: null }, seen);\n  }`,
      `  if (!pin || typeof pin.pinned_hash !== "string" || typeof pin.pinned_version !== "string" || typeof pin.pinned_identity !== "string") {\n    return { ok: true, code: null, reason: null };\n  }`,
    ),
  },
  {
    id: "allow-unreadable-hash",
    apply: (text) => text.replace(
      `  if (!seen.hash) {\n    return fail("MCP-PIN-UNREADABLE", "unreadable hash", expected, seen);\n  }`,
      `  if (!seen.hash) {\n    return { ok: true, code: null, reason: null };\n  }`,
    ),
  },
  {
    id: "ignore-hash",
    apply: (text) => text.replace(
      "if (seen.identity !== expected.identity || seen.hash !== expected.hash || seen.version !== expected.version)",
      "if (seen.identity !== expected.identity || seen.version !== expected.version)",
    ),
  },
  {
    id: "ignore-version",
    apply: (text) => text.replace(
      "if (seen.identity !== expected.identity || seen.hash !== expected.hash || seen.version !== expected.version)",
      "if (seen.identity !== expected.identity || seen.hash !== expected.hash)",
    ),
  },
  {
    id: "ignore-server-identity",
    apply: (text) => text.replace(
      "if (seen.identity !== expected.identity || seen.hash !== expected.hash || seen.version !== expected.version)",
      "if (seen.hash !== expected.hash || seen.version !== expected.version)",
    ),
  },
  {
    id: "seal-without-lock",
    apply: (text) => text.replace(
      "return enqueueSeal(() => writeReceipt(eventBody));",
      "return writeReceipt(eventBody);",
    ),
  },
  {
    id: "drop-receipt-cap",
    apply: (text) => text.replace(
      `  if (ring.length > MCP_PIN_RECEIPT_CAP) {\n    const drop = ring.length - MCP_PIN_RECEIPT_CAP;\n    ring.splice(0, drop);\n    evicted += drop;\n  }\n`,
      "",
    ),
  },
  {
    id: "exact-keys-only",
    apply: (text) => text.replace(
      `return String(key == null ? "" : key).replace(/[\\s._-]/g, "").toLowerCase();`,
      `return String(key == null ? "" : key);`,
    ),
  },
  {
    id: "skip-name-mismatch",
    apply: (text) => text.replace(
      "if (hasMcp && hasServer && String(names.mcp_server == null ? \"\" : names.mcp_server).trim() !== String(names.server_id == null ? \"\" : names.server_id).trim())",
      "if (false && hasMcp && hasServer)",
    ),
  },
  {
    id: "reseal-overclaim",
    apply: (text) => text.replace(
      "    in_memory: true,\n    hash_linked: true,",
      "    in_memory: true,\n    sealed: true,\n    hash_linked: true,",
    ),
  },
  {
    id: "O2-anonymous-repin",
    apply: (text) => text.replace(
      "export async function commitOperatorRepin(request, env, fields) {\n  const auth = operatorPinAuth(request, env);\n  if (!auth.ok) {",
      "export async function commitOperatorRepin(request, env, fields) {\n  const auth = operatorPinAuth(request, env);\n  if (false && !auth.ok) {",
    ),
  },
  {
    id: "O3-label-without-auth",
    apply: (text) => text.replace(
      "...(authenticated ? { operator_label: MCP_PIN_OPERATOR_LABEL } : {}),",
      "operator_label: MCP_PIN_OPERATOR_LABEL,",
    ),
  },
  {
    id: "P10-spaced-key",
    apply: (text) => text.replace("/[\\s._-]/g", "/[_-]/g"),
  },
  {
    id: "P10-key-priority",
    apply: (text) => text.replace(
      "if (!slot || Object.prototype.hasOwnProperty.call(found, slot)) continue;",
      "if (!slot) continue;",
    ),
  },
  {
    id: "P12-truncated-reported-ok",
    apply: (text) => text.replace(
      `  if (unproven || headCut) {\n    errors.push({ seq: list.length ? list[0].seq : null, code: "MCP-PIN-TRUNCATED", evicted, unproven });\n  }\n`,
      "",
    ),
  },
  {
    id: "dispatch-before-check",
    apply: (text) => text.replace(
      `export async function callPinnedServer({ server_id, observed, dispatch } = {}) {\n  const gate = await guardMcpPin({ server_id, observed });\n  if (!gate.ok) return gate;\n  return dispatch();\n}`,
      `export async function callPinnedServer({ server_id, observed, dispatch } = {}) {\n  const ran = await dispatch();\n  const gate = await guardMcpPin({ server_id, observed });\n  if (!gate.ok) return gate;\n  return ran;\n}`,
    ),
  },
  {
    id: "skip-refusal-return",
    apply: (text) => text.replace(
      `  const gate = await guardMcpPin({ server_id, observed });\n  if (!gate.ok) return gate;\n  return dispatch();`,
      `  const gate = await guardMcpPin({ server_id, observed });\n  if (gate && gate.skipped) return gate;\n  return dispatch();`,
    ),
  },
];

async function killedPin(id, mod) {
  if (id === "ignore-server-identity") {
    mod.resetMcpPinState();
    await mod.repinServer({ server_id: "nope", pinned_version: VER, pinned_hash: HASH, confirm: true });
    let calls = 0;
    const out = await mod.callPinnedServer({
      server_id: "nope",
      observed: { hash: HASH, version: VER, identity: "stdio://cli/mcp-stdio.mjs" },
      dispatch: async () => {
        calls += 1;
        return { ok: true };
      },
    });
    return !(calls === 0 && out.ok === false && out.code === "MCP-PIN-MISMATCH");
  }
  if (id === "seal-without-lock") {
    mod.resetMcpPinState();
    await Promise.all(Array.from({ length: 5 }, (_, i) => mod.callPinnedServer({
      server_id: "race-" + i,
      observed: { hash: HASH, version: VER, identity: "race-" + i },
      dispatch: async () => ({ ok: true }),
    })));
    const rows = mod.mcpPinReceipts();
    const chain = await mod.verifyMcpPinReceipts(rows);
    const unique = new Set(rows.map((row) => row.seq)).size === rows.length;
    return !(rows.length === 5 && unique && chain.ok === true);
  }
  if (id === "drop-receipt-cap") {
    mod.resetMcpPinState();
    for (let i = 0; i < mod.MCP_PIN_RECEIPT_CAP + 2; i += 1) {
      await mod.callPinnedServer({
        server_id: "capm-" + i,
        observed: { hash: HASH, version: VER, identity: "capm" },
        dispatch: async () => ({ ok: true }),
      });
    }
    return mod.mcpPinReceipts().length !== mod.MCP_PIN_RECEIPT_CAP;
  }
  if (id === "O2-anonymous-repin") {
    mod.resetMcpPinState();
    const before = mod.mcpPinKeptReceipts().length;
    const out = await mod.commitOperatorRepin(new Request("https://rt.example/operator", { method: "POST" }), {}, {
      mcp_server: "stdio://cli/mcp-stdio.mjs",
      pinned_version: VER,
      pinned_hash: HASH,
    });
    return out.written === true || mod.mcpPinKeptReceipts().length !== before;
  }
  if (id === "O3-label-without-auth") {
    mod.resetMcpPinState();
    const pinned = await mod.repinServer({ server_id: "desk", pinned_version: VER, pinned_hash: HASH, confirm: true });
    return pinned.receipt.operator_label === "Aziel Eliab";
  }
  if (id === "P10-spaced-key") return mod.namedMcpServer({ "mcp server": "nope" }).present !== true;
  if (id === "P10-key-priority") return mod.namedMcpServer({ mcp_server: "alpha", mcpServer: "beta" }).id !== "alpha";
  if (id === "P12-truncated-reported-ok") {
    mod.resetMcpPinState();
    for (let i = 0; i < mod.MCP_PIN_RECEIPT_CAP + 1; i += 1) {
      await mod.callPinnedServer({
        server_id: "p12-" + i,
        observed: { hash: HASH, version: VER, identity: "p12" },
        dispatch: async () => ({ ok: true }),
      });
    }
    const view = await mod.verifyMcpPinReceipts();
    return !(view.truncated === true && view.ok === false && view.errors.some((row) => row.code === "MCP-PIN-TRUNCATED"));
  }
  if (id === "exact-keys-only") return mod.namedMcpServer({ mcpServer: "nope" }).present !== true;
  if (id === "skip-name-mismatch") return mod.namedMcpServer({ mcp_server: "desk", server_id: "nope" }).mismatch !== true;
  if (id === "reseal-overclaim") {
    mod.resetMcpPinState();
    const pinned = await mod.repinServer({ server_id: "desk", pinned_version: VER, pinned_hash: HASH, confirm: true });
    const chain = await mod.verifyMcpPinReceipts();
    return !(pinned.receipt.sealed !== true && chain.ok === true && chain.sealed !== true);
  }
  return held(await probe(mod)) === false;
}

const sessionSrc = readFileSync(new URL("../src/session-http.js", import.meta.url), "utf8");
const sessionMutants = [
  {
    id: "session-gate-off",
    apply: (text) => text.replace("if (pinNames.present)", "if (false && pinNames.present)"),
  },
  {
    id: "session-skip-server-id",
    apply: (text) => text.replace(
      "const pinNames = namedMcpServer(body);",
      "const pinNames = namedMcpServer(body && body.mcp_server != null ? { mcp_server: body.mcp_server } : {});",
    ),
  },
  {
    id: "session-status-200",
    apply: (text) => text.replace("const pinHttpStatus = 409;", "const pinHttpStatus = 200;"),
  },
];

async function sessionPin(mod) {
  const { memorySessionNamespace } = await import("../src/session-do.js");
  const token = "pin-session-token";
  const env = { SESSION: memorySessionNamespace({}), RUNTIME_TOKEN: token };
  const json = (payload, status = 200, headers) => new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...(headers || {}) },
  });
  const deps = {
    json,
    PRODUCTS,
    BY_SLUG: Object.fromEntries(PRODUCTS.map((item) => [item.slug, item])),
    upstreamFetch: async () => {
      throw new Error("upstream");
    },
    extra: () => ({}),
  };
  const send = async (path, body) => {
    const res = await mod.handleSessionRequest(new Request("https://rt.example" + path, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify(body),
    }), env, deps);
    return { status: res.status, data: await res.json() };
  };
  const opened = await send("/v1/session/open", {});
  const id = opened.data.session.id;
  await send(`/v1/session/${id}/policy`, { allow_slugs: ["peacelock"], allow_ops: ["health"] });
  return send(`/v1/session/${id}/exec`, { slug: "peacelock", op: "health", server_id: "nope", confirm: true });
}

function sessionHeld(row) {
  return Boolean(row.status === 409 && row.data && row.data.code === "MCP-PIN-ABSENT" && row.data.executed === false && row.data.mcp_pin_receipt && row.data.mcp_pin_receipt.hash);
}

const mutantDir = mkdtempSync(resolve(tmpdir(), "mcp-pin-mutants-"));
const srcBase = pathToFileURL(resolve(root, "src")).href;
const results = [];
try {
  for (let i = 0; i < mutants.length; i += 1) {
    const mutant = mutants[i];
    const next = mutant.apply(pinSrc);
    assert.notEqual(next, pinSrc, mutant.id + " did not change the source");
    const file = resolve(mutantDir, `pin-${i}.js`);
    writeFileSync(file, next.replaceAll('from "./', `from "${srcBase}/`));
    const mod = await import(pathToFileURL(file).href);
    const killed = await killedPin(mutant.id, mod);
    results.push({ id: mutant.id, killed, file: "src/mcp-pin.js" });
    check(() => assert.equal(killed, true, mutant.id + " survived"));
  }
  const realSession = await import("../src/session-http.js");
  const realSessionRow = await sessionPin(realSession);
  check(() => assert.equal(sessionHeld(realSessionRow), true, JSON.stringify(realSessionRow.data && { status: realSessionRow.status, code: realSessionRow.data.code, executed: realSessionRow.data.executed })));
  for (let i = 0; i < sessionMutants.length; i += 1) {
    const mutant = sessionMutants[i];
    const next = mutant.apply(sessionSrc);
    assert.notEqual(next, sessionSrc, mutant.id + " did not change the source");
    const file = resolve(mutantDir, `session-${i}.js`);
    writeFileSync(file, next.replaceAll('from "./', `from "${srcBase}/`).replaceAll('import("./', `import("${srcBase}/`));
    const mod = await import(pathToFileURL(file).href);
    const row = await sessionPin(mod);
    const killed = sessionHeld(row) === false;
    results.push({ id: mutant.id, killed, file: "src/session-http.js", status: row.status, code: row.data && row.data.code });
    check(() => assert.equal(killed, true, mutant.id + " survived " + JSON.stringify(results.at(-1))));
  }
} finally {
  rmSync(mutantDir, { recursive: true, force: true });
}

const killed = results.filter((row) => row.killed).length;
console.log(`mcp-pin digest ${digest}`);
console.log(`mcp-pin mutants: ${killed} killed, ${results.length - killed} survived`);
console.log(`mcp-pin mutant results ${JSON.stringify(results)}`);
console.log(`verify-mcp-pin: ${n} checks ok (RIB-073 / ${MCP_PIN_SPEC}; in-memory and hash-linked; check runs; not a LIVE law)`);
