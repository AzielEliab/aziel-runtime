/**
 * AZRT-DEPLOY-PROVENANCE-1.0.
 * Compare a directory measurement with an Actions environment.
 * A GIT_SHA deploy var alone is not a CI attestation. This module does not sign and does not deploy.
 * SEC-011 stays unbound in production: no Actions artifact is supplied there.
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
 * Compare a directory measurement to a CI artifact.
 * A match requires GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, GITHUB_WORKFLOW_REF, and GITHUB_SHA
 * in the Actions environment and the same four values on the artifact.
 * A file produced by scripts/bundle-provenance.mjs is a local measurement, not that artifact.
 * With no artifact, the result stays unbound. This does not verify a signature and does not deploy.
 * Production has no Actions artifact wired, so a live compare stays unbound.
 */
export const BUNDLE_PROVENANCE_PRODUCER = "scripts/bundle-provenance.mjs";
export const CI_ENV_FIELDS = Object.freeze([
  ["run_id", "GITHUB_RUN_ID"],
  ["run_attempt", "GITHUB_RUN_ATTEMPT"],
  ["workflow_ref", "GITHUB_WORKFLOW_REF"],
  ["git_sha", "GITHUB_SHA"],
]);

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function actionsEnvFrom(env = {}) {
  const actions = {
    run_id: text(env.GITHUB_RUN_ID),
    run_attempt: text(env.GITHUB_RUN_ATTEMPT),
    workflow_ref: text(env.GITHUB_WORKFLOW_REF),
    git_sha: text(env.GITHUB_SHA).toLowerCase(),
  };
  const missing = CI_ENV_FIELDS.filter(([key]) => !actions[key]).map(([, name]) => name);
  return { actions, missing };
}

export function bindDeployProvenance({ deployed = {}, ci = null, actions = null, source_digest = null, manifest_digest = null } = {}) {
  const deployed_git_sha = gitSha(deployed && deployed.git_sha);
  const deployed_bundle_digest = digest(deployed && deployed.bundle_digest);
  const record = {
    spec: DEPLOY_PROVENANCE_SPEC,
    deployed_git_sha,
    deployed_bundle_digest,
    ci_git_sha: null,
    ci_bundle_digest: null,
    ci_run_id: null,
    ci_run_attempt: null,
    ci_workflow_ref: null,
    ci_source: null,
    source_digest: digest(source_digest),
    manifest_digest: digest(manifest_digest),
    signed: false,
    live: false,
    cap7_is_icann: false,
    paid_sat: "HELD",
  };
  if (!ci) {
    return {
      ...record,
      ok: null,
      status: "unbound",
      code: "DEPLOY-PROVENANCE-UNBOUND",
      reason: "No CI artifact was supplied. A local measurement is not a CI attestation.",
    };
  }
  if (ci.producer === BUNDLE_PROVENANCE_PRODUCER) {
    return {
      ...record,
      ok: false,
      status: "refused",
      code: "DEPLOY-PROVENANCE-CI-SELF",
      reason: "A measurement written by scripts/bundle-provenance.mjs cannot be the CI artifact.",
    };
  }
  const missing = CI_ENV_FIELDS.filter(([key]) => !actions || !text(actions[key])).map(([, name]) => name);
  if (missing.length || !deployed_git_sha || !deployed_bundle_digest) {
    return {
      ...record,
      ok: false,
      status: "refused",
      code: "DEPLOY-PROVENANCE-CI-ENV",
      missing,
      reason: "GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, GITHUB_WORKFLOW_REF, and GITHUB_SHA must all be present.",
    };
  }
  const ci_git_sha = gitSha(ci.git_sha);
  const ci_bundle_digest = digest(ci.bundle_digest || ci.bundle_sha256);
  const ci_run_id = text(ci.run_id || ci.github_run_id);
  const ci_run_attempt = text(ci.run_attempt || ci.github_run_attempt);
  const ci_workflow_ref = text(ci.workflow_ref || ci.github_workflow_ref);
  const filled = { ...record, ci_git_sha, ci_bundle_digest, ci_run_id, ci_run_attempt, ci_workflow_ref };
  const diffs = [];
  if (ci_run_id !== actions.run_id) diffs.push({ field: "GITHUB_RUN_ID", actions: actions.run_id, artifact: ci_run_id || null });
  if (ci_run_attempt !== actions.run_attempt) diffs.push({ field: "GITHUB_RUN_ATTEMPT", actions: actions.run_attempt, artifact: ci_run_attempt || null });
  if (ci_workflow_ref !== actions.workflow_ref) diffs.push({ field: "GITHUB_WORKFLOW_REF", actions: actions.workflow_ref, artifact: ci_workflow_ref || null });
  if (ci_git_sha !== actions.git_sha || ci_git_sha !== deployed_git_sha) diffs.push({ field: "GITHUB_SHA", actions: actions.git_sha, artifact: ci_git_sha, measured: deployed_git_sha });
  if (!ci_bundle_digest || ci_bundle_digest !== deployed_bundle_digest) diffs.push({ field: "bundle_digest", actions: null, artifact: ci_bundle_digest, measured: deployed_bundle_digest });
  if (diffs.length) {
    return {
      ...filled,
      ok: false,
      status: "refused",
      code: "DEPLOY-PROVENANCE-CI-MISMATCH",
      diffs,
      reason: "The CI artifact does not match GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, GITHUB_WORKFLOW_REF, and GITHUB_SHA.",
    };
  }
  return {
    ...filled,
    ci_source: "actions-env",
    ok: true,
    status: "matched",
    code: "DEPLOY-PROVENANCE-CI-MATCH",
    note: "GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, GITHUB_WORKFLOW_REF, and GITHUB_SHA match the artifact, and the directory digest matches. This is not a signature. Production does not supply this environment, so a live compare stays unbound.",
  };
}
