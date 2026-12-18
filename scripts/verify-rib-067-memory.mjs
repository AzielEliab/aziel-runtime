/**
 * RIB-067 / AZRT-SHARED-MEMORY-1.0 — shared local memory write receipts.
 * Agent B's overwrite leaves agent A's row in place and links to it.
 * A changed row fails verify. No network. Status stays off.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdtemp, readFile, unlink, writeFile } from "node:fs/promises";
import { userInfo } from "node:os";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PUBLIC_MCP_TOOLS } from "../src/fraggate/codes.js";
import { canonicalize } from "../src/session-core.js";
import {
  CONTENT_CAP,
  GENESIS_PREV,
  SHARED_MEMORY_FILE,
  SHARED_MEMORY_LIVE,
  openSharedMemory,
  releaseOwnedLock,
  restoreDisplaced,
  verifyRows,
} from "../src/shared-memory.js";

globalThis.fetch = async () => {
  throw new Error("verify-rib-067-memory: offline");
};

const scriptPath = fileURLToPath(import.meta.url);
function pause(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function hooksFromEnv() {
  const hooks = {};
  const dir = process.argv[3];
  const steal = Number(process.env.RIB067_PAUSE_STEAL_MS);
  const restore = Number(process.env.RIB067_PAUSE_RESTORE_MS);
  const publish = Number(process.env.RIB067_PAUSE_PUBLISH_MS);
  const hold = Number(process.env.RIB067_HOLD_MS);
  const release = Number(process.env.RIB067_PAUSE_RELEASE_MS);
  if (steal > 0) hooks.beforeStealRename = () => pause(steal);
  if (restore > 0) hooks.beforeRestore = () => pause(restore);
  if (publish > 0) hooks.beforePublish = () => pause(publish);
  if (hold > 0) hooks.hold = () => pause(hold);
  if (release > 0) {
    hooks.beforeReleaseRename = async () => {
      const lockPath = join(dir, ".write.lock");
      const before = JSON.parse(await readFile(lockPath, "utf8")).nonce;
      let markerDuring = false;
      try {
        await readFile(join(dir, `.write.released.${before}`));
        markerDuring = true;
      } catch {
        markerDuring = false;
      }
      await pause(release);
      let after = null;
      try {
        after = JSON.parse(await readFile(lockPath, "utf8")).nonce;
      } catch {
        after = null;
      }
      await writeFile(join(dir, ".release-check"), JSON.stringify({ before, after, same: before === after, markerDuring }));
    };
  }
  if (process.env.RIB067_DOUBLE_OWNER === "1") {
    const mark = hooks.hold;
    hooks.hold = async () => {
      const flag = join(dir, ".double-owner");
      try {
        await writeFile(flag, String(process.pid), { flag: "wx" });
      } catch (err) {
        if (err.code === "EEXIST") {
          await writeFile(join(dir, ".double-owner-hit"), "1", { flag: "a" });
          return;
        }
        throw err;
      }
      try {
        if (mark) await mark();
        else await pause(1);
      } finally {
        await unlink(flag).catch(() => {});
      }
    };
  }
  return hooks;
}
if (process.argv[2] === "--writer") {
  const count = Number(process.env.RIB067_WRITES || "1");
  const store = await openSharedMemory(process.argv[3], { hooks: hooksFromEnv() });
  const acks = [];
  for (let i = 0; i < count; i++) {
    const content = count === 1 ? process.argv[5] : `${process.argv[5]}-${i}`;
    const result = await store.write({
      key: process.argv[4],
      content,
      writer_agent_id: process.argv[6],
      written_at: process.argv[7],
    });
    acks.push({
      ok: result.ok,
      code: result.code || null,
      written: result.written === true,
      seq: result.row ? result.row.seq : null,
      content,
    });
    if (!result.ok) break;
  }
  const body = count === 1 ? acks[0] : { ok: acks.every((item) => item.ok), acks };
  process.stdout.write(JSON.stringify(body));
  process.exit(acks.every((item) => item.ok) ? 0 : 2);
}
if (process.argv[2] === "--writer-twice") {
  const dir = process.argv[3];
  const store = await openSharedMemory(dir, { hooks: { hold: () => pause(900) } });
  const when = "2026-11-26T20:46:40.000Z";
  const first = await store.write({ key: "k2", content: "za1", writer_agent_id: "agent-2", written_at: when });
  await pause(1600);
  const second = await store.write({ key: "k4", content: "za2", writer_agent_id: "agent-4", written_at: when });
  process.stdout.write(JSON.stringify({ first: first.ok, second: second.ok, code: second.code || first.code || null }));
  process.exit(first.ok && second.ok ? 0 : 2);
}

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
/** Wall time past the one-second reclaim. A larger bound leaves this claim in place and wedges the write. */
const STALE_CLAIM_PIN_MS = 2_500;

function procState(pid) {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    return stat.slice(stat.lastIndexOf(")") + 2).split(" ")[0];
  } catch (err) {
    return err.code || "unread";
  }
}

async function waitProcState(pid, want, boundMs) {
  const start = Date.now();
  let state = procState(pid);
  while (state !== want && Date.now() - start <= boundMs) {
    await pause(5);
    state = procState(pid);
  }
  return state;
}
const AGENT_RE = /^[a-z0-9][a-z0-9._-]{0,79}$/;

function rehash(row) {
  const { hash: _hash, ...body } = row;
  const hash = createHash("sha256").update(canonicalize(body), "utf8").digest("hex");
  return { ...body, hash };
}

function deadPid() {
  const pid = 2_147_483_646;
  try {
    process.kill(pid, 0);
  } catch (err) {
    if (err.code !== "EPERM") return pid;
  }
  throw new Error("sentinel pid looked alive");
}

function sha(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function runWriter(dir, i, env = {}, content = `body-${i}`, timeoutMs = 20_000) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [scriptPath, "--writer", dir, `k${i}`, content, `agent-${i}`, A], {
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
    }, timeoutMs);
    child.stdout.on("data", (chunk) => {
      out += chunk;
    });
    child.stderr.on("data", (chunk) => {
      err += chunk;
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      resolve({ code, out, err });
    });
  });
}

const STRESS_TRIALS = 300;
const STRESS_WRITERS = 3;

function memoryRows(text) {
  return text.trim().split("\n").filter((line) => line).map((line) => JSON.parse(line));
}

// Stolen seq claim after the temp file is written. The lock is still this writer's.
// The token half of the final guard must not rename that snapshot. The live claim
// stays through the attempts, so the write refuses and the prepared row stays out.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-claim-guard-"));
  const { utimes } = await import("node:fs/promises");
  const store = await openSharedMemory(dir);
  const first = await store.write({ key: "note", content: "from-a", writer_agent_id: "agent-a", written_at: A });
  assert.equal(first.ok, true);
  let sawOwnedLock = false;
  const hooked = await openSharedMemory(dir, {
    hooks: {
      async beforePublish() {
        const lockPath = join(dir, ".write.lock");
        const claimPath = join(dir, ".write.seq.2");
        const lock = JSON.parse(await readFile(lockPath, "utf8"));
        const claim = JSON.parse(await readFile(claimPath, "utf8"));
        assert.equal(claim.pid, lock.pid);
        assert.equal(claim.nonce, lock.nonce);
        const foreignNonce = lock.nonce === "ab".repeat(16) ? "cd".repeat(16) : "ab".repeat(16);
        const foreign = { pid: lock.pid, nonce: foreignNonce, seq: claim.seq };
        await writeFile(join(dir, `.write.owner.${foreignNonce}`), JSON.stringify({ pid: lock.pid, nonce: foreignNonce }));
        await writeFile(claimPath, JSON.stringify(foreign));
        // Age is file mtime. A day ahead keeps this live claim inside the reclaim bound
        // for every attempt, so a slow run cannot publish by waiting the bound out.
        const ahead = new Date(Date.now() + 86_400_000);
        await utimes(claimPath, ahead, ahead);
        const stillLock = JSON.parse(await readFile(lockPath, "utf8"));
        assert.equal(stillLock.pid, lock.pid);
        assert.equal(stillLock.nonce, lock.nonce);
        assert.notEqual(JSON.parse(await readFile(claimPath, "utf8")).nonce, lock.nonce);
        sawOwnedLock = true;
      },
    },
  });
  const second = await hooked.write({ key: "note", content: "from-b", writer_agent_id: "agent-b", written_at: B });
  assert.equal(sawOwnedLock, true);
  assert.equal(second.ok, false, JSON.stringify(second));
  assert.equal(second.written, false);
  assert.equal(second.code, "MEM-TIP-CONFLICT");
  const text = await readFile(join(dir, SHARED_MEMORY_FILE), "utf8");
  const rows = memoryRows(text);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].content, "from-a");
  assert.equal(rows[0].hash, first.row.hash);
  assert.equal(rows.some((row) => row.content === "from-b"), false);
  assert.equal(new Set(rows.map((row) => row.seq)).size, rows.length);
  const verdict = await store.verify();
  assert.equal(verdict.ok, true, JSON.stringify(verdict.failures));
  assert.equal(verdict.rows, 1);
  n++;
}

// Tip moved after the temp file is written. The seq claim is still this writer's.
// The tip half of the final guard must not rename that snapshot over the injected row.
// The retry appends after the injected row: no lost row, no duplicate seq.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-tip-guard-"));
  const store = await openSharedMemory(dir);
  const first = await store.write({ key: "note", content: "from-a", writer_agent_id: "agent-a", written_at: A });
  assert.equal(first.ok, true);
  let injectedHash = null;
  let calls = 0;
  const hooked = await openSharedMemory(dir, {
    hooks: {
      async beforePublish() {
        calls += 1;
        if (calls !== 1) return;
        const file = join(dir, SHARED_MEMORY_FILE);
        const rows = memoryRows(await readFile(file, "utf8"));
        const prev = rows[rows.length - 1];
        const injected = rehash({
          ...prev,
          seq: prev.seq + 1,
          key: "side",
          content: "injected-tip",
          content_hash: sha("injected-tip"),
          prev_hash: prev.hash,
          supersedes: null,
          names_only: false,
          writer_agent_id: "agent-c",
          written_at: B,
        });
        injectedHash = injected.hash;
        await writeFile(file, `${rows.map((row) => JSON.stringify(row)).join("\n")}\n${JSON.stringify(injected)}\n`);
        const claim = JSON.parse(await readFile(join(dir, ".write.seq.2"), "utf8"));
        const lock = JSON.parse(await readFile(join(dir, ".write.lock"), "utf8"));
        assert.equal(claim.pid, lock.pid);
        assert.equal(claim.nonce, lock.nonce);
      },
    },
  });
  const second = await hooked.write({ key: "note", content: "from-b", writer_agent_id: "agent-b", written_at: B });
  assert.equal(calls, 2, `publish hook ran ${calls} times`);
  assert.equal(second.ok, true, JSON.stringify(second));
  assert.equal(second.written, true);
  assert.equal(second.appended, true);
  assert.equal(second.row.seq, 3);
  assert.equal(second.row.prev_hash, injectedHash);
  assert.equal(second.row.supersedes, `supersedes:${first.row.hash}`);
  const text = await readFile(join(dir, SHARED_MEMORY_FILE), "utf8");
  const rows = memoryRows(text);
  assert.equal(rows.filter((row) => row.content === "from-a").length, 1);
  assert.equal(rows.filter((row) => row.content === "injected-tip").length, 1);
  assert.equal(rows.filter((row) => row.content === "from-b").length, 1);
  assert.equal(rows[0].hash, first.row.hash);
  assert.equal(rows[1].hash, injectedHash);
  assert.equal(rows[1].seq, 2);
  assert.equal(rows[2].seq, 3);
  assert.equal(rows[2].prev_hash, injectedHash);
  assert.deepEqual(rows.map((row) => row.seq), [1, 2, 3]);
  assert.equal(new Set(rows.map((row) => row.seq)).size, rows.length);
  const verdict = await store.verify();
  assert.equal(verdict.ok, true, JSON.stringify(verdict.failures));
  assert.equal(verdict.rows, 3);
  n++;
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

// A dead pid is reclaimed, including a future at. A live pid is not, including a future at.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const store = await openSharedMemory(dir);
  const lock = join(dir, ".write.lock");
  const dead = deadPid();
  assert.equal(typeof dead, "number");
  const future = Date.now() + 86_400_000;
  await writeFile(lock, JSON.stringify({ pid: dead, nonce: "ab".repeat(16), at: future }));
  const recovered = await store.write({ key: "note", content: "after-dead-lock", writer_agent_id: "agent-a", written_at: A });
  assert.equal(recovered.ok, true);
  assert.equal(recovered.written, true);
  const live = { pid: process.pid, nonce: "cd".repeat(16), at: future };
  await writeFile(join(dir, `.write.owner.${live.nonce}`), JSON.stringify(live));
  await writeFile(lock, JSON.stringify(live));
  const busy = await store.write({ key: "note", content: "blocked", writer_agent_id: "agent-b", written_at: B });
  assert.equal(busy.ok, false);
  assert.equal(busy.code, "MEM-STORE-BUSY");
  assert.equal(busy.written, false);
  const held = JSON.parse(await readFile(lock, "utf8"));
  assert.equal(held.pid, process.pid);
  assert.equal(held.nonce, "cd".repeat(16));
  assert.equal(leaksAccount(held), false);
  const removed = await releaseOwnedLock(lock, { pid: dead, nonce: "ab".repeat(16) });
  assert.equal(removed, false);
  assert.equal(JSON.parse(await readFile(lock, "utf8")).nonce, "cd".repeat(16));
  await unlink(lock);
  const malformed = await store.write({ key: "note", content: "after-malformed", writer_agent_id: "agent-b", written_at: B });
  await writeFile(lock, "{not-a-lock");
  const afterBad = await store.write({ key: "side", content: "after-malformed-lock", writer_agent_id: "agent-b", written_at: B });
  assert.equal(afterBad.ok, true, JSON.stringify(afterBad));
  assert.equal(malformed.ok, true);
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

// A moved tip is not overwritten. The injected row and the new row both stay.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const store = await openSharedMemory(dir);
  const first = await store.write({ key: "note", content: "from-a", writer_agent_id: "agent-a", written_at: A });
  assert.equal(first.ok, true);
  const hooked = await openSharedMemory(dir, {
    async beforePublish() {
      const file = join(dir, SHARED_MEMORY_FILE);
      const rows = (await readFile(file, "utf8")).trim().split("\n").map((line) => JSON.parse(line));
      const prev = rows[rows.length - 1];
      const injected = rehash({
        ...prev,
        seq: prev.seq + 1,
        key: "side",
        content: "injected",
        content_hash: sha("injected"),
        prev_hash: prev.hash,
        supersedes: null,
        names_only: false,
      });
      await writeFile(file, `${rows.map((row) => JSON.stringify(row)).join("\n")}\n${JSON.stringify(injected)}\n`);
    },
  });
  const second = await hooked.write({ key: "note", content: "from-b", writer_agent_id: "agent-b", written_at: B });
  assert.equal(second.ok, true, JSON.stringify(second));
  assert.equal(second.row.seq, 3);
  const verdict = await store.verify();
  assert.equal(verdict.ok, true, JSON.stringify(verdict.failures));
  assert.equal(verdict.rows, 3);
  assert.match(await readFile(join(dir, SHARED_MEMORY_FILE), "utf8"), /injected/);
  n++;
}

// A torn last line does not block the next write. The partial text does not stay.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const store = await openSharedMemory(dir);
  await store.write({ key: "note", content: "from-a", writer_agent_id: "agent-a", written_at: A });
  const file = join(dir, SHARED_MEMORY_FILE);
  await writeFile(file, `${await readFile(file, "utf8")}{"torn"`, "utf8");
  const torn = await store.verify();
  assert.equal(torn.ok, false);
  assert.equal(torn.code, "MEM-TORN-TAIL");
  const next = await store.write({ key: "note", content: "from-b", writer_agent_id: "agent-b", written_at: B });
  assert.equal(next.ok, true, JSON.stringify(next));
  const text = await readFile(file, "utf8");
  assert.equal(text.includes('{"torn"'), false);
  assert.equal((await store.verify()).ok, true);
  n++;
}

// Impossible, epoch, and future times are refused. The cap refuses 65537 characters.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const store = await openSharedMemory(dir);
  for (const time of ["2026-02-30T00:00:00.000Z", "1970-01-01T00:00:00.000Z", "2099-01-01T00:00:00.000Z"]) {
    const refused = await store.write({ key: "note", content: "t", writer_agent_id: "agent-a", written_at: time });
    assert.equal(refused.ok, false, time);
    assert.equal(refused.code, "MEM-TIME-REFUSED", time);
    assert.equal(refused.written, false, time);
  }
  const over = await store.write({ key: "note", content: "x".repeat(65537), writer_agent_id: "agent-a", written_at: A });
  assert.equal(CONTENT_CAP, 65536);
  assert.equal(over.ok, false);
  assert.equal(over.code, "MEM-CONTENT-REFUSED");
  assert.equal(over.written, false);
  const fit = await store.write({ key: "note", content: "y".repeat(65536), writer_agent_id: "agent-a", written_at: A });
  assert.equal(fit.ok, true, JSON.stringify(fit));
  assert.equal(fit.row.content.length, 65536);
  n++;
}

// Removing prev, supersedes, seq, genesis, or content-hash checks would let these pass.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const store = await openSharedMemory(dir);
  const first = await store.write({ key: "note", content: "from-a", writer_agent_id: "agent-a", written_at: A });
  const row = first.row;
  assert.equal(row.prev_hash, "0".repeat(64));
  assert.equal(verifyRows([row]).ok, true);
  const edited = rehash({ ...row, content: "changed" });
  assert.equal(edited.content_hash, row.content_hash);
  assert.notEqual(edited.hash, row.hash);
  assert.ok(verifyRows([edited]).failures.some((item) => item.code === "MEM-CONTENT-HASH"));
  assert.ok(verifyRows([rehash({ ...row, prev_hash: `${"0".repeat(63)}1` })]).failures.some((item) => item.code === "MEM-PREV-MISMATCH"));
  assert.ok(verifyRows([rehash({ ...row, seq: 2 })]).failures.some((item) => item.code === "MEM-SEQ"));
  assert.ok(verifyRows([rehash({ ...row, supersedes: `supersedes:${"ab".repeat(32)}` })]).failures.some((item) => item.code === "MEM-SUPERSEDE-LINK"));
  const missing = rehash({
    ...row,
    seq: 2,
    content: "b",
    content_hash: sha("b"),
    prev_hash: row.hash,
    supersedes: `supersedes:${"cd".repeat(32)}`,
    writer_agent_id: "agent-b",
  });
  assert.ok(verifyRows([row, missing]).failures.some((item) => item.code === "MEM-SUPERSEDE-LINK"));
  const other = rehash({
    ...row,
    seq: 2,
    key: "other",
    content: "o",
    content_hash: sha("o"),
    prev_hash: row.hash,
    supersedes: null,
    names_only: false,
  });
  const foreign = rehash({
    ...row,
    seq: 3,
    content: "n",
    content_hash: sha("n"),
    prev_hash: other.hash,
    supersedes: `supersedes:${other.hash}`,
    writer_agent_id: "agent-b",
  });
  assert.ok(verifyRows([row, other, foreign]).failures.some((item) => item.code === "MEM-SUPERSEDE-LINK"));
  const mid = rehash({
    ...row,
    seq: 2,
    content: "b",
    content_hash: sha("b"),
    prev_hash: row.hash,
    supersedes: `supersedes:${row.hash}`,
    writer_agent_id: "agent-b",
  });
  const already = rehash({
    ...row,
    seq: 3,
    content: "c",
    content_hash: sha("c"),
    prev_hash: mid.hash,
    supersedes: `supersedes:${row.hash}`,
    writer_agent_id: "agent-a",
  });
  assert.ok(verifyRows([row, mid, already]).failures.some((item) => item.code === "MEM-SUPERSEDE-LINK"));
  const wrongPrev = rehash({ ...mid, prev_hash: GENESIS_PREV });
  assert.ok(verifyRows([row, wrongPrev]).failures.some((item) => item.code === "MEM-PREV-MISMATCH"));
  n++;
}

// The holder that was replaced does not delete the new holder's lock.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-hold-"));
  const dead = deadPid();
  const lock = join(dir, ".write.lock");
  await writeFile(lock, JSON.stringify({ pid: dead, nonce: "11".repeat(16), at: Date.now() + 86_400_000 }));
  const child = runWriter(dir, 0, { RIB067_HOLD_MS: "400" });
  const readyPath = join(dir, ".hold-ready");
  let nonce = "";
  const start = Date.now();
  while (Date.now() - start < 5_000) {
    try {
      nonce = (await readFile(readyPath, "utf8")).trim();
      if (nonce) break;
    } catch {
      /* not held yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.match(nonce, /^[a-f0-9]{32}$/);
  assert.equal(JSON.parse(await readFile(lock, "utf8")).nonce, nonce);
  assert.equal(await releaseOwnedLock(lock, { pid: dead, nonce: "11".repeat(16) }), false);
  assert.equal(JSON.parse(await readFile(lock, "utf8")).nonce, nonce);
  const finished = await child;
  assert.equal(finished.code, 0, finished.err + finished.out);
  const store = await openSharedMemory(dir);
  assert.equal((await store.verify()).rows, 1);
  assert.equal((await store.verify()).ok, true);
  n++;
}

// After the lock is renamed aside, bytes that are no longer this token are put back.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-release-post-"));
  const lock = join(dir, ".write.lock");
  const token = { pid: process.pid, nonce: "aa".repeat(16) };
  const victim = { pid: process.pid, nonce: "cc".repeat(16) };
  await writeFile(lock, JSON.stringify(token));
  const swapped = await releaseOwnedLock(lock, token, {
    async afterReleaseRename(grave) {
      await writeFile(grave, JSON.stringify(victim));
    },
  });
  assert.equal(swapped, false);
  assert.equal(JSON.parse(await readFile(lock, "utf8")).nonce, victim.nonce);
  n++;
}

// 300 trials, 3 concurrent stealers, each trial seeded with a dead pid. Every acked row stays.
{
  const dead = deadPid();
  let lost = 0;
  let duplicateSeq = 0;
  for (let trial = 0; trial < STRESS_TRIALS; trial++) {
    const dir = await mkdtemp(join(tmpdir(), "rib067-x-"));
    await writeFile(join(dir, ".write.lock"), JSON.stringify({ pid: dead, nonce: "ee".repeat(16), at: Date.now() + 86_400_000 }));
    const results = await Promise.all(Array.from({ length: STRESS_WRITERS }, (_, i) => runWriter(dir, i)));
    const acked = [];
    for (const result of results) {
      assert.equal(result.code, 0, `trial ${trial} ${result.err} ${result.out}`);
      acked.push(JSON.parse(result.out));
    }
    const rows = (await readFile(join(dir, SHARED_MEMORY_FILE), "utf8")).trim().split("\n").map((line) => JSON.parse(line));
    const seqs = rows.map((row) => row.seq);
    for (const ack of acked) {
      const hits = rows.filter((row) => row.content === ack.content && row.seq === ack.seq);
      if (hits.length !== 1) lost += 1;
    }
    if (new Set(seqs).size !== seqs.length) duplicateSeq += seqs.length - new Set(seqs).size;
    assert.equal(rows.length, STRESS_WRITERS, `trial ${trial} rows ${rows.length}`);
    assert.equal(lost, 0, `trial ${trial}`);
    assert.deepEqual(seqs.slice().sort((left, right) => left - right), Array.from({ length: STRESS_WRITERS }, (_, i) => i + 1));
    assert.equal((await (await openSharedMemory(dir)).verify()).ok, true);
  }
  assert.equal(lost, 0);
  assert.equal(duplicateSeq, 0);
  n++;
}

// 200 trials, 8 writers, 20 writes each. No double owner, no lost row, no duplicate seq.
{
  const { readdir } = await import("node:fs/promises");
  const trials = 200;
  const writers = 8;
  const writes = 20;
  let doubleOwners = 0;
  let lost = 0;
  let duplicateSeq = 0;
  for (let trial = 0; trial < trials; trial++) {
    const dir = await mkdtemp(join(tmpdir(), "rib067-own-"));
    const results = await Promise.all(Array.from({ length: writers }, (_, i) => runWriter(
      dir,
      i,
      { RIB067_WRITES: String(writes), RIB067_DOUBLE_OWNER: "1" },
      `w${i}`,
      60_000,
    )));
    const acked = [];
    for (const result of results) {
      assert.equal(result.code, 0, `trial ${trial} ${result.err} ${result.out}`);
      const body = JSON.parse(result.out);
      assert.equal(body.ok, true, result.out);
      acked.push(...body.acks);
    }
    const names = await readdir(dir);
    if (names.includes(".double-owner-hit")) doubleOwners += 1;
    assert.equal(names.some((name) => name.startsWith(".write.lock.release.")), false, `trial ${trial} release graves`);
    const rows = (await readFile(join(dir, SHARED_MEMORY_FILE), "utf8")).trim().split("\n").map((line) => JSON.parse(line));
    const seqs = rows.map((row) => row.seq);
    for (const ack of acked) {
      const hits = rows.filter((row) => row.content === ack.content && row.seq === ack.seq);
      if (hits.length !== 1) lost += 1;
    }
    if (new Set(seqs).size !== seqs.length) duplicateSeq += seqs.length - new Set(seqs).size;
    assert.equal(rows.length, writers * writes, `trial ${trial} rows ${rows.length}`);
    assert.equal(doubleOwners, 0, `trial ${trial}`);
    assert.equal(lost, 0, `trial ${trial}`);
    assert.equal(duplicateSeq, 0, `trial ${trial}`);
  }
  assert.equal(doubleOwners, 0);
  assert.equal(lost, 0);
  assert.equal(duplicateSeq, 0);
  n++;
}

// Sixteen concurrent writers all land. The wait does not return MEM-STORE-BUSY.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-sixteen-"));
  const writers = 16;
  const results = await Promise.all(Array.from({ length: writers }, (_, i) => runWriter(dir, i, {}, `s${i}`, 30_000)));
  for (const result of results) {
    assert.equal(result.code, 0, result.err + result.out);
    assert.equal(JSON.parse(result.out).code, null);
  }
  const rows = (await readFile(join(dir, SHARED_MEMORY_FILE), "utf8")).trim().split("\n");
  assert.equal(rows.length, writers);
  n++;
}

// Deterministic steal gap: B pauses before the rename, A publishes slowly, C arrives in the gap.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-gap-"));
  await writeFile(join(dir, ".write.lock"), JSON.stringify({ pid: 999999, nonce: "dd".repeat(16), at: 1 }));
  const started = Date.now();
  const b = runWriter(dir, 1, { RIB067_PAUSE_STEAL_MS: "1500", RIB067_PAUSE_RESTORE_MS: "1500" }, "from-b");
  await pause(300);
  const a = runWriter(dir, 2, { RIB067_PAUSE_PUBLISH_MS: "3000" }, "from-a");
  await pause(1700);
  const c = runWriter(dir, 3, {}, "from-c");
  const results = await Promise.all([b, a, c]);
  assert.ok(Date.now() - started < 20_000);
  const rows = (await readFile(join(dir, SHARED_MEMORY_FILE), "utf8")).trim().split("\n").map((line) => JSON.parse(line));
  const acked = results.filter((result) => result.code === 0).map((result) => JSON.parse(result.out));
  for (const ack of acked) {
    assert.equal(rows.filter((row) => row.content === ack.content && row.seq === ack.seq).length, 1, JSON.stringify({ ack, rows: rows.map((row) => row.seq), results }));
  }
  assert.equal(new Set(rows.map((row) => row.seq)).size, rows.length);
  assert.equal((await (await openSharedMemory(dir)).verify()).ok, true, JSON.stringify(rows));
  assert.equal(acked.length, 3, results.map((result) => result.out + result.err).join("\n"));
  n++;
}

// Same row count, different tip hash. A seq-only tip check would overwrite the replacement.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const store = await openSharedMemory(dir);
  await store.write({ key: "note", content: "from-a", writer_agent_id: "agent-a", written_at: A });
  const hooked = await openSharedMemory(dir, {
    async beforePublish() {
      const file = join(dir, SHARED_MEMORY_FILE);
      const prev = JSON.parse((await readFile(file, "utf8")).trim());
      const replaced = rehash({ ...prev, content: "replaced", content_hash: sha("replaced") });
      await writeFile(file, `${JSON.stringify(replaced)}\n`);
    },
  });
  const second = await hooked.write({ key: "note", content: "from-b", writer_agent_id: "agent-b", written_at: B });
  assert.equal(second.ok, true, JSON.stringify(second));
  const text = await readFile(join(dir, SHARED_MEMORY_FILE), "utf8");
  assert.match(text, /replaced/);
  assert.match(text, /from-b/);
  assert.equal((await store.verify()).rows, 2);
  n++;
}

// Extra field and a wrong names_only flag fail verify on their own.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const store = await openSharedMemory(dir);
  const first = await store.write({ key: "note", content: "from-a", writer_agent_id: "agent-a", written_at: A });
  const bodyKeys = ["ack_clock", "content", "content_hash", "key", "kind", "names_only", "prev_hash", "resolved", "rib", "rib_scope", "seq", "spec", "supersedes", "writer_agent_id", "written_at"];
  const body = {};
  for (const key of bodyKeys) body[key] = first.row[key];
  const hash = createHash("sha256").update(canonicalize(body), "utf8").digest("hex");
  const extra = { ...body, extra: true, hash };
  assert.ok(verifyRows([extra]).failures.some((item) => item.code === "MEM-FIELD-EXTRA"));
  const named = rehash({ ...first.row, names_only: true });
  assert.ok(verifyRows([named]).failures.some((item) => item.code === "MEM-NAMES"));
  n++;
}

// Release checks: pid, nonce, the pre-rename check, and the post-rename check.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const lock = join(dir, ".write.lock");
  const token = { pid: process.pid, nonce: "aa".repeat(16) };
  await writeFile(lock, JSON.stringify(token));
  assert.equal(await releaseOwnedLock(lock, { pid: process.pid, nonce: "bb".repeat(16) }), false);
  assert.equal(JSON.parse(await readFile(lock, "utf8")).nonce, token.nonce);
  assert.equal(await releaseOwnedLock(lock, { pid: deadPid(), nonce: token.nonce }), false);
  assert.equal(JSON.parse(await readFile(lock, "utf8")).nonce, token.nonce);
  let releaseRenames = 0;
  assert.equal(await releaseOwnedLock(lock, { pid: process.pid, nonce: "ee".repeat(16) }, {
    beforeReleaseRename() { releaseRenames += 1; },
  }), false);
  assert.equal(releaseRenames, 0);
  const victim = { pid: process.pid, nonce: "cc".repeat(16) };
  const swapped = await releaseOwnedLock(lock, token, {
    async beforeReleaseRename() {
      await writeFile(lock, JSON.stringify(victim));
    },
  });
  assert.equal(swapped, false);
  assert.equal(JSON.parse(await readFile(lock, "utf8")).nonce, victim.nonce);
  n++;
}

// A live token swapped in after the stale judgement is put back, not taken.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const liveNonce = "ff".repeat(16);
  const store = await openSharedMemory(dir, {
    hooks: {
      movedLive: 0,
      async afterStealRecheck() {
        const live = { pid: process.pid, nonce: liveNonce, at: Date.now() };
        await writeFile(join(dir, `.write.owner.${liveNonce}`), JSON.stringify(live));
        await writeFile(join(dir, ".write.lock"), JSON.stringify(live));
      },
      async beforeTakeoverRename() {
        const current = JSON.parse(await readFile(join(dir, ".write.lock"), "utf8"));
        if (current.nonce === liveNonce) throw new Error("takeover moved a live lock");
      },
    },
  });
  await writeFile(join(dir, ".write.lock"), JSON.stringify({ pid: deadPid(), nonce: "11".repeat(16), at: 1 }));
  const blocked = await store.write({ key: "note", content: "nope", writer_agent_id: "agent-a", written_at: A });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, "MEM-STORE-BUSY");
  assert.equal(JSON.parse(await readFile(join(dir, ".write.lock"), "utf8")).nonce, liveNonce);
  n++;
}

// A dangling symlink lock is refused without a spin.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const { symlink } = await import("node:fs/promises");
  await symlink(join(dir, "absent-lock-target"), join(dir, ".write.lock"));
  const store = await openSharedMemory(dir);
  const started = Date.now();
  const refused = await store.write({ key: "note", content: "nope", writer_agent_id: "agent-a", written_at: A });
  assert.equal(refused.code, "MEM-LOCK-SYMLINK");
  assert.ok(Date.now() - started < 1000);
  n++;
}

// A dead owner file and a dead seq claim are removed on the next acquire.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const dead = deadPid();
  const nonce = "ab".repeat(16);
  await writeFile(join(dir, `.write.owner.${nonce}`), JSON.stringify({ pid: dead, nonce }));
  await writeFile(join(dir, ".write.seq.9"), JSON.stringify({ pid: dead, nonce, seq: 9 }));
  const store = await openSharedMemory(dir);
  assert.equal((await store.write({ key: "note", content: "from-a", writer_agent_id: "agent-a", written_at: A })).ok, true);
  const { access, constants } = await import("node:fs/promises");
  await assert.rejects(access(join(dir, `.write.owner.${nonce}`), constants.F_OK));
  await assert.rejects(access(join(dir, ".write.seq.9"), constants.F_OK));
  n++;
}

// Same process writes, pauses inside the steal/restore window, then writes again. Nothing stays wedged.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-zombie-"));
  await writeFile(join(dir, ".write.lock"), JSON.stringify({ pid: 999999, nonce: "99".repeat(16), at: 1 }));
  let twiceOut = "";
  let twiceErr = "";
  const twice = spawn(process.execPath, [scriptPath, "--writer-twice", dir], { stdio: ["ignore", "pipe", "pipe"] });
  twice.stdout.on("data", (chunk) => { twiceOut += chunk; });
  twice.stderr.on("data", (chunk) => { twiceErr += chunk; });
  const twiceDone = new Promise((resolve) => twice.on("exit", resolve));
  const b = runWriter(dir, 1, { RIB067_PAUSE_STEAL_MS: "800", RIB067_PAUSE_RESTORE_MS: "1500" }, "zb");
  await pause(3200);
  const c = runWriter(dir, 3, {}, "zc");
  const [bResult, cResult, twiceCode] = await Promise.all([b, c, twiceDone]);
  assert.equal(twiceCode, 0, twiceErr + twiceOut);
  assert.equal(bResult.code, 0, bResult.err + bResult.out);
  assert.equal(cResult.code, 0, cResult.err + cResult.out);
  const text = await readFile(join(dir, SHARED_MEMORY_FILE), "utf8");
  assert.match(text, /za1/);
  assert.match(text, /za2/);
  assert.match(text, /zb/);
  assert.match(text, /zc/);
  assert.equal((await (await openSharedMemory(dir)).verify()).ok, true);
  n++;
}

// An empty seq claim left by a crash is reclaimed after the bound, and a write still lands.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const { utimes } = await import("node:fs/promises");
  const claim = join(dir, ".write.seq.1");
  await writeFile(claim, "");
  const old = new Date(Date.now() - STALE_CLAIM_PIN_MS);
  await utimes(claim, old, old);
  const store = await openSharedMemory(dir);
  const wrote = await store.write({ key: "note", content: "after-empty-claim", writer_agent_id: "agent-a", written_at: A });
  assert.equal(wrote.ok, true, JSON.stringify(wrote));
  assert.equal(wrote.row.seq, 1);
  n++;
}

// An empty claim planted after cleanup is reclaimed from the pinned age. The next write is not wedged.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-stale-pin-"));
  const { utimes } = await import("node:fs/promises");
  const store = await openSharedMemory(dir, {
    hooks: {
      async hold() {
        const claim = join(dir, ".write.seq.1");
        await writeFile(claim, "");
        const old = new Date(Date.now() - STALE_CLAIM_PIN_MS);
        await utimes(claim, old, old);
      },
    },
  });
  const wrote = await store.write({ key: "note", content: "after-pinned-stale", writer_agent_id: "agent-a", written_at: A });
  assert.equal(wrote.ok, true, JSON.stringify(wrote));
  assert.equal(wrote.row.seq, 1);
  n++;
}

// Release during restore must not put the released token back.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const nonce = "aa".repeat(16);
  const token = { pid: process.pid, nonce, at: Date.now() };
  const grave = join(dir, "grave");
  const lock = join(dir, ".write.lock");
  await writeFile(join(dir, `.write.owner.${nonce}`), JSON.stringify(token));
  await writeFile(grave, JSON.stringify(token));
  const restored = await restoreDisplaced(dir, grave, lock, {
    async beforeRestore() {
      await writeFile(join(dir, `.write.released.${nonce}`), JSON.stringify({ pid: process.pid, nonce }));
      await unlink(join(dir, `.write.owner.${nonce}`));
    },
  });
  assert.equal(restored, false);
  let lockNonce = null;
  try {
    lockNonce = JSON.parse(await readFile(lock, "utf8")).nonce;
  } catch {
    lockNonce = null;
  }
  assert.notEqual(lockNonce, nonce);
  const store = await openSharedMemory(dir);
  const wrote = await store.write({ key: "note", content: "after-release-race", writer_agent_id: "agent-a", written_at: A });
  assert.equal(wrote.ok, true, JSON.stringify(wrote));
  n++;
}

// A kill -9 leftover (dead lock, empty claim, released marker) does not block the next write.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const { utimes, readdir } = await import("node:fs/promises");
  const dead = deadPid();
  const nonce = "ab".repeat(16);
  await writeFile(join(dir, ".write.lock"), JSON.stringify({ pid: dead, nonce, at: 1 }));
  await writeFile(join(dir, `.write.owner.${nonce}`), JSON.stringify({ pid: dead, nonce }));
  await writeFile(join(dir, `.write.released.${"cd".repeat(16)}`), JSON.stringify({ pid: dead, nonce: "cd".repeat(16) }));
  const claim = join(dir, ".write.seq.1");
  await writeFile(claim, "");
  const old = new Date(Date.now() - STALE_CLAIM_PIN_MS);
  await utimes(claim, old, old);
  const store = await openSharedMemory(dir);
  const wrote = await store.write({ key: "note", content: "after-kill", writer_agent_id: "agent-a", written_at: A });
  assert.equal(wrote.ok, true, JSON.stringify(wrote));
  const again = await store.write({ key: "note", content: "after-kill-2", writer_agent_id: "agent-b", written_at: B });
  assert.equal(again.ok, true, JSON.stringify(again));
  const names = await readdir(dir);
  assert.equal(names.includes(`.write.released.${"cd".repeat(16)}`), false);
  assert.ok(names.filter((name) => name.startsWith(".write.released.")).length <= 1);
  assert.equal(names.some((name) => name.startsWith(".write.seq.")), false);
  n++;
}

// A live holder's claim that is not the current lock is reclaimed after the bound.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-live-owner-claim-"));
  const { utimes } = await import("node:fs/promises");
  const nonce = "ee".repeat(16);
  const token = { pid: process.pid, nonce, seq: 1, at: 1 };
  const claim = join(dir, ".write.seq.1");
  await writeFile(join(dir, `.write.owner.${nonce}`), JSON.stringify({ pid: process.pid, nonce }));
  await writeFile(claim, JSON.stringify(token));
  const old = new Date(Date.now() - STALE_CLAIM_PIN_MS);
  await utimes(claim, old, old);
  const store = await openSharedMemory(dir);
  const wrote = await store.write({ key: "note", content: "past-owner-claim", writer_agent_id: "agent-a", written_at: A });
  assert.equal(wrote.ok, true, JSON.stringify(wrote));
  assert.equal(wrote.row.seq, 1);
  n++;
}

// A zombie becomes a holder again after the steal ticket. The rename must not run.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-owned-recheck-"));
  const nonce = "ab".repeat(16);
  const token = { pid: process.pid, nonce, at: Date.now() };
  let renamed = false;
  const store = await openSharedMemory(dir, {
    hooks: {
      async beforeOwnedRecheck() {
        await writeFile(join(dir, `.write.owner.${nonce}`), JSON.stringify(token));
      },
      beforeTakeoverRename() {
        renamed = true;
        throw new Error("renamed a live holder");
      },
    },
  });
  await writeFile(join(dir, ".write.lock"), JSON.stringify(token));
  const blocked = await store.write({ key: "note", content: "nope", writer_agent_id: "agent-a", written_at: A });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, "MEM-STORE-BUSY");
  assert.equal(renamed, false);
  assert.equal(JSON.parse(await readFile(join(dir, ".write.lock"), "utf8")).nonce, nonce);
  n++;
}

// A live pid's stale claim, with no owner file, does not block the writer.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const { utimes } = await import("node:fs/promises");
  const claim = join(dir, ".write.seq.1");
  await writeFile(claim, JSON.stringify({ pid: process.pid, nonce: "ee".repeat(16), seq: 1, at: 1 }));
  const old = new Date(Date.now() - STALE_CLAIM_PIN_MS);
  await utimes(claim, old, old);
  const store = await openSharedMemory(dir);
  const wrote = await store.write({ key: "note", content: "past-live-claim", writer_agent_id: "agent-a", written_at: A });
  assert.equal(wrote.ok, true, JSON.stringify(wrote));
  assert.equal(wrote.row.seq, 1);
  n++;
}

// A throw after the seq claim drops the claim. The next write is not wedged.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const { readdir } = await import("node:fs/promises");
  let calls = 0;
  const store = await openSharedMemory(dir, {
    async beforePublish() {
      calls += 1;
      if (calls === 1) throw new Error("after-claim");
    },
  });
  await assert.rejects(
    () => store.write({ key: "note", content: "boom", writer_agent_id: "agent-a", written_at: A }),
    /after-claim/,
  );
  const names = await readdir(dir);
  assert.equal(names.some((name) => name.startsWith(".write.seq.")), false);
  const wrote = await store.write({ key: "note", content: "after-throw", writer_agent_id: "agent-a", written_at: A });
  assert.equal(wrote.ok, true, JSON.stringify(wrote));
  assert.equal(wrote.row.seq, 1);
  n++;
}

// Release in the window after the ownership check and before the link must not stick.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const nonce = "aa".repeat(16);
  const token = { pid: process.pid, nonce, at: Date.now() };
  const grave = join(dir, "grave");
  const lock = join(dir, ".write.lock");
  await writeFile(join(dir, `.write.owner.${nonce}`), JSON.stringify(token));
  await writeFile(grave, JSON.stringify(token));
  const restored = await restoreDisplaced(dir, grave, lock, {
    async beforeRestoreLink() {
      await writeFile(join(dir, `.write.released.${nonce}`), JSON.stringify({ pid: process.pid, nonce }));
      await unlink(join(dir, `.write.owner.${nonce}`));
    },
  });
  assert.equal(restored, false);
  let lockNonce = null;
  try {
    lockNonce = JSON.parse(await readFile(lock, "utf8")).nonce;
  } catch {
    lockNonce = null;
  }
  assert.notEqual(lockNonce, nonce);
  const store = await openSharedMemory(dir);
  const wrote = await store.write({ key: "note", content: "after-link-race", writer_agent_id: "agent-a", written_at: A });
  assert.equal(wrote.ok, true, JSON.stringify(wrote));
  n++;
}

// A lock that changed after the link is left alone.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const nonce = "aa".repeat(16);
  const token = { pid: process.pid, nonce, at: Date.now() };
  const otherNonce = "bb".repeat(16);
  const other = { pid: process.pid, nonce: otherNonce, at: Date.now() };
  const grave = join(dir, "grave");
  const lock = join(dir, ".write.lock");
  await writeFile(join(dir, `.write.owner.${nonce}`), JSON.stringify(token));
  await writeFile(grave, JSON.stringify(token));
  const restored = await restoreDisplaced(dir, grave, lock, {
    async afterRestoreLink() {
      await writeFile(join(dir, `.write.owner.${otherNonce}`), JSON.stringify(other));
      await writeFile(lock, JSON.stringify(other));
    },
  });
  assert.equal(restored, false);
  assert.equal(JSON.parse(await readFile(lock, "utf8")).nonce, otherNonce);
  n++;
}

// A released marker does not let another writer rename a live holder's lock.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-released-live-"));
  const nonce = "dd".repeat(16);
  const token = { pid: process.pid, nonce, at: Date.now() };
  await writeFile(join(dir, `.write.owner.${nonce}`), JSON.stringify(token));
  await writeFile(join(dir, ".write.lock"), JSON.stringify(token));
  await writeFile(join(dir, `.write.released.${nonce}`), JSON.stringify({ pid: process.pid, nonce }));
  const child = spawn(process.execPath, [scriptPath, "--writer", dir, "k0", "nope", "agent-0", A], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  await pause(800);
  assert.equal(JSON.parse(await readFile(join(dir, ".write.lock"), "utf8")).nonce, nonce);
  child.kill("SIGKILL");
  n++;
}

// A live pid with no owner file is not a holder.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-zombie-lock-"));
  const nonce = "cc".repeat(16);
  await writeFile(join(dir, ".write.lock"), JSON.stringify({ pid: process.pid, nonce, at: Date.now() + 86_400_000 }));
  const store = await openSharedMemory(dir);
  const started = Date.now();
  const wrote = await store.write({ key: "note", content: "zombie-lock", writer_agent_id: "agent-a", written_at: A });
  assert.equal(wrote.ok, true, JSON.stringify(wrote));
  assert.ok(Date.now() - started < 2000);
  n++;
}

// An unreaped kill -9 zombie is not a holder, so the next write does not wait out the lock.
{
  const py = spawn("python3", ["-c", [
    "import os, time, signal, sys",
    "pid = os.fork()",
    "if pid == 0:",
    "    time.sleep(60)",
    "    os._exit(0)",
    "os.kill(pid, signal.SIGKILL)",
    "sys.stdout.write(str(pid) + '\\n')",
    "sys.stdout.flush()",
    "time.sleep(60)",
  ].join("\n")], { stdio: ["ignore", "pipe", "pipe"] });
  let zombiePid = "";
  const line = await new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("zombie pid was not reported")), 5_000);
    py.stdout.on("data", (chunk) => {
      buf += chunk;
      if (buf.includes("\n")) {
        clearTimeout(timer);
        resolve(buf);
      }
    });
    py.on("exit", (code) => {
      if (!buf.includes("\n")) {
        clearTimeout(timer);
        reject(new Error(`zombie parent exited ${code}`));
      }
    });
  });
  zombiePid = Number(line.trim());
  const state = await waitProcState(zombiePid, "Z", 2_000);
  assert.equal(state, "Z");
  const dir = await mkdtemp(join(tmpdir(), "rib067-defunct-"));
  const nonce = "de".repeat(16);
  const token = { pid: zombiePid, nonce, at: 1 };
  await writeFile(join(dir, `.write.owner.${nonce}`), JSON.stringify(token));
  await writeFile(join(dir, ".write.lock"), JSON.stringify(token));
  const store = await openSharedMemory(dir);
  const started = Date.now();
  const wrote = await store.write({ key: "note", content: "after-defunct", writer_agent_id: "agent-a", written_at: A });
  assert.equal(wrote.ok, true, JSON.stringify(wrote));
  assert.ok(Date.now() - started < 2000, `defunct wait ${Date.now() - started}`);
  py.kill("SIGKILL");
  n++;
}

// A recycled pid is not the holder when the start time differs, so the next write does not wait out the lock.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-recycled-pid-"));
  const stat = readFileSync("/proc/self/stat", "utf8");
  const starttime = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19]);
  assert.equal(Number.isFinite(starttime), true);
  const nonce = "a1".repeat(16);
  const token = { pid: process.pid, nonce, started: starttime + 1, at: Date.now() };
  await writeFile(join(dir, `.write.owner.${nonce}`), JSON.stringify(token));
  await writeFile(join(dir, ".write.lock"), JSON.stringify(token));
  const store = await openSharedMemory(dir);
  const started = Date.now();
  const wrote = await store.write({ key: "note", content: "recycled-pid", writer_agent_id: "agent-a", written_at: A });
  assert.equal(wrote.ok, true, JSON.stringify(wrote));
  assert.ok(Date.now() - started < 2000, `recycled wait ${Date.now() - started}`);
  n++;
}

// A finished release writes the released marker.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-released-marker-"));
  const { readdir } = await import("node:fs/promises");
  const store = await openSharedMemory(dir);
  const wrote = await store.write({ key: "note", content: "marked", writer_agent_id: "agent-a", written_at: A });
  assert.equal(wrote.ok, true, JSON.stringify(wrote));
  const names = await readdir(dir);
  const markers = names.filter((name) => name.startsWith(".write.released."));
  assert.equal(markers.length, 1, names.join(","));
  const marker = JSON.parse(await readFile(join(dir, markers[0]), "utf8"));
  assert.equal(marker.pid, process.pid);
  assert.equal(markers[0], `.write.released.${marker.nonce}`);
  n++;
}

// Release does not publish the marker while the owner is still inside, so a second writer cannot take the lock.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-release-window-"));
  const c = runWriter(dir, 0, { RIB067_HOLD_MS: "50", RIB067_PAUSE_RELEASE_MS: "1100" }, "from-c", 20_000);
  await pause(312);
  const d = runWriter(dir, 1, {}, "from-d", 20_000);
  const [cResult, dResult] = await Promise.all([c, d]);
  assert.equal(cResult.code, 0, cResult.err + cResult.out);
  assert.equal(dResult.code, 0, dResult.err + dResult.out);
  const check = JSON.parse(await readFile(join(dir, ".release-check"), "utf8"));
  assert.equal(check.same, true, JSON.stringify(check));
  assert.equal(check.markerDuring, false, JSON.stringify(check));
  const cAck = JSON.parse(cResult.out);
  const dAck = JSON.parse(dResult.out);
  assert.equal(cAck.code, null);
  assert.ok(dAck.seq > cAck.seq);
  const rows = (await readFile(join(dir, SHARED_MEMORY_FILE), "utf8")).trim().split("\n");
  assert.equal(rows.length, 2);
  n++;
}

// Takeover of a dead lock holds the exclusive steal file before the rename.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-steal-"));
  const { lstat } = await import("node:fs/promises");
  let sawTicket = false;
  const store = await openSharedMemory(dir, {
    hooks: {
      async beforeTakeoverRename() {
        const info = await lstat(join(dir, ".write.steal"));
        sawTicket = info.isFile();
      },
    },
  });
  await writeFile(join(dir, ".write.lock"), JSON.stringify({ pid: deadPid(), nonce: "11".repeat(16), at: 1 }));
  const wrote = await store.write({ key: "note", content: "stole", writer_agent_id: "agent-a", written_at: A });
  assert.equal(wrote.ok, true, JSON.stringify(wrote));
  assert.equal(sawTicket, true);
  n++;
}

// Each verify refusal stands on its own when that one check is the one that fails.
{
  const dir = await mkdtemp(join(tmpdir(), "rib067-"));
  const store = await openSharedMemory(dir);
  const first = await store.write({ key: "note", content: "from-a", writer_agent_id: "agent-a", written_at: A });
  assert.equal(first.ok, true);
  const row = first.row;
  const expectCode = (mutated, code) => {
    assert.ok(verifyRows([mutated]).failures.some((item) => item.code === code), code);
  };
  for (const [key, value, code] of [
    ["spec", "nope", "MEM-SPEC"],
    ["rib", "nope", "MEM-RIB"],
    ["rib_scope", "nope", "MEM-SCOPE"],
    ["kind", "nope", "MEM-KIND"],
    ["ack_clock", true, "MEM-SCOPE"],
    ["resolved", true, "MEM-RESOLVED"],
    ["key", "BAD KEY", "MEM-KEY-REFUSED"],
    ["writer_agent_id", "Bad Agent", "MEM-AGENT-REFUSED"],
    ["written_at", "2026-02-30T00:00:00.000Z", "MEM-TIME-REFUSED"],
    ["content", 1, "MEM-CONTENT-REFUSED"],
    ["content_hash", "zz", "MEM-CONTENT-HASH"],
  ]) {
    expectCode(rehash({ ...row, [key]: value }), code);
  }
  expectCode(rehash({ ...row, content: 1, content_hash: "zz" }), "MEM-CONTENT-HASH");
  const dropped = { ...row };
  delete dropped.resolved;
  expectCode(rehash(dropped), "MEM-FIELD-MISSING");
  const follow = rehash({
    ...row,
    seq: 2,
    prev_hash: row.hash,
    content: "from-b",
    content_hash: sha("from-b"),
    written_at: B,
    writer_agent_id: "agent-b",
    supersedes: null,
  });
  assert.ok(verifyRows([row, follow]).failures.some((item) => item.code === "MEM-SUPERSEDE-MISSING"));
  const badShape = rehash({ ...follow, supersedes: "nope" });
  assert.ok(verifyRows([row, badShape]).failures.some((item) => item.code === "MEM-SUPERSEDE-MISSING"));
  const forged = { ...row, hash: "ab".repeat(32) };
  assert.ok(verifyRows([forged]).failures.some((item) => item.code === "MEM-HASH-MISMATCH"));
  n++;
}

assert.equal(SHARED_MEMORY_LIVE, false);
assert.equal(PUBLIC_MCP_TOOLS.length, 37);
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
assert.match(paper, /A live holder is not renamed aside/);
assert.match(paper, /The marker is not visible while the owner is still inside/);
assert.match(paper, /Sixteen concurrent writers of one write each finish inside that wait/);
assert.match(paper, /when the pid is defunct/);
assert.match(schema, /Release removes the lock before it records the nonce/);
assert.match(paper, /After the link, the lock bytes are read again/);
assert.match(paper, /the claim is dropped before the lock is released/);
assert.match(schema, /drops that claim if publish throws/);
assert.match(paper, /`tools\/list` is 37/);
assert.match(schema, /read again immediately before a rename/);
assert.match(paper, /recycled pid/);
const abandonedSrc = src.slice(src.indexOf("function lockAbandoned"), src.indexOf("function tokenMatches"));
assert.equal(/Date\.now|LOCK_MAX|mtime/.test(abandonedSrc), false);
assert.match(abandonedSrc, /pidAlive/);
const releaseSrc = src.slice(src.indexOf("export async function releaseOwnedLock"), src.indexOf("async function withFileLock"));
assert.equal(/unlink\(lockPath\)/.test(releaseSrc), false);
assert.match(releaseSrc, /rename\(/);
const acquireSrc = src.slice(src.indexOf("async function acquireLock"), src.indexOf("export async function releaseOwnedLock"));
assert.equal(/unlink\(lockPath\)/.test(acquireSrc), false);
assert.match(acquireSrc, /rename\(lockPath/);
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

console.log(`verify-rib-067-memory: ${n} checks ok; test:suite scripts ${suite.length}; stress ${STRESS_TRIALS} trials x ${STRESS_WRITERS} stealers; lost 0; duplicate seq 0; double-owner 200 trials x 8 writers x 20 writes; double owners 0; lost 0; duplicate seq 0; hash-linked; tamper-evident; live false`);
