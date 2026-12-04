/**
 * RIB-067 / AZRT-SHARED-MEMORY-1.0 — shared local memory write receipts.
 * Agent B's overwrite leaves agent A's row in place and links to it.
 * A changed row fails verify. No network. Status stays off.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdtemp, readFile, unlink, writeFile } from "node:fs/promises";
import { userInfo } from "node:os";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PUBLIC_MCP_TOOLS } from "../src/fraggate/codes.js";
import { canonicalize } from "../src/session-core.js";
import {
  GENESIS_PREV,
  LOCK_MAX_AGE_MS,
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
const AGENT_RE = /^[a-z0-9][a-z0-9._-]{0,79}$/;

function rehash(row) {
  const { hash: _hash, ...body } = row;
  const hash = createHash("sha256").update(canonicalize(body), "utf8").digest("hex");
  return { ...body, hash };
}

function deadPid() {
  for (let pid = 1_000_000; pid < 1_000_200; pid++) {
    try {
      process.kill(pid, 0);
    } catch (err) {
      if (err.code === "ESRCH") return pid;
    }
  }
  return null;
}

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

// verify is machine-independent. The account-name refusal stays at write time.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const store = await openSharedMemory(dir);
  const saved = {
    USER: process.env.USER,
    LOGNAME: process.env.LOGNAME,
    USERNAME: process.env.USERNAME,
  };
  process.env.USER = "agent-z";
  process.env.LOGNAME = "agent-z";
  process.env.USERNAME = "agent-z";
  try {
    const first = await store.write({ key: "note", content: "from-a", writer_agent_id: "agent-a", written_at: A });
    assert.equal(first.ok, true);
    const planted = rehash({ ...first.row, writer_agent_id: "agent-z" });
    const file = join(dir, SHARED_MEMORY_FILE);
    await writeFile(file, JSON.stringify(planted) + "\n");
    const verdict = await store.verify();
    assert.equal(verdict.ok, true, JSON.stringify(verdict.failures));
    assert.equal(verifyRows([planted]).ok, true);
    const refused = await store.write({ key: "note", content: "nope", writer_agent_id: "agent-z", written_at: B });
    assert.equal(refused.ok, false);
    assert.equal(refused.code, "MEM-AGENT-REFUSED");
    assert.equal(refused.written, false);
    assert.equal(leaksAccount(refused), false);
    assert.equal(await readFile(file, "utf8"), JSON.stringify(planted) + "\n");
    const account = userInfo().username.toLowerCase();
    if (AGENT_RE.test(account)) {
      const named = rehash({ ...planted, writer_agent_id: account });
      assert.equal(verifyRows([named]).ok, true);
      const blocked = await store.write({ key: "note", content: "nope", writer_agent_id: account, written_at: B });
      assert.equal(blocked.ok, false);
      assert.equal(blocked.code, "MEM-AGENT-REFUSED");
      assert.equal(leaksAccount(blocked), false);
    }
  } finally {
    for (const key of Object.keys(saved)) {
      if (saved[key] == null) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
  n++;
}

// A dead pid, or a lock older than the bound, is removed. A live fresh lock stays.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const store = await openSharedMemory(dir);
  const lock = join(dir, ".write.lock");
  const dead = deadPid();
  assert.equal(typeof dead, "number");
  await writeFile(lock, JSON.stringify({ pid: dead, at: Date.now() }));
  const recovered = await store.write({ key: "note", content: "after-dead-lock", writer_agent_id: "agent-a", written_at: A });
  assert.equal(recovered.ok, true);
  assert.equal(recovered.written, true);
  await writeFile(lock, JSON.stringify({ pid: process.pid, at: Date.now() - LOCK_MAX_AGE_MS - 1000 }));
  const aged = await store.write({ key: "note", content: "after-old-lock", writer_agent_id: "agent-b", written_at: B });
  assert.equal(aged.ok, true);
  assert.equal(aged.row.supersedes, `supersedes:${recovered.row.hash}`);
  await writeFile(lock, JSON.stringify({ pid: process.pid, at: Date.now() }));
  const busy = await store.write({ key: "note", content: "blocked", writer_agent_id: "agent-a", written_at: B });
  assert.equal(busy.ok, false);
  assert.equal(busy.code, "MEM-STORE-BUSY");
  assert.equal(busy.written, false);
  const held = await readFile(lock, "utf8");
  assert.equal(JSON.parse(held).pid, process.pid);
  assert.equal(leaksAccount(held), false);
  await unlink(lock);
  const view = await store.history("note");
  assert.deepEqual(view.writers, ["agent-a", "agent-b"]);
  n++;
}

// A prefix still verifies. Dropping the tail, or emptying the file, is outside this check.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const store = await openSharedMemory(dir);
  const first = await store.write({ key: "note", content: "from-a", writer_agent_id: "agent-a", written_at: A });
  await store.write({ key: "note", content: "from-b", writer_agent_id: "agent-b", written_at: B });
  const file = join(dir, SHARED_MEMORY_FILE);
  await writeFile(file, JSON.stringify(first.row) + "\n");
  assert.equal((await store.verify()).ok, true);
  await writeFile(file, "");
  assert.equal((await store.verify()).ok, true);
  assert.equal((await store.verify()).rows, 0);
  n++;
}

assert.equal(SHARED_MEMORY_LIVE, false);
assert.equal(PUBLIC_MCP_TOOLS.length, 36);
const src = read("src/shared-memory.js");
const paper = read("docs/designs/AZRT-SHARED-MEMORY-1.0.md");
const schema = read("docs/2.0/RECEIPT-SCHEMA.md");
const verifySrc = src.slice(src.indexOf("export function verifyRows"), src.indexOf("function checkInput"));
assert.equal(verifySrc.includes("offlineAccountNames"), false);
assert.equal(verifySrc.includes("userInfo"), false);
const checkAt = src.indexOf("function checkInput");
assert.match(src.slice(checkAt - 500, checkAt + 900), /caller-asserted/);
assert.match(src.slice(checkAt, checkAt + 900), /offlineAccountNames/);
const limit = "verify detects a mid-chain edit, delete, or reorder. It does not detect tail truncation, an emptied file, or a full-chain rewrite unless the tip hash is anchored elsewhere.";
assert.ok(paper.includes(limit));
assert.ok(schema.includes(limit));
assert.match(paper, /caller-asserted/);
assert.match(schema, /caller-asserted/);
assert.match(paper, /Do not store secrets in shared memory/);
assert.match(paper, /There is no size cap on the file, and each write rewrites the whole file/);
assert.match(schema, /Do not store secrets in shared memory/);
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
