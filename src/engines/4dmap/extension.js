/**
 * FragGate dispatcher for History Lock, Pattern Mesh, Audit, ChronoAtlas,
 * Lost Trace, DepthTrace, HA-14..HA-23 expansion, 4DM-RECEIPT-V1, and 4DM-CROSS-LATTICE-V1.
 * Author: Aziel Eliab.
 */
import { goldenReceipt, hashReceipt, verifyReceipt } from "./receipt-v1.js";
import {
  appendCrossLattice,
  exportCrossLattice,
  goldenCrossLattice,
  importCrossLattice,
  standaloneGoldenCrossLattice,
  recordedAtNow,
  resetCrossLatticeStore,
  verifyCrossChain,
  verifyCrossLattice,
} from "./cross-lattice.js";
import {
  historyAdmit,
  historyCorrect,
  historyEventList,
  historyRefuse,
  historyRetract,
  historySourceStage,
  meshCheckpoint,
  meshExport,
  meshImport,
  meshJobStatus,
  meshLayerList,
  meshLayerStatus,
  meshPatternInspect,
  meshPatternRegister,
  meshPatternRun,
  meshVerify,
  resetHistoryMeshStore,
} from "./history-mesh.js";
import {
  atlasCatalog,
  atlasCompare,
  auditAdversarial,
  auditCausality,
  auditChronology,
  auditConsensus,
  auditContradiction,
  auditCoverage,
  auditEarthCompare,
  auditLineage,
  auditModelRun,
  auditReceiptVerify,
  auditWitness,
  resetAuditTraceStore,
  traceCase,
  traceDepth,
  traceDiff,
  traceReceipt,
  traceReplay,
  traceRun,
} from "./audit-trace.js";
import { auditEngineOp } from "./expansion.js";

export const EXTENSION_OPS = Object.freeze([
  "receipt_v1_hash",
  "receipt_v1_verify",
  "cross_lattice_append",
  "cross_lattice_verify",
  "cross_lattice_export",
  "cross_lattice_import",
  "cross_lattice_tip",
  "history_source_stage",
  "history_admit",
  "history_refuse",
  "history_event_list",
  "history_retract",
  "history_correct",
  "mesh_layer_list",
  "mesh_layer_status",
  "mesh_pattern_register",
  "mesh_pattern_run",
  "mesh_job_status",
  "mesh_pattern_inspect",
  "mesh_checkpoint",
  "mesh_verify",
  "mesh_export",
  "mesh_import",
  "audit.chronology",
  "audit.lineage",
  "audit.consensus",
  "audit.witness",
  "audit.contradiction",
  "audit.coverage",
  "audit.causality",
  "audit.adversarial",
  "audit.earth.compare",
  "audit.model.run",
  "audit.receipt.verify",
  "atlas.catalog",
  "atlas.compare",
  "trace.case",
  "trace.run",
  "trace.replay",
  "trace.diff",
  "trace.receipt",
  "trace.depth",
  "audit_engine",
]);

export const EXTENSION_WRITE_OPS = Object.freeze([
  "cross_lattice_append",
  "cross_lattice_import",
  "history_source_stage",
  "history_admit",
  "history_refuse",
  "history_retract",
  "history_correct",
  "mesh_pattern_register",
  "mesh_pattern_run",
  "mesh_checkpoint",
  "mesh_import",
  "trace.case",
  "trace.run",
]);

const OP_SET = new Set(EXTENSION_OPS);

export function isExtensionOp(op) {
  return OP_SET.has(String(op || ""));
}

export function resetExtensionStores() {
  resetCrossLatticeStore();
  resetHistoryMeshStore();
  resetAuditTraceStore();
}

export async function noteRuntimeCrossPoint(fields = {}) {
  return appendCrossLattice({
    source_surface: fields.source_surface || "runtime",
    source_chain: fields.source_chain || "azrt-dual-lattice-1.0",
    source_seq: fields.source_seq ? String(fields.source_seq) : "",
    card_h: fields.card_h || null,
    receipt_h: fields.receipt_h || null,
    document_hash: fields.document_hash || null,
    runtime_primary: fields.runtime_primary || null,
    runtime_secondary: fields.runtime_secondary || null,
    recorded_at: fields.recorded_at || recordedAtNow(),
  });
}

export async function runExtensionOp(op, payload = {}) {
  const src = payload && typeof payload === "object" ? payload : {};
  if (op === "receipt_v1_hash") {
    if (src.golden === true) return { ok: true, op, ...(await goldenReceipt()) };
    const minted = src.core ? await hashReceipt(src.core) : await hashReceipt(src);
    return { ok: true, op, ...minted };
  }
  if (op === "receipt_v1_verify") {
    if (src.receipt) return { op, ...(await verifyReceipt(src.receipt)) };
    if (src.golden === true && src.h == null && src.payload == null) {
      const golden = await goldenReceipt();
      return { ok: golden.receipt_match === true && golden.payload_match === true, op, ...golden };
    }
    return { op, ...(await verifyReceipt(src)) };
  }
  if (op === "cross_lattice_append") {
    if (!(src.persist_confirmed === true || src.dry_run === true)) {
      return { ok: false, refused: true, code: "MCP-CONFIRM-REQUIRED", message: "cross_lattice_append needs confirm=true." };
    }
    if (src.dry_run === true) return { ok: true, dry_run: true, mutated: false, op };
    try {
      return { ok: true, op, ...(await noteRuntimeCrossPoint(src)) };
    } catch (err) {
      return { ok: false, refused: true, op, code: err.code || "4DM-CROSS-APPEND", message: err.message || String(err) };
    }
  }
  if (op === "cross_lattice_verify") {
    if (src.golden === true && !src.bundle && !src.points && !src.point && src.h == null) {
      const runtime = await goldenCrossLattice();
      const standalone = await standaloneGoldenCrossLattice();
      return { ok: standalone.match === true, op, runtime, standalone };
    }
    if (src.bundle || src.points) return { op, ...(await verifyCrossChain(src.bundle || src)) };
    return { op, ...(await verifyCrossLattice(src.point || src)) };
  }
  if (op === "cross_lattice_export") return { ok: true, op, ...(await exportCrossLattice()), golden: await goldenCrossLattice(), standalone: await standaloneGoldenCrossLattice() };
  if (op === "cross_lattice_import") {
    if (!(src.persist_confirmed === true || src.dry_run === true)) {
      return { ok: false, refused: true, code: "MCP-CONFIRM-REQUIRED", message: "cross_lattice_import needs confirm=true. FragGate remains the only door." };
    }
    if (src.dry_run === true) return { ok: true, dry_run: true, mutated: false, op };
    try {
      return { op, ...(await importCrossLattice(src.bundle || src, { allow_fork: src.allow_fork === true })) };
    } catch (err) {
      return { ok: false, refused: true, op, code: err.code || "4DM-CROSS-IMPORT", message: err.message || String(err) };
    }
  }
  if (op === "cross_lattice_tip") {
    const exported = await exportCrossLattice();
    return { ok: true, op, tip: exported.tip, n: exported.n, spec: exported.spec };
  }
  if (op === "history_source_stage") return historySourceStage(src);
  if (op === "history_admit") return historyAdmit(src);
  if (op === "history_refuse") return historyRefuse(src);
  if (op === "history_event_list") return historyEventList(src);
  if (op === "history_retract") return historyRetract(src);
  if (op === "history_correct") return historyCorrect(src);
  if (op === "mesh_layer_list") return meshLayerList(src);
  if (op === "mesh_layer_status") return meshLayerStatus(src);
  if (op === "mesh_pattern_register") return meshPatternRegister(src);
  if (op === "mesh_pattern_run") return meshPatternRun(src);
  if (op === "mesh_job_status") return meshJobStatus(src);
  if (op === "mesh_pattern_inspect") return meshPatternInspect(src);
  if (op === "mesh_checkpoint") return meshCheckpoint(src);
  if (op === "mesh_verify") return meshVerify(src);
  if (op === "mesh_export") return meshExport(src);
  if (op === "mesh_import") return meshImport(src);
  if (op === "audit.chronology") return auditChronology(src);
  if (op === "audit.lineage") return auditLineage(src);
  if (op === "audit.consensus") return auditConsensus(src);
  if (op === "audit.witness") return auditWitness(src);
  if (op === "audit.contradiction") return auditContradiction(src);
  if (op === "audit.coverage") return auditCoverage(src);
  if (op === "audit.causality") return auditCausality(src);
  if (op === "audit.adversarial") return auditAdversarial(src);
  if (op === "audit.earth.compare") return auditEarthCompare(src);
  if (op === "audit.model.run") return auditModelRun(src);
  if (op === "audit.receipt.verify") return auditReceiptVerify(src);
  if (op === "atlas.catalog") return atlasCatalog(src);
  if (op === "atlas.compare") return atlasCompare(src);
  if (op === "trace.case") return traceCase(src);
  if (op === "trace.run") return traceRun(src);
  if (op === "trace.replay") return traceReplay(src);
  if (op === "trace.diff") return traceDiff(src);
  if (op === "trace.receipt") return traceReceipt(src);
  if (op === "trace.depth") return traceDepth(src);
  if (op === "audit_engine") return auditEngineOp(src);
  return { unsupported: true };
}
