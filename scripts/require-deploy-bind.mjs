#!/usr/bin/env node
/**
 * Refuse unless the provenance file matched GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT,
 * GITHUB_WORKFLOW_REF, and GITHUB_SHA. Does not deploy. Does not verify a signature.
 * Author: Aziel Eliab.
 */
import { readFileSync } from "node:fs";

const path = process.argv[2];
if (!path) {
  console.error("usage: node scripts/require-deploy-bind.mjs provenance/bundle.json");
  process.exit(1);
}
const doc = JSON.parse(readFileSync(path, "utf8"));
const witness = doc && doc.deploy_witness;
if (!witness || witness.ok !== true || witness.code !== "DEPLOY-PROVENANCE-CI-MATCH" || witness.ci_source !== "actions-env" || witness.signed !== false || witness.live !== false) {
  console.error("deploy provenance has no matching Actions run");
  process.exit(1);
}
const expect = String(process.env.GITHUB_SHA || "").trim().toLowerCase();
if (expect && witness.ci_git_sha !== expect) {
  console.error("CI git sha does not match GITHUB_SHA");
  process.exit(1);
}
if (witness.deployed_git_sha !== witness.ci_git_sha || witness.deployed_bundle_digest !== witness.ci_bundle_digest) {
  console.error("deployed revision does not match the CI record");
  process.exit(1);
}
process.stdout.write(witness.ci_bundle_digest + "\n");
