/**
 * 4dmap in-process ops. Author: Aziel Eliab.
 */
import { resetLatticeStore, runLatticeOp, wantsLibraryPin } from "./lattice.js";
import {
  AUTHOR,
  DOMAINS_ARE_DOORS,
  LAYER,
  LIMITATION,
  NAME,
  PRODUCT,
  SEQUENTIAL_GATE,
  SPEC,
  VERSION,
  fourdmapHealth,
  fourdmapSkill,
  cardNew,
  cardPin,
  cardSpan,
  cardJoin,
  cardWalk,
  cardList,
  verifyHash,
  frameStatus,
  axisDescribe,
  walkTrace,
  cardExport,
  cardImport,
  verifyChain,
  neighborCite,
  pin,
  span,
  stack,
  gap,
  fork,
  walk,
  lens,
  classMark,
  cohort,
  absence,
  cap,
  join,
  list,
  example,
} from "./engine.js";
import { layersCatalogWithFixturesOp, layersEpochOp, layerValidateOp, viewerConfigOp } from "./data-layers.js";
import { EXTENSION_OPS, isExtensionOp, noteRuntimeCrossPoint, resetExtensionStores, runExtensionOp } from "./extension.js";

export const FOURDMAP_OPS = [
  "health",
  "skill",
  "pin",
  "span",
  "stack",
  "gap",
  "fork",
  "walk",
  "lens",
  "class",
  "cohort",
  "absence",
  "cap",
  "join",
  "list",
  "example",
  "card_new",
  "card_pin",
  "card_span",
  "card_join",
  "card_walk",
  "card_list",
  "verify_hash",
  "frame_status",
  "axis_describe",
  "walk_trace",
  "card_export",
  "card_import",
  "verify_chain",
  "neighbor_cite",
  "memory_cite",
  "memory_observe",
  "library_pin",
  "plot",
  "possibility",
  "pattern_recall",
  "lattice_tip",
  "poison_refuse",
  "news_status",
  "news_pin",
  "news_open",
  "news_ingest",
  "news_sources",
  "news_weather",
  "news_black_swan",
  "news_feed",
  "news_item",
  "news_sky",
  "news_pins",
  "news_pin_open",
  "news_receipts",
  "news_verify",
  "news_globe",
  "news_events_list",
  "news_backfill_status",
  "news_issues_list",
  "news_daily_run",
  "news_events_import",
  // 4DM-LAYER-CONTRACT-1.0 (ported from AzielEliab/4dmap #15). Same FragGate door; no new door.
  "layers_catalog",
  "layers_epoch",
  "layer_validate",
  "viewer_config",
  ...EXTENSION_OPS,
];

/**
 * AZNEWS-LIVE-1.0 reads. When the AZNEWS Durable Object is bound, these ops read the
 * stored real data (and mint view receipts). Unbound, the legacy in-memory path answers.
 */
const LIVE_READS = {
  news_status: "status",
  news_sources: "sources",
  news_weather: "weather",
  news_feed: "feed",
  news_item: "item",
  news_sky: "sky",
  news_pins: "pins",
  news_pin_open: "pin",
  news_receipts: "receipts",
  news_verify: "verify",
  news_globe: "globe",
  // 4DMap's own joined path, wired to the AzNewsStore (item -> pins, pin -> item).
  news_pin: "news_pin",
  news_open: "news_open",
  news_events_list: "news_events_list",
  news_backfill_status: "news_backfill_status",
  news_issues_list: "news_issues_list",
};

const DAILY_WRITES = new Set(["news_daily_run", "news_events_import"]);

const LATTICE_OPS = new Set([
  "memory_cite",
  "memory_observe",
  "library_pin",
  "plot",
  "possibility",
  "pattern_recall",
  "lattice_tip",
  "poison_refuse",
  "news_status",
  "news_pin",
  "news_open",
  "news_ingest",
  "news_sources",
  "news_weather",
  "news_black_swan",
]);

function latticeEnvelope(op, body) {
  return {
    product: PRODUCT,
    name: NAME,
    version: VERSION,
    spec: SPEC,
    true_engine_runtime: true,
    kv_increment: false,
    door: "fraggate",
    sequential_gate: SEQUENTIAL_GATE,
    domains_are_doors: DOMAINS_ARE_DOORS,
    not_a_door: true,
    layer: LAYER,
    author: AUTHOR,
    op,
    ...body,
  };
}

export function fourdmapHealthOp() {
  return fourdmapHealth();
}

export function fourdmapSkillOp() {
  return fourdmapSkill();
}

export function resetFourdmapLattice() {
  resetLatticeStore();
  resetExtensionStores();
}

async function runLiveRead(op, payload, env) {
  const { aznewsCall } = await import("../../aznews-do.js");
  const body = { ...(payload || {}) };
  if (!body.via) body.via = "fraggate:4dmap." + op;
  const out = await aznewsCall(env, LIVE_READS[op], body);
  return latticeEnvelope(op, {
    ...out,
    live_store: "durable-object-sqlite",
    software_tab: false,
    mcp_tool: false,
    installed: false,
    field_1_0: false,
    alt_internet_live: true,
    packet_path_live: true,
    mesh_node_live: true,
    mesh_node: false,
    page: "/aznews",
  });
}

export async function runFourdmap(op, payload, _scratch, env) {
  if (op === "health") return fourdmapHealth();
  const legacyJoin = (op === "news_pin" || op === "news_open") && payload && (payload.fetch === true || payload.real === true);
  if (LIVE_READS[op] && env && env.AZNEWS && !legacyJoin && !(payload && (payload.fixture === true || payload.observation))) {
    if (op === "news_sources" && payload && payload.fetch === true) {
      // fall through to the legacy single-outlet probe
    } else {
      return runLiveRead(op, payload, env);
    }
  }
  if (["news_feed", "news_item", "news_sky", "news_pins", "news_pin_open", "news_receipts", "news_verify", "news_globe", "news_events_list", "news_backfill_status", "news_issues_list"].includes(op)) {
    return latticeEnvelope(op, { ok: false, refused: true, code: "AZNEWS-STORE-UNBOUND", message: "The AZNEWS store is not bound in this isolate. Nothing was read." });
  }
  if (DAILY_WRITES.has(op)) {
    const dry = payload && (payload.dry_run === true || payload.dry_run === "1" || payload.dry_run === 1);
    if (!(payload && payload.persist_confirmed === true) && !dry) {
      return latticeEnvelope(op, { ok: false, refused: true, code: "MCP-CONFIRM-REQUIRED", message: `${op} needs confirm=true. Nothing was stored.` });
    }
    if (!(env && env.AZNEWS)) {
      return latticeEnvelope(op, { ok: false, refused: true, code: "AZNEWS-STORE-UNBOUND", message: "The AZNEWS store is not bound in this isolate. Nothing was written." });
    }
    const { aznewsCall, mapCall } = await import("../../aznews-do.js");
    const body = { ...(payload || {}) };
    delete body.internal;
    if (!body.via) body.via = "fraggate:4dmap." + op;
    const storeOp = op === "news_daily_run" ? "news_daily_run" : "news_events_import";
    const out = await aznewsCall(env, storeOp, body);
    if (out && out.ok && Array.isArray(out.majors) && out.majors.length && payload && payload.persist_confirmed === true && !dry) {
      out.cross_lattice = await mapCall(env, "map_news_bridge", { persist_confirmed: true, events: out.majors });
    }
    return latticeEnvelope(op, {
      ...out,
      live_store: "durable-object-sqlite",
      software_tab: false,
      mcp_tool: false,
      page: "/aznews",
    });
  }
  if (op === "skill") return fourdmapSkill();
  if (LATTICE_OPS.has(op) || (op === "pin" && wantsLibraryPin(payload))) {
    try {
      const ran = op === "pin" ? "library_pin" : op;
      const out = await runLatticeOp(ran, payload);
      // 4DMAP-PLOT-PERSIST-1.0: library_pin cards go to the 4dmap-v1 store (append-only, dual
      // lattice, tethered to the copies). FragGate already required confirm=true for this op.
      // dry_run persists nothing. plot also lists the persisted "plotted" layer.
      const dry = payload && (payload.dry_run === true || payload.dry_run === "1" || payload.dry_run === 1);
      const confirmed = payload && payload.persist_confirmed === true;
      if (env && env.AZNEWS && ran === "library_pin" && out && out.ok && out.card && !dry && !confirmed) {
        out.persisted = { ok: false, stored: false, refused: true, code: "MCP-CONFIRM-REQUIRED", message: "Persisting a pin to the permanent 4dmap-v1 lattice needs confirm=true. Retry the same call with top-level confirm: true. Nothing was stored." };
      } else if (env && env.AZNEWS && ran === "library_pin" && out && out.ok && out.card && !dry) {
        const { mapCall } = await import("../../aznews-do.js");
        out.persisted = await mapCall(env, "map_plot", { card: out.card, pin_type: payload && payload.pin_type });
      } else if (ran === "library_pin" && out && out.ok) {
        out.persisted = { ok: false, stored: false, reason: dry ? "dry_run: nothing was stored." : "The 4dmap-v1 store is not bound in this isolate; the pin lives in this instance only." };
      }
      if (ran === "library_pin" && out && out.ok && out.card && !dry && confirmed) {
        const persisted = out.persisted && out.persisted.ok ? out.persisted : {};
        out.cross_lattice = await noteRuntimeCrossPoint({
          source_surface: "runtime",
          source_chain: persisted.document_hash || persisted.seq ? "azrt-dual-lattice-1.0" : "4dm-card-legacy",
          source_seq: String(persisted.seq || ""),
          card_h: out.card.h || out.h || null,
          receipt_h: null,
          document_hash: persisted.document_hash || (out.persisted && out.persisted.lattice && out.persisted.lattice.document_hash) || null,
          runtime_primary: persisted.primary || (persisted.lattice && persisted.lattice.primary) || null,
          runtime_secondary: persisted.secondary || (persisted.lattice && persisted.lattice.secondary) || null,
        });
      } else if (ran === "library_pin" && out && out.ok) {
        out.cross_lattice = { appended: false, reason: dry ? "dry_run: nothing was appended." : "cross-lattice append needs persist_confirmed from top-level confirm=true." };
      }
      if (env && env.AZNEWS && ran === "plot" && out && out.ok) {
        const { mapCall } = await import("../../aznews-do.js");
        const stored = await mapCall(env, "map_read", { layers: "plotted", limit: 200 });
        out.persisted_pins = stored && stored.ok ? stored.pins : [];
        out.persisted_store = stored && stored.ok ? { spec: "4DMAP-PLOT-PERSIST-1.0", count: (stored.pins || []).length, lattice_live: stored.lattice_live } : stored;
      }
      if (ran === "plot" && out && out.ok && !dry && confirmed) {
        const first = Array.isArray(out.pins) && out.pins[0] ? out.pins[0] : null;
        out.cross_lattice = await noteRuntimeCrossPoint({
          source_surface: "runtime",
          source_chain: "4dm-card-legacy",
          source_seq: "",
          card_h: first && first.h ? first.h : null,
          receipt_h: null,
          document_hash: null,
          runtime_primary: null,
          runtime_secondary: null,
        });
      } else if (ran === "plot" && out && out.ok) {
        out.cross_lattice = { appended: false, reason: dry ? "dry_run: nothing was appended." : "cross-lattice append needs persist_confirmed from top-level confirm=true." };
      }
      return latticeEnvelope(ran, out);
    } catch (err) {
      if (err && err.code) {
        return latticeEnvelope(op, {
          ok: false,
          refused: true,
          code: err.code,
          message: err.message || String(err),
        });
      }
      throw err;
    }
  }
  if (op === "pin") return pin(payload);
  if (op === "span") return span(payload);
  if (op === "stack") return stack(payload);
  if (op === "gap") return gap(payload);
  if (op === "fork") return fork(payload);
  if (op === "walk") return walk(payload);
  if (op === "lens") return lens(payload);
  if (op === "class") return classMark(payload);
  if (op === "cohort") return cohort(payload);
  if (op === "absence") return absence(payload);
  if (op === "cap") return cap(payload);
  if (op === "join") return join(payload);
  if (op === "list") return list(payload);
  if (op === "example") return example(payload);
  if (op === "card_new") return cardNew(payload);
  if (op === "card_pin") return cardPin(payload);
  if (op === "card_span") return cardSpan(payload);
  if (op === "card_join") return cardJoin(payload);
  if (op === "card_walk") return cardWalk(payload);
  if (op === "card_list") return cardList(payload);
  if (op === "verify_hash") return verifyHash(payload);
  if (op === "frame_status") return frameStatus(payload);
  if (op === "axis_describe") return axisDescribe(payload);
  if (op === "walk_trace") return walkTrace(payload);
  if (op === "card_export") return cardExport(payload);
  if (op === "card_import") return cardImport(payload);
  if (op === "verify_chain") return verifyChain(payload);
  if (op === "neighbor_cite") return neighborCite(payload);
  if (op === "layers_catalog") return layersCatalogWithFixturesOp(payload);
  if (op === "layers_epoch") return layersEpochOp(payload);
  if (op === "layer_validate") return layerValidateOp(payload);
  if (op === "viewer_config") return viewerConfigOp(payload);
  if (isExtensionOp(op)) {
    const body = payload && typeof payload === "object" ? { ...payload } : {};
    // audit_engine is read-only. persist_confirmed is a FragGate write-gate flag,
    // not an expansion.js contract field; strip it before the strict exact() check.
    if (op === "audit_engine") delete body.persist_confirmed;
    const out = await runExtensionOp(op, body);
    return latticeEnvelope(op, out);
  }
  return { unsupported: true };
}

export { LIMITATION, VERSION, SPEC, AUTHOR };
