#!/usr/bin/env node
/**
 * AZContinuum in-runtime integration checks (slug "azcontinuum", FragGate only).
 *
 * - azc.event.v1 / azc.refusal.v1 verification
 * - standalone golden vector
 * - Runtime / 4DM-CARD native hash adapter (never rehashes native digests)
 * - scope isolation: private default, shared TARGET, public consent + zero private refs
 * - prototype-pollution and exact-key fail-closed checks
 * - read-only 4DMap projection
 * - stub refusals, MCP surface unchanged (37)
 * Runs offline. Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ENGINE_RUNNERS } from "../src/engines/registry.js";
import { LIVE_OPS, STUB_OPS, buildRegistry } from "../src/fraggate/registry.js";
import { GOLDEN } from "../src/engines/azcontinuum/golden.js";
import { canonicalize, sha256Hex } from "../src/session-core.js";
import { fourdmapCardDigest } from "../src/engines/azcontinuum/native.js";
import { PUBLIC_MCP_TOOLS } from "../src/fraggate/codes.js";
import { PRODUCTS } from "../src/index.js";

const run = ENGINE_RUNNERS.azcontinuum.run;
let checks = 0;
const ok = (cond, msg) => {
  checks += 1;
  assert.ok(cond, msg);
};

function honest(out, label) {
  ok(out && out.live === false, label + " carries live: false");
  ok(out && out.signed === false, label + " carries signed: false");
}

assert.deepEqual(LIVE_OPS.azcontinuum, [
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
assert.deepEqual(STUB_OPS.azcontinuum, [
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
checks += 2;

for (const op of ["health", "skill"]) honest(await run(op, {}), op);

const golden = await run("verify_golden", {});
ok(golden.ok === true, "verify_golden succeeds");
ok(golden.public_key === "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a", "golden public key");
ok(golden.node === "21fe31dfa154a261626bf854046fd2271b7bed4b6abe45aa58877ef47f9721b9", "golden node");
ok(golden.commitment === "b5e5d3ad4de07559a52bd561333a3e283403a6236373b9f122de5967ab4acdbf", "golden commitment");
ok(golden.event_id === "d36bbbd7fe1a1c6ef495c94b1f538ad3c044e9f0f12bf08d04ba24d78019761c", "golden event_id");
ok(golden.set_root === "184b198691597f0b02b104903364a9a3a360a2f0decebdd187e1d599dea5f10c", "golden set_root");
ok(golden.checkpoint_id === "509f26ec4a9f28a3b3dbcd91fcc4955f0a44980954ba29ce9ca9b0aa5b2ce04f", "golden checkpoint id");
ok(golden.signature_verified === true, "golden signature verified with pinned test key");
honest(golden, "verify_golden");

const ev = await run("verify_event", { event: GOLDEN.event, public_key: GOLDEN.public_key, trusted_keys: [GOLDEN.public_key] });
ok(ev.ok === true && ev.id === GOLDEN.event_id && ev.signature_verified === true, "verify_event accepts golden event");
honest(ev, "verify_event");

const unknownSchema = await run("verify_event", {
  event: { ...GOLDEN.event, core: { ...GOLDEN.event.core, schema: "azc.event.v0" } },
  public_key: GOLDEN.public_key,
});
ok(unknownSchema.ok === false && unknownSchema.schema === "azc.refusal.v1", "unknown schema refuses closed");
honest(unknownSchema, "unknown schema");

const unknownTool = await run("verify_event", {
  event: { ...GOLDEN.event, core: { ...GOLDEN.event.core, software: "not-a-tool" } },
  public_key: GOLDEN.public_key,
});
ok(unknownTool.ok === false, "unknown tool ID refuses");

const badKey = await run("verify_event", { event: GOLDEN.event, public_key: "00".repeat(32) });
ok(badKey.ok === false, "untrusted / mismatched key refuses");

const badSig = await run("verify_event", {
  event: { ...GOLDEN.event, sig: "11".repeat(64) },
  public_key: GOLDEN.public_key,
});
ok(badSig.ok === false, "invalid signature refuses");

const extra = await run("verify_event", { event: { ...GOLDEN.event, extra: true }, public_key: GOLDEN.public_key });
ok(extra.ok === false, "extra event key refuses");

const refusal = await run("verify_refusal", {
  receipt: { schema: "azc.refusal.v1", ok: false, refused: true, code: "SCHEMA_REFUSE", message: "unknown schema" },
});
ok(refusal.ok === true && refusal.schema === "azc.refusal.v1", "verify_refusal accepts exact refusal");
honest(refusal, "verify_refusal");
const badRefusal = await run("verify_refusal", {
  receipt: { schema: "azc.refusal.v1", ok: true, refused: true, code: "X", message: "no" },
});
ok(badRefusal.ok === false, "success-shaped refusal fails closed");

const priv = await run("scope_check", {});
ok(priv.ok === true && priv.scope === "private" && priv.default === true, "missing scope defaults to private");
const shared = await run("scope_check", { scope: "shared" });
ok(shared.ok === false && shared.code === "TARGET_SHARED", "shared scope refused as TARGET");
const pubNoConsent = await run("scope_check", {
  scope: "public",
  consent: false,
  projection: GOLDEN.event.core.projection,
});
ok(pubNoConsent.ok === false && pubNoConsent.code === "CONSENT_REFUSE", "public projection requires explicit consent");
const pubPrivateRefs = await run("scope_check", {
  scope: "public",
  consent: true,
  projection: GOLDEN.event.core.projection,
  private_refs: [GOLDEN.event_id],
});
ok(pubPrivateRefs.ok === false && pubPrivateRefs.code === "PRIVACY_REFUSE", "public projection refuses private refs");
const pubOk = await run("scope_check", {
  scope: "public",
  consent: true,
  projection: GOLDEN.event.core.projection,
  private_refs: [],
});
ok(pubOk.ok === true && pubOk.private_refs === 0, "public projection allowed with consent and zero private refs");

const preview = await run("preview_release", { projection: GOLDEN.event.core.projection });
ok(preview.ok === true && preview.writes === false && preview.preview.private_refs_exported === false, "preview writes nothing");
const previewLeak = await run("preview_release", { projection: GOLDEN.event.core.projection, private_event_id: GOLDEN.event_id });
ok(previewLeak.ok === false, "preview refuses private event ids");

const proj = await run("project_4dmap", { event: GOLDEN.event, public_key: GOLDEN.public_key });
ok(proj.ok === true && proj.read_only === true && proj.mutates_signed_inputs === false, "4DMap projection is read-only");
ok(proj.schema === "azc.4dmap.projection.v1" && proj.rows[0].event_id === GOLDEN.event_id, "4DMap projection cites golden event");
ok(proj.rows[0].country === "unknown" && proj.rows[0].year === "unknown", "unknown stays explicit");
honest(proj, "project_4dmap");

const runtimeReceipt = {
  kind: "aziel-runtime.receipt",
  version: "2.0.0-rc1",
  session_id: "sess_" + "ab".repeat(16),
  seq: 1,
  event: "open",
  author: "Aziel Eliab",
};
runtimeReceipt.hash = await sha256Hex(canonicalize(runtimeReceipt));
const nativeRt = await run("verify_native", { software: "aziel-runtime", receipt: runtimeReceipt });
ok(nativeRt.ok === true && nativeRt.native_digest === runtimeReceipt.hash && nativeRt.rehashed_as_azc === false, "Runtime native hash preserved");
ok(nativeRt.signed === false && nativeRt.hash_linked === true, "Runtime receipts stay hash-linked, not signed");
honest(nativeRt, "verify_native runtime");

const card = { delta: 1, gamma: 2, id: "card-1", note: "synthetic", pi: 3, prev: "0".repeat(64), src: "fixture", t: 4 };
card.h = await fourdmapCardDigest(card);
const nativeCard = await run("verify_native", { software: "4dmap", card });
ok(nativeCard.ok === true && nativeCard.native_digest === card.h && nativeCard.rehashed_as_azc === false, "4DM-CARD native hash preserved");

const wrap = await run("wrap_native", { software: "aziel-runtime", receipt: runtimeReceipt, salt_hex: GOLDEN.salt_hex });
ok(wrap.ok === true && wrap.scope === "private" && wrap.projection === null && wrap.persisted === false, "wrap_native stays private and writes nothing");
ok(wrap.native_digest_unchanged === runtimeReceipt.hash, "wrap keeps native digest unchanged");
const wrapKey = await run("wrap_native", { software: "aziel-runtime", receipt: runtimeReceipt, seed_hex: GOLDEN.salt_hex });
ok(wrapKey.ok === false && wrapKey.code === "KEY_REFUSE", "wrap_native refuses signing keys");

const unknownAdapter = await run("verify_native", { software: "unknown-tool", receipt: runtimeReceipt });
ok(unknownAdapter.ok === false, "unknown adapter refuses");

for (const op of STUB_OPS.azcontinuum) {
  const stub = await run(op, {});
  ok(stub.ok === false && stub.refused === true, op + " stub refuses closed");
  honest(stub, op + " stub");
}

const poll = await run("verify_event", JSON.parse('{"event":{"core":{"schema":"azc.event.v1"},"id":"' + GOLDEN.event_id + '","sig":"' + GOLDEN.sig + '"},"public_key":"' + GOLDEN.public_key + '","__proto__":{"x":1}}'));
ok(poll.ok === false, "prototype pollution key rejected");
const ctor = await run("scope_check", JSON.parse('{"scope":"private","constructor":{"x":1}}'));
ok(ctor.ok === false, "constructor key rejected");
const proto = await run("preview_release", JSON.parse('{"projection":{"class":"held","country":"unknown","domain":"INF","layer":"golden-vector","year":"unknown"},"prototype":1}'));
ok(proto.ok === false, "prototype key rejected");
const nonPlain = Object.create({ inherited: true });
nonPlain.event = GOLDEN.event;
nonPlain.public_key = GOLDEN.public_key;
const np = await run("verify_event", nonPlain);
ok(np.ok === false, "non-plain prototype rejected");

const snap = await run("verify_snapshot", {
  snapshot: {
    schema: "azc.snapshot.v1",
    scope: "public",
    events: [GOLDEN.event],
    root: GOLDEN.set_root,
    checkpoint: GOLDEN.checkpoint,
  },
  public_key: GOLDEN.public_key,
});
ok(snap.ok === true && snap.root === GOLDEN.set_root && snap.merkle === false, "golden snapshot verifies; set root is not a Merkle proof");

ok(PUBLIC_MCP_TOOLS.length === 37, "MCP surface stays at 37 tools");
ok(!PUBLIC_MCP_TOOLS.some((t) => String(t.name || t).includes("azcontinuum")), "no new azcontinuum MCP tool");

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const suite = pkg.scripts["test:suite"].split(" && ").map((x) => x.trim());
ok(suite[suite.length - 1] === "node scripts/verify-audit-gate.mjs", "verify-audit-gate.mjs stays last");
const mine = suite.indexOf("node scripts/verify-azcontinuum.mjs");
ok(mine >= 0 && mine < suite.length - 1, "verify-azcontinuum.mjs runs before verify-audit-gate.mjs");

{
  const { fraggateCall } = await import("../src/fraggate/door.js");
  const { memorySessionNamespace } = await import("../src/session-do.js");
  const handler = (await import("../src/index.js")).default.fetch;
  const env = { SESSION: memorySessionNamespace({}) };
  const REG = buildRegistry(PRODUCTS);
  const inject = (obj, key, raw) => JSON.parse(JSON.stringify(obj).replace(/^\{/, "{" + JSON.stringify(key) + ":" + raw + ","));
  const doorCode = (out) => [out && out.code, out && out.result && out.result.code, out && out.result && out.result.error].filter(Boolean).join("|");
  const doorRefused = (out) => out && out.ok === false && /CANON_FORBIDDEN_KEY|PROTO_REFUSE/.test(doorCode(out));

  const fgOk = await fraggateCall({ slug: "azcontinuum", op: "verify_golden", payload: {} }, REG, REG.bySlug, env);
  ok(fgOk.ok === true || (fgOk.result && fgOk.result.ok === true), "FragGate verify_golden runs through the single door");

  const wrapProto = inject({ event: GOLDEN.event, public_key: GOLDEN.public_key }, "__proto__", '{"x":1}');
  const fgA = await fraggateCall({ slug: "azcontinuum", op: "verify_event", payload: wrapProto }, REG, REG.bySlug, env);
  ok(doorRefused(fgA), "fraggateCall verify_event rejects wrapper __proto__ (got " + doorCode(fgA) + ")");

  const rawPost = async (text) => {
    const res = await handler(new Request("https://aziel-runtime.example/v1/fraggate/call", { method: "POST", headers: { "content-type": "application/json" }, body: text }), env);
    return { status: res.status, body: await res.json() };
  };
  const httpA = await rawPost('{"slug":"azcontinuum","op":"verify_event","__proto__":{"x":1},"payload":{"event":' + JSON.stringify(GOLDEN.event) + ',"public_key":"' + GOLDEN.public_key + '"}}');
  ok(doorRefused(httpA.body), "POST /v1/fraggate/call verify_event rejects top-level __proto__ (got " + doorCode(httpA.body) + ")");

  const stubDoor = await fraggateCall({ slug: "azcontinuum", op: "federation", payload: {} }, REG, REG.bySlug, env);
  ok(stubDoor.ok === false, "FragGate refuses federation stub");
}

console.log(`ok azcontinuum: ${checks} checks`);
