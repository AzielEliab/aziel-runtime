/**
 * AZRT-DEPLOY-PROVENANCE-1.0.
 * Bind a deployed git revision and wrangler bundle digest to the CI provenance record.
 * A GIT_SHA deploy var alone is not that bind. This module does not sign and does not deploy.
 * Cap-7 is not ICANN. Paid satellite stays HELD.
 * Author: Aziel Eliab.
 */
export const DEPLOY_PROVENANCE_SPEC = "AZRT-DEPLOY-PROVENANCE-1.0";
const GIT = /^[a-f0-9]{7,40}$/;
const HEX64 = /^[a-f0-9]{64}$/;

function gitSha(value) {
  const sha = String(value || "").trim().toLowerCase();
  return GIT.test(sha) ? sha : null;
}

function digest(value) {
  const hex = String(value || "").trim().toLowerCase();
  return HEX64.test(hex) ? hex : null;
}

/**
 * Witness/receipt record. `ok: true` only when the deployed measurement matches a CI
 * record that names its own run id and source `ci-artifact`. Copying the local
 * measurement into the CI side is not that record. A missing CI record is unbound
 * (`ok: null`), never a pass. A difference is a mismatch.
 * `signed` stays false: this compare does not verify a signature.
 * Production has no such CI record wired today, so a live compare stays unbound.
 */
export const BUNDLE_PROVENANCE_PRODUCER = "scripts/bundle-provenance.mjs";

export function bindDeployProvenance({ deployed = {}, ci = null, self_run_id = null, source_digest = null, manifest_digest = null } = {}) {
  const deployed_git_sha = gitSha(deployed && deployed.git_sha);
  const deployed_bundle_digest = digest(deployed && deployed.bundle_digest);
  const selfRun = typeof self_run_id === "string" ? self_run_id.trim() : "";
  const ciRun = ci && typeof ci.run_id === "string" ? ci.run_id.trim() : "";
  const sameRun = Boolean(selfRun && ciRun && selfRun === ciRun);
  const sameProducer = Boolean(ci && ci.producer === BUNDLE_PROVENANCE_PRODUCER);
  const independent = Boolean(ci && ci.source === "ci-artifact" && ciRun && !sameRun && !sameProducer);
  const ci_git_sha = independent ? gitSha(ci.git_sha) : null;
  const ci_bundle_digest = independent ? digest(ci.bundle_digest) : null;
  const ci_run_id = independent ? ciRun : null;
  const record = {
    spec: DEPLOY_PROVENANCE_SPEC,
    deployed_git_sha,
    deployed_bundle_digest,
    ci_git_sha,
    ci_bundle_digest,
    ci_run_id,
    ci_source: independent && ci_git_sha && ci_bundle_digest ? "ci-artifact" : null,
    source_digest: digest(source_digest),
    manifest_digest: digest(manifest_digest),
    signed: false,
    live: false,
    cap7_is_icann: false,
    paid_sat: "HELD",
  };
  if (!deployed_git_sha || !deployed_bundle_digest || !ci_git_sha || !ci_bundle_digest || !ci_run_id) {
    return {
      ...record,
      ok: null,
      status: "unbound",
      code: "DEPLOY-PROVENANCE-UNBOUND",
      reason: sameRun || sameProducer
        ? "A measurement from this run, or from scripts/bundle-provenance.mjs, is not an independent CI artifact."
        : "No independent CI provenance record. A local measurement, or a GIT_SHA var alone, is not that record.",
    };
  }
  const diffs = [];
  if (deployed_git_sha !== ci_git_sha) diffs.push({ field: "git_sha", deployed: deployed_git_sha, ci: ci_git_sha });
  if (deployed_bundle_digest !== ci_bundle_digest) diffs.push({ field: "bundle_digest", deployed: deployed_bundle_digest, ci: ci_bundle_digest });
  if (diffs.length) {
    return {
      ...record,
      ok: false,
      status: "mismatch",
      code: "DEPLOY-PROVENANCE-MISMATCH",
      diffs,
      reason: "Deployed revision or bundle digest does not match the CI provenance record.",
    };
  }
  return {
    ...record,
    ok: true,
    status: "bound",
    code: "DEPLOY-PROVENANCE-BOUND",
    note: "Deployed git sha and bundle digest match a CI artifact from a different run. A measurement produced by this run is not that record. This record is not a signature. Production does not supply that artifact today.",
  };
}
