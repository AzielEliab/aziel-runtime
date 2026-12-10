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
import { fraggateCall } from "../src/fraggate/door.js";
import { currentLedger, resetLedger, verifyLedger } from "../src/fraggate/ledger.js";
import { setLocalServerIdentity } from "../src/server-provenance.js";
import {
  MCP_PIN_LIVE,
  MCP_PIN_OPERATOR,
  MCP_PIN_SPEC,
  callPinnedServer,
  mcpPinReceipts,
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
check(() => assert.equal(MCP_PIN_OPERATOR, "Aziel Eliab"));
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
  check(() => assert.equal(pinned.receipt.operator, "Aziel Eliab"));
  check(() => assert.equal(pinned.receipt.sealed, true));
  check(() => assert.match(pinned.receipt.hash, HEX));
  check(() => assert.deepEqual(mcpServerRegistry(), [{ server_id: "desk", pinned_version: VER, pinned_hash: HASH }]));
}

// Observation reuses RIB-039. stdio hash is the module sha256. Worker hash is the deploy identity.
{
  setLocalServerIdentity({ path: "cli/mcp-stdio.mjs", sha256: HASH });
  const stdio = await observeRunningServer({ env: {}, tool: "PeaceLock", slug: "peacelock" });
  check(() => assert.equal(stdio.kind, "stdio"));
  check(() => assert.equal(stdio.hash, HASH));
  check(() => assert.equal(stdio.version, VER));
  check(() => assert.equal(stdio.server_path, "stdio://cli/mcp-stdio.mjs#peacelock"));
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
    observed: { hash: OTHER, version: VER },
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
  check(() => assert.equal(swapped.refusal_receipt.sealed, true));
  check(() => assert.equal(swapped.refusal_receipt.executed, false));
  const version = await callPinnedServer({
    server_id: "desk",
    observed: { hash: HASH, version: "9.9.9" },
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
    observed: { hash: HASH, version: VER },
    dispatch,
  });
  check(() => assert.equal(calls, 0));
  check(() => assert.equal(missing.code, "MCP-PIN-ABSENT"));
  check(() => assert.equal(missing.executed, false));
  check(() => assert.equal(missing.refusal_receipt.sealed, true));
  const unread = await callPinnedServer({
    server_id: "desk",
    observed: { hash: null, version: VER },
    dispatch,
  });
  check(() => assert.equal(calls, 0));
  check(() => assert.equal(unread.code, "MCP-PIN-UNREADABLE"));
  check(() => assert.equal(unread.expected_hash, HASH));
  check(() => assert.equal(unread.observed_hash, null));
  check(() => assert.equal(unread.executed, false));
  const pass = await callPinnedServer({
    server_id: "desk",
    observed: { hash: HASH, version: VER },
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
}

// Re-pin is explicit, receipted, and then the new hash is allowed.
{
  const before = mcpPinReceipts().length;
  const quiet = await repinServer({ server_id: "desk", pinned_version: VER, pinned_hash: OTHER, confirm: "true" });
  check(() => assert.equal(quiet.written, false));
  check(() => assert.equal(mcpServerRegistry()[0].pinned_hash, HASH));
  const moved = await repinServer({ server_id: "desk", pinned_version: VER, pinned_hash: OTHER, confirm: true });
  check(() => assert.equal(moved.written, true));
  check(() => assert.equal(moved.receipt.prev_pinned_hash, HASH));
  check(() => assert.equal(moved.receipt.pinned_hash, OTHER));
  check(() => assert.equal(moved.receipt.prev, mcpPinReceipts()[before - 1].hash));
  check(() => assert.equal(mcpPinReceipts().length, before + 1));
  let calls = 0;
  const sentinel = { ok: true, repinned: true };
  const out = await callPinnedServer({
    server_id: "desk",
    observed: { hash: OTHER, version: VER },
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
  await repinServer({ server_id: "desk", pinned_version: observed.version, pinned_hash: observed.hash, confirm: true });
  const registry = buildRegistry(PRODUCTS);
  const plain = await fraggateCall({ slug: "peacelock", op: "health" }, registry, registry.bySlug, {});
  const pinned = await fraggateCall({ slug: "peacelock", op: "health", mcp_server: "desk" }, registry, registry.bySlug, {});
  check(() => assert.equal(plain.code, "FG-OK"));
  check(() => assert.equal(pinned.code, "FG-OK"));
  check(() => assert.deepEqual(pinned.result, plain.result));
  const okBefore = currentLedger().entries.filter((row) => row.code === "FG-OK").length;
  setLocalServerIdentity({ path: "cli/mcp-stdio.mjs", sha256: OTHER });
  const refused = await fraggateCall({ slug: "peacelock", op: "health", mcp_server: "desk" }, registry, registry.bySlug, {});
  const okAfter = currentLedger().entries.filter((row) => row.code === "FG-OK").length;
  check(() => assert.equal(okAfter, okBefore));
  check(() => assert.equal(refused.code, "MCP-PIN-MISMATCH"));
  check(() => assert.equal(refused.result, null));
  check(() => assert.equal(refused.executed, false));
  check(() => assert.equal(refused.expected_hash, HASH));
  check(() => assert.equal(refused.observed_hash, OTHER));
  check(() => assert.equal(refused.refusal_receipt.sealed, true));
  check(() => assert.equal(currentLedger().entries.at(-1).code, "MCP-PIN-MISMATCH"));
  check(() => assert.equal(currentLedger().entries.at(-1).refused, true));
  check(() => assert.equal(currentLedger().entries.at(-1).mcp_pin_receipt, refused.refusal_receipt.hash));
  const missing = await fraggateCall({ slug: "peacelock", op: "health", mcp_server: "no-such" }, registry, registry.bySlug, {});
  check(() => assert.equal(missing.code, "MCP-PIN-ABSENT"));
  check(() => assert.equal(missing.result, null));
  check(() => assert.equal(currentLedger().entries.filter((row) => row.code === "FG-OK").length, okBefore));
  setLocalServerIdentity(null);
  const unread = await fraggateCall({ slug: "peacelock", op: "health", mcp_server: "desk" }, registry, registry.bySlug, {});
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
  const swapped = await grab(() => mod.callPinnedServer({ server_id: "desk", observed: { hash: OTHER, version: VER }, dispatch: bad }));
  const missing = await grab(() => mod.callPinnedServer({ server_id: "other", observed: { hash: HASH, version: VER }, dispatch: bad }));
  const unread = await grab(() => mod.callPinnedServer({ server_id: "desk", observed: { hash: null, version: VER }, dispatch: bad }));
  const version = await grab(() => mod.callPinnedServer({ server_id: "desk", observed: { hash: HASH, version: "9.9.9" }, dispatch: bad }));
  let passCalls = 0;
  const pass = await grab(() => mod.callPinnedServer({
    server_id: "desk",
    observed: { hash: HASH, version: VER },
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
      `  if (!pin || typeof pin.pinned_hash !== "string" || typeof pin.pinned_version !== "string") {\n    return fail("MCP-PIN-ABSENT", "missing pin", { hash: null, version: null }, seen);\n  }`,
      `  if (!pin || typeof pin.pinned_hash !== "string" || typeof pin.pinned_version !== "string") {\n    return { ok: true, code: null, reason: null };\n  }`,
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
      "if (seen.hash !== expected.hash || seen.version !== expected.version)",
      "if (seen.version !== expected.version)",
    ),
  },
  {
    id: "ignore-version",
    apply: (text) => text.replace(
      "if (seen.hash !== expected.hash || seen.version !== expected.version)",
      "if (seen.hash !== expected.hash)",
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

const mutantDir = mkdtempSync(resolve(tmpdir(), "mcp-pin-mutants-"));
const srcBase = pathToFileURL(resolve(root, "src")).href;
const results = [];
try {
  for (let i = 0; i < mutants.length; i += 1) {
    const mutant = mutants[i];
    const next = mutant.apply(pinSrc);
    assert.notEqual(next, pinSrc, mutant.id + " did not change the source");
    const file = resolve(mutantDir, `mutant-${i}.js`);
    writeFileSync(file, next.replaceAll('from "./', `from "${srcBase}/`));
    const mod = await import(pathToFileURL(file).href);
    const report = await probe(mod);
    const killed = held(report) === false;
    results.push({ id: mutant.id, killed, badCalls: report.badCalls, swapped: report.swapped && report.swapped.code, missing: report.missing && report.missing.code, unread: report.unread && report.unread.code, version: report.version && report.version.code });
    check(() => assert.equal(killed, true, mutant.id + " survived " + JSON.stringify(results.at(-1))));
  }
} finally {
  rmSync(mutantDir, { recursive: true, force: true });
}

const killed = results.filter((row) => row.killed).length;
console.log(`mcp-pin digest ${digest}`);
console.log(`mcp-pin mutants: ${killed} killed, ${results.length - killed} survived`);
console.log(`mcp-pin mutant results ${JSON.stringify(results)}`);
console.log(`verify-mcp-pin: ${n} checks ok (RIB-073 / ${MCP_PIN_SPEC}; hash-linked and sealed; check runs; not a LIVE law)`);
