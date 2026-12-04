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
 * The store lock is pid + nonce. A live pid is never abandoned, whatever
 * `at` says. An abandoned lock (dead pid, or a record that is not a pid) is
 * renamed aside and this writer's token is linked into place. Release renames
 * the lock aside only when pid and nonce still match. The data file is renamed
 * into place only when prev_hash and seq still match the current tip.
 *
 * This is not the ack-clock use of the label RIB-067 (AZRT-ACK-CLOCK-1.0).
 * Status stays off (live: false). No network. No hosted database.
 * Cap-7 is not ICANN. Paid satellite stays HELD.
 *
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { createHash, randomBytes } from "node:crypto";
import { link, mkdir, readFile, realpath, rename, unlink, writeFile } from "node:fs/promises";
import { userInfo } from "node:os";
import { join } from "node:path";
import { canonicalize } from "./session-core.js";

export const SHARED_MEMORY_SPEC = "AZRT-SHARED-MEMORY-1.0";
export const SHARED_MEMORY_RIB = "RIB-067";
export const SHARED_MEMORY_SCOPE = "shared-memory-write-receipt";
export const SHARED_MEMORY_KIND = "aziel-runtime.shared-memory";
export const SHARED_MEMORY_FILE = "memory.jsonl";
export const GENESIS_PREV = "0".repeat(64);
export const SHARED_MEMORY_LIVE = false;
export const CONTENT_CAP = 65536;
/** How long a writer waits for a live holder before MEM-STORE-BUSY. Age does not abandon a lock. */
export const LOCK_WAIT_MS = 2_000;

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

function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === "EPERM";
  }
}

/** Dead pid, or a record that is not a pid. A live pid is never abandoned. `at` is ignored. */
function lockAbandoned(record) {
  if (!record || record.malformed === true) return true;
  if (!Number.isInteger(record.pid) || record.pid <= 0) return true;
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

async function acquireLock(dir) {
  const lockPath = join(dir, ".write.lock");
  const nonce = randomBytes(16).toString("hex");
  const token = { pid: process.pid, nonce, at: Date.now() };
  const ownPath = join(dir, `.write.owner.${nonce}`);
  await writeFile(ownPath, JSON.stringify(token), { flag: "wx" });
  const start = Date.now();
  while (Date.now() - start <= LOCK_WAIT_MS) {
    try {
      await link(ownPath, lockPath);
      return { lockPath, ownPath, token };
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
    }
    const current = await readToken(lockPath);
    if (current == null) continue;
    if (!lockAbandoned(current)) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      continue;
    }
    const grave = join(dir, `.write.abandoned.${nonce}`);
    try {
      await rename(lockPath, grave);
    } catch (err) {
      if (err.code === "ENOENT") continue;
      throw err;
    }
    const moved = await readToken(grave);
    if (!moved || !lockAbandoned(moved)) {
      try {
        await link(grave, lockPath);
        await unlink(grave).catch(() => {});
      } catch (err) {
        if (err.code !== "EEXIST") throw err;
      }
      continue;
    }
    await unlink(grave).catch(() => {});
  }
  await unlink(ownPath).catch(() => {});
  return null;
}

/** Remove the lock only when it still carries this holder's pid and nonce. */
export async function releaseOwnedLock(lockPath, token) {
  const current = await readToken(lockPath);
  if (!tokenMatches(current, token)) return false;
  const grave = `${lockPath}.release.${token.nonce}`;
  try {
    await rename(lockPath, grave);
  } catch (err) {
    if (err.code === "ENOENT") return false;
    throw err;
  }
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
  return true;
}

async function withFileLock(dir, fn) {
  const held = await acquireLock(dir);
  if (!held) return refuse("MEM-STORE-BUSY", "The local store lock is busy.");
  try {
    const holdMs = Number(process.env.AZIEL_SHARED_MEMORY_HOLD_MS);
    if (Number.isFinite(holdMs) && holdMs > 0) {
      await writeFile(join(dir, ".hold-ready"), held.token.nonce);
      await new Promise((resolve) => setTimeout(resolve, holdMs));
    }
    return await fn();
  } finally {
    await releaseOwnedLock(held.lockPath, held.token);
    await unlink(held.ownPath).catch(() => {});
  }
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

/**
 * Open the shared local store at dir. Two callers of the same directory
 * append to the same file. Nothing is fetched.
 * beforePublish, when set, runs once inside the lock before the tip check.
 * @param {string} dir
 * @param {{ beforePublish?: (dir: string) => Promise<void> }} [options]
 */
export async function openSharedMemory(dir, options = {}) {
  if (typeof dir !== "string" || !dir) throw new Error("a local directory is required");
  await mkdir(dir, { recursive: true });
  const root = await realpath(dir);
  const beforePublish = options && typeof options.beforePublish === "function" ? options.beforePublish : null;

  async function locked(fn) {
    return queue(root, () => withFileLock(root, fn));
  }

  return {
    ...envelope(),
    async write(input) {
      const checked = checkInput(input);
      if (!checked.ok) return checked;
      return locked(async () => {
        let announced = false;
        for (let attempt = 0; attempt < 8; attempt++) {
          const loaded = await loadRows(root);
          if (!loaded.ok) return refuse("MEM-CHAIN-BROKEN", "The local store did not verify, so nothing was appended.");
          const verdict = verifyRows(loaded.rows);
          if (!verdict.ok) return refuse("MEM-CHAIN-BROKEN", "The local store did not verify, so nothing was appended.");
          const expectedPrev = tipOf(loaded.rows);
          const expectedSeq = loaded.rows.length + 1;
          const prior = [...loaded.rows].reverse().find((row) => row.key === checked.key) || null;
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
          const tmp = join(root, `.memory.${process.pid}.${tmpN++}.tmp`);
          const next = [...loaded.rows, row];
          const text = next.map((item) => JSON.stringify(item)).join("\n") + "\n";
          await writeFile(tmp, text, "utf8");
          if (beforePublish && !announced) {
            announced = true;
            await beforePublish(root);
          }
          const again = await loadRows(root);
          const sameTip = again.ok && tipOf(again.rows) === expectedPrev && again.rows.length + 1 === expectedSeq;
          if (!sameTip) {
            await unlink(tmp).catch(() => {});
            continue;
          }
          await rename(tmp, fileOf(root));
          return {
            ok: true,
            written: true,
            appended: true,
            overwrite: Boolean(prior),
            row,
            ...envelope(),
          };
        }
        return refuse("MEM-TIP-CONFLICT", "The tip changed before the append. Nothing was appended.");
      });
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
