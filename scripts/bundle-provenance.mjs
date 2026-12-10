#!/usr/bin/env node
/**
 * Hash a wrangler dry-run outdir. Writes provenance JSON (bundle sha256, git sha).
 * Does not deploy and does not read a secret.
 * Author: Aziel Eliab.
 */
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { join, relative } from "node:path";
import { BUILD_BUNDLE_DIGEST, BUILD_SOURCE_DIGEST } from "../src/build-meta.js";
import { BUNDLE_PROVENANCE_PRODUCER, actionsEnvFrom, bindDeployProvenance } from "../src/deploy-provenance.js";

const outdir = process.argv[2];
const dest = process.argv[3] || "provenance/bundle.json";
if (!outdir) {
  console.error("usage: node scripts/bundle-provenance.mjs <outdir> [provenance.json]");
  process.exit(1);
}

function filesUnder(dir, base = dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) out.push(...filesUnder(path, base));
    else out.push(relative(base, path).split("\\").join("/"));
  }
  return out;
}

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

const files = filesUnder(outdir).map((path) => {
  const bytes = readFileSync(join(outdir, path));
  return { path, sha256: sha256(bytes), bytes: bytes.length };
});
const bundle = sha256(files.map((f) => f.path + "\n" + f.sha256 + "\n").join(""));
let git_sha = null;
try {
  git_sha = execSync("git rev-parse HEAD", { encoding: "utf8" }).trim();
} catch {
  git_sha = process.env.GITHUB_SHA || null;
}
const ciFlag = process.argv.indexOf("--ci");
const ciPath = ciFlag >= 0 ? process.argv[ciFlag + 1] : "";
const { actions } = actionsEnvFrom(process.env);
let ci = null;
if (ciPath) {
  const doc = JSON.parse(readFileSync(ciPath, "utf8"));
  ci = {
    producer: doc.producer || null,
    run_id: doc.github_run_id,
    run_attempt: doc.github_run_attempt,
    workflow_ref: doc.github_workflow_ref,
    git_sha: doc.git_sha,
    bundle_digest: doc.bundle_sha256 || doc.bundle_digest,
  };
}
const deploy_witness = bindDeployProvenance({
  deployed: { git_sha, bundle_digest: bundle },
  ci,
  actions: ci ? actions : null,
  source_digest: BUILD_SOURCE_DIGEST,
  manifest_digest: BUILD_BUNDLE_DIGEST,
});
if (ci && deploy_witness.ok !== true) {
  console.error(JSON.stringify({ ok: false, code: deploy_witness.code, reason: deploy_witness.reason, missing: deploy_witness.missing || null, diffs: deploy_witness.diffs || null }));
  process.exit(1);
}
const body = {
  spec: "AZRT-BUNDLE-PROVENANCE-1.0",
  bundle_sha256: bundle,
  git_sha,
  github_run_id: actions.run_id || null,
  github_run_attempt: actions.run_attempt || null,
  github_workflow_ref: actions.workflow_ref || null,
  producer: BUNDLE_PROVENANCE_PRODUCER,
  outdir,
  files,
  deploy_witness,
  live: false,
  signed: false,
  cap7_is_icann: false,
  paid_sat: "HELD",
  note: "sha256 of a directory. This file is a local measurement from scripts/bundle-provenance.mjs. Passing it as --ci is refused. A CI attestation needs GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, GITHUB_WORKFLOW_REF, and GITHUB_SHA, and those values must match the artifact. Not a deploy. Not a signature.",
};
mkdirSync(dest.includes("/") ? dest.slice(0, dest.lastIndexOf("/")) : ".", { recursive: true });
writeFileSync(dest, JSON.stringify(body, null, 2) + "\n");
console.log(JSON.stringify({ ok: true, bundle_sha256: bundle, git_sha, files: files.length, dest }));
