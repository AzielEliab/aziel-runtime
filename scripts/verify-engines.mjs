/**
 * True engine runtime: digest stable, receipt chain verifies, proxy_fallback marked,
 * health / skill / runtime.json agree.
 */
import assert from "node:assert/strict";
import { PRODUCTS } from "../src/index.js";
import { RUNTIME_LAYER, RUNTIME_ROLE, RUNTIME_VERSION } from "../src/runtime-api.js";
import { computeDigests } from "./hash-engines.mjs";
import { ENGINE_DIGESTS, embeddedDigest, trueEngineSlugs } from "../src/engines/digest.js";
import { honestyFields } from "../src/engines/registry.js";
import { executeLocal } from "../src/engines/runner.js";
import { memorySessionNamespace } from "../src/session-do.js";
import { verifyChainStrict } from "../src/session-core.js";

const handler = (await import("../src/index.js")).default.fetch;
const origin = "https://aziel-runtime.example";
const OPERATOR = "engines-test-operator-token";
const env = {
  RUNTIME_TOKEN: OPERATOR,
  VIBELOCK: {
    fetch: async () =>
      new Response(JSON.stringify({ ok: true, mocked: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
  },
  AZOS: {
    fetch: async () =>
      new Response(JSON.stringify({ ok: true, mocked: true, proxied: "azos-session" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
  },
  AZIEL_CORPUS: {
    fetch: async () =>
      new Response(JSON.stringify({ ok: true, mocked: true, proxied: "aziel-corpus-transcribe" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
  },
};
env.SESSION = memorySessionNamespace(env);

/** Primary compute op + payload for every catalog Software slug. */
const PRIMARY = {
  vibelock: { op: "analyze", payload: { features: { rms: 0.1, zcr: 0.1, n_samples: 1000 } } },
  veillock: { op: "apps", payload: { app: "zoom" } },
  codelock: { op: "render", payload: { source: "print('hello')", mode: "normalize" } },
  godlock: { op: "score", payload: { text: "ABAD does not layer on phi." } },
  shadowlock: { op: "observe", payload: { jobs: [{ id: "a", status: "ok" }] } },
  temporallock: { op: "genesis", payload: { summary: "sky", evidence: "photo:./sky.jpg", confidence: 0.9 } },
  forgereceipts: { op: "receipt", payload: { summary: "filed locally" } },
  decisiongate: {
    op: "check",
    payload: {
      statement: "Release the catalog Worker this week after the OpenAPI review.",
      evidence: ["OpenAPI 3.1 combined spec."],
      impact_pos: ["One URL for GPT Actions."],
      impact_neg: ["A vague draft takes longer."],
      values: ["Clarity without force"],
      accountable: "Aziel Eliab",
    },
  },
  zsolver: { op: "patterns", payload: {} },
  azos: { op: "status", payload: {} },
  glossafilter: { op: "render", payload: { subject: "package", rel: "release", object: "filter", channel: "tooling" } },
  miragegrid: { op: "assign", payload: {} },
  staticclock: { op: "advise", payload: { geo: "United States" } },
  chronolock: { op: "advisory", payload: { geo: "United States" } },
  postking: { op: "new", payload: { difficulty: "steward", seed: 1 } },
  azclce: { op: "score", payload: { r: "login button blue", d: "login form submits", p: "login button submits" } },
  ark: { op: "sweep", payload: { text: "hello world" } },
  azai: { op: "lamb-check", payload: { text: "hello" } },
  spectrallock: { op: "modes", payload: {} },
  azbot: { op: "route", payload: { q: "score a login button triad" } },
  employeelock: {
    op: "append-preview",
    payload: { event: "process outcome recorded with no named owner", result: "row logged as format proof", owner_named: "", confidence: 0.7 },
  },
  foldlock: { op: "fold-preview", payload: { text: "the cat and the dog" } },
  whistlelock: { op: "canon-preview", payload: { summary: "sample drop", kind: "drop" } },
  trajectorylock: { op: "example", payload: {} },
  mialock: { op: "doe-match", payload: { mode: "doe_cold", name: "Christina Green", jurisdiction: "Illinois", age_band: "20-30", sex: "female" } },
  azieltether: { op: "verify", payload: {} },
  peacelock: { op: "open", payload: { scope: "silence", subject: "chamber-1" } },
  azmail: { op: "airlock_classify", payload: { text: "hello from the anonymous ring" } },
  azbrowser: { op: "ethical_search", payload: { q: "ethical web principles" } },
  aznet: { op: "pair_status", payload: {} },
  azhub: { op: "blank_key_status", payload: {} },
  azinterface: { op: "page_cycle_status", payload: {} },
  "aziel-corpus": { op: "search", payload: { q: "Florence" } },
  "4dmap": { op: "card_new", payload: { label: "inspect-1" } },
  azcoherence: {
    op: "coherence_check",
    payload: {
      r: "login button blue submit",
      d: "login form submits",
      p: "login button submits",
      alternate: { r: "login button blue submit", d: "login form submits", p: "login button submits" },
      evidence: ["posted R/D/P layers"],
      confidence: 0.6,
    },
  },
  embryolock: {
    op: "policy",
    payload: { digest: "fa2e7203bd3924170e94c62357e29764b925a82c2cf708807128bd096333250d" },
  },
  azchat: { op: "health", payload: {} },
  zkattest: { op: "commit", payload: { witness: "fixture-witness", salt: "ab".repeat(16) } },
  mmconsensus: {
    op: "tally",
    payload: {
      statement: "Ship the catalog Worker.",
      opinions: [
        { source: "a", verdict: "PASS", text: "OpenAPI review is done" },
        { source: "b", verdict: "PASS", text: "OpenAPI review finished" },
      ],
    },
  },
  toolbench: { op: "run_case", payload: { id: "fg-halluc" } },
  azvpn: { op: "describe", payload: {} },
  azconsequence: { op: "describe_domain", payload: {} },
  azcontinuum: { op: "verify_golden", payload: {} },
};

async function jsonReq(path, method, body) {
  const res = await handler(
    new Request(origin + path, {
      method,
      headers: { "content-type": "application/json", Authorization: "Bearer " + OPERATOR },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env,
  );
  return { status: res.status, data: await res.json() };
}

const computed = await computeDigests();
for (const slug of trueEngineSlugs()) {
  assert.equal(ENGINE_DIGESTS[slug], computed[slug], `${slug} digest matches file bytes`);
  assert.match(ENGINE_DIGESTS[slug], /^[a-f0-9]{64}$/);
}

const first = await executeLocal({ slug: "azclce", op: "score", payload: { r: "login button blue", d: "login form submits", p: "login button submits" }, ranIn: "aziel-runtime" });
const second = await executeLocal({ slug: "azclce", op: "score", payload: { r: "login button blue", d: "login form submits", p: "login button submits" }, ranIn: "aziel-runtime" });
assert.equal(first.mode, "local");
assert.equal(first.true_engine_runtime, true);
assert.equal(first.engine_digest, second.engine_digest);
assert.equal(first.engine_digest, embeddedDigest("azclce"));
assert.equal(first.ran_in, "aziel-runtime");
assert.equal(first.status, 200);
assert.equal(second.status, 200);

const foldA = await executeLocal({ slug: "foldlock", op: "fold-preview", payload: { text: "the cat and the dog" }, ranIn: "aziel-runtime" });
const foldB = await executeLocal({ slug: "foldlock", op: "fold-preview", payload: { text: "the cat and the dog" }, ranIn: "aziel-runtime" });
assert.equal(foldA.engine_digest, foldB.engine_digest);
assert.equal(foldA.engine_digest, embeddedDigest("foldlock"));
assert.equal(foldA.ran_in, "aziel-runtime");
const folded = JSON.parse(foldA.responseText);
assert.equal(folded.zip, false);
assert.ok(folded.b64);

const catalogSlugs = PRODUCTS.map((p) => p.slug).sort();
assert.deepEqual(trueEngineSlugs(), catalogSlugs);
assert.equal(catalogSlugs.length, 43);
for (const slug of catalogSlugs) {
  assert.ok(PRIMARY[slug], `${slug} has a primary-op fixture`);
  const local = await executeLocal({ slug, op: PRIMARY[slug].op, payload: PRIMARY[slug].payload, ranIn: "aziel-runtime" });
  assert.equal(local && local.unsupported, undefined, `${slug} primary op is local`);
  assert.equal(local.mode, "local", slug);
  assert.equal(local.true_engine_runtime, true, slug);
  assert.equal(local.ran_in, "aziel-runtime", slug);
  assert.equal(local.engine_digest, embeddedDigest(slug), slug);
  assert.match(local.engine_digest, /^[a-f0-9]{64}$/, slug);
  assert.equal(local.status, 200, `${slug} ${PRIMARY[slug].op} status`);
}

const opened = await jsonReq("/v1/session/open", "POST", {});
const id = opened.data.session.id;
await jsonReq(`/v1/session/${id}/policy`, "POST", { allow_slugs: ["*"] });

for (const slug of catalogSlugs) {
  const exec = await jsonReq(`/v1/session/${id}/exec`, "POST", { confirm: true, 
    slug,
    op: PRIMARY[slug].op,
    payload: PRIMARY[slug].payload,
  });
  assert.equal(exec.status, 200, `${slug} session exec`);
  assert.equal(exec.data.exec.mode, "local", slug);
  assert.equal(exec.data.exec.true_engine_runtime, true, slug);
  assert.equal(exec.data.exec.engine_digest, embeddedDigest(slug), slug);
  assert.equal(exec.data.exec.ran_in, "aziel-runtime", slug);
  assert.equal(exec.data.receipt.payload.result.engine_digest, embeddedDigest(slug), slug);
  assert.equal(exec.data.receipt.payload.result.ran_in, "aziel-runtime", slug);
  assert.equal(exec.data.receipt.payload.result.mode, "local", slug);
  assert.equal(exec.data.receipt.payload.result.true_engine_runtime, true, slug);
}

const exec1 = await jsonReq(`/v1/session/${id}/exec`, "POST", { confirm: true, 
  slug: "azclce",
  op: "score",
  payload: { r: "login button blue", d: "login form submits", p: "login button submits" },
});
assert.equal(exec1.status, 200);
assert.equal(exec1.data.exec.mode, "local");
assert.equal(exec1.data.exec.true_engine_runtime, true);
assert.equal(exec1.data.exec.engine_digest, embeddedDigest("azclce"));
assert.equal(exec1.data.exec.ran_in, "aziel-runtime");
assert.equal(exec1.data.receipt.payload.result.engine_digest, embeddedDigest("azclce"));
assert.equal(exec1.data.receipt.payload.result.ran_in, "aziel-runtime");
assert.equal(exec1.data.receipt.payload.result.mode, "local");
assert.equal(exec1.data.receipt.payload.result.true_engine_runtime, true);

const exec2 = await jsonReq(`/v1/session/${id}/exec`, "POST", { confirm: true, 
  slug: "azclce",
  op: "score",
  payload: { r: "login button blue", d: "login form submits", p: "login button submits" },
});
assert.equal(exec2.data.exec.engine_digest, exec1.data.exec.engine_digest);

const foldExec = await jsonReq(`/v1/session/${id}/exec`, "POST", { confirm: true, 
  slug: "foldlock",
  op: "fold-preview",
  payload: { text: "the cat and the dog sat on the mat and the man" },
});
assert.equal(foldExec.status, 200);
assert.equal(foldExec.data.exec.ran_in, "aziel-runtime");
assert.equal(foldExec.data.exec.engine_digest, embeddedDigest("foldlock"));

const azosSession = await executeLocal({ slug: "azos", op: "session", payload: {}, ranIn: "aziel-runtime" });
assert.equal(azosSession.unsupported, undefined);
assert.equal(azosSession.mode, "local");
assert.equal(azosSession.engine_digest, embeddedDigest("azos"));
const azosSessionBody = JSON.parse(azosSession.responseText);
assert.equal(azosSessionBody.ok, true);
assert.equal(azosSessionBody.remote_shell, false);
assert.match(azosSessionBody.session_id, /^azos_[a-f0-9]{32}$/);

const azosNative = await jsonReq(`/v1/session/${id}/exec`, "POST", { confirm: true, 
  slug: "azos",
  op: "session",
  payload: { note: "isolate ethics VFS" },
});
assert.equal(azosNative.status, 200);
assert.equal(azosNative.data.exec.mode, "local");
assert.equal(azosNative.data.exec.true_engine_runtime, true);
assert.equal(azosNative.data.exec.engine_digest, embeddedDigest("azos"));
assert.equal(azosNative.data.exec.ran_in, "aziel-runtime");

const corpusUnsupported = await executeLocal({ slug: "aziel-corpus", op: "transcribe", payload: {}, ranIn: "aziel-runtime" });
assert.equal(corpusUnsupported.unsupported, true);

const receipts = await jsonReq(`/v1/session/${id}/receipts`, "GET");
assert.equal(receipts.data.verified.ok, true);
const strict = await verifyChainStrict(receipts.data.receipts);
assert.equal(strict.ok, true);

const health = await jsonReq("/v1/health", "GET");
const manifest = await jsonReq("/v1/runtime.json", "GET");
const catalog = await jsonReq("/v1/catalog.json", "GET");
assert.equal(health.data.version, RUNTIME_VERSION);
assert.equal(manifest.data.version, RUNTIME_VERSION);
assert.equal(catalog.data.version, RUNTIME_VERSION);
assert.equal(health.data.role, RUNTIME_ROLE);
assert.equal(manifest.data.role, RUNTIME_ROLE);
assert.equal(catalog.data.role, RUNTIME_ROLE);
assert.equal(health.data.layer, RUNTIME_LAYER);
assert.equal(manifest.data.layer, RUNTIME_LAYER);
assert.deepEqual(health.data.true_engine_slugs, trueEngineSlugs());
assert.deepEqual(health.data.engine_slugs, trueEngineSlugs());
assert.deepEqual(manifest.data.true_engine_slugs, trueEngineSlugs());
assert.deepEqual(manifest.data.engine_slugs, trueEngineSlugs());
assert.equal(health.data.true_engine_runtime, true);
assert.deepEqual(health.data.true_engine_slugs, catalogSlugs);
assert.deepEqual(health.data.engine_slugs, catalogSlugs);
assert.deepEqual(health.data.proxy_fallback_slugs, []);
assert.equal(health.data.engines.foldlock.true_engine_runtime, true);
assert.equal(health.data.engines.vibelock.true_engine_runtime, true);
assert.equal(health.data.engines.vibelock.mode, "local");
for (const slug of catalogSlugs) {
  assert.equal(health.data.engines[slug].true_engine_runtime, true, `health ${slug}`);
  assert.match(health.data.engines[slug].engine_digest, /^[a-f0-9]{64}$/, `health ${slug} digest`);
}
assert.ok(!health.data.proxy_fallback_ops.azos);
assert.ok(health.data.proxy_fallback_ops["aziel-corpus"].includes("transcribe"));
assert.ok(!health.data.proxy_fallback_ops["aziel-corpus"].includes("jeeves"));
assert.ok(!health.data.proxy_fallback_ops["aziel-corpus"].includes("media-run"));
assert.ok(!health.data.proxy_fallback_ops["aziel-corpus"].includes("review"));
assert.ok(!health.data.proxy_fallback_ops["aziel-corpus"].includes("document-chain"));
assert.equal(health.data.proxy_is_not_exec, true);
assert.equal(manifest.data.hosted_azai_is_not_the_blend, true);

const azaiCheck = await executeLocal({ slug: "azai", op: "lamb-check", payload: { text: "hello" }, ranIn: "aziel-runtime" });
const azaiBody = JSON.parse(azaiCheck.responseText);
assert.equal(azaiBody.constitution, "Lamb Lens v1.0 — Service → Clarity → Peace");
assert.equal(azaiBody.service, "PASS");
assert.equal(azaiBody.clarity, "PASS");
assert.equal(azaiBody.peace, "PASS");
assert.match(azaiBody.limitation, /standalone local core/);
assert.match(azaiBody.limitation, /optional SLOT/);
assert.doesNotMatch(azaiBody.limitation, /Ollama base/i);
assert.doesNotMatch(azaiBody.limitation, /Live blend is Ollama/i);

const azaiModels = JSON.parse(
  (await executeLocal({ slug: "azai", op: "models", payload: {}, ranIn: "aziel-runtime" })).responseText,
);
const localModel = azaiModels.data.find((row) => row.id === "local");
const ollamaModel = azaiModels.data.find((row) => row.id === "ollama");
assert.match(localModel.note, /Standalone local core/);
assert.equal(ollamaModel.optional, true);
assert.equal(ollamaModel.slot, true);
assert.match(ollamaModel.note, /Optional SLOT/);
assert.doesNotMatch(ollamaModel.note, /Live Ollama/i);
assert.ok(azaiModels.data.findIndex((row) => row.id === "local") < azaiModels.data.findIndex((row) => row.id === "ollama"));

const azaiSkill = JSON.parse(
  (await executeLocal({ slug: "azai", op: "skill", payload: {}, ranIn: "aziel-runtime" })).responseText,
);
assert.match(azaiSkill.markdown, /Service → Clarity → Peace/);
assert.match(azaiSkill.markdown, /optional SLOT/);
assert.doesNotMatch(azaiSkill.markdown, /Live blend is Ollama/i);
assert.doesNotMatch(azaiSkill.markdown, /Ollama base/i);

const azaiDoctor = JSON.parse(
  (await executeLocal({ slug: "azai", op: "doctor", payload: {}, ranIn: "aziel-runtime" })).responseText,
);

assert.match(azaiDoctor.note, /optional SLOT/);
assert.doesNotMatch(azaiDoctor.note, /Live blend is Ollama/i);

const azaiGuide = JSON.parse(
  (await executeLocal({ slug: "azai", op: "guide", payload: { q: "Where is Florence?" }, ranIn: "aziel-runtime" })).responseText,
);
assert.equal(azaiGuide.ok, true);
assert.equal(azaiGuide.call, "learner_guide");
assert.equal(azaiGuide.product, "azai");
assert.equal(azaiGuide.blend, false);
assert.equal(azaiGuide.lamb_lens.join(","), "Service,Clarity,Peace");
assert.equal(typeof azaiGuide.answer, "string");
assert.ok(azaiGuide.answer.length > 0);
assert.equal(azaiGuide.software_count, 44);
assert.equal(azaiGuide.software_tab, false);
assert.equal(azaiGuide.invented, false);

const azaiGuideMissing = JSON.parse(
  (await executeLocal({ slug: "azai", op: "guide", payload: {}, ranIn: "aziel-runtime" })).responseText,
);
assert.equal(azaiGuideMissing.code, "IF-BAD-INPUT");


const skill = await (await handler(new Request(origin + "/v1/skill"), env)).text();
assert.match(skill, /1\.4\.0/);
assert.match(skill, /1\.3\.0/);
assert.match(skill, /1\.2\.0 = session-runtime/);
assert.match(skill, /engine_digest/);
assert.match(skill, /true-engine slugs/i);
assert.equal(honestyFields(PRODUCTS.map((p) => p.slug)).true_engine_slugs.join(","), trueEngineSlugs().join(","));

const gate = await executeLocal({
  slug: "decisiongate",
  op: "check",
  payload: {
    statement: "Release the catalog Worker this week after the OpenAPI review.",
    evidence: ["OpenAPI 3.1 combined spec."],
    impact_pos: ["One URL for GPT Actions."],
    impact_neg: ["A vague draft takes longer."],
    values: ["Clarity without force"],
    accountable: "Aziel Eliab",
  },
  ranIn: "aziel-runtime",
});
assert.equal(gate.true_engine_runtime, true);
assert.equal(gate.engine_digest, embeddedDigest("decisiongate"));
const gateBody = JSON.parse(gate.responseText);
assert.ok(Array.isArray(gateBody.lineage));

console.log(
  `ok engines ${RUNTIME_VERSION}: ${trueEngineSlugs().join(",")} digests stable, all ${catalogSlugs.length} primary ops local, per-op proxy_fallback marked, health/skill/runtime agree`,
);
