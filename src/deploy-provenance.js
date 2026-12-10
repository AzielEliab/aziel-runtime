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
 * Witness/receipt record. `ok: true` only when both deployed fields match the CI record.
 * A missing side is unbound (`ok: null`), never a pass. A difference is a mismatch.
 * `signed` stays false: this compare does not verify a signature.
 */
export function bindDeployProvenance({ deployed = {}, ci = null, source_digest = null, manifest_digest = null } = {}) {
  const deployed_git_sha = gitSha(deployed && deployed.git_sha);
  const deployed_bundle_digest = digest(deployed && deployed.bundle_digest);
  const ci_git_sha = ci ? gitSha(ci.git_sha) : null;
  const ci_bundle_digest = ci ? digest(ci.bundle_digest) : null;
  const record = {
    spec: DEPLOY_PROVENANCE_SPEC,
    deployed_git_sha,
    deployed_bundle_digest,
    ci_git_sha,
    ci_bundle_digest,
    source_digest: digest(source_digest),
    manifest_digest: digest(manifest_digest),
    signed: false,
    live: false,
    cap7_is_icann: false,
    paid_sat: "HELD",
  };
  if (!deployed_git_sha || !deployed_bundle_digest || !ci_git_sha || !ci_bundle_digest) {
    return {
      ...record,
      ok: null,
      status: "unbound",
      code: "DEPLOY-PROVENANCE-UNBOUND",
      reason: "Deployed revision and bundle digest are not both bound to a CI provenance record. A GIT_SHA var alone is not that bind.",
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
    note: "Deployed git sha and bundle digest match the CI provenance record. This record is not a signature.",
  };
}
