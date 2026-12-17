/**
 * RIB-071 / AZRT-HARNESS-FINGERPRINT-1.0 — harness fingerprint on run and session receipts.
 *
 * system_prompt_hash is the sha256 of the MCP initialize instructions
 * (mcpInitializeInstructions). It is not an LLM harness prompt.
 * tool_schema_hash is the sha256 of the canonical tools/list schema.
 * Key order does not change that hash.
 * model_id is self-reported by the harness registration. Session extras cannot set it.
 * harness_version is the runtime version string.
 *
 * An isolate that has not registered those inputs does not stamp a fingerprint.
 * Empty instructions and an empty tool list are not a real stamp.
 *
 * retain is false on the public path. The MCP instructions are larger than
 * STORED_MAX (2048 bytes), so production receipts do not carry harness_stored.
 * Verify says not_recomputed (shape-only) until a stored copy is recomputed.
 * It says recomputed_match only after that recompute matches. That is self-consistent
 * with the stored copy, not an outside check. This spec is not LIVE.
 *
 * Cap-7 and .aziel values that appear here are names only. They are not resolved.
 * Cap-7 is not ICANN. Paid satellite stays HELD.
 *
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { canonicalize, sha256Hex } from "./session-core.js";

export const HARNESS_FINGERPRINT_SPEC = "AZRT-HARNESS-FINGERPRINT-1.0";
export const HARNESS_FINGERPRINT_LIVE = false;
export const FINGERPRINT_FIELDS = Object.freeze([
  "system_prompt_hash",
  "tool_schema_hash",
  "harness_version",
  "model_id",
]);
export const STORED_MAX = 2048;
export const HARNESS_FIELD_LABELS = Object.freeze({
  system_prompt_hash_of: "mcp-initialize-instructions",
  model_id: "self-reported",
  prod_retain: false,
  prod_harness_stored: false,
  prod_model_id: null,
  stored_max: STORED_MAX,
  schema_hash: "sha256 of { spec: AZRT-SCHEMA-PIN-1.0, tools }. Callers pin this. SCHEMA-DRIFT compares it.",
  tool_schema_hash: "sha256 of the tools array alone. The fingerprint uses this. The pin hash wraps a spec name around the same tools, so the two digests differ.",
  recomputed_match: "self-consistent with harness_stored only. Not an outside check.",
});

const HASH = /^[a-f0-9]{64}$/;
const VERSION_RE = /^[A-Za-z0-9._:+-]{1,64}$/;
const MODEL_ALLOW = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-";
const KEY_SHAPED = /^(?:sk|pk|rk|ak|api|key|tok|bearer)[-_]/i;
export const MAX_SCHEMA_DEPTH = 32;
export const HARNESS_ADVISORY_CAP = 8;
export const EXTRA_CANON = Object.freeze([
  "requested_alias",
  "model_id",
  "model_version",
  "model_basis",
  "model_finding",
  "harness_fingerprint",
  "harness_stored",
  "harness_label",
  "harness_material",
]);

const UNARMED = Object.freeze({
  armed: false,
  system_prompt: "",
  tool_schema: null,
  harness_version: "2.0.0-rc1",
  model_id: null,
  retain: false,
});

let current = { ...UNARMED };
let hashCache = null;

function cleanVersion(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return VERSION_RE.test(text) ? text : null;
}

/** Self-reported model id. Allowlist of characters. Non-strings and key-shaped strings are rejected. */
export function cleanModel(value) {
  if (typeof value !== "string") return null;
  if (value.length < 1 || value.length > 64) return null;
  if (!/[A-Za-z]/.test(value[0])) return null;
  for (const ch of value) {
    if (!MODEL_ALLOW.includes(ch)) return null;
  }
  if (KEY_SHAPED.test(value)) return null;
  if (/^[a-f0-9]{16,}$/i.test(value)) return null;
  if (value.includes("..")) return null;
  return value;
}

function foldKey(key) {
  return String(key).replace(/[_-]/g, "").toLowerCase();
}

/** Drop Model_Id / modelId / harness-fingerprint style extras. Exact canonical keys stay. */
export function stripCaseVariantExtras(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return obj;
  const folded = new Map(EXTRA_CANON.map((key) => [foldKey(key), key]));
  for (const key of Object.keys(obj)) {
    const canon = folded.get(foldKey(key));
    if (canon && key !== canon) delete obj[key];
  }
  return obj;
}

export function nestingDepth(value, depth = 0, seen = new Set()) {
  if (depth > MAX_SCHEMA_DEPTH) return depth;
  if (!value || typeof value !== "object") return depth;
  if (seen.has(value)) return depth;
  seen.add(value);
  let max = depth;
  const kids = Array.isArray(value) ? value : Object.values(value);
  for (const kid of kids) {
    const next = nestingDepth(kid, depth + 1, seen);
    if (next > max) max = next;
    if (max > MAX_SCHEMA_DEPTH) return max;
  }
  return max;
}

/** Parsed tool schema. JSON text is parsed so key order cannot change the hash. */
export function toolSchemaValue(schema) {
  if (schema == null) return null;
  if (typeof schema === "string") {
    const trimmed = schema.trim();
    if (!trimmed) return null;
    const wrapped =
      (trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"));
    if (wrapped) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return schema;
      }
    }
    return schema;
  }
  return schema;
}

function meaningful(value, depth) {
  if (value == null || depth > 8) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number" || typeof value === "boolean") return true;
  if (Array.isArray(value)) return value.some((item) => meaningful(item, depth + 1));
  if (typeof value === "object") {
    const keys = Object.keys(value).filter((key) => key !== "spec");
    if (!keys.length) return false;
    if (keys.length === 1 && keys[0] === "tools") return meaningful(value.tools, depth + 1);
    return keys.some((key) => meaningful(value[key], depth + 1));
  }
  return false;
}

function schemaReady(schema) {
  return meaningful(toolSchemaValue(schema), 0);
}

function asReady(next) {
  const system_prompt = typeof next.system_prompt === "string" ? next.system_prompt : "";
  const tool_schema = next.tool_schema === undefined ? null : next.tool_schema;
  const armed = system_prompt.trim().length > 0 && schemaReady(tool_schema);
  if (!armed) return { ...UNARMED };
  return {
    armed: true,
    system_prompt,
    tool_schema,
    harness_version: cleanVersion(next.harness_version) || UNARMED.harness_version,
    model_id: cleanModel(next.model_id),
    retain: next.retain === true,
  };
}

export function resetHarnessInputs() {
  current = { ...UNARMED };
  hashCache = null;
}

/** Register MCP initialize instructions and the tool schema. Empty inputs stay unarmed. */
export function setHarnessInputs(src = {}) {
  const next = src && typeof src === "object" ? src : {};
  current = asReady(next);
  hashCache = null;
  return currentHarnessInputs();
}

export function currentHarnessInputs() {
  return {
    armed: current.armed === true,
    system_prompt: current.system_prompt,
    tool_schema: current.tool_schema,
    harness_version: current.harness_version,
    model_id: current.model_id,
    retain: current.retain === true,
    system_prompt_hash_of: HARNESS_FIELD_LABELS.system_prompt_hash_of,
    model_id_label: HARNESS_FIELD_LABELS.model_id,
  };
}

async function hashCanonical(value) {
  return sha256Hex(canonicalize(value));
}

export async function hashSystemPrompt(prompt) {
  const text = typeof prompt === "string" ? prompt : "";
  return hashCanonical(text);
}

export async function hashToolSchema(schema) {
  return hashCanonical(toolSchemaValue(schema));
}

async function cachedHashes(prompt, schema) {
  const text = typeof prompt === "string" ? prompt : "";
  const value = toolSchemaValue(schema);
  let key = null;
  try {
    key = canonicalize(value);
  } catch {
    key = null;
  }
  if (hashCache && hashCache.prompt === text && key != null && hashCache.key === key) return hashCache.hashes;
  const hashes = {
    system_prompt_hash: await hashSystemPrompt(text),
    tool_schema_hash: await hashCanonical(value),
  };
  if (key != null) hashCache = { prompt: text, key, hashes };
  return hashes;
}

/**
 * Four-field fingerprint. Hashes only. The instructions text is not copied.
 * model_id is the self-reported harness id, or null.
 */
export async function harnessFingerprint(src = {}) {
  const prompt = typeof src.system_prompt === "string" ? src.system_prompt : "";
  const hashes = await cachedHashes(prompt, src.tool_schema);
  return {
    system_prompt_hash: hashes.system_prompt_hash,
    tool_schema_hash: hashes.tool_schema_hash,
    harness_version: cleanVersion(src.harness_version) || UNARMED.harness_version,
    model_id: cleanModel(src.model_id),
  };
}

function storedCopy(src) {
  if (!src || src.retain !== true) return null;
  if (typeof src.system_prompt !== "string" || !schemaReady(src.tool_schema)) return null;
  const stored = {
    system_prompt: src.system_prompt,
    tool_schema: toolSchemaValue(src.tool_schema),
  };
  let text = "";
  try {
    text = JSON.stringify(stored);
  } catch {
    return null;
  }
  if (!text || text.length > STORED_MAX) return null;
  return JSON.parse(text);
}

function labelFor() {
  return {
    spec: HARNESS_FINGERPRINT_SPEC,
    system_prompt_hash_of: HARNESS_FIELD_LABELS.system_prompt_hash_of,
    model_id: HARNESS_FIELD_LABELS.model_id,
    live: false,
  };
}

/**
 * Stamp partial in place when this isolate has registered inputs.
 * model_id comes from that registration, not from the receipt extra.
 * Unarmed isolates write no fingerprint and no empty-hash stand-in.
 */
export async function attachHarnessFingerprint(partial, { harness_version, material = null } = {}) {
  const src = material && typeof material === "object" ? asReady({ ...current, ...material }) : current;
  if (!src.armed) {
    delete partial.harness_fingerprint;
    delete partial.harness_stored;
    delete partial.harness_label;
    return null;
  }
  const version = cleanVersion(harness_version) || src.harness_version;
  partial.harness_fingerprint = await harnessFingerprint({
    system_prompt: src.system_prompt,
    tool_schema: src.tool_schema,
    harness_version: version,
    model_id: src.model_id,
  });
  partial.harness_label = labelFor();
  const stored = storedCopy(src);
  if (stored) partial.harness_stored = stored;
  else delete partial.harness_stored;
  return partial.harness_fingerprint;
}

function hashShape(value) {
  return typeof value === "string" && HASH.test(value);
}

function versionShape(value) {
  return typeof value === "string" && value === value.trim() && VERSION_RE.test(value);
}

function modelShape(value) {
  if (value == null) return true;
  return cleanModel(value) === value;
}

export function fingerprintShape(fp) {
  if (!fp || typeof fp !== "object" || Array.isArray(fp)) return false;
  const keys = Object.keys(fp);
  if (keys.length !== FINGERPRINT_FIELDS.length) return false;
  if (!FINGERPRINT_FIELDS.every((key) => keys.includes(key))) return false;
  if (!hashShape(fp.system_prompt_hash) || !hashShape(fp.tool_schema_hash)) return false;
  if (!versionShape(fp.harness_version)) return false;
  if (!modelShape(fp.model_id)) return false;
  return true;
}

function sameValue(a, b) {
  if (Object.is(a, b)) return true;
  if (a == null || b == null || typeof a !== "object" || typeof b !== "object") return false;
  try {
    return canonicalize(a) === canonicalize(b);
  } catch {
    return false;
  }
}

export function readFingerprint(src) {
  if (!src || typeof src !== "object" || Array.isArray(src)) return null;
  const fp = src.harness_fingerprint && typeof src.harness_fingerprint === "object" && !Array.isArray(src.harness_fingerprint)
    ? src.harness_fingerprint
    : src;
  if (!fingerprintShape(fp)) return null;
  return {
    system_prompt_hash: fp.system_prompt_hash,
    tool_schema_hash: fp.tool_schema_hash,
    harness_version: fp.harness_version,
    model_id: fp.model_id ?? null,
  };
}

function diffError() {
  return {
    ok: false,
    code: "HARNESS-DIFF-INPUT",
    spec: HARNESS_FINGERPRINT_SPEC,
    rib: "RIB-071",
    live: HARNESS_FINGERPRINT_LIVE,
    changed: [],
    fields: {},
    same: false,
  };
}

/** Which validated fingerprint fields differ. Invalid input is not echoed. */
export function diffHarnessFingerprints(left, right) {
  const a = readFingerprint(left);
  const b = readFingerprint(right);
  if (!a || !b) return diffError();
  const fields = {};
  const changed = [];
  for (const key of FINGERPRINT_FIELDS) {
    const from = a[key] ?? null;
    const to = b[key] ?? null;
    const fieldChanged = !sameValue(from, to);
    fields[key] = { from, to, changed: fieldChanged };
    if (fieldChanged) changed.push(key);
  }
  return {
    ok: true,
    spec: HARNESS_FINGERPRINT_SPEC,
    rib: "RIB-071",
    live: HARNESS_FINGERPRINT_LIVE,
    same: changed.length === 0,
    changed,
    fields,
  };
}

export function harnessDiffFromBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { status: 400, body: diffError() };
  }
  const diff = diffHarnessFingerprints(body.left ?? body.a ?? null, body.right ?? body.b ?? null);
  return { status: diff.ok ? 200 : 400, body: diff };
}

function shapeOk(fp) {
  return fingerprintShape(fp);
}

function carriesPrompt(fp, stored) {
  if (!fp || typeof fp !== "object" || Array.isArray(fp)) return false;
  const extra = Object.keys(fp).some((key) => !FINGERPRINT_FIELDS.includes(key));
  if (extra) return true;
  const prompt = stored && typeof stored === "object" && !Array.isArray(stored) && typeof stored.system_prompt === "string"
    ? stored.system_prompt
    : "";
  if (prompt && Object.values(fp).some((value) => value === prompt)) return true;
  return false;
}

function storedOk(stored) {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return false;
  if (typeof stored.system_prompt !== "string") return false;
  if (!Object.prototype.hasOwnProperty.call(stored, "tool_schema") || stored.tool_schema == null) return false;
  return true;
}

function reportNote(status, checked, recomputed, count) {
  if (status === "mismatch") return "Harness fingerprint mismatch. This spec is not LIVE.";
  if (status === "malformed") return "Harness fingerprint or harness_stored is not usable. This spec is not LIVE.";
  if (status === "recomputed_match") return "recomputed_match means every receipt was recomputed and harness_stored matches the stamp. That is self-consistent only, not an outside check. " + recomputed + " receipt(s). This spec is not LIVE. Production receipts do not carry harness_stored. Production model_id is null.";
  if (status === "partial") return "Not every receipt was recomputed. A receipt may have no stamp, including a leading row, or a stamp may have no harness_stored. That is partial, not recomputed_match. This spec is not LIVE.";
  if (status === "not_recomputed") return "Shape-only. Stamp checked, nothing recomputed (not_recomputed). A mismatched stamp fails only when harness_stored is present. With no harness_stored the status stays not_recomputed. Production retain is false and the MCP initialize instructions exceed " + STORED_MAX + " bytes, so prod receipts carry no harness_stored. This spec is not LIVE.";
  return "Harness fingerprint not checked: no stamped receipts in this window (" + count + " receipt(s), checked " + checked + "). Receipts from before this spec are unchanged. This spec is not LIVE.";
}

/**
 * Shape-check stamped receipts. Recompute only when harness_stored has both fields.
 * recomputed_match is used only after a matching recompute. It means self-consistent
 * with harness_stored, not an outside check. A missing stamp is advisory: a cold
 * isolate does not stamp, and that does not fail verify.
 */
export async function checkHarnessFingerprints(receipts) {
  const errors = [];
  const advisory = [];
  let checked = 0;
  let recomputed = 0;
  let seen = false;
  const list = receipts || [];
  for (const rec of list) {
    if (!rec || typeof rec !== "object") continue;
    const fp = rec.harness_fingerprint;
    const hasFp = fp != null;
    const seq = rec.seq ?? null;
    if (seen && !hasFp) {
      advisory.push({ seq, code: "HARNESS-FINGERPRINT-ABSENT", advisory: true });
    }
    if (!hasFp && (rec.harness_stored == null || rec.harness_stored === undefined)) {
      continue;
    }
    if (hasFp) seen = true;
    checked++;
    if (carriesPrompt(fp, rec.harness_stored)) errors.push({ seq, error: "HARNESS-FINGERPRINT-PROMPT-TEXT" });
    if (!shapeOk(fp)) {
      errors.push({ seq, error: "HARNESS-FINGERPRINT-MALFORMED" });
      continue;
    }
    if (rec.harness_stored == null || rec.harness_stored === undefined) continue;
    if (!storedOk(rec.harness_stored)) {
      errors.push({ seq, error: "HARNESS-FINGERPRINT-STORED-BAD" });
      continue;
    }
    if (nestingDepth(rec.harness_stored) > MAX_SCHEMA_DEPTH) {
      errors.push({ seq, error: "HARNESS-FINGERPRINT-TOO-DEEP" });
      continue;
    }
    recomputed++;
    const again = await harnessFingerprint({
      system_prompt: rec.harness_stored.system_prompt,
      tool_schema: rec.harness_stored.tool_schema,
      harness_version: fp.harness_version,
      model_id: fp.model_id,
    });
    const changed = [];
    if (again.system_prompt_hash !== fp.system_prompt_hash) changed.push("system_prompt_hash");
    if (again.tool_schema_hash !== fp.tool_schema_hash) changed.push("tool_schema_hash");
    if (changed.length) errors.push({ seq, error: "HARNESS-FINGERPRINT-MISMATCH", changed });
  }
  const flagged = errors.length > 0;
  const total = list.filter((rec) => rec && typeof rec === "object").length;
  let status = "not_checked";
  if (flagged) {
    status = errors.some((e) => e.error === "HARNESS-FINGERPRINT-MISMATCH") ? "mismatch" : "malformed";
  } else if (checked > 0 && recomputed === total && recomputed > 0 && advisory.length === 0) status = "recomputed_match";
  else if (recomputed > 0) status = "partial";
  else if (checked > 0) status = "not_recomputed";
  if (advisory.length > 0 && status === "recomputed_match") status = "partial";
  const ok = status === "recomputed_match" ? true : status === "not_checked" || status === "not_recomputed" || status === "partial" ? null : false;
  return {
    spec: HARNESS_FINGERPRINT_SPEC,
    rib: "RIB-071",
    live: HARNESS_FINGERPRINT_LIVE,
    system_prompt_hash_of: HARNESS_FIELD_LABELS.system_prompt_hash_of,
    model_id_label: HARNESS_FIELD_LABELS.model_id,
    prod_harness_stored: false,
    prod_model_id: null,
    ok,
    status,
    checked,
    recomputed,
    receipts: list.length,
    errors,
    advisory_count: advisory.length,
    advisory: advisory.slice(0, HARNESS_ADVISORY_CAP),
    note: reportNote(status, checked, recomputed, list.length) + (advisory.length ? " Receipts with no fingerprint after a stamped receipt are listed in advisory. recomputed_match is withheld." : ""),
  };
}

/** Top-level verify summary. The list is capped. The count is the full advisory length. */
export function harnessAdvisorySummary(report) {
  const all = report && Array.isArray(report.advisory) ? report.advisory : [];
  const count = report && Number.isInteger(report.advisory_count) ? report.advisory_count : all.length;
  return {
    harness_status: report && report.status ? report.status : "not_checked",
    harness_ok: report ? report.ok : null,
    harness_advisory_count: count,
    harness_advisory_cap: HARNESS_ADVISORY_CAP,
    harness_advisory: all.slice(0, HARNESS_ADVISORY_CAP),
  };
}
