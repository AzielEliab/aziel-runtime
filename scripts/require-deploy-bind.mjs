#!/usr/bin/env node
/**
 * Refuse to continue a deploy unless the CI provenance record is bound.
 * Does not deploy. Does not sign. Author: Aziel Eliab.
 */
import { readFileSync } from "node:fs";

const path = process.argv[2];
if (!path) {
  console.error("usage: node scripts/require-deploy-bind.mjs provenance/bundle.json");
  process.exit(1);
}
const doc = JSON.parse(readFileSync(path, "utf8"));
const witness = doc && doc.deploy_witness;
if (!witness || witness.ok !== true || witness.status !== "bound" || witness.ci_source !== "ci-artifact" || !witness.ci_run_id || witness.signed !== false || witness.live !== false) {
  console.error("deploy provenance is not bound to an independent CI artifact");
  process.exit(1);
}
const selfRun = String(process.env.GITHUB_RUN_ID || "").trim();
if (selfRun && witness.ci_run_id === selfRun) {
  console.error("a measurement from this run is not an independent CI artifact");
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
