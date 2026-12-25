/**
 * 4DM-EXPANSION-1.0: bounded, synthetic-only historical research calculators
 * HA-14..HA-23 plus an additive ABSENT submetric catalog.
 *
 * Author: Aziel Eliab only. No network, persistence, real-data promotion or new door.
 * All arithmetic uses decimal strings and a local fixed-precision context (prec 40).
 */
import { payloadHash } from "./jcs.js";
import { verifyPatternChain } from "../azconsequence/pattern-chain.js";

export const EXPANSION_SPEC = "4DM-EXPANSION-1.0";
export const MAX_ROWS = 256;
const TOKEN = /^[A-Za-z0-9_.-]{1,80}$/;
const NUM = /^-?(?:0|[1-9][0-9]{0,15})(?:\.[0-9]{1,12})?$/;
const PREC = 40;
const FIXTURE_CAP = 100000;

export const METRICS = Object.freeze(Object.assign(Object.create(null), {
  "ECO-01": Object.freeze(["purchasing_power", "inflation", "wages", "cost_of_living", "property_values", "wealth_distribution", "unemployment", "trade_prices"]),
  "ECO-03": Object.freeze(["currency_transition", "devaluation"]),
  "ECO-06": Object.freeze(["tax_rates", "tax_regime"]),
  "ECO-08": Object.freeze(["banking_history", "corporate_history", "bankruptcy"]),
  "INS-07": Object.freeze(["commodity_scarcity", "production_distribution_consumption"]),
  "PHY-07": Object.freeze(["soil_fertility", "sediment_balance"]),
  "PHY-03": Object.freeze(["aquifers", "water_table"]),
  "PHY-05": Object.freeze(["glacial_extent"]),
  "PHY-06": Object.freeze(["sea_level"]),
  "PHY-02": Object.freeze(["magnetic_pole_movement"]),
  "ENV-01": Object.freeze(["drought", "desertification"]),
  "ENV-04": Object.freeze(["volcanic_ash", "earthquake_history", "uplift_subsidence"]),
  "ENV-05": Object.freeze(["ocean_salinity", "water_temperature"]),
  "AST-01": Object.freeze(["solar_radiation"]),
  "AST-04": Object.freeze(["eclipse_observation", "celestial_navigation"]),
  "AST-07": Object.freeze(["radioactive_background"]),
  "AGR-07": Object.freeze(["mineral_deposits", "resource_scarcity"]),
  "AGR-08": Object.freeze(["energy_transition", "power_generation"]),
  "SOC-04": Object.freeze(["language_attestation", "language_diffusion"]),
  "SOC-05": Object.freeze(["literacy", "educational_access"]),
  "SOC-06": Object.freeze(["family_demographics", "household_statistics"]),
  "SOC-07": Object.freeze(["population_movement"]),
  "SOC-03": Object.freeze(["cultural_exchange", "food_consumption"]),
  "SAF-06": Object.freeze(["civil_rights"]),
  "TRN-06": Object.freeze(["urbanization", "settlement_growth"]),
  "TRN-07": Object.freeze(["communications_aggregate", "submarine_cables_aggregate"]),
  "TRN-08": Object.freeze(["technology_adoption"]),
  "INF-01": Object.freeze(["claim_first_attested", "information_diffusion", "documented_censorship"]),
  "INF-02": Object.freeze(["media_history"]),
  "INF-04": Object.freeze(["scientific_correction", "measurement_units"]),
  "INF-05": Object.freeze(["translation_history", "religious_text_distribution"]),
  "INF-06": Object.freeze(["archive_formation", "document_loss"]),
  "INF-07": Object.freeze(["internet_adoption"]),
  "ARC-05": Object.freeze(["architecture_development"]),
  "ARC-03": Object.freeze(["settlement_lifecycle"]),
  "CIV-04": Object.freeze(["calendar_changes"]),
  "CIV-05": Object.freeze(["historical_place_names"]),
  "INS-06": Object.freeze(["education_institutions_aggregate"]),
  "HLT-01": Object.freeze(["healthcare_infrastructure_aggregate"]),
  "IND-01": Object.freeze(["manufacturing_capacity"]),
  "IND-04": Object.freeze(["waste_management"]),
  "IND-06": Object.freeze(["dams_reservoirs", "bridges_tunnels", "infrastructure_aggregate"]),
  "AGR-06": Object.freeze(["water_distribution_aggregate"]),
  "TRN-01": Object.freeze(["ports_aggregate"]),
  "TRN-02": Object.freeze(["airports_aggregate"]),
  "IND-08": Object.freeze(["grid_pipeline_aggregate"]),
}));

export const NAMES = Object.freeze(Object.assign(Object.create(null), {
  "HA-14": "ValueTrace",
  "HA-15": "KnowledgeTrace",
  "HA-16": "LanguageTrace",
  "HA-17": "ResourceFlow",
  "HA-18": "Civilization Lifecycle",
  "HA-19": "Environmental Reconstruction",
  "HA-20": "Counterfactual",
  "HA-21": "Data Gap Intelligence",
  "HA-22": "ScaleShift",
  "HA-23": "Consequence Bridge",
}));

export const HA_EXPANSION_IDS = Object.freeze(Object.keys(NAMES));

export class ExpansionRefuse extends Error {
  constructor(message, code = "EXPANSION_REFUSE") {
    super(message);
    this.code = code;
    this.refused = true;
  }
}

function fail(msg) {
  throw new ExpansionRefuse(msg);
}

/** Python Decimal: value = coeff * 10^exp, coeff is BigInt. */
class Dec {
  constructor(coeff, exp) {
    this.coeff = typeof coeff === "bigint" ? coeff : BigInt(coeff);
    this.exp = exp | 0;
  }
}

function digitsOf(coeff) {
  const n = coeff < 0n ? -coeff : coeff;
  return n === 0n ? 1 : n.toString().length;
}

function roundHalfEven(coeff, drop) {
  if (drop <= 0) return coeff;
  const neg = coeff < 0n;
  let c = neg ? -coeff : coeff;
  const div = 10n ** BigInt(drop);
  let q = c / div;
  const r = c % div;
  const half = div / 2n;
  if (r > half || (r === half && q % 2n === 1n)) q += 1n;
  return neg ? -q : q;
}

function fix(coeff, exp, prec = PREC) {
  if (coeff === 0n) return new Dec(0n, 0);
  let c = coeff;
  let e = exp;
  let d = digitsOf(c);
  if (d > prec) {
    const drop = d - prec;
    c = roundHalfEven(c, drop);
    e += drop;
    d = digitsOf(c);
    if (d > prec) return fix(c, e, prec);
  }
  return new Dec(c, e);
}

function parseDec(text) {
  const s = String(text);
  const neg = s.startsWith("-");
  const body = neg ? s.slice(1) : s;
  const dot = body.indexOf(".");
  if (dot < 0) return new Dec(neg ? -BigInt(body) : BigInt(body), 0);
  const whole = body.slice(0, dot);
  const frac = body.slice(dot + 1);
  const coeff = BigInt(whole + frac);
  return new Dec(neg ? -coeff : coeff, -frac.length);
}

function align(a, b) {
  if (a.exp === b.exp) return [a.coeff, b.coeff, a.exp];
  if (a.exp > b.exp) return [a.coeff * 10n ** BigInt(a.exp - b.exp), b.coeff, b.exp];
  return [a.coeff, b.coeff * 10n ** BigInt(b.exp - a.exp), a.exp];
}

function add(a, b) {
  const [ca, cb, exp] = align(a, b);
  return fix(ca + cb, exp);
}

function sub(a, b) {
  const [ca, cb, exp] = align(a, b);
  return fix(ca - cb, exp);
}

function mul(a, b) {
  return fix(a.coeff * b.coeff, a.exp + b.exp);
}

function div(a, b) {
  if (b.coeff === 0n) fail("invalid decimal");
  const neg = (a.coeff < 0n) !== (b.coeff < 0n);
  const na = a.coeff < 0n ? -a.coeff : a.coeff;
  const nb = b.coeff < 0n ? -b.coeff : b.coeff;
  if (na === 0n) return new Dec(0n, 0);
  // Produce PREC+1 digits, then round half-even to PREC significant digits.
  const extra = PREC + 1;
  const scale = extra + digitsOf(nb) - digitsOf(na) + 2;
  const num = na * 10n ** BigInt(scale);
  let q = num / nb;
  const r = num % nb;
  if (r * 2n > nb || (r * 2n === nb && q % 2n === 1n)) q += 1n;
  let exp = a.exp - b.exp - scale;
  if (neg) q = -q;
  return fix(q, exp);
}

function cmp(a, b) {
  const [ca, cb] = align(a, b);
  if (ca < cb) return -1;
  if (ca > cb) return 1;
  return 0;
}

function isZero(a) {
  return a.coeff === 0n;
}

function formatDec(v) {
  if (isZero(v)) return "0";
  let coeff = v.coeff;
  let exp = v.exp;
  const neg = coeff < 0n;
  if (neg) coeff = -coeff;
  while (coeff !== 0n && coeff % 10n === 0n) {
    coeff /= 10n;
    exp += 1;
  }
  let digits = coeff.toString();
  if (exp >= 0) return (neg ? "-" : "") + digits + "0".repeat(exp);
  const scale = -exp;
  if (digits.length <= scale) digits = digits.padStart(scale + 1, "0");
  const i = digits.length - scale;
  return (neg ? "-" : "") + digits.slice(0, i) + "." + digits.slice(i);
}

function token(v) {
  if (typeof v !== "string" || !TOKEN.test(v)) fail("invalid fixture identifier");
  return v;
}

function pyNumberString(v) {
  if (typeof v === "string") return v;
  if (typeof v === "number" && Number.isFinite(v)) {
    if (Number.isInteger(v)) return String(v);
    return String(v);
  }
  return String(v);
}

function number(v, nonnegative = false) {
  if (typeof v === "boolean" || (typeof v !== "number" && typeof v !== "string") || !NUM.test(pyNumberString(v))) {
    fail("expected bounded decimal string or integer");
  }
  if (typeof v === "number" && !Number.isInteger(v) && !NUM.test(String(v))) {
    fail("expected bounded decimal string or integer");
  }
  let d;
  try {
    d = parseDec(pyNumberString(v));
  } catch {
    fail("invalid decimal");
  }
  if (nonnegative && cmp(d, new Dec(0n, 0)) < 0) fail("expected nonnegative value");
  return d;
}

function rows(v, minimum = 1) {
  if (!Array.isArray(v) || !(minimum <= v.length && v.length <= MAX_ROWS) || v.some((x) => !x || typeof x !== "object" || Array.isArray(x))) {
    fail("invalid or oversized fixture row list");
  }
  return v;
}

function exact(obj, required, optional = []) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) fail("fixture fields do not match engine contract");
  const keys = Object.keys(obj);
  const req = new Set(required);
  const opt = new Set(optional);
  for (const k of required) if (!Object.prototype.hasOwnProperty.call(obj, k)) fail("fixture fields do not match engine contract");
  for (const k of keys) {
    if (!req.has(k) && !opt.has(k)) fail("fixture fields do not match engine contract");
  }
}

function unique(seq) {
  const vals = [...seq];
  const seen = new Set();
  for (const v of vals) {
    const key = v instanceof Dec ? formatDec(v) + ":" + v.exp + ":" + v.coeff.toString() : String(v);
    // Decimal uniqueness is numeric, matching Python Decimal equality.
    const canon = v instanceof Dec ? formatDec(v) : key;
    if (seen.has(canon)) fail("duplicate fixture identifier");
    seen.add(canon);
  }
  return vals;
}

function output(v) {
  if (v instanceof Dec) return isZero(v) ? "0" : formatDec(v);
  if (Array.isArray(v)) return v.map(output);
  if (v && typeof v === "object") {
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = output(x);
    return out;
  }
  return v;
}

export function catalog() {
  const parents = Object.keys(METRICS).sort();
  const rowsOut = [];
  for (const parent of parents) {
    for (const name of METRICS[parent]) {
      rowsOut.push({
        id: `${parent}.${name}`,
        parent,
        label: name.replaceAll("_", " "),
        status: "ABSENT",
        live: false,
        coverage: null,
      });
    }
  }
  return rowsOut;
}

function valueTrace(p) {
  exact(p, ["items", "currency", "base_period", "target_period"], ["base_wage", "target_wage"]);
  const currency = token(p.currency);
  const base = token(p.base_period);
  const target = token(p.target_period);
  if (base === target) fail("distinct periods required");
  const items = rows(p.items);
  const ids = [];
  let a = new Dec(0n, 0);
  let b = new Dec(0n, 0);
  for (const r of items) {
    exact(r, ["id", "quantity", "base_price", "target_price"]);
    ids.push(token(r.id));
    const q = number(r.quantity, true);
    if (cmp(q, new Dec(0n, 0)) <= 0) fail("positive fixed basket quantity required");
    a = add(a, mul(q, number(r.base_price, true)));
    b = add(b, mul(q, number(r.target_price, true)));
  }
  unique(ids);
  if (cmp(a, new Dec(0n, 0)) <= 0 || cmp(b, new Dec(0n, 0)) <= 0) fail("positive basket costs required");
  const out = {
    currency,
    base_period: base,
    target_period: target,
    base_cost: a,
    target_cost: b,
    fixed_basket_index: div(mul(new Dec(100n, 0), b), a),
    purchasing_power_ratio: div(a, b),
    cross_currency: false,
  };
  if (Object.prototype.hasOwnProperty.call(p, "base_wage") !== Object.prototype.hasOwnProperty.call(p, "target_wage")) {
    fail("both wages required");
  }
  if (Object.prototype.hasOwnProperty.call(p, "base_wage")) {
    out.base_baskets = div(number(p.base_wage, true), a);
    out.target_baskets = div(number(p.target_wage, true), b);
  }
  return out;
}

function knowledgeTrace(p) {
  exact(p, ["nodes", "links"]);
  const nodes = rows(p.nodes);
  const times = new Map();
  for (const r of nodes) {
    exact(r, ["id", "year"]);
    const k = token(r.id);
    if (times.has(k)) fail("duplicate node");
    times.set(k, number(r.year));
  }
  const edges = [];
  const seen = new Set();
  const adj = new Map();
  const degree = new Map();
  for (const k of times.keys()) {
    adj.set(k, []);
    degree.set(k, 0);
  }
  for (const r of rows(p.links, 0)) {
    exact(r, ["from", "to"]);
    const a = token(r.from);
    const b = token(r.to);
    const pair = a + "\0" + b;
    if (!times.has(a) || !times.has(b) || a === b || seen.has(pair)) fail("invalid link");
    if (cmp(times.get(b), times.get(a)) < 0) fail("link reverses chronology");
    seen.add(pair);
    adj.get(a).push(b);
    degree.set(b, degree.get(b) + 1);
    edges.push({ from: a, to: b, lag_years: sub(times.get(b), times.get(a)) });
  }
  const queue = [...degree.keys()].filter((k) => degree.get(k) === 0).sort();
  let n = 0;
  while (queue.length) {
    const a = queue.shift();
    n += 1;
    for (const b of adj.get(a)) {
      degree.set(b, degree.get(b) - 1);
      if (degree.get(b) === 0) queue.push(b);
    }
  }
  if (n !== times.size) fail("cyclic lineage");
  let first = null;
  for (const y of times.values()) {
    if (first == null || cmp(y, first) < 0) first = y;
  }
  return { first_attested_fixture_year: first, links: edges, origin_proven: false };
}

function languageTrace(p) {
  exact(p, ["attestations"]);
  const observed = new Map();
  const ids = [];
  for (const r of rows(p.attestations)) {
    exact(r, ["id", "language", "region", "period"]);
    ids.push(token(r.id));
    const key = token(r.language) + "\0" + token(r.period);
    if (!observed.has(key)) observed.set(key, new Set());
    observed.get(key).add(token(r.region));
  }
  unique(ids);
  const grouped = [...observed.entries()].sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
  return {
    observed_regions: grouped.map(([key, regions]) => {
      const [language, period] = key.split("\0");
      return { language, period, regions: [...regions].sort() };
    }),
    migration_inferred: false,
    absence_inferred: false,
  };
}

function resourceFlow(p) {
  exact(p, ["unit", "period", "opening", "production", "imports", "consumption", "exports", "loss", "closing"]);
  const keys = ["opening", "production", "imports", "consumption", "exports", "loss", "closing"];
  const vals = {};
  for (const k of keys) vals[k] = number(p[k], true);
  const predicted = sub(sub(sub(add(add(vals.opening, vals.production), vals.imports), vals.consumption), vals.exports), vals.loss);
  return {
    unit: token(p.unit),
    period: token(p.period),
    predicted_closing: predicted,
    balance_residual: sub(vals.closing, predicted),
    balanced: cmp(vals.closing, predicted) === 0 && cmp(predicted, new Dec(0n, 0)) >= 0,
    cause_inferred: false,
  };
}

function lifecycle(p) {
  exact(p, ["observations"]);
  const data = [];
  for (const r of rows(p.observations)) {
    exact(r, ["year", "count", "covered"]);
    const y = number(r.year);
    if (typeof r.covered !== "boolean") fail("coverage must be boolean");
    if (!r.covered && r.count !== null) fail("uncovered count must be null");
    const n = r.covered ? number(r.count, true) : null;
    data.push([y, n]);
  }
  unique(data.map(([y]) => y));
  data.sort((a, b) => cmp(a[0], b[0]));
  const visible = data.filter(([, n]) => n != null && cmp(n, new Dec(0n, 0)) > 0);
  return {
    first_positive_observation: visible.length ? visible[0][0] : null,
    last_positive_observation: visible.length ? visible[visible.length - 1][0] : null,
    uncovered_periods: data.filter(([, n]) => n == null).map(([y]) => y),
    formation_proven: false,
    collapse_proven: false,
  };
}

function environment(p) {
  exact(p, ["segments"]);
  let lo = new Dec(0n, 0);
  let hi = new Dec(0n, 0);
  const ids = [];
  for (const r of rows(p.segments)) {
    exact(r, ["id", "years", "rate_lo_m_per_year", "rate_hi_m_per_year"]);
    ids.push(token(r.id));
    const t = number(r.years, true);
    const a = number(r.rate_lo_m_per_year);
    const b = number(r.rate_hi_m_per_year);
    if (cmp(t, new Dec(0n, 0)) <= 0 || cmp(a, b) > 0) fail("invalid scenario bounds");
    lo = add(lo, mul(t, a));
    hi = add(hi, mul(t, b));
  }
  unique(ids);
  return {
    net_change_m: [lo, hi],
    probability_interval: false,
    scenario_only: true,
    age_inferred: false,
    segments_assumed_nonoverlapping: true,
  };
}

function counterfactual(p) {
  exact(p, ["unit", "baseline", "alternative", "assumption_id"]);
  const a = number(p.baseline);
  const b = number(p.alternative);
  return {
    unit: token(p.unit),
    assumption_id: token(p.assumption_id),
    scenario_delta: sub(b, a),
    causal_effect_proven: false,
  };
}

function gapIntel(p) {
  exact(p, ["candidates"]);
  const out = [];
  const ids = [];
  for (const r of rows(p.candidates)) {
    exact(r, ["id", "current_width", "conditional_width", "cost"]);
    const k = token(r.id);
    ids.push(k);
    const a = number(r.current_width, true);
    const b = number(r.conditional_width, true);
    const c = number(r.cost, true);
    if (cmp(a, new Dec(0n, 0)) <= 0 || cmp(b, a) > 0 || cmp(c, new Dec(0n, 0)) <= 0) {
      fail("invalid hypothetical gap bounds/cost");
    }
    out.push({ id: k, conditional_reduction: sub(a, b), reduction_per_cost: div(sub(a, b), c) });
  }
  unique(ids);
  out.sort((x, y) => {
    const d = cmp(y.reduction_per_cost, x.reduction_per_cost);
    if (d !== 0) return d;
    return x.id < y.id ? -1 : x.id > y.id ? 1 : 0;
  });
  return { ranked: out, priorities_conditional: true, expected_information_gain: null };
}

function scaleShift(p) {
  exact(p, ["cells", "unit", "period", "measure", "denominator_definition"]);
  const seen = [];
  let n = new Dec(0n, 0);
  let d = new Dec(0n, 0);
  for (const r of rows(p.cells)) {
    exact(r, ["id", "numerator", "denominator"]);
    seen.push(token(r.id));
    const a = number(r.numerator, true);
    const b = number(r.denominator, true);
    if (cmp(b, new Dec(0n, 0)) <= 0) fail("positive denominator required");
    n = add(n, a);
    d = add(d, b);
  }
  unique(seen);
  return {
    unit: token(p.unit),
    period: token(p.period),
    measure: token(p.measure),
    denominator_definition: token(p.denominator_definition),
    numerator: n,
    denominator: d,
    aggregate_ratio: div(n, d),
    disjoint_cells_assumed: true,
    spatial_overlap_not_verified: true,
    individual_inference: false,
  };
}

async function consequenceBridge(p) {
  exact(p, ["chain"]);
  const chain = rows(p.chain, 0);
  if (!chain.length) {
    return { verified: 0, tip: null, status: "UNRESOLVED", cause_proven: false };
  }
  const checked = await verifyPatternChain(chain);
  if (!checked.ok) fail(checked.errors && checked.errors[0] ? checked.errors[0] : "pattern chain refused");
  return {
    verified: checked.length,
    tip: checked.head,
    status: "SCENARIO_CITE_ONLY",
    cause_proven: false,
    baseline_promotion: false,
  };
}

const CALCULATORS = Object.freeze(Object.assign(Object.create(null), {
  "HA-14": valueTrace,
  "HA-15": knowledgeTrace,
  "HA-16": languageTrace,
  "HA-17": resourceFlow,
  "HA-18": lifecycle,
  "HA-19": environment,
  "HA-20": counterfactual,
  "HA-21": gapIntel,
  "HA-22": scaleShift,
  "HA-23": consequenceBridge,
}));

function knownEngine(engine) {
  return typeof engine === "string" && Object.hasOwn(CALCULATORS, engine);
}

function pythonJsonDumps(value) {
  if (value === null) return "null";
  const t = typeof value;
  if (t === "boolean") return value ? "true" : "false";
  if (t === "number") {
    if (!Number.isFinite(value)) throw new Error("nan");
    return JSON.stringify(value);
  }
  if (t === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(pythonJsonDumps).join(", ") + "]";
  if (t === "object") {
    return "{" + Object.keys(value).map((k) => JSON.stringify(k) + ": " + pythonJsonDumps(value[k])).join(", ") + "}";
  }
  throw new Error("type");
}

/** HA-23 hashes a float-free chain summary; receipt JCS refuses AZConsequence posterior floats. */
export async function expansionInputHash(engine, fixture) {
  if (engine === "HA-23") {
    const chain = fixture && Array.isArray(fixture.chain) ? fixture.chain : [];
    return payloadHash({
      engine: "HA-23",
      chain_hashes: chain.map((e) => e.h),
      count: chain.length,
      tip: chain.length ? chain[chain.length - 1].h : null,
    });
  }
  return payloadHash(fixture);
}

export async function runExpansion(engine, payload) {
  if (!knownEngine(engine)) fail("unknown expansion engine");
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) fail("payload must be object");
  let body;
  if (payload.action === "catalog") {
    exact(payload, ["engine", "action"], ["surface"]);
    if (payload.engine !== engine) fail("engine mismatch");
    if (Object.prototype.hasOwnProperty.call(payload, "surface") && payload.surface !== "MOCK") {
      fail("only explicit synthetic MOCK fixture calculations supported");
    }
    body = {
      schema: EXPANSION_SPEC,
      engine,
      status: "HELD_REAL_DATA",
      metrics: catalog(),
      engine_catalog: { ...NAMES },
      live: false,
      plane: "B",
      auto_promotion: false,
    };
  } else {
    exact(payload, ["engine", "surface", "fixture"], ["action"]);
    if (payload.surface !== "MOCK" || (payload.action ?? "calculate") !== "calculate") {
      fail("only explicit synthetic MOCK fixture calculations supported");
    }
    if (payload.engine !== engine) fail("engine mismatch");
    try {
      if (pythonJsonDumps(payload.fixture).length > FIXTURE_CAP) fail("fixture exceeds resource cap");
    } catch (err) {
      if (err instanceof ExpansionRefuse) throw err;
      fail("invalid fixture JSON");
    }
    const raw = await CALCULATORS[engine](payload.fixture);
    const result = output(raw);
    body = {
      schema: EXPANSION_SPEC,
      engine,
      status: "SYNTHETIC_ONLY",
      surface: "MOCK",
      plane: engine === "HA-19" || engine === "HA-20" || engine === "HA-21" || engine === "HA-23" ? "C" : "B",
      auto_promotion: false,
      live: false,
      input_hash: await expansionInputHash(engine, payload.fixture),
      result,
    };
  }
  body.id = await payloadHash(body);
  return {
    ok: true,
    op: "audit_" + engine.toLowerCase().replace("-", "_"),
    engine,
    truth: false,
    finding: body,
  };
}

export async function auditEngineOp(payload = {}) {
  try {
    const src = payload && typeof payload === "object" && !Array.isArray(payload) ? { ...payload } : payload;
    const engine = src && typeof src === "object" ? String(src.engine || "") : "";
    if (src && typeof src === "object" && !src.engine && engine) src.engine = engine;
    return await runExpansion(engine, src);
  } catch (err) {
    if (err && err.refused) {
      return { ok: false, refused: true, code: err.code || "EXPANSION_REFUSE", message: err.message || String(err), truth: false };
    }
    return { ok: false, refused: true, code: "EXPANSION_REFUSE", message: err && err.message ? err.message : String(err), truth: false };
  }
}
