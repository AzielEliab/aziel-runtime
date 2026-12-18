/**
 * AZRT-SHARED-MEMORY-1.0 — RIB-067 shared local memory write receipts.
 *
 * Several agents share one local file. Each write appends a hash-linked,
 * tamper-evident receipt. writer_agent_id and written_at are caller-asserted.
 * They are not authenticated. The row also carries the content hash and the
 * previous row hash. An update appends a new row that names the row it
 * supersedes. The prior row stays in the file.
 *
 * Do not store secrets in this file. There is no size cap on the file, and
 * each write rewrites the whole file. One content string is refused past
 * CONTENT_CAP characters.
 *
 * verify detects a mid-chain edit, delete, or reorder. It does not detect
 * tail truncation, an emptied file, or a full-chain rewrite unless the tip
 * hash is anchored elsewhere.
 *
 * The store lock is pid + nonce + start time. A live holder is not renamed
 * aside: the pid and start time are read again immediately before any rename,
 * and the renamed bytes must be the dead token that was judged. A defunct pid
 * is not a holder. A pid with no owner file is not a holder. A released marker
 * is written only after the lock is removed, so a stealer does not see it
 * while the owner is still inside. Otherwise the file is put back only when a
 * re-read of the lock is still that token and the owner still holds it.
 * Release removes the lock only when pid and nonce still match, then records
 * the nonce. Publish re-reads this writer's token, claims seq N by linking a
 * temp file, and drops that claim if publish throws or rolls back. The data
 * file is renamed only if that claim and the tip still match.
 *
 * A recycled pid on this machine is not the old holder when the start time
 * differs. The same pid number in another pid namespace, where this process
 * cannot read that start time, can still look alive or dead for the wrong
 * process. That limit is not closed here.
 *
 * This is not the ack-clock use of the label RIB-067 (AZRT-ACK-CLOCK-1.0).
 * Status stays off (live: false). No network. No hosted database.
 * Cap-7 is not ICANN. Paid satellite stays HELD.
 *
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { link, lstat, mkdir, readdir, readFile, realpath, rename, unlink, writeFile } from "node:fs/promises";
import { userInfo } from "node:os";
import { dirname, join } from "node:path";
import { canonicalize } from "./session-core.js";

export const SHARED_MEMORY_SPEC = "AZRT-SHARED-MEMORY-1.0";
export const SHARED_MEMORY_RIB = "RIB-067";
export const SHARED_MEMORY_SCOPE = "shared-memory-write-receipt";
export const SHARED_MEMORY_KIND = "aziel-runtime.shared-memory";
export const SHARED_MEMORY_FILE = "memory.jsonl";
export const GENESIS_PREV = "0".repeat(64);
export const SHARED_MEMORY_LIVE = false;
export const CONTENT_CAP = 65536;
/**
 * How long a writer waits for a live holder before MEM-STORE-BUSY.
 * Age does not abandon a lock. Sixteen concurrent writers of one write each
 * finish inside this wait. A longer queue can still return MEM-STORE-BUSY.
 */
export const LOCK_WAIT_MS = 8_000;
/** Empty, garbage, or non-owner seq claims older than this are reclaimed. */
export const CLAIM_STALE_MS = 1_000;

const AGENT_RE = /^[a-z0-9][a-z0-9._-]{0,79}$/;
const KEY_RE = /^[a-z0-9][a-z0-9._:-]{0,127}$/;
const HEX64 = /^[a-f0-9]{64}$/;
const SUPERSEDES_RE = /^supersedes:[a-f0-9]{64}$/;
const BODY_KEYS = Object.freeze([
  "ack_clock",
  "content",
  "content_hash",
  "key",
  "kind",
  "names_only",
  "prev_hash",
  "resolved",
  "rib",
  "rib_scope",
  "seq",
  "spec",
  "supersedes",
  "writer_agent_id",
  "written_at",
]);

const tails = new Map();

function sha256Hex(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function envelope() {
  return {
    spec: SHARED_MEMORY_SPEC,
    rib: SHARED_MEMORY_RIB,
    rib_scope: SHARED_MEMORY_SCOPE,
    ack_clock: false,
    kind: SHARED_MEMORY_KIND,
    live: SHARED_MEMORY_LIVE,
    hash_linked: true,
    tamper_evident: true,
    cloud: false,
    local: true,
    cap7_is_icann: false,
    paid_sat: "HELD",
    names_resolved: false,
  };
}

function refuse(code, message) {
  return { ok: false, code, message, written: false, ...envelope() };
}

function offlineAccountNames() {
  const names = new Set();
  const add = (value) => {
    if (typeof value !== "string") return;
    const text = value.trim().toLowerCase();
    if (text) names.add(text);
  };
  try {
    add(userInfo().username);
  } catch {
    /* no local account name */
  }
  add(process.env.USER);
  add(process.env.LOGNAME);
  add(process.env.USERNAME);
  return names;
}

function namesOnly(key) {
  const text = String(key).toLowerCase();
  return text.includes("cap-7") || text.includes("cap7") || text.includes(".aziel");
}

function normalizeTime(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?Z$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const ms = Number((match[7] || "").padEnd(3, "0") || "0");
  if (month < 1 || month > 12 || hour > 23 || minute > 59 || second > 59 || ms > 999) return null;
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second, ms));
  if (Number.isNaN(date.getTime())) return null;
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  if (date.getUTCHours() !== hour || date.getUTCMinutes() !== minute || date.getUTCSeconds() !== second) return null;
  if (date.getTime() === 0 || date.getTime() > Date.now()) return null;
  return date.toISOString();
}

function bodyOf(row) {
  const body = {};
  for (const key of BODY_KEYS) body[key] = row[key];
  return body;
}

function rowHash(body) {
  return sha256Hex(canonicalize(body));
}

function queue(key, fn) {
  const prev = tails.get(key) || Promise.resolve();
  const run = prev.then(fn, fn);
  tails.set(key, run.then(() => undefined, () => undefined));
  return run;
}

function procFields(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return null;
  let text;
  try {
    text = readFileSync(`/proc/${pid}/stat`, "utf8");
  } catch {
    return null;
  }
  const end = text.lastIndexOf(")");
  if (end < 0) return null;
  const parts = text.slice(end + 2).split(" ");
  const starttime = Number(parts[19]);
  return { state: parts[0] || "", starttime: Number.isFinite(starttime) ? starttime : null };
}

const SELF_PROC = procFields(process.pid);
const SELF_START = SELF_PROC && SELF_PROC.starttime != null ? SELF_PROC.starttime : null;

function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  const info = procFields(pid);
  if (info && (info.state === "Z" || info.state === "X")) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === "EPERM";
  }
}

function sameStart(record) {
  if (!record || typeof record.started !== "number") return true;
  const info = procFields(record.pid);
  if (!info || info.starttime == null) return true;
  return info.starttime === record.started;
}

/** Dead pid, defunct pid, or a record that is not a pid. A live pid is never abandoned. `at` is ignored. */
function lockAbandoned(record) {
  if (!record || record.malformed === true) return true;
  if (!Number.isInteger(record.pid) || record.pid <= 0) return true;
  if (!sameStart(record)) return true;
  return !pidAlive(record.pid);
}

function tokenMatches(record, token) {
  return !!record && record.malformed !== true && record.pid === token.pid && record.nonce === token.nonce && typeof token.nonce === "string";
}

async function readToken(lockPath) {
  let text;
  try {
    text = await readFile(lockPath, "utf8");
  } catch (err) {
    if (err.code === "ENOENT") return null;
    return { malformed: true };
  }
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { malformed: true };
    return parsed;
  } catch {
    return { malformed: true };
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sameIdentity(left, right) {
  if (!left || !right || left.malformed === true || right.malformed === true) return false;
  return left.pid === right.pid && left.nonce === right.nonce;
}

async function pathKind(path) {
  try {
    const info = await lstat(path);
    if (info.isSymbolicLink()) return "symlink";
    if (info.isFile()) return "file";
    return "other";
  } catch (err) {
    if (err.code === "ENOENT") return "missing";
    throw err;
  }
}

function releasedPath(dir, nonce) {
  return join(dir, `.write.released.${nonce}`);
}

function ownerPath(dir, nonce) {
  return join(dir, `.write.owner.${nonce}`);
}

async function nonceReleased(dir, nonce) {
  if (typeof nonce !== "string" || !nonce) return false;
  try {
    await lstat(releasedPath(dir, nonce));
    return true;
  } catch (err) {
    if (err.code === "ENOENT") return false;
    throw err;
  }
}

/** A live pid with a matching start time and its owner file. A released marker does not make this false. */
async function holderAlive(dir, record) {
  if (!record || record.malformed === true) return false;
  if (!Number.isInteger(record.pid) || record.pid <= 0 || !pidAlive(record.pid)) return false;
  if (!sameStart(record)) return false;
  if (typeof record.nonce !== "string") return false;
  const owner = await readToken(ownerPath(dir, record.nonce));
  return tokenMatches(owner, record);
}

async function holdEnded(dir, record) {
  if (!record || record.malformed === true || typeof record.nonce !== "string") return true;
  if (await nonceReleased(dir, record.nonce)) return true;
  return !(await holderAlive(dir, record));
}

async function undoLinked(lockPath, grave, moved) {
  const undo = `${grave}.undo`;
  try {
    await rename(lockPath, undo);
  } catch (err) {
    if (err.code === "ENOENT") return;
    throw err;
  }
  const undone = await readToken(undo);
  if (sameIdentity(undone, moved)) {
    await unlink(undo).catch(() => {});
    return;
  }
  try {
    await link(undo, lockPath);
    await unlink(undo).catch(() => {});
  } catch (err) {
    if (err.code !== "EEXIST") throw err;
  }
}

/** Put a displaced lock back only when that owner still holds it. A released nonce is never restored. */
export async function restoreDisplaced(dir, grave, lockPath, hooks) {
  const moved = await readToken(grave);
  if (await holdEnded(dir, moved)) {
    await unlink(grave).catch(() => {});
    return false;
  }
  if (hooks && typeof hooks.beforeRestore === "function") await hooks.beforeRestore();
  if (await holdEnded(dir, moved)) {
    await unlink(grave).catch(() => {});
    return false;
  }
  if (hooks && typeof hooks.beforeRestoreLink === "function") await hooks.beforeRestoreLink();
  try {
    await link(grave, lockPath);
  } catch (err) {
    if (err.code !== "EEXIST") throw err;
    await unlink(grave).catch(() => {});
    return false;
  }
  if (hooks && typeof hooks.afterRestoreLink === "function") await hooks.afterRestoreLink();
  const linked = await readToken(lockPath);
  if (!sameIdentity(linked, moved) || (await holdEnded(dir, moved))) {
    if (sameIdentity(linked, moved)) await undoLinked(lockPath, grave, moved);
    await unlink(grave).catch(() => {});
    return false;
  }
  await unlink(grave).catch(() => {});
  return true;
}

async function fileAgeMs(path) {
  const info = await lstat(path);
  return Date.now() - info.mtimeMs;
}

async function claimBlocks(dir, path, existing) {
  let age = 0;
  try {
    age = await fileAgeMs(path);
  } catch (err) {
    if (err.code === "ENOENT") return false;
    throw err;
  }
  const garbage = !existing || existing.malformed === true || !Number.isInteger(existing.pid) || existing.pid <= 0;
  if (garbage) return age < CLAIM_STALE_MS;
  if (!(await holderAlive(dir, existing))) return false;
  const lock = await readToken(join(dir, ".write.lock"));
  if (!tokenMatches(lock, existing) && age >= CLAIM_STALE_MS) return false;
  return true;
}

async function cleanupSidecars(dir) {
  let names = [];
  try {
    names = await readdir(dir);
  } catch (err) {
    if (err.code === "ENOENT") return;
    throw err;
  }
  const lock = await readToken(join(dir, ".write.lock"));
  for (const name of names) {
    const path = join(dir, name);
    if (name.startsWith(".write.lock.release.")) {
      if ((await pathKind(path)) !== "file") continue;
      const token = await readToken(path);
      const ownerGone = !token || typeof token.nonce !== "string" || (await pathKind(ownerPath(dir, token.nonce))) !== "file";
      if (ownerGone || !pidAlive(token && token.pid)) await unlink(path).catch(() => {});
      continue;
    }
    if (name.startsWith(".write.released.")) {
      const nonce = name.slice(".write.released.".length);
      if (lock && lock.nonce === nonce) continue;
      if ((await pathKind(ownerPath(dir, nonce))) === "file") continue;
      await unlink(path).catch(() => {});
      continue;
    }
    if (name.startsWith(".write.seq.") && !name.includes(".tmp") && !name.includes(".dead.") && !name.includes(".drop.")) {
      if ((await pathKind(path)) !== "file") continue;
      const existing = await readToken(path);
      if (!(await claimBlocks(dir, path, existing))) await unlink(path).catch(() => {});
      continue;
    }
    if (name.startsWith(".write.owner.") || name.startsWith(".write.abandoned.") || name.startsWith(".write.steal.")) {
      if ((await pathKind(path)) !== "file") continue;
      const token = await readToken(path);
      if (token && Number.isInteger(token.pid) && token.pid > 0 && !pidAlive(token.pid)) await unlink(path).catch(() => {});
    }
  }
}

async function acquireLock(dir, hooks) {
  const lockPath = join(dir, ".write.lock");
  if ((await pathKind(lockPath)) === "symlink") return { error: "MEM-LOCK-SYMLINK" };
  await cleanupSidecars(dir);
  const nonce = randomBytes(16).toString("hex");
  const token = { pid: process.pid, nonce, started: SELF_START, at: Date.now() };
  const own = ownerPath(dir, nonce);
  await writeFile(own, JSON.stringify(token), { flag: "wx" });
  const start = Date.now();
  let turn = 0;
  while (Date.now() - start <= LOCK_WAIT_MS) {
    if ((await pathKind(lockPath)) === "symlink") {
      await unlink(own).catch(() => {});
      return { error: "MEM-LOCK-SYMLINK" };
    }
    try {
      await link(own, lockPath);
      return { lockPath, ownPath: own, token };
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
    }
    const judged = await readToken(lockPath);
    if (judged == null) continue;
    if (await holderAlive(dir, judged)) {
      turn += 1;
      await sleep(20 + (turn % 7) * 5);
      continue;
    }
    if (hooks && typeof hooks.beforeStealRename === "function") await hooks.beforeStealRename();
    const again = await readToken(lockPath);
    const stillStale = judged.malformed === true
      ? !!again && again.malformed === true
      : !!again && sameIdentity(again, judged) && !(await holderAlive(dir, again));
    if (!stillStale) {
      await sleep(20);
      continue;
    }
    if (hooks && typeof hooks.afterStealRecheck === "function") await hooks.afterStealRecheck();
    const gated = await readToken(lockPath);
    if (await holderAlive(dir, gated)) {
      await sleep(20);
      continue;
    }
    const stillTarget = judged.malformed === true
      ? !!gated && gated.malformed === true
      : !!gated && sameIdentity(gated, judged) && !(await holderAlive(dir, gated));
    if (!stillTarget) {
      await sleep(20);
      continue;
    }
    const ticketMine = join(dir, `.write.steal.${nonce}`);
    const ticket = join(dir, ".write.steal");
    await writeFile(ticketMine, JSON.stringify({ pid: process.pid, nonce, at: Date.now() }), { flag: "wx" });
    let ticketHeld = false;
    try {
      await link(ticketMine, ticket);
      ticketHeld = true;
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
      await unlink(ticketMine).catch(() => {});
      await sleep(20);
      continue;
    }
    try {
      if (hooks && typeof hooks.beforeOwnedRecheck === "function") await hooks.beforeOwnedRecheck();
      const owned = await readToken(lockPath);
      if (await holderAlive(dir, owned)) continue;
      const stillOwnedTarget = judged.malformed === true
        ? !!owned && owned.malformed === true
        : !!owned && sameIdentity(owned, judged);
      if (!stillOwnedTarget) continue;
      if (hooks && typeof hooks.beforeTakeoverRename === "function") await hooks.beforeTakeoverRename();
      const grave = join(dir, `.write.abandoned.${nonce}`);
      try {
        await rename(lockPath, grave);
      } catch (err) {
        if (err.code === "ENOENT") continue;
        throw err;
      }
      const moved = await readToken(grave);
      const movedMatches = judged.malformed === true
        ? !!moved && moved.malformed === true
        : !!moved && sameIdentity(moved, judged) && !(await holderAlive(dir, moved));
      if (!movedMatches) {
        await restoreDisplaced(dir, grave, lockPath, hooks);
        await sleep(20);
        continue;
      }
      await unlink(grave).catch(() => {});
    } finally {
      if (ticketHeld) await unlink(ticket).catch(() => {});
      await unlink(ticketMine).catch(() => {});
    }
  }
  await unlink(own).catch(() => {});
  return null;
}

/** Remove the lock only when it still carries this holder's pid and nonce. */
export async function releaseOwnedLock(lockPath, token, hooks = null) {
  if (!token || typeof token.nonce !== "string") return false;
  const dir = dirname(lockPath);
  const current = await readToken(lockPath);
  if (!tokenMatches(current, token)) return false;
  if (hooks && typeof hooks.beforeReleaseRename === "function") await hooks.beforeReleaseRename();
  const again = await readToken(lockPath);
  if (!tokenMatches(again, token)) return false;
  const grave = `${lockPath}.release.${token.nonce}`;
  try {
    await rename(lockPath, grave);
  } catch (err) {
    if (err.code === "ENOENT") return false;
    throw err;
  }
  if (hooks && typeof hooks.afterReleaseRename === "function") await hooks.afterReleaseRename(grave);
  const moved = await readToken(grave);
  if (!tokenMatches(moved, token)) {
    try {
      await link(grave, lockPath);
      await unlink(grave).catch(() => {});
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
    }
    return false;
  }
  await unlink(grave).catch(() => {});
  await writeFile(releasedPath(dir, token.nonce), JSON.stringify({ pid: token.pid, nonce: token.nonce, started: token.started ?? null }), { flag: "wx" }).catch(() => {});
  return true;
}

async function withFileLock(dir, fn, hooks) {
  const held = await acquireLock(dir, hooks);
  if (held && held.error) return refuse(held.error, "The store lock is a symlink. Nothing was appended.");
  if (!held) return refuse("MEM-STORE-BUSY", "The local store lock is busy.");
  try {
    if (hooks && typeof hooks.hold === "function") {
      await writeFile(join(dir, ".hold-ready"), held.token.nonce);
      await hooks.hold();
    }
    return await fn(held);
  } finally {
    await releaseOwnedLock(held.lockPath, held.token, hooks);
    await unlink(held.ownPath).catch(() => {});
  }
}

function seqClaimPath(dir, seq) {
  return join(dir, `.write.seq.${seq}`);
}

async function reclaimClaim(dir, path, token) {
  const existing = await readToken(path);
  if (await claimBlocks(dir, path, existing)) return false;
  const grave = `${path}.dead.${token.nonce}`;
  try {
    await rename(path, grave);
  } catch (err) {
    if (err.code === "ENOENT") return true;
    throw err;
  }
  const moved = await readToken(grave);
  let age = CLAIM_STALE_MS;
  try {
    age = await fileAgeMs(grave);
  } catch {
    age = CLAIM_STALE_MS;
  }
  const stillGarbage = !moved || moved.malformed === true || !Number.isInteger(moved.pid);
  const stillFree = stillGarbage ? age >= CLAIM_STALE_MS : !(await claimBlocks(dir, grave, moved));
  if (stillFree && (stillGarbage || sameIdentity(moved, existing) || existing == null || existing.malformed === true)) {
    await unlink(grave).catch(() => {});
    return true;
  }
  try {
    await link(grave, path);
    await unlink(grave).catch(() => {});
  } catch (err) {
    if (err.code !== "EEXIST") throw err;
  }
  return false;
}

async function claimSeq(dir, seq, token) {
  const path = seqClaimPath(dir, seq);
  const tmp = join(dir, `.write.seq.${seq}.${token.nonce}.tmp`);
  const body = JSON.stringify({ pid: token.pid, nonce: token.nonce, seq, at: Date.now() });
  await writeFile(tmp, body, { flag: "wx" });
  try {
    await link(tmp, path);
    return true;
  } catch (err) {
    if (err.code !== "EEXIST") throw err;
  } finally {
    await unlink(tmp).catch(() => {});
  }
  if (!(await reclaimClaim(dir, path, token))) return false;
  await writeFile(tmp, body, { flag: "wx" });
  try {
    await link(tmp, path);
    return true;
  } catch (err) {
    if (err.code !== "EEXIST") throw err;
    return false;
  } finally {
    await unlink(tmp).catch(() => {});
  }
}

async function dropClaim(dir, seq, token) {
  const path = seqClaimPath(dir, seq);
  const current = await readToken(path);
  if (!tokenMatches(current, token)) return;
  const grave = `${path}.drop.${token.nonce}`;
  try {
    await rename(path, grave);
  } catch (err) {
    if (err.code === "ENOENT") return;
    throw err;
  }
  const moved = await readToken(grave);
  if (tokenMatches(moved, token)) await unlink(grave).catch(() => {});
  else {
    try {
      await link(grave, path);
      await unlink(grave).catch(() => {});
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
    }
  }
}

async function stillOwns(lockPath, token) {
  return tokenMatches(await readToken(lockPath), token);
}

function fileOf(dir) {
  return join(dir, SHARED_MEMORY_FILE);
}

async function loadRows(dir) {
  let text;
  try {
    text = await readFile(fileOf(dir), "utf8");
  } catch (err) {
    if (err.code === "ENOENT") return { ok: true, rows: [], torn: false };
    throw err;
  }
  if (text.length === 0) return { ok: true, rows: [], torn: false };
  const endsWithNl = text.endsWith("\n");
  const parts = text.split("\n");
  if (endsWithNl) parts.pop();
  const rows = [];
  for (let i = 0; i < parts.length; i++) {
    const line = parts[i];
    if (line === "") continue;
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      row = undefined;
    }
    const last = i === parts.length - 1;
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      if (last && !endsWithNl) return { ok: true, rows, torn: true };
      return { ok: false, code: "MEM-ROW-PARSE", seq: rows.length + 1, torn: false };
    }
    rows.push(row);
  }
  return { ok: true, rows, torn: false };
}

function tipOf(rows) {
  return rows.length ? rows[rows.length - 1].hash : GENESIS_PREV;
}

function tipMatches(loaded, expectedPrev, expectedSeq) {
  return loaded.ok && tipOf(loaded.rows) === expectedPrev && loaded.rows.length + 1 === expectedSeq;
}

function failure(seq, code) {
  return { seq, code };
}

/**
 * Recompute every row hash and walk prev_hash.
 * Detects a mid-chain edit, delete, or reorder.
 * Does not detect tail truncation, an emptied file, or a full-chain rewrite
 * unless the tip hash is anchored elsewhere.
 * Does not read this machine's account name. writer_agent_id is caller-asserted.
 * @param {unknown} rows
 */
export function verifyRows(rows) {
  const base = { failures: [], ...envelope() };
  if (!Array.isArray(rows)) {
    return { ok: false, code: "MEM-ROWS-TYPE", ...base, failures: [failure(0, "MEM-ROWS-TYPE")] };
  }
  const failures = [];
  let prev = GENESIS_PREV;
  const byKey = new Map();
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const seq = i + 1;
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      failures.push(failure(seq, "MEM-ROW-PARSE"));
      continue;
    }
    for (const key of Object.keys(row)) {
      if (key !== "hash" && !BODY_KEYS.includes(key)) failures.push(failure(seq, "MEM-FIELD-EXTRA"));
    }
    for (const key of BODY_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(row, key)) failures.push(failure(seq, "MEM-FIELD-MISSING"));
    }
    if (row.spec !== SHARED_MEMORY_SPEC) failures.push(failure(seq, "MEM-SPEC"));
    if (row.rib !== SHARED_MEMORY_RIB) failures.push(failure(seq, "MEM-RIB"));
    if (row.rib_scope !== SHARED_MEMORY_SCOPE) failures.push(failure(seq, "MEM-SCOPE"));
    if (row.kind !== SHARED_MEMORY_KIND) failures.push(failure(seq, "MEM-KIND"));
    if (row.ack_clock !== false) failures.push(failure(seq, "MEM-SCOPE"));
    if (row.resolved !== false) failures.push(failure(seq, "MEM-RESOLVED"));
    if (row.seq !== seq) failures.push(failure(seq, "MEM-SEQ"));
    if (typeof row.key !== "string" || !KEY_RE.test(row.key)) failures.push(failure(seq, "MEM-KEY-REFUSED"));
    if (typeof row.writer_agent_id !== "string" || !AGENT_RE.test(row.writer_agent_id)) failures.push(failure(seq, "MEM-AGENT-REFUSED"));
    if (normalizeTime(row.written_at) !== row.written_at) failures.push(failure(seq, "MEM-TIME-REFUSED"));
    if (typeof row.content !== "string") failures.push(failure(seq, "MEM-CONTENT-REFUSED"));
    else if (row.content_hash !== sha256Hex(row.content)) failures.push(failure(seq, "MEM-CONTENT-HASH"));
    if (typeof row.content_hash !== "string" || !HEX64.test(row.content_hash)) failures.push(failure(seq, "MEM-CONTENT-HASH"));
    if (row.prev_hash !== prev) failures.push(failure(seq, "MEM-PREV-MISMATCH"));
    if (typeof row.key === "string" && row.names_only !== namesOnly(row.key)) failures.push(failure(seq, "MEM-NAMES"));
    const prior = typeof row.key === "string" ? byKey.get(row.key) : undefined;
    if (row.supersedes == null) {
      if (prior) failures.push(failure(seq, "MEM-SUPERSEDE-MISSING"));
    } else if (typeof row.supersedes !== "string" || !SUPERSEDES_RE.test(row.supersedes)) {
      failures.push(failure(seq, "MEM-SUPERSEDE-MISSING"));
    } else if (!prior || row.supersedes !== `supersedes:${prior.hash}`) {
      failures.push(failure(seq, "MEM-SUPERSEDE-LINK"));
    }
    let hash = null;
    try {
      hash = rowHash(bodyOf(row));
    } catch {
      hash = null;
    }
    if (!hash || row.hash !== hash) failures.push(failure(seq, "MEM-HASH-MISMATCH"));
    prev = typeof row.hash === "string" ? row.hash : prev;
    if (typeof row.key === "string" && typeof row.hash === "string") byKey.set(row.key, row);
  }
  if (failures.length) {
    return { ok: false, code: "MEM-VERIFY-FAIL", ...base, failures, rows: rows.length };
  }
  return { ok: true, ...base, failures, rows: rows.length };
}

/**
 * writer_agent_id and written_at are caller-asserted. They are not authenticated.
 * written_at is refused when the calendar day is impossible, the instant is the
 * Unix epoch, or the instant is in the future.
 * An id equal to this machine's account name is refused here, at write time only.
 * verify does not apply that refusal, so the same file checks the same on any machine.
 */
function checkInput(input) {
  const src = input && typeof input === "object" ? input : {};
  if (typeof src.key !== "string" || !src.key) return refuse("MEM-KEY-ABSENT", "A memory key is required.");
  if (!KEY_RE.test(src.key)) return refuse("MEM-KEY-REFUSED", "The memory key is not recorded.");
  if (typeof src.writer_agent_id !== "string" || !src.writer_agent_id) {
    return refuse("MEM-AGENT-ABSENT", "writer_agent_id is required.");
  }
  if (!AGENT_RE.test(src.writer_agent_id) || offlineAccountNames().has(src.writer_agent_id.toLowerCase())) {
    return refuse("MEM-AGENT-REFUSED", "writer_agent_id is not recorded.");
  }
  if (typeof src.content !== "string") return refuse("MEM-CONTENT-REFUSED", "Content must be text.");
  if (src.content.length > CONTENT_CAP) return refuse("MEM-CONTENT-REFUSED", "Content is over the local cap.");
  const written = src.written_at == null ? new Date().toISOString() : normalizeTime(src.written_at);
  if (!written) return refuse("MEM-TIME-REFUSED", "written_at must be a UTC timestamp.");
  return { ok: true, key: src.key, writer_agent_id: src.writer_agent_id, content: src.content, written_at: written };
}

let tmpN = 0;

function hookBag(options) {
  const bag = options && typeof options === "object" ? options : {};
  const extra = bag.hooks && typeof bag.hooks === "object" ? bag.hooks : {};
  return extra;
}

/**
 * Open the shared local store at dir. Two callers of the same directory
 * append to the same file. Nothing is fetched.
 * beforePublish, when set, runs once inside the lock before the tip check.
 * Optional hooks are for tests. Production callers omit them.
 * @param {string} dir
 * @param {{ beforePublish?: (dir: string) => Promise<void>, hooks?: object }} [options]
 */
export async function openSharedMemory(dir, options = {}) {
  if (typeof dir !== "string" || !dir) throw new Error("a local directory is required");
  await mkdir(dir, { recursive: true });
  const root = await realpath(dir);
  const beforePublish = options && typeof options.beforePublish === "function" ? options.beforePublish : null;
  const hooks = hookBag(options);

  async function locked(fn) {
    return queue(root, () => withFileLock(root, fn, hooks));
  }

  return {
    ...envelope(),
    async write(input) {
      const checked = checkInput(input);
      if (!checked.ok) return checked;
      let last = null;
      for (let outer = 0; outer < 4; outer++) {
        last = await locked(async (held) => {
          let announced = false;
          for (let attempt = 0; attempt < 8; attempt++) {
            let claimedSeq = null;
            let tmp = null;
            try {
              if (!(await stillOwns(held.lockPath, held.token))) {
                return refuse("MEM-LOCK-LOST", "The store lock changed. Nothing was appended.");
              }
              const loaded = await loadRows(root);
              if (!loaded.ok) return refuse("MEM-CHAIN-BROKEN", "The local store did not verify, so nothing was appended.");
              const verdict = verifyRows(loaded.rows);
              if (!verdict.ok) return refuse("MEM-CHAIN-BROKEN", "The local store did not verify, so nothing was appended.");
              const expectedPrev = tipOf(loaded.rows);
              const expectedSeq = loaded.rows.length + 1;
              const snapshot = loaded.rows;
              if (!(await claimSeq(root, expectedSeq, held.token))) {
                await sleep(20);
                continue;
              }
              claimedSeq = expectedSeq;
              if (beforePublish && !announced) {
                announced = true;
                await beforePublish(root);
              }
              if (!(await stillOwns(held.lockPath, held.token))) {
                return refuse("MEM-LOCK-LOST", "The store lock changed. Nothing was appended.");
              }
              const again = await loadRows(root);
              const sameTip = tipMatches(again, expectedPrev, expectedSeq);
              if (!sameTip) continue;
              const prior = [...snapshot].reverse().find((row) => row.key === checked.key) || null;
              const body = {
                ack_clock: false,
                content: checked.content,
                content_hash: sha256Hex(checked.content),
                key: checked.key,
                kind: SHARED_MEMORY_KIND,
                names_only: namesOnly(checked.key),
                prev_hash: expectedPrev,
                resolved: false,
                rib: SHARED_MEMORY_RIB,
                rib_scope: SHARED_MEMORY_SCOPE,
                seq: expectedSeq,
                spec: SHARED_MEMORY_SPEC,
                supersedes: prior ? `supersedes:${prior.hash}` : null,
                writer_agent_id: checked.writer_agent_id,
                written_at: checked.written_at,
              };
              const row = { ...body, hash: rowHash(body) };
              tmp = join(root, `.memory.${process.pid}.${tmpN++}.tmp`);
              const text = [...snapshot, row].map((item) => JSON.stringify(item)).join("\n") + "\n";
              await writeFile(tmp, text, "utf8");
              if (hooks && typeof hooks.beforePublish === "function") await hooks.beforePublish();
              if (!(await stillOwns(held.lockPath, held.token))) {
                return refuse("MEM-LOCK-LOST", "The store lock changed. Nothing was appended.");
              }
              const claim = await readToken(seqClaimPath(root, expectedSeq));
              const finalRows = await loadRows(root);
              const still = tokenMatches(claim, held.token) && tipMatches(finalRows, expectedPrev, expectedSeq);
              if (!still) continue;
              await rename(tmp, fileOf(root));
              tmp = null;
              await dropClaim(root, claimedSeq, held.token);
              claimedSeq = null;
              return {
                ok: true,
                written: true,
                appended: true,
                overwrite: Boolean(prior),
                row,
                ...envelope(),
              };
            } finally {
              if (tmp) await unlink(tmp).catch(() => {});
              if (claimedSeq != null) await dropClaim(root, claimedSeq, held.token);
            }
          }
          return refuse("MEM-TIP-CONFLICT", "The tip changed before the append. Nothing was appended.");
        });
        if (!last || last.code !== "MEM-LOCK-LOST") return last;
      }
      return last;
    },
    async history(key) {
      if (typeof key !== "string" || !key) return refuse("MEM-KEY-ABSENT", "A memory key is required.");
      if (!KEY_RE.test(key)) return refuse("MEM-KEY-REFUSED", "The memory key is not recorded.");
      return locked(async () => {
        const loaded = await loadRows(root);
        if (!loaded.ok) return { ok: false, code: loaded.code, ...envelope(), failures: [failure(loaded.seq || 0, loaded.code)] };
        const verdict = verifyRows(loaded.rows);
        const history = loaded.rows.filter((row) => row.key === key);
        const torn = loaded.torn === true;
        return {
          ok: verdict.ok && !torn,
          code: torn && verdict.ok ? "MEM-TORN-TAIL" : verdict.ok ? undefined : verdict.code,
          torn,
          key,
          current: history.length ? history[history.length - 1] : null,
          history,
          writers: history.map((row) => row.writer_agent_id),
          failures: verdict.failures,
          ...envelope(),
        };
      });
    },
    async verify() {
      return locked(async () => {
        const loaded = await loadRows(root);
        if (!loaded.ok) {
          return { ok: false, code: "MEM-VERIFY-FAIL", ...envelope(), failures: [failure(loaded.seq || 0, loaded.code)], rows: 0, torn: false };
        }
        const verdict = verifyRows(loaded.rows);
        if (loaded.torn) return { ...verdict, ok: false, code: verdict.ok ? "MEM-TORN-TAIL" : verdict.code, torn: true };
        return { ...verdict, torn: false };
      });
    },
  };
}
