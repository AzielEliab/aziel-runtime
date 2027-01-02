/** KERNEL-FIELD-1.0: `kernel` is a boolean (false: no OS kernel); the FragGate repo URL is `kernel_repo_url`. */
import assert from "node:assert/strict";
const { default: worker } = await import("../src/index.js");
const origin = "https://aziel-runtime.example";
const get = async (p) => (await worker.fetch(new Request(origin + p), {})).json();
let n = 0;
function walk(o, path, seen) {
  if (!o || typeof o !== "object") return;
  if (Object.prototype.hasOwnProperty.call(o, "kernel") && typeof o.kernel === "string" && /^https?:/.test(o.kernel)) seen.push(path + ".kernel");
  for (const [k, v] of Object.entries(o)) walk(v, path + "." + k, seen);
}
for (const p of ["/v1/fraggate/list", "/v1/fraggate", "/v1/software", "/v1/health", "/v1/runtime.json"]) {
  const body = await get(p);
  const urlKernels = [];
  walk(body, p, urlKernels);
  assert.deepEqual(urlKernels, [], "URL-valued kernel left at " + urlKernels.join(", "));
  n++;
}
const list = await get("/v1/fraggate/list");
assert.equal(list.kernel, false);
assert.equal(list.kernel_repo_url, "https://github.com/AzielEliab/fraggate");
// registry_digest moves with ENGINE_DIGESTS (engine wording changed in DOCS-WORDING-1.0)
// and with the memory op list (LATTICE-LEARN-1.0 added lattice-learn, additive)
// and with the mesh op list (AGENT-SUBNET-1.0 added agent-* mesh ops incl. agent-retire, additive; live_count stays 42)
// and with the ark op list (USER-SIGNIN-ARK-1.0 added account_open/append/recall/challenge/session, additive, default OFF; stubs stay 363)
// and with the 4dmap digest (CORPUS-INTAKE-SAFETY-1.0 media floor: news images hashed and dropped; counts unchanged).
// and with engine wording for QNM named flags (mesh_node_live, alt_internet_live, packet_path_live ON; radio PHY stays false; counts unchanged).
// and with the AZVPN artifact (isolate-inbox honesty: not the QNM packet path; counts unchanged).
// and with the 4dmap artifact (hermetic tests do not dial news or weather feeds; counts unchanged).
// and with the aznet skill line (tools/list is 37; fraggate_preview is the read-only dry run).
// and with the 4dmap digest and op list (4DM-LAYER-CONTRACT-1.0 port from AzielEliab/4dmap #15 added layers_catalog, layers_epoch, layer_validate, viewer_config, additive; counts unchanged).
// and with the 4dmap digest and op list (History Lock, Pattern Mesh, HA-01..HA-13, 4DM-RECEIPT-V1, 4DM-CROSS-LATTICE-V1; additive; counts unchanged).
// and with the AZConsequence in-runtime placement (adds slug azconsequence and 9 refused stub ops; stub_op_count 363 -> 372; FragGate registry live_count 42 -> 43; tools/list stays 37).
// and with the AZConsequence 8c35560a hardening parity (__proto__ splitCase, exact receipt key set, required pattern h, year 0000; counts unchanged).
// and with the 4dmap digest and op list (4DM-EXPANSION-1.0 added audit_engine HA-14..HA-23; additive; counts unchanged).
// and with the 4dmap digest (audit_engine strips FragGate persist_confirmed before expansion.js exact(); counts unchanged).
// and with the AZContinuum in-runtime placement (adds slug azcontinuum and 12 refused stub ops; stub_op_count 372 -> 384; FragGate registry live_count 43 -> 44; tools/list stays 37).
// and with the AZBrowser digest (unconfirmed ethical_search / lamb_lens_search skip persistent receipt writes; counts unchanged).
// and with the 4dmap digest and op list (AZNEWS-DAILY-1.0 added news_events_list, news_backfill_status, news_issues_list, news_daily_run, news_events_import; additive; counts unchanged).
// and with the memory op list (RIB-082 added consolidate, additive; tools/list stays 37).
assert.equal(list.registry_digest, "b1ab7c88f3a2e58fbb0522408752943ccdc4125dbebbafbf247cc9d4165b226b");
// and with the FragGate door prototype-pollution guard for azconsequence (aziel-runtime#429 Round 1 P2-1) and pattern-chain seq/empty/promotion checks (counts unchanged).
assert.equal(list.stub_op_count, 384);
assert.equal(list.live_count, 44);
n += 5;
console.log(`ok kernel field: ${n} checks`);
