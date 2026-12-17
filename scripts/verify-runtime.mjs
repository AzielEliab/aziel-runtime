/**
 * Guardrails for catalog + pull + proxy + session-runtime routes.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { PRODUCTS } from "../src/index.js";
import {
  RUNTIME_VERSION,
  RUNTIME_ROLE,
  VERSION_HISTORY,
  authoritySnapshot,
  resolveSlug,
  runtimeSkillMarkdown,
  runtimeManifest,
  bundleJson,
  pullRecord,
  fallbackSkillMarkdown,
} from "../src/runtime-api.js";
import { memorySessionNamespace } from "../src/session-do.js";
import { VERSION_HEADER, ROLE_HEADER } from "../src/production.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const handler = (await import("../src/index.js")).default.fetch;
const origin = "https://aziel-runtime.example";
const png = await readFile(join(root, "public/sigil.png"));

const OPERATOR = "runtime-test-operator-token";
const env = {
  RUNTIME_TOKEN: OPERATOR,
  SESSION: memorySessionNamespace({}),
  ASSETS: {
    fetch: async (request) => {
      const path = new URL(request.url).pathname;
      if (path === "/sigil.png") {
        return new Response(png, { status: 200, headers: { "Content-Type": "image/png" } });
      }
      return new Response("not found", { status: 404 });
    },
  },
};

async function get(path) {
  return handler(new Request(origin + path), env);
}

assert.equal(resolveSlug("foldlock", Object.fromEntries(PRODUCTS.map((p) => [p.slug, p]))), "foldlock");
assert.equal(resolveSlug("az-clce", Object.fromEntries(PRODUCTS.map((p) => [p.slug, p]))), "azclce");
assert.equal(resolveSlug("aziel-digital-library", Object.fromEntries(PRODUCTS.map((p) => [p.slug, p]))), "aziel-corpus");
assert.equal(resolveSlug("missing", Object.fromEntries(PRODUCTS.map((p) => [p.slug, p]))), null);

const skill = await get("/v1/skill");
assert.equal(skill.status, 200);
assert.match(skill.headers.get("content-type") || "", /markdown|text\/plain/);
const skillText = await skill.text();
assert.match(skillText, /Aziel Runtime/);
assert.match(skillText, /catalog \+ pull \+ proxy/);
assert.match(skillText, /1\.6\.3/);
assert.match(skillText, /1\.6\.2/);
assert.match(skillText, /1\.6\.1/);
assert.match(skillText, /1\.6\.0/);
assert.match(skillText, /1\.5\.0/);
assert.match(skillText, /Compatible AI clients/);
assert.match(skillText, /Claude \(Anthropic Desktop \/ custom tools\)/);
assert.match(skillText, /Cursor \(MCP\)/);
assert.match(skillText, /Glama \(Install Server \/ MCP\)/);
assert.match(skillText, /\[Try on Glama\]\(https:\/\/glama\.ai\/mcp\/servers\/AzielEliab\/aziel-runtime\)/);
assert.match(skillText, /Microsoft Copilot \/ Bing/);
assert.match(skillText, /Google Gemini \/ Vertex AI/);
assert.match(skillText, /Apple Intelligence \/ Applebot surfaces/);
assert.match(skillText, /Amazon Q \/ Amazonbot tooling/);
assert.match(skillText, /DuckAssist \/ DuckDuckGo AI/);
assert.match(skillText, /plus other MCP\/OpenAPI-capable assistants/);
assert.doesNotMatch(skillText, /How Grok \/ ChatGPT \/ Venice pull \+ call/);
assert.doesNotMatch(skillText, /Grok\/ChatGPT\/Venice Actions that \*\*exec\*\*/);
assert.match(skillText, /1\.4\.1/);
assert.match(skillText, /1\.4\.0/);
assert.match(skillText, /1\.3\.0/);
assert.match(skillText, /Dual surface/);
assert.match(skillText, /How an agent uses this like software/);
assert.match(skillText, /fraggate_call/);
assert.match(skillText, /Public FragGate call stays open/);
assert.match(skillText, /1\.7\.4/);
assert.match(skillText, /1\.7\.3/);
assert.match(skillText, /count_note/);
assert.match(skillText, /domains\.software_count/);
assert.match(skillText, /library-default-off/);
assert.match(skillText, /FEATURE-STATE-2026-09-10/);
assert.match(skillText, /intentional-OFF vs gaps/);
assert.match(skillText, /REMAIN-OFF-BY-DESIGN-2026-09-10/);
assert.match(skillText, /constitutional OFF set/);
assert.match(skillText, /AZL-DONATE-1\.0/);
assert.match(skillText, /live-with-local-destructive-boundary/);
assert.doesNotMatch(skillText, /EmbryoLock is STUB at FEATURE-STATE ingest/);
assert.doesNotMatch(skillText, /runtime_run` \/ `fraggate_call` require/);
assert.match(skillText, /runtime_run/);
assert.match(skillText, /advanced\/internal/);
assert.match(skillText, /One door/);
assert.match(skillText, /fraggate/);
assert.match(skillText, /\/v1\/ready/);
assert.match(skillText, /\/v1\/uses/);
assert.match(skillText, /engine_digest/);
assert.match(skillText, /open → policy → exec/);
assert.match(skillText, /\/v1\/runtime\.json/);
assert.match(skillText, /\/v1\/bundle/);
assert.match(skillText, /\/v1\/pull\/\{slug\}/);
assert.match(skillText, /\/p\/\{slug\}\/\{op\}/);
assert.match(skillText, /Mozilla\/5\.0/);
assert.match(skillText, /Everblooming/);
assert.match(skillText, /## Designs/);
assert.match(skillText, /docs\/designs/);
assert.match(skillText, /SEC-FEAT-1\.0/);
assert.match(skillText, /QNS-CD-1\.0/);
assert.match(skillText, /not Softwares-tab products/);
assert.doesNotMatch(skillText, /10\.5281\/zenodo\.XXXX/);

const manifestRes = await get("/v1/runtime.json");
assert.equal(manifestRes.status, 200);
const manifest = await manifestRes.json();
assert.equal(manifest.ok, true);
assert.equal(manifest.role, "engine-runtime");
assert.equal(manifest.proxy_is_not_exec, true);
assert.ok(Array.isArray(manifest.true_engine_slugs));
const catalogSlugs = PRODUCTS.map((p) => p.slug).sort();
assert.deepEqual(manifest.true_engine_slugs, catalogSlugs);
assert.deepEqual(manifest.engine_slugs, catalogSlugs);
assert.deepEqual(manifest.proxy_fallback_slugs, []);
assert.ok(manifest.true_engine_slugs.includes("foldlock"));
assert.ok(manifest.true_engine_slugs.includes("vibelock"));
assert.equal(manifest.engines.foldlock.true_engine_runtime, true);
assert.equal(manifest.engines.vibelock.true_engine_runtime, true);
assert.equal(manifest.engines.vibelock.mode, "local");
assert.match(manifest.engines.vibelock.engine_digest, /^[a-f0-9]{64}$/);
for (const slug of catalogSlugs) {
  assert.equal(manifest.engines[slug].true_engine_runtime, true, `${slug} is a true engine`);
  assert.equal(manifest.engines[slug].mode, "local", `${slug} mode`);
  assert.match(manifest.engines[slug].engine_digest, /^[a-f0-9]{64}$/, `${slug} digest`);
}
assert.ok(!manifest.proxy_fallback_ops.azos);
assert.ok(manifest.proxy_fallback_ops["aziel-corpus"].includes("transcribe"));
assert.ok(!manifest.proxy_fallback_ops["aziel-corpus"].includes("jeeves"));
assert.ok(!manifest.proxy_fallback_ops["aziel-corpus"].includes("media-run"));
assert.ok(!manifest.proxy_fallback_ops["aziel-corpus"].includes("review"));
assert.equal(manifest.author, "Aziel Eliab");
assert.equal(manifest.identity, "Aziel Eliab");
assert.equal(manifest.version, RUNTIME_VERSION);
assert.equal(manifest.product_count, PRODUCTS.length);
assert.equal(manifest.door, "fraggate");
assert.equal(manifest.host, `${origin}/`);
assert.equal(manifest.primary_host, "https://glama.ai/mcp/servers/AzielEliab/aziel-runtime");
assert.equal(manifest.homepage, "https://glama.ai/mcp/servers/AzielEliab/aziel-runtime");
assert.equal(manifest.library_mirror, "https://www.azielcorpuslibrary.net/runtime");
assert.equal(manifest.library_front_door, undefined);
assert.match(manifest.registry_digest, /^[a-f0-9]{64}$/);
assert.equal(manifest.registry_digest, manifest.fraggate.registry_digest);
assert.ok(manifest.endpoints.pull.includes("/v1/pull/{slug}"));
assert.ok(manifest.endpoints.invoke.includes("/p/{slug}/{op}"));
assert.ok(manifest.endpoints.cite.includes("/cite.json"));
assert.ok(manifest.endpoints.software.includes("/v1/software"));
assert.ok(manifest.endpoints.update_check.includes("/v1/update/check"));
assert.ok(manifest.endpoints.uses.includes("/v1/uses"));
assert.ok(manifest.endpoints.stats_rollups.includes("/v1/stats-rollups"));
assert.ok(manifest.uses.includes("/v1/uses"));
assert.equal(manifest.doi, null);
assert.ok(manifest.authoritySnapshot);
assert.equal(manifest.authoritySnapshot.version, RUNTIME_VERSION);
assert.equal(manifest.authoritySnapshot.role, RUNTIME_ROLE);
assert.deepEqual(manifest.authoritySnapshot, authoritySnapshot());
assert.ok(Array.isArray(manifest.version_history));
assert.deepEqual(manifest.version_history, VERSION_HISTORY);
assert.equal(manifest.honest, undefined);
assert.ok(!Object.prototype.hasOwnProperty.call(manifest, "honest"));
assert.equal(manifestRes.headers.get(VERSION_HEADER), RUNTIME_VERSION);
assert.equal(manifestRes.headers.get(ROLE_HEADER), RUNTIME_ROLE);
assert.match(manifestRes.headers.get("Cache-Control") || "", /no-store/);
assert.match(manifestRes.headers.get("CDN-Cache-Control") || "", /no-store/);

const bundleRes = await get("/v1/bundle");
assert.equal(bundleRes.status, 200);
const bundle = await bundleRes.json();
assert.equal(bundle.role, "engine-runtime");
assert.equal(bundle.products.length, PRODUCTS.length);
const fold = bundle.products.find((p) => p.slug === "foldlock");
assert.ok(fold.skill_url.endsWith("/v1/pull/foldlock/skill"));
assert.ok(fold.invoke_prefix.endsWith("/p/foldlock"));

const pullAll = await get("/v1/pull?all=1");
assert.equal(pullAll.status, 200);
const pullAllBody = await pullAll.json();
assert.equal(pullAllBody.products.length, PRODUCTS.length);

const pullRes = await get("/v1/pull/foldlock");
assert.equal(pullRes.status, 200);
const pull = await pullRes.json();
assert.equal(pull.slug, "foldlock");
assert.equal(pull.name, "FoldLock");
assert.ok(pull.skill_url.endsWith("/v1/pull/foldlock/skill"));
assert.ok(pull.download.includes("/download"));
assert.ok(pull.install.endsWith("/install.sh"));
assert.match(pull.install_sh, /install\.sh/);
assert.doesNotMatch(pull.install_sh, /\|\s*bash/);
assert.ok(pull.install_inspect && pull.install_inspect.url.endsWith("/install.sh"));
assert.equal(pull.install_inspect.steps.length, 3);
assert.ok(Array.isArray(pull.ops));
assert.ok(pull.aliases.invoke_prefix.endsWith("/p/foldlock"));
assert.ok(pull.aliases.slugs.includes("foldlock"));
assert.ok(typeof pull.skill === "string" && pull.skill.length > 20);

const aliasPull = await get("/v1/pull/az-clce");
assert.equal(aliasPull.status, 200);
const aliasBody = await aliasPull.json();
assert.equal(aliasBody.slug, "azclce");

const unknown = await get("/v1/pull/not-a-product");
assert.equal(unknown.status, 404);

const pullSkill = await get("/v1/pull/foldlock/skill");
assert.equal(pullSkill.status, 200);
const pullSkillText = await pullSkill.text();
assert.match(pullSkillText, /FoldLock|# FoldLock|fold/);

const healthRes = await get("/v1/health");
assert.equal(healthRes.status, 200);
assert.equal(healthRes.headers.get(VERSION_HEADER), RUNTIME_VERSION);
assert.equal(healthRes.headers.get(ROLE_HEADER), RUNTIME_ROLE);
assert.match(healthRes.headers.get("Cache-Control") || "", /no-store/);
const health = await healthRes.json();
assert.equal(health.role, "engine-runtime");
assert.equal(health.version, RUNTIME_VERSION);
assert.equal(health.ready, "/v1/ready");
assert.equal(health.uses, "/v1/uses");
assert.equal(health.primary_host, "https://glama.ai/mcp/servers/AzielEliab/aziel-runtime");
assert.equal(health.homepage, "https://glama.ai/mcp/servers/AzielEliab/aziel-runtime");
assert.equal(health.host, `${origin}/`);
assert.equal(health.library_mirror, "https://www.azielcorpuslibrary.net/runtime");
assert.equal(health.library_front_door, undefined);
assert.equal(health.stats, "/v1/stats");
assert.equal(health.stats_rollups, "/v1/stats-rollups");
assert.equal(health.uses_total, undefined);
assert.ok(health.authoritySnapshot);
assert.equal(health.authoritySnapshot.version, RUNTIME_VERSION);
assert.ok(!Object.prototype.hasOwnProperty.call(health, "honest"));

const readyRes = await get("/v1/ready");
assert.equal(readyRes.status, 200);
const ready = await readyRes.json();
assert.equal(ready.ok, true);
assert.equal(ready.version, health.version);
assert.equal(ready.role, health.role);
assert.equal(ready.session_binding, true);

for (const path of ["/v1/health", "/v1/ready", "/v1/runtime.json", "/v1/runtime", "/v1/skill"]) {
  const head = await handler(new Request(origin + path, { method: "HEAD" }), env);
  assert.equal(head.status, 200, `HEAD ${path}`);
  assert.equal(head.headers.get(VERSION_HEADER), RUNTIME_VERSION, `HEAD ${path} version`);
  assert.equal(head.headers.get(ROLE_HEADER), RUNTIME_ROLE, `HEAD ${path} role`);
  const text = await head.text();
  assert.equal(text, "");
}
assert.deepEqual(health.true_engine_slugs, manifest.true_engine_slugs);
assert.deepEqual(health.engine_slugs, health.true_engine_slugs);
assert.deepEqual(manifest.engine_slugs, manifest.true_engine_slugs);
assert.ok(health.true_engine_runtime === true);
assert.ok(manifest.true_engine_runtime === true);
assert.equal(health.session, "/v1/session/open");
assert.equal(health.skill, "/v1/skill");
assert.equal(health.bundle, "/v1/bundle");
assert.ok(health.products.includes("mialock"));

const home = await get("/");
assert.equal(home.status, 200);
const homeHtml = await home.text();
assert.match(homeHtml, /Aziel Runtime/);
assert.match(homeHtml, /node-meshed orchestration suite of MCP-connected software/);
assert.match(homeHtml, /pull/);
assert.match(homeHtml, /invoke/);
assert.match(homeHtml, /class="brandrow"/);
assert.match(homeHtml, /Rose-star — Aziel Eliab/);
assert.match(homeHtml, /src="\/sigil\.png"/);
assert.doesNotMatch(homeHtml, /everbloom/i);
assert.match(homeHtml, /\/v1\/skill/);
assert.match(homeHtml, /\/v1\/runtime\.json/);
assert.match(homeHtml, /M\.I\.A\.Lock/);
assert.match(homeHtml, /Aziel Elroi Eliab/);
assert.match(homeHtml, /og:image/);
assert.match(homeHtml, /application\/ld\+json/);

const sigil = await get("/sigil.png");
assert.equal(sigil.status, 200);
assert.match(sigil.headers.get("content-type") || "", /png/);
assert.equal(sigil.headers.get("X-Aziel-Sigil"), "Everblooming");

const llms = await (await get("/llms.txt")).text();
assert.match(llms, /Role: engine-runtime/);
assert.match(llms, /1\.1\.0 was catalog\+proxy/);
assert.match(llms, /1\.6\.0/);
assert.match(llms, /1\.5\.0/);
assert.match(llms, /1\.4\.1/);
assert.match(llms, /1\.4\.0/);
assert.match(llms, /1\.3\.0/);
assert.match(llms, /\/v1\/bundle/);
assert.match(llms, /\/v1\/uses/);
assert.match(llms, /Aziel Runtime/);
assert.match(llms, /Aziel Digital Library/);
assert.match(llms, /Aziel Elroi Eliab/);

const openapi = await (await get("/openapi.json")).json();
assert.equal(openapi.info.title, "Aziel Runtime");
assert.equal(openapi.info.version, RUNTIME_VERSION);
assert.ok(openapi.paths["/v1/skill"]);
assert.ok(openapi.paths["/v1/runtime.json"]);
assert.ok(openapi.paths["/v1/ready"]);
assert.ok(openapi.paths["/v1/session/open"]);
assert.ok(openapi.paths["/v1/session/{id}/exec"]);
assert.ok(openapi.paths["/v1/bundle"]);
assert.ok(openapi.paths["/v1/pull/{slug}"]);
assert.ok(openapi.paths["/v1/fraggate"]);
assert.ok(openapi.paths["/v1/fraggate/call"]);
assert.ok(openapi.paths["/mcp"], "OpenAPI lists POST /mcp");
assert.ok(openapi.paths["/mcp"].post);
assert.ok(openapi.paths["/.well-known/mcp/server-card.json"]?.get, "OpenAPI lists server-card");
assert.ok(openapi.paths["/.well-known/oauth-protected-resource"]?.get, "OpenAPI lists oauth-protected-resource");
assert.ok(openapi.paths["/v1/uses"]);
assert.ok(openapi.paths["/v1/stats"]);
assert.ok(openapi.paths["/v1/stats-rollups"]);
assert.ok(openapi.paths["/p/foldlock/fold-preview"], "OpenAPI documents catalog proxy paths");
assert.match(openapi.paths["/p/foldlock/fold-preview"].post.description, /PROXY path only/);
assert.equal(openapi.paths["/p/azmail/smtp_send"], undefined);
assert.equal(openapi.paths["/p/azmail/deanonymize"], undefined);

const mcpInit = await handler(
  new Request(origin + "/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
  }),
  env,
);
const mcpBody = await mcpInit.json();
assert.match(mcpBody.result.instructions, /in-process engines/);
assert.match(mcpBody.result.instructions, /not exec/);
assert.match(mcpBody.result.instructions, /engine_digest/);
assert.match(mcpBody.result.instructions, /fraggate_call/);
assert.match(mcpBody.result.instructions, /runtime_run/);
assert.match(mcpBody.result.instructions, /display\.title/);
assert.match(mcpBody.result.instructions, /advanced\/internal/);
assert.match(mcpBody.result.instructions, /1\.6\.0/);
assert.match(mcpBody.result.instructions, /1\.6\.2 is superseded heritage/);
assert.match(mcpBody.result.instructions, new RegExp(`Current MCP serverInfo\\.version: ${RUNTIME_VERSION.replaceAll(".", "\\.")}`));
assert.equal(mcpBody.result.serverInfo.version, RUNTIME_VERSION);
assert.equal(mcpBody.result.serverInfo.name, "aziel-runtime");
assert.equal(mcpBody.result.serverInfo.title, "Aziel Runtime");
assert.match(mcpBody.result.serverInfo.description, /2\.0\.0-rc1/);

const mcpList = await handler(
  new Request(origin + "/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
  }),
  env,
);
const mcpListBody = await mcpList.json();
const toolObjs = mcpListBody.result.tools;
const tools = toolObjs.map((t) => t.name);
const byName = Object.fromEntries(toolObjs.map((t) => [t.name, t]));
assert.ok(tools.includes("runtime_skill"));
assert.ok(tools.includes("runtime_run"));
assert.ok(tools.includes("runtime_manifest"));
assert.ok(tools.includes("runtime_bundle"));
assert.ok(tools.includes("Softwares"));
assert.ok(!tools.includes("runtime_software"));
assert.equal(tools.length, 37);
assert.ok(tools.includes("runtime_pull"));
assert.ok(tools.includes("runtime_session_open"));
assert.ok(tools.includes("runtime_session_exec"));
assert.ok(tools.includes("fraggate_list"));
assert.ok(tools.includes("fraggate_call"));
assert.ok(tools.includes("decisiongate_check"));
assert.ok(tools.includes("library_lookup"));
assert.ok(!tools.includes("godlock_submit"));
assert.ok(!tools.includes("foldlock_fold-preview"));
assert.ok(tools.length <= 40, `tools/list ${tools.length} > 40`);
assert.ok(tools.includes("memory_recall"));
assert.ok(tools.includes("memory_observe"));
assert.ok(tools.includes("memory_calibrate"));
assert.ok(tools.includes("mesh_status"));
assert.ok(tools.includes("chainlock_append"));
assert.ok(tools.includes("chainlock_seal"));
assert.ok(tools.includes("mesh_join"));
assert.ok(tools.includes("mesh_nodes"));
assert.match(byName.runtime_run.description, /\[advanced\/internal\]/);
assert.match(byName.fraggate_call.description, /CallEnvelope|DecisionGATE|fraggate/i);
assert.match(byName.runtime_session_open.description, /\[advanced\/internal\]/);
assert.match(byName.runtime_session_exec.description, /\[advanced\/internal\]/);
assert.match(byName.runtime_manifest.description, /\[advanced\/internal\]/);
assert.match(byName.runtime_skill.description, /one door|discover|refuse|like software/i);

async function mcpCall(name, args) {
  const res = await handler(
    new Request(origin + "/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", Authorization: "Bearer " + OPERATOR },
      body: JSON.stringify({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name, arguments: args } }),
    }),
    env,
  );
  return res.json();
}

const foldCall = await mcpCall("fraggate_call", {
  slug: "foldlock",
  op: "fold-preview",
  payload: { text: "the cat and the dog" },
  confirm: true,
});
assert.equal(foldCall.result.isError, false);
assert.ok(foldCall.result.structuredContent);
assert.ok(foldCall.result.structuredContent.display);
assert.equal(foldCall.result.structuredContent.display.action, "Run aziel runtime");
assert.match(foldCall.result.structuredContent.display.title, /Fold/);
assert.equal(foldCall.result.structuredContent.display.image, undefined);
assert.ok(foldCall.result.structuredContent.result);
assert.match(foldCall.result.content[0].text, /Run aziel runtime/);
assert.match(foldCall.result.content[0].text, /FoldLock|the cat|FragGate/i);
assert.equal(foldCall.result.content.some((part) => part.type === "image"), false);

const runCall = await mcpCall("runtime_run", {
  slug: "azclce",
  op: "score",
  payload: { r: "login button blue", d: "login form submits", p: "login button submits" },
  confirm: true,
});
assert.equal(runCall.result.isError, false);
assert.ok(runCall.result.structuredContent.display.title);
assert.ok(runCall.result.structuredContent.result);
assert.ok(runCall.result.structuredContent.receipt);
assert.match(runCall.result.structuredContent.session_id || "", /^sess_/);

const sitemap = await (await get("/sitemap.xml")).text();
assert.match(sitemap, /\/v1\/skill/);
assert.match(sitemap, /\/v1\/runtime\.json/);
assert.match(sitemap, /\/v1\/ready/);
assert.match(sitemap, /\/v1\/bundle/);
assert.match(sitemap, /\/v1\/pull\/foldlock\/skill/);
assert.match(sitemap, /\/sitemap-index\.xml/);

const sitemapIndex = await (await get("/sitemap-index.xml")).text();
assert.match(sitemapIndex, /<sitemapindex /);
assert.match(sitemapIndex, /azielcorpuslibrary\.net\/sitemap\.xml/);
assert.match(sitemapIndex, /godlock\.uk\/sitemap\.xml/);
assert.match(sitemapIndex, /hedidntjump\.com\/sitemap\.xml/);

const miss = await (await get("/no-such-route")).json();
assert.match(miss.hint, /\/v1\/skill/);

const localSkill = runtimeSkillMarkdown(origin, PRODUCTS);
assert.match(localSkill, /ChatGPT/);
assert.match(localSkill, /Claude \(Anthropic Desktop \/ custom tools\)/);
assert.match(localSkill, /Cursor \(MCP\)/);
assert.match(localSkill, /Cohere/);
assert.doesNotMatch(localSkill, /How Grok \/ ChatGPT \/ Venice/);
const localManifest = runtimeManifest(origin, PRODUCTS);
assert.ok(localManifest.compatible_ai_clients.includes("Claude (Anthropic Desktop / custom tools)"));
assert.match(localManifest.crawler_allow, /GPTBot\/ChatGPT/);
assert.match(localManifest.crawler_allow, /Baiduspider\*/);
assert.equal(localManifest.product_count, PRODUCTS.length);
const localBundle = bundleJson(origin, PRODUCTS);
assert.equal(localBundle.products.length, PRODUCTS.length);
const rec = pullRecord(PRODUCTS[0], origin, fallbackSkillMarkdown(PRODUCTS[0], origin));
assert.equal(rec.ok, true);
assert.ok(rec.skill);

console.log(`ok runtime ${RUNTIME_VERSION}: skill, runtime.json, bundle, pull, ${PRODUCTS.length} products, sigil, MCP`);
