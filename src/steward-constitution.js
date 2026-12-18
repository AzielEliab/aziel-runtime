/**
 * STEWARDSHIP-1.0 constitution check, local steward receipts, cross-runtime
 * exchange receipts, and stub ensemble compare.
 *
 * A `live: true` entry in docs/steward-constitution.json means this repository
 * runs that check. It does not mark the stewardship protocol as LIVE fabric.
 * Real model adapters stay unwired. This module does not append the corpus
 * receipt chain, open a socket, mint a key, or spend.
 *
 * Not imported by src/index.js. Not a Worker route. Not an MCP tool.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 * SPDX-License-Identifier: Apache-2.0
 */
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { LATTICE_GENESIS, isHex64, latticeDocumentHash, planLattice, verifyLattice } from "./dual-lattice.js";
import { canonicalize, sha256Hex } from "./session-core.js";

export const PUBLIC_IDENTITY = "Aziel Eliab";
export const PUBLIC_AKA = "Aziel Elroi Eliab";
export const LAMB_CONSTITUTION = "Lamb Lens v1.0 — Service → Clarity → Peace";
export const STEWARD_RECEIPT_SPEC = "STEWARD-ACTION-1.0";
export const INTEROP_SPEC = "STEWARD-INTEROP-1.0";
export const MODEL_RUN_SPEC = "STEWARD-MODEL-RUN-1.0";
export const ENSEMBLE_OUTCOME_SPEC = "STEWARD-ENSEMBLE-OUTCOME-1.0";
export const STEWARD_ACTIONS = Object.freeze([
  "deploy",
  "key_rotation",
  "rule_change",
  "steward_add",
  "steward_remove",
  "liveness_checkin",
  "succession_witness",
]);
export const REAL_ADAPTERS = Object.freeze([
  Object.freeze({ id: "gpt", maker: "openai", local: false, live: false, wired: false, kind: "real", version: "unwired", calls_network: false }),
  Object.freeze({ id: "grok", maker: "xai", local: false, live: false, wired: false, kind: "real", version: "unwired", calls_network: false }),
  Object.freeze({ id: "ollama", maker: "ollama", local: true, live: false, wired: false, kind: "real", version: "unwired", calls_network: false }),
]);

const RECEIPT_SPECS = new Set([STEWARD_RECEIPT_SPEC, INTEROP_SPEC, MODEL_RUN_SPEC, ENSEMBLE_OUTCOME_SPEC]);
const REAL_IDS = new Set(REAL_ADAPTERS.map((row) => row.id));
const ADAPTER_KEYS = Object.freeze(["id", "maker", "local", "live", "wired", "kind", "version", "calls_network"]);
const HANDLE_RE = /^[a-z0-9][a-z0-9._-]{0,79}$/;
const MARKERS = new Set([
  "GUARDIAN-ALWAYS-ON",
  "legal_name",
  "paid_terminal: false",
  "public_icann_registrar: false",
  LAMB_CONSTITUTION,
  "authority_moved: false",
  "STEWARD-LIVE-WITHOUT-CODE",
  "STEWARD-ACTION-1.0",
  "STEWARD-INTEROP-UNTRUSTED",
  "STEWARD-ENSEMBLE-OUTCOME-1.0",
  "STEWARD-ADAPTER-NOT-LIVE",
]);
const FORBIDDEN_KEYS = new Set([
  "legal_name",
  "home_address",
  "street_address",
  "private_key",
  "secret",
  "seed",
  "mnemonic",
  "signature",
  "signatures",
]);
const PEM_RE = /-----BEGIN [A-Z ]*PRIVATE KEY-----/;
const STREET_STOP = "day|the|a|an|to|of|for|and|or|map|time|step|forward|checks|new|old|this|that";
const STREET_WORD = "street|road|lane|avenue|drive|close|court|place|terrace|boulevard";
const STREET_ABBR = "st|rd|ln|ave|dr|way|blvd";
const STREET_NAME = `(?!(?:${STREET_STOP})\\b)[a-z0-9][a-z0-9.'-]*`;
const STREET_RE = new RegExp(
  `\\b\\d{1,5}[a-z]?\\s+${STREET_NAME}(?:\\s+${STREET_NAME}){0,3}\\s+(?:${STREET_WORD})\\b` +
  `|\\b\\d{1,5}[a-z]?\\s+${STREET_NAME}(?:\\s+${STREET_NAME}){0,2}\\s+(?:${STREET_ABBR})\\b` +
  `|\\b\\d{1,5}[a-z]?\\s+${STREET_NAME}-(?:${STREET_WORD}|${STREET_ABBR})\\b`,
  "i",
);
const PHONE_RE = /(?:\(\d{3}\)[-.\s]?\d{3}[-.\s]?\d{4}|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\+\d{1,3}(?:[\s.-]\d{2,4}){2,4}|\b\d{10}\b)/;
const PO_BOX_RE = /\b(?:p\.?\s*o\.?|post\s+office)\s+box\s+#?\d{1,6}\b/i;
const NAME_RE = /\b\p{Lu}[\p{Ll}\p{M}]{1,}[ \t]+\p{Lu}[\p{Ll}\p{M}]{1,}\b/gu;
const CAPS_NAME_RE = /\b[A-Z]{2,}(?:[ \t]+[A-Z]{2,})+\b/g;
const CUE_NAME_RE = /\b(?:my name is|name is)\s+[a-z]{2,}(?:\s+[a-z]{2,})+/i;
const DOTTED_RE = /\b[\p{L}]{3,}\.[\p{L}]{3,}\b/gu;
const MARKER_EDGE = /[A-Za-z0-9_.-]/;
const PRIVATE_FACT_RE = [
  PEM_RE,
  STREET_RE,
  /home address\s*:\s*\S/i,
  /legal name\s*:\s*\S/i,
  /"legal_name"\s*:\s*"/i,
  /"home_address"\s*:\s*"/i,
  /\b(private[_ -]?key|mnemonic|seed phrase)\b/i,
];
const ALLOWED_PHRASES = new Set([
  "aziel eliab", "aziel elroi", "elroi eliab", "digital guardian", "lamb lens", "software heritage",
  "primary secondary", "dual lock", "domain key", "paid satellite", "pull request", "reviewed pull",
  "deploy worker", "systemic auditor", "github releases", "the guardian", "the worker",
  "service clarity", "clarity peace",
]);
const DOTTED_STOP = new Set([
  "body", "spec", "row", "hash", "prev", "input", "output", "public", "append", "live", "model", "actor",
  "detail", "error", "code", "test", "docs", "src", "json", "node", "true", "false", "null", "function",
  "return", "const", "await", "assert", "import", "export", "string", "object", "array", "value", "index",
  "length", "status", "action", "author", "identity", "primary", "secondary", "lattice", "receipt",
  "parse", "from", "keys", "text", "read", "file", "path", "name", "type", "data", "item", "list", "meta",
  "scripts", "verify", "stewardship", "github", "com", "mjs", "www", "http", "https", "glama", "mcp", "workers", "dev", "net",
]);
const KNOWN_KEYS = new Set([
  "actions", "activation", "adapters", "adapters_not_live", "aka", "always_on", "arithmetic", "audits_others", "author",
  "authority_moved", "calls_network", "can_disable", "cap7", "code", "constitution_string", "corpus_append",
  "deposited_by_this_spec", "ensemble", "external_is_untrusted", "external_may_mark_live", "external_may_write_constitution",
  "filled", "fork", "full_source", "guardian", "holds_all", "holds_keys", "home_address_published", "human_review_on_disagreement",
  "id", "identity", "interop", "is_icann", "kind", "lamb_lens", "lapse_days", "lattice", "legal_name_published", "listing",
  "live", "local", "local_receipt", "m", "majority_vote", "maker", "marker", "mirrors", "n", "network_call",
  "nothing_live_without_code", "off_switch", "order", "owner_ok_path", "paid_calls", "paid_satellite", "primary",
  "public_append", "public_icann", "public_icann_registrar", "public_identity", "real_adapters_live", "remote_session",
  "require_distinct_makers", "require_local", "reversible", "role", "runnable", "scope", "secondary", "single_heir",
  "slots", "spec", "spend", "status", "succession", "systemic_auditor", "test", "threshold", "threats", "url", "version",
  "wired", "without_owner_ok",
]);
const ROOT_KEYS = new Set(["spec", "status", "live", "author", "public_identity", "aka", "legal_name_published", "home_address_published", "single_heir", "actions", "threshold", "guardian", "lamb_lens", "identity", "spend", "cap7", "nothing_live_without_code", "succession", "lattice", "fork", "interop", "ensemble", "threats"]);
const THRESHOLD_KEYS = new Set(["status", "live", "m", "n", "holds_keys", "slots"]);
const SLOT_KEYS = new Set(["role", "kind", "filled", "holds_all"]);
const GUARDIAN_KEYS = new Set(["id", "status", "live", "can_disable", "always_on", "off_switch", "audits_others", "scope", "code", "marker", "test", "systemic_auditor"]);
const STATUS_LIVE_KEYS = new Set(["status", "live"]);
const LAMB_KEYS = new Set(["status", "live", "order", "constitution_string", "code", "marker", "test"]);
const IDENTITY_KEYS = new Set(["status", "live", "public_identity", "legal_name_published", "home_address_published", "code", "marker", "test"]);
const SPEND_KEYS = new Set(["status", "live", "without_owner_ok", "owner_ok_path", "paid_satellite", "spend", "code", "marker", "test"]);
const CAP7_KEYS = new Set(["status", "live", "is_icann", "public_icann", "public_icann_registrar", "code", "marker", "test"]);
const IMPLEMENTED_KEYS = new Set(["status", "live", "code", "marker", "test"]);
const SUCCESSION_KEYS = new Set(["status", "live", "lapse_days", "reversible", "activation", "arithmetic"]);
const ARITHMETIC_KEYS = new Set(["status", "live", "authority_moved", "code", "marker", "test"]);
const LATTICE_KEYS = new Set(["spec", "primary", "secondary", "local_receipt", "corpus_append"]);
const LOCAL_RECEIPT_KEYS = new Set(["status", "live", "spec", "public_append", "code", "marker", "test"]);
const CORPUS_KEYS = new Set(["status", "live", "public_append"]);
const FORK_KEYS = new Set(["status", "live", "mirrors"]);
const MIRROR_KEYS = new Set(["id", "url", "listing", "deposited_by_this_spec", "full_source"]);
const INTEROP_KEYS = new Set(["status", "live", "external_is_untrusted", "external_may_write_constitution", "external_may_mark_live", "network_call", "public_append", "code", "marker", "test", "remote_session"]);
const ENSEMBLE_KEYS = new Set(["status", "live", "majority_vote", "human_review_on_disagreement", "require_local", "require_distinct_makers", "real_adapters_live", "paid_calls", "runnable", "public_append", "code", "marker", "test", "adapters_not_live", "adapters"]);
const THREAT_KEYS = new Set(["id", "live"]);
const ACTOR_KEYS = new Set(["id", "kind"]);
const STEWARD_BODY_KEYS = new Set(["spec", "action", "actor", "witnesses", "detail", "prev_hash", "at", "author", "identity", "public_append", "live", "authority_moved", "activation", "signatures_checked", "quorum"]);
const INTEROP_BODY_KEYS = new Set(["spec", "peer", "direction", "payload_hash", "trust", "constitution_write", "live_mark", "refused", "code", "applied", "prev_hash", "at", "author", "identity", "public_append", "live"]);
const MODEL_BODY_KEYS = new Set(["spec", "model", "input_hash", "output_hash", "adapter", "calls_network", "prev_hash", "at", "author", "identity", "public_append", "live"]);
const MODEL_KEYS = new Set(["id", "version", "maker", "local"]);
const OUTCOME_BODY_KEYS = new Set(["spec", "input_hash", "run_hashes", "agreement", "disagreement", "human_review", "decision", "majority_vote", "outcome_hash", "prev_hash", "at", "author", "identity", "public_append", "live"]);

export class StewardError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "StewardError";
    this.code = code;
  }
}

function repoRoot() {
  return fileURLToPath(new URL("..", import.meta.url));
}

export function constitutionPath() {
  return fileURLToPath(new URL("../docs/steward-constitution.json", import.meta.url));
}

function safeRel(rel) {
  if (typeof rel !== "string" || !/^[a-z0-9][a-z0-9._/-]*$/i.test(rel) || rel.includes("..") || rel.startsWith("/")) {
    throw new StewardError("STEWARD-PATH", "A constitution path stays inside the repo.");
  }
  return rel;
}

function absPath(root, rel) {
  const base = resolve(root);
  const abs = resolve(base, safeRel(rel));
  if (abs !== base && !abs.startsWith(base + sep)) {
    throw new StewardError("STEWARD-PATH", "A constitution path stays inside the repo.");
  }
  return abs;
}

function openInside(root, rel) {
  const abs = absPath(root, rel);
  let st;
  try {
    st = lstatSync(abs);
  } catch (err) {
    if (err instanceof StewardError) throw err;
    return null;
  }
  if (st.isSymbolicLink()) {
    throw new StewardError("STEWARD-PATH", "A constitution path is not a symlink.");
  }
  let realRoot;
  let real;
  try {
    realRoot = realpathSync(root);
    real = realpathSync(abs);
  } catch (err) {
    if (err instanceof StewardError) throw err;
    return null;
  }
  if (real !== realRoot && !real.startsWith(realRoot + sep)) {
    throw new StewardError("STEWARD-PATH", "A constitution path stays inside the repo.");
  }
  return { abs, isFile: st.isFile() };
}

function defaultExists(root, rel) {
  const opened = openInside(root, rel);
  return Boolean(opened && opened.isFile);
}

function defaultRead(root, rel) {
  const opened = openInside(root, rel);
  if (!opened || !opened.isFile) {
    throw new StewardError("STEWARD-PATH", "A constitution path stays inside the repo.");
  }
  return readFileSync(opened.abs, "utf8");
}

function sameOrder(order) {
  return Array.isArray(order) && order.length === 3 && order[0] === "Service" && order[1] === "Clarity" && order[2] === "Peace";
}

function checkStatus(value, root, opts, isRoot) {
  const status = value.status;
  if (status != null && status !== "implemented" && status !== "spec" && status !== "mixed") {
    throw new StewardError("STEWARD-STATUS", "Status is implemented, spec, or mixed.");
  }
  if (status === "mixed") {
    if (!isRoot || value.spec !== "STEWARDSHIP-1.0" || value.live !== false || value.code != null) {
      throw new StewardError("STEWARD-STATUS", "Mixed status is the document root only, with live false.");
    }
    return;
  }
  if (status === "spec" || (value.live === false && status !== "implemented")) {
    if (value.live !== false) throw new StewardError("STEWARD-SPEC-LIVE", "A spec entry stays live false.");
    if (value.code != null || value.marker != null) {
      throw new StewardError("STEWARD-SPEC-HAS-CODE", "A spec entry does not point at code.");
    }
    return;
  }
  if (status === "implemented" || value.live === true) {
    if (value.live !== true || status !== "implemented") {
      throw new StewardError("STEWARD-LIVE-WITHOUT-CODE", "A live entry is status implemented and names code.");
    }
    if (typeof value.code !== "string" || typeof value.test !== "string" || !MARKERS.has(value.marker)) {
      throw new StewardError("STEWARD-LIVE-WITHOUT-CODE", "A live entry is status implemented and names code.");
    }
    const code = safeRel(value.code);
    const test = safeRel(value.test);
    const exists = opts.exists || defaultExists;
    const readText = opts.readText || defaultRead;
    if (!exists(root, code)) throw new StewardError("STEWARD-LIVE-CODE-MISSING", `Missing code file ${code}.`);
    if (!exists(root, test)) throw new StewardError("STEWARD-LIVE-TEST-MISSING", `Missing test file ${test}.`);
    if (!markerPresent(stripJsComments(readText(root, code)), value.marker)) {
      throw new StewardError("STEWARD-LIVE-MARKER-MISSING", `Code file ${code} does not contain the marker for this live entry.`);
    }
  }
}

function walk(value, root, opts, isRoot) {
  if (typeof value === "string") {
    const hit = scanIdentity(value);
    if (hit) throw new StewardError(hit, "A constitution string holds a name, address, phone, or email.");
    return;
  }
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) walk(item, root, opts, false);
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    if (forbiddenKey(key) && child != null) {
      throw new StewardError("STEWARD-NO-KEY-CUSTODY", "The constitution stores no legal name, home address, key, or signature.");
    }
    if (typeof child === "string") {
      const hit = scanIdentity(child);
      if (hit) throw new StewardError(hit, "A constitution string holds a name, address, phone, or email.");
    }
    if (key === "public_append" && child === true) {
      throw new StewardError("STEWARD-PUBLIC-APPEND", "This slice does not append the public receipt chain.");
    }
    if (key === "public_identity" && child !== PUBLIC_IDENTITY) {
      throw new StewardError("STEWARD-IDENTITY", "Public identity is Aziel Eliab.");
    }
  }
  if (Object.prototype.hasOwnProperty.call(value, "status") || Object.prototype.hasOwnProperty.call(value, "live")) {
    checkStatus(value, root, opts, isRoot);
  }
  for (const child of Object.values(value)) walk(child, root, opts, false);
}

function validateThreshold(th) {
  if (!th || th.live !== false || th.status !== "spec" || th.holds_keys !== false) {
    throw new StewardError("STEWARD-THRESHOLD", "Threshold custody holds no keys and stays spec.");
  }
  if (!Number.isInteger(th.m) || !Number.isInteger(th.n) || th.m < 2 || th.n < th.m) {
    throw new StewardError("STEWARD-THRESHOLD", "Threshold is M-of-N with M at least 2.");
  }
  if (!Array.isArray(th.slots) || th.slots.length !== th.n) {
    throw new StewardError("STEWARD-THRESHOLD", "Slot count equals N.");
  }
  let human = 0;
  let bot = 0;
  for (const slot of th.slots) {
    if (!slot || slot.holds_all !== false) throw new StewardError("STEWARD-THRESHOLD", "No slot holds every authority.");
    if (slot.kind === "human") human += 1;
    else if (slot.kind === "bot") bot += 1;
    else throw new StewardError("STEWARD-THRESHOLD", "A slot is a human or a bot.");
    if (slot.filled !== false || slot.id != null) {
      throw new StewardError("STEWARD-THRESHOLD", "This file appoints no steward.");
    }
  }
  if (human < 1 || bot < 1) throw new StewardError("STEWARD-THRESHOLD", "The split includes a human slot and a bot slot.");
}

function validateAdapters(doc) {
  const rows = doc.ensemble && doc.ensemble.adapters;
  if (!Array.isArray(rows) || rows.length !== REAL_ADAPTERS.length) {
    throw new StewardError("STEWARD-ADAPTER-NOT-LIVE", "Constitution adapters drifted from the unwired list.");
  }
  for (let i = 0; i < rows.length; i += 1) {
    const got = rows[i];
    const want = REAL_ADAPTERS[i];
    const keys = Object.keys(got).sort();
    if (keys.length !== ADAPTER_KEYS.length || ADAPTER_KEYS.some((key) => !keys.includes(key))) {
      throw new StewardError("STEWARD-ADAPTER-NOT-LIVE", "A real adapter row is the unwired list and nothing more.");
    }
    for (const key of ADAPTER_KEYS) {
      if (got[key] !== want[key]) {
        throw new StewardError("STEWARD-ADAPTER-NOT-LIVE", "Constitution adapters drifted from the unwired list.");
      }
    }
  }
}

function markerPresent(text, marker) {
  if (typeof text !== "string" || typeof marker !== "string" || marker.length === 0) return false;
  let from = 0;
  while (from <= text.length - marker.length) {
    const at = text.indexOf(marker, from);
    if (at < 0) return false;
    const before = at > 0 ? text[at - 1] : "";
    const after = at + marker.length < text.length ? text[at + marker.length] : "";
    if (!MARKER_EDGE.test(before) && !MARKER_EDGE.test(after)) return true;
    from = at + 1;
  }
  return false;
}

function hasPrivateFact(text) {
  return typeof text === "string" && PRIVATE_FACT_RE.some((re) => re.test(text));
}

function assertClosed(obj, allowed) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new StewardError("STEWARD-SCHEMA", "The constitution schema rejects extra keys.");
  }
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_KEYS.has(key) && obj[key] != null) {
      throw new StewardError("STEWARD-NO-KEY-CUSTODY", "The constitution stores no legal name, home address, key, or signature.");
    }
    if (!allowed.has(key)) {
      throw new StewardError("STEWARD-SCHEMA", "The constitution schema rejects extra keys.");
    }
  }
}

function closeIf(obj, allowed) {
  if (obj == null) return;
  assertClosed(obj, allowed);
}

function closeDocument(doc) {
  assertClosed(doc, ROOT_KEYS);
  closeIf(doc.threshold, THRESHOLD_KEYS);
  if (Array.isArray(doc.threshold && doc.threshold.slots)) {
    for (const slot of doc.threshold.slots) closeIf(slot, SLOT_KEYS);
  }
  closeIf(doc.guardian, GUARDIAN_KEYS);
  closeIf(doc.guardian && doc.guardian.systemic_auditor, STATUS_LIVE_KEYS);
  closeIf(doc.lamb_lens, LAMB_KEYS);
  closeIf(doc.identity, IDENTITY_KEYS);
  closeIf(doc.spend, SPEND_KEYS);
  closeIf(doc.cap7, CAP7_KEYS);
  closeIf(doc.nothing_live_without_code, IMPLEMENTED_KEYS);
  closeIf(doc.succession, SUCCESSION_KEYS);
  closeIf(doc.succession && doc.succession.arithmetic, ARITHMETIC_KEYS);
  closeIf(doc.lattice, LATTICE_KEYS);
  closeIf(doc.lattice && doc.lattice.local_receipt, LOCAL_RECEIPT_KEYS);
  closeIf(doc.lattice && doc.lattice.corpus_append, CORPUS_KEYS);
  closeIf(doc.fork, FORK_KEYS);
  if (Array.isArray(doc.fork && doc.fork.mirrors)) {
    for (const mirror of doc.fork.mirrors) closeIf(mirror, MIRROR_KEYS);
  }
  closeIf(doc.interop, INTEROP_KEYS);
  closeIf(doc.interop && doc.interop.remote_session, STATUS_LIVE_KEYS);
  closeIf(doc.ensemble, ENSEMBLE_KEYS);
  closeIf(doc.ensemble && doc.ensemble.adapters_not_live, IMPLEMENTED_KEYS);
  if (Array.isArray(doc.ensemble && doc.ensemble.adapters)) {
    for (const adapter of doc.ensemble.adapters) closeIf(adapter, new Set(ADAPTER_KEYS));
  }
  if (Array.isArray(doc.threats)) {
    for (const threat of doc.threats) closeIf(threat, THREAT_KEYS);
  }
}

function validateKnown(doc) {
  closeDocument(doc);
  const guardian = doc.guardian;
  if (!guardian || guardian.can_disable !== false || guardian.always_on !== true || guardian.off_switch !== false || guardian.audits_others !== false || guardian.scope !== "this-machine") {
    throw new StewardError("STEWARD-GUARDIAN", "The Guardian stays on and audits this machine.");
  }
  const cap = doc.cap7;
  if (!cap || cap.is_icann !== false || cap.public_icann !== false || cap.public_icann_registrar !== false) {
    throw new StewardError("STEWARD-CAP7", "Cap-7 is not ICANN.");
  }
  const spend = doc.spend;
  if (!spend || spend.without_owner_ok !== false || spend.owner_ok_path !== false || spend.paid_satellite !== "HELD" || spend.spend !== false) {
    throw new StewardError("STEWARD-SPEND", "Paid satellite stays HELD. This tree has no spend path.");
  }
  const lamb = doc.lamb_lens;
  if (!lamb || lamb.constitution_string !== LAMB_CONSTITUTION || !sameOrder(lamb.order)) {
    throw new StewardError("STEWARD-LAMB", "Lamb Lens order is Service, Clarity, Peace.");
  }
  validateThreshold(doc.threshold);
  const succession = doc.succession;
  if (!succession || succession.live !== false || succession.status !== "spec" || succession.reversible !== true || succession.activation !== "spec-only") {
    throw new StewardError("STEWARD-SHAPE", "Succession activation stays spec-only and reversible.");
  }
  if (!Number.isInteger(succession.lapse_days) || succession.lapse_days < 1 || succession.lapse_days > 3660) {
    throw new StewardError("STEWARD-LAPSE-RANGE", "Lapse days are an integer from 1 to 3660.");
  }
  if (!succession.arithmetic || succession.arithmetic.authority_moved !== false) {
    throw new StewardError("STEWARD-SHAPE", "Lapse arithmetic does not move authority.");
  }
  if (doc.single_heir !== false || doc.legal_name_published !== false || doc.home_address_published !== false) {
    throw new StewardError("STEWARD-IDENTITY", "No single heir, and no legal name or home address on public surfaces.");
  }
  const fork = doc.fork;
  if (!fork || fork.live !== false || fork.status !== "spec" || !Array.isArray(fork.mirrors) || fork.mirrors.length < 1) {
    throw new StewardError("STEWARD-FORK", "Fork mirrors stay spec.");
  }
  let full = 0;
  for (const mirror of fork.mirrors) {
    if (!mirror || mirror.deposited_by_this_spec !== false) throw new StewardError("STEWARD-FORK", "This spec deposits no mirror.");
    if (mirror.full_source === true) full += 1;
  }
  if (full !== 1) throw new StewardError("STEWARD-FORK", "One cited mirror is the existing public git tree.");
  const lattice = doc.lattice;
  if (!lattice || lattice.spec !== "AZRT-DUAL-LATTICE-1.0" || lattice.primary !== true || lattice.secondary !== true) {
    throw new StewardError("STEWARD-SHAPE", "Steward receipts use the primary and secondary lattice.");
  }
  if (!lattice.local_receipt || lattice.local_receipt.public_append !== false || !lattice.corpus_append || lattice.corpus_append.public_append !== false || lattice.corpus_append.live !== false) {
    throw new StewardError("STEWARD-PUBLIC-APPEND", "Corpus append stays spec-only.");
  }
  const interop = doc.interop;
  if (!interop || interop.external_is_untrusted !== true || interop.external_may_write_constitution !== false || interop.external_may_mark_live !== false || interop.network_call !== false || interop.public_append !== false) {
    throw new StewardError("STEWARD-INTEROP-UNTRUSTED", "An external runtime stays untrusted and writes neither the constitution nor a LIVE mark.");
  }
  if (!interop.remote_session || interop.remote_session.status !== "spec" || interop.remote_session.live !== false) {
    throw new StewardError("STEWARD-INTEROP-UNTRUSTED", "A remote session with another runtime stays spec.");
  }
  const ensemble = doc.ensemble;
  if (!ensemble || ensemble.majority_vote !== false || ensemble.human_review_on_disagreement !== true || ensemble.require_local !== true || ensemble.require_distinct_makers !== true || ensemble.real_adapters_live !== false || ensemble.paid_calls !== false || ensemble.runnable !== "stub" || ensemble.public_append !== false) {
    throw new StewardError("STEWARD-ADAPTER-NOT-LIVE", "Ensemble compare runs on stubs. Real adapters stay unwired.");
  }
  if (!ensemble.adapters_not_live || ensemble.adapters_not_live.marker !== "STEWARD-ADAPTER-NOT-LIVE") {
    throw new StewardError("STEWARD-ADAPTER-NOT-LIVE", "The unwired-adapter check stays in the constitution.");
  }
  validateAdapters(doc);
}

export function reviewConstitution(doc, opts = {}) {
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
    throw new StewardError("STEWARD-SHAPE", "The constitution is one JSON object.");
  }
  if (doc.spec !== "STEWARDSHIP-1.0" || doc.status !== "mixed" || doc.live !== false) {
    throw new StewardError("STEWARD-SHAPE", "The constitution root is mixed and live false.");
  }
  if (doc.public_identity !== PUBLIC_IDENTITY || doc.author !== PUBLIC_IDENTITY) {
    throw new StewardError("STEWARD-IDENTITY", "Public identity and author are Aziel Eliab.");
  }
  if (doc.aka != null && doc.aka !== PUBLIC_AKA) {
    throw new StewardError("STEWARD-IDENTITY", "The only recorded aka is the one the README already publishes.");
  }
  if (!Array.isArray(doc.actions) || doc.actions.join("|") !== STEWARD_ACTIONS.join("|")) {
    throw new StewardError("STEWARD-ACTION", "Constitution actions match the receipt schema.");
  }
  const root = opts.root || repoRoot();
  walk(doc, root, opts, true);
  validateKnown(doc);
  return doc;
}

export function loadConstitution(opts = {}) {
  const raw = opts.raw != null ? opts.raw : readFileSync(opts.path || constitutionPath(), "utf8");
  let doc;
  try {
    doc = JSON.parse(raw);
  } catch {
    throw new StewardError("STEWARD-SHAPE", "Constitution JSON did not parse.");
  }
  return reviewConstitution(doc, opts);
}

export function checkBinds(doc, actual) {
  if (!actual || actual.lambConstitution !== doc.lamb_lens.constitution_string) {
    throw new StewardError("STEWARD-LAMB", "Lamb Lens constitution string drifted from the steward constitution.");
  }
  if (actual.cap7PublicIcann !== false || actual.cap7Registrar !== false) {
    throw new StewardError("STEWARD-CAP7", "Cap-7 public ICANN locks drifted.");
  }
  if (actual.paidHeld !== true || actual.paidSpend !== false || actual.paidLive !== false) {
    throw new StewardError("STEWARD-SPEND", "Paid satellite hold drifted.");
  }
  const off = actual.guardianOff;
  const other = actual.guardianOther;
  if (!off || off.can_disable !== false || off.always_on !== true || off.code !== "GUARDIAN-ALWAYS-ON" || off.machine !== "this" || off.watched_others !== false) {
    throw new StewardError("STEWARD-GUARDIAN", "Guardian disable request did not stay on.");
  }
  if (!other || other.code !== "GUARDIAN-NOT-SURVEILLANCE" || other.observed !== false || other.watched_others !== false || other.can_disable !== false) {
    throw new StewardError("STEWARD-GUARDIAN", "Guardian refused the other-machine request.");
  }
  const keys = actual.blockKeys || [];
  if (!keys.includes("legal_name") || !keys.includes("home_address")) {
    throw new StewardError("STEWARD-IDENTITY", "SweepGate still blocks legal_name and home_address.");
  }
  return { ok: true };
}

export function scanProse(text, label = "prose") {
  if (typeof text !== "string") throw new StewardError("STEWARD-IDENTITY", `${label} is text.`);
  const hit = scanIdentity(text);
  if (hit) throw new StewardError(hit, `${label} holds a name, address, phone, or email.`);
  if (/"legal_name"\s*:\s*"/i.test(text)) throw new StewardError("STEWARD-IDENTITY", `${label} stores a legal name.`);
  if (/"home_address"\s*:\s*"/i.test(text)) throw new StewardError("STEWARD-IDENTITY", `${label} stores a home address.`);
  return { ok: true };
}

export function evaluateLapse(input) {
  if (!input || typeof input !== "object") {
    throw new StewardError("STEWARD-LAPSE-TIME", "Liveness times are ISO-8601. Nothing was activated.");
  }
  const { last_checkin, now, lapse_days } = input;
  if (!Number.isInteger(lapse_days) || lapse_days < 1 || lapse_days > 3660) {
    throw new StewardError("STEWARD-LAPSE-RANGE", "Lapse days are an integer from 1 to 3660. Nothing was activated.");
  }
  const lastAt = assertIsoUtc(last_checkin, "STEWARD-LAPSE-TIME", "Liveness times are ISO-8601 UTC. Nothing was activated.");
  const nowAt = assertIsoUtc(now, "STEWARD-LAPSE-TIME", "Liveness times are ISO-8601 UTC. Nothing was activated.");
  const last = Date.parse(lastAt);
  const at = Date.parse(nowAt);
  return {
    spec: "STEWARDSHIP-1.0",
    lapsed: at - last >= lapse_days * 86400000,
    lapse_days,
    activation: "spec-only",
    authority_moved: false,
    reversible_when_creator_returns: true,
    lattice_witness: "spec-only",
    live: false,
  };
}

function stripJsComments(source) {
  let out = "";
  let i = 0;
  let mode = "code";
  while (i < source.length) {
    const c = source[i];
    const n = source[i + 1];
    if (mode === "code") {
      if (c === "/" && n === "/") { mode = "line"; i += 2; continue; }
      if (c === "/" && n === "*") { mode = "block"; i += 2; continue; }
      if (c === "'") mode = "squote";
      else if (c === '"') mode = "dquote";
      else if (c === "`") mode = "template";
      out += c;
      i += 1;
      continue;
    }
    if (mode === "line") {
      if (c === "\n") { mode = "code"; out += c; }
      i += 1;
      continue;
    }
    if (mode === "block") {
      if (c === "*" && n === "/") { mode = "code"; i += 2; continue; }
      if (c === "\n") out += "\n";
      i += 1;
      continue;
    }
    out += c;
    if (c === "\\") {
      out += source[i + 1] || "";
      i += 2;
      continue;
    }
    const end = mode === "squote" ? "'" : mode === "dquote" ? '"' : "`";
    if (c === end) mode = "code";
    i += 1;
  }
  return out;
}

function markerInCode(source, marker) {
  return stripJsComments(String(source)).includes(marker);
}

function phraseAllowed(phrase) {
  return ALLOWED_PHRASES.has(String(phrase).toLowerCase());
}

function patternLeak(re, text) {
  re.lastIndex = 0;
  let match = re.exec(text);
  while (match) {
    if (!phraseAllowed(match[0])) return true;
    match = re.exec(text);
  }
  return false;
}

function dottedLeak(text) {
  DOTTED_RE.lastIndex = 0;
  let match = DOTTED_RE.exec(text);
  while (match) {
    const [left, right] = match[0].split(".");
    const lowerLeft = left.toLowerCase();
    const lowerRight = right.toLowerCase();
    const sameCase = (left === lowerLeft && right === lowerRight) || (left[0] === left[0].toUpperCase() && right[0] === right[0].toUpperCase() && left !== lowerLeft);
    if (sameCase && !DOTTED_STOP.has(lowerLeft) && !DOTTED_STOP.has(lowerRight)) return true;
    match = DOTTED_RE.exec(text);
  }
  return false;
}

function emailLeak(text) {
  const local = /[a-z0-9._%+-]{1,64}@[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){0,8}\.[a-z]{2,24}/i;
  let from = 0;
  while (from < text.length) {
    const at = text.indexOf("@", from);
    if (at < 0) return false;
    const window = text.slice(Math.max(0, at - 64), Math.min(text.length, at + 320));
    if (local.test(window)) return true;
    from = at + 1;
  }
  return false;
}

/** Best-effort free-text scan. Not a gate for a public append. */
export function scanIdentity(text) {
  if (typeof text !== "string" || !text) return null;
  if (PEM_RE.test(text) || emailLeak(text) || PHONE_RE.test(text) || /home address\s*[:=]/i.test(text) || /legal name\s*[:=]/i.test(text)) {
    return "STEWARD-IDENTITY";
  }
  if (STREET_RE.test(text) || PO_BOX_RE.test(text) || patternLeak(NAME_RE, text) || patternLeak(CAPS_NAME_RE, text) || CUE_NAME_RE.test(text) || dottedLeak(text)) {
    return "STEWARD-HEURISTIC";
  }
  return null;
}

function refuseCustody(value, depth = 0) {
  if (value == null) return;
  if (depth > 6) {
    throw new StewardError("STEWARD-NO-KEY-CUSTODY", "The custody walk stops at a fixed depth. Nothing was sealed.");
  }
  if (typeof value === "string") {
    const hit = scanIdentity(value);
    if (hit) throw new StewardError(hit, "A free-text field holds a name, address, phone, or email. Nothing was sealed.");
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) refuseCustody(item, depth + 1);
    return;
  }
  if (typeof value !== "object") return;
  if (!Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key) && child != null) {
        throw new StewardError("STEWARD-NO-KEY-CUSTODY", "This slice does not hold or check keys, signatures, or a legal name. Nothing was sealed.");
      }
      if (key === "envelope") continue;
      if (typeof child === "string") {
        const hit = scanIdentity(child);
        if (hit) throw new StewardError(hit, "A free-text field holds a name, address, phone, or email. Nothing was sealed.");
      }
    }
  }
  for (const [key, child] of Object.entries(value)) {
    if (!Array.isArray(value) && key === "envelope") continue;
    if (child && typeof child === "object") refuseCustody(child, depth + 1);
  }
}

function oneLine(text) {
  if (typeof text !== "string") throw new StewardError("STEWARD-DETAIL", "The detail is one short sentence. Nothing was sealed.");
  const detail = text.trim();
  if (!detail || detail.length > 240 || /[\r\n]/.test(detail)) {
    throw new StewardError("STEWARD-DETAIL", "The detail is one short sentence. Nothing was sealed.");
  }
  const hit = scanIdentity(detail);
  if (hit) throw new StewardError(hit, "A free-text field holds a name, address, phone, or email. Nothing was sealed.");
  return detail;
}

const ISO_UTC_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?Z$/;

function assertIsoUtc(at, code, message) {
  if (typeof at !== "string" || !ISO_UTC_RE.test(at)) throw new StewardError(code, message);
  const ms = Date.parse(at);
  if (!Number.isFinite(ms)) throw new StewardError(code, message);
  const match = at.match(ISO_UTC_RE);
  const frac = match[7] ? match[7].padEnd(3, "0").slice(0, 3) : "000";
  const canonical = `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}.${frac}Z`;
  if (new Date(ms).toISOString() !== canonical) throw new StewardError(code, message);
  return at;
}

function timeOk(at) {
  return assertIsoUtc(at, "STEWARD-TIME", "The receipt time is ISO-8601 UTC. Nothing was sealed.");
}

function assertExactKeys(obj, allowed, code, message) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new StewardError(code, message);
  const keys = Object.keys(obj);
  if (keys.length !== allowed.size || keys.some((key) => !allowed.has(key))) throw new StewardError(code, message);
}

function actorOk(actor) {
  assertExactKeys(actor, ACTOR_KEYS, "STEWARD-ACTOR", "An actor id is a short handle for a human or a bot. A legal name is not stored.");
  if ((actor.kind !== "human" && actor.kind !== "bot") || !HANDLE_RE.test(String(actor.id || ""))) {
    throw new StewardError("STEWARD-ACTOR", "An actor id is a short handle for a human or a bot. A legal name is not stored.");
  }
  return { id: actor.id, kind: actor.kind };
}

function witnessIds(list) {
  if (list == null) return [];
  if (!Array.isArray(list) || list.length > 16) {
    throw new StewardError("STEWARD-ACTOR", "Witnesses are a short list of handles. Nothing was sealed.");
  }
  return list.map((item) => {
    if (typeof item !== "string" || !HANDLE_RE.test(item) || dottedLeak(item)) {
      throw new StewardError("STEWARD-ACTOR", "A witness id is a short handle. A dotted personal handle is not stored.");
    }
    return item;
  });
}

async function sealLattice(spec, body, tips) {
  if (tips != null && (!isHex64(tips.primary) || !isHex64(tips.secondary))) {
    throw new StewardError("STEWARD-PREV", "Lattice tips are 64 hex characters. Nothing was sealed.");
  }
  const hash = await latticeDocumentHash(body);
  const lattice = await planLattice({
    document_hash: hash,
    tips: tips || undefined,
    rows: tips ? null : [],
  });
  return { spec, live: false, public_append: false, hash, body, lattice };
}

export async function sealStewardAction(input, tips) {
  try {
    return await sealStewardActionBody(input, tips);
  } catch (err) {
    if (err instanceof StewardError) throw err;
    throw new StewardError("STEWARD-SHAPE", "The action input could not be read. Nothing was sealed.");
  }
}

async function sealStewardActionBody(input, tips) {
  const src = input && typeof input === "object" ? input : {};
  refuseCustody(src);
  if (!STEWARD_ACTIONS.includes(src.action)) {
    throw new StewardError("STEWARD-ACTION", "The action is one of the steward actions. Nothing was sealed.");
  }
  const witnesses = witnessIds(src.witnesses);
  const prev = src.prev_hash == null ? LATTICE_GENESIS : src.prev_hash;
  if (!isHex64(prev)) throw new StewardError("STEWARD-PREV", "prev_hash is 64 hex characters. Nothing was sealed.");
  const body = {
    spec: STEWARD_RECEIPT_SPEC,
    action: src.action,
    actor: actorOk(src.actor),
    witnesses,
    detail: oneLine(src.detail),
    prev_hash: prev,
    at: timeOk(src.at),
    author: PUBLIC_IDENTITY,
    identity: PUBLIC_IDENTITY,
    public_append: false,
    live: false,
    authority_moved: false,
    activation: src.action === "succession_witness" ? "spec-only" : "not-succession",
    signatures_checked: false,
    quorum: "spec-only",
  };
  return sealLattice(STEWARD_RECEIPT_SPEC, body, tips);
}

function scanEnvelope(root) {
  const stack = [{ value: root, depth: 0 }];
  const seen = new Set();
  while (stack.length) {
    const { value, depth } = stack.pop();
    if (depth > 8) return "depth";
    if (value == null || typeof value !== "object") continue;
    if (seen.has(value)) return "depth";
    seen.add(value);
    const entries = Array.isArray(value) ? value.map((item) => ["", item]) : Object.entries(value);
    for (const [key, child] of entries) {
      if (!Array.isArray(value)) {
        const folded = String(key).toLowerCase().replace(/[^a-z0-9]/g, "");
        const textTrue = typeof child === "string" && child.toLowerCase() === "true";
        const textOne = typeof child === "string" && child === "1";
        if ((folded === "live" || folded === "marklive") && (child === true || child === 1 || textTrue || textOne)) return "rule";
        if (folded === "marklive" && typeof child === "string" && child !== "") return "rule";
        if ((folded === "constitution" || folded === "rules" || folded === "invariants") && child != null) return "rule";
        if (folded === "status" && typeof child === "string" && /^(implemented|live)$/i.test(child)) return "rule";
      }
      if (child && typeof child === "object") stack.push({ value: child, depth: depth + 1 });
    }
  }
  return null;
}


export function inspectExternal(envelope) {
  const found = scanEnvelope(envelope);
  const refused = found != null;
  return {
    trust: "untrusted",
    constitution_write: false,
    live_mark: false,
    refused,
    applied: false,
    code: found === "depth" ? "STEWARD-INTEROP-DEPTH" : refused ? "STEWARD-INTEROP-UNTRUSTED" : "STEWARD-INTEROP-DATA",
  };
}

export async function sealInteropExchange(input, tips) {
  const src = input && typeof input === "object" ? input : {};
  if (src.envelope && typeof src.envelope === "object" && scanEnvelope(src.envelope) === "depth") {
    throw new StewardError("STEWARD-INTEROP-DEPTH", "The envelope is deeper than this slice will read. Nothing was sealed.");
  }
  refuseCustody(src);
  if (!HANDLE_RE.test(String(src.peer || ""))) {
    throw new StewardError("STEWARD-ACTOR", "A peer id is a short handle. A legal name is not stored.");
  }
  if (src.direction !== "in" && src.direction !== "out") {
    throw new StewardError("STEWARD-INTEROP-DIRECTION", "Direction is in or out. Nothing was sealed.");
  }
  if (!src.envelope || typeof src.envelope !== "object" || Array.isArray(src.envelope)) {
    throw new StewardError("STEWARD-INTEROP-UNTRUSTED", "An exchange envelope is one plain object. Nothing was sealed.");
  }
  let computed;
  try {
    computed = await sha256Hex(canonicalize(src.envelope));
  } catch {
    throw new StewardError("STEWARD-INTEROP-UNTRUSTED", "The envelope is not plain data. Nothing was sealed.");
  }
  if (src.payload_hash != null && src.payload_hash !== computed) {
    throw new StewardError("STEWARD-INTEROP-HASH", "The payload hash does not match the envelope. Nothing was sealed.");
  }
  const view = inspectExternal(src.envelope);
  const prev = src.prev_hash == null ? LATTICE_GENESIS : src.prev_hash;
  if (!isHex64(prev)) throw new StewardError("STEWARD-PREV", "prev_hash is 64 hex characters. Nothing was sealed.");
  const body = {
    spec: INTEROP_SPEC,
    peer: src.peer,
    direction: src.direction,
    payload_hash: computed,
    trust: "untrusted",
    constitution_write: false,
    live_mark: false,
    refused: view.refused,
    code: view.code,
    applied: false,
    prev_hash: prev,
    at: timeOk(src.at),
    author: PUBLIC_IDENTITY,
    identity: PUBLIC_IDENTITY,
    public_append: false,
    live: false,
  };
  return sealLattice(INTEROP_SPEC, body, tips);
}

export function assertDiversity(models) {
  if (!Array.isArray(models) || models.length < 2 || models.length > 8) {
    throw new StewardError("STEWARD-ENSEMBLE-CORRELATED", "A unison run uses two to eight models. Nothing was sealed.");
  }
  const local = models.some((model) => model && model.local === true);
  const makers = new Set(models.map((model) => model && model.maker));
  if (!local || makers.size < 2) {
    throw new StewardError("STEWARD-ENSEMBLE-CORRELATED", "The run needs one local model and one model from a different maker. Nothing was sealed.");
  }
}

function assertAdapterRunnable(adapter) {
  if (!adapter || adapter.kind !== "stub" || adapter.live !== false || adapter.wired !== false || adapter.calls_network !== false || REAL_IDS.has(adapter.id)) {
    throw new StewardError("STEWARD-ADAPTER-NOT-LIVE", "A real model adapter is not wired. Nothing was called.");
  }
  if (!HANDLE_RE.test(String(adapter.id || "")) || !HANDLE_RE.test(String(adapter.maker || "")) || typeof adapter.version !== "string" || !adapter.version || adapter.version.length > 40) {
    throw new StewardError("STEWARD-ACTOR", "A stub model id, maker, and version are short handles.");
  }
  if (adapter.local !== true && adapter.local !== false) {
    throw new StewardError("STEWARD-ENSEMBLE-CORRELATED", "A stub says whether it is local. Nothing was sealed.");
  }
  if (typeof adapter.run !== "function") {
    throw new StewardError("STEWARD-ADAPTER-NOT-LIVE", "A runnable adapter is a stub with a run function. Nothing was called.");
  }
}

export function stubAdapter({ id, version = "stub-0", maker, local, output }) {
  const adapter = {
    id,
    version,
    maker,
    local: local === true,
    kind: "stub",
    live: false,
    wired: false,
    calls_network: false,
    run(input) {
      return typeof output === "function" ? output(input) : output;
    },
  };
  assertAdapterRunnable(adapter);
  return adapter;
}

export async function runEnsemble({ task, models, at, tips }) {
  if (typeof task !== "string" || !task.trim() || task.length > 4000) {
    throw new StewardError("STEWARD-ENSEMBLE-TASK", "The task is one short string. Nothing was sealed.");
  }
  const list = Array.isArray(models) ? models : [];
  for (const model of list) assertAdapterRunnable(model);
  assertDiversity(list);
  const stamp = timeOk(at);
  let outputs;
  try {
    outputs = await Promise.all(list.map(async (model) => {
      const output = await model.run(task);
      if (typeof output !== "string" || output.length < 1 || output.length > 8000) {
        throw new StewardError("STEWARD-ENSEMBLE-OUTPUT", "A stub adapter returned no short string. Nothing was sealed.");
      }
      return output;
    }));
  } catch (err) {
    if (err instanceof StewardError) throw err;
    throw new StewardError("STEWARD-ENSEMBLE-OUTPUT", "A stub adapter failed. Nothing was sealed.");
  }
  const inputHash = await sha256Hex(task);
  const runs = [];
  let chainTips = tips || null;
  let prev = LATTICE_GENESIS;
  for (let i = 0; i < list.length; i += 1) {
    const model = list[i];
    const body = {
      spec: MODEL_RUN_SPEC,
      model: { id: model.id, version: model.version, maker: model.maker, local: model.local === true },
      input_hash: inputHash,
      output_hash: await sha256Hex(outputs[i]),
      adapter: "stub",
      calls_network: false,
      prev_hash: prev,
      at: stamp,
      author: PUBLIC_IDENTITY,
      identity: PUBLIC_IDENTITY,
      public_append: false,
      live: false,
    };
    const sealed = await sealLattice(MODEL_RUN_SPEC, body, chainTips);
    runs.push(sealed);
    prev = sealed.hash;
    chainTips = { primary: sealed.lattice.primary, secondary: sealed.lattice.secondary };
  }
  const same = runs.every((row) => row.body.output_hash === runs[0].body.output_hash);
  const outcomeBody = {
    spec: ENSEMBLE_OUTCOME_SPEC,
    input_hash: inputHash,
    run_hashes: runs.map((row) => row.hash),
    agreement: same ? "agree" : "disagree",
    disagreement: !same,
    human_review: !same,
    decision: same ? "unanimous" : "human-review",
    majority_vote: false,
    outcome_hash: same ? runs[0].body.output_hash : null,
    prev_hash: prev,
    at: stamp,
    author: PUBLIC_IDENTITY,
    identity: PUBLIC_IDENTITY,
    public_append: false,
    live: false,
  };
  const outcome = await sealLattice(ENSEMBLE_OUTCOME_SPEC, outcomeBody, chainTips);
  return {
    runs,
    outcome,
    agreement: outcomeBody.agreement,
    human_review: outcomeBody.human_review,
    majority_vote: false,
  };
}

function forbiddenKey(key) {
  const folded = String(key).toLowerCase().replace(/[^a-z0-9]/g, "");
  if (FORBIDDEN_KEYS.has(key)) return true;
  for (const item of FORBIDDEN_KEYS) {
    if (item.replace(/[^a-z0-9]/g, "") === folded) return true;
  }
  return false;
}

function assertKeys(obj, allowed) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new StewardError("STEWARD-SHAPE", "The receipt body is one object.");
  }
  const keys = Object.keys(obj);
  for (const key of keys) {
    if (forbiddenKey(key)) {
      throw new StewardError("STEWARD-NO-KEY-CUSTODY", "The receipt stores no legal name, home address, key, or signature.");
    }
  }
  if (keys.length !== allowed.size || keys.some((key) => !allowed.has(key))) {
    throw new StewardError("STEWARD-SHAPE", "The receipt has the sealed fields and nothing more.");
  }
}

function recheckBody(body) {
  if (body.spec === STEWARD_RECEIPT_SPEC) assertKeys(body, STEWARD_BODY_KEYS);
  else if (body.spec === INTEROP_SPEC) assertKeys(body, INTEROP_BODY_KEYS);
  else if (body.spec === MODEL_RUN_SPEC) assertKeys(body, MODEL_BODY_KEYS);
  else if (body.spec === ENSEMBLE_OUTCOME_SPEC) assertKeys(body, OUTCOME_BODY_KEYS);
  if (body.model) assertKeys(body.model, MODEL_KEYS);
  timeOk(body.at);
  if (!isHex64(body.prev_hash)) throw new StewardError("STEWARD-PREV", "prev_hash is 64 hex characters.");
  if (body.spec === STEWARD_RECEIPT_SPEC) {
    if (!STEWARD_ACTIONS.includes(body.action)) throw new StewardError("STEWARD-ACTION", "The action is one of the steward actions.");
    actorOk(body.actor);
    if (!Array.isArray(body.witnesses)) {
      throw new StewardError("STEWARD-SHAPE", "Witnesses stay the list the sealer writes.");
    }
    witnessIds(body.witnesses);
    oneLine(body.detail);
    const activation = body.action === "succession_witness" ? "spec-only" : "not-succession";
    if (body.activation !== activation) throw new StewardError("STEWARD-SHAPE", "Activation stays the value the sealer writes.");
  }
  if (body.spec === INTEROP_SPEC) {
    if (!HANDLE_RE.test(String(body.peer || ""))) throw new StewardError("STEWARD-ACTOR", "A peer id is a short handle.");
    if (body.direction !== "in" && body.direction !== "out") throw new StewardError("STEWARD-INTEROP-DIRECTION", "Direction is in or out.");
    if (!isHex64(body.payload_hash)) throw new StewardError("STEWARD-PREV", "The payload hash is 64 hex characters.");
    if (body.refused !== true && body.refused !== false) {
      throw new StewardError("STEWARD-INTEROP-UNTRUSTED", "An interop refusal is a boolean.");
    }
    if (typeof body.code !== "string" || body.code.trim().length === 0) {
      throw new StewardError("STEWARD-INTEROP-UNTRUSTED", "An interop code is a non-empty string.");
    }
  }
  if (body.spec === MODEL_RUN_SPEC) {
    const model = body.model;
    if (!model || !HANDLE_RE.test(String(model.id || "")) || !HANDLE_RE.test(String(model.maker || "")) || typeof model.version !== "string" || !model.version || model.version.length > 40 || (model.local !== true && model.local !== false)) {
      throw new StewardError("STEWARD-ACTOR", "A model id, maker, and version are short handles.");
    }
    if (REAL_IDS.has(model.id)) throw new StewardError("STEWARD-ADAPTER-NOT-LIVE", "A real model adapter is not wired.");
    if (!isHex64(body.input_hash) || !isHex64(body.output_hash)) throw new StewardError("STEWARD-PREV", "Model hashes are 64 hex characters.");
  }
  if (body.spec === ENSEMBLE_OUTCOME_SPEC) {
    if (!isHex64(body.input_hash) || !Array.isArray(body.run_hashes) || body.run_hashes.length < 2 || body.run_hashes.length > 8 || body.run_hashes.some((hash) => !isHex64(hash))) {
      throw new StewardError("STEWARD-SHAPE", "The outcome names two to eight 64-hex receipt hashes.");
    }
    if (!Object.hasOwn(body, "outcome_hash")) {
      throw new StewardError("STEWARD-SHAPE", "A split outcome keeps outcome_hash null. An agreed outcome keeps a 64-hex hash.");
    }
  }
}

function outcomeFields(body) {
  if (!body || body.majority_vote !== false) return "vote";
  const agree = body.agreement === "agree"
    && body.disagreement === false
    && body.human_review === false
    && body.decision === "unanimous"
    && isHex64(body.outcome_hash);
  const disagree = body.agreement === "disagree"
    && body.disagreement === true
    && body.human_review === true
    && body.decision === "human-review"
    && Object.hasOwn(body, "outcome_hash")
    && body.outcome_hash === null;
  if (agree || disagree) return null;
  return body.agreement === "agree" ? "agreement" : "review";
}

export async function verifyStewardReceipt(row) {
  if (!row || !RECEIPT_SPECS.has(row.spec) || row.spec !== row.body?.spec || row.live !== false || row.public_append !== false) {
    return { ok: false, reason: "shape" };
  }
  if ((await latticeDocumentHash(row.body)) !== row.hash || row.lattice?.document_hash !== row.hash) {
    return { ok: false, reason: "hash" };
  }
  if (row.body.identity !== PUBLIC_IDENTITY || row.body.author !== PUBLIC_IDENTITY || row.body.live !== false || row.body.public_append !== false) {
    return { ok: false, reason: "identity" };
  }
  try {
    recheckBody(row.body);
  } catch (err) {
    if (err instanceof StewardError) return { ok: false, reason: "validation", code: err.code };
    throw err;
  }
  if (row.spec === STEWARD_RECEIPT_SPEC && (row.body.authority_moved !== false || row.body.signatures_checked !== false || row.body.quorum !== "spec-only")) {
    return { ok: false, reason: "authority" };
  }
  if (row.spec === INTEROP_SPEC && (row.body.trust !== "untrusted" || row.body.constitution_write !== false || row.body.live_mark !== false || row.body.applied !== false)) {
    return { ok: false, reason: "interop" };
  }
  if (row.spec === MODEL_RUN_SPEC && (row.body.adapter !== "stub" || row.body.calls_network !== false)) {
    return { ok: false, reason: "model" };
  }
  if (row.spec === ENSEMBLE_OUTCOME_SPEC) {
    const b = row.body;
    if (b.majority_vote !== false) return { ok: false, reason: "vote" };
    if (b.agreement !== "agree" && b.agreement !== "disagree") {
      return { ok: false, reason: "validation", code: "STEWARD-ENSEMBLE-AGREEMENT" };
    }
    if (typeof b.disagreement !== "boolean" || (b.agreement === "disagree") !== (b.disagreement === true)) {
      return { ok: false, reason: "validation", code: "STEWARD-ENSEMBLE-AGREEMENT" };
    }
    const fields = outcomeFields(b);
    if (fields) return { ok: false, reason: fields };
  }
  return { ok: true };
}

export async function verifyStewardChain(rows) {
  if (!Array.isArray(rows) || rows.length < 1) return { ok: false, reason: "empty" };
  const lattice = await verifyLattice(rows, { pick: (entry) => entry && entry.lattice });
  if (!lattice.ok) return { ok: false, reason: "lattice", lattice };
  for (let i = 0; i < rows.length; i += 1) {
    const one = await verifyStewardReceipt(rows[i]);
    if (!one.ok) return one;
    if (i > 0 && rows[i].body.prev_hash !== rows[i - 1].hash) return { ok: false, reason: "prev" };
  }
  return { ok: true, lattice };
}

export async function verifyEnsembleBundle(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return { ok: false, reason: "empty" };
  const outcomeIndexes = [];
  rows.forEach((row, index) => {
    if (row && row.spec === ENSEMBLE_OUTCOME_SPEC) outcomeIndexes.push(index);
  });
  if (outcomeIndexes.length !== 1 || outcomeIndexes[0] !== rows.length - 1) {
    return { ok: false, reason: "outcome-order" };
  }
  const outcome = rows[rows.length - 1];
  const prior = rows.slice(0, -1);
  if (outcome?.spec === ENSEMBLE_OUTCOME_SPEC && prior.every((row) => row?.spec === MODEL_RUN_SPEC)) {
    const outputs = prior.map((row) => row.body && row.body.output_hash);
    if (outputs.every((hash) => typeof hash === "string")) {
      const same = outputs.every((hash) => hash === outputs[0]);
      const claimed = outcome.body || {};
      if (same) {
        if (claimed.agreement !== "agree" || claimed.disagreement !== false || claimed.human_review !== false || claimed.decision !== "unanimous" || claimed.outcome_hash !== outputs[0]) {
          return { ok: false, reason: "agreement" };
        }
      } else if (claimed.agreement !== "disagree" || claimed.disagreement !== true || claimed.human_review !== true || claimed.decision !== "human-review" || claimed.outcome_hash != null) {
        return { ok: false, reason: "agreement" };
      }
    }
  }
  const chain = await verifyStewardChain(rows);
  if (!chain.ok) return chain;
  if (outcome.spec !== ENSEMBLE_OUTCOME_SPEC) return { ok: false, reason: "outcome-spec" };
  if (prior.length < 2 || !Array.isArray(outcome.body?.run_hashes) || outcome.body.run_hashes.length !== prior.length) return { ok: false, reason: "run-count" };
  for (let i = 0; i < prior.length; i += 1) {
    if (prior[i].spec !== MODEL_RUN_SPEC || outcome.body.run_hashes[i] !== prior[i].hash) {
      return { ok: false, reason: "run-ref" };
    }
  }
  try {
    assertDiversity(prior.map((row) => row.body.model));
  } catch (err) {
    if (err instanceof StewardError) return { ok: false, reason: "diversity", code: err.code };
    throw err;
  }
  const inputs = prior.map((row) => row.body.input_hash);
  if (inputs.some((hash) => hash !== inputs[0]) || outcome.body.input_hash !== inputs[0]) {
    return { ok: false, reason: "input" };
  }
  return { ok: true, lattice: chain.lattice };
}
