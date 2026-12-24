/**
 * 4DM-CROSS-LATTICE-V1 — additive cross-hash-chain lattice points.
 * Links standalone 4DM-CARD / 4DM-RECEIPT-V1 hashes with AZRT-DUAL-LATTICE-1.0
 * document_hash / primary / secondary. Does not rewrite either source chain.
 * Author: Aziel Eliab.
 */
import { domainSeparatedHash, isHex64, JcsError } from "./jcs.js";
import { GOLDEN_RECEIPT_H } from "./receipt-v1.js";

export const CROSS_SPEC = "4DM-CROSS-LATTICE-V1";
export const CROSS_SCHEMA = "4dm.cross_lattice.v1";
export const CROSS_DOMAIN = "4DM-CROSS-LATTICE-V1";
export const CROSS_GENESIS = "0".repeat(64);
export const CROSS_CAP = 256;
export const SOURCE_SURFACES = Object.freeze(["standalone", "worker", "runtime"]);
export const SOURCE_CHAINS = Object.freeze(["4dm-card-legacy", "4dm-receipt-v1", "azrt-dual-lattice-1.0"]);
export const CROSS_CORE_KEYS = Object.freeze([
  "card_h",
  "document_hash",
  "prev_cross",
  "receipt_h",
  "recorded_at",
  "runtime_primary",
  "runtime_secondary",
  "schema",
  "source_chain",
  "source_seq",
  "source_surface",
]);
const POINT_KEYS = new Set([...CROSS_CORE_KEYS, "h", "core"]);

export const GOLDEN_CORE = Object.freeze({
  card_h: null,
  document_hash: "c31b7f289ccd67c4831f9dd01fe7389a6e52fe755512cdd36fb8832858346d6f",
  prev_cross: CROSS_GENESIS,
  receipt_h: "8046c30595941e10c93f398273e6b82876a5106629e30215caaa3c3117d7befb",
  recorded_at: "2026-12-23T00:00:00Z",
  runtime_primary: "1".repeat(64),
  runtime_secondary: "2".repeat(64),
  schema: CROSS_SCHEMA,
  source_chain: "azrt-dual-lattice-1.0",
  source_seq: "1",
  source_surface: "runtime",
});

export const STANDALONE_GOLDEN_CORE = Object.freeze({
  card_h: null,
  document_hash: null,
  prev_cross: CROSS_GENESIS,
  receipt_h: GOLDEN_RECEIPT_H,
  recorded_at: "2026-12-23T00:00:00Z",
  runtime_primary: null,
  runtime_secondary: null,
  schema: CROSS_SCHEMA,
  source_chain: "4dm-receipt-v1",
  source_seq: "1",
  source_surface: "standalone",
});
export const STANDALONE_GOLDEN_H = "eef40e17e4effd2dcc10e73f0b5c0d48367ce71d5df841079cec1414aa27d3bc";

const points = [];

export function resetCrossLatticeStore() {
  points.length = 0;
}

export function crossLatticeTip() {
  return points.length ? points[points.length - 1] : null;
}

export function crossLatticePoints() {
  return points.map((p) => ({ ...p, core: { ...p.core } }));
}

function refuse(code, message) {
  return { ok: false, refused: true, match: false, code, message, spec: CROSS_SPEC };
}

function hexOrNull(value, field) {
  if (value == null || value === "") return null;
  const hex = String(value).toLowerCase();
  if (!isHex64(hex)) throw new JcsError("4DM-CROSS-HASH", `${field} must be 64-hex or null`);
  return hex;
}

function extraKeys(obj, allowed) {
  return Object.keys(obj || {}).filter((key) => !allowed.has(key));
}

export function unwrapCrossPoint(point) {
  if (!point || typeof point !== "object" || Array.isArray(point)) {
    throw new JcsError("4DM-CROSS-POINT", "cross-lattice point must be an object");
  }
  const extra = extraKeys(point, POINT_KEYS);
  if (extra.length) throw new JcsError("4DM-CROSS-EXTRA", `extra unhashed fields refused: ${extra.join(",")}`);
  const coreSrc = point.core && typeof point.core === "object" ? point.core : point;
  if (point.core) {
    const coreExtra = extraKeys(point.core, new Set(CROSS_CORE_KEYS));
    if (coreExtra.length) throw new JcsError("4DM-CROSS-EXTRA", `extra unhashed core fields refused: ${coreExtra.join(",")}`);
  }
  return { coreSrc, h: point.h };
}

export function crossCore(input = {}) {
  const core = {
    card_h: hexOrNull(input.card_h, "card_h"),
    document_hash: hexOrNull(input.document_hash, "document_hash"),
    prev_cross: String(input.prev_cross || CROSS_GENESIS).toLowerCase(),
    receipt_h: hexOrNull(input.receipt_h, "receipt_h"),
    recorded_at: String(input.recorded_at || ""),
    runtime_primary: hexOrNull(input.runtime_primary, "runtime_primary"),
    runtime_secondary: hexOrNull(input.runtime_secondary, "runtime_secondary"),
    schema: String(input.schema || CROSS_SCHEMA),
    source_chain: String(input.source_chain || ""),
    source_seq: String(input.source_seq || ""),
    source_surface: String(input.source_surface || ""),
  };
  if (core.schema !== CROSS_SCHEMA) throw new JcsError("4DM-CROSS-SCHEMA", "schema must be 4dm.cross_lattice.v1");
  if (!SOURCE_SURFACES.includes(core.source_surface)) throw new JcsError("4DM-CROSS-SURFACE", "source_surface must be standalone, worker, or runtime");
  if (!SOURCE_CHAINS.includes(core.source_chain)) throw new JcsError("4DM-CROSS-CHAIN", "source_chain is not a declared 4D map chain");
  if (!/^[1-9][0-9]*$/.test(core.source_seq)) throw new JcsError("4DM-CROSS-SEQ", "source_seq must be a string integer >= 1");
  if (!isHex64(core.prev_cross)) throw new JcsError("4DM-CROSS-PREV", "prev_cross must be 64-hex");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(core.recorded_at)) {
    throw new JcsError("4DM-CROSS-TIME", "recorded_at must be RFC3339 UTC with Z");
  }
  if (core.source_chain === "4dm-card-legacy" && !core.card_h) throw new JcsError("4DM-CROSS-CARD", "legacy card bridge requires card_h");
  if (core.source_chain === "4dm-receipt-v1" && !core.receipt_h) throw new JcsError("4DM-CROSS-RECEIPT", "receipt bridge requires receipt_h");
  if (core.source_chain === "azrt-dual-lattice-1.0" && !(core.runtime_primary && core.runtime_secondary)) {
    throw new JcsError("4DM-CROSS-RUNTIME", "runtime bridge requires runtime_primary and runtime_secondary");
  }
  return core;
}

export async function hashCrossLattice(coreInput) {
  const core = crossCore(coreInput);
  const h = await domainSeparatedHash(CROSS_DOMAIN, core);
  return { core, h, spec: CROSS_SPEC };
}

export async function appendCrossLattice(input = {}) {
  if (points.length >= CROSS_CAP) throw new JcsError("4DM-CAP", "cross-lattice cap reached");
  const tip = crossLatticeTip();
  const prev_cross = input.prev_cross || (tip ? tip.h : CROSS_GENESIS);
  const nextSeq = String(input.source_seq || (tip ? Number(tip.core.source_seq) + 1 : 1));
  const minted = await hashCrossLattice({ ...input, prev_cross, source_seq: nextSeq });
  if (tip && minted.core.prev_cross !== tip.h) {
    throw new JcsError("4DM-CROSS-FORK", "prev_cross must cite the current tip; forks stay explicit on import");
  }
  if (tip && !(Number(minted.core.source_seq) > Number(tip.core.source_seq))) {
    throw new JcsError("4DM-CROSS-SEQ", "source_seq must be strictly increasing");
  }
  if (points.some((p) => p.h === minted.h)) return { ...minted, appended: false, idempotent: true };
  const row = { ...minted, appended: true, idempotent: false };
  points.push(row);
  return row;
}

export async function verifyCrossLattice(point) {
  try {
    const { coreSrc, h } = unwrapCrossPoint(point);
    const want = String(h || "").toLowerCase();
    if (!isHex64(want)) return refuse("4DM-CROSS-HASH", "cross-lattice hash missing or not 64 lowercase hex");
    const hashed = await hashCrossLattice(coreSrc);
    const match = want === hashed.h;
    return { ok: match, match, h: hashed.h, recomputed: hashed.h, core: hashed.core, spec: CROSS_SPEC };
  } catch (err) {
    return refuse(err.code || "4DM-CROSS-VERIFY", err.message || String(err));
  }
}

export async function verifyCrossChain(bundle) {
  const list = Array.isArray(bundle) ? bundle : Array.isArray(bundle && bundle.points) ? bundle.points : null;
  if (!list) return refuse("4DM-CROSS-IMPORT", "cross-lattice bundle needs a points array");
  let prev = CROSS_GENESIS;
  let lastSeq = 0;
  const steps = [];
  let match = true;
  const seen = new Set();
  for (let i = 0; i < list.length; i++) {
    const verified = await verifyCrossLattice(list[i]);
    const core = verified.core || {};
    const seq = Number(core.source_seq);
    const linked = core.prev_cross === prev;
    const genesis = i === 0 ? core.prev_cross === CROSS_GENESIS : true;
    const mono = Number.isInteger(seq) && seq > lastSeq;
    const dup = verified.h && seen.has(verified.h);
    const ok = Boolean(verified.match && linked && genesis && mono && !dup);
    if (!ok) match = false;
    if (verified.h) seen.add(verified.h);
    steps.push({ i, h: verified.h || null, prev_cross: core.prev_cross || null, source_seq: core.source_seq || null, linked, match: Boolean(verified.match), ok });
    if (verified.h) prev = verified.h;
    if (mono) lastSeq = seq;
  }
  return { ok: match, match, n: list.length, tip: list.length && steps[steps.length - 1].h ? steps[steps.length - 1].h : CROSS_GENESIS, steps, spec: CROSS_SPEC };
}

export async function exportCrossLattice() {
  const exportedPoints = points.map((p) => ({ core: { ...p.core }, h: p.h }));
  const verified = await verifyCrossChain(exportedPoints);
  return {
    schema: CROSS_SCHEMA,
    spec: CROSS_SPEC,
    genesis: CROSS_GENESIS,
    tip: verified.tip,
    n: points.length,
    points: exportedPoints,
    match: verified.match,
  };
}

export async function importCrossLattice(bundle, { allow_fork = false } = {}) {
  const list = Array.isArray(bundle) ? bundle : Array.isArray(bundle && bundle.points) ? bundle.points : null;
  if (!list) return refuse("4DM-CROSS-IMPORT", "import needs a 4DM-CROSS-LATTICE-V1 bundle with a points array");
  if (!list.length) return refuse("4DM-CROSS-IMPORT", "import needs a 4DM-CROSS-LATTICE-V1 bundle with points");
  const verified = await verifyCrossChain(list);
  if (!verified.match) return refuse("4DM-CROSS-VERIFY", "cross-lattice bundle failed verification");
  const imported = [];
  for (const row of list) {
    let unwrapped;
    try {
      unwrapped = unwrapCrossPoint(row);
    } catch (err) {
      return refuse(err.code || "4DM-CROSS-VERIFY", err.message || String(err));
    }
    const hashed = await hashCrossLattice(unwrapped.coreSrc);
    if (String(unwrapped.h || "").toLowerCase() !== hashed.h) {
      return refuse("4DM-CROSS-VERIFY", "imported point hash mismatch");
    }
    const existing = points.find((p) => p.h === hashed.h);
    if (existing) {
      imported.push({ h: existing.h, idempotent: true });
      continue;
    }
    if (points.length >= CROSS_CAP) return refuse("4DM-CAP", "cross-lattice cap reached");
    const tip = crossLatticeTip();
    if (tip && hashed.core.prev_cross !== tip.h && !allow_fork) {
      return refuse("4DM-CROSS-FORK", "import prev_cross does not cite the runtime tip");
    }
    if (!tip && hashed.core.prev_cross !== CROSS_GENESIS && !allow_fork) {
      return refuse("4DM-CROSS-FORK", "import of a non-genesis prefix is refused");
    }
    points.push({ core: hashed.core, h: hashed.h, spec: CROSS_SPEC, appended: true, imported: true });
    imported.push({ h: hashed.h, idempotent: false });
  }
  return { ok: true, imported: imported.length, points: imported, tip: crossLatticeTip() && crossLatticeTip().h };
}

export async function goldenCrossLattice() {
  const minted = await hashCrossLattice(GOLDEN_CORE);
  return { core: minted.core, h: minted.h, spec: CROSS_SPEC };
}

export async function standaloneGoldenCrossLattice() {
  const minted = await hashCrossLattice(STANDALONE_GOLDEN_CORE);
  return { core: minted.core, h: minted.h, spec: CROSS_SPEC, match: minted.h === STANDALONE_GOLDEN_H };
}

export function recordedAtNow(now = new Date()) {
  return now.toISOString().replace(/\.\d{3}Z$/, "Z");
}
