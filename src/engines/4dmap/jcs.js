/**
 * RFC 8785 JCS helpers for 4DM-RECEIPT-V1 and 4DM-CROSS-LATTICE-V1.
 * Duplicate keys and non-finite numbers refuse before hashing.
 * Legacy 4DM-CARD canonicalization is unchanged and does not use this module.
 * Author: Aziel Eliab.
 */
import { canonicalize, sha256Hex } from "../../session-core.js";

export class JcsError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
    this.refused = true;
  }
}

const HEX64 = /^[a-f0-9]{64}$/;

export function isHex64(value) {
  return typeof value === "string" && HEX64.test(value);
}

export function jcsCanonicalize(value) {
  assertJcsValue(value);
  return canonicalize(value);
}

export function assertJcsValue(value, path = "$") {
  if (value === null) return;
  const t = typeof value;
  if (t === "string" || t === "boolean") return;
  if (t === "number") {
    if (!Number.isFinite(value)) throw new JcsError("4DM-JCS-NONFINITE", `${path} is not a finite JSON number`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => assertJcsValue(item, `${path}[${i}]`));
    return;
  }
  if (t === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) throw new JcsError("4DM-JCS-UNDEFINED", `${path}.${k} is undefined`);
      assertJcsValue(v, `${path}.${k}`);
    }
    return;
  }
  throw new JcsError("4DM-JCS-TYPE", `${path} has unsupported type ${t}`);
}

/** Parse JSON text and refuse duplicate object keys before JCS. */
export function parseJsonStrict(text) {
  if (typeof text !== "string") throw new JcsError("4DM-JCS-PARSE", "JSON text required");
  const parsed = JSON.parse(text);
  scanDuplicateKeys(text);
  assertJcsValue(parsed);
  return parsed;
}

function scanDuplicateKeys(text) {
  let i = 0;
  const skipWs = () => {
    while (i < text.length && (text[i] === " " || text[i] === "\n" || text[i] === "\r" || text[i] === "\t")) i += 1;
  };
  const parseString = () => {
    if (text[i] !== '"') throw new JcsError("4DM-JCS-PARSE", "expected string");
    i += 1;
    let out = "";
    while (i < text.length) {
      const c = text[i];
      if (c === '"') {
        i += 1;
        return out;
      }
      if (c === "\\") {
        out += c + (text[i + 1] || "");
        i += 2;
        continue;
      }
      out += c;
      i += 1;
    }
    throw new JcsError("4DM-JCS-PARSE", "unterminated string");
  };
  const parseValue = () => {
    skipWs();
    const c = text[i];
    if (c === "{") return parseObject();
    if (c === "[") return parseArray();
    if (c === '"') {
      parseString();
      return;
    }
    if (c === "t" || c === "f" || c === "n" || c === "-" || (c >= "0" && c <= "9")) {
      while (i < text.length && /[0-9eE+\-tnfalsu.]/.test(text[i])) i += 1;
      return;
    }
    throw new JcsError("4DM-JCS-PARSE", "invalid JSON value");
  };
  const parseArray = () => {
    i += 1;
    skipWs();
    if (text[i] === "]") {
      i += 1;
      return;
    }
    while (i < text.length) {
      parseValue();
      skipWs();
      if (text[i] === ",") {
        i += 1;
        continue;
      }
      if (text[i] === "]") {
        i += 1;
        return;
      }
      throw new JcsError("4DM-JCS-PARSE", "invalid array");
    }
  };
  const parseObject = () => {
    i += 1;
    skipWs();
    const seen = new Set();
    if (text[i] === "}") {
      i += 1;
      return;
    }
    while (i < text.length) {
      skipWs();
      const key = parseString();
      if (seen.has(key)) throw new JcsError("4DM-JCS-DUPKEY", `duplicate JSON key ${key}`);
      seen.add(key);
      skipWs();
      if (text[i] !== ":") throw new JcsError("4DM-JCS-PARSE", "expected colon");
      i += 1;
      parseValue();
      skipWs();
      if (text[i] === ",") {
        i += 1;
        continue;
      }
      if (text[i] === "}") {
        i += 1;
        return;
      }
      throw new JcsError("4DM-JCS-PARSE", "invalid object");
    }
  };
  parseValue();
  skipWs();
  if (i !== text.length) throw new JcsError("4DM-JCS-PARSE", "trailing JSON bytes");
}

export async function domainSeparatedHash(domain, core) {
  const jcs = jcsCanonicalize(core);
  const prefix = new TextEncoder().encode(String(domain));
  const body = new TextEncoder().encode(jcs);
  const buf = new Uint8Array(prefix.length + 1 + body.length);
  buf.set(prefix, 0);
  buf[prefix.length] = 0;
  buf.set(body, prefix.length + 1);
  return sha256Hex(buf);
}

export async function payloadHash(payload) {
  return sha256Hex(jcsCanonicalize(payload));
}
