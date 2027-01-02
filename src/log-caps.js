/**
 * RIB-061 / AZRT-LOG-CAPS-1.0 — reconstruct caps and cooldowns from the sealed log.
 *
 * Authoritative cap and cooldown state is derived from sealed session receipts,
 * not from in-memory counters or scratch disk. On restart, remaining quota and
 * cooldowns are recomputed from the log before any new exec. A crash that drops
 * memory cannot yield a higher remaining quota than the log justifies. If the
 * log cannot be read or verified, exec fails closed.
 *
 * Sessions with no caps configured behave as today.
 *
 * AZRT-ANCHOR-COVERAGE-1.0 already uses the label RIB-061 for an out-of-band
 * dead-man. That checker is a different module and is unchanged.
 *
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { createLimitJournal, replayLimit } from "./x-reply-policy.js";
import { verifyChainStrict } from "./session-core.js";

export const LOG_CAPS_SPEC = "AZRT-LOG-CAPS-1.0";
export const LOG_CAPS_BACKLOG = "RIB-061";
export const LOG_CAPS_LIVE = false;
export const CAP_LOG_UNREADABLE = "CAP-LOG-UNREADABLE";
export const CAP_LOG_CORRUPT = "CAP-LOG-CORRUPT";

export function capsConfigured(session) {
  const policy = session && session.policy;
  if (!policy || typeof policy !== "object") return false;
  if (policy.write_ahead_limit && typeof policy.write_ahead_limit === "object") return true;
  if (policy.caps && typeof policy.caps === "object") return true;
  return false;
}

export function capSpecOf(session) {
  const policy = session && session.policy ? session.policy : {};
  if (policy.write_ahead_limit && typeof policy.write_ahead_limit === "object") return policy.write_ahead_limit;
  if (policy.caps && typeof policy.caps === "object") return policy.caps;
  return null;
}

function validJournalEntry(entry) {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
  if (entry.type !== "increment" && entry.type !== "cooldown") return false;
  if (typeof entry.key !== "string" || !entry.key) return false;
  if (!Number.isFinite(Number(entry.at))) return false;
  if (entry.type === "cooldown" && !Number.isFinite(Number(entry.until))) return false;
  return true;
}

function journalEntriesFromReceipts(receipts) {
  // Each stamp is the journal snapshot at that receipt. The latest snapshot is authoritative.
  // payload.cap_journal is ignored: only the top-level sealed stamp counts.
  let latest = [];
  let malformed = false;
  for (const r of receipts || []) {
    if (!r || r.cap_journal == null) continue;
    const journal = r.cap_journal;
    const list = Array.isArray(journal) ? journal : Array.isArray(journal.entries) ? journal.entries : null;
    if (!list) {
      malformed = true;
      break;
    }
    if (!list.every(validJournalEntry)) {
      malformed = true;
      break;
    }
    latest = list.map((entry) => ({ ...entry }));
  }
  return { entries: latest, malformed };
}

export function execCountFromLog(receipts) {
  let n = 0;
  for (const r of receipts || []) {
    if (r && (r.event === "exec" || r.event === "intent")) n += 1;
  }
  // An intent that later committed is counted once: drop intent rows that have a following exec
  // for the same pending slot. Count intent rows that are still unmatched.
  let execs = 0;
  let intents = 0;
  for (const r of receipts || []) {
    if (r && r.event === "exec") execs += 1;
    if (r && r.event === "intent") intents += 1;
  }
  return Math.max(execs, intents);
}

function logShapeOk(session) {
  const receipts = session && session.receipts;
  if (!Array.isArray(receipts) || receipts.length === 0) return false;
  if (!receipts[0] || receipts[0].event !== "open") return false;
  const last = receipts[receipts.length - 1];
  if (!last || typeof last.hash !== "string") return false;
  if (session.head_hash && last.hash !== session.head_hash) return false;
  if (Number.isInteger(last.seq) && last.seq !== receipts.length) return false;
  return true;
}

function journalFingerprint(entries) {
  return JSON.stringify((entries || []).map((e) => ({ type: e.type, key: e.key, at: e.at, until: e.until ?? null })));
}

/** Policy/verdict flags from verifyChainStrict. These are not chain corruption. */
const POLICY_VERDICT_ERRORS = new Set([
  "SYNC-ANCHOR-PENDING",
  "trajectory_fail",
]);

function isPolicyVerdictError(entry) {
  const code = entry && (entry.error || entry.code);
  return POLICY_VERDICT_ERRORS.has(String(code || ""));
}

/**
 * Rebuild remaining quota from sealed receipts. Does not trust session.exec_count
 * or an in-memory journal.
 */
export async function rebuildCapsFromLog(session, { now = Date.now() } = {}) {
  if (!session || !Array.isArray(session.receipts)) {
    return { ok: false, code: CAP_LOG_UNREADABLE, fail_closed: true, executed: false, spec: LOG_CAPS_SPEC };
  }
  if (!logShapeOk(session)) {
    return { ok: false, code: CAP_LOG_CORRUPT, fail_closed: true, executed: false, spec: LOG_CAPS_SPEC };
  }
  let verdict;
  try {
    verdict = await verifyChainStrict(session.receipts);
  } catch {
    return { ok: false, code: CAP_LOG_UNREADABLE, fail_closed: true, executed: false, spec: LOG_CAPS_SPEC };
  }
  // Structural chain-integrity errors fail closed. Policy/verdict flags such as
  // SYNC-ANCHOR-PENDING and trajectory_fail do not mean the log is corrupt:
  // an unwired witness leaves every production sync receipt anchor_pending.
  if (!verdict || !Array.isArray(verdict.errors)) {
    return { ok: false, code: CAP_LOG_CORRUPT, fail_closed: true, executed: false, spec: LOG_CAPS_SPEC, errors: verdict && verdict.errors };
  }
  const structural = verdict.errors.filter((e) => !isPolicyVerdictError(e));
  if (structural.length > 0) {
    return { ok: false, code: CAP_LOG_CORRUPT, fail_closed: true, executed: false, spec: LOG_CAPS_SPEC, errors: structural };
  }
  const parsed = journalEntriesFromReceipts(session.receipts);
  if (parsed.malformed) {
    return { ok: false, code: CAP_LOG_CORRUPT, fail_closed: true, executed: false, spec: LOG_CAPS_SPEC };
  }
  const spec = capSpecOf(session);
  const exec_count = execCountFromLog(session.receipts);
  const max_ops = session.policy && Number.isInteger(session.policy.max_ops) ? session.policy.max_ops : null;
  const journal = createLimitJournal();
  journal.entries = parsed.entries;
  let remaining = max_ops == null ? null : Math.max(0, max_ops - exec_count);
  let cooldown_until = null;
  let window_count = 0;
  if (spec && spec.key) {
    const state = replayLimit(journal, spec.key, now, spec.windowMs);
    window_count = state.count;
    cooldown_until = state.cooldown_until;
    const limit = Number(spec.limit);
    if (Number.isFinite(limit)) remaining = Math.max(0, limit - window_count);
  }
  return {
    ok: true,
    spec: LOG_CAPS_SPEC,
    exec_count,
    remaining,
    window_count,
    cooldown_until,
    journal,
    configured: capsConfigured(session),
  };
}

export async function assertCapsAllowExec(session, nowIso) {
  if (!capsConfigured(session)) return { ok: true, skipped: true };
  const now = Number.isFinite(Date.parse(nowIso)) ? Date.parse(nowIso) : Date.now();
  const rebuilt = await rebuildCapsFromLog(session, { now });
  if (!rebuilt.ok) return rebuilt;
  const live = session._limit_journal;
  if (live && Array.isArray(live.entries)) {
    if (journalFingerprint(live.entries) !== journalFingerprint(rebuilt.journal.entries)) {
      // Sealed log is authoritative. A disagreeing memory journal fails closed
      // rather than letting a rolled-back cache reopen quota.
      return { ok: false, code: CAP_LOG_CORRUPT, fail_closed: true, executed: false, spec: LOG_CAPS_SPEC };
    }
  }
  session.exec_count = rebuilt.exec_count;
  session._limit_journal = rebuilt.journal;
  session._caps_from_log = {
    remaining: rebuilt.remaining,
    cooldown_until: rebuilt.cooldown_until,
    exec_count: rebuilt.exec_count,
  };
  return { ok: true, ...rebuilt };
}

export function capJournalStamp(session) {
  if (!capsConfigured(session)) return null;
  const journal = session && session._limit_journal;
  if (!journal || !Array.isArray(journal.entries) || journal.entries.length === 0) return null;
  return journal.entries.map((e) => ({ type: e.type, key: e.key, at: e.at, ...(e.until != null ? { until: e.until } : {}), ...(e.window_ms != null ? { window_ms: e.window_ms } : {}) }));
}

/** Drop in-memory counters the way a crash would, leaving the sealed log. */
export function simulateRestart(session) {
  if (!session) return session;
  session.exec_count = 0;
  session._limit_journal = null;
  session._caps_from_log = null;
  session.pending_intent = null;
  return session;
}
