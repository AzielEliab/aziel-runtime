/** AUTO-UPDATE-1.0 updater: off/paused/no-key refuse, apply, never downgrade, rollback on health fail, receipts chain. */
import assert from "node:assert/strict";
import { canonicalize, sha256Hex } from "../src/session-core.js";
import { initialState, checkOnline, pause, resume, updaterStatus } from "../src/auto-update/updater.js";
import { UPDATE_CODES as C } from "../src/auto-update/manifest.js";

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const b64u = (b) => Buffer.from(b).toString("base64url");
const kp = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
const pub = b64u(await crypto.subtle.exportKey("raw", kp.publicKey));
async function release(seq, body = "build-" + seq, channel = "stable", prev = null) {
  const bytes = new TextEncoder().encode(body);
  const manifest = { spec: "AZ-UPDATE-MANIFEST-1.0", product: "azos", version: "2.0." + seq, version_seq: seq, git_sha: "c".repeat(40), channel,
    artifact: { name: "azos.img", size: bytes.length, sha256: await sha256Hex(bytes) }, issued_at: "t", prev_manifest_hash: prev };
  const signature = b64u(await crypto.subtle.sign({ name: "Ed25519" }, kp.privateKey, new TextEncoder().encode(canonicalize(manifest))));
  return { manifest, signature, bytes };
}
function mkHost({ enabled = true, rel, healthy = true } = {}) {
  let state = initialState("azos", 0); let t = 0;
  const h = { enabled, nodeId: "node-A", receipts: [], active: "build-1", staged: null, prev: null,
    now: () => "2026-10-22T12:00:" + String(t++).padStart(2, "0") + "Z",
    load: async () => structuredClone(state), save: async (s) => { state = structuredClone(s); },
    fetchRelease: async () => h.rel && { manifest: h.rel.manifest, signature: h.rel.signature },
    fetchArtifact: async () => h.rel.bytes,
    stage: async (b) => { h.staged = new TextDecoder().decode(b); }, swap: async () => { h.prev = h.active; h.active = h.staged; },
    healthCheck: async () => healthy, rollback: async () => { h.active = h.prev; },
    writeReceipt: async (r) => { h.receipts.push(r); }, get state() { return state; } };
  h.rel = rel; return h;
}
const o = { publicKey: pub };
const r5 = await release(5);
ok((await checkOnline(mkHost({ rel: r5 }), {})).code === C.noKey, "pinned key does not vouch for azos (scoped) -> refuses");
ok((await checkOnline(mkHost({ enabled: false, rel: r5 }), o)).code === C.off, "flag off refuses");
let h = mkHost({ rel: r5 }); await pause(h);
ok((await checkOnline(h, o)).code === C.paused && h.active === "build-1", "paused refuses");
await resume(h);
let r = await checkOnline(h, o);
ok(r.ok && h.active === "build-5" && h.state.installed_seq === 5 && h.state.floor_seq === 5, "applies");
ok((await checkOnline(h, o)).code === C.downgrade, "same seq refused");
h.rel = await release(3); ok((await checkOnline(h, o)).code === C.downgrade && h.active === "build-5", "never downgrade");
const bad = await release(9, "build-9", "stable", h.state.manifest_hash); bad.bytes = new TextEncoder().encode("evil-9");
h.rel = bad; ok((await checkOnline(h, o)).code === C.hash && h.active === "build-5", "tampered bytes refused");
const sick = mkHost({ rel: await release(6), healthy: false });
r = await checkOnline(sick, o);
ok(r.code === C.health && r.row.outcome === "rolled_back" && sick.active === "build-1" && sick.state.floor_seq === 0, "rollback, floor unchanged");
const rcH = mkHost({ rel: await release(8, "build-8", "rc") });
r = await checkOnline(rcH, o);
ok(r.code === C.channel && r.code === "UPDATE-CHANNEL-REFUSED" && rcH.active === "build-1" && rcH.staged === null, "rc channel refused online, nothing staged");
ok(rcH.receipts.length === 1 && rcH.receipts[0].code === C.channel && rcH.receipts[0].outcome === "refused", "channel refusal receipted");
{ // pause pressed mid-apply: before stage, and after health but before commit
  const p1 = mkHost({ rel: await release(4) }); const f1 = p1.fetchArtifact; p1.fetchArtifact = async (m) => { await pause(p1); return f1(m); };
  r = await checkOnline(p1, o); ok(r.code === C.paused && p1.staged === null && p1.state.installed_seq === 0, "pause during fetch stops before stage");
  const p2 = mkHost({ rel: await release(4) }); p2.healthCheck = async () => { await pause(p2); return true; };
  r = await checkOnline(p2, o); ok(r.code === C.paused && p2.active === "build-1" && p2.state.installed_seq === 0 && p2.state.floor_seq === 0 && p2.state.paused, "pause before commit rolls back, floor unchanged");
  const p3 = mkHost({ rel: { ...(await release(4)) } }); p3.rel.manifest = { ...p3.rel.manifest, artifact: { ...p3.rel.manifest.artifact, name: "../../etc/x" } };
  r = await checkOnline(p3, o); ok(r.code === C.shape && p3.staged === null, "traversal name never reaches stage");
}
{ // rollback itself fails: receipt says rollback_failed, node stays paused, floor unchanged
  const rf = mkHost({ rel: await release(4), healthy: false }); rf.rollback = async () => { throw new Error("disk"); };
  r = await checkOnline(rf, o); ok(r.code === C.health && r.row.outcome === "rollback_failed" && rf.state.paused === true && rf.state.floor_seq === 0, "rollback_failed receipted, paused");
  ok((await checkOnline(rf, o)).code === C.paused, "stays paused after rollback_failed");
  const rp = mkHost({ rel: await release(4) }); rp.healthCheck = async () => { await pause(rp); return true; }; rp.rollback = async () => { throw new Error("x"); };
  r = await checkOnline(rp, o); ok(r.code === C.paused && r.row.outcome === "rollback_failed" && rp.state.paused, "late pause + failed rollback");
}
// receipts: every attempt receipted, primary chain links
const rows = h.receipts; ok(rows.length === 5, "one receipt per attempt");
for (let i = 1; i < rows.length; i++) ok(rows[i].lattice.primary_prev === rows[i - 1].lattice.primary, "primary links");
ok(new Set(rows.map((x) => x.lattice.primary)).size === rows.length, "no duplicate hashes");
ok(!JSON.stringify(rows).includes("node-A"), "raw node id never stored");
ok(updaterStatus(h.state, { enabled: true, publicKey: pub }).last_code === C.hash, "status");
console.log(`verify-auto-update-engine: ${n} checks ok`);
