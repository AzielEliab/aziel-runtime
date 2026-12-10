/**
 * Node install host for AUTO-UPDATE-1.0. Imported by the local node process only.
 * State file is written only when this host is constructed (AUTO_UPDATE=on).
 * Fetches the stable release envelope, then the updater verifies the pinned key, signature, and hash.
 * loadAll/saveAll are the shared Softwares store (per-slug items, one tip chain).
 * fetchRelease(slug) / fetchArtifact(slug, manifest) only know the aziel-runtime release repo.
 * Peer hello and artifact pull use the open Track 2 session. Radio carriers stay absent.
 * There is no binary swap in this process: healthCheck fails closed and the updater rolls back.
 * The floor does not rise on a failed health check. An unreadable state file does not reset it.
 * Bytes are seeded only after health passes, which this process does not do.
 * live:false. Author: Aziel Eliab. SPDX-License-Identifier: Apache-2.0
 */
import { mkdir, open, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { UPDATE_CODES as C } from "./manifest.js";
import { fetchStableRelease } from "./release-fetch.js";
import { initialState } from "./updater.js";
import {
  UPDATE_PEER_NO_ROUTE,
  answerUpdateMessage,
  bytesFromArtifactReply,
  carrierPresentOnTrack2,
  peerForSession,
  sessionForCarrier,
} from "./peer-path.js";

const STORE_SPEC = "AZ-AUTO-UPDATE-NODE-1.0";
const FLOOR_SPEC = "AZ-AUTO-UPDATE-FLOOR-1.0";
export const STATE_NAME = "auto-update-state.json";
export const FLOOR_NAME = "auto-update-floor.json";
/** Hard stop for an artifact body. The manifest size is the tighter limit when it is smaller. */
export const ARTIFACT_BYTE_CAP = 32 * 1024 * 1024;

function emptyStore() {
  return { spec: STORE_SPEC, items: {}, tips: null, paused: false };
}

function emptyFloors() {
  return { spec: FLOOR_SPEC, products: {} };
}

function fail(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function seq(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/**
 * Read at most `limit` bytes from a fetch body. Content-Length above the limit refuses
 * before the body is read. A longer stream is cancelled. A short stream is refused.
 * The whole body is not loaded before the limit is enforced.
 */
export async function readBoundedBody(res, limit) {
  if (!Number.isSafeInteger(limit) || limit < 0 || limit > ARTIFACT_BYTE_CAP) return { ok: false, code: "over-cap" };
  const headers = res && res.headers;
  const header = headers && typeof headers.get === "function" ? headers.get("content-length") : null;
  if (header != null && header !== "") {
    if (!/^\d+$/.test(String(header).trim())) return { ok: false, code: "content-length" };
    const n = Number(header);
    if (!Number.isSafeInteger(n) || n > limit) return { ok: false, code: "content-length" };
  }
  const body = res && res.body;
  if (!body || typeof body.getReader !== "function") return { ok: false, code: "no-stream" };
  const reader = body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const step = await reader.read();
      if (step.done) break;
      const bytes = step.value instanceof Uint8Array ? step.value : new Uint8Array(step.value);
      total += bytes.byteLength;
      if (total > limit) {
        try { await reader.cancel(); } catch { /* the refusal stands */ }
        return { ok: false, code: "over-size", read: total };
      }
      chunks.push(bytes);
    }
  } catch {
    try { await reader.cancel(); } catch { /* already closed */ }
    return { ok: false, code: "read" };
  }
  if (total !== limit) return { ok: false, code: "truncated", read: total };
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, bytes: out };
}

export async function createNodeUpdateHost({ dataDir, product = "aziel-runtime", nodeId = "node", track2 = null } = {}) {
  const dir = dataDir || ".";
  const statePath = join(dir, STATE_NAME);
  const floorPath = join(dir, FLOOR_NAME);
  const receiptPath = join(dir, "auto-update-receipts.jsonl");
  await mkdir(dir, { recursive: true });
  const urls = Object.create(null);
  let tail = Promise.resolve();
  const lock = (fn) => {
    const run = tail.then(fn, fn);
    tail = run.then(() => {}, () => {});
    return run;
  };
  const host = {
    enabled: true,
    nodeId,
    offline: false,
    product,
    track2,
    beforeRename: null,
    _stagedBytes: null,
    _servedBytes: null,
    now: () => new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
  };

  async function atomicWrite(path, text) {
    const tmp = path + ".tmp";
    await writeFile(tmp, text);
    const fh = await open(tmp, "r+");
    try { await fh.sync(); } finally { await fh.close(); }
    if (typeof host.beforeRename === "function") await host.beforeRename(path);
    await rename(tmp, path);
  }

  async function readFloorBody() {
    let raw;
    try { raw = await readFile(floorPath, "utf8"); }
    catch (err) {
      if (err && err.code === "ENOENT") return emptyFloors();
      throw fail("UPDATE-STATE", "The anti-downgrade floor file is unreadable. Nothing was reset.");
    }
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.products && typeof parsed.products === "object" && !Array.isArray(parsed.products)) {
        return { spec: FLOOR_SPEC, products: parsed.products };
      }
    } catch { /* invalid floor file */ }
    throw fail("UPDATE-STATE", "The anti-downgrade floor file is unreadable. Nothing was reset.");
  }

  async function readStoreBody() {
    let raw;
    try { raw = await readFile(statePath, "utf8"); }
    catch (err) {
      if (err && err.code === "ENOENT") {
        const floor = await readFloorBody();
        if (Object.keys(floor.products).length) throw fail("UPDATE-STATE", "Update state is missing and a trusted floor already exists. Nothing was reset.");
        return emptyStore();
      }
      throw fail("UPDATE-STATE", "Update state is unreadable. Nothing was reset.");
    }
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch { parsed = null; }
    if (parsed && parsed.items && typeof parsed.items === "object" && !Array.isArray(parsed.items)) {
      return { spec: STORE_SPEC, items: parsed.items, tips: parsed.tips || null, paused: parsed.paused === true };
    }
    if (parsed && typeof parsed.product === "string") {
      const { tips, ...item } = parsed;
      return { spec: STORE_SPEC, items: { [parsed.product]: item }, tips: tips || null, paused: parsed.paused === true };
    }
    const quarantine = statePath + ".quarantine";
    try { await readFile(quarantine); }
    catch { try { await writeFile(quarantine, raw); } catch { /* the refusal stands */ } }
    throw fail("UPDATE-STATE", "Update state is unreadable. Nothing was reset.");
  }

  function assertKept(prev, floorSeq, installedSeq) {
    if (!prev) return;
    const prevFloor = seq(prev.floor_seq);
    const prevInstalled = seq(prev.installed_seq);
    if (prevFloor != null && (floorSeq == null || floorSeq < prevFloor)) throw fail("UPDATE-DOWNGRADE", "The anti-downgrade floor would drop.");
    if (prevInstalled != null && (installedSeq == null || installedSeq < prevInstalled)) throw fail("UPDATE-DOWNGRADE", "The installed identity would drop.");
  }

  async function commitStore(store) {
    const body = store && store.items ? store : emptyStore();
    const floors = await readFloorBody();
    const next = emptyFloors();
    for (const [name, prev] of Object.entries(floors.products)) {
      if (!body.items[name]) throw fail("UPDATE-DOWNGRADE", "A trusted product would disappear from the state.");
    }
    for (const [name, item] of Object.entries(body.items)) {
      if (item && typeof item === "object") delete item.recover_predecessor;
      const floorSeq = seq(item && item.floor_seq);
      const installedSeq = seq(item && item.installed_seq);
      if (floorSeq == null || installedSeq == null) throw fail("UPDATE-STATE", "Floor and installed identity must be safe integers.");
      assertKept(floors.products[name], floorSeq, installedSeq);
      const prev = floors.products[name];
      let manifest_hash = item && typeof item.manifest_hash === "string" ? item.manifest_hash : null;
      if (!manifest_hash && prev && typeof prev.manifest_hash === "string") {
        manifest_hash = prev.manifest_hash;
        item.manifest_hash = prev.manifest_hash;
      }
      next.products[name] = { floor_seq: floorSeq, installed_seq: installedSeq, manifest_hash };
    }
    await atomicWrite(statePath, JSON.stringify({ spec: STORE_SPEC, items: body.items, tips: body.tips || null, paused: body.paused === true }));
    await atomicWrite(floorPath, JSON.stringify(next));
  }

  host.readStore = () => lock(() => readStoreBody());
  host.writeStore = (store) => lock(() => commitStore(store));
  host.load = () => lock(async () => {
    const store = await readStoreBody();
    const item = store.items[host.product] ? structuredClone(store.items[host.product]) : initialState(host.product, 0);
    item.tips = store.tips || item.tips || null;
    if (store.paused === true) item.paused = true;
    delete item.recover_predecessor;
    const trusted = (await readFloorBody()).products[host.product];
    if (trusted && seq(trusted.floor_seq) != null && seq(item.floor_seq) != null && item.floor_seq < trusted.floor_seq) {
      throw fail("UPDATE-STATE", "State is behind the trusted floor. Nothing was reset.");
    }
    if (trusted && typeof trusted.manifest_hash === "string") {
      if (item.manifest_hash && item.manifest_hash !== trusted.manifest_hash) {
        throw fail("UPDATE-STATE", "State manifest hash does not match the trusted floor.");
      }
      if (!item.manifest_hash) item.manifest_hash = trusted.manifest_hash;
    }
    return item;
  });
  host.save = (state) => lock(async () => {
    if (state && state.unreadable === true) throw fail("UPDATE-STATE", "Refusing to persist an unreadable update state.");
    const store = await readStoreBody();
    store.tips = state && state.tips ? state.tips : store.tips;
    const { tips, _own_paused, recover_predecessor, ...rest } = state || {};
    void recover_predecessor;
    if (store.paused === true && rest.paused === true && _own_paused !== true) rest.paused = false;
    const trustedFloor = (await readFloorBody()).products[host.product];
    if (trustedFloor && typeof trustedFloor.manifest_hash === "string" && !rest.manifest_hash) {
      rest.manifest_hash = trustedFloor.manifest_hash;
    }
    store.items[host.product] = rest;
    const sha = rest.served_manifest && rest.served_manifest.manifest && rest.served_manifest.manifest.artifact && rest.served_manifest.manifest.artifact.sha256;
    if (rest.last_code === "UPDATE-OK" && sha && sha === host._stagedSha && host._stagedBytes instanceof Uint8Array) {
      host._servedBytes = host._stagedBytes;
    }
    await commitStore(store);
  });
  host.loadAll = () => lock(() => readStoreBody());
  host.saveAll = (all) => lock(() => commitStore(all || emptyStore()));
  host.writeReceipt = (row) => lock(() => writeFile(receiptPath, JSON.stringify(row) + "\n", { flag: "a" }));
  host.fetchRelease = async (slug) => {
      const name = typeof slug === "string" && slug ? slug : host.product;
      if (name !== "aziel-runtime") return { refused: true, code: C.noRelease };
      const fetchImpl = typeof host.fetchImpl === "function" ? host.fetchImpl : undefined;
      const offer = await fetchStableRelease(fetchImpl ? { fetchImpl } : {});
      if (offer && offer.artifactUrl) urls[name] = offer.artifactUrl;
      else delete urls[name];
      return offer ? { manifest: offer.manifest, signature: offer.signature } : null;
  };
  host.fetchArtifact = async (slugOrManifest, maybeManifest) => {
      const manifest = maybeManifest && typeof maybeManifest === "object"
        ? maybeManifest
        : (slugOrManifest && typeof slugOrManifest === "object" ? slugOrManifest : null);
      const name = typeof slugOrManifest === "string" ? slugOrManifest : (manifest && manifest.product) || host.product;
      const url = urls[name];
      if (process.env.AZIEL_HERMETIC === "1" && typeof host.fetchImpl !== "function") return null;
      const fetchFn = typeof host.fetchImpl === "function" ? host.fetchImpl : globalThis.fetch;
      if (!url || typeof fetchFn !== "function") return null;
      const res = await fetchFn(url, { headers: { "user-agent": "aziel-runtime" } });
      if (!res || res.ok !== true) return null;
      const limit = manifest && manifest.artifact && Number.isSafeInteger(manifest.artifact.size) ? manifest.artifact.size : null;
      if (limit == null) return null;
      const bounded = await readBoundedBody(res, limit);
      return bounded.ok ? bounded.bytes : null;
  };
  host.carrierPresent = async (id) => carrierPresentOnTrack2(host.track2, id);
  host.peerHello = async (carrier) => {
      const reply = await host._roundTrip(carrier, JSON.stringify({ v: 1, op: "update-hello", product: host.product }));
      if (!reply.ok) return { refused: true, code: reply.code || UPDATE_PEER_NO_ROUTE };
      return reply.body;
  };
  host.peerFetch = async (carrier, manifest) => {
      const sha = manifest && manifest.artifact && manifest.artifact.sha256;
      const reply = await host._roundTrip(carrier, JSON.stringify({ v: 1, op: "update-fetch", sha256: sha || null }));
      if (!reply.ok) return { refused: true, code: reply.code || UPDATE_PEER_NO_ROUTE };
      return bytesFromArtifactReply(reply.body);
  };
  host.answerUpdate = async (text) => {
      const state = await host.load();
      return answerUpdateMessage(state, host._servedBytes, text);
  };
  host._roundTrip = async (carrier, text) => {
      const track2 = host.track2;
      const session = sessionForCarrier(track2, carrier);
      if (!track2 || !session) return { ok: false, code: UPDATE_PEER_NO_ROUTE };
      const sent = await track2.send(session.session_id, text);
      if (!sent || sent.ok !== true || !sent.envelope) return { ok: false, code: UPDATE_PEER_NO_ROUTE };
      const delivered = await host._deliver(session, sent.envelope);
      if (!delivered || delivered.ok !== true || !delivered.update_reply) return { ok: false, code: (delivered && delivered.code) || UPDATE_PEER_NO_ROUTE };
      const opened = await track2.recv(delivered.update_reply);
      if (!opened || opened.ok !== true || typeof opened.plaintext !== "string") return { ok: false, code: UPDATE_PEER_NO_ROUTE };
      try { return { ok: true, body: JSON.parse(opened.plaintext) }; }
      catch { return { ok: false, code: UPDATE_PEER_NO_ROUTE }; }
  };
  host._deliver = async (session, envelope) => {
      if (typeof host.deliver === "function") return host.deliver(envelope);
      const peer = peerForSession(host.track2, session);
      const direct = peer && typeof peer.direct_url === "string" ? peer.direct_url : "";
      const fetchFn = globalThis.fetch;
      if (!direct || typeof fetchFn !== "function") return { ok: false, code: UPDATE_PEER_NO_ROUTE };
      let origin;
      try { origin = new URL(direct).origin; } catch { return { ok: false, code: UPDATE_PEER_NO_ROUTE }; }
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 5000);
      try {
        const res = await fetchFn(origin + "/v1/fed-mesh/peer", {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json", "user-agent": "aziel-runtime" },
          body: JSON.stringify(envelope),
          signal: ac.signal,
        });
        if (!res || res.ok !== true || typeof res.json !== "function") return { ok: false, code: UPDATE_PEER_NO_ROUTE };
        const body = await res.json().catch(() => null);
        if (!body || body.ok !== true || !body.update_reply) return { ok: false, code: UPDATE_PEER_NO_ROUTE };
        return { ok: true, update_reply: body.update_reply };
      } catch {
        return { ok: false, code: UPDATE_PEER_NO_ROUTE };
      } finally {
        clearTimeout(timer);
      }
  };
  host.stage = async (a, b, c) => {
      const bytes = a instanceof Uint8Array ? a : b;
      const manifest = a instanceof Uint8Array ? b : c;
      if (bytes instanceof Uint8Array) {
        host._stagedBytes = bytes;
        host._stagedSha = manifest && manifest.artifact ? manifest.artifact.sha256 : null;
      }
  };
  host.swap = async () => {};
  host.healthCheck = async () => false;
  host.rollback = async () => {};
  return host;
}
