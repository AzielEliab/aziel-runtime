/**
 * AZContinuum v0.1 wire schemas and closed registries.
 * No new fields in v1 core.
 *
 * Author: Aziel Eliab only.
 */

import { CanonicalError, isHex128, requireHex64 } from "./canon.js";

export const EVENT_SCHEMA = "azc.event.v1";
export const CHECKPOINT_SCHEMA = "azc.checkpoint.v1";
export const SNAPSHOT_SCHEMA = "azc.snapshot.v1";
export const REFUSAL_SCHEMA = "azc.refusal.v1";
export const TRUST_SCHEMA = "azc.trust.v1";

export const SCOPES = Object.freeze(["private", "shared", "public"]);
export const IMPLEMENTED_SCOPES = Object.freeze(["private", "public"]);
export const EVENT_KINDS = Object.freeze(["observe", "attest", "correct", "withdraw", "release"]);
export const EVIDENCE_CLASSES = Object.freeze(["A", "B", "C", "held"]);
export const DOMAINS = Object.freeze([
  "CIV", "ECO", "AGR", "HLT", "SOC", "SAF", "TRN", "ENV",
  "AST", "BIO", "PSY", "INF", "INS", "PHY", "IND", "ARC",
]);

export const REGISTERED_SOFTWARE = Object.freeze(["azcontinuum", "aziel-runtime", "4dmap"]);
export const REGISTERED_SELECTORS = Object.freeze([
  "local:synthetic",
  "runtime:receipt",
  "4dmap:card",
  "corpus:selector",
]);

export const CORE_FIELDS = Object.freeze([
  "schema", "node", "scope", "seq", "prev", "refs",
  "software", "kind", "commitment", "projection", "consent",
]);
export const EVENT_FIELDS = Object.freeze(["core", "id", "sig"]);
export const CHECKPOINT_CORE_FIELDS = Object.freeze(["schema", "node", "scope", "count", "frontier", "root"]);
export const CHECKPOINT_FIELDS = Object.freeze(["core", "id", "sig"]);
export const SNAPSHOT_FIELDS = Object.freeze(["schema", "scope", "events", "root", "checkpoint"]);
export const PROJECTION_FIELDS = Object.freeze(["class", "country", "domain", "layer", "year"]);
export const REFUSAL_FIELDS = Object.freeze(["schema", "ok", "refused", "code", "message"]);

export const LIMITS = Object.freeze({
  bundle_bytes: 1_000_000,
  snapshot_events: 2_000,
  refs_per_event: 32,
  json_depth: 16,
  trusted_keys: 1_024,
});

export const TARGET = Object.freeze({
  shared_scope: "TARGET",
  consent_release_workflow: "TARGET",
  federation: "TARGET",
  merkle_proofs: "TARGET",
  history_lock_admission: "TARGET",
  geospec: "TARGET",
  pattern_recalculation: "TARGET",
  aggregation: "TARGET",
  regional_projection: "PROTOTYPE",
  runtime_hash_adapter: "PROTOTYPE",
  fourdmap_projection: "PROTOTYPE",
  public_federation: "OFF",
  telemetry: "OFF",
  user_data_collection: "OFF",
});

export const UNKNOWN = "unknown";

const fail = (code, message) => {
  throw new CanonicalError(code, message);
};

export function exactKeys(obj, fields, name) {
  if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
    fail("SCHEMA_REFUSE", `${name} must be an object`);
  }
  const proto = Object.getPrototypeOf(obj);
  if (proto !== Object.prototype && proto !== null) fail("PROTO_REFUSE", `non-plain prototype at ${name}`);
  const keys = Object.keys(obj).sort();
  const expected = [...fields].sort();
  if (keys.length !== expected.length || keys.some((k, idx) => k !== expected[idx])) {
    fail("SCHEMA_REFUSE", `${name} missing or extra keys`);
  }
  return obj;
}

export function validateProjection(projection, scope) {
  if (scope === "private") {
    if (projection !== null) fail("SCHEMA_REFUSE", "private events must use projection null");
    return null;
  }
  if (scope === "shared") fail("TARGET_SHARED", "shared scope is TARGET and is not implemented");
  if (projection === null) fail("SCHEMA_REFUSE", "public events require a typed projection");
  const proj = exactKeys(projection, PROJECTION_FIELDS, "projection");
  if (!EVIDENCE_CLASSES.includes(proj.class)) fail("SCHEMA_REFUSE", "projection class must be A, B, C, or held");
  const country = proj.country;
  if (country !== UNKNOWN) {
    if (typeof country !== "string" || !/^[A-Z]{2}$/.test(country)) {
      fail("SCHEMA_REFUSE", "projection country must be a country-code-shaped token or unknown");
    }
  }
  const year = proj.year;
  if (year !== UNKNOWN) {
    if (!Number.isInteger(year)) fail("SCHEMA_REFUSE", "projection year must be an integer or unknown");
  }
  if (!DOMAINS.includes(proj.domain)) fail("SCHEMA_REFUSE", "projection domain is not a registered 4DMap domain");
  const layer = proj.layer;
  if (typeof layer !== "string" || !layer || layer.length > 64 || ![...layer].every((ch) => ch.charCodeAt(0) <= 0x7e)) {
    fail("SCHEMA_REFUSE", "projection layer must be a bounded ASCII token");
  }
  for (const banned of ["lat", "lon", "latitude", "longitude", "coord", "coords", "coordinates"]) {
    if (banned in proj) fail("PRIVACY_REFUSE", "v0.1 public projection contains no coordinates");
  }
  return proj;
}

export function validateCore(core) {
  exactKeys(core, CORE_FIELDS, "core");
  if (core.schema !== EVENT_SCHEMA) fail("SCHEMA_REFUSE", "unknown schema");
  requireHex64(core.node, "node");
  if (!SCOPES.includes(core.scope)) fail("SCHEMA_REFUSE", "unknown scope");
  if (core.scope === "shared") fail("TARGET_SHARED", "shared scope is TARGET and is not implemented");
  if (!Number.isInteger(core.seq) || core.seq < 0) fail("SCHEMA_REFUSE", "seq must be an integer >= 0");
  if (core.seq === 0) {
    if (core.prev !== null) fail("SCHEMA_REFUSE", "genesis prev must be null");
  } else {
    requireHex64(core.prev, "prev");
  }
  if (!Array.isArray(core.refs)) fail("SCHEMA_REFUSE", "refs must be a list");
  if (core.refs.length > LIMITS.refs_per_event) fail("LIMIT_REFUSE", "more than 32 references per event");
  const checked = core.refs.map((item) => requireHex64(item, "ref"));
  const sortedUnique = [...new Set(checked)].sort();
  if (checked.length !== sortedUnique.length || checked.some((id, i) => id !== sortedUnique[i])) {
    fail("SCHEMA_REFUSE", "refs must be sorted unique ids");
  }
  if (!REGISTERED_SOFTWARE.includes(core.software)) fail("TOOL_REFUSE", "unknown tool ID");
  if (!EVENT_KINDS.includes(core.kind)) fail("SCHEMA_REFUSE", "unknown event kind");
  requireHex64(core.commitment, "commitment");
  if (typeof core.consent !== "boolean") fail("SCHEMA_REFUSE", "consent must be boolean");
  if (core.scope === "public" && core.consent !== true) {
    fail("CONSENT_REFUSE", "public events require explicit consent true");
  }
  validateProjection(core.projection, core.scope);
  return core;
}

export function validateEventEnvelope(event) {
  exactKeys(event, EVENT_FIELDS, "event");
  validateCore(event.core);
  requireHex64(event.id, "id");
  if (!isHex128(event.sig)) fail("SIG_REFUSE", "sig must be 128 lowercase hex characters");
  return event;
}

export function validateCheckpointCore(core) {
  exactKeys(core, CHECKPOINT_CORE_FIELDS, "checkpoint core");
  if (core.schema !== CHECKPOINT_SCHEMA) fail("SCHEMA_REFUSE", "unknown checkpoint schema");
  requireHex64(core.node, "node");
  if (!IMPLEMENTED_SCOPES.includes(core.scope)) fail("SCHEMA_REFUSE", "checkpoint scope must be private or public");
  if (!Number.isInteger(core.count) || core.count < 0) fail("SCHEMA_REFUSE", "checkpoint count must be an integer >= 0");
  if (core.frontier !== null) requireHex64(core.frontier, "frontier");
  requireHex64(core.root, "root");
  return core;
}

export function validateRefusal(receipt) {
  exactKeys(receipt, REFUSAL_FIELDS, "refusal");
  if (receipt.schema !== REFUSAL_SCHEMA) fail("SCHEMA_REFUSE", "unknown refusal schema");
  if (receipt.ok !== false || receipt.refused !== true) fail("SCHEMA_REFUSE", "refusal must set ok false and refused true");
  if (typeof receipt.code !== "string" || !receipt.code) fail("SCHEMA_REFUSE", "refusal code required");
  if (typeof receipt.message !== "string" || !receipt.message) fail("SCHEMA_REFUSE", "refusal message required");
  return receipt;
}

export function validatePayloadSelector(payload) {
  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    fail("SCHEMA_REFUSE", "payload must be an object");
  }
  if ("selector" in payload && !REGISTERED_SELECTORS.includes(payload.selector)) {
    fail("SELECTOR_REFUSE", "unknown source selector");
  }
  if (payload.rail === "A" && payload.inferred === true) {
    fail("BASELINE_REFUSE", "baseline A refuses inferred dates, locations, or historical claims");
  }
}
