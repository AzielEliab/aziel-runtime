/**
 * RIB-048 / AZRT-BUILD-ATTEST-1.0 (idea from @eveliqTrace).
 *
 * Bind source revision, build environment, builder identity, and the artifact digest.
 * The attestation is produced by scripts/build-attest.mjs and is meant to be signed outside
 * this runtime (CI OIDC / the witness). This module never signs it. Before exec, the runtime
 * compares its running artifact digest to the newest witnessed attestation.
 *   verified       running digest equals the CI digest AND running GIT_SHA equals the witnessed git_sha
 *   self_consistent  witnessed digest equals the runtime's own published digest (not an independent proof)
 *   failed       BUILD-ATTEST-MISMATCH (one changed byte fails)
 *   not_checked  no witnessed attestation: ok null, live false, never a pass; strict mode refuses
 *   live         true only when this comparison decided verified or failed
 * Builder identity is read only from that witnessed statement (workflow + run id). A deploy
 * var is ignored. Authorization in force at exec time is part of the check.
 * Cap-7 is not ICANN. Paid satellite stays HELD.
 * Receipts are hash-linked and sealed, not signed.
 * Author: Aziel Eliab.
 */
import { BUILD_BUNDLE_DIGEST, BUILD_GIT_SHA, BUILD_SOURCE_DIGEST } from "./build-meta.js";
import { bindDeployProvenance } from "./deploy-provenance.js";
import { canonicalize, sha256Hex } from "./session-core.js";

export const BUILD_ATTEST_SPEC = "AZRT-BUILD-ATTEST-1.0";
/** Four-file manifest. Distinct from the executable source digest. */
export const MANIFEST_FILES = Object.freeze([
  "package.json",
  "package-lock.json",
  "src/build-attest.js",
  "src/build-meta.js",
]);
export const CAP7_IS_ICANN = false;
export const PAID_SAT = "HELD";
const HEX64 = /^[a-f0-9]{64}$/;

let witnessedAttest = null;

function hexDigest(value) {
  const raw = typeof value === "string" ? value.toLowerCase() : "";
  return HEX64.test(raw) ? raw : null;
}

/** Four-file manifest digest. Distinct from the executable source digest. */
export function runningManifestDigest() {
  return hexDigest(BUILD_BUNDLE_DIGEST);
}

/** Executable source digest. Changing a file under src/ or cli/ changes this. */
export function runningBundleDigest() {
  return hexDigest(BUILD_SOURCE_DIGEST);
}

/** Digest of bundle bytes. Changing one byte changes the digest. */
export async function digestBytes(bytes) {
  return sha256Hex(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
}

/** Deterministic artifact digest over {path, sha256} entries. Same bytes, same digest. */
export async function artifactDigestFromEntries(entries) {
  const files = (entries || [])
    .map((e) => ({ path: String(e.path), sha256: String(e.sha256 || "").toLowerCase() }))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return sha256Hex(canonicalize({ spec: BUILD_ATTEST_SPEC, kind: "artifact", files }));
}

export function attestFromStatement(statement) {
  const raw = statement && (statement.build_attest || (statement.heads && statement.heads.build_attest));
  if (!raw || typeof raw !== "object") return null;
  const artifact_digest = typeof raw.artifact_digest === "string" ? raw.artifact_digest.toLowerCase() : "";
  if (!HEX64.test(artifact_digest)) return null;
  const builder = raw.builder_identity && typeof raw.builder_identity === "object" ? raw.builder_identity : null;
  const sourceText = typeof raw.source_revision === "string" && raw.source_revision.trim() ? raw.source_revision.trim() : null;
  const gitText = typeof raw.git_sha === "string" && raw.git_sha.trim() ? raw.git_sha.trim() : null;
  const source_revision = sourceText ?? gitText;
  const git_sha = cleanGitSha(gitText) || cleanGitSha(sourceText);
  return {
    spec: BUILD_ATTEST_SPEC,
    source_revision,
    git_sha,
    artifact_digest,
    build_environment: raw.build_environment && typeof raw.build_environment === "object" ? raw.build_environment : null,
    builder_identity: builder
      ? {
          workflow: typeof builder.workflow === "string" ? builder.workflow : null,
          run_id: typeof builder.run_id === "string" ? builder.run_id : null,
        }
      : null,
    authorization_epoch: Number.isInteger(raw.authorization_epoch) ? raw.authorization_epoch : null,
    digest: HEX64.test(String(raw.digest || "")) ? String(raw.digest).toLowerCase() : null,
    attest_source: raw.attest_source === "ci-provenance" ? "ci-provenance" : null,
    ci_bundle_sha256: HEX64.test(String(raw.ci_bundle_sha256 || "")) ? String(raw.ci_bundle_sha256).toLowerCase() : null,
  };
}

export function setWitnessedBuildAttest(attest) {
  witnessedAttest = attest && HEX64.test(String(attest.artifact_digest || "")) ? attestFromStatement({ build_attest: attest }) : null;
  return witnessedAttest;
}

export function witnessedBuildAttest() {
  return witnessedAttest;
}

export function resetBuildAttestState() {
  witnessedAttest = null;
}

/**
 * Compare the running digest to the witnessed attestation.
 * `deployVars` is accepted and ignored: builder identity never comes from a deploy var.
 */
function cleanGitSha(value) {
  const sha = String(value || "").trim().toLowerCase();
  return /^[a-f0-9]{7,40}$/.test(sha) ? sha : null;
}

function mismatchView(base, extra) {
  return {
    ...base,
    live: false,
    ok: false,
    verified: false,
    status: "mismatch",
    code: "BUILD-ATTEST-MISMATCH",
    ...extra,
  };
}

export function checkBuildAttest({ runningDigest = null, witnessed = null, strict = false, authorization = null, deployVars = null, runningGitSha = null } = {}) {
  const gitFromVars = deployVars && (deployVars.GIT_SHA || deployVars.git_sha);
  const runningSha = cleanGitSha(runningGitSha || gitFromVars);
  const base = {
    spec: BUILD_ATTEST_SPEC,
    signed: false,
    verified: false,
    cap7_is_icann: CAP7_IS_ICANN,
    paid_sat: PAID_SAT,
    authorization_effective: authorization || null,
  };
  const builder_identity = witnessed && witnessed.builder_identity ? witnessed.builder_identity : null;
  if (!witnessed) {
    const view = {
      ...base,
      live: false,
      ok: null,
      status: "not_checked",
      code: "BUILD-ATTEST-NOT-CHECKED",
      reason: "no witnessed build attestation",
      builder_identity: null,
    };
    if (strict) {
      return { allowed: false, code: "BUILD-ATTEST-NOT-CHECKED", message: "Strict mode: no witnessed build attestation. Nothing ran.", view };
    }
    return { allowed: true, view };
  }
  const liveDigest = HEX64.test(String(runningDigest || "")) ? String(runningDigest).toLowerCase() : null;
  const ci = witnessed.ci_bundle_sha256 && HEX64.test(witnessed.ci_bundle_sha256) ? witnessed.ci_bundle_sha256 : null;
  const fromCi = witnessed.attest_source === "ci-provenance" && ci && witnessed.artifact_digest === ci;
  const witnessedGit = cleanGitSha(witnessed.git_sha);
  const gitMismatch = Boolean(witnessedGit) && witnessedGit !== runningSha;
  if (gitMismatch) {
    const view = mismatchView(base, {
      diffs: [{ field: "git_sha", witnessed: witnessedGit, live: runningSha }],
      source_revision: witnessed.source_revision || null,
      git_sha: witnessedGit,
      builder_identity,
      reason: "Witnessed git_sha does not match the running GIT_SHA.",
    });
    return { allowed: false, code: "BUILD-ATTEST-MISMATCH", message: "Running GIT_SHA does not match the witnessed build attestation. Nothing ran.", view };
  }
  if (fromCi) {
    if (!liveDigest || liveDigest !== ci) {
      const missing = !liveDigest;
      const view = missing
        ? {
            ...base,
            live: false,
            ok: null,
            verified: false,
            status: "ci_witnessed",
            code: "BUILD-ATTEST-CI-WITNESSED",
            ci_bundle_sha256: ci,
            artifact_digest: witnessed.artifact_digest,
            source_revision: witnessed.source_revision || null,
            git_sha: witnessedGit,
            builder_identity,
            reason: "A CI provenance digest is witnessed and the running build digest is missing. That is not a pass.",
          }
        : mismatchView(base, {
            diffs: [{ field: "artifact_digest", witnessed: ci, live: liveDigest }],
            ci_bundle_sha256: ci,
            artifact_digest: witnessed.artifact_digest,
            source_revision: witnessed.source_revision || null,
            git_sha: witnessedGit,
            builder_identity,
            reason: "The running build digest does not match the witnessed CI provenance digest.",
          });
      return {
        allowed: false,
        code: view.code,
        message: missing
          ? "Strict check: running build digest is missing. Nothing ran."
          : "Running artifact does not match the witnessed CI provenance digest. Nothing ran.",
        view,
      };
    }
    if (witnessed.authorization_epoch != null && authorization && witnessed.authorization_epoch !== authorization.writer_epoch) {
      const view = mismatchView(base, {
        diffs: [{ field: "authorization_epoch", witnessed: witnessed.authorization_epoch, live: authorization.writer_epoch ?? null }],
        builder_identity,
      });
      return { allowed: false, code: "BUILD-ATTEST-MISMATCH", message: "Running authorization does not match the witnessed build attestation. Nothing ran.", view };
    }
    if (!witnessedGit || witnessedGit !== runningSha) {
      const view = {
        ...base,
        live: false,
        ok: null,
        verified: false,
        status: "ci_witnessed",
        code: "BUILD-ATTEST-CI-WITNESSED",
        ci_bundle_sha256: ci,
        artifact_digest: witnessed.artifact_digest,
        source_revision: witnessed.source_revision || null,
        git_sha: witnessedGit,
        builder_identity,
        reason: "The CI digest matches the running digest, and the witnessed git_sha is not bound to the running GIT_SHA. That is not a pass.",
      };
      return { allowed: false, code: view.code, message: "CI provenance is not bound to the running GIT_SHA. Nothing ran.", view };
    }
    return {
      allowed: true,
      view: {
        ...base,
        live: true,
        ok: true,
        verified: true,
        status: "verified",
        code: "BUILD-ATTEST-OK",
        independent: true,
        source_revision: witnessed.source_revision || null,
        git_sha: witnessedGit,
        artifact_digest: ci,
        ci_bundle_sha256: ci,
        builder_identity,
        note: "The running build digest matches the witnessed CI provenance digest.",
      },
    };
  }
  const diffs = [];
  if (!liveDigest || liveDigest !== witnessed.artifact_digest) {
    diffs.push({ field: "artifact_digest", witnessed: witnessed.artifact_digest, live: liveDigest });
  }
  if (witnessed.authorization_epoch != null && authorization && witnessed.authorization_epoch !== authorization.writer_epoch) {
    diffs.push({ field: "authorization_epoch", witnessed: witnessed.authorization_epoch, live: authorization.writer_epoch ?? null });
  }
  if (diffs.length) {
    const view = {
      ...base,
      live: true,
      ok: false,
      verified: false,
      status: "failed",
      code: "BUILD-ATTEST-MISMATCH",
      diffs,
      source_revision: witnessed.source_revision || null,
      git_sha: witnessedGit,
      builder_identity,
    };
    return { allowed: false, code: "BUILD-ATTEST-MISMATCH", message: "Running artifact does not match the witnessed build attestation. Nothing ran.", view };
  }
  return {
    allowed: true,
    view: {
      ...base,
      live: false,
      ok: null,
      verified: false,
      status: "self_consistent",
      code: "BUILD-ATTEST-SELF-CONSISTENT",
      independent: false,
      source_revision: witnessed.source_revision || null,
      git_sha: witnessedGit,
      artifact_digest: witnessed.artifact_digest,
      builder_identity,
      note: "The witnessed digest equals this runtime's own published digest. That is self-consistent, not a CI attestation.",
    },
  };
}

/**
 * `opts.witnessed` (including null) is the statement for this call.
 * Omit `opts` to use the isolate note. A request passes its own statement and does not read the note.
 */
export async function assertBuildAttestForExec(session, opts) {
  const witnessed = opts && Object.prototype.hasOwnProperty.call(opts, "witnessed") ? opts.witnessed : witnessedAttest;
  let policy_hash = null;
  if (session && session.policy) {
    const { policyHashOf } = await import("./evidence-fields.js");
    policy_hash = await policyHashOf(session.policy);
  }
  const authorization = {
    writer_epoch: session && Number.isInteger(session.writer_epoch) ? session.writer_epoch : null,
    policy_hash,
  };
  const strict = Boolean(session && session.policy && session.policy.build_attest_strict === true);
  return checkBuildAttest({
    runningDigest: runningBundleDigest(),
    runningGitSha: BUILD_GIT_SHA,
    witnessed,
    strict,
    authorization,
  });
}

/**
 * What GET /v1/anchor/heads publishes for the witness to copy. Not a signature.
 * `witnessed` is the attestation taken from a verified witness statement (null when that
 * statement has none). The running artifact_digest is always published so the witness can copy it.
 * No statement digest is not_checked (ok null), never a pass. A real comparison sets live.
 */
export function buildAttestHead(meta = {}, { witnessed = null, checked = false } = {}) {
  const running = runningBundleDigest();
  const manifest_digest = runningManifestDigest();
  const verdict = checkBuildAttest({
    runningDigest: running,
    runningGitSha: (meta && (meta.git_sha || meta.GIT_SHA)) || BUILD_GIT_SHA,
    witnessed,
    strict: false,
    deployVars: meta,
  });
  const view = verdict.view;
  const decided = view.status === "verified" || view.status === "failed";
  return {
    ...view,
    live: decided,
    checked: checked === true,
    source_revision: (meta && meta.git_sha) || (witnessed && witnessed.source_revision) || null,
    artifact_digest: view.status === "verified" && view.artifact_digest ? view.artifact_digest : running,
    self_claim_digest: running,
    manifest_digest,
    artifact_kind: view.status === "verified" ? "ci-bundle" : "executable-source",
    manifest_kind: "source-manifest",
    deploy_provenance: bindDeployProvenance({
      deployed: {
        git_sha: (meta && (meta.git_sha || meta.GIT_SHA)) || null,
        bundle_digest: (meta && (meta.bundle_digest || meta.BUNDLE_DIGEST)) || null,
      },
      ci: meta && meta.ci_provenance ? meta.ci_provenance : null,
      source_digest: running,
      manifest_digest,
    }),
    builder_identity: witnessed && witnessed.builder_identity ? witnessed.builder_identity : null,
    builder_identity_note: "Builder identity is taken only from a witnessed attestation (CI workflow + run id), never from a deploy var.",
    witnessed: witnessed
      ? {
          artifact_digest: witnessed.artifact_digest,
          source_revision: witnessed.source_revision || null,
          builder_identity: witnessed.builder_identity || null,
        }
      : null,
    note: view.status === "verified"
      ? "Matched a CI provenance digest that is not this runtime's self-claim. Receipts are hash-linked and sealed, not signed. Cap-7 is not ICANN. Paid satellite stays HELD."
      : view.status === "self_consistent"
        ? "The witnessed digest equals this runtime's own published executable source digest. That is self-consistent, not a CI attestation. The manifest digest is a separate field. Cap-7 is not ICANN. Paid satellite stays HELD."
        : view.status === "failed"
          ? "The witnessed digest does not match. Receipts are hash-linked and sealed, not signed. Cap-7 is not ICANN. Paid satellite stays HELD."
          : "No witnessed artifact digest, so this is not a pass. self_claim_digest is the executable source digest, not the four-file manifest and not the wrangler bundle. Cap-7 is not ICANN. Paid satellite stays HELD.",
  };
}
