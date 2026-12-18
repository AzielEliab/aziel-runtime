/**
 * 4DM-LAYER-CONTRACT-1.0 — Phase 0 data-layer contract, Phase 1 MVP layer catalog,
 * epoch evaluator, and dual globe viewer config for the in-process 4DMap engine.
 *
 * Ported from AzielEliab/4dmap #15 (f38b38b16522c0d0989d7741797afcf62bae9f39) into
 * aziel-runtime, with the edge cases noted as P3s on that PR tightened:
 *   1. strict signed ISO date/year parsing (no trailing garbage, real calendar days,
 *      bounded year range, ASCII digits only);
 *   2. forbidden contract keys normalized ("-" -> "_") and honesty flags checked
 *      recursively across nested objects and arrays;
 *   3. an unparseable epoch fails closed (refusal + every layer ABSENT / Π-EMPTY);
 *   4. viewport_width / max_touch_points accept short ASCII digit strings only.
 *
 * Maps open geospatial & temporal datasets onto the 4DMap four-axis frame
 * (T time, Δ change, Γ class, Π path/walk) without inventing marks, backdating
 * classes, infilling empty eras, or claiming live fabric / installed engines.
 *
 * FragGate stays THE single door (new_door: false, domains_are_doors: false).
 * Author: Aziel Eliab only.
 */
import { canonicalize, sha256Hex } from "../../session-core.js";
import { CardError, SCHEMA, PI_EMPTY, scanIdentity, scanIntent } from "./product-card.js";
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
} from "./engine.js";

export const LAYER_CONTRACT_SPEC = "4DM-LAYER-CONTRACT-1.0";
export const LAYER_CONTRACT_SOURCE = "AzielEliab/4dmap#15 f38b38b16522c0d0989d7741797afcf62bae9f39";

export const EPISTEMIC_LADDER = Object.freeze([
  "OBSERVED",
  "RECONSTRUCTED",
  "MODELED",
  "PROJECTED",
  "POSSIBILITY",
  "ABSENT",
]);

export const FRAG_OPS_MAP = Object.freeze({
  door: "POST /v1/fraggate/call",
  slug: "4dmap",
  new_door: false,
  ops: Object.freeze({
    open_card: "card_new",
    pin_epoch_and_source: "card_pin",
    span_change: "card_span",
    walk_path: "card_walk",
    record_gap: "gap",
    absence_lens: "absence",
    cite_neighbor: "neighbor_cite",
    plot_pins: "plot",
    verify_chain: "verify_chain",
    export_bundle: "card_export",
  }),
  layer_contract_ops: Object.freeze(["layers_catalog", "layers_epoch", "layer_validate", "viewer_config"]),
});

export const REFUSAL_CODES = Object.freeze({
  invent_mark: "4DM-INVENT-REFUSE",
  backdate_class: "4DM-BACKDATE-REFUSE",
  truth_score: "4DM-TRUTH-REFUSE",
  lumen_panel: "4DM-LUMEN-REFUSE",
  hash_required: "4DM-HASH-REQUIRED",
  epistemic_invalid: "4DM-EPISTEMIC-INVALID",
  honesty_refuse: "4DM-HONESTY-REFUSE",
  noncommercial_refuse: "4DM-NONCOMMERCIAL-REFUSE",
  time_invalid: "4DM-TIME-INVALID",
  held_layer: "4DM-HELD-LAYER",
  card_hash_mismatch: "4DM-HASH-MISMATCH",
});

export const HONESTY_FLAGS = Object.freeze({
  installed: false,
  engine_installed: false,
  live: false,
  infilled: false,
  new_door: false,
});

/** Signed ISO years are bounded to six digits either side of year 0. */
export const YEAR_MIN = -999999;
export const YEAR_MAX = 999999;

const SHA256_RE = /^[0-9a-f]{64}$/;
// Strict signed ISO: optional '-', 1..6 ASCII digits, optional -MM or -MM-DD. Nothing after.
const SIGNED_ISO_RE = /^(-?)([0-9]{1,6})(?:-([0-9]{2})(?:-([0-9]{2}))?)?$/;
const ASCII_UINT_RE = /^[0-9]{1,5}$/;
// Ingest timestamps: full ISO-8601 date-time with explicit zone, ASCII only.
const UTC_STAMP_RE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})[T ]([0-9]{2}):([0-9]{2})(?::([0-9]{2})(?:\.([0-9]{1,6}))?)?(Z|[+-][0-9]{2}:[0-9]{2})$/;

const RECURSIVE_HONESTY_FLAGS = new Set(["installed", "engine_installed", "live", "infilled", "new_door"]);

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function clone(v) {
  return JSON.parse(JSON.stringify(v));
}

function daysInMonth(year, month) {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return leap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function timeInvalid(msg) {
  return new CardError("4DM-TIME-INVALID", msg);
}

/**
 * Parse a strict ISO date or signed BCE year ("-9999", "-009999-01-01", "1854-01-01").
 * Returns a comparable [year, month, day] tuple. Throws CardError 4DM-TIME-INVALID otherwise.
 */
export function parseSignedIsoEpoch(value) {
  if (typeof value === "boolean") throw timeInvalid("epoch cannot be a boolean");
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) throw timeInvalid("numeric epoch must be a safe integer year");
    if (value < YEAR_MIN || value > YEAR_MAX) throw timeInvalid("epoch year out of range");
    return [value, 1, 1];
  }
  if (typeof value !== "string" || !value.trim()) {
    throw timeInvalid("epoch must be a non-empty ISO date or signed year");
  }
  const text = value.trim();
  if (text.length > 14) throw timeInvalid("epoch is too long for a signed ISO date");
  const m = SIGNED_ISO_RE.exec(text);
  if (!m) throw timeInvalid("invalid signed ISO epoch (expected YYYY, YYYY-MM, or YYYY-MM-DD with an optional leading '-')");
  let year = Number(m[2]);
  if (m[1] === "-") year = -year;
  if (Object.is(year, -0)) year = 0;
  if (year < YEAR_MIN || year > YEAR_MAX) throw timeInvalid("epoch year out of range");
  const month = m[3] ? Number(m[3]) : 1;
  const day = m[4] ? Number(m[4]) : 1;
  if (month < 1 || month > 12) throw timeInvalid("month out of range in epoch");
  if (day < 1 || day > daysInMonth(year, month)) throw timeInvalid("day out of range for that month in epoch");
  return [year, month, day];
}

export function tryParseSignedIsoEpoch(value) {
  try {
    return parseSignedIsoEpoch(value);
  } catch (err) {
    if (err && err.code === "4DM-TIME-INVALID") return null;
    throw err;
  }
}

function cmpTuple(a, b) {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  }
  return 0;
}

export function formatSignedIsoYear(year) {
  if (year < 0) return "-" + String(Math.abs(year)).padStart(4, "0");
  return String(year).padStart(4, "0");
}

function parseUtcTimestamp(text, label) {
  if (typeof text !== "string" || !text.trim()) throw timeInvalid(label + " must be a non-empty ISO-8601 timestamp with a zone");
  const raw = text.trim();
  const m = UTC_STAMP_RE.exec(raw);
  if (!m) throw timeInvalid(label + " must be an ISO-8601 date-time with an explicit zone (e.g. 2026-12-18T00:00:00Z)");
  const [y, mo, d, h, mi] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5])];
  const s = m[6] ? Number(m[6]) : 0;
  if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) throw timeInvalid(label + " has an impossible calendar date");
  if (h > 23 || mi > 59 || s > 60) throw timeInvalid(label + " has an out-of-range clock time");
  let offsetMin = 0;
  if (m[8] !== "Z") {
    const sign = m[8][0] === "-" ? -1 : 1;
    const oh = Number(m[8].slice(1, 3));
    const om = Number(m[8].slice(4, 6));
    if (oh > 23 || om > 59) throw timeInvalid(label + " has an out-of-range zone offset");
    offsetMin = sign * (oh * 60 + om);
  }
  const ms = Date.UTC(y, mo - 1, d, h, mi, s) - offsetMin * 60000;
  return ms;
}

function utcNowIso() {
  return new Date().toISOString().replace(/\.[0-9]{3}Z$/, "Z");
}

function normKey(key) {
  return String(key).toLowerCase().trim().replace(/-/g, "_");
}

/** Recursively refuse forbidden contract keys (hyphen/underscore and case normalized). */
export function scanForbiddenContractKeys(value, path = "") {
  if (isPlainObject(value)) {
    for (const [key, inner] of Object.entries(value)) {
      const low = normKey(key);
      if (low === "truth_score") throw new CardError("4DM-TRUTH-REFUSE", "forbidden field " + path + key + ": 4DMap never emits truth_score");
      if (low === "lumen_panel") throw new CardError("4DM-LUMEN-REFUSE", "forbidden field " + path + key + ": 4DMap never emits lumen_panel");
      if (low === "invent_mark" && inner) throw new CardError("4DM-INVENT-REFUSE", "invent_mark is refused: pin only what the cited source declares");
      if (low === "backdate_class" && inner) throw new CardError("4DM-BACKDATE-REFUSE", "backdate_class is refused: stamp Γ at ingest time and carry historic epoch on T");
      scanForbiddenContractKeys(inner, path + key + ".");
    }
  } else if (Array.isArray(value)) {
    value.forEach((inner, i) => scanForbiddenContractKeys(inner, path + i + "."));
  }
}

/**
 * Recursively require installed / engine_installed / live / infilled / new_door to be
 * exactly false wherever they appear (nested objects and arrays included).
 */
export function validateHonestyFlags(value, path = "") {
  if (isPlainObject(value)) {
    for (const [key, inner] of Object.entries(value)) {
      if (RECURSIVE_HONESTY_FLAGS.has(normKey(key)) && inner !== false) {
        throw new CardError("4DM-HONESTY-REFUSE", path + key + " must remain false; 4DMap does not claim live fabric, installed engines, infilled gaps, or a new door");
      }
      validateHonestyFlags(inner, path + key + ".");
    }
  } else if (Array.isArray(value)) {
    value.forEach((inner, i) => validateHonestyFlags(inner, path + i + "."));
  }
}

function canonicalLayerCardPayload(card) {
  const out = {};
  for (const k of Object.keys(card).sort()) if (k !== "card_hash") out[k] = card[k];
  return out;
}

/** SHA-256 of canonical sorted JSON (card_hash excluded); matches the product card digest. */
export async function layerCardDigest(card) {
  return sha256Hex(canonicalize(canonicalLayerCardPayload(card)));
}

function truthy(v) {
  return v === true || v === 1 || v === "1" || v === "true";
}

/**
 * Build and fail-closed-verify a 4DM-CARD data-layer card.
 */
export async function buildLayerCard(input = {}) {
  const {
    layer,
    epistemic,
    source,
    t_axis: tAxis,
    delta_axis: deltaAxis = null,
    gamma_axis: gammaAxis = null,
    pi_axis: piAxis = null,
    declared_at: declaredAt = null,
    fixture = false,
    allow_non_commercial: allowNonCommercial = false,
    extra = null,
  } = input || {};

  if (typeof layer !== "string" || !layer.trim()) throw new CardError("4DM-LAYER-INVALID", "layer id must be a non-empty string");
  if (!EPISTEMIC_LADDER.includes(epistemic)) {
    throw new CardError("4DM-EPISTEMIC-INVALID", "epistemic must be one of " + EPISTEMIC_LADDER.join(", "));
  }

  if (extra != null) {
    if (!isPlainObject(extra)) throw new CardError("4DM-CARD-INVALID", "extra must be an object");
    scanForbiddenContractKeys(extra);
    validateHonestyFlags(extra);
  }
  for (const part of [source, tAxis, deltaAxis, gammaAxis, piAxis]) {
    if (part != null) {
      scanForbiddenContractKeys(part);
      validateHonestyFlags(part);
    }
  }

  if (!isPlainObject(source)) throw new CardError("4DM-HASH-REQUIRED", "source block must be an object with a 64-hex sha256");
  const sha = typeof source.sha256 === "string" ? source.sha256.trim().toLowerCase() : "";
  if (!SHA256_RE.test(sha)) throw new CardError("4DM-HASH-REQUIRED", "no valid 64-hex lowercase sha256 content hash: no hash, no card");
  if (!source.name || typeof source.name !== "string") throw new CardError("4DM-SOURCE-INVALID", "source.name is required");
  if (!source.url && !source.doi) throw new CardError("4DM-SOURCE-INVALID", "source.url or source.doi is required");
  if (!source.license || typeof source.license !== "string") throw new CardError("4DM-SOURCE-INVALID", "source.license is required");
  if (typeof source.commercial_ok !== "boolean") throw new CardError("4DM-SOURCE-INVALID", "source.commercial_ok must be an explicit boolean");
  if (source.commercial_ok === false && !truthy(allowNonCommercial)) {
    throw new CardError("4DM-NONCOMMERCIAL-REFUSE", "non-commercial-only dataset excluded by default (pass allow_non_commercial=true to opt in)");
  }

  if (!isPlainObject(tAxis)) throw timeInvalid("T axis must be an object");
  const precision = typeof tAxis.precision === "string" ? tAxis.precision.trim() : "";
  if (!precision) throw timeInvalid("T.precision is required");
  const vf = tAxis.valid_from ?? null;
  const vt = tAxis.valid_to ?? null;
  const vfT = vf !== null ? parseSignedIsoEpoch(vf) : null;
  const vtT = vt !== null ? parseSignedIsoEpoch(vt) : null;
  if (vfT && vtT && cmpTuple(vfT, vtT) > 0) throw timeInvalid("T.valid_from is after T.valid_to");

  const genesisIso = declaredAt == null || declaredAt === "" ? utcNowIso() : declaredAt;
  const genesisMs = parseUtcTimestamp(genesisIso, "declared_at");

  let normGamma = null;
  if (gammaAxis !== null && gammaAxis !== undefined) {
    if (!isPlainObject(gammaAxis)) throw new CardError("4DM-GAMMA-INVALID", "Γ axis must be an object or null");
    normGamma = { ...gammaAxis };
    const gammaTs = normGamma.declared_at || genesisIso;
    const gammaMs = parseUtcTimestamp(String(gammaTs), "Γ.declared_at");
    if (gammaMs < genesisMs) {
      throw new CardError("4DM-BACKDATE-REFUSE", "Γ.declared_at cannot precede card genesis; stamp Γ at ingest time and carry historic epoch on T");
    }
    normGamma.declared_at = String(gammaTs);
  }

  const card = {
    card: SCHEMA,
    contract: LAYER_CONTRACT_SPEC,
    author: AUTHOR,
    layer: layer.trim(),
    axes: {
      T: { valid_from: vf, valid_to: vt, precision },
      "Δ": deltaAxis ?? null,
      "Γ": normGamma,
      "Π": piAxis ?? null,
    },
    epistemic,
    source: {
      name: String(source.name),
      url: source.url ?? null,
      doi: source.doi ?? null,
      version: String(source.version || "unversioned"),
      license: String(source.license),
      commercial_ok: Boolean(source.commercial_ok),
      file: String(source.file || ""),
      sha256: sha,
    },
    declared_at: String(genesisIso),
    fixture: truthy(fixture),
    installed: false,
    engine_installed: false,
    live: false,
  };
  scanIdentity(card);
  scanIntent(card);
  card.card_hash = await layerCardDigest(card);
  return card;
}

/** Fail-closed verification of a 4DM-CARD data-layer card. */
export async function verifyLayerCard(card, opts = {}) {
  if (!isPlainObject(card)) throw new CardError("4DM-CARD-INVALID", "card must be an object");
  scanForbiddenContractKeys(card);
  validateHonestyFlags(card);
  scanIdentity(card);
  scanIntent(card);
  if (card.card !== SCHEMA) throw new CardError("4DM-CARD-INVALID", "card must be " + SCHEMA);
  if (card.contract !== LAYER_CONTRACT_SPEC) throw new CardError("4DM-CARD-INVALID", "contract must be " + LAYER_CONTRACT_SPEC);
  const axes = card.axes;
  if (!isPlainObject(axes) || !("T" in axes)) throw new CardError("4DM-CARD-INVALID", "axes.T is required");
  const rebuilt = await buildLayerCard({
    layer: typeof card.layer === "string" ? card.layer : "",
    epistemic: typeof card.epistemic === "string" ? card.epistemic : "",
    source: isPlainObject(card.source) ? card.source : {},
    t_axis: isPlainObject(axes.T) ? axes.T : {},
    delta_axis: axes["Δ"] ?? null,
    gamma_axis: axes["Γ"] ?? null,
    pi_axis: axes["Π"] ?? null,
    declared_at: card.declared_at == null ? "" : String(card.declared_at),
    fixture: card.fixture === true,
    allow_non_commercial: truthy(opts.allow_non_commercial),
  });
  const expected = await layerCardDigest(card);
  const given = typeof card.card_hash === "string" ? card.card_hash : "";
  if (!given || given !== expected || given !== rebuilt.card_hash) {
    throw new CardError("4DM-HASH-MISMATCH", "card_hash does not match canonical payload");
  }
  return {
    ok: true,
    verified: true,
    card_hash: expected,
    layer: card.layer,
    epistemic: card.epistemic,
    fixture: card.fixture === true,
    installed: false,
    engine_installed: false,
    live: false,
  };
}

/** Declared Δ span linking two already-verified epoch cards of the same layer. */
export async function buildLayerSpan(cardFrom, cardTo, opts = {}) {
  const v1 = await verifyLayerCard(cardFrom, opts);
  const v2 = await verifyLayerCard(cardTo, opts);
  if (cardFrom.layer !== cardTo.layer) throw new CardError("4DM-SPAN-MISMATCH", "span cards must belong to the same layer");
  const t1 = cardFrom.axes.T.valid_from ?? null;
  const t2 = cardTo.axes.T.valid_from ?? null;
  if (t1 !== null && t2 !== null && cmpTuple(parseSignedIsoEpoch(t1), parseSignedIsoEpoch(t2)) > 0) {
    throw timeInvalid("span card_from epoch is after card_to epoch");
  }
  const span = {
    kind: "4DM-LAYER-SPAN",
    contract: LAYER_CONTRACT_SPEC,
    op: FRAG_OPS_MAP.ops.span_change,
    layer: cardFrom.layer,
    from_hash: v1.card_hash,
    to_hash: v2.card_hash,
    axes: { T: { from: t1, to: t2 }, "Δ": { kind: opts.kind || "epoch_diff", basis: opts.basis || "declared_pins" } },
    infilled: false,
    installed: false,
    engine_installed: false,
    live: false,
  };
  span.span_hash = await sha256Hex(canonicalize(span));
  return span;
}

/** Explicit ABSENT / Π-EMPTY gap; 4DMap never infills empty eras. */
export function buildLayerGap(layer, queryEpoch, opts = {}) {
  const parsed = parseSignedIsoEpoch(queryEpoch);
  const held = Boolean(opts.held);
  const reason = held
    ? "Layer " + layer + " is held (redistribution barred); no public data pinned."
    : "No source record covers " + layer + " at epoch " + String(queryEpoch) + "; drawn as empty (Π-EMPTY), never infilled.";
  return {
    kind: "4DM-LAYER-GAP",
    contract: LAYER_CONTRACT_SPEC,
    op: FRAG_OPS_MAP.ops.record_gap,
    absence_op: FRAG_OPS_MAP.ops.absence_lens,
    layer,
    query_epoch: String(queryEpoch),
    query_year: parsed[0],
    query_iso_year: formatSignedIsoYear(parsed[0]),
    valid_from: opts.valid_from ?? null,
    valid_to: opts.valid_to ?? null,
    epistemic: "ABSENT",
    pi: PI_EMPTY,
    held,
    infilled: false,
    reason: opts.reason || reason,
    installed: false,
    engine_installed: false,
    live: false,
  };
}

// ---------------------------------------------------------------------------
// Phase 1 MVP layers (STAC-style catalog, zero spend, keyless)
// ---------------------------------------------------------------------------

export const PHASE1_LAYERS = Object.freeze([
  {
    id: "base.natural_earth",
    title: "Natural Earth Base",
    phase: 1,
    status: "AVAILABLE",
    held: false,
    snapshot: true,
    epistemic: "OBSERVED",
    epistemic_note: "Modern reference snapshot of coastlines, land, and borders.",
    axes: {
      T: { valid_from: null, valid_to: null, precision: "snapshot" },
      "Δ": null,
      "Γ": { scheme: "natural_earth_feature_class", classes: ["coastline", "land", "border"] },
      "Π": null,
    },
    source: {
      name: "Natural Earth",
      url: "https://www.naturalearthdata.com/",
      doi: null,
      version: "1:10m / 1:50m / 1:110m",
      license: "Public domain",
      commercial_ok: true,
      access: "Shapefiles / GeoJSON / PMTiles",
    },
    coverage: { spatial: "global", resolution: "1:10m, 1:50m, 1:110m", cadence: "Occasional releases (snapshot)" },
  },
  {
    id: "relief.gebco_2026",
    title: "GEBCO Depth & Height (Bathymetry / Elevation)",
    phase: 1,
    status: "AVAILABLE",
    held: false,
    snapshot: true,
    epistemic: "OBSERVED",
    epistemic_note: "Modern bathymetry/elevation grid series (2019-2026); yearly grids reflect improved mapping, not historical terrain change.",
    axes: {
      T: { valid_from: "2019-01-01", valid_to: "2026-12-31", precision: "year" },
      "Δ": { kind: "release_revision", basis: "GEBCO annual grid release diff" },
      "Γ": { scheme: "GEBCO_TID", description: "Source type from the GEBCO Type Identifier (TID) grid" },
      "Π": null,
    },
    source: {
      name: "GEBCO_2026 Grid + TID Grid",
      url: "https://www.gebco.net/data-products/gridded-bathymetry-data",
      wms_url: "https://wms.gebco.net/mapserv",
      doi: null,
      version: "GEBCO_2026 (2019-2026 series)",
      license: "Free; GEBCO terms of use (attribution required)",
      commercial_ok: true,
      access: "netCDF, GeoTIFF, WMS, OPeNDAP",
    },
    coverage: { spatial: "global", resolution: "15 arc-second", cadence: "Annual grid release" },
  },
  {
    id: "ocean.sst.ersst5",
    title: "NOAA ERSST v5 Sea Surface Temperature",
    phase: 1,
    status: "AVAILABLE",
    held: false,
    snapshot: false,
    epistemic: "RECONSTRUCTED",
    epistemic_note: "Observations plus statistical infill from Jan 1854; earlier eras stay ABSENT (Π-EMPTY).",
    axes: {
      T: { valid_from: "1854-01-01", valid_to: "2026-12-31", precision: "month" },
      "Δ": { kind: "anomaly", basis: "climatology stated by NOAA ERSST v5" },
      "Γ": { scheme: "surface_state", classes: ["open_water", "sea_ice"] },
      "Π": null,
    },
    source: {
      name: "NOAA ERSST v5",
      url: "https://www.ncei.noaa.gov/products/extended-reconstructed-sst",
      doi: "10.7289/V5T72FNM",
      version: "v5",
      license: "NOAA free open data",
      commercial_ok: true,
      access: "Monthly netCDF, ERDDAP",
    },
    coverage: { spatial: "global ocean", resolution: "2 degree grid", cadence: "Monthly from 1854-01" },
  },
  {
    id: "population.hyde33",
    title: "HYDE 3.3 Population & Land Use (10,000 BCE - Present)",
    phase: 1,
    status: "AVAILABLE",
    held: false,
    snapshot: false,
    epistemic: "MODELED",
    epistemic_note: "Estimated from proxies and historical models at 5 arc-min; never shown as observed counts.",
    axes: {
      T: { valid_from: "-9999-01-01", valid_to: "2025-12-31", precision: "millennium_to_year" },
      "Δ": { kind: "epoch_growth", basis: "between-epoch modeled population and land-use change" },
      "Γ": { scheme: "hyde_land_use", classes: ["urban", "rural", "cropland", "pasture", "built_up"] },
      "Π": null,
    },
    source: {
      name: "HYDE 3.3",
      url: "https://doi.org/10.24416/uu01-aezzit",
      doi: "10.24416/uu01-aezzit",
      version: "3.3",
      license: "CC BY 4.0",
      commercial_ok: true,
      access: "Yoda DOI download, ASCII grids",
    },
    coverage: { spatial: "global land", resolution: "5 arc-min", cadence: "Millennial early, centennial/decadal mid, annual recent" },
  },
  {
    id: "paths.flights",
    title: "Flight Tracks (Held)",
    phase: 1,
    status: "HELD",
    held: true,
    snapshot: false,
    epistemic: "ABSENT",
    epistemic_note: "Held: OpenSky Network restricts archive access to approved non-profit researchers and bars redistribution. Drawn as Π-EMPTY.",
    axes: {
      T: { valid_from: "2013-01-01", valid_to: null, precision: "second" },
      "Δ": { kind: "altitude_heading_change", basis: "state vector delta (held)" },
      "Γ": { scheme: "aircraft_class", description: "held" },
      "Π": { kind: "flight_walk", status: PI_EMPTY },
    },
    source: {
      name: "OpenSky Network",
      url: "https://opensky-network.org/about/terms-of-use",
      doi: null,
      version: "held",
      license: "Non-profit research only; no redistribution",
      commercial_ok: false,
      access: "HELD (redistribution barred)",
    },
    coverage: { spatial: "global (held)", resolution: "per state vector (held)", cadence: "HELD" },
  },
]);

function flagDefault(v, dflt) {
  if (v === undefined || v === null || v === "") return dflt;
  if (v === true || v === 1 || v === "1" || v === "true") return true;
  if (v === false || v === 0 || v === "0" || v === "false") return false;
  return dflt;
}

/** Deterministic STAC-style Phase 1 data-layer catalog. */
export function listPhase1Catalog(opts = {}) {
  const includeHeld = flagDefault(opts.include_held, true);
  const includeNonCommercial = flagDefault(opts.include_non_commercial, false);
  const layers = [];
  for (const entry of PHASE1_LAYERS) {
    if (entry.held && !includeHeld) continue;
    if (!entry.held && !entry.source.commercial_ok && !includeNonCommercial) continue;
    layers.push(clone(entry));
  }
  return {
    ok: true,
    type: "Catalog",
    stac_version: "1.0.0",
    contract: LAYER_CONTRACT_SPEC,
    author: AUTHOR,
    epistemic_ladder: EPISTEMIC_LADDER.slice(),
    fraggate: clone(FRAG_OPS_MAP),
    zero_spend: true,
    commercial_filter_default: true,
    installed: false,
    engine_installed: false,
    live: false,
    layers,
  };
}

function normalizeLayerIds(raw) {
  if (raw == null || raw === "") return null;
  const list = Array.isArray(raw) ? raw : String(raw).split(",");
  const ids = list.map((s) => String(s).trim()).filter(Boolean);
  return ids.length ? ids : null;
}

/**
 * Evaluate Phase 1 layers at epoch T (signed BCE years included).
 * Held layers and out-of-range layers return active=false, ABSENT, Π-EMPTY, never infilled.
 * An unparseable epoch fails closed: ok=false refusal, every layer ABSENT / Π-EMPTY.
 */
export function evaluateLayersAtEpoch(epoch, opts = {}) {
  const wanted = normalizeLayerIds(opts.layer_ids ?? opts.layers);
  const catalog = listPhase1Catalog({ include_held: opts.include_held, include_non_commercial: opts.include_non_commercial });
  const query = epoch === undefined || epoch === null || epoch === "" ? "1914" : epoch;
  const queryTuple = tryParseSignedIsoEpoch(query);
  const selected = catalog.layers.filter((l) => !wanted || wanted.includes(l.id));

  if (!queryTuple) {
    const results = selected.map((layer) => {
      const t = layer.axes.T;
      const gap = {
        kind: "4DM-LAYER-GAP",
        contract: LAYER_CONTRACT_SPEC,
        layer: layer.id,
        query_epoch: typeof query === "string" || typeof query === "number" ? String(query).slice(0, 64) : typeof query,
        valid_from: t.valid_from ?? null,
        valid_to: t.valid_to ?? null,
        epistemic: "ABSENT",
        pi: PI_EMPTY,
        held: Boolean(layer.held),
        infilled: false,
        reason: "Epoch could not be parsed as a strict signed ISO date or year; every layer fails closed to ABSENT (Π-EMPTY).",
        installed: false,
        engine_installed: false,
        live: false,
      };
      return { id: layer.id, title: layer.title, active: false, held: Boolean(layer.held), epistemic: "ABSENT", pi: PI_EMPTY, infilled: false, gap };
    });
    return {
      ok: false,
      refused: true,
      code: "4DM-TIME-INVALID",
      message: "epoch must be a strict signed ISO date or year (YYYY, YYYY-MM, YYYY-MM-DD, optional leading '-'); nothing was evaluated as active.",
      contract: LAYER_CONTRACT_SPEC,
      epoch: typeof query === "string" || typeof query === "number" ? String(query).slice(0, 64) : null,
      epoch_year: null,
      epoch_iso_year: null,
      epoch_parsed: false,
      layers: results,
      gaps: results.map((r) => r.gap),
      infilled: false,
      installed: false,
      engine_installed: false,
      live: false,
    };
  }

  const results = [];
  const gaps = [];
  for (const layer of selected) {
    const t = layer.axes.T;
    const vf = t.valid_from ?? null;
    const vt = t.valid_to ?? null;
    if (layer.held) {
      const gap = buildLayerGap(layer.id, query, { valid_from: vf, valid_to: vt, held: true });
      gaps.push(gap);
      results.push({ id: layer.id, title: layer.title, active: false, held: true, epistemic: "ABSENT", pi: PI_EMPTY, infilled: false, gap });
      continue;
    }
    let outOfRange = false;
    if (vf !== null && cmpTuple(queryTuple, parseSignedIsoEpoch(vf)) < 0) outOfRange = true;
    if (vt !== null && cmpTuple(queryTuple, parseSignedIsoEpoch(vt)) > 0) outOfRange = true;
    if (outOfRange) {
      const gap = buildLayerGap(layer.id, query, { valid_from: vf, valid_to: vt, held: false });
      gaps.push(gap);
      results.push({ id: layer.id, title: layer.title, active: false, held: false, epistemic: "ABSENT", pi: PI_EMPTY, infilled: false, gap });
    } else {
      results.push({
        id: layer.id,
        title: layer.title,
        active: true,
        held: false,
        snapshot: Boolean(layer.snapshot),
        epistemic: layer.epistemic,
        epistemic_note: layer.epistemic_note,
        axes: layer.axes,
        source: layer.source,
        infilled: false,
        gap: null,
      });
    }
  }
  return {
    ok: true,
    contract: LAYER_CONTRACT_SPEC,
    epoch: String(query),
    epoch_year: queryTuple[0],
    epoch_iso_year: formatSignedIsoYear(queryTuple[0]),
    epoch_parsed: true,
    layers: results,
    gaps,
    infilled: false,
    installed: false,
    engine_installed: false,
    live: false,
  };
}

async function fixtureSha256(tag) {
  return sha256Hex("4DM-FIXTURE:" + LAYER_CONTRACT_SPEC + ":" + tag);
}

/** Deterministic offline fixture cards (fixture: true; never live upstream hashes). */
export async function phase1FixtureCards(declaredAt = "2026-12-18T00:00:00Z") {
  const mk = (o) => buildLayerCard({ ...o, declared_at: declaredAt, fixture: true });
  return [
    await mk({
      layer: "base.natural_earth",
      epistemic: "OBSERVED",
      t_axis: { valid_from: null, valid_to: null, precision: "snapshot" },
      gamma_axis: { class: "coastline_land_borders", scheme: "natural_earth_feature_class", declared_at: declaredAt },
      source: { name: "Natural Earth", url: "https://www.naturalearthdata.com/", version: "1:110m-fixture", license: "Public domain", commercial_ok: true, file: "ne_110m_land.fixture.geojson", sha256: await fixtureSha256("base.natural_earth") },
    }),
    await mk({
      layer: "relief.gebco_2026",
      epistemic: "OBSERVED",
      t_axis: { valid_from: "2026-01-01", valid_to: "2026-12-31", precision: "year" },
      delta_axis: { kind: "release_revision", basis: "GEBCO annual grid release" },
      gamma_axis: { class: "tid_source_type", scheme: "GEBCO_TID", declared_at: declaredAt },
      source: { name: "GEBCO_2026 Grid + TID Grid", url: "https://www.gebco.net/data-products/gridded-bathymetry-data", version: "GEBCO_2026-fixture", license: "Free; GEBCO terms of use", commercial_ok: true, file: "GEBCO_2026_sub_ice_topo.fixture.nc", sha256: await fixtureSha256("relief.gebco_2026") },
    }),
    await mk({
      layer: "ocean.sst.ersst5",
      epistemic: "RECONSTRUCTED",
      t_axis: { valid_from: "1854-01-01", valid_to: "1854-01-31", precision: "month" },
      delta_axis: { kind: "anomaly", basis: "climatology stated by NOAA ERSST v5" },
      gamma_axis: { class: "open_water", scheme: "surface_state", declared_at: declaredAt },
      source: { name: "NOAA ERSST v5", url: "https://www.ncei.noaa.gov/products/extended-reconstructed-sst", doi: "10.7289/V5T72FNM", version: "v5-fixture", license: "NOAA free open data", commercial_ok: true, file: "ersst.v5.185401.fixture.nc", sha256: await fixtureSha256("ocean.sst.ersst5.185401") },
    }),
    await mk({
      layer: "population.hyde33",
      epistemic: "MODELED",
      t_axis: { valid_from: "-9999-01-01", valid_to: "-9999-12-31", precision: "millennium" },
      delta_axis: { kind: "epoch_growth", basis: "HYDE 3.3 modeled epoch baseline" },
      gamma_axis: { class: "rural_cropland_pasture", scheme: "hyde_land_use", declared_at: declaredAt },
      source: { name: "HYDE 3.3", url: "https://doi.org/10.24416/uu01-aezzit", doi: "10.24416/uu01-aezzit", version: "3.3-fixture", license: "CC BY 4.0", commercial_ok: true, file: "popc_10000BC.fixture.asc", sha256: await fixtureSha256("population.hyde33.-9999") },
    }),
  ];
}

// ---------------------------------------------------------------------------
// Dual globe viewer (mobile -> MapLibre GL JS + deck.gl, desktop -> keyless CesiumJS)
// ---------------------------------------------------------------------------

export const VIEWER_ENGINES = Object.freeze(["maplibre", "cesium"]);
export const VIEWER_MODES = Object.freeze(["auto", "maplibre", "cesium"]);
export const MOBILE_VIEWPORT_MAX_PX = 820;
export const VIEWER_STORAGE_KEY = "fourdmap.viewer.engine.v1";
const MOBILE_UA_RE = /(?:Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Phone)/i;

export const ENGINE_SPECS = Object.freeze({
  maplibre: Object.freeze({
    id: "maplibre",
    label: "MapLibre GL JS + deck.gl",
    license: "BSD-3-Clause / MIT",
    keyless: true,
    api_key_required: false,
    cesium_ion_token: null,
    pmtiles_ready: true,
    deck_trips_ready: true,
    default_for: "mobile",
    note: "Lightweight vector/PMTiles globe with deck.gl TripsLayer support for Π walks.",
  }),
  cesium: Object.freeze({
    id: "cesium",
    label: "CesiumJS (keyless)",
    license: "Apache-2.0",
    keyless: true,
    api_key_required: false,
    cesium_ion_token: null,
    terrain_3d_ready: true,
    default_for: "desktop",
    note: "Keyless 3D earth-and-space globe for elevation/bathymetry relief; zero Cesium ion token.",
  }),
});

/**
 * Guarded non-negative integer parse for device hints. Accepts a safe non-negative
 * integer number, or a string of 1..5 ASCII digits. Anything else (non-ASCII digits,
 * huge strings, floats, negatives, exponents) returns the fallback. Never throws.
 */
export function parseGuardedUint(value, fallback = null) {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value >= 0 && value <= 99999 ? value : fallback;
  }
  if (typeof value === "string") {
    const text = value.trim();
    if (!ASCII_UINT_RE.test(text)) return fallback;
    return Number(text);
  }
  return fallback;
}

export function detectDefaultEngine(env = {}) {
  const ua = typeof env.user_agent === "string" ? env.user_agent.slice(0, 1024) : "";
  if (ua && MOBILE_UA_RE.test(ua)) return "maplibre";
  const width = parseGuardedUint(env.viewport_width, null);
  const touch = parseGuardedUint(env.max_touch_points, 0);
  const isTouch = flagDefault(env.coarse_pointer, false) || touch > 0;
  if (width !== null && width <= MOBILE_VIEWPORT_MAX_PX && isTouch) return "maplibre";
  return "cesium";
}

export function normalizeViewerMode(mode) {
  const clean = String(mode ?? "auto").trim().toLowerCase();
  return VIEWER_MODES.includes(clean) ? clean : "auto";
}

export function resolveViewerEngine(preference = "auto", env = {}) {
  const deviceDefault = detectDefaultEngine(env);
  const mode = normalizeViewerMode(preference ?? "auto");
  if (VIEWER_ENGINES.includes(mode)) {
    return { mode, engine: mode, device_default: deviceDefault, overridden: true, spec: { ...ENGINE_SPECS[mode] } };
  }
  return { mode: "auto", engine: deviceDefault, device_default: deviceDefault, overridden: false, spec: { ...ENGINE_SPECS[deviceDefault] } };
}

/** Guarded storage access: blocked or throwing storage falls back to the device default. */
export function guardedStorage(storage) {
  if (!storage) return null;
  try {
    if (typeof storage.getItem !== "function") return null;
    return storage;
  } catch (_err) {
    return null;
  }
}

export function loadViewerPreference(storage) {
  const s = guardedStorage(storage);
  if (!s) return "auto";
  try {
    return normalizeViewerMode(s.getItem(VIEWER_STORAGE_KEY));
  } catch (_err) {
    return "auto";
  }
}

export function saveViewerPreference(mode, storage) {
  const clean = normalizeViewerMode(mode);
  const s = guardedStorage(storage);
  if (!s) return clean;
  try {
    if (clean === "auto" && typeof s.removeItem === "function") s.removeItem(VIEWER_STORAGE_KEY);
    else if (typeof s.setItem === "function") s.setItem(VIEWER_STORAGE_KEY, clean);
  } catch (_err) {
    /* Storage disabled or private: keep the in-memory choice only. */
  }
  return clean;
}

export function viewerConfig(opts = {}) {
  const env = {
    user_agent: opts.user_agent,
    viewport_width: opts.viewport_width,
    coarse_pointer: opts.coarse_pointer,
    max_touch_points: opts.max_touch_points,
  };
  let preference = opts.preference;
  if ((preference === undefined || preference === null || preference === "") && opts.stored_preference !== undefined) {
    preference = opts.stored_preference;
  }
  const resolved = resolveViewerEngine(preference ?? "auto", env);
  return {
    ok: true,
    contract: LAYER_CONTRACT_SPEC,
    author: AUTHOR,
    modes: VIEWER_MODES.slice(),
    engines: { maplibre: { ...ENGINE_SPECS.maplibre }, cesium: { ...ENGINE_SPECS.cesium } },
    resolved,
    device_inputs: {
      viewport_width: parseGuardedUint(opts.viewport_width, null),
      max_touch_points: parseGuardedUint(opts.max_touch_points, 0),
      coarse_pointer: flagDefault(opts.coarse_pointer, false),
      guarded_integer_parse: "ASCII digits only, at most 5 digits; anything else falls back",
    },
    switcher: {
      location: "Layers -> Globe engine",
      internal_option: true,
      modes: VIEWER_MODES.slice(),
      persistence: "localStorage",
      storage_key: VIEWER_STORAGE_KEY,
      storage_access: "guarded (blocked storage falls back to the device default)",
      preserves_on_switch: ["epoch T", "toggled Phase 1 layers", "epistemic badges", "Π-EMPTY gaps"],
    },
    defaults: { mobile: "maplibre", desktop: "cesium" },
    keyless: true,
    cesium_ion_token: null,
    zero_spend: true,
    installed: false,
    engine_installed: false,
    live: false,
  };
}

/** Switch viewer engine while preserving epoch T and active Phase 1 layers. */
export function switchViewerState(state = {}, targetMode, env = {}) {
  const epoch = state.epoch ?? "1914";
  const activeLayers = Array.isArray(state.active_layers) ? state.active_layers.slice() : [];
  const resolved = resolveViewerEngine(targetMode, env);
  const evalRes = evaluateLayersAtEpoch(epoch, { layer_ids: activeLayers.length ? activeLayers : null });
  return {
    mode: resolved.mode,
    engine: resolved.engine,
    device_default: resolved.device_default,
    overridden: resolved.overridden,
    epoch: String(epoch),
    epoch_year: evalRes.epoch_year,
    epoch_parsed: evalRes.epoch_parsed,
    active_layers: activeLayers,
    layer_states: evalRes.layers,
    gaps: evalRes.gaps,
    keyless: true,
    cesium_ion_token: null,
    installed: false,
    engine_installed: false,
    live: false,
  };
}

// ---------------------------------------------------------------------------
// FragGate op wrappers (slug "4dmap"; FragGate stays THE single door)
// ---------------------------------------------------------------------------

function envelope(op, body) {
  return {
    product: PRODUCT,
    name: NAME,
    version: VERSION,
    spec: SPEC,
    contract: LAYER_CONTRACT_SPEC,
    true_engine_runtime: true,
    kv_increment: false,
    door: "fraggate",
    sequential_gate: SEQUENTIAL_GATE,
    domains_are_doors: DOMAINS_ARE_DOORS,
    new_door: false,
    not_a_door: true,
    layer: LAYER,
    author: AUTHOR,
    op,
    ...body,
  };
}

function refusal(op, err) {
  return envelope(op, {
    ok: false,
    refused: true,
    code: err && err.code ? err.code : "4DM-CARD-INVALID",
    message: err && err.message ? err.message : String(err),
    installed: false,
    engine_installed: false,
    live: false,
    limitation: LIMITATION,
  });
}

function payloadOf(payload) {
  return isPlainObject(payload) ? payload : {};
}

export function layersCatalogOp(payload) {
  const p = payloadOf(payload);
  try {
    scanForbiddenContractKeys(p);
    validateHonestyFlags(p);
    const out = listPhase1Catalog(p);
    if (flagDefault(p.include_fixtures, false)) out.fixture_cards_available = true;
    return envelope("layers_catalog", out);
  } catch (err) {
    return refusal("layers_catalog", err);
  }
}

export async function layersCatalogWithFixturesOp(payload) {
  const out = layersCatalogOp(payload);
  if (out.ok && flagDefault(payloadOf(payload).include_fixtures, false)) {
    out.fixture_cards = await phase1FixtureCards();
  }
  return out;
}

export function layersEpochOp(payload) {
  const p = payloadOf(payload);
  try {
    scanForbiddenContractKeys(p);
    validateHonestyFlags(p);
  } catch (err) {
    return refusal("layers_epoch", err);
  }
  const out = evaluateLayersAtEpoch(p.epoch, p);
  return envelope("layers_epoch", out);
}

export async function layerValidateOp(payload) {
  const p = payloadOf(payload);
  try {
    scanForbiddenContractKeys(p);
    validateHonestyFlags(p);
    const allow = truthy(p.allow_non_commercial);
    if (p.span_from !== undefined || p.span_to !== undefined) {
      const span = await buildLayerSpan(p.span_from, p.span_to, { allow_non_commercial: allow, kind: p.kind, basis: p.basis });
      return envelope("layer_validate", { ok: true, mode: "span", span });
    }
    if (p.card !== undefined) {
      const verified = await verifyLayerCard(p.card, { allow_non_commercial: allow });
      return envelope("layer_validate", { ...verified, mode: "verify" });
    }
    const axes = isPlainObject(p.axes) ? p.axes : null;
    const card = await buildLayerCard({
      layer: p.layer,
      epistemic: p.epistemic,
      source: p.source,
      t_axis: p.t_axis ?? (axes ? axes.T : undefined),
      delta_axis: p.delta_axis ?? (axes ? axes["Δ"] ?? null : null),
      gamma_axis: p.gamma_axis ?? (axes ? axes["Γ"] ?? null : null),
      pi_axis: p.pi_axis ?? (axes ? axes["Π"] ?? null : null),
      declared_at: p.declared_at ?? null,
      fixture: p.fixture === true,
      allow_non_commercial: allow,
      extra: p.extra ?? null,
    });
    return envelope("layer_validate", { ok: true, mode: "build", verified: true, card });
  } catch (err) {
    return refusal("layer_validate", err);
  }
}

export function viewerConfigOp(payload) {
  const p = payloadOf(payload);
  try {
    scanForbiddenContractKeys(p);
    validateHonestyFlags(p);
  } catch (err) {
    return refusal("viewer_config", err);
  }
  const out = viewerConfig(p);
  if (p.switch_state !== undefined || p.target_mode !== undefined) {
    out.switched = switchViewerState(isPlainObject(p.switch_state) ? p.switch_state : {}, p.target_mode ?? p.preference, p);
  }
  return envelope("viewer_config", out);
}
