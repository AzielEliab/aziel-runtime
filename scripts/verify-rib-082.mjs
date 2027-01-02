/**
 * RIB-082 content-hash staleness, append-only supersede tombstones, consolidation.
 * History is never auto-deleted. Not LIVE. Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import "../src/fraggate/registry.js";
import { loadChain, saveChain, verify } from "../src/chainlock/ops.js";
import { storeFor } from "../src/chainlock/store.js";
import {
  adaptiveRecall,
  consolidateMemory,
  explain,
  observe,
  resetMemoryIndexForTests,
  supersede,
} from "../src/memory.js";

let n = 0;
const env = {};
resetMemoryIndexForTests();

const DIGEST_A = "aa".repeat(32);
const DIGEST_B = "bb".repeat(32);
const GIT_A = "a".repeat(40);

const obs = await observe(env, {
  subject: "rib082-artifact",
  fact: "memory bound to artifact hash",
  artifact_refs: [{ path_or_uri: "docs/note.md", hash_alg: "sha256", digest: DIGEST_A }],
});
assert.equal(obs.ok, true, JSON.stringify(obs));
const memoryId = obs.memory_id;
n++;

// (a) unchanged artifact hash returns no stale_warning
{
  const recalled = await adaptiveRecall(env, {
    q: "artifact hash",
    current_artifact_hashes: [{ path_or_uri: "docs/note.md", hash_alg: "sha256", digest: DIGEST_A }],
  });
  assert.equal(recalled.ok, true, JSON.stringify(recalled));
  const row = recalled.facts.find((f) => f.node && f.node.memory_id === memoryId) || recalled.facts[0];
  assert.ok(row);
  assert.equal(row.stale_warning == null, true);
  n++;
}

// (b) changed artifact hash returns advisory stale_warning while preserving row
{
  const recalled = await adaptiveRecall(env, {
    q: "artifact hash",
    current_artifact_hashes: { "docs/note.md": DIGEST_B },
  });
  const row = recalled.facts.find((f) => f.node && f.node.memory_id === memoryId) || recalled.facts[0];
  assert.ok(row.stale_warning);
  assert.equal(row.stale_warning.advisory, true);
  assert.equal(row.stale_warning.auto_deleted, false);
  assert.equal(row.stale_warning.drifted[0].sealed_digest, DIGEST_A);
  const got = await explain(memoryId, "get", env);
  assert.equal(got.ok, true);
  assert.equal(got.status, "ACTIVE");
  n++;
}

// git_blob_sha1 refs are accepted
{
  const gitObs = await observe(env, {
    subject: "rib082-git",
    fact: "git blob ref",
    artifact_refs: [{ path_or_uri: "src/memory.js", hash_alg: "git_blob_sha1", digest: GIT_A }],
  });
  assert.equal(gitObs.ok, true);
  n++;
}

// (c) supersede_memory appends hash-linked tombstone edge and marks old row superseded
{
  const before = await loadChain(storeFor(env), "learn");
  const marked = await supersede(env, {
    memory_id: memoryId,
    subject: "rib082-artifact",
    tombstone_reason: "replaced by later observation",
    replacement_memory_id: "akm_replacement",
  });
  assert.equal(marked.ok, true, JSON.stringify(marked));
  const after = await loadChain(storeFor(env), "learn");
  assert.equal(after.length, before.length + 1);
  const tip = after[after.length - 1];
  assert.equal(tip.k, "memory_supersede");
  const verified = await verify(env, { c: "learn" });
  assert.equal(verified.ok, true, JSON.stringify(verified));
  const got = await explain(memoryId, "get", env);
  assert.equal(got.superseded, true);
  assert.equal(got.status, "SUPERSEDED");
  const stillThere = after.some((row) => row.memory && row.memory.memory_id === memoryId && row.k === "memory_observation");
  assert.equal(stillThere, true);
  n++;
}

// contradicted row for consolidation
{
  const other = await observe(env, { subject: "rib082-contra", fact: "contested claim" });
  const { contradict } = await import("../src/memory.js");
  const c = await contradict(env, { memory_id: other.memory_id, subject: "rib082-contra" });
  assert.equal(c.ok, true, JSON.stringify(c));
  n++;
}

// (d) consolidate_memory surfaces both stale and contradicted rows
{
  const report = await consolidateMemory(env, {
    current_artifact_hashes: [{ path_or_uri: "docs/note.md", hash_alg: "sha256", digest: DIGEST_B }],
  });
  assert.equal(report.ok, true, JSON.stringify(report));
  assert.equal(report.mutated, false);
  assert.equal(report.deleted, false);
  assert.equal(report.stale.some((row) => row.memory_id === memoryId), true);
  assert.equal(report.contradicted.length >= 1, true);
  assert.equal(report.superseded.some((row) => row.memory_id === memoryId), true);
  n++;
}

// (e) tampering with a superseded or observation entry fails ChainLock verify
{
  const rows = await loadChain(storeFor(env), "learn");
  const copy = rows.map((row) => ({ ...row }));
  const target = copy.find((row) => row.k === "memory_supersede") || copy[copy.length - 1];
  target.fact = "tampered fact";
  await saveChain(storeFor(env), "learn", copy);
  const verified = await verify(env, { c: "learn" });
  assert.equal(verified.ok, false);
  n++;
}

// Round 2: MCP tools/call aliases are accepted without listing them.
{
  const handler = (await import("../src/index.js")).default.fetch;
  const { memoryChainWriterNamespace } = await import("../src/chainlock/writer-do.js");
  const env = { CHAINLOCK: memoryChainWriterNamespace({}) };
  const mcp = async (name, args) => {
    const res = await handler(new Request("https://aziel-runtime.example/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    }), env);
    return res.json();
  };
  const listed = await handler(new Request("https://aziel-runtime.example/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
  }), env);
  assert.equal((await listed.json()).result.tools.length, 37);
  for (const name of ["memory_consolidate", "consolidate_memory"]) {
    const body = await mcp(name, {});
    const sc = body.result && (body.result.structuredContent || JSON.parse(body.result.content[0].text));
    assert.equal(body.error == null, true, JSON.stringify(body));
    assert.notEqual(sc && sc.code, "SCHEMA-INPUT-ABORT");
  }
  const observed = await mcp("memory_observe", { fact: "alias observe", subject: "rib082-alias", confirm: true });
  const obsSc = observed.result && (observed.result.structuredContent || JSON.parse(observed.result.content[0].text));
  const memoryId = obsSc && (obsSc.memory_id || (obsSc.result && obsSc.result.memory_id));
  for (const name of ["memory_supersede", "supersede_memory"]) {
    const body = await mcp(name, { memory_id: memoryId, subject: "rib082-alias", confirm: true, tombstone_reason: "alias" });
    const sc = body.result && (body.result.structuredContent || JSON.parse(body.result.content[0].text));
    assert.equal(body.error == null, true, JSON.stringify(body));
    assert.notEqual(sc && sc.code, "SCHEMA-INPUT-ABORT");
  }
  n++;
}

console.log(`verify-rib-082: ${n} checks ok (RIB-082; hash-linked; not LIVE)`);
