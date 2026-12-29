/**
 * AZNEWS-DAILY-1.0 — deterministic impact 1–5 classification, event ids,
 * weekly window arithmetic, read-time sorting, and current-issue linking.
 * Pattern Mesh domain codes match the 4DM-PATTERN-MESH-1.0 registry
 * (CIV ECO AGR HLT SOC SAF TRN ENV AST BIO PSY INF INS PHY IND ARC).
 * impact stays an integer; evidence quality stays on the existing score field.
 * Hashed documents use integer impact and decimal-string coordinates only.
 * Author: Aziel Eliab.
 */
import { jcsCanonicalize } from "./jcs.js";
import { sha256Hex } from "../../session-core.js";
import { salientTokens } from "./aznews-pins.js";
import { LAYER_REGISTRY } from "./history-mesh.js";
import { scanIdentity } from "./product-card.js";

export const DAILY_SPEC = "AZNEWS-DAILY-1.0";
export const CLASSIFIER_VERSION = "AZNEWS-IMPACT-1.0";
export const MAJOR_IMPACT_MIN = 3;
export const ISSUE_RELATION = "related_context";
export const TITLE_MAX = 500;
export const URL_MAX = 2048;
export const WEEKS_COMMITTED_MAX = 520;
export const EVENT_KEYS = Object.freeze([
  "spec",
  "event_id",
  "origin",
  "event_date",
  "recorded_at",
  "impact",
  "impact_label",
  "impact_reasons",
  "categories",
  "classifier_version",
  "window",
  "sources",
  "place",
  "geo",
  "title",
  "canonical_title_norm",
  "primary_source",
  "score",
]);
const EVENT_KEY_SET = new Set(EVENT_KEYS);
const READ_EXTRA_KEYS = new Set(["kind", "tokens", "event_ts", "seq", "lattice", "issue_ids", "issue_links"]);

export const IMPACT_LABELS = Object.freeze({
  1: "minor",
  2: "local",
  3: "national",
  4: "multinational",
  5: "global",
});

/** Exact 16 Pattern Mesh domain codes from LAYER_REGISTRY. */
export const PATTERN_MESH_DOMAINS = Object.freeze(
  [...new Set(LAYER_REGISTRY.map((row) => row.domain))],
);

const DOMAIN_SET = new Set(PATTERN_MESH_DOMAINS);

const DOMAIN_KEYWORDS = Object.freeze({
  CIV: ["election", "parliament", "congress", "government", "treaty", "diplomacy", "war", "coup", "president", "minister", "sanction", "united nations", "nato", "legislation", "cabinet", "referendum"],
  ECO: ["market", "inflation", "tariff", "trade", "currency", "bank", "gdp", "recession", "stock", "debt", "unemployment", "budget"],
  AGR: ["famine", "crop", "harvest", "livestock", "agriculture", "food security", "irrigation"],
  HLT: ["pandemic", "epidemic", "outbreak", "vaccine", "hospital", "disease", "public health", "mortality"],
  SOC: ["protest", "migration", "religion", "education", "refugee", "culture", "demographic"],
  SAF: ["terror", "crime", "shooting", "police", "unrest", "riot", "assassination", "corruption"],
  TRN: ["airport", "railway", "shipping", "highway", "infrastructure", "outage", "transit"],
  ENV: ["earthquake", "hurricane", "flood", "wildfire", "climate", "tsunami", "cyclone", "volcano", "drought", "disaster"],
  AST: ["eclipse", "meteor", "solar", "nasa", "space", "asteroid"],
  BIO: ["extinction", "species", "pathogen", "wildlife", "biodiversity"],
  PSY: ["panic", "sentiment", "trauma", "morale"],
  INF: ["cyber", "hack", "leak", "media", "internet", "broadcast"],
  INS: ["alliance", "corporation", "humanitarian", "institution", "ngo"],
  PHY: ["tectonic", "sea level", "glacier", "geomagnetic", "groundwater"],
  IND: ["factory", "mining", "manufacturing", "industrial"],
  ARC: ["archaeological", "excavation", "artifact", "heritage"],
});

const SCOPE_GLOBAL = ["worldwide", "globally", "global", "world war", "pandemic", "historic inflection", "united nations", "planet"];
const SCOPE_MULTI = ["multinational", "nato", "european union", "g7", "g20", "several countries", "cross-border", "systemic", "cross border"];
const SCOPE_NATIONAL = ["nationwide", "national", "parliament", "congress", "federal", "countrywide", "legislature"];
const SCOPE_LOCAL = ["city", "municipal", "regional", "province", "county", "neighborhood", "local"];
const SCOPE_MINOR = ["routine", "scheduled", "briefing", "local meeting", "notice"];
const BLACK_SWAN = ["unprecedented", "black swan", "first time in", "unexpected collapse", "sudden", "never before"];

function own(map, key) {
  return Object.hasOwn(map, key) ? map[key] : undefined;
}

export function canonicalTitleNorm(title) {
  return (String(title || "").normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) || []).join(" ");
}

function haystack(...parts) {
  return canonicalTitleNorm(parts.map((part) => String(part || "")).join(" "));
}

function contains(hay, phrase) {
  const needle = canonicalTitleNorm(phrase);
  if (!needle) return false;
  if (needle.includes(" ")) return ` ${hay} `.includes(` ${needle} `);
  return hay.split(" ").includes(needle);
}

function hitAny(hay, words) {
  return words.some((word) => contains(hay, word));
}

export function utcDay(msOrIso) {
  if (typeof msOrIso === "string" && /^\d{4}-\d{2}-\d{2}/.test(msOrIso)) return msOrIso.slice(0, 10);
  const ms = typeof msOrIso === "number" ? msOrIso : Date.parse(msOrIso);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString().slice(0, 10);
}

export function addUtcDays(day, delta) {
  const t = Date.parse(String(day) + "T00:00:00Z");
  if (!Number.isFinite(t)) return null;
  return new Date(t + Number(delta) * 86400000).toISOString().slice(0, 10);
}

/** Week k window: [A - 7k days, A - 7(k-1) days) in UTC dates. week 0 is live (today). */
export function weekWindow(anchor, week) {
  const k = Number(week);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(anchor || ""))) return null;
  if (!Number.isInteger(k) || k < 0) return null;
  if (k === 0) return { start: anchor, end: addUtcDays(anchor, 1), week: 0 };
  const start = addUtcDays(anchor, -7 * k);
  const end = addUtcDays(anchor, -7 * (k - 1));
  return { start, end, week: k };
}

export function dayInWindow(day, window) {
  if (!day || !window) return false;
  return day >= window.start && day < window.end;
}

export class DailyError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
    this.refused = true;
  }
}

export function isIsoDate(value) {
  const text = String(value || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const t = Date.parse(text + "T00:00:00Z");
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === text;
}

export function impactInt(value) {
  if (typeof value === "boolean" || typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 5) {
    throw new DailyError("AZNEWS-IMPACT", "impact must be an integer 1..5");
  }
  return value;
}

export function parseImpactFilter(value, field = "min_impact") {
  if (value == null || value === "") return null;
  if (typeof value === "boolean" || (typeof value === "object")) {
    throw new DailyError("AZNEWS-FILTER", `${field} must be an integer 1..5`);
  }
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < 1 || value > 5) throw new DailyError("AZNEWS-FILTER", `${field} must be an integer 1..5`);
    return value;
  }
  const text = String(value).trim();
  if (!/^[1-5]$/.test(text)) throw new DailyError("AZNEWS-FILTER", `${field} must be an integer 1..5`);
  return Number(text);
}

export function parseWeekFilter(value) {
  if (value == null || value === "") return null;
  if (typeof value === "boolean" || typeof value === "object") {
    throw new DailyError("AZNEWS-FILTER", "week must be an integer >= 0");
  }
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < 0) throw new DailyError("AZNEWS-FILTER", "week must be an integer >= 0");
    return value;
  }
  const text = String(value).trim();
  if (!/^(0|[1-9][0-9]*)$/.test(text)) throw new DailyError("AZNEWS-FILTER", "week must be an integer >= 0");
  return Number(text);
}

export function safeHttpUrl(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  return raw;
}

export function normalizeScore(score) {
  if (score == null || score === "") return null;
  if (typeof score === "boolean" || typeof score === "object") {
    throw new DailyError("AZNEWS-SCORE", "score must be an integer, decimal string, or null");
  }
  if (typeof score === "number") {
    if (!Number.isFinite(score)) throw new DailyError("AZNEWS-SCORE", "score must be finite");
    if (Number.isInteger(score)) return score;
    return decimalCoord(score);
  }
  const text = String(score).trim();
  if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(text)) {
    throw new DailyError("AZNEWS-SCORE", "score must be an integer, decimal string, or null");
  }
  return text;
}

export function validateWindow(window) {
  if (!window || typeof window !== "object" || Array.isArray(window)) {
    throw new DailyError("AZNEWS-WINDOW", "window must be an object with start, end, and week");
  }
  if (!isIsoDate(window.start) || !isIsoDate(window.end)) {
    throw new DailyError("AZNEWS-WINDOW", "window.start and window.end must be ISO UTC dates");
  }
  if (typeof window.week !== "number" || !Number.isInteger(window.week) || window.week < 0) {
    throw new DailyError("AZNEWS-WINDOW", "window.week must be an integer >= 0");
  }
  if (window.week >= 1 && !(window.start < window.end)) {
    throw new DailyError("AZNEWS-WINDOW", "backfill window requires start < end");
  }
  if (window.week === 0 && window.start > window.end) {
    throw new DailyError("AZNEWS-WINDOW", "live window.start must be <= window.end");
  }
  return { start: window.start, end: window.end, week: window.week };
}

export function scanEventIdentity(value) {
  try {
    scanIdentity(value);
  } catch (err) {
    throw new DailyError("IDENTITY_LEAK", (err && err.message) || "identity leak refused");
  }
}

export function validateCategories(raw) {
  if (!Array.isArray(raw)) throw new DailyError("AZNEWS-CATEGORY", "categories must be a list of Pattern Mesh domain codes");
  const out = [];
  for (const item of raw) {
    if (typeof item !== "string" || !item || !DOMAIN_SET.has(item)) {
      throw new DailyError("AZNEWS-CATEGORY", "categories must be Pattern Mesh domain code strings");
    }
    out.push(item);
  }
  const sorted = out.slice().sort();
  if (out.join(",") !== sorted.join(",") || new Set(out).size !== out.length) {
    throw new DailyError("AZNEWS-CATEGORY", "categories must be a sorted unique list of domain codes");
  }
  return out;
}

function decimalInRange(value, name, min, max) {
  if (value == null) return null;
  if (typeof value !== "string") throw new DailyError("AZNEWS-GEO", `${name} must be a decimal string or null`);
  if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) throw new DailyError("AZNEWS-GEO", `${name} must be a decimal string`);
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) throw new DailyError("AZNEWS-GEO", `${name} is out of range`);
  return value;
}

export function validateGeo(raw) {
  if (raw == null) return null;
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new DailyError("AZNEWS-GEO", "geo must be null or an object with decimal-string lat/lon");
  }
  const lat = decimalInRange(raw.lat == null ? null : raw.lat, "lat", -90, 90);
  const lon = decimalInRange(raw.lon == null ? null : raw.lon, "lon", -180, 180);
  if ((lat == null) !== (lon == null)) throw new DailyError("AZNEWS-GEO", "lat and lon must be supplied together");
  if (lat == null && lon == null) return { lat: null, lon: null };
  return { lat, lon };
}

export function capTitle(title) {
  const text = String(title || "").trim();
  if (!text) throw new DailyError("AZNEWS-EVENT", "title must be a non-empty string");
  if (text.length > TITLE_MAX) throw new DailyError("AZNEWS-EVENT", `title must be at most ${TITLE_MAX} characters`);
  if (!canonicalTitleNorm(text)) throw new DailyError("AZNEWS-EVENT", "title must contain letters or numbers");
  return text;
}

export function decimalCoord(value) {
  if (value == null || value === "") return null;
  if (typeof value === "string") {
    const t = value.trim();
    if (!t) return null;
    if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
    return t;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    let s = value.toFixed(6).replace(/\.?0+$/, "");
    if (s === "-0") s = "0";
    return s;
  }
  return null;
}

export function placeFromGeo(geo) {
  if (!geo || typeof geo !== "object") return { place: null, geo: null };
  const lat = decimalCoord(geo.lat);
  const lon = decimalCoord(geo.lon);
  const name = geo.name ? String(geo.name).slice(0, 120) : null;
  if (lat == null && lon == null && !name) return { place: name, geo: null };
  return {
    place: name,
    geo: lat != null && lon != null ? { lat, lon, name } : null,
  };
}

export function classifyDomains(text) {
  const hay = haystack(text);
  const hits = [];
  for (const code of PATTERN_MESH_DOMAINS) {
    const words = own(DOMAIN_KEYWORDS, code) || [];
    if (words.some((w) => contains(hay, w))) hits.push(code);
  }
  return hits.filter((c) => DOMAIN_SET.has(c)).sort();
}

function normalizeSources(raw, fallback = {}) {
  const list = Array.isArray(raw) ? raw : [];
  const rows = list.length ? list : (fallback.outlet || fallback.url ? [fallback] : []);
  const out = rows.filter((row) => row && typeof row === "object").map((row) => {
    const url = safeHttpUrl(row.url);
    if (row.url && url == null) throw new DailyError("AZNEWS-URL", "source url must be http or https");
    if (url && url.length > URL_MAX) throw new DailyError("AZNEWS-URL", `source url must be at most ${URL_MAX} characters`);
    return {
      outlet: String(row.outlet || row.source || "").trim().slice(0, TITLE_MAX),
      url: url || "",
      title: String(row.title || "").trim().slice(0, TITLE_MAX),
      published: String(row.published || row.date || "").trim().slice(0, 40),
    };
  });
  out.sort((a, b) => a.outlet.localeCompare(b.outlet) || a.url.localeCompare(b.url) || a.title.localeCompare(b.title) || a.published.localeCompare(b.published));
  return out;
}

/**
 * Deterministic AZNEWS-IMPACT-1.0 classifier, matching standalone 4dmap.
 * Returns integer impact 1..5, label, reason codes, and sorted categories.
 */
export function classifyImpact(input = {}) {
  const title = String(input.title || input.headline || input.event || "");
  const wording = String(input.wording || input.body || input.text || "");
  const place = String(input.place || "");
  const hay = haystack(title, wording, place);
  const sources = normalizeSources(input.sources, {
    outlet: input.outlet || input.source || "",
    url: input.url || "",
    title,
    published: input.published || input.date || "",
  });
  const outlets = [...new Set(sources.map((row) => row.outlet.toLowerCase()).filter(Boolean))].sort();
  const categories = classifyDomains(hay);
  const reasons = [];
  let impact = 1;
  if (hitAny(hay, SCOPE_MINOR)) reasons.push("scope:minor");
  if (hitAny(hay, SCOPE_LOCAL) || place) {
    impact = Math.max(impact, 2);
    reasons.push("scope:local");
  }
  if (hitAny(hay, SCOPE_NATIONAL)) {
    impact = Math.max(impact, 3);
    reasons.push("scope:national");
  }
  if (hitAny(hay, SCOPE_MULTI)) {
    impact = Math.max(impact, 4);
    reasons.push("scope:multinational");
  }
  if (hitAny(hay, SCOPE_GLOBAL)) {
    impact = Math.max(impact, 5);
    reasons.push("scope:global");
  }
  const black = input.black_swan === true || hitAny(hay, BLACK_SWAN);
  if (black) {
    impact = Math.min(5, impact >= 3 ? Math.max(impact, 4) : impact + 1);
    reasons.push("black_swan");
  }
  if (outlets.length >= 3) {
    impact = Math.min(5, impact + 1);
    reasons.push("corroboration:" + outlets.length);
  } else if (outlets.length === 2) {
    reasons.push("corroboration:2");
  } else if (outlets.length === 1) {
    reasons.push("corroboration:1");
  } else if (input.corroborating_outlets != null) {
    const n = Math.max(0, Math.floor(Number(input.corroborating_outlets) || 0));
    if (n >= 3) {
      impact = Math.min(5, impact + 1);
      reasons.push("corroboration:" + n);
    } else if (n === 2) reasons.push("corroboration:2");
    else if (n === 1) reasons.push("corroboration:1");
  }
  if (!reasons.length) reasons.push("default:minor");
  for (const code of categories) reasons.push("domain:" + code);
  impact = Math.max(1, Math.min(5, impact | 0));
  return {
    impact,
    impact_label: IMPACT_LABELS[impact],
    impact_reasons: [...new Set(reasons)].sort(),
    categories,
    classifier_version: CLASSIFIER_VERSION,
    sources,
    outlet_count: outlets.length,
    black_swan: black,
  };
}

export async function mintEventId({ event_date, canonical_title_norm, primary_source }) {
  const core = {
    event_date: String(event_date || ""),
    canonical_title_norm: String(canonical_title_norm || ""),
    primary_source: String(primary_source || ""),
  };
  const hex = await sha256Hex(jcsCanonicalize(core));
  return "ev-" + hex.slice(0, 16);
}

export function primarySourceOf(payload, sources) {
  const explicit = String((payload && payload.primary_source) || "").trim();
  if (explicit) return canonicalTitleNorm(explicit) || explicit.toLowerCase();
  const list = Array.isArray(sources) ? sources : [];
  if (list.length) {
    const outlet = list[0].outlet || list[0].url || "unknown";
    return canonicalTitleNorm(outlet) || "unknown";
  }
  const fallback = String((payload && (payload.outlet || payload.source)) || "unknown").trim();
  return canonicalTitleNorm(fallback) || "unknown";
}

export function recordedAtUtc(now = Date.now()) {
  return new Date(now).toISOString().replace(/\.\d{3}Z$/, "Z");
}

export async function buildEventRow(input = {}) {
  scanEventIdentity(input);
  const title = capTitle(input.title || input.headline || input.event || "");
  const classified = classifyImpact({ ...input, title });
  const sources = classified.sources;
  const event_date = utcDay(input.event_date || input.published || input.event_ts) || utcDay(input.now || Date.now());
  const canonical_title_norm = canonicalTitleNorm(title);
  const primary_source = primarySourceOf(input, sources);
  const geoBits = placeFromGeo(input.geo || (input.lat != null || input.lon != null ? { lat: input.lat, lon: input.lon, name: input.place } : null));
  const lat = geoBits.geo && geoBits.geo.lat != null ? geoBits.geo.lat : decimalCoord(input.lat != null ? input.lat : input.geo && input.geo.lat);
  const lon = geoBits.geo && geoBits.geo.lon != null ? geoBits.geo.lon : decimalCoord(input.lon != null ? input.lon : input.geo && input.geo.lon);
  const geo = lat != null && lon != null ? validateGeo({ lat, lon }) : { lat: null, lon: null };
  const origin = input.origin === "backfill" ? "backfill" : "live";
  const week = origin === "live" ? 0 : Math.max(1, Math.floor(Number(input.week) || 1));
  const fallbackWindow = origin === "live"
    ? { start: event_date, end: addUtcDays(event_date, 1), week: 0 }
    : (weekWindow(input.anchor, week) || { start: event_date, end: addUtcDays(event_date, 1), week });
  const window = input.window || fallbackWindow;
  const event_id = await mintEventId({ event_date, canonical_title_norm, primary_source });
  const tokens = Array.isArray(input.tokens) ? input.tokens.map(String) : salientTokens(title, sources[0] && sources[0].outlet);
  if (!isIsoDate(event_date)) throw new DailyError("AZNEWS-CLOCK", "event_date must be ISO UTC YYYY-MM-DD");
  const checkedWindow = validateWindow(window);
  if (origin === "live" && checkedWindow.week !== 0) throw new DailyError("AZNEWS-WINDOW", "live events use window.week 0");
  if (origin === "backfill" && checkedWindow.week < 1) throw new DailyError("AZNEWS-WINDOW", "backfill events use window.week >= 1");
  const row = {
    spec: DAILY_SPEC,
    event_id,
    origin,
    event_date,
    recorded_at: input.recorded_at || recordedAtUtc(input.now || Date.now()),
    impact: classified.impact,
    impact_label: classified.impact_label,
    impact_reasons: classified.impact_reasons,
    categories: classified.categories,
    classifier_version: CLASSIFIER_VERSION,
    window: checkedWindow,
    sources,
    place: input.place ? String(input.place).trim().slice(0, TITLE_MAX) : geoBits.place,
    geo,
    title,
    canonical_title_norm,
    primary_source,
    score: normalizeScore(input.score),
  };
  const checked = await validateCompleteEvent(row, { allowReadExtras: false });
  checked.kind = input.kind || (origin === "live" ? "news_annotation" : "news_event");
  checked.tokens = tokens;
  if (input.event_ts) checked.event_ts = String(input.event_ts);
  return checked;
}

export function sortEvents(rows, sort = "date") {
  const copy = Array.isArray(rows) ? rows.slice() : [];
  const mode = sort === "impact" ? "impact" : "date";
  copy.sort((a, b) => {
    if (mode === "impact") {
      const di = (Number(b.impact) || 0) - (Number(a.impact) || 0);
      if (di) return di;
      const dd = String(b.event_date || "").localeCompare(String(a.event_date || ""));
      if (dd) return dd;
      return String(a.event_id || "").localeCompare(String(b.event_id || ""));
    }
    const dd = String(b.event_date || "").localeCompare(String(a.event_date || ""));
    if (dd) return dd;
    const di = (Number(b.impact) || 0) - (Number(a.impact) || 0);
    if (di) return di;
    return String(a.event_id || "").localeCompare(String(b.event_id || ""));
  });
  return copy;
}

export function filterEvents(rows, query = {}) {
  let out = Array.isArray(rows) ? rows.slice() : [];
  const min = parseImpactFilter(query.min_impact, "min_impact");
  const max = parseImpactFilter(query.max_impact, "max_impact");
  if (min != null) out = out.filter((r) => Number(r.impact) >= min);
  if (max != null) out = out.filter((r) => Number(r.impact) <= max);
  if (query.origin != null && query.origin !== "") {
    const origin = String(query.origin);
    if (origin !== "live" && origin !== "backfill") throw new DailyError("AZNEWS-ORIGIN", "origin must be live or backfill");
    out = out.filter((r) => r.origin === origin);
  }
  if (query.category) {
    const category = String(query.category).trim().toUpperCase();
    if (!DOMAIN_SET.has(category)) throw new DailyError("AZNEWS-CATEGORY", "unknown Pattern Mesh domain");
    out = out.filter((r) => Array.isArray(r.categories) && r.categories.includes(category));
  }
  if (query.issue_id) out = out.filter((r) => Array.isArray(r.issue_ids) && r.issue_ids.includes(String(query.issue_id)));
  const week = parseWeekFilter(query.week);
  if (week != null) out = out.filter((r) => r.window && Number(r.window.week) === week);
  if (query.from) {
    if (!isIsoDate(query.from)) throw new DailyError("AZNEWS-FILTER", "from must be ISO UTC YYYY-MM-DD");
    out = out.filter((r) => String(r.event_date || "") >= String(query.from));
  }
  return out;
}

export async function validateCompleteEvent(raw, { allowReadExtras = false, importMode = false } = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new DailyError("AZNEWS-IMPORT", "event must be an object");
  }
  scanEventIdentity(raw);
  const extra = Object.keys(raw).filter((key) => !EVENT_KEY_SET.has(key) && !(allowReadExtras && READ_EXTRA_KEYS.has(key)));
  if (extra.length && (importMode || !allowReadExtras)) {
    throw new DailyError("AZNEWS-ITEM", `unexpected event keys refused: ${extra.sort().join(",")}`);
  }
  if (raw.spec !== DAILY_SPEC) throw new DailyError("AZNEWS-SPEC", "event spec must be AZNEWS-DAILY-1.0");
  if (!isIsoDate(raw.event_date)) throw new DailyError("AZNEWS-CLOCK", "event_date must be ISO UTC YYYY-MM-DD");
  if (raw.origin !== "live" && raw.origin !== "backfill") throw new DailyError("AZNEWS-ORIGIN", "origin must be live or backfill");
  const impact = impactInt(raw.impact);
  if (raw.impact_label !== IMPACT_LABELS[impact]) throw new DailyError("AZNEWS-IMPACT", "impact_label must match impact");
  if (!Array.isArray(raw.impact_reasons) || raw.impact_reasons.some((item) => typeof item !== "string" || !item)) {
    throw new DailyError("AZNEWS-IMPACT", "impact_reasons must be a list of strings");
  }
  const categories = validateCategories(raw.categories);
  const window = validateWindow(raw.window);
  if (raw.origin === "live" && window.week !== 0) throw new DailyError("AZNEWS-WINDOW", "live events use window.week 0");
  if (raw.origin === "backfill" && window.week < 1) throw new DailyError("AZNEWS-WINDOW", "backfill events use window.week >= 1");
  if (raw.origin === "backfill") {
    if (!(window.start <= raw.event_date && raw.event_date < window.end)) {
      throw new DailyError("AZNEWS-WINDOW", "backfill event_date must fall in [start, end)");
    }
  } else if (!(window.start <= raw.event_date && raw.event_date <= window.end)) {
    throw new DailyError("AZNEWS-WINDOW", "live event_date must fall in [start, end]");
  }
  const title = capTitle(raw.title);
  const titleNorm = String(raw.canonical_title_norm || "");
  if (!titleNorm || titleNorm !== canonicalTitleNorm(title)) {
    throw new DailyError("AZNEWS-EVENT", "canonical_title_norm must match the normalized title");
  }
  const sources = Array.isArray(raw.sources) ? raw.sources : [];
  for (const source of sources) {
    if (!source || typeof source !== "object" || Array.isArray(source)) throw new DailyError("AZNEWS-URL", "each source must be an object");
    if (source.url && (safeHttpUrl(source.url) == null || String(source.url).length > URL_MAX)) {
      throw new DailyError("AZNEWS-URL", "source url must be http or https");
    }
  }
  const primary = String(raw.primary_source || "").trim();
  if (!primary) throw new DailyError("AZNEWS-SOURCE", "primary_source must be a non-empty string");
  if (primary !== (canonicalTitleNorm(primary) || primary)) {
    throw new DailyError("AZNEWS-SOURCE", "primary_source must be a normalized outlet string");
  }
  if (sources.length) {
    const outlets = new Set(sources.map((row) => canonicalTitleNorm(row.outlet) || String(row.outlet || "")).filter(Boolean));
    if (outlets.size && !outlets.has(primary)) {
      throw new DailyError("AZNEWS-SOURCE", "primary_source must match one of the source outlets");
    }
  }
  const geo = validateGeo(raw.geo == null ? null : raw.geo);
  if (raw.place != null && typeof raw.place !== "string") throw new DailyError("AZNEWS-ITEM", "place must be a string or null");
  if (typeof raw.recorded_at !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(raw.recorded_at)) {
    throw new DailyError("AZNEWS-CLOCK", "recorded_at must be RFC3339 UTC with Z");
  }
  const expect = await mintEventId({
    event_date: raw.event_date,
    canonical_title_norm: titleNorm,
    primary_source: primary,
  });
  if (String(raw.event_id || "") !== expect) {
    throw new DailyError("AZNEWS-EVENT-ID", "event_id does not match the canonical JCS hash");
  }
  const checked = {
    spec: DAILY_SPEC,
    event_id: expect,
    origin: raw.origin,
    event_date: raw.event_date,
    recorded_at: raw.recorded_at,
    impact,
    impact_label: IMPACT_LABELS[impact],
    impact_reasons: raw.impact_reasons.slice(),
    categories,
    classifier_version: CLASSIFIER_VERSION,
    window,
    sources: sources.map((row) => ({
      outlet: String(row.outlet || ""),
      url: String(row.url || ""),
      title: String(row.title || ""),
      published: String(row.published || ""),
    })),
    place: raw.place == null ? null : String(raw.place),
    geo,
    title,
    canonical_title_norm: titleNorm,
    primary_source: primary,
    score: normalizeScore(raw.score),
  };
  if (allowReadExtras) {
    if (raw.kind) checked.kind = raw.kind;
    if (Array.isArray(raw.tokens)) checked.tokens = raw.tokens.map(String);
    if (raw.event_ts) checked.event_ts = String(raw.event_ts);
  }
  return checked;
}

export async function validateImportedEvent(raw) {
  return validateCompleteEvent(raw, { importMode: true, allowReadExtras: false });
}

export async function checkedStoredEvent(raw) {
  return validateCompleteEvent(raw, { allowReadExtras: true, importMode: false });
}

export function overlapTokens(a, b) {
  const A = new Set((a || []).map((t) => String(t).toLowerCase()));
  return [...new Set((b || []).map((t) => String(t).toLowerCase()))].filter((t) => A.has(t)).sort();
}

export function sharedCategories(a, b) {
  const A = new Set(a || []);
  return [...new Set(b || [])].filter((c) => A.has(c)).sort();
}

export function issueIdFor(cluster) {
  const cats = (cluster.categories || []).slice().sort().join(",");
  const tokens = (cluster.tokens || []).slice().sort().slice(0, 6).join(",");
  return "is-" + cats + "-" + tokens.replace(/[^a-z0-9,]+/g, "").slice(0, 48);
}

export function matchIssue(event, issue) {
  const cats = sharedCategories(event.categories, issue.categories);
  const tokens = overlapTokens(event.tokens, issue.tokens || issue.salientTokens);
  const placeHit = Boolean(event.place && issue.place && String(event.place).toLowerCase() === String(issue.place).toLowerCase());
  if (!cats.length) return null;
  if (!tokens.length && !placeHit) return null;
  return { shared_categories: cats, overlap_tokens: tokens, place_match: placeHit };
}

export function linkEventToIssues(event, issues, recorded_at) {
  const links = [];
  for (const issue of issues || []) {
    const hit = matchIssue(event, issue);
    if (!hit) continue;
    links.push({
      kind: "news_issue_link",
      spec: DAILY_SPEC,
      from_event_id: event.event_id,
      to_issue_id: issue.issue_id,
      to_event_ids: Array.isArray(issue.event_ids) ? issue.event_ids.slice() : [],
      relation: ISSUE_RELATION,
      shared_categories: hit.shared_categories,
      overlap_tokens: hit.overlap_tokens,
      classifier_version: CLASSIFIER_VERSION,
      recorded_at: recorded_at || event.recorded_at,
    });
  }
  return links;
}

export function clusterReports(reports) {
  const clusters = [];
  for (const report of reports || []) {
    const tokens = report.tokens || salientTokens(report.title, report.outlet);
    const day = utcDay(report.event_date || report.published) || report.event_date;
    let found = null;
    for (const c of clusters) {
      if (c.event_date !== day) continue;
      const shared = overlapTokens(c.tokens, tokens);
      if (shared.length >= 2) {
        found = c;
        break;
      }
    }
    if (!found) {
      found = {
        title: report.title,
        event_date: day,
        tokens: tokens.slice(),
        sources: [],
        wording: report.wording || "",
        geo: report.geo || null,
        place: report.place || null,
        black_swan_term: report.black_swan_term || null,
      };
      clusters.push(found);
    }
    found.sources.push({
      outlet: report.outlet || "",
      url: report.url || report.link || "",
      title: report.title || "",
      published: report.published || null,
    });
    for (const t of tokens) if (!found.tokens.includes(t)) found.tokens.push(t);
    if (!found.geo && report.geo) found.geo = report.geo;
    if (!found.place && report.place) found.place = report.place;
  }
  for (const c of clusters) {
    const seen = new Set();
    c.sources = c.sources.filter((s) => {
      const k = s.url || s.outlet + ":" + s.title;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    c.corroborating_outlets = new Set(c.sources.map((s) => s.outlet).filter(Boolean)).size;
  }
  return clusters;
}

export function buildCurrentIssues(events, { limit = 20 } = {}) {
  const major = sortEvents((events || []).filter((e) => e.origin === "live" && Number(e.impact) >= MAJOR_IMPACT_MIN), "impact");
  const issues = [];
  for (const ev of major) {
    let issue = issues.find((iss) => matchIssue(ev, iss));
    if (!issue) {
      issue = {
        issue_id: "",
        title: ev.title,
        categories: (ev.categories || []).slice(),
        tokens: (ev.tokens || []).slice(),
        place: ev.place || null,
        impact: ev.impact,
        event_ids: [],
        origin: "live",
      };
      issues.push(issue);
    }
    if (!issue.event_ids.includes(ev.event_id)) issue.event_ids.push(ev.event_id);
    issue.impact = Math.max(issue.impact, ev.impact);
    for (const c of ev.categories || []) if (!issue.categories.includes(c)) issue.categories.push(c);
    issue.categories.sort();
    for (const t of ev.tokens || []) if (!issue.tokens.includes(t)) issue.tokens.push(t);
  }
  for (const issue of issues) issue.issue_id = issueIdFor(issue);
  return issues.slice(0, limit);
}

/** Golden fixture used by verify-aznews-daily.mjs. */
export const GOLDEN_EVENT_INPUT = Object.freeze({
  event_date: "2026-12-22",
  canonical_title_norm: "parliament passes national budget",
  primary_source: "reuters",
  title: "Parliament passes national budget",
});

export async function goldenEventId() {
  return mintEventId({
    event_date: GOLDEN_EVENT_INPUT.event_date,
    canonical_title_norm: GOLDEN_EVENT_INPUT.canonical_title_norm,
    primary_source: GOLDEN_EVENT_INPUT.primary_source,
  });
}
