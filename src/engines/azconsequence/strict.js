/**
 * AZConsequence strict intake guards (in-isolate, pure JS, no I/O).
 *
 * The vendored reference kernel (./core.js) validates cross-field rules but
 * accepts unknown fields and cannot see duplicate JSON keys once a body has
 * been parsed. These guards run before the kernel:
 *   - bounded payload bytes (documented Runtime payload limit 65,536 bytes)
 *   - raw JSON text parsing that refuses duplicate object keys
 *   - strict unknown-field rejection against schemas/scenarios.schema.json
 *   - prototype-pollution key rejection (__proto__, constructor, prototype)
 *   - bounded nesting depth
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */

export const MAX_PAYLOAD_BYTES = 65_536;
export const MAX_DEPTH = 16;
export const POLLUTION_KEYS = Object.freeze(["__proto__", "constructor", "prototype"]);

export const CASE_FIELDS = Object.freeze([
  "schema_version",
  "case_id",
  "observation",
  "partition_asserted",
  "conditional_independence_asserted",
  "hypotheses",
  "evidence_groups",
  "sensitivity_grid",
]);
export const HYPOTHESIS_FIELDS = Object.freeze(["id", "prior", "other"]);
export const GROUP_FIELDS = Object.freeze(["id", "lineage_id", "availability", "likelihoods"]);

export class StrictError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const fail = (code, message) => {
  throw new StrictError(code, message);
};

export function byteLength(text) {
  return new TextEncoder().encode(String(text)).length;
}

export function assertBoundedBytes(value, label = "payload") {
  let text;
  try {
    text = typeof value === "string" ? value : JSON.stringify(value);
  } catch {
    fail("AZC-PAYLOAD-INVALID", label + " is not JSON-serializable");
  }
  const bytes = byteLength(text || "");
  if (bytes > MAX_PAYLOAD_BYTES) {
    fail("AZC-PAYLOAD-TOO-LARGE", label + " exceeds " + MAX_PAYLOAD_BYTES + " bytes (" + bytes + ")");
  }
  return bytes;
}

/** Strict JSON parser: refuses duplicate keys in any object and refuses trailing data. */
export function parseStrictJson(text) {
  if (typeof text !== "string") fail("AZC-JSON-INVALID", "case_json must be a string");
  assertBoundedBytes(text, "case_json");
  let i = 0;
  const n = text.length;
  const ws = () => {
    while (i < n && (text[i] === " " || text[i] === "\t" || text[i] === "\n" || text[i] === "\r")) i += 1;
  };
  const str = () => {
    if (text[i] !== '"') fail("AZC-JSON-INVALID", "expected string at " + i);
    let out = "";
    i += 1;
    while (i < n) {
      const c = text[i];
      if (c === '"') {
        i += 1;
        return out;
      }
      if (c === "\\") {
        const e = text[i + 1];
        const map = { '"': '"', "\\": "\\", "/": "/", b: "\b", f: "\f", n: "\n", r: "\r", t: "\t" };
        if (e === "u") {
          const hex = text.slice(i + 2, i + 6);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail("AZC-JSON-INVALID", "bad \\u escape at " + i);
          out += String.fromCharCode(parseInt(hex, 16));
          i += 6;
          continue;
        }
        if (!Object.hasOwn(map, e)) fail("AZC-JSON-INVALID", "bad escape at " + i);
        out += map[e];
        i += 2;
        continue;
      }
      if (c.charCodeAt(0) < 0x20) fail("AZC-JSON-INVALID", "control character in string at " + i);
      out += c;
      i += 1;
    }
    fail("AZC-JSON-INVALID", "unterminated string");
  };
  const value = (depth) => {
    if (depth > MAX_DEPTH) fail("AZC-DEPTH-LIMIT", "JSON nesting exceeds " + MAX_DEPTH);
    ws();
    const c = text[i];
    if (c === "{") {
      i += 1;
      const obj = {};
      const seen = new Set();
      ws();
      if (text[i] === "}") {
        i += 1;
        return obj;
      }
      for (;;) {
        ws();
        const key = str();
        if (seen.has(key)) fail("AZC-DUPLICATE-KEY", "duplicate JSON key " + JSON.stringify(key));
        seen.add(key);
        ws();
        if (text[i] !== ":") fail("AZC-JSON-INVALID", "expected ':' at " + i);
        i += 1;
        const v = value(depth + 1);
        Object.defineProperty(obj, key, { value: v, enumerable: true, writable: true, configurable: true });
        ws();
        if (text[i] === ",") {
          i += 1;
          continue;
        }
        if (text[i] === "}") {
          i += 1;
          return obj;
        }
        fail("AZC-JSON-INVALID", "expected ',' or '}' at " + i);
      }
    }
    if (c === "[") {
      i += 1;
      const arr = [];
      ws();
      if (text[i] === "]") {
        i += 1;
        return arr;
      }
      for (;;) {
        arr.push(value(depth + 1));
        ws();
        if (text[i] === ",") {
          i += 1;
          continue;
        }
        if (text[i] === "]") {
          i += 1;
          return arr;
        }
        fail("AZC-JSON-INVALID", "expected ',' or ']' at " + i);
      }
    }
    if (c === '"') return str();
    for (const [lit, v] of [["true", true], ["false", false], ["null", null]]) {
      if (text.startsWith(lit, i)) {
        i += lit.length;
        return v;
      }
    }
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
    if (m) {
      i += m[0].length;
      const num = Number(m[0]);
      if (!Number.isFinite(num)) fail("AZC-JSON-INVALID", "non-finite number");
      return num;
    }
    fail("AZC-JSON-INVALID", "unexpected token at " + i);
  };
  const out = value(0);
  ws();
  if (i !== n) fail("AZC-JSON-INVALID", "trailing data at " + i);
  return out;
}

function isPlainObject(v) {
  if (v === null || typeof v !== "object" || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

/** Walk any JSON-like value: reject pollution keys, non-plain objects, non-finite numbers, deep nesting. */
export function scanValue(value, path = "$", depth = 0) {
  if (depth > MAX_DEPTH) fail("AZC-DEPTH-LIMIT", path + " exceeds nesting depth " + MAX_DEPTH);
  if (typeof value === "number" && !Number.isFinite(value)) fail("AZC-NON-FINITE", path + " is not finite");
  if (Array.isArray(value)) {
    value.forEach((v, idx) => scanValue(v, path + "[" + idx + "]", depth + 1));
    return;
  }
  if (value && typeof value === "object") {
    if (!isPlainObject(value)) fail("AZC-PROTOTYPE-POLLUTION", path + " is not a plain JSON object");
    for (const key of Object.getOwnPropertyNames(value)) {
      if (POLLUTION_KEYS.includes(key)) fail("AZC-PROTOTYPE-POLLUTION", path + " carries forbidden key " + key);
      scanValue(value[key], path + "." + key, depth + 1);
    }
  }
}

function rejectUnknown(obj, allowed, path) {
  if (!isPlainObject(obj)) fail("AZC-CASE-INVALID", path + " must be an object");
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) fail("AZC-UNKNOWN-FIELD", path + " has unknown field " + JSON.stringify(key));
  }
}

/** Strict field allowlists for azc.scenarios.v1. Cross-field rules stay in the kernel. */
export function assertKnownCaseFields(input) {
  scanValue(input);
  rejectUnknown(input, CASE_FIELDS, "$");
  if (Array.isArray(input.hypotheses)) {
    input.hypotheses.forEach((h, idx) => {
      if (isPlainObject(h)) rejectUnknown(h, HYPOTHESIS_FIELDS, "$.hypotheses[" + idx + "]");
    });
  }
  if (Array.isArray(input.evidence_groups)) {
    input.evidence_groups.forEach((g, idx) => {
      if (!isPlainObject(g)) return;
      rejectUnknown(g, GROUP_FIELDS, "$.evidence_groups[" + idx + "]");
      if (g.likelihoods !== undefined && isPlainObject(g.likelihoods)) {
        for (const key of Object.keys(g.likelihoods)) {
          if (POLLUTION_KEYS.includes(key)) fail("AZC-PROTOTYPE-POLLUTION", "likelihoods carries forbidden key " + key);
        }
      }
    });
  }
}

/**
 * Resolve the case from an op payload. Accepts { case: {...} }, { case_json: "..." },
 * or the case object itself. case_json is parsed with duplicate-key rejection.
 */
export function caseFromPayload(payload) {
  const p = payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {};
  assertBoundedBytes(p);
  let input;
  if (typeof p.case_json === "string") {
    if (p.case !== undefined) fail("AZC-CASE-AMBIGUOUS", "send case or case_json, not both");
    input = parseStrictJson(p.case_json);
  } else if (p.case !== undefined) {
    input = p.case;
  } else if (p.schema_version !== undefined || p.hypotheses !== undefined) {
    input = p;
  } else {
    fail("AZC-CASE-REQUIRED", "case object or case_json string is required");
  }
  if (!isPlainObject(input)) fail("AZC-CASE-INVALID", "case must be a JSON object");
  assertKnownCaseFields(input);
  return input;
}
