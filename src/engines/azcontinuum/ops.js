/**
 * AZContinuum in-process ops (portable, in-isolate, Web Crypto, no I/O).
 *
 * Live ops verify azc.event.v1 / azc.refusal.v1, reproduce the golden vector,
 * enforce scope isolation, wrap native Runtime / 4DM-CARD digests, and export
 * a read-only 4DMap projection. TARGET verbs refuse closed.
 *
 * This engine is not an execution door. FragGate remains THE single door.
 * Runtime receipts stay hash-linked under Runtime's native algorithm.
 *
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */

import { capabilityHealth, capabilitySkill } from "../capability.js";
import {
  CanonicalError,
  canonicalDumps,
  isHex64,
  parseStrict,
  scanValue,
} from "./canon.js";
import {
  checkpointId,
  commitmentHex,
  eventIdHex,
  nodeFromPublic,
  setRoot,
  verifySig,
} from "./hashing.js";
import { GOLDEN } from "./golden.js";
import { verifyNative } from "./native.js";
import {
  CHECKPOINT_FIELDS,
  EVENT_SCHEMA,
  REFUSAL_SCHEMA,
  SNAPSHOT_FIELDS,
  TARGET,
  UNKNOWN,
  exactKeys,
  validateCheckpointCore,
  validateEventEnvelope,
  validatePayloadSelector,
  validateProjection,
  validateRefusal,
} from "./schema.js";

export const PRODUCT = "azcontinuum";
export const NAME = "AZContinuum";
export const VERSION = "0.1.0";
export const SPEC = "AZC-MASTER-1.0";
export const AUTHOR = "Aziel Eliab";

export const AZCONTINUUM_OPS = Object.freeze([
  "health",
  "skill",
  "verify_event",
  "verify_refusal",
  "verify_golden",
  "verify_native",
  "wrap_native",
  "scope_check",
  "preview_release",
  "project_4dmap",
  "verify_snapshot",
  "verify_checkpoint",
]);

export const STUB_REFUSE = Object.freeze([
  "federation",
  "sync_exchange",
  "shared_export",
  "shared_append",
  "telemetry",
  "collect_user_data",
  "background_telemetry",
  "history_lock",
  "merkle_proof",
  "aggregation",
  "geospec",
  "pattern_recalculate",
]);

export const LIMITATION =
  "THIS IS: an additive AZContinuum v0.1 evidence-graph adapter behind FragGate. " +
  "It verifies azc.event.v1 and azc.refusal.v1, reproduces the standalone golden vector, " +
  "enforces private-default scope isolation, wraps verified native Runtime and 4DM-CARD digests, " +
  "and exports a read-only 4DMap projection. " +
  "THIS IS NOT: a new execution door, a truth oracle, live federation, shared-scope transport, " +
  "user-data collection, or background telemetry. " +
  "Runtime receipts stay hash-linked under Runtime's native algorithm. " +
  "Shared / federation / History Lock / Merkle / GeoSpec / aggregation stay TARGET. " +
  "Runtime hash adapter and 4DMap projection are PROTOTYPE. " +
  "In-runtime placement (no invented product Worker). Not deployed. Author: Aziel Eliab only.";

const HONESTY = Object.freeze({ live: false, signed: false });

function envelope() {
  return {
    product: PRODUCT,
    name: NAME,
    version: VERSION,
    spec: SPEC,
    role: "scope-isolated evidence graph adapter (verify, wrap, project; not an execution door)",
    motto: "Provenance is not truth. Private is the default.",
    axes: ["Peace", "Clarity", "Service"],
    neighbors: ["4dmap", "forgereceipts", "temporallock", "azconsequence"],
    live_ops: AZCONTINUUM_OPS,
    stub_ops: STUB_REFUSE,
    limitation: LIMITATION,
    extra: {
      in_runtime: true,
      worker_home: null,
      deployed: false,
      domain: null,
      placement: "evidence-graph",
      target: TARGET,
      hash_linked: true,
      sealed: true,
    },
  };
}

function refuse(code, message, status = 400, extra = {}) {
  return {
    ok: false,
    product: PRODUCT,
    schema: REFUSAL_SCHEMA,
    refused: true,
    code,
    error: message,
    message,
    status,
    executed: false,
    author: AUTHOR,
    ...extra,
  };
}

function honest(out) {
  return out && typeof out === "object" ? { ...out, ...HONESTY } : out;
}

function refusalFrom(err) {
  if (err instanceof CanonicalError) return refuse(err.code, err.message);
  return refuse("ADAPTER_REFUSE", "AZContinuum refused the request");
}

function payloadOf(payload) {
  const p = payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {};
  scanValue(p, "$payload");
  if (typeof p.event_json === "string") return { ...p, event: parseStrict(p.event_json) };
  if (typeof p.receipt_json === "string") return { ...p, receipt: parseStrict(p.receipt_json) };
  if (typeof p.snapshot_json === "string") return { ...p, snapshot: parseStrict(p.snapshot_json) };
  return p;
}

async function verifyEvent(event, publicHex, trustedKeys) {
  validateEventEnvelope(event);
  if (!isHex64(publicHex)) throw new CanonicalError("KEY_REFUSE", "pinned public key required");
  if (Array.isArray(trustedKeys)) {
    if (trustedKeys.length > 1024) throw new CanonicalError("LIMIT_REFUSE", "more than 1024 trusted keys");
    if (!trustedKeys.includes(publicHex)) throw new CanonicalError("KEY_REFUSE", "signer is not explicitly trusted");
  }
  const expectedNode = await nodeFromPublic(publicHex);
  if (event.core.node !== expectedNode) throw new CanonicalError("KEY_REFUSE", "node does not match public key");
  const eid = await eventIdHex(event.core);
  if (eid !== event.id) throw new CanonicalError("HASH_REFUSE", "event id mismatch");
  await verifySig(publicHex, "AZC-EVENT-SIG-V1", event.id, event.sig);
  return {
    ok: true,
    schema: EVENT_SCHEMA,
    id: event.id,
    scope: event.core.scope,
    signature_verified: true,
    truth: false,
    hash_linked: true,
    sealed: true,
  };
}

async function verifyCheckpoint(checkpoint, publicHex) {
  exactKeys(checkpoint, CHECKPOINT_FIELDS, "checkpoint");
  validateCheckpointCore(checkpoint.core);
  if (!isHex64(checkpoint.id)) throw new CanonicalError("CANON_HEX", "malformed 64-hex digest");
  const cid = await checkpointId(checkpoint.core);
  if (cid !== checkpoint.id) throw new CanonicalError("HASH_REFUSE", "checkpoint id mismatch");
  await verifySig(publicHex, "AZC-CHECKPOINT-SIG-V1", checkpoint.id, checkpoint.sig);
  return { ok: true, id: checkpoint.id, signature_verified: true, merkle: false, truth: false };
}

async function verifySnapshot(snapshot, publicHex, trustedKeys) {
  exactKeys(snapshot, SNAPSHOT_FIELDS, "snapshot");
  if (snapshot.schema !== "azc.snapshot.v1" || snapshot.scope !== "public") {
    throw new CanonicalError("SCHEMA_REFUSE", "unknown snapshot schema");
  }
  if (!isHex64(snapshot.root)) throw new CanonicalError("CANON_HEX", "malformed 64-hex digest");
  if (!Array.isArray(snapshot.events)) throw new CanonicalError("SCHEMA_REFUSE", "snapshot events must be a list");
  if (snapshot.events.length > 2000) throw new CanonicalError("LIMIT_REFUSE", "public snapshot exceeds 2000 events");
  const ids = [];
  const seen = new Set();
  for (const event of snapshot.events) {
    await verifyEvent(event, publicHex, trustedKeys);
    if (event.core.scope !== "public") throw new CanonicalError("SCOPE_REFUSE", "non-public event in snapshot");
    if (seen.has(event.id)) throw new CanonicalError("GRAPH_REFUSE", "duplicate event");
    seen.add(event.id);
    ids.push(event.id);
  }
  const root = await setRoot(ids);
  if (root !== snapshot.root) throw new CanonicalError("HASH_REFUSE", "set root mismatch");
  if (snapshot.checkpoint !== null) {
    await verifyCheckpoint(snapshot.checkpoint, publicHex);
    if (snapshot.checkpoint.core.root !== snapshot.root) {
      throw new CanonicalError("HASH_REFUSE", "checkpoint root mismatch");
    }
  }
  return { ok: true, root, count: ids.length, truth: false, merkle: false };
}

function publicProjectionRows(events) {
  return events.map((event) => {
    const proj = event.core.projection;
    return {
      event_id: event.id,
      scope: "public",
      country: proj ? proj.country : UNKNOWN,
      year: proj ? proj.year : UNKNOWN,
      domain: proj ? proj.domain : UNKNOWN,
      layer: proj ? proj.layer : UNKNOWN,
      class: proj ? proj.class : "held",
      read_only: true,
    };
  });
}

async function dispatch(op, raw) {
  if (STUB_REFUSE.includes(op)) {
    return refuse("FG-STUB", `${op} is TARGET / refused. AZContinuum fails closed.`, 403, { stub: true, target: true });
  }
  let p;
  try {
    p = payloadOf(raw);
  } catch (err) {
    return refusalFrom(err);
  }

  try {
    if (op === "health") {
      return {
        ...capabilityHealth(envelope()),
        receipts: "hash-linked, sealed, tamper-evident",
        runtime_receipts: "hash-linked, not signed",
        target: TARGET,
      };
    }
    if (op === "skill") {
      return capabilitySkill({
        ...envelope(),
        lead: "Verify AZContinuum evidence events and wrap native Runtime receipts. " + LIMITATION,
      });
    }
    if (op === "verify_event") {
      const event = p.event;
      const publicHex = p.public_key || p.public_hex;
      return { ...(await verifyEvent(event, publicHex, p.trusted_keys)), op };
    }
    if (op === "verify_refusal") {
      const receipt = p.receipt || p.refusal;
      validateRefusal(receipt);
      return { ok: true, op, schema: REFUSAL_SCHEMA, code: receipt.code, truth: false };
    }
    if (op === "verify_golden") {
      const node = await nodeFromPublic(GOLDEN.public_key);
      if (node !== GOLDEN.node) throw new CanonicalError("HASH_REFUSE", "golden node mismatch");
      const commitment = await commitmentHex(GOLDEN.salt_hex, GOLDEN.payload);
      if (commitment !== GOLDEN.commitment) throw new CanonicalError("HASH_REFUSE", "golden commitment mismatch");
      if (canonicalDumps(GOLDEN.core) !== GOLDEN.canonical_core) {
        throw new CanonicalError("HASH_REFUSE", "golden canonical core mismatch");
      }
      const eid = await eventIdHex(GOLDEN.core);
      if (eid !== GOLDEN.event_id) throw new CanonicalError("HASH_REFUSE", "golden event id mismatch");
      await verifyEvent(GOLDEN.event, GOLDEN.public_key, [GOLDEN.public_key]);
      const root = await setRoot([GOLDEN.event_id]);
      if (root !== GOLDEN.set_root) throw new CanonicalError("HASH_REFUSE", "golden set root mismatch");
      await verifyCheckpoint(GOLDEN.checkpoint, GOLDEN.public_key);
      return {
        ok: true,
        op,
        public_key: GOLDEN.public_key,
        node: GOLDEN.node,
        commitment: GOLDEN.commitment,
        event_id: GOLDEN.event_id,
        set_root: GOLDEN.set_root,
        checkpoint_id: GOLDEN.checkpoint.id,
        signature_verified: true,
        truth: false,
        note: "RFC 8032 test key 1. Not a production identity key.",
      };
    }
    if (op === "verify_native") {
      const software = p.software;
      const native = p.native || p.receipt || p.card;
      return { ...(await verifyNative(software, native)), op };
    }
    if (op === "wrap_native") {
      if (p.seed_hex || p.private_key || p.secret) {
        throw new CanonicalError("KEY_REFUSE", "Runtime adapter does not accept signing keys");
      }
      const software = p.software;
      const native = p.native || p.receipt || p.card;
      const verified = await verifyNative(software, native);
      if (p.payload) validatePayloadSelector(p.payload);
      const selector = software === "aziel-runtime" ? "runtime:receipt" : "4dmap:card";
      const wrap = {
        native_digest: verified.native_digest,
        native_schema: verified.native_schema,
        rail: "held",
        selector,
        year: UNKNOWN,
        country: UNKNOWN,
      };
      let commitment = null;
      if (p.salt_hex) commitment = await commitmentHex(p.salt_hex, wrap);
      return {
        ok: true,
        op,
        scope: "private",
        projection: null,
        consent: false,
        wrap,
        commitment,
        native: verified,
        native_digest_unchanged: verified.native_digest,
        persisted: false,
        status: "PROTOTYPE",
      };
    }
    if (op === "scope_check") {
      const scope = p.scope == null || p.scope === "" ? "private" : p.scope;
      if (scope === "shared") throw new CanonicalError("TARGET_SHARED", "shared scope is TARGET and is not implemented");
      if (scope !== "private" && scope !== "public") throw new CanonicalError("SCHEMA_REFUSE", "unknown scope");
      if (scope === "private") {
        if (p.projection != null) throw new CanonicalError("SCHEMA_REFUSE", "private events must use projection null");
        return { ok: true, op, scope: "private", default: p.scope == null || p.scope === "", export: false };
      }
      if (p.consent !== true) throw new CanonicalError("CONSENT_REFUSE", "public projection requires explicit consent");
      validateProjection(p.projection, "public");
      const privateRefs = Array.isArray(p.private_refs) ? p.private_refs : [];
      if (privateRefs.length) throw new CanonicalError("PRIVACY_REFUSE", "public projection refuses private refs");
      if (Array.isArray(p.refs) && p.refs.some((id) => privateRefs.includes(id))) {
        throw new CanonicalError("PRIVACY_REFUSE", "public projection refuses private refs");
      }
      const blob = JSON.stringify(p);
      for (const id of privateRefs) {
        if (typeof id === "string" && blob.includes(id) && p.projection && JSON.stringify(p.projection).includes(id)) {
          throw new CanonicalError("PRIVACY_REFUSE", "private event id leaked into public projection");
        }
      }
      return {
        ok: true,
        op,
        scope: "public",
        consent: true,
        private_refs: 0,
        projection: p.projection,
      };
    }
    if (op === "preview_release") {
      if (p.private_event_id) {
        throw new CanonicalError("PRIVACY_REFUSE", "preview refuses private event ids");
      }
      const projection = validateProjection(p.projection, "public");
      const preview = {
        schema: "azc.preview.v1",
        scope: "public",
        kind: "release",
        software: "azcontinuum",
        consent_required: true,
        persistence_notice: "Public replicas cannot be recalled.",
        projection,
        private_refs_exported: false,
        status: "TARGET_WORKFLOW_PARTIAL",
        note: "Full consent release workflow is TARGET. This preview is the exact field set.",
      };
      return { ok: true, op, preview, writes: false };
    }
    if (op === "project_4dmap") {
      const publicHex = p.public_key || p.public_hex || GOLDEN.public_key;
      let events = [];
      if (p.snapshot) {
        await verifySnapshot(p.snapshot, publicHex, p.trusted_keys);
        events = p.snapshot.events;
      } else if (p.event) {
        await verifyEvent(p.event, publicHex, p.trusted_keys);
        if (p.event.core.scope !== "public") {
          throw new CanonicalError("SCOPE_REFUSE", "4DMap reads public projections only");
        }
        events = [p.event];
      } else {
        await verifyEvent(GOLDEN.event, GOLDEN.public_key, [GOLDEN.public_key]);
        events = [GOLDEN.event];
      }
      return {
        ok: true,
        op,
        schema: "azc.4dmap.projection.v1",
        status: "PROTOTYPE",
        read_only: true,
        mutates_signed_inputs: false,
        rows: publicProjectionRows(events),
        truth: false,
      };
    }
    if (op === "verify_snapshot") {
      return { ...(await verifySnapshot(p.snapshot, p.public_key || p.public_hex, p.trusted_keys)), op };
    }
    if (op === "verify_checkpoint") {
      return { ...(await verifyCheckpoint(p.checkpoint, p.public_key || p.public_hex)), op };
    }
    return { unsupported: true };
  } catch (err) {
    return { ...refusalFrom(err), op };
  }
}

/** FragGate entry. Every AZContinuum output carries live: false and signed: false. */
export async function runAzcontinuum(op, payload) {
  return honest(await dispatch(op, payload));
}
