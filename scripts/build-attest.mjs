#!/usr/bin/env node
/**
 * RIB-048 independent reproduction.
 *
 * Rebuilds two digests from this source revision. The manifest digest covers the
 * four manifest files. The artifact digest covers executable source under src/ and cli/,
 * plus glama.json, package.json, server.json, package-lock.json, wrangler.toml,
 * public/, and the bundled bearers qnm-node/bearers/radio.js and photon.js.
 * Installed node_modules bytes are not hashed. The lockfile is the dependency pin.
 * Other qnm-node files, scripts, docs, and fixtures are not in this digest.
 * The same files produce the same digest. Builder identity is GITHUB_WORKFLOW +
 * GITHUB_RUN_ID when both are set (the CI job), and is otherwise absent. GIT_SHA
 * and other deploy vars are not the builder. This script does not sign the attestation.
 * Not live. Cap-7 is not ICANN. Paid satellite stays HELD.
 * Author: Aziel Eliab.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { artifactDigestFromEntries, checkBuildAttest } from "../src/build-attest.js";
import { MANIFEST_FILES, executableSourceFiles, fileEntries } from "./executable-source.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function sourceRevision() {
  try {
    const sha = execSync("git rev-parse HEAD", { encoding: "utf8", cwd: root }).trim().toLowerCase();
    return /^[a-f0-9]{7,40}$/.test(sha) ? sha : null;
  } catch {
    return null;
  }
}

const manifestEntries = fileEntries(root, MANIFEST_FILES);
const artifactFiles = executableSourceFiles(root);
const artifactEntries = fileEntries(root, artifactFiles);
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const workflow = process.env.GITHUB_WORKFLOW || null;
const runId = process.env.GITHUB_RUN_ID || null;
const manifest_digest = await artifactDigestFromEntries(manifestEntries);
const artifact_digest = await artifactDigestFromEntries(artifactEntries);
const manifestAgain = await artifactDigestFromEntries(fileEntries(root, MANIFEST_FILES));
const artifactAgain = await artifactDigestFromEntries(fileEntries(root, executableSourceFiles(root)));
if (manifestAgain !== manifest_digest || artifactAgain !== artifact_digest) {
  console.error("reproduction digest was not stable");
  process.exit(1);
}
if (artifact_digest === manifest_digest) {
  console.error("artifact digest and manifest digest must stay distinct");
  process.exit(1);
}
if (!artifactFiles.includes("src/index.js")) {
  console.error("executable source digest does not cover src/index.js");
  process.exit(1);
}

const body = {
  spec: "AZRT-BUILD-ATTEST-1.0",
  live: false,
  signed: false,
  source_revision: sourceRevision(),
  build_environment: {
    lockfile_sha256: manifestEntries.find((e) => e.path === "package-lock.json").sha256,
    toolchain: {
      node: process.version,
      wrangler: (pkg.devDependencies && pkg.devDependencies.wrangler) || null,
    },
  },
  builder_identity: workflow && runId ? { workflow, run_id: runId } : null,
  builder_identity_source: workflow && runId ? "github-actions" : "absent",
  manifest_digest,
  manifest_kind: "source-manifest",
  manifest_files: [...MANIFEST_FILES],
  manifest_entries: manifestEntries,
  artifact_digest,
  artifact_kind: "executable-source",
  artifact_files: artifactFiles,
  artifact_entries: artifactEntries,
  cap7_is_icann: false,
  paid_sat: "HELD",
  note: "The artifact digest covers executable source under src/ and cli/, qnm-node/bearers/radio.js, qnm-node/bearers/photon.js, wrangler.toml, public/, glama.json, package.json, server.json, and package-lock.json. Installed node_modules bytes are not hashed. Other qnm-node files, scripts, docs, and fixtures are not covered. The manifest digest is the four-file manifest and is distinct. Not a signed attestation. Not live. Cap-7 is not ICANN. Paid satellite stays HELD.",
};

if (process.argv.includes("--emit")) {
  const file = join(root, "src/build-bundle-digest.js");
  writeFileSync(file, `/**
 * Digests emitted by scripts/build-attest.mjs --emit.
 * This file is not an input to either digest. Not a deploy var. Not a signature.
 * BUILD_BUNDLE_DIGEST is the four-file manifest. BUILD_SOURCE_DIGEST is executable source.
 * Author: Aziel Eliab.
 */
export const BUILD_MANIFEST_DIGEST = "${manifest_digest}";
export const BUILD_SOURCE_DIGEST = "${artifact_digest}";
export const BUILD_BUNDLE_DIGEST = BUILD_MANIFEST_DIGEST;
`);
  console.log(JSON.stringify({ ok: true, emitted: "src/build-bundle-digest.js", manifest_digest, artifact_digest, signed: false, live: false }));
} else if (process.argv.includes("--mismatch")) {
  const flipped = manifestEntries.map((e, i) => (i === 0 ? { ...e, sha256: "0".repeat(64) } : e));
  const flippedDigest = await artifactDigestFromEntries(flipped);
  const verdict = checkBuildAttest({
    runningDigest: flippedDigest,
    witnessed: {
      artifact_digest: manifest_digest,
      source_revision: body.source_revision,
      builder_identity: { workflow: "ci.yml", run_id: "1" },
    },
    deployVars: { GIT_SHA: "ignored", BUILDER_RUN_ID: "ignored" },
  });
  if (flippedDigest === manifest_digest || verdict.code !== "BUILD-ATTEST-MISMATCH" || verdict.view.builder_identity.run_id !== "1") {
    console.error("one-byte manifest change was not rejected");
    process.exit(1);
  }
  console.log(JSON.stringify({ ok: true, code: verdict.code, manifest_digest, artifact_digest, flipped_digest: flippedDigest, live: false, signed: false }));
} else {
  console.log(JSON.stringify(body, null, 2));
}
