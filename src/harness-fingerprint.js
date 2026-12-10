/**
 * RIB-071 / AZRT-HARNESS-FINGERPRINT-1.0 — harness fingerprint on run and session receipts.
 *
 * Each new receipt carries harness_fingerprint:
 *   system_prompt_hash   sha256 of the canonical system prompt
 *   tool_schema_hash     sha256 of the canonical tool schema (key order does not change it)
 *   harness_version      harness version string
 *   model_id             model id, or null when the run did not name one
 *
 * The fingerprint holds hashes only. Prompt text is not a fingerprint field.
 * When harness_stored is present, verify recomputes those hashes and flags a mismatch.
 * A diff names which of the four fields changed between two receipts.
 *
 * Not LIVE until an AZBot CLEAR. The check runs; live is false.
 * Hash-linked, sealed, and tamper-evident.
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

const HASH = /^[a-f0-9]{64}$/;
const VERSION_RE = /^[A-Za-z0-9._:+-]{1,64}$/;
const MODEL_RE = /^[A-Za-z0-9._:@-]{1,160}$/;

const DEFAULTS = Object.freeze({
  system_prompt: "",
  tool_schema: Object.freeze({ spec: HARNESS_FINGERPRINT_SPEC, tools: Object.freeze([]) }),
  harness_version: "2.0.0-rc1",
  model_id: null,
  retain: false,
});

let current = { ...DEFAULTS, tool_schema: { spec: HARNESS_FINGERPRINT_SPEC, tools: [] } };
let hashCache = null;

function cleanVersion(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return VERSION_RE.test(text) ? text : null;
}

function cleanModel(value) {
  if (value == null || value === "") return null;
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!MODEL_RE.test(text)) return null;
  if (text.includes("..")) return null;
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(text)) return null;
  return text;
}

/** Parsed tool schema. JSON text is parsed so key order cannot change the hash. */
export function toolSchemaValue(schema) {
  if (schema == null) return { spec: HARNESS_FINGERPRINT_SPEC, tools: [] };
  if (typeof schema === "string") {
    const trimmed = schema.trim();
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

export function resetHarnessInputs() {
  current = { ...DEFAULTS, tool_schema: { spec: HARNESS_FINGERPRINT_SPEC, tools: [] } };
  hashCache = null;
}

/** Register the harness this process stamps. retain keeps a small copy for verify. */
export function setHarnessInputs(src = {}) {
  const next = src && typeof src === "object" ? src : {};
  current = {
    system_prompt: typeof next.system_prompt === "string" ? next.system_prompt : DEFAULTS.system_prompt,
    tool_schema: next.tool_schema !== undefined ? next.tool_schema : DEFAULTS.tool_schema,
    harness_version: cleanVersion(next.harness_version) || DEFAULTS.harness_version,
    model_id: cleanModel(next.model_id),
    retain: next.retain === true,
  };
  hashCache = null;
  return currentHarnessInputs();
}

export function currentHarnessInputs() {
  return {
    system_prompt: current.system_prompt,
    tool_schema: current.tool_schema,
    harness_version: current.harness_version,
    model_id: current.model_id,
    retain: current.retain === true,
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
  if (hashCache && hashCache.prompt === text && hashCache.schema === value) return hashCache.hashes;
  const hashes = {
    system_prompt_hash: await hashSystemPrompt(text),
    tool_schema_hash: await hashCanonical(value),
  };
  hashCache = { prompt: text, schema: value, hashes };
  return hashes;
}

/**
 * Four-field fingerprint. Hashes only. Prompt text is not copied into the result.
 * @param {{ system_prompt?: string, tool_schema?: unknown, harness_version?: string, model_id?: string|null }} src
 */
export async function harnessFingerprint(src = {}) {
  const prompt = typeof src.system_prompt === "string" ? src.system_prompt : "";
  const hashes = await cachedHashes(prompt, src.tool_schema);
  return {
    system_prompt_hash: hashes.system_prompt_hash,
    tool_schema_hash: hashes.tool_schema_hash,
    harness_version: cleanVersion(src.harness_version) || DEFAULTS.harness_version,
    model_id: cleanModel(src.model_id),
  };
}

function storedCopy(src) {
  if (!src || src.retain !== true) return null;
  const stored = {};
  if (typeof src.system_prompt === "string") stored.system_prompt = src.system_prompt;
  if (src.tool_schema !== undefined) stored.tool_schema = toolSchemaValue(src.tool_schema);
  if (!Object.keys(stored).length) return null;
  let text = "";
  try {
    text = JSON.stringify(stored);
  } catch {
    return null;
  }
  if (!text || text.length > STORED_MAX) return null;
  return JSON.parse(text);
}

/**
 * Stamp partial in place. Caller-supplied fingerprint fields are not accepted here;
 * appendReceipt strips them before calling this.
 */
export async function attachHarnessFingerprint(partial, { model_id, harness_version, material = null } = {}) {
  const src = material && typeof material === "object" ? { ...current, ...material } : current;
  const version = cleanVersion(harness_version) || cleanVersion(src.harness_version) || DEFAULTS.harness_version;
  const model = model_id !== undefined ? model_id : src.model_id;
  partial.harness_fingerprint = await harnessFingerprint({
    system_prompt: typeof src.system_prompt === "string" ? src.system_prompt : "",
    tool_schema: src.tool_schema,
    harness_version: version,
    model_id: model,
  });
  const stored = storedCopy({
    system_prompt: src.system_prompt,
    tool_schema: src.tool_schema,
    retain: src.retain === true,
  });
  if (stored) partial.harness_stored = stored;
  else delete partial.harness_stored;
  return partial.harness_fingerprint;
}

export function readFingerprint(src) {
  if (!src || typeof src !== "object") return null;
  const fp = src.harness_fingerprint && typeof src.harness_fingerprint === "object" ? src.harness_fingerprint : null;
  const bag = fp || src;
  if (!FINGERPRINT_FIELDS.every((key) => Object.prototype.hasOwnProperty.call(bag, key))) return null;
  const out = {};
  for (const key of FINGERPRINT_FIELDS) out[key] = bag[key] ?? null;
  return out;
}

/** Which fingerprint fields differ. The result never includes prompt text. */
export function diffHarnessFingerprints(left, right) {
  const a = readFingerprint(left);
  const b = readFingerprint(right);
  if (!a || !b) {
    return {
      ok: false,
      code: "HARNESS-DIFF-INPUT",
      spec: HARNESS_FINGERPRINT_SPEC,
      rib: "RIB-071",
      live: HARNESS_FINGERPRINT_LIVE,
      hash_linked: true,
      sealed: true,
      tamper_evident: true,
      changed: [],
      fields: {},
      same: false,
    };
  }
  const fields = {};
  const changed = [];
  for (const key of FINGERPRINT_FIELDS) {
    const from = a[key] ?? null;
    const to = b[key] ?? null;
    const fieldChanged = from !== to;
    fields[key] = { from, to, changed: fieldChanged };
    if (fieldChanged) changed.push(key);
  }
  return {
    ok: true,
    spec: HARNESS_FINGERPRINT_SPEC,
    rib: "RIB-071",
    live: HARNESS_FINGERPRINT_LIVE,
    hash_linked: true,
    sealed: true,
    tamper_evident: true,
    same: changed.length === 0,
    changed,
    fields,
  };
}

export function harnessDiffFromBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { status: 400, body: diffHarnessFingerprints(null, null) };
  }
  const diff = diffHarnessFingerprints(body.left ?? body.a ?? null, body.right ?? body.b ?? null);
  return { status: diff.ok ? 200 : 400, body: diff };
}

function shapeOk(fp) {
  if (!fp || typeof fp !== "object" || Array.isArray(fp)) return false;
  const keys = Object.keys(fp);
  if (keys.length !== FINGERPRINT_FIELDS.length) return false;
  if (!FINGERPRINT_FIELDS.every((key) => keys.includes(key))) return false;
  if (!HASH.test(String(fp.system_prompt_hash || ""))) return false;
  if (!HASH.test(String(fp.tool_schema_hash || ""))) return false;
  if (!cleanVersion(fp.harness_version)) return false;
  if (!(fp.model_id == null || cleanModel(fp.model_id))) return false;
  return true;
}

function carriesPrompt(fp, stored) {
  if (!fp || typeof fp !== "object") return false;
  const extra = Object.keys(fp).some((key) => !FINGERPRINT_FIELDS.includes(key));
  if (extra) return true;
  const prompt = stored && typeof stored.system_prompt === "string" ? stored.system_prompt : "";
  if (prompt && Object.values(fp).some((value) => value === prompt)) return true;
  return false;
}

function reportNote(flagged, checked, recomputed, count) {
  if (flagged) return "Harness fingerprint mismatch. The finding is hash-linked and sealed. This spec is not LIVE.";
  if (recomputed) return "Harness fingerprint recomputed from the stored prompt or schema over " + recomputed + " receipt(s). This spec is not LIVE.";
  if (checked) return "Harness fingerprint present on " + checked + " receipt(s). No stored prompt or schema to recompute. This spec is not LIVE.";
  return "Harness fingerprint NOT checked: no stamped receipts in this window (" + count + " receipt(s)). Receipts sealed before this spec are unchanged. This spec is not LIVE.";
}

/**
 * Recompute from harness_stored when that copy is present. Receipts with no fingerprint are skipped.
 */
export async function checkHarnessFingerprints(receipts) {
  const errors = [];
  let checked = 0;
  let recomputed = 0;
  const list = receipts || [];
  for (const rec of list) {
    if (!rec || typeof rec !== "object") continue;
    const fp = rec.harness_fingerprint;
    const stored = rec.harness_stored;
    if (fp == null && (stored == null || stored === undefined)) continue;
    const seq = rec.seq ?? null;
    checked++;
    if (carriesPrompt(fp, stored)) errors.push({ seq, error: "HARNESS-FINGERPRINT-PROMPT-TEXT" });
    if (!shapeOk(fp)) {
      errors.push({ seq, error: "HARNESS-FINGERPRINT-MALFORMED" });
      continue;
    }
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) continue;
    const hasPrompt = Object.prototype.hasOwnProperty.call(stored, "system_prompt");
    const hasSchema = Object.prototype.hasOwnProperty.call(stored, "tool_schema");
    if (!hasPrompt && !hasSchema) continue;
    recomputed++;
    const again = await harnessFingerprint({
      system_prompt: hasPrompt && typeof stored.system_prompt === "string" ? stored.system_prompt : "",
      tool_schema: hasSchema ? stored.tool_schema : undefined,
      harness_version: fp.harness_version,
      model_id: fp.model_id,
    });
    const changed = [];
    if (hasPrompt && again.system_prompt_hash !== fp.system_prompt_hash) changed.push("system_prompt_hash");
    if (hasSchema && again.tool_schema_hash !== fp.tool_schema_hash) changed.push("tool_schema_hash");
    if (changed.length) errors.push({ seq, error: "HARNESS-FINGERPRINT-MISMATCH", changed });
  }
  const flagged = errors.length > 0;
  return {
    spec: HARNESS_FINGERPRINT_SPEC,
    rib: "RIB-071",
    live: HARNESS_FINGERPRINT_LIVE,
    hash_linked: true,
    sealed: true,
    tamper_evident: true,
    ok: flagged ? false : checked ? true : null,
    status: flagged ? "mismatch" : checked ? "verified" : "not_checked",
    checked,
    recomputed,
    receipts: list.length,
    errors,
    note: reportNote(flagged, checked, recomputed, list.length),
  };
}
