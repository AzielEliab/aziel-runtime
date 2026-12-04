/**
 * RIB-067 / AZRT-SHARED-MEMORY-1.0 — shared local memory write receipts.
 * Agent B's overwrite leaves agent A's row in place and links to it.
 * A changed row fails verify. No network. Status stays off.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { userInfo } from "node:os";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PUBLIC_MCP_TOOLS } from "../src/fraggate/codes.js";
import {
  GENESIS_PREV,
  SHARED_MEMORY_FILE,
  SHARED_MEMORY_LIVE,
  openSharedMemory,
  verifyRows,
} from "../src/shared-memory.js";

globalThis.fetch = async () => {
  throw new Error("verify-rib-067-memory: offline");
};

const root = new URL("..", import.meta.url);
const read = (rel) => readFileSync(new URL(rel, root), "utf8");
let n = 0;

function offlineNames() {
  const names = new Set();
  const add = (value) => {
    if (typeof value === "string" && value.trim().length >= 3) names.add(value.trim());
  };
  try {
    add(userInfo().username);
  } catch {
    /* no local account name */
  }
  add(process.env.USER);
  add(process.env.LOGNAME);
  add(process.env.USERNAME);
  return [...names];
}

function leaksAccount(value) {
  const blob = JSON.stringify(value);
  return offlineNames().some((name) => blob.includes(JSON.stringify(name)));
}

const A = "2026-11-26T20:46:40.000Z";
const B = "2026-11-26T20:47:40.000Z";

// Agent B overwrites agent A. A's row stays, and B's row names it.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const agentA = await openSharedMemory(dir);
  const agentB = await openSharedMemory(dir);
  const first = await agentA.write({ key: "note", content: "from-a", writer_agent_id: "agent-a", written_at: A });
  assert.equal(first.ok, true);
  assert.equal(first.row.writer_agent_id, "agent-a");
  assert.equal(first.row.written_at, A);
  assert.match(first.row.content_hash, /^[a-f0-9]{64}$/);
  assert.equal(first.row.prev_hash, GENESIS_PREV);
  assert.equal(first.row.supersedes, null);
  assert.equal(first.row.live, undefined);
  assert.equal(first.live, false);
  const second = await agentB.write({ key: "note", content: "from-b", writer_agent_id: "agent-b", written_at: B });
  assert.equal(second.ok, true);
  assert.equal(second.overwrite, true);
  assert.equal(second.row.writer_agent_id, "agent-b");
  assert.equal(second.row.written_at, B);
  assert.equal(second.row.prev_hash, first.row.hash);
  assert.equal(second.row.supersedes, `supersedes:${first.row.hash}`);
  const view = await agentA.history("note");
  assert.equal(view.ok, true);
  assert.equal(view.history.length, 2);
  assert.equal(view.history[0].hash, first.row.hash);
  assert.equal(view.history[0].content, "from-a");
  assert.equal(view.history[0].writer_agent_id, "agent-a");
  assert.equal(view.history[1].writer_agent_id, "agent-b");
  assert.deepEqual(view.writers, ["agent-a", "agent-b"]);
  assert.equal(view.current.hash, second.row.hash);
  const verdict = await agentB.verify();
  assert.equal(verdict.ok, true);
  assert.equal(verdict.live, false);
  assert.equal(verdict.rows, 2);
  const lines = (await readFile(join(dir, SHARED_MEMORY_FILE), "utf8")).trim().split("\n");
  assert.equal(lines.length, 2);
  assert.equal(JSON.parse(lines[0]).hash, first.row.hash);
  assert.equal(leaksAccount(view), false);
  assert.equal(leaksAccount(verdict), false);
  assert.equal(leaksAccount(second), false);
  n++;
}

// Another key between the two writes: prev_hash is the store tip, supersedes is A's row.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const store = await openSharedMemory(dir);
  const a = await store.write({ key: "note", content: "from-a", writer_agent_id: "agent-a", written_at: A });
  const other = await store.write({ key: "other", content: "side", writer_agent_id: "agent-a", written_at: A });
  const b = await store.write({ key: "note", content: "from-b", writer_agent_id: "agent-b", written_at: B });
  assert.equal(b.prev_hash === undefined, true);
  assert.equal(b.row.prev_hash, other.row.hash);
  assert.equal(b.row.supersedes, `supersedes:${a.row.hash}`);
  const note = await store.history("note");
  assert.deepEqual(note.writers, ["agent-a", "agent-b"]);
  assert.equal((await store.history("other")).history.length, 1);
  assert.equal((await store.verify()).ok, true);
  n++;
}

// Tampering with a row breaks verify. The rows stay readable. A later write is refused.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const store = await openSharedMemory(dir);
  await store.write({ key: "note", content: "from-a", writer_agent_id: "agent-a", written_at: A });
  await store.write({ key: "note", content: "from-b", writer_agent_id: "agent-b", written_at: B });
  const file = join(dir, SHARED_MEMORY_FILE);
  const rows = (await readFile(file, "utf8")).trim().split("\n").map((line) => JSON.parse(line));
  rows[0].content = "tampered";
  const tampered = rows.map((row) => JSON.stringify(row)).join("\n") + "\n";
  await writeFile(file, tampered);
  const verdict = await store.verify();
  assert.equal(verdict.ok, false);
  assert.equal(verdict.code, "MEM-VERIFY-FAIL");
  assert.ok(verdict.failures.some((item) => item.seq === 1 && item.code === "MEM-HASH-MISMATCH"));
  assert.ok(verdict.failures.some((item) => item.code === "MEM-CONTENT-HASH"));
  const view = await store.history("note");
  assert.equal(view.ok, false);
  assert.equal(view.history[0].writer_agent_id, "agent-a");
  assert.equal(view.history[1].writer_agent_id, "agent-b");
  assert.equal(view.history[0].content, "tampered");
  const blocked = await store.write({ key: "note", content: "from-c", writer_agent_id: "agent-a", written_at: B });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, "MEM-CHAIN-BROKEN");
  assert.equal(blocked.written, false);
  assert.equal(await readFile(file, "utf8"), tampered);
  assert.equal(verifyRows(rows).ok, false);
  n++;
}

// An offline account name is not a writer id and is not copied into the refusal.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const store = await openSharedMemory(dir);
  const names = offlineNames();
  assert.ok(names.length >= 1);
  const refused = await store.write({ key: "note", content: "from-a", writer_agent_id: names[0].toLowerCase(), written_at: A });
  assert.equal(refused.ok, false);
  assert.equal(refused.code, "MEM-AGENT-REFUSED");
  assert.equal(refused.written, false);
  assert.equal(leaksAccount(refused), false);
  assert.equal((await store.verify()).rows, 0);
  n++;
}

// Two writers at once append two linked rows. Cap-7 text stays a name.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const one = await openSharedMemory(dir);
  const two = await openSharedMemory(dir);
  const [left, right] = await Promise.all([
    one.write({ key: "cap7-name.aziel", content: "one", writer_agent_id: "agent-a", written_at: A }),
    two.write({ key: "cap7-name.aziel", content: "two", writer_agent_id: "agent-b", written_at: B }),
  ]);
  assert.equal(left.ok && right.ok, true);
  const view = await one.history("cap7-name.aziel");
  assert.equal(view.history.length, 2);
  assert.equal(view.history[0].names_only, true);
  assert.equal(view.history[0].resolved, false);
  assert.equal(view.history[1].supersedes, `supersedes:${view.history[0].hash}`);
  assert.equal(view.history[1].prev_hash, view.history[0].hash);
  assert.equal(view.cap7_is_icann, false);
  assert.equal(view.paid_sat, "HELD");
  assert.equal(view.cloud, false);
  assert.equal((await one.verify()).ok, true);
  n++;
}

assert.equal(SHARED_MEMORY_LIVE, false);
assert.equal(PUBLIC_MCP_TOOLS.length, 36);
const src = read("src/shared-memory.js");
const paper = read("docs/designs/AZRT-SHARED-MEMORY-1.0.md");
for (const text of [src, paper]) {
  assert.equal(/\bsigned\b/i.test(text), false);
  assert.equal(/\bimmutable\b/i.test(text), false);
  assert.match(text, /hash-linked/);
  assert.match(text, /tamper-evident/);
  assert.equal(/fetch\s*\(/.test(text), false);
  assert.equal(text.includes("wrangler"), false);
  assert.equal(text.includes("cloudflare"), false);
}
assert.match(read("package.json"), /verify-rib-067-memory\.mjs/);
const suite = JSON.parse(read("package.json")).scripts["test:suite"].split("&&").map((part) => part.trim()).filter(Boolean);
assert.ok(suite.includes("node scripts/verify-rib-067-memory.mjs"));
n++;

console.log(`verify-rib-067-memory: ${n} checks ok; test:suite scripts ${suite.length}; hash-linked; tamper-evident; live false`);
