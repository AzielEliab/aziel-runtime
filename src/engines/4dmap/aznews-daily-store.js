/**
 * AZNEWS-DAILY-1.0 store job: live annotation pass, backwards weekly backfill,
 * current-issue registry, per-week indexes, and read/write ops on AzNewsStore.
 * Historical rows never enter idx_news, idx_pins, or recent, and never mutate last_news_ms.
 * Author: Aziel Eliab.
 */
import { openBatch } from "./aznews-live.js";
import { salientTokens } from "./aznews-pins.js";
import {
  DAILY_SPEC,
  CLASSIFIER_VERSION,
  MAJOR_IMPACT_MIN,
  utcDay,
  addUtcDays,
  weekWindow,
  dayInWindow,
  buildEventRow,
  sortEvents,
  filterEvents,
  clusterReports,
  buildCurrentIssues,
  linkEventToIssues,
  recordedAtUtc,
  placeFromGeo,
  validateImportedEvent,
  checkedStoredEvent,
  isIsoDate,
  WEEKS_COMMITTED_MAX,
  DailyError,
} from "./aznews-daily.js";

export const NEWS_DAILY_META = "news_daily";
export const CURRENT_ISSUES_META = "current_issues";
export const DAILY_SUBREQUEST_BUDGET = 8;
export const DAILY_TIMEOUT_MS = 8000;
export const LIVE_SWEEP_CAP = 200;
export const ISSUE_LINK_CAP = 80;

const MONTHS = Object.freeze([
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]);

const FETCH_HEADERS = Object.freeze({
  "user-agent": "Mozilla/5.0 (compatible; AZNewsDaily/1.0; +https://aziel-runtime.azieleliab.workers.dev/aznews)",
  accept: "application/json, text/html;q=0.8, */*;q=0.5",
});

function hermetic() {
  return process.env.AZIEL_HERMETIC === "1";
}

function refuse(code, message) {
  return { ok: false, refused: true, code, message, spec: DAILY_SPEC };
}

function weekMetaKey(start) {
  return "news_week:" + start;
}

async function timedFetch(fetchImpl, url, ms = DAILY_TIMEOUT_MS) {
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), ms) : null;
  try {
    return await fetchImpl(url, { headers: FETCH_HEADERS, signal: ctl ? ctl.signal : undefined, redirect: "follow" });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function wikiPage(day) {
  const [y, m, d] = String(day).split("-").map(Number);
  const month = MONTHS[m - 1];
  return `Portal:Current_events/${y}_${month}_${d}`;
}

function parseWikiItems(text, day) {
  const out = [];
  const raw = String(text || "");
  const li = raw.match(/<li[\s\S]*?<\/li>/gi) || [];
  const bullets = li.length ? li : raw.split("\n").filter((line) => /^\s*[\*#]/.test(line));
  for (const chunk of bullets.slice(0, 40)) {
    const href = /href="(https?:[^"]+)"/i.exec(chunk);
    const title = String(chunk).replace(/<[^>]+>/g, " ").replace(/'{2,}/g, "").replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, "$1").replace(/\s+/g, " ").trim();
    if (title.length < 12) continue;
    out.push({
      title: title.slice(0, 300),
      url: href ? href[1] : `https://en.wikipedia.org/wiki/${wikiPage(day)}`,
      outlet: "Wikipedia Current events",
      published: day + "T00:00:00Z",
      event_date: day,
      wording: title,
    });
  }
  return out;
}

function parseGdelt(json, window) {
  const arts = json && Array.isArray(json.articles) ? json.articles : [];
  const out = [];
  for (const a of arts.slice(0, 50)) {
    const title = String(a.title || "").trim();
    if (!title) continue;
    const published = a.seendate ? String(a.seendate) : null;
    let day = utcDay(published);
    if (!day && published && /^\d{8}/.test(published)) {
      day = published.slice(0, 4) + "-" + published.slice(4, 6) + "-" + published.slice(6, 8);
    }
    if (day && window && !dayInWindow(day, window) && day !== window.end) continue;
    out.push({
      title: title.slice(0, 300),
      url: String(a.url || ""),
      outlet: String(a.domain || a.sourceCountry || "GDELT"),
      published: day ? day + "T00:00:00Z" : published,
      event_date: day,
      wording: title,
    });
  }
  return out;
}

async function fetchArchiveWindow(window, fetchImpl, gaps, budget) {
  const reports = [];
  if (!fetchImpl || hermetic()) {
    gaps.push({ adapter: "archive", window, reason: hermetic() ? "hermetic: archive fetch skipped" : "no fetch implementation", at: recordedAtUtc() });
    return reports;
  }
  const days = [];
  for (let d = window.start; d < window.end; d = addUtcDays(d, 1)) days.push(d);
  for (const day of days) {
    if (budget.left <= 0) {
      gaps.push({ adapter: "wikipedia", day, reason: "subrequest budget exhausted", at: recordedAtUtc() });
      break;
    }
    budget.left -= 1;
    const page = wikiPage(day);
    const url = "https://en.wikipedia.org/w/api.php?action=parse&page=" + encodeURIComponent(page) + "&prop=wikitext&format=json&formatversion=2";
    try {
      const res = await timedFetch(fetchImpl, url);
      if (!res || !res.ok) {
        gaps.push({ adapter: "wikipedia", day, reason: "HTTP " + (res ? res.status : "no response"), at: recordedAtUtc() });
        continue;
      }
      const body = await res.json();
      const text = body && body.parse && (body.parse.wikitext || body.parse.text) ? String(body.parse.wikitext || body.parse.text) : "";
      if (!text) {
        gaps.push({ adapter: "wikipedia", day, reason: "empty parse", at: recordedAtUtc() });
        continue;
      }
      reports.push(...parseWikiItems(text, day));
    } catch (err) {
      gaps.push({ adapter: "wikipedia", day, reason: String((err && err.message) || err).slice(0, 160), at: recordedAtUtc() });
    }
  }
  if (budget.left > 0) {
    budget.left -= 1;
    const start = window.start.replace(/-/g, "") + "000000";
    const end = addUtcDays(window.end, -1).replace(/-/g, "") + "235959";
    const url = "https://api.gdeltproject.org/api/v2/doc/doc?query=*&mode=ArtList&maxrecords=50&format=json&startdatetime=" + start + "&enddatetime=" + end;
    try {
      const res = await timedFetch(fetchImpl, url);
      if (!res || !res.ok) {
        gaps.push({ adapter: "gdelt", window, reason: "HTTP " + (res ? res.status : "no response"), at: recordedAtUtc() });
      } else {
        const json = await res.json();
        reports.push(...parseGdelt(json, window));
      }
    } catch (err) {
      gaps.push({ adapter: "gdelt", window, reason: String((err && err.message) || err).slice(0, 160), at: recordedAtUtc() });
    }
  } else {
    gaps.push({ adapter: "gdelt", window, reason: "subrequest budget exhausted", at: recordedAtUtc() });
  }
  return reports;
}

async function loadNewsRowsInWindow(repo, window) {
  const idx = (await repo.metaGet("idx_news")) || [];
  const rows = [];
  for (const seq of idx.slice(-LIVE_SWEEP_CAP)) {
    const row = await repo.rowGet(seq);
    if (!row || row.kind !== "news") continue;
    const day = utcDay(row.doc.published) || utcDay(row.at);
    if (dayInWindow(day, window) || (window.week === 0 && day === window.start)) rows.push(row);
  }
  return rows;
}

function reportsFromNewsRows(rows) {
  return rows.map((row) => {
    const d = row.doc || {};
    const geo = d.event_location || null;
    const bits = placeFromGeo(geo);
    return {
      title: d.title,
      wording: d.wording,
      outlet: d.outlet && d.outlet.name,
      url: d.canonical_url || d.link,
      published: d.published,
      event_date: utcDay(d.published) || utcDay(row.at),
      geo: bits.geo,
      place: bits.place,
      black_swan_term: d.black_swan_term,
      tokens: d.tokens || salientTokens(d.title, d.outlet && d.outlet.name),
      item_id: d.item_id,
      report_seq: row.seq,
    };
  });
}

async function appendIfNew(batch, repo, kind, doc, seenPrefix) {
  const key = seenPrefix + doc.event_id;
  const prior = batch.seen[key] || (await repo.seenGet(key));
  if (prior) return { skipped: true, seq: prior.seq, event_id: doc.event_id };
  const row = await batch.add(kind, doc);
  batch.seen[key] = { seq: row.seq, event_id: doc.event_id };
  return { skipped: false, row };
}

function committedWeekStarts(list) {
  const out = [];
  for (const start of Array.isArray(list) ? list : []) {
    if (!isIsoDate(start)) continue;
    if (!out.includes(start)) out.push(start);
    if (out.length >= WEEKS_COMMITTED_MAX) break;
  }
  return out;
}

async function pushChecked(events, row) {
  if (!row || (row.kind !== "news_annotation" && row.kind !== "news_event")) return;
  try {
    const checked = await checkedStoredEvent({ ...row.doc, kind: row.kind });
    events.push({ ...checked, seq: row.seq, lattice: row.lattice });
  } catch {
    // Malformed stored rows stay on the ledger and are skipped on read.
  }
}

async function collectStoredEvents(repo) {
  const daily = (await repo.metaGet(NEWS_DAILY_META)) || {};
  const liveIdx = (await repo.metaGet("idx_news_events")) || [];
  const events = [];
  for (const seq of liveIdx) {
    await pushChecked(events, await repo.rowGet(seq));
  }
  const weeks = committedWeekStarts(daily.weeks_committed);
  for (const start of weeks) {
    const idx = (await repo.metaGet(weekMetaKey(start))) || [];
    for (const seq of idx) {
      await pushChecked(events, await repo.rowGet(seq));
    }
  }
  return events;
}

export async function readDaily(repo, op, payload = {}) {
  if (op === "news_backfill_status" || op === "backfill") {
    const daily = (await repo.metaGet(NEWS_DAILY_META)) || null;
    return {
      ok: true,
      spec: DAILY_SPEC,
      classifier_version: CLASSIFIER_VERSION,
      news_daily: daily,
      current_issues: (await repo.metaGet(CURRENT_ISSUES_META)) || [],
      coverage_gaps: daily && Array.isArray(daily.coverage_gaps) ? daily.coverage_gaps : [],
    };
  }
  if (op === "news_issues_list" || op === "issues") {
    const issues = (await repo.metaGet(CURRENT_ISSUES_META)) || [];
    const limit = Math.max(1, Math.min(50, Number(payload.limit) || 20));
    return { ok: true, spec: DAILY_SPEC, count: Math.min(issues.length, limit), issues: issues.slice(0, limit), relation: "related_context" };
  }
  if (op === "news_events_list" || op === "events") {
    const stored = await collectStoredEvents(repo);
    const links = [];
    const linkIdx = (await repo.metaGet("idx_news_issue_links")) || [];
    for (const seq of linkIdx.slice(-200)) {
      const row = await repo.rowGet(seq);
      if (row && row.doc) links.push(row.doc);
    }
    const withIssues = stored.map((ev) => ({
      ...ev,
      issue_ids: links.filter((l) => l.from_event_id === ev.event_id).map((l) => l.to_issue_id),
      issue_links: links.filter((l) => l.from_event_id === ev.event_id),
    }));
    let filtered;
    try {
      filtered = filterEvents(withIssues, payload);
    } catch (err) {
      return refuse(err.code || "AZNEWS-FILTER", err.message || String(err));
    }
    const sorted = sortEvents(filtered, payload.sort === "impact" ? "impact" : "date");
    if (payload.limit != null && payload.limit !== "" && !/^[1-9][0-9]*$/.test(String(payload.limit).trim()) && !(typeof payload.limit === "number" && Number.isInteger(payload.limit) && payload.limit >= 1)) {
      return refuse("AZNEWS-FILTER", "limit must be an integer >= 1");
    }
    const limit = Math.max(1, Math.min(100, Number(payload.limit) || 20));
    return {
      ok: true,
      spec: DAILY_SPEC,
      classifier_version: CLASSIFIER_VERSION,
      sort: payload.sort === "impact" ? "impact" : "date",
      count: Math.min(sorted.length, limit),
      events: sorted.slice(0, limit),
      issues: (await repo.metaGet(CURRENT_ISSUES_META)) || [],
    };
  }
  return null;
}

async function ensureDailyMeta(repo, today, now) {
  const prior = (await repo.metaGet(NEWS_DAILY_META)) || null;
  if (prior && prior.anchor) return prior;
  return {
    spec: DAILY_SPEC,
    anchor: today,
    week: 1,
    last_completed_day: null,
    partial_cursor: null,
    coverage_gaps: [],
    weeks_committed: [],
    started_at: recordedAtUtc(now),
  };
}

export async function runNewsDaily(repo, payload = {}, { now = Date.now(), fetchImpl = typeof fetch === "function" ? fetch : null, allowInternal = false } = {}) {
  const body = payload && typeof payload === "object" ? { ...payload } : {};
  if (!allowInternal) delete body.internal;
  const write = body.persist_confirmed === true;
  const dry = body.dry_run === true || body.dry_run === "1" || body.dry_run === 1;
  if (!write && !dry && !(allowInternal && body.internal === true)) {
    return refuse("MCP-CONFIRM-REQUIRED", "news_daily_run needs confirm=true. Nothing was stored.");
  }
  const today = utcDay(body.today || now);
  const daily = await ensureDailyMeta(repo, body.anchor || today, now);
  if (allowInternal && body.internal === true && daily.last_completed_day === today && !body.force) {
    return { ok: true, spec: DAILY_SPEC, skipped: true, reason: "already completed today", news_daily: daily };
  }

  const recorded_at = recordedAtUtc(now);
  const fixture = body.fixture && typeof body.fixture === "object" ? body.fixture : null;
  const liveWindow = { start: today, end: addUtcDays(today, 1), week: 0 };
  const liveRows = fixture && Array.isArray(fixture.live) ? [] : await loadNewsRowsInWindow(repo, liveWindow);
  const liveReports = (fixture && Array.isArray(fixture.live)
    ? fixture.live
    : reportsFromNewsRows(liveRows)
  ).filter((row) => dayInWindow(utcDay(row.event_date || row.published), liveWindow));
  const liveClusters = clusterReports(liveReports);
  const liveGaps = [];
  const liveEvents = [];
  for (const cluster of liveClusters) {
    try {
      liveEvents.push(await buildEventRow({
        ...cluster,
        origin: "live",
        week: 0,
        window: liveWindow,
        now,
        recorded_at,
        corroborating_outlets: cluster.corroborating_outlets,
      }));
    } catch (err) {
      if (err instanceof DailyError || (err && err.refused)) {
        liveGaps.push({ adapter: "live", reason: err.message || String(err), at: recorded_at });
        continue;
      }
      throw err;
    }
  }

  const k = Math.max(1, Math.floor(Number(daily.week) || 1));
  const window = weekWindow(daily.anchor, k);
  const gaps = [...(Array.isArray(daily.coverage_gaps) ? daily.coverage_gaps : []), ...liveGaps];
  const storedBackfill = fixture ? [] : reportsFromNewsRows(await loadNewsRowsInWindow(repo, window));
  const budget = { left: DAILY_SUBREQUEST_BUDGET };
  let archiveReports = [];
  if (fixture && Array.isArray(fixture.backfill)) {
    archiveReports = fixture.backfill;
  } else if (!dry) {
    archiveReports = await fetchArchiveWindow(window, fetchImpl, gaps, budget);
  }
  const backfillReports = [...storedBackfill, ...archiveReports].filter((row) => dayInWindow(utcDay(row.event_date || row.published), window));
  const backfillClusters = clusterReports(backfillReports);
  const backfillEvents = [];
  for (const cluster of backfillClusters) {
    try {
      const row = await buildEventRow({
        ...cluster,
        origin: "backfill",
        week: k,
        window,
        anchor: daily.anchor,
        now,
        recorded_at,
        corroborating_outlets: cluster.corroborating_outlets,
      });
      if (row.impact >= MAJOR_IMPACT_MIN) backfillEvents.push(row);
    } catch (err) {
      if (err instanceof DailyError || (err && err.refused)) {
        gaps.push({ adapter: "backfill", reason: err.message || String(err), at: recorded_at });
        continue;
      }
      throw err;
    }
  }

  const priorLive = (await collectStoredEvents(repo)).filter((e) => e.origin === "live");
  const issues = buildCurrentIssues([...priorLive, ...liveEvents]);
  const links = [];
  for (const ev of [...liveEvents, ...backfillEvents]) {
    links.push(...linkEventToIssues(ev, issues, recorded_at));
  }

  if (dry) {
    return {
      ok: true,
      dry_run: true,
      spec: DAILY_SPEC,
      live_events: liveEvents,
      backfill_events: backfillEvents,
      issues,
      links,
      window,
      news_daily: daily,
      mutated: false,
    };
  }

  const idxNewsBefore = JSON.stringify((await repo.metaGet("idx_news")) || []);
  const idxPinsBefore = JSON.stringify((await repo.metaGet("idx_pins")) || []);
  const recentBefore = JSON.stringify((await repo.metaGet("recent")) || []);
  const stateBefore = (await repo.metaGet("state")) || {};
  const lastNewsBefore = stateBefore.last_news_ms || null;

  const batch = await openBatch(repo);
  const liveIdx = ((await repo.metaGet("idx_news_events")) || []).slice();
  const weekIdx = ((await repo.metaGet(weekMetaKey(window.start))) || []).slice();
  const linkIdx = ((await repo.metaGet("idx_news_issue_links")) || []).slice();
  const appended = [];

  for (const ev of liveEvents) {
    const got = await appendIfNew(batch, repo, "news_annotation", ev, "e:");
    if (!got.skipped) {
      liveIdx.push(got.row.seq);
      appended.push({ kind: "news_annotation", event_id: ev.event_id, seq: got.row.seq, impact: ev.impact });
    }
  }
  let backfillInserted = 0;
  for (const ev of backfillEvents) {
    const got = await appendIfNew(batch, repo, "news_event", ev, "e:");
    if (!got.skipped) {
      backfillInserted += 1;
      weekIdx.push(got.row.seq);
      appended.push({ kind: "news_event", event_id: ev.event_id, seq: got.row.seq, impact: ev.impact });
      const pinDoc = {
        kind: "news_hist_pin",
        spec: DAILY_SPEC,
        event_id: ev.event_id,
        event_date: ev.event_date,
        impact: ev.impact,
        impact_label: ev.impact_label,
        place: ev.place,
        geo: ev.geo,
        origin: "backfill",
        window: ev.window,
        recorded_at,
      };
      const pin = await batch.add("news_hist_pin", pinDoc);
      weekIdx.push(pin.seq);
    }
  }
  for (const link of links.slice(0, ISSUE_LINK_CAP)) {
    const key = "l:" + link.from_event_id + ":" + link.to_issue_id;
    const prior = batch.seen[key] || (await repo.seenGet(key));
    if (prior) continue;
    const row = await batch.add("news_issue_link", link);
    batch.seen[key] = { seq: row.seq };
    linkIdx.push(row.seq);
  }

  const nextDaily = {
    ...daily,
    week: k + 1,
    last_completed_day: today,
    partial_cursor: null,
    coverage_gaps: (backfillInserted > 0 ? gaps.filter((g) => g && g.reason !== "empty parse") : gaps).slice(-50),
    weeks_committed: committedWeekStarts([...(daily.weeks_committed || []), window.start]),
    last_run_at: recorded_at,
  };
  batch.meta[NEWS_DAILY_META] = nextDaily;
  batch.meta[CURRENT_ISSUES_META] = issues;
  batch.meta.idx_news_events = [...new Set(liveIdx)];
  batch.meta[weekMetaKey(window.start)] = [...new Set(weekIdx)];
  batch.meta.idx_news_issue_links = [...new Set(linkIdx)];
  await batch.commit();

  const idxNewsAfter = JSON.stringify((await repo.metaGet("idx_news")) || []);
  const idxPinsAfter = JSON.stringify((await repo.metaGet("idx_pins")) || []);
  const recentAfter = JSON.stringify((await repo.metaGet("recent")) || []);
  const stateAfter = (await repo.metaGet("state")) || {};
  const isolated = idxNewsBefore === idxNewsAfter && idxPinsBefore === idxPinsAfter && recentBefore === recentAfter && (stateAfter.last_news_ms || null) === lastNewsBefore;

  const majors = [];
  for (const ev of [...liveEvents, ...backfillEvents].filter((e) => e.impact >= MAJOR_IMPACT_MIN)) {
    const seen = await repo.seenGet("e:" + ev.event_id);
    const row = seen ? await repo.rowGet(seen.seq) : null;
    if (!row) continue;
    majors.push({
      event_id: ev.event_id,
      impact: ev.impact,
      geo: ev.geo,
      document_hash: row.lattice.document_hash,
      runtime_primary: row.lattice.primary,
      runtime_secondary: row.lattice.secondary,
      source_seq: String(row.seq),
      recorded_at: ev.recorded_at,
    });
  }

  return {
    ok: true,
    spec: DAILY_SPEC,
    classifier_version: CLASSIFIER_VERSION,
    live_annotated: liveEvents.length,
    backfill_pinned: backfillInserted,
    links: links.length,
    appended,
    window,
    news_daily: nextDaily,
    current_issues: issues,
    live_index_isolated: isolated,
    majors,
  };
}

export async function importNewsEvents(repo, payload = {}, { now = Date.now() } = {}) {
  if (payload.persist_confirmed !== true && payload.dry_run !== true) {
    return refuse("MCP-CONFIRM-REQUIRED", "news_events_import needs confirm=true. Nothing was stored.");
  }
  const list = Array.isArray(payload.events) ? payload.events : [];
  if (!list.length) return refuse("AZNEWS-IMPORT-EMPTY", "events must be a non-empty array. Nothing was stored.");
  const built = [];
  for (const item of list.slice(0, 50)) {
    try {
      built.push(await validateImportedEvent(item));
    } catch (err) {
      return refuse(err.code || "AZNEWS-IMPORT", err.message || String(err));
    }
  }
  if (payload.dry_run === true) return { ok: true, dry_run: true, spec: DAILY_SPEC, events: built, mutated: false };
  const batch = await openBatch(repo);
  const liveIdx = ((await repo.metaGet("idx_news_events")) || []).slice();
  const imported = [];
  for (const ev of built) {
    const kind = ev.origin === "live" ? "news_annotation" : "news_event";
    const got = await appendIfNew(batch, repo, kind, ev, "e:");
    if (!got.skipped && ev.origin === "live") liveIdx.push(got.row.seq);
    if (!got.skipped && ev.origin === "backfill" && ev.window && ev.window.start) {
      const key = weekMetaKey(ev.window.start);
      const idx = ((batch.meta[key] || (await repo.metaGet(key))) || []).slice();
      idx.push(got.row.seq);
      batch.meta[key] = [...new Set(idx)];
      const daily = (batch.meta[NEWS_DAILY_META] || (await repo.metaGet(NEWS_DAILY_META))) || { weeks_committed: [] };
      daily.weeks_committed = committedWeekStarts([...(daily.weeks_committed || []), ev.window.start]);
      batch.meta[NEWS_DAILY_META] = daily;
    }
    imported.push({ event_id: ev.event_id, skipped: got.skipped, impact: ev.impact });
  }
  batch.meta.idx_news_events = [...new Set(liveIdx)];
  await batch.commit();
  return { ok: true, spec: DAILY_SPEC, imported, count: imported.length };
}

export async function maybeRunNewsDaily(repo, opts = {}) {
  const today = utcDay(opts.now || Date.now());
  const daily = await repo.metaGet(NEWS_DAILY_META);
  if (daily && daily.last_completed_day === today) {
    return { ok: true, skipped: true, spec: DAILY_SPEC, last_completed_day: today };
  }
  return runNewsDaily(repo, { persist_confirmed: true, internal: true }, { ...opts, allowInternal: true });
}
