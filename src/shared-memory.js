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
 * This is not the ack-clock use of the label RIB-067 (AZRT-ACK-CLOCK-1.0).
 * Status stays off (live: false). No network. No hosted database.
 * Cap-7 is not ICANN. Paid satellite stays HELD.
 *
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { createHash } from "node:crypto";
import { mkdir, open, readFile, realpath, rename, stat, unlink, writeFile } from "node:fs/promises";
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
/** A lock older than this, or held by a dead pid, is abandoned and may be removed. */
export const LOCK_MAX_AGE_MS = 30_000;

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
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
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

/** A lock is abandoned when its pid is dead or its recorded time is past LOCK_MAX_AGE_MS. */
async function lockStale(lockPath) {
  let info;
  try {
    info = await stat(lockPath);
  } catch (err) {
    if (err.code === "ENOENT") return false;
    throw err;
  }
  let recorded = null;
  try {
    const parsed = JSON.parse(await readFile(lockPath, "utf8"));
    if (parsed && typeof parsed.pid === "number" && typeof parsed.at === "number") recorded = parsed;
  } catch {
    recorded = null;
  }
  const at = recorded ? recorded.at : info.mtimeMs;
  if (!Number.isFinite(at) || Date.now() - at > LOCK_MAX_AGE_MS) return true;
  if (!recorded) return false;
  return !pidAlive(recorded.pid);
}

async function withFileLock(dir, fn) {
  const lockPath = join(dir, ".write.lock");
  const start = Date.now();
  let fh = null;
  while (!fh) {
    try {
      fh = await open(lockPath, "wx");
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
      if (await lockStale(lockPath)) {
        await unlink(lockPath).catch(() => {});
        continue;
      }
      if (Date.now() - start > 2000) return refuse("MEM-STORE-BUSY", "The local store lock is busy.");
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }
  try {
    await fh.writeFile(JSON.stringify({ pid: process.pid, at: Date.now() }));
    return await fn();
  } finally {
    await fh.close();
    await unlink(lockPath).catch(() => {});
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
    if (err.code === "ENOENT") return { ok: true, rows: [] };
    throw err;
  }
  const rows = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    try {
      const row = JSON.parse(line);
      if (!row || typeof row !== "object" || Array.isArray(row)) {
        return { ok: false, code: "MEM-ROW-PARSE", seq: rows.length + 1 };
      }
      rows.push(row);
    } catch {
      return { ok: false, code: "MEM-ROW-PARSE", seq: rows.length + 1 };
    }
  }
  return { ok: true, rows };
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

async function saveRows(dir, rows) {
  const file = fileOf(dir);
  const tmp = join(dir, `.memory.${process.pid}.${tmpN++}.tmp`);
  const text = rows.map((row) => JSON.stringify(row)).join("\n") + (rows.length ? "\n" : "");
  await writeFile(tmp, text, "utf8");
  await rename(tmp, file);
}

/**
 * Open the shared local store at dir. Two callers of the same directory
 * append to the same file. Nothing is fetched.
 * @param {string} dir
 */
export async function openSharedMemory(dir) {
  if (typeof dir !== "string" || !dir) throw new Error("a local directory is required");
  await mkdir(dir, { recursive: true });
  const root = await realpath(dir);

  async function locked(fn) {
    return queue(root, () => withFileLock(root, fn));
  }

  return {
    ...envelope(),
    async write(input) {
      const checked = checkInput(input);
      if (!checked.ok) return checked;
      return locked(async () => {
        const loaded = await loadRows(root);
        if (!loaded.ok) return refuse("MEM-CHAIN-BROKEN", "The local store did not verify, so nothing was appended.");
        const verdict = verifyRows(loaded.rows);
        if (!verdict.ok) return refuse("MEM-CHAIN-BROKEN", "The local store did not verify, so nothing was appended.");
        const prior = [...loaded.rows].reverse().find((row) => row.key === checked.key) || null;
        const body = {
          ack_clock: false,
          content: checked.content,
          content_hash: sha256Hex(checked.content),
          key: checked.key,
          kind: SHARED_MEMORY_KIND,
          names_only: namesOnly(checked.key),
          prev_hash: loaded.rows.length ? loaded.rows[loaded.rows.length - 1].hash : GENESIS_PREV,
          resolved: false,
          rib: SHARED_MEMORY_RIB,
          rib_scope: SHARED_MEMORY_SCOPE,
          seq: loaded.rows.length + 1,
          spec: SHARED_MEMORY_SPEC,
          supersedes: prior ? `supersedes:${prior.hash}` : null,
          writer_agent_id: checked.writer_agent_id,
          written_at: checked.written_at,
        };
        const row = { ...body, hash: rowHash(body) };
        await saveRows(root, [...loaded.rows, row]);
        return {
          ok: true,
          written: true,
          appended: true,
          overwrite: Boolean(prior),
          row,
          ...envelope(),
        };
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
        return {
          ok: verdict.ok,
          code: verdict.ok ? undefined : verdict.code,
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
          return { ok: false, code: "MEM-VERIFY-FAIL", ...envelope(), failures: [failure(loaded.seq || 0, loaded.code)], rows: 0 };
        }
        return verifyRows(loaded.rows);
      });
    },
  };
}
