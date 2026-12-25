/**
 * Local engine registry. A slug is a true engine only if a module here
 * runs the op inside this process (or a jail this process starts).
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { ENGINE_ARTIFACTS, embeddedDigest, isTrueEngineSlug, trueEngineSlugs } from "./digest.js";
import { FOLDLOCK_OPS, run as runFoldlock } from "./foldlock.js";
import { AZCLCE_OPS, run as runAzclce } from "./azclce.js";
import { DECISIONGATE_OPS, run as runDecisiongate } from "./decisiongate.js";
import { AZAI_OPS, run as runAzai } from "./azai.js";
import { ARK_OPS, run as runArk } from "./ark.js";
import { ZSOLVER_OPS, run as runZsolver } from "./zsolver.js";
import { VIBELOCK_OPS, run as runVibelock } from "./vibelock.js";
import { VEILLOCK_OPS, run as runVeillock } from "./veillock.js";
import { CODELOCK_OPS, run as runCodelock } from "./codelock.js";
import { GODLOCK_OPS, run as runGodlock } from "./godlock.js";
import { SHADOWLOCK_OPS, run as runShadowlock } from "./shadowlock.js";
import { TEMPORALLOCK_OPS, run as runTemporallock } from "./temporallock.js";
import { FORGERECEIPTS_OPS, run as runForgereceipts } from "./forgereceipts.js";
import { AZOS_OPS, run as runAzos } from "./azos.js";
import { GLOSSAFILTER_OPS, run as runGlossafilter } from "./glossafilter.js";
import { MIRAGEGRID_OPS, run as runMiragegrid } from "./miragegrid.js";
import { STATICCLOCK_OPS, run as runStaticclock } from "./staticclock.js";
import { CHRONOLOCK_OPS, run as runChronolock } from "./chronolock.js";
import { POSTKING_OPS, run as runPostking } from "./postking.js";
import { SPECTRALLOCK_OPS, run as runSpectrallock } from "./spectrallock.js";
import { AZBOT_OPS, run as runAzbot } from "./azbot.js";
import { EMPLOYEELOCK_OPS, run as runEmployeelock } from "./employeelock.js";
import { WHISTLELOCK_OPS, run as runWhistlelock } from "./whistlelock.js";
import { TRAJECTORYLOCK_OPS, run as runTrajectorylock } from "./trajectorylock.js";
import { MIALOCK_OPS, run as runMialock } from "./mialock.js";
import { AZIELTETHER_OPS, run as runAzieltether } from "./azieltether.js";
import { PEACELOCK_OPS, run as runPeacelock } from "./peacelock.js";
import { AZMAIL_OPS, run as runAzmail } from "./azmail.js";
import { AZBROWSER_OPS, run as runAzbrowser } from "./azbrowser.js";
import { AZNET_OPS, run as runAznet } from "./aznet.js";
import { AZHUB_OPS, run as runAzhub } from "./azhub.js";
import { AZINTERFACE_OPS, run as runAzinterface } from "./azinterface.js";
import { AZIEL_CORPUS_OPS, run as runAzielCorpus } from "./aziel-corpus.js";
import { FOURDMAP_OPS, run as runFourdmap } from "./4dmap.js";
import { AZCOHERENCE_OPS, run as runAzcoherence } from "./azcoherence.js";
import { EMBRYOLOCK_OPS, run as runEmbryolock } from "./embryolock.js";
import { AZCHAT_OPS, run as runAzchat } from "./azchat.js";
import { ZKATTEST_OPS, run as runZkattest } from "./zkattest.js";
import { MMCONSENSUS_OPS, run as runMmconsensus } from "./mmconsensus.js";
import { TOOLBENCH_OPS, run as runToolbench } from "./toolbench.js";
import { AZVPN_OPS, run as runAzvpn } from "./azvpn.js";
import { AZCONSEQUENCE_OPS, run as runAzconsequence } from "./azconsequence.js";
import { AZCONTINUUM_OPS, run as runAzcontinuum } from "./azcontinuum.js";

/** Ops that cannot run as pure JS here (bindings / media / live store). Per-op proxy_fallback. */
const PROXY_OPS = {
  azos: [],
  "aziel-corpus": ["transcribe", "ocr"],
  azai: [],
  spectrallock: [],
  vibelock: [],
};

export const ENGINE_RUNNERS = {
  vibelock: { ops: VIBELOCK_OPS, run: runVibelock, source: "ported VibeLock Worker scoring (features/PCM; no live mic)", module: "src/engines/vibelock.js" },
  veillock: { ops: VEILLOCK_OPS, run: runVeillock, source: "ported VeilLock Worker consent/apps/pulse (no camera inject)", module: "src/engines/veillock.js" },
  codelock: { ops: CODELOCK_OPS, run: runCodelock, source: "ported CodeLock Worker tokenizer + render", module: "src/engines/codelock.js" },
  godlock: { ops: GODLOCK_OPS, run: runGodlock, source: "ported GodLock Worker ABAD score/submit", module: "src/engines/godlock.js" },
  shadowlock: { ops: SHADOWLOCK_OPS, run: runShadowlock, source: "ported ShadowLock Worker observe/ethics", module: "src/engines/shadowlock.js" },
  temporallock: { ops: TEMPORALLOCK_OPS, run: runTemporallock, source: "ported TemporalLock Worker genesis/append/verify", module: "src/engines/temporallock.js" },
  forgereceipts: { ops: FORGERECEIPTS_OPS, run: runForgereceipts, source: "ported ForgeReceipts Worker receipt mint", module: "src/engines/forgereceipts.js" },
  decisiongate: { ops: DECISIONGATE_OPS, run: runDecisiongate, source: "ported DecisionGATE Worker gates (no separate engine.js upstream)", module: "src/engines/decisiongate.js" },
  zsolver: { ops: ZSOLVER_OPS, run: runZsolver, source: "vendored ZionPattern Solver Worker engine.js", module: "src/engines/zsolver.js" },
  azos: { ops: AZOS_OPS, run: runAzos, source: "ported AZ-OS status/principles/invite plus isolate ethics session VFS (public exec/shell/lattice refuse)", module: "src/engines/azos.js" },
  glossafilter: { ops: GLOSSAFILTER_OPS, run: runGlossafilter, source: "ported Glossa Filter Worker render + packs", module: "src/engines/glossafilter.js" },
  miragegrid: { ops: MIRAGEGRID_OPS, run: runMiragegrid, source: "ported MirageGrid Worker control-plane (not a hosted VPN hop)", module: "src/engines/miragegrid.js" },
  staticclock: { ops: STATICCLOCK_OPS, run: runStaticclock, source: "ported StaticClock Worker advise + gear-click + index-data", module: "src/engines/staticclock.js" },
  chronolock: { ops: CHRONOLOCK_OPS, run: runChronolock, source: "ported ChronoLock Worker advisory + index-data", module: "src/engines/chronolock.js" },
  postking: { ops: POSTKING_OPS, run: runPostking, source: "vendored Post-King Chess Worker engine.js", module: "src/engines/postking.js" },
  azclce: { ops: AZCLCE_OPS, run: runAzclce, source: "vendored az-clce Worker engine.js + triad.js", module: "src/engines/azclce.js" },
  ark: { ops: ARK_OPS, run: runArk, source: "vendored ARK Worker engine.js", module: "src/engines/ark.js" },
  azai: { ops: AZAI_OPS, run: runAzai, source: "vendored AZAI Worker Lamb engine.js", module: "src/engines/azai.js" },
  spectrallock: { ops: SPECTRALLOCK_OPS, run: runSpectrallock, source: "vendored SpectralLock 0.3.1 overlay.js (256px PNG preview; wheel paint separate from triad; pigment and restore-pigment are FragGate doors; unredact/recover/handwriting stay in the artifact)", module: "src/engines/spectrallock.js" },
  azbot: { ops: AZBOT_OPS, run: runAzbot, source: "AZBot skill router (not a model)", module: "src/engines/azbot.js" },
  employeelock: { ops: EMPLOYEELOCK_OPS, run: runEmployeelock, source: "ported EmployeeLock Worker append-preview / verify-canonical", module: "src/engines/employeelock.js" },
  foldlock: { ops: FOLDLOCK_OPS, run: runFoldlock, source: "vendored foldlock Worker codec.js", module: "src/engines/foldlock.js" },
  whistlelock: { ops: WHISTLELOCK_OPS, run: runWhistlelock, source: "ported WhistleLock Worker hash/canon preview", module: "src/engines/whistlelock.js" },
  trajectorylock: { ops: TRAJECTORYLOCK_OPS, run: runTrajectorylock, source: "vendored TrajectoryLock Worker engine.js", module: "src/engines/trajectorylock.js" },
  mialock: { ops: MIALOCK_OPS, run: runMialock, source: "vendored M.I.A.Lock doe-match + query renderer", module: "src/engines/mialock.js" },
  azieltether: { ops: AZIELTETHER_OPS, run: runAzieltether, source: "ported AzielTether Worker hash-chain (not a VPN)", module: "src/engines/azieltether.js" },
  peacelock: { ops: PEACELOCK_OPS, run: runPeacelock, source: "PeaceLock PL-WP-0.1 chosen silence / chosen inaction lattice (HARD_DUTY refuse; ABSENT invariants)", module: "src/engines/peacelock.js" },
  azmail: { ops: AZMAIL_OPS, run: runAzmail, source: "AZMail APP 1.0 airlock + user-key mailbox (scan LIVE-when-scanner-present; airgap present; external SMTP not end-to-end; not an MTA; FragGate only)", module: "src/engines/azmail.js" },
  azbrowser: { ops: AZBROWSER_OPS, run: runAzbrowser, source: "AZBrowser AZB-1.0 Lamb Lens ethical research browser (not Chromium; FragGate only; AZNet is separate software, same FragGate door)", module: "src/engines/azbrowser.js" },
  aznet: { ops: AZNET_OPS, run: runAznet, source: "AZNet AZN-WP-0.1 silent verification side-net (hash garden + memorial; never hosts payloads; AZBrowser pair required)", module: "src/engines/aznet.js" },
  azhub: { ops: AZHUB_OPS, run: runAzhub, source: "AZHub AIH-WP-1.0 Blank Key / neutral spatial container (not AZInterface; FragGate only; no auto-unlock)", module: "src/engines/azhub.js" },
  azinterface: { ops: AZINTERFACE_OPS, run: runAzinterface, source: "AZInterface AIH-WP-1.0 suite shell and custodial page cycles (package 0.1.0; local pipeline_arch/withdraw/scorch_local/pair_* stay off the public door; FragGate only)", module: "src/engines/azinterface.js" },
  "aziel-corpus": { ops: AZIEL_CORPUS_OPS, run: runAzielCorpus, source: "portable sample-MASTER search + isolate-safe review/score/verify/document-chain/jeeves (Whisper/OCR/media-run Workers-AI-gated)", module: "src/engines/aziel-corpus.js" },
  "4dmap": { ops: FOURDMAP_OPS, run: runFourdmap, source: "4DMap 4DM-WP-1.0 / 0.3.0 four-axis inspection frame T/Δ/Γ/Π (inspection frame after AZPIPE; library pin lattice; not an extra door; not a sequential gate)", module: "src/engines/4dmap.js" },
  azcoherence: { ops: AZCOHERENCE_OPS, run: runAzcoherence, source: "AZCoherence AZC-0.1 second-pass triad coherence reviewer (primary vs alternate; cite https://github.com/AzielEliab/AZCoherence; not AKM-TRIAD)", module: "src/engines/azcoherence.js" },
  embryolock: { ops: EMBRYOLOCK_OPS, run: runEmbryolock, source: "EmbryoLock Stealth+ v1.1 cite/policy (AzielEliab/EmbryoLock Open Source Code). Live health/skill/doctor/verify-hash/policy; wipe/unlock stay local-only", module: "src/engines/embryolock.js" },
  azchat: { ops: AZCHAT_OPS, run: runAzchat, source: "AZChat spendable handles + ephemeral rooms + agent bus (mesh default off; not SMTP; not AZMail)", module: "src/engines/azchat.js" },
  zkattest: { ops: ZKATTEST_OPS, run: runZkattest, source: "ZKAttest ZK-ATTEST-0.1 hash-commitment attest (not Groth16/SNARK; FragGate only)", module: "src/engines/zkattest.js" },
  mmconsensus: { ops: MMCONSENSUS_OPS, run: runMmconsensus, source: "MMConsensus MM-CONSENSUS-0.1 posted-opinion tally (adjacent to DecisionGATE; no live model calls)", module: "src/engines/mmconsensus.js" },
  toolbench: { ops: TOOLBENCH_OPS, run: runToolbench, source: "ToolBench TOOLBENCH-0.1 synthetic FragGate refuse playground (self-test ≠ third-party lab; not )", module: "src/engines/toolbench.js" },
  azvpn: { ops: AZVPN_OPS, run: runAzvpn, source: "AZVPN AZVPN-CONCENTRATOR-1.0 automatic HTTPS/WS concentrator (WireGuard/OpenVPN SLOT; FragGate only; auto_use true)", module: "src/engines/azvpn.js" },
  azconsequence: { ops: AZCONSEQUENCE_OPS, run: runAzconsequence, source: "AZConsequence AZC-1.0-draft bounded scenario scoring kernel (model-conditional, causal verdict ABSTAINED; hash-linked receipts; FragGate only)", module: "src/engines/azconsequence.js" },
  azcontinuum: { ops: AZCONTINUUM_OPS, run: runAzcontinuum, source: "AZContinuum v0.1 evidence-graph adapter (azc.event.v1 verify, native hash wrap, scope isolation, read-only 4DMap projection; FragGate only; not an execution door)", module: "src/engines/azcontinuum.js" },
};

export { ENGINE_ARTIFACTS, embeddedDigest, isTrueEngineSlug, trueEngineSlugs };

export function engineOps(slug) {
  const entry = ENGINE_RUNNERS[String(slug || "").toLowerCase()];
  return entry ? entry.ops.slice() : [];
}

export function engineRecord(slug) {
  const key = String(slug || "").toLowerCase();
  const entry = ENGINE_RUNNERS[key];
  if (!entry) {
    return {
      slug: key,
      true_engine_runtime: false,
      mode: "proxy_fallback",
      engine_digest: null,
    };
  }
  return {
    slug: key,
    true_engine_runtime: true,
    mode: "local",
    ops: entry.ops.slice(),
    proxy_fallback_ops: (PROXY_OPS[key] || []).slice(),
    artifact_files: (ENGINE_ARTIFACTS[key] || []).slice(),
    module: entry.module,
    engine_digest: embeddedDigest(key),
    source: entry.source,
    isolate: "Cloudflare Worker / Durable Object isolate is the jail. engine_digest is required.",
  };
}

export function engineMap(productSlugs) {
  const slugs = productSlugs && productSlugs.length ? productSlugs : trueEngineSlugs();
  const out = {};
  for (const slug of slugs) out[slug] = engineRecord(slug);
  return out;
}

export function honestyFields(productSlugs) {
  const all = productSlugs || [];
  const local = trueEngineSlugs();
  const fallback = all.filter((s) => !local.includes(s));
  const perOp = {};
  for (const [slug, ops] of Object.entries(PROXY_OPS)) {
    if (ops.length) perOp[slug] = ops.slice();
  }
  return {
    true_engine_runtime: local.length > 0,
    true_engine_slugs: local,
    engine_slugs: local,
    proxy_fallback_slugs: fallback,
    proxy_fallback_ops: perOp,
    proxy_is_not_exec: true,
    isolate_is_the_jail: true,
    named_fallback_inventory: {
      note: "Universal local execution is not complete. These named ops stay per-op proxy_fallback. Do not invent a silent unknown-tool fallback.",
      proxy_fallback_ops: perOp,
      refused: ["exec", "shell", "blend", "chat", "deanonymize", "smtp_send", "unknown-tool"],
    },
    isolate_note:
      "Cloudflare's Worker / Durable Object isolate is the jail for Worker-side engines. The receipt carries that engine's digest, not only an upstream HTTP status.",
    hosted_azai_is_not_the_blend: true,
    no_extra_sandbox_claimed: true,
    engines: engineMap(all.length ? all : local),
  };
}
