/**
 * Repair register: SEC-001, SEC-004, SEC-011, SEC-012, SEC-023, SEC-024, SEC-025, SEC-026.
 * Not live. Not a signature. Cap-7 is not ICANN. Paid satellite stays HELD.
 * Author: Aziel Eliab.
 */
import assert from "node:assert/strict";
import { execFileSync, execSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { webcrypto } from "node:crypto";
import { artifactDigestFromEntries, buildAttestHead } from "../src/build-attest.js";
import { BUILD_BUNDLE_DIGEST, BUILD_SOURCE_DIGEST } from "../src/build-meta.js";
import { buildCompatibilityMatrix, checkCompatibility, checkSchemaPin, schemaDescriptors } from "../src/compatibility.js";
import { bindDeployProvenance } from "../src/deploy-provenance.js";
import { MANIFEST_SPEC, UPDATE_CODES as C, manifestHash, predecessorContinuity, verifyManifest } from "../src/auto-update/manifest.js";
import { canonicalize } from "../src/session-core.js";
import {
  ARTIFACT_BYTE_CAP,
  FLOOR_NAME,
  STATE_NAME,
  createNodeUpdateHost,
  readBoundedBody,
} from "../src/auto-update/node-host.js";
import { initialState } from "../src/auto-update/updater.js";
import { executableSourceFiles } from "./executable-source.mjs";

let n = 0;
const ok = (cond, message) => { assert.ok(cond, message); n++; };
const root = new URL("..", import.meta.url).pathname;
const attestEnv = { ...process.env };
delete attestEnv.GITHUB_WORKFLOW;
delete attestEnv.GITHUB_RUN_ID;

// SEC-001: executable source changes the artifact digest. The four-file manifest stays distinct.
{
  const body = JSON.parse(execSync("node scripts/build-attest.mjs", { encoding: "utf8", env: attestEnv, cwd: root }));
  const files = executableSourceFiles(root);
  assert.deepEqual(body.artifact_files, files);
  ok(files.includes("src/index.js"), "src/index.js is outside the artifact digest");
  for (const rel of ["glama.json", "package.json", "package-lock.json", "server.json", "wrangler.toml", "public/sigil.png", "qnm-node/bearers/radio.js", "qnm-node/bearers/photon.js"]) {
    ok(files.includes(rel), rel + " is outside the artifact digest");
  }
  const { sha256File } = await import("./executable-source.mjs");
  for (const rel of ["qnm-node/bearers/radio.js", "qnm-node/bearers/photon.js"]) {
    const entry = body.artifact_entries.find((row) => row.path === rel);
    assert.equal(entry.sha256, sha256File(root, rel), rel);
    const flippedBearer = body.artifact_entries.map((row) => row.path === rel ? { ...row, sha256: "0".repeat(64) } : row);
    assert.notEqual(await artifactDigestFromEntries(flippedBearer), body.artifact_digest, rel);
  }
  assert.match(body.note, /qnm-node\/bearers\/radio\.js/);
  assert.match(body.note, /qnm-node\/bearers\/photon\.js/);
  n += 2;
  ok(!files.includes("src/build-bundle-digest.js"), "emitted digest file is an input");
  ok(!files.includes("node_modules"), "node_modules bytes are hashed; the lockfile is the pin");
  ok(!body.manifest_files.includes("src/index.js"), "index.js must not be part of the manifest digest");
  assert.deepEqual(body.manifest_files, ["package.json", "package-lock.json", "src/build-attest.js", "src/build-meta.js"]);
  assert.equal(await artifactDigestFromEntries(body.artifact_entries), body.artifact_digest);
  assert.equal(await artifactDigestFromEntries(body.manifest_entries), body.manifest_digest);
  assert.equal(body.artifact_digest, BUILD_SOURCE_DIGEST);
  assert.equal(body.manifest_digest, BUILD_BUNDLE_DIGEST);
  assert.notEqual(body.artifact_digest, body.manifest_digest);
  const flipped = body.artifact_entries.map((entry) => entry.path === "src/index.js" ? { ...entry, sha256: "0".repeat(64) } : entry);
  assert.notEqual(await artifactDigestFromEntries(flipped), body.artifact_digest);
  assert.equal(await artifactDigestFromEntries(body.manifest_entries), body.manifest_digest);
  for (const rel of files) {
    const one = body.artifact_entries.map((entry) => entry.path === rel ? { ...entry, sha256: "0".repeat(64) } : entry);
    assert.notEqual(await artifactDigestFromEntries(one), body.artifact_digest, rel);
  }
  ok(body.signed === false && body.live === false && body.cap7_is_icann === false && body.paid_sat === "HELD", "attest flags");
  n++;
}

// SEC-004: compatibility matrix pins exact contract artifact hashes and schema descriptors.
{
  const snap = JSON.parse(readFileSync(new URL("../contract/lockstep.json", import.meta.url), "utf8"));
  const matrix = await buildCompatibilityMatrix(snap);
  const published = JSON.parse(readFileSync(new URL("../contract/compatibility.json", import.meta.url), "utf8"));
  assert.deepEqual(published, matrix);
  assert.equal(published.schemas["AZ-LOCKSTEP-1.0"].pin, snap.contract_sha256);
  assert.equal(published.products["aziel-runtime"].contract_sha256, snap.contract_sha256);
  assert.equal(published.products.azinterface.tokens_sha256, snap.tokens_sha256);
  assert.equal(published.products.azos.css_sha256, snap.css_sha256);
  const observed = (product) => ({ product, ...published.products[product] });
  for (const product of ["aziel-runtime", "azinterface", "azos"]) {
    assert.equal(checkCompatibility(published, observed(product)).code, "COMPAT-OK", product);
  }
  const drifted = observed("azos");
  drifted.contract_sha256 = "f".repeat(64);
  assert.equal(checkCompatibility(published, drifted).code, "COMPAT-HASH");
  const wrongSchema = observed("azinterface");
  wrongSchema.contract_schema = "AZ-LOCKSTEP-9.9";
  assert.equal(checkCompatibility(published, wrongSchema).code, "COMPAT-HASH");
  assert.equal(checkCompatibility(published, { product: "trades-runtime" }).code, "COMPAT-NOT-LOCKSTEP");
  assert.equal(published.products["trades-runtime"].contract_sha256, null);
  const descriptors = schemaDescriptors();
  assert.equal((await checkSchemaPin(published.schemas[MANIFEST_SPEC], descriptors[MANIFEST_SPEC])).ok, true);
  const mutated = { ...descriptors[MANIFEST_SPEC], keys: [...descriptors[MANIFEST_SPEC].keys, "extra"] };
  assert.equal((await checkSchemaPin(published.schemas[MANIFEST_SPEC], mutated)).ok, false);
  ok(published.live === false && published.signed === false && published.cap7_is_icann === false && published.paid_sat === "HELD", "compat flags");
  n++;
}

// SEC-011: a measurement is not a CI record. Missing or mismatched CI provenance is refused.
{
  const sha = "a".repeat(40);
  const other = "b".repeat(40);
  const bundle = "c".repeat(64);
  const otherBundle = "d".repeat(64);
  const workflowRef = "AzielEliab/aziel-runtime/.github/workflows/test.yml@refs/heads/main";
  const actions = { run_id: "17", run_attempt: "1", workflow_ref: workflowRef, git_sha: sha };
  const ciRecord = (patch = {}) => ({
    run_id: "17",
    run_attempt: "1",
    workflow_ref: workflowRef,
    git_sha: sha,
    bundle_digest: bundle,
    ...patch,
  });
  const copied = bindDeployProvenance({
    deployed: { git_sha: sha, bundle_digest: bundle },
    ci: null,
  });
  assert.equal(copied.ok, null);
  assert.equal(copied.code, "DEPLOY-PROVENANCE-UNBOUND");
  const held = bindDeployProvenance({
    deployed: { git_sha: sha, bundle_digest: bundle },
    ci: ciRecord(),
    actions,
    source_digest: BUILD_SOURCE_DIGEST,
    manifest_digest: BUILD_BUNDLE_DIGEST,
  });
  assert.equal(held.ok, false);
  assert.equal(held.code, "DEPLOY-PROVENANCE-UNVERIFIED");
  assert.equal(held.status, "held");
  assert.equal(held.signed, false);
  assert.equal(held.live, false);
  assert.notEqual(held.source_digest, held.manifest_digest);
  const runIdOnly = bindDeployProvenance({
    deployed: { git_sha: sha, bundle_digest: bundle },
    ci: ciRecord({ run_id: "18" }),
    actions,
  });
  assert.equal(runIdOnly.code, "DEPLOY-PROVENANCE-CI-MISMATCH");
  assert.equal(runIdOnly.diffs[0].field, "GITHUB_RUN_ID");
  const workflowOnly = bindDeployProvenance({
    deployed: { git_sha: sha, bundle_digest: bundle },
    ci: ciRecord({ workflow_ref: workflowRef + "-other" }),
    actions,
  });
  assert.equal(workflowOnly.code, "DEPLOY-PROVENANCE-CI-MISMATCH");
  assert.equal(workflowOnly.diffs[0].field, "GITHUB_WORKFLOW_REF");
  const shaEnvOnly = bindDeployProvenance({
    deployed: { git_sha: sha, bundle_digest: bundle },
    ci: ciRecord(),
    actions: { ...actions, git_sha: other },
  });
  assert.equal(shaEnvOnly.code, "DEPLOY-PROVENANCE-CI-MISMATCH");
  assert.equal(shaEnvOnly.diffs.some((row) => row.field === "GITHUB_SHA"), true);
  const stale = bindDeployProvenance({
    deployed: { git_sha: other, bundle_digest: bundle },
    ci: ciRecord(),
    actions,
  });
  assert.equal(stale.ok, false);
  assert.equal(stale.code, "DEPLOY-PROVENANCE-CI-MISMATCH");
  const wrongBundle = bindDeployProvenance({
    deployed: { git_sha: sha, bundle_digest: otherBundle },
    ci: ciRecord(),
    actions,
  });
  assert.equal(wrongBundle.code, "DEPLOY-PROVENANCE-CI-MISMATCH");
  const noEnv = bindDeployProvenance({
    deployed: { git_sha: sha, bundle_digest: bundle },
    ci: ciRecord(),
    actions: {},
  });
  assert.equal(noEnv.ok, false);
  assert.equal(noEnv.code, "DEPLOY-PROVENANCE-CI-ENV");
  const selfFile = bindDeployProvenance({
    deployed: { git_sha: sha, bundle_digest: bundle },
    ci: { ...ciRecord(), producer: "scripts/bundle-provenance.mjs" },
    actions,
  });
  assert.equal(selfFile.ok, false);
  assert.equal(selfFile.code, "DEPLOY-PROVENANCE-CI-SELF");
  const head = buildAttestHead({ git_sha: sha, bundle_digest: bundle, ci_provenance: ciRecord() });
  assert.notEqual(head.deploy_provenance.ok, true);
  assert.equal(head.deploy_provenance.code, "DEPLOY-PROVENANCE-CI-ENV");
  assert.equal(head.manifest_digest, BUILD_BUNDLE_DIGEST);
  assert.equal(head.artifact_digest, BUILD_SOURCE_DIGEST);
  const unboundHead = buildAttestHead({ git_sha: sha });
  assert.equal(unboundHead.deploy_provenance.status, "unbound");
  assert.equal(unboundHead.deploy_provenance.ok, null);
  ok(head.deploy_provenance.signed === false && head.cap7_is_icann === false, "head provenance flags");
  const scratch = mkdtempSync(join(tmpdir(), "prov-"));
  const subject = join(scratch, "subject");
  mkdirSync(subject);
  writeFileSync(join(subject, "note.txt"), "not a worker");
  const measuredPath = join(scratch, "measured.json");
  execFileSync(process.execPath, ["scripts/bundle-provenance.mjs", subject, measuredPath], { cwd: root });
  const measuredDoc = JSON.parse(readFileSync(measuredPath, "utf8"));
  assert.equal(measuredDoc.deploy_witness.ok, null);
  assert.equal(measuredDoc.deploy_witness.status, "unbound");
  assert.throws(() => execFileSync(process.execPath, ["scripts/require-deploy-bind.mjs", measuredPath], { cwd: root }));
  const ciEnv = {
    ...attestEnv,
    GITHUB_RUN_ID: "99",
    GITHUB_RUN_ATTEMPT: "1",
    GITHUB_WORKFLOW_REF: workflowRef,
    GITHUB_SHA: measuredDoc.git_sha,
  };
  const localMeasured = join(scratch, "local-measured.json");
  execFileSync(process.execPath, ["scripts/bundle-provenance.mjs", subject, localMeasured], { cwd: root, env: ciEnv });
  const localDoc = JSON.parse(readFileSync(localMeasured, "utf8"));
  assert.equal(localDoc.producer, "scripts/bundle-provenance.mjs");
  assert.equal(localDoc.github_run_id, "99");
  assert.equal(localDoc.github_run_attempt, "1");
  assert.equal(localDoc.github_workflow_ref, workflowRef);
  assert.equal(localDoc.git_sha, measuredDoc.git_sha);
  assert.equal(localDoc.bundle_sha256, measuredDoc.bundle_sha256);
  const localCi = join(scratch, "local-ci.json");
  const localErr = (() => {
    try {
      execFileSync(process.execPath, ["scripts/bundle-provenance.mjs", subject, localCi, "--ci", localMeasured], { cwd: root, env: ciEnv, encoding: "utf8" });
      return "";
    } catch (err) {
      return String(err.stderr || "");
    }
  })();
  assert.match(localErr, /DEPLOY-PROVENANCE-CI-SELF/);
  assert.equal(localErr.includes("DEPLOY-PROVENANCE-CI-MATCH"), false);
  n++;
  const mismatchPath = join(scratch, "ci-mismatch.json");
  writeFileSync(mismatchPath, JSON.stringify({
    git_sha: measuredDoc.git_sha,
    bundle_sha256: measuredDoc.bundle_sha256,
    github_run_id: "99",
    github_run_attempt: "2",
    github_workflow_ref: workflowRef,
  }));
  const mismatchErr = (() => {
    try {
      execFileSync(process.execPath, ["scripts/bundle-provenance.mjs", subject, join(scratch, "mismatch.json"), "--ci", mismatchPath], { cwd: root, env: ciEnv, encoding: "utf8" });
      return "";
    } catch (err) {
      return String(err.stderr || "");
    }
  })();
  assert.match(mismatchErr, /DEPLOY-PROVENANCE-CI-MISMATCH/);
  n++;
  const five = {
    git_sha: measuredDoc.git_sha,
    bundle_sha256: measuredDoc.bundle_sha256,
    github_run_id: "99",
    github_run_attempt: "1",
    github_workflow_ref: workflowRef,
  };
  const runCi = (name, doc, env = ciEnv) => {
    const path = join(scratch, name);
    writeFileSync(path, JSON.stringify(doc));
    try {
      const stdout = execFileSync(process.execPath, ["scripts/bundle-provenance.mjs", subject, join(scratch, name + ".out"), "--ci", path], { cwd: root, env, encoding: "utf8" });
      return { status: 0, stderr: "", stdout };
    } catch (err) {
      return { status: err.status, stderr: String(err.stderr || ""), stdout: String(err.stdout || "") };
    }
  };
  for (const [name, doc, code] of [
    ["producer-deleted.json", five, "DEPLOY-PROVENANCE-UNVERIFIED"],
    ["producer-renamed.json", { ...five, producer: "other-tool" }, "DEPLOY-PROVENANCE-UNVERIFIED"],
    ["producer-empty.json", { ...five, producer: "" }, "DEPLOY-PROVENANCE-UNVERIFIED"],
    ["producer-whitespace.json", { ...five, producer: "   " }, "DEPLOY-PROVENANCE-UNVERIFIED"],
    ["producer-trailing-space.json", { ...five, producer: "scripts/bundle-provenance.mjs " }, "DEPLOY-PROVENANCE-CI-SELF"],
    ["hand-written.json", five, "DEPLOY-PROVENANCE-UNVERIFIED"],
    ["d3-run-id.json", { ...five, github_run_id: "100" }, "DEPLOY-PROVENANCE-CI-MISMATCH"],
    ["d5-workflow.json", { ...five, github_workflow_ref: workflowRef + "-other" }, "DEPLOY-PROVENANCE-CI-MISMATCH"],
    ["d6-sha-env.json", five, "DEPLOY-PROVENANCE-CI-MISMATCH"],
    ["d6-sha-deployed.json", { ...five, git_sha: "b".repeat(40) }, "DEPLOY-PROVENANCE-CI-MISMATCH"],
    ["d6-sha-measured.json", { ...five, git_sha: "b".repeat(40) }, "DEPLOY-PROVENANCE-CI-MISMATCH"],
  ]) {
    const env = name === "d6-sha-env.json" || name === "d6-sha-measured.json" ? { ...ciEnv, GITHUB_SHA: "b".repeat(40) } : ciEnv;
    const result = runCi(name, doc, env);
    assert.notEqual(result.status, 0, name);
    assert.match(result.stderr, new RegExp(code), name);
    assert.equal(result.stderr.includes("DEPLOY-PROVENANCE-CI-MATCH"), false, name);
    assert.equal(result.stdout.includes("\"ok\":true"), false, name);
  }
  n++;
  const bind = (name, witness, env = ciEnv) => {
    const path = join(scratch, name);
    writeFileSync(path, JSON.stringify({ deploy_witness: witness }));
    try {
      const stdout = execFileSync(process.execPath, ["scripts/require-deploy-bind.mjs", path], { cwd: root, env, encoding: "utf8" });
      return { status: 0, stderr: "", stdout };
    } catch (err) {
      return { status: err.status, stderr: String(err.stderr || ""), stdout: String(err.stdout || "") };
    }
  };
  const passing = {
    ok: true,
    code: "DEPLOY-PROVENANCE-CI-MATCH",
    ci_source: "actions-env",
    signed: false,
    live: false,
    ci_git_sha: measuredDoc.git_sha,
    deployed_git_sha: measuredDoc.git_sha,
    ci_bundle_digest: measuredDoc.bundle_sha256,
    deployed_bundle_digest: measuredDoc.bundle_sha256,
  };
  const x1 = bind("x1.json", { ...passing, ok: false });
  assert.equal(x1.status, 1);
  assert.match(x1.stderr, /unverified/);
  const x2 = bind("x2.json", { ...passing, code: "DEPLOY-PROVENANCE-UNVERIFIED" });
  assert.equal(x2.status, 1);
  assert.match(x2.stderr, /unverified/);
  const x3 = bind("x3.json", { ...passing, ci_git_sha: "b".repeat(40), deployed_git_sha: "b".repeat(40) });
  assert.equal(x3.status, 1);
  assert.match(x3.stderr, /GITHUB_SHA/);
  const x4 = bind("x4.json", { ...passing, ci_bundle_digest: "d".repeat(64) });
  assert.equal(x4.status, 1);
  assert.match(x4.stderr, /does not match the CI record/);
  const x4Sha = bind("x4-sha.json", { ...passing, deployed_git_sha: "b".repeat(40) });
  assert.equal(x4Sha.status, 1);
  assert.match(x4Sha.stderr, /does not match the CI record/);
  const heldFile = bind("held.json", { ...passing, ok: false, code: "DEPLOY-PROVENANCE-UNVERIFIED", ci_source: null, status: "held" });
  assert.equal(heldFile.status, 1);
  n++;
  rmSync(scratch, { recursive: true, force: true });
  n++;
}

// SEC-012: workflow actions are pinned to reviewed commit SHAs.
{
  const reviewed = new Set([
    "actions/checkout@11d5960a326750d5838078e36cf38b85af677262",
    "actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020",
    "actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02",
    "actions/attest-build-provenance@e8998f949152b193b063cb0ec769d69d929409be",
  ]);
  const files = [
    ".github/workflows/deploy.yml",
    ".github/workflows/glama-stdio.yml",
    ".github/workflows/test.yml",
    ".github/workflows/validate.yml",
  ];
  for (const file of files) {
    const text = readFileSync(new URL("../" + file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /uses:\s+\S+@v\d/);
    const uses = [...text.matchAll(/uses:\s+(actions\/\S+?)(?:\s|#|$)/g)].map((m) => m[1]);
    ok(uses.length > 0, file + " has no actions");
    for (const pin of uses) {
      assert.match(pin, /@[0-9a-f]{40}$/);
      ok(reviewed.has(pin), file + " uses an unreviewed action pin " + pin);
    }
  }
  const deploy = readFileSync(new URL("../.github/workflows/deploy.yml", import.meta.url), "utf8");
  assert.match(deploy, /require-deploy-bind\.mjs/);
  assert.match(deploy, /BUNDLE_DIGEST/);
  assert.match(deploy, /--dry-run/);
  n++;
}

const b64u = (buf) => Buffer.from(buf).toString("base64url");
const kp = await webcrypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
const pub = b64u(await webcrypto.subtle.exportKey("raw", kp.publicKey));
const sign = async (manifest) => b64u(await webcrypto.subtle.sign({ name: "Ed25519" }, kp.privateKey, new TextEncoder().encode(canonicalize(manifest))));
async function manifest(seq, prev) {
  const bytes = new TextEncoder().encode("artifact-" + seq);
  const { sha256Hex } = await import("../src/session-core.js");
  return {
    spec: "AZ-UPDATE-MANIFEST-1.0",
    product: "aziel-runtime",
    version: "2.0." + seq,
    version_seq: seq,
    git_sha: "e".repeat(40),
    channel: "stable",
    artifact: { name: "aziel-runtime.tgz", size: bytes.length, sha256: await sha256Hex(bytes) },
    issued_at: "2026-12-10T00:00:00Z",
    prev_manifest_hash: prev,
  };
}

// SEC-024: predecessor continuity, not only hash shape. A legitimate upgrade still passes.
{
  const installed = await manifest(4, null);
  const trusted = await manifestHash(installed);
  const good = await manifest(5, trusted);
  const bad = await manifest(5, "ab".repeat(32));
  const skipped = await manifest(5, null);
  const base = { product: "aziel-runtime", installed_seq: 4, floor_seq: 4, manifest_hash: trusted, served_manifest: { manifest: installed, signature: "x" } };
  assert.equal((await verifyManifest(good, await sign(good), base, { publicKey: pub })).code, C.ok);
  assert.equal((await verifyManifest(bad, await sign(bad), base, { publicKey: pub })).code, C.predecessor);
  assert.equal((await verifyManifest(skipped, await sign(skipped), base, { publicKey: pub })).code, C.predecessor);
  assert.equal((await verifyManifest(bad, await sign(bad), { ...base, recover_predecessor: true }, { publicKey: pub })).code, C.predecessor);
  assert.equal((await verifyManifest(bad, await sign(bad), base, { publicKey: pub, recoverPredecessor: true })).code, C.ok);
  const dropped = { product: base.product, installed_seq: 4, floor_seq: 4 };
  assert.equal((await verifyManifest(skipped, await sign(skipped), dropped, { publicKey: pub })).code, C.predecessor);
  assert.equal((await verifyManifest(skipped, await sign(skipped), { ...dropped, recover_predecessor: true }, { publicKey: pub })).code, C.predecessor);
  const genesis = await manifest(5, null);
  assert.equal((await verifyManifest(genesis, await sign(genesis), { product: "aziel-runtime", installed_seq: 0, floor_seq: 0 }, { publicKey: pub })).code, C.ok);
  const hostDir = mkdtempSync(join(tmpdir(), "au-pred-"));
  const host = await createNodeUpdateHost({ dataDir: hostDir, product: "aziel-runtime" });
  await host.save({ ...initialState("aziel-runtime", 4), manifest_hash: trusted, served_manifest: { manifest: installed, signature: "x" }, recover_predecessor: true });
  const disk = JSON.parse(readFileSync(join(hostDir, STATE_NAME), "utf8"));
  assert.equal(disk.items["aziel-runtime"].recover_predecessor, undefined);
  disk.items["aziel-runtime"].recover_predecessor = true;
  delete disk.items["aziel-runtime"].manifest_hash;
  delete disk.items["aziel-runtime"].served_manifest;
  writeFileSync(join(hostDir, STATE_NAME), JSON.stringify(disk));
  const loaded = await host.load();
  assert.equal(loaded.recover_predecessor, undefined);
  assert.equal(loaded.manifest_hash, trusted);
  assert.equal((await verifyManifest(skipped, await sign(skipped), loaded, { publicKey: pub })).code, C.predecessor);
  assert.equal((await verifyManifest(bad, await sign(bad), loaded, { publicKey: pub })).code, C.predecessor);
  assert.equal((await verifyManifest(good, await sign(good), loaded, { publicKey: pub })).code, C.ok);
  const planted = await manifest(4, null);
  const plantedSig = await sign(planted);
  const plantedHash = await manifestHash(planted);
  const skippedFive = await manifest(5, plantedHash);
  const floor3 = { product: "aziel-runtime", installed_seq: 3, floor_seq: 3, served_manifest: { manifest: planted, signature: plantedSig } };
  assert.notEqual((await verifyManifest(skippedFive, await sign(skippedFive), floor3, { publicKey: pub })).code, C.ok);
  const next = await manifest(4, plantedHash);
  assert.equal((await verifyManifest(next, await sign(next), floor3, { publicKey: pub })).code, C.predecessor);
  const onFloor = await manifest(3, null);
  const onFloorSig = await sign(onFloor);
  const onFloorHash = await manifestHash(onFloor);
  const follow = await manifest(4, onFloorHash);
  const signedFloor = { product: "aziel-runtime", installed_seq: 3, floor_seq: 3, served_manifest: { manifest: onFloor, signature: onFloorSig } };
  assert.equal((await verifyManifest(follow, await sign(follow), signedFloor, { publicKey: pub })).code, C.ok);
  const unsignedFloor = { ...signedFloor, served_manifest: { manifest: onFloor, signature: "not-a-signature" } };
  assert.equal((await verifyManifest(follow, await sign(follow), unsignedFloor, { publicKey: pub })).code, C.servedUnsigned);
  const omittedSig = { ...signedFloor, served_manifest: { manifest: onFloor } };
  assert.equal((await verifyManifest(follow, await sign(follow), omittedSig, { publicKey: pub })).code, C.servedUnsigned);
  rmSync(hostDir, { recursive: true, force: true });
  n++;
}

function installed(floor, extra = {}) {
  return { ...initialState("aziel-runtime", floor), ...extra, floor_seq: floor, installed_seq: extra.installed_seq ?? floor };
}

// SEC-023: unreadable state does not reset the floor, including across a restart.
{
  const dir = mkdtempSync(join(tmpdir(), "au-floor-"));
  const statePath = join(dir, STATE_NAME);
  const floorPath = join(dir, FLOOR_NAME);
  const host = await createNodeUpdateHost({ dataDir: dir, product: "aziel-runtime" });
  await host.save(installed(8, { manifest_hash: "ab".repeat(32) }));
  const garbage = "{not json";
  writeFileSync(statePath, garbage);
  const restarted = await createNodeUpdateHost({ dataDir: dir, product: "aziel-runtime" });
  await assert.rejects(() => restarted.load(), (err) => err.code === "UPDATE-STATE");
  assert.equal(readFileSync(statePath, "utf8"), garbage);
  assert.equal(readFileSync(statePath + ".quarantine", "utf8"), garbage);
  assert.equal(JSON.parse(readFileSync(floorPath, "utf8")).products["aziel-runtime"].floor_seq, 8);
  await assert.rejects(() => restarted.save(installed(0)), (err) => err.code === "UPDATE-STATE");
  await assert.rejects(() => restarted.save(installed(9)), (err) => err.code === "UPDATE-STATE");
  assert.equal(JSON.parse(readFileSync(floorPath, "utf8")).products["aziel-runtime"].floor_seq, 8);
  assert.equal(JSON.parse(readFileSync(floorPath, "utf8")).products["aziel-runtime"].installed_seq, 8);
  unlinkSync(statePath);
  await assert.rejects(() => restarted.load(), (err) => err.code === "UPDATE-STATE");
  assert.equal(JSON.parse(readFileSync(floorPath, "utf8")).products["aziel-runtime"].floor_seq, 8);
  writeFileSync(statePath, JSON.stringify({ spec: "AZ-AUTO-UPDATE-NODE-1.0", items: {}, tips: null, paused: false }));
  await assert.rejects(() => restarted.load(), (err) => err.code === "UPDATE-STATE");
  rmSync(dir, { recursive: true, force: true });
  n++;
}

// SEC-025: oversized and truncated bodies are refused inside the byte budget.
{
  assert.equal(ARTIFACT_BYTE_CAP, 32 * 1024 * 1024);
  let reads = 0;
  const tooLong = await readBoundedBody({
    headers: { get: (name) => name === "content-length" ? "100" : null },
    body: { getReader: () => ({ async read() { reads += 1; return { done: true, value: undefined }; } }) },
    arrayBuffer: () => { throw new Error("buffered"); },
  }, 4);
  assert.equal(tooLong.ok, false);
  assert.equal(reads, 0);
  let pulled = 0;
  let cancelled = false;
  const over = await readBoundedBody({
    headers: { get: () => null },
    body: {
      getReader: () => ({
        async read() {
          pulled += 1;
          if (pulled > 30) return { done: true, value: undefined };
          return { done: false, value: new Uint8Array([1]) };
        },
        async cancel() { cancelled = true; },
      }),
    },
  }, 4);
  assert.equal(over.ok, false);
  assert.equal(over.code, "over-size");
  assert.ok(pulled < 10, "pulled " + pulled);
  assert.equal(cancelled, true);
  const short = await readBoundedBody({
    headers: { get: () => null },
    body: { getReader: () => ({ async read() { return { done: true, value: undefined }; } }) },
  }, 4);
  assert.equal(short.ok, false);
  assert.equal(short.code, "truncated");
  const chunks = [new Uint8Array([1, 2]), new Uint8Array([3, 4])];
  const exact = await readBoundedBody({
    headers: { get: () => "4" },
    body: {
      getReader: () => ({
        async read() {
          const value = chunks.shift();
          return value ? { done: false, value } : { done: true, value: undefined };
        },
      }),
    },
  }, 4);
  assert.equal(exact.ok, true);
  assert.deepEqual([...exact.bytes], [1, 2, 3, 4]);
  const cap = await readBoundedBody({ headers: { get: () => null }, body: { getReader() { throw new Error("should not"); } } }, ARTIFACT_BYTE_CAP + 1);
  assert.equal(cap.ok, false);
  assert.equal(readFileSync(new URL("../src/auto-update/node-host.js", import.meta.url), "utf8").includes("arrayBuffer"), false);
  n++;
}

// SEC-026: concurrent writes and a crash keep the floor and the installed identity.
{
  const dir = mkdtempSync(join(tmpdir(), "au-lock-"));
  const host = await createNodeUpdateHost({ dataDir: dir, product: "aziel-runtime" });
  await host.save(installed(5, { manifest_hash: "cd".repeat(32) }));
  const other = { ...initialState("other", 2), product: "other" };
  await Promise.all([
    host.save(installed(5, { last_code: "one", manifest_hash: "cd".repeat(32) })),
    host.saveAll({
      spec: "AZ-AUTO-UPDATE-NODE-1.0",
      items: {
        "aziel-runtime": installed(5, { last_code: "two", manifest_hash: "cd".repeat(32) }),
        other,
      },
      tips: null,
      paused: false,
    }),
  ]);
  const all = await host.loadAll();
  assert.equal(all.items.other.installed_seq, 2);
  assert.ok(all.items["aziel-runtime"].floor_seq >= 5);
  const lowered = await Promise.allSettled([
    host.save(installed(9, { manifest_hash: "cd".repeat(32) })),
    host.save(installed(1, { manifest_hash: "cd".repeat(32) })),
  ]);
  assert.equal((await host.load()).floor_seq, 9);
  assert.equal((await host.load()).installed_seq, 9);
  assert.ok(lowered.some((row) => row.status === "rejected" && row.reason.code === "UPDATE-DOWNGRADE"));
  const before = readFileSync(join(dir, STATE_NAME));
  host.beforeRename = async () => { throw new Error("crash"); };
  await assert.rejects(() => host.save(installed(9, { last_code: "crashed", manifest_hash: "cd".repeat(32) })), (err) => err.message === "crash");
  assert.deepEqual(readFileSync(join(dir, STATE_NAME)), before);
  const floor = JSON.parse(readFileSync(join(dir, FLOOR_NAME), "utf8"));
  assert.equal(floor.products["aziel-runtime"].floor_seq, 9);
  assert.equal(floor.products["aziel-runtime"].installed_seq, 9);
  assert.equal(floor.products["aziel-runtime"].manifest_hash, "cd".repeat(32));
  host.beforeRename = null;
  rmSync(dir, { recursive: true, force: true });
  n++;
}

console.log(`repair-register: ${n} checks ok`);
