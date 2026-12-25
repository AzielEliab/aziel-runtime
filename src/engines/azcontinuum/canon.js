/**
 * AZContinuum v0.1 canonical serialization (in-isolate, no I/O).
 * Not RFC 8785 / JCS. Matches standalone AZContinuum PROTOCOL.md.
 *
 * Author: Aziel Eliab only.
 */

export const SAFE_INT_MAX = Number.MAX_SAFE_INTEGER;
export const MAX_DEPTH = 16;
export const MAX_KEY_LEN = 64;
export const FORBIDDEN_KEYS = Object.freeze(["__proto__", "constructor", "prototype"]);
const FORBIDDEN = new Set(FORBIDDEN_KEYS);

export class CanonicalError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
    this.message = message;
  }
}

const fail = (code, message) => {
  throw new CanonicalError(code, message);
};

export function isHex64(value) {
  return typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
}

export function isHex128(value) {
  return typeof value === "string" && /^[0-9a-f]{128}$/.test(value);
}

export function requireHex64(value, name) {
  if (!isHex64(value)) fail("CANON_HEX", `${name} must be 64 lowercase hex characters`);
  return value;
}

function assertPlain(value, path) {
  if (value === null || typeof value !== "object") return;
  const proto = Object.getPrototypeOf(value);
  if (Array.isArray(value)) {
    if (proto !== Array.prototype) fail("PROTO_REFUSE", `non-plain prototype at ${path}`);
    return;
  }
  if (proto !== Object.prototype && proto !== null) {
    fail("PROTO_REFUSE", `non-plain prototype at ${path}`);
  }
}

function checkKey(key, path) {
  if (typeof key !== "string") fail("CANON_KEY", `non-string key at ${path}`);
  if (FORBIDDEN.has(key)) fail("CANON_FORBIDDEN_KEY", `forbidden key ${key} at ${path}`);
  if (!key.length || key.length > MAX_KEY_LEN) fail("CANON_KEY", `key length out of bounds at ${path}`);
  for (let i = 0; i < key.length; i += 1) {
    const code = key.charCodeAt(i);
    if (code < 0x21 || code > 0x7e) fail("CANON_KEY", `key is not bounded printable ASCII at ${path}`);
  }
}

export function checkValue(value, path = "$", depth = 1) {
  if (depth > MAX_DEPTH) fail("CANON_DEPTH", `JSON depth exceeds ${MAX_DEPTH}`);
  if (value === null || typeof value === "boolean") return;
  if (typeof value === "string") {
    for (let i = 0; i < value.length; i += 1) {
      const code = value.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdfff) fail("CANON_SURROGATE", `surrogate code point at ${path}`);
    }
    return;
  }
  if (typeof value === "number") {
    if (!Number.isInteger(value) || Math.abs(value) > SAFE_INT_MAX) {
      fail("CANON_FLOAT", `non-integer or unsafe number at ${path}`);
    }
    return;
  }
  if (Array.isArray(value)) {
    assertPlain(value, path);
    value.forEach((item, i) => checkValue(item, `${path}[${i}]`, depth + 1));
    return;
  }
  if (typeof value === "object") {
    assertPlain(value, path);
    const seen = new Set();
    for (const key of Object.getOwnPropertyNames(value)) {
      checkKey(key, `${path}.<key>`);
      if (seen.has(key)) fail("CANON_DUP", `duplicate key ${key}`);
      seen.add(key);
      checkValue(value[key], `${path}.${key}`, depth + 1);
    }
    return;
  }
  fail("CANON_TYPE", `unsupported type at ${path}`);
}

function escapeString(text) {
  let out = '"';
  for (const ch of text) {
    const code = ch.codePointAt(0);
    if (ch === '"') out += '\\"';
    else if (ch === "\\") out += "\\\\";
    else if (ch === "\b") out += "\\b";
    else if (ch === "\f") out += "\\f";
    else if (ch === "\n") out += "\\n";
    else if (ch === "\r") out += "\\r";
    else if (ch === "\t") out += "\\t";
    else if (code < 0x20 || code > 0x7e) out += `\\u${code.toString(16).padStart(4, "0")}`;
    else out += ch;
  }
  return out + '"';
}

function dumps(value) {
  if (value === null) return "null";
  if (value === true) return "true";
  if (value === false) return "false";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return escapeString(value);
  if (Array.isArray(value)) return `[${value.map(dumps).join(",")}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${escapeString(k)}:${dumps(value[k])}`).join(",")}}`;
}

export function canonicalDumps(value) {
  checkValue(value);
  return dumps(value);
}

export function canonicalBytes(value) {
  return new TextEncoder().encode(canonicalDumps(value));
}

/** Walk any JSON-like value and refuse pollution keys and non-plain prototypes. */
export function scanValue(value, path = "$", depth = 0) {
  if (depth > MAX_DEPTH) fail("CANON_DEPTH", `${path} exceeds nesting depth ${MAX_DEPTH}`);
  if (Array.isArray(value)) {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Array.prototype) fail("PROTO_REFUSE", `non-plain prototype at ${path}`);
    value.forEach((item, i) => scanValue(item, `${path}[${i}]`, depth + 1));
    return;
  }
  if (value && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) fail("PROTO_REFUSE", `non-plain prototype at ${path}`);
    for (const key of Object.getOwnPropertyNames(value)) {
      if (FORBIDDEN.has(key)) fail("CANON_FORBIDDEN_KEY", `${path} carries forbidden key ${key}`);
      scanValue(value[key], `${path}.${key}`, depth + 1);
    }
  }
}

export function parseStrict(text) {
  if (typeof text !== "string") fail("CANON_PARSE", "JSON text must be a string");
  let i = 0;
  const s = text;
  const skipWs = () => {
    while (i < s.length && (s[i] === " " || s[i] === "\n" || s[i] === "\r" || s[i] === "\t")) i += 1;
  };
  const parseString = () => {
    if (s[i] !== '"') fail("CANON_PARSE", "expected string");
    let out = "";
    i += 1;
    while (i < s.length) {
      const ch = s[i];
      if (ch === '"') {
        i += 1;
        return out;
      }
      if (ch === "\\") {
        const n = s[i + 1];
        i += 2;
        if (n === '"' || n === "\\" || n === "/") out += n;
        else if (n === "b") out += "\b";
        else if (n === "f") out += "\f";
        else if (n === "n") out += "\n";
        else if (n === "r") out += "\r";
        else if (n === "t") out += "\t";
        else if (n === "u") {
          const hex = s.slice(i, i + 4);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail("CANON_PARSE", "bad unicode escape");
          out += String.fromCharCode(parseInt(hex, 16));
          i += 4;
        } else fail("CANON_PARSE", "bad escape");
        continue;
      }
      out += ch;
      i += 1;
    }
    fail("CANON_PARSE", "unterminated string");
  };
  const parseValue = () => {
    skipWs();
    const ch = s[i];
    if (ch === "{") return parseObject();
    if (ch === "[") return parseArray();
    if (ch === '"') return parseString();
    if (s.startsWith("true", i)) {
      i += 4;
      return true;
    }
    if (s.startsWith("false", i)) {
      i += 5;
      return false;
    }
    if (s.startsWith("null", i)) {
      i += 4;
      return null;
    }
    const start = i;
    if (s[i] === "-") i += 1;
    if (s[i] === "0") i += 1;
    else if (s[i] >= "1" && s[i] <= "9") {
      while (s[i] >= "0" && s[i] <= "9") i += 1;
    } else fail("CANON_PARSE", "invalid JSON");
    if (s[i] === "." || s[i] === "e" || s[i] === "E") fail("CANON_FLOAT", "floating-point number is refused");
    const raw = s.slice(start, i);
    const num = Number(raw);
    if (!Number.isInteger(num) || Math.abs(num) > SAFE_INT_MAX) {
      fail("CANON_INT", "integer exceeds +/- (2^53-1)");
    }
    return num;
  };
  const parseArray = () => {
    i += 1;
    const arr = [];
    skipWs();
    if (s[i] === "]") {
      i += 1;
      return arr;
    }
    while (true) {
      arr.push(parseValue());
      skipWs();
      if (s[i] === "]") {
        i += 1;
        return arr;
      }
      if (s[i] !== ",") fail("CANON_PARSE", "expected comma in array");
      i += 1;
    }
  };
  const parseObject = () => {
    i += 1;
    const obj = Object.create(null);
    const seen = new Set();
    skipWs();
    if (s[i] === "}") {
      i += 1;
      return obj;
    }
    while (true) {
      skipWs();
      const key = parseString();
      checkKey(key, "$");
      if (seen.has(key)) fail("CANON_DUP", `duplicate JSON key ${key}`);
      seen.add(key);
      skipWs();
      if (s[i] !== ":") fail("CANON_PARSE", "expected colon");
      i += 1;
      obj[key] = parseValue();
      skipWs();
      if (s[i] === "}") {
        i += 1;
        return obj;
      }
      if (s[i] !== ",") fail("CANON_PARSE", "expected comma in object");
      i += 1;
    }
  };
  const value = parseValue();
  skipWs();
  if (i !== s.length) fail("CANON_PARSE", "trailing JSON content");
  checkValue(value);
  return value;
}
