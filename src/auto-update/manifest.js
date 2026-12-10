/**
 * AZ-UPDATE-MANIFEST-1.0: signed release manifest verify (AUTO-UPDATE-1.0). Fail closed.
 * Python twin: tools/auto_update_verify.py (same hash, same codes). live:false.
 * Author: Aziel Eliab. SPDX-License-Identifier: Apache-2.0
 */
import { canonicalize, sha256Hex } from "../session-core.js";

export const MANIFEST_SPEC = "AZ-UPDATE-MANIFEST-1.0";
/**
 * Pinned release public key (raw Ed25519, base64url). Private half lives only in the GitHub Actions secret
 * AUTO_UPDATE_SIGNING_KEY on AzielEliab/aziel-runtime. fingerprint = sha256(raw 32-byte key).
 * Scoped: the pinned key only vouches for RELEASE_KEY_PRODUCTS; any other build, or an explicit null key, refuses UPDATE-NO-KEY.
 */
export const RELEASE_PUBLIC_KEY = "_3mc9CfQWexUWcyqDadNoQLjb6fFFPRv_XfWirwuH9s";
export const RELEASE_KEY_FINGERPRINT = "822b409723b81a0dc3fe3f132a2cb95b72b1ec2b2b16c055c526b627132a4ce8";
export const RELEASE_KEY_PRODUCTS = Object.freeze(["aziel-runtime"]);
/** Devices follow the stable channel only (Aziel, 2026-10-22). Anything else refuses UPDATE-CHANNEL-REFUSED, mesh peers included. */
export const ACCEPTED_CHANNELS = Object.freeze(["stable"]);
export const UPDATE_CODES = Object.freeze({
  off: "UPDATE-OFF", paused: "UPDATE-PAUSED", noKey: "UPDATE-NO-KEY", shape: "UPDATE-MANIFEST-SHAPE",
  product: "UPDATE-PRODUCT", channel: "UPDATE-CHANNEL-REFUSED", sig: "UPDATE-SIG", downgrade: "UPDATE-DOWNGRADE", hash: "UPDATE-HASH",
  carrier: "UPDATE-CARRIER-ABSENT", state: "UPDATE-STATE", health: "UPDATE-HEALTH", ok: "UPDATE-OK",
  noRelease: "UPDATE-NO-RELEASE",
  predecessor: "UPDATE-PREDECESSOR",
  servedUnsigned: "UPDATE-SERVED-UNSIGNED",
});
/** Safe artifact filename: no slashes, no "..", no leading or trailing dot, no Windows reserved device name. */
export const ARTIFACT_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const WIN_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
export const artifactNameOk = (n) => typeof n === "string" && ARTIFACT_NAME.test(n) && !n.includes("..") && !n.endsWith(".") && !WIN_RESERVED.test(n);
/**
 * Strict JSON parse for manifests/offers: any non-integer number token (5.0, 1e3) is refused, matching Python,
 * where json.loads("5.0") is a float and fails the integer checks. Returns null on refusal.
 */
export function parseManifestJson(text) {
  if (typeof text !== "string") return null;
  const bare = text.replace(/"(?:[^"\\]|\\.)*"/g, '""');
  if (/[0-9][.eE]|[.eE][0-9+-]/.test(bare.replace(/(true|false|null)/g, ""))) return null;
  try { return JSON.parse(text); } catch { return null; }
}
const HEX64 = /^[a-f0-9]{64}$/, HEX40 = /^[a-f0-9]{40}$/;
const KEYS = ["artifact", "channel", "git_sha", "issued_at", "prev_manifest_hash", "product", "spec", "version", "version_seq"];
export const MANIFEST_KEYS = Object.freeze([...KEYS]);

const b64u = (s) => { const b = atob(String(s).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(s).length + 3) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };

export function manifestShapeOk(m) {
  if (!m || typeof m !== "object" || Array.isArray(m)) return false;
  if (Object.keys(m).sort().join() !== KEYS.join()) return false;
  const a = m.artifact;
  return m.spec === MANIFEST_SPEC && typeof m.product === "string" && /^[a-z0-9-]{1,64}$/.test(m.product)
    && typeof m.version === "string" && m.version.length <= 40 && Number.isSafeInteger(m.version_seq) && m.version_seq > 0
    && HEX40.test(m.git_sha || "") && (m.channel === "stable" || m.channel === "rc") && typeof m.issued_at === "string"
    && (m.prev_manifest_hash === null || HEX64.test(m.prev_manifest_hash))
    && a && typeof a === "object" && Object.keys(a).sort().join() === "name,sha256,size"
    && artifactNameOk(a.name) && Number.isSafeInteger(a.size) && a.size >= 0 && HEX64.test(a.sha256 || "");
}

export const manifestHash = (m) => sha256Hex(canonicalize(m));

/**
 * Predecessor continuity. Shape (null or 64 hex) is not enough.
 * A trusted manifest hash: prev_manifest_hash must equal it.
 * No trusted hash is genesis only when installed_seq and floor_seq are both 0.
 * A higher floor or installed seq with the hash missing is refused. Dropping manifest_hash
 * does not make a null predecessor acceptable.
 * state.recover_predecessor is ignored. Recovery is the recoverPredecessor argument,
 * which the node host does not pass.
 * A served manifest that does not hash to manifest_hash is UPDATE-STATE.
 * A served manifest with no trusted hash is untrusted until the key in force
 * (the pinned release key, unless the caller passed another) verifies its signature
 * and its version_seq equals the floor. Otherwise it is not a predecessor.
 */
export async function predecessorContinuity(manifest, state, { recoverPredecessor = false, publicKey = RELEASE_PUBLIC_KEY } = {}) {
  if (!manifest || !state) return { ok: false, code: UPDATE_CODES.predecessor };
  if (recoverPredecessor === true) return { ok: true, recovery: "explicit" };
  let trusted = typeof state.manifest_hash === "string" && HEX64.test(state.manifest_hash) ? state.manifest_hash : null;
  const servedWrap = state.served_manifest;
  const served = servedWrap && servedWrap.manifest;
  if (served) {
    if (!manifestShapeOk(served)) return { ok: false, code: UPDATE_CODES.state };
    const recomputed = await manifestHash(served);
    if (trusted && trusted !== recomputed) return { ok: false, code: UPDATE_CODES.state };
    if (!trusted) {
      const floorSeq = Math.max(
        Number.isSafeInteger(state.installed_seq) ? state.installed_seq : 0,
        Number.isSafeInteger(state.floor_seq) ? state.floor_seq : 0,
      );
      const servedSig = typeof servedWrap.signature === "string" ? servedWrap.signature : "";
      if (!servedSig || !(await sigOk(publicKey || RELEASE_PUBLIC_KEY, served, servedSig))) {
        return { ok: false, code: UPDATE_CODES.servedUnsigned };
      }
      if (served.version_seq !== floorSeq) return { ok: false, code: UPDATE_CODES.predecessor };
      trusted = recomputed;
    }
  }
  const prev = manifest.prev_manifest_hash;
  if (!trusted) {
    const installed = Number.isSafeInteger(state.installed_seq) ? state.installed_seq : 0;
    const floor = Number.isSafeInteger(state.floor_seq) ? state.floor_seq : 0;
    if (installed > 0 || floor > 0) return { ok: false, code: UPDATE_CODES.predecessor };
    return prev == null ? { ok: true, recovery: "genesis" } : { ok: false, code: UPDATE_CODES.predecessor };
  }
  return prev === trusted ? { ok: true } : { ok: false, code: UPDATE_CODES.predecessor };
}

async function sigOk(pub, m, sig) {
  try {
    const key = await crypto.subtle.importKey("raw", b64u(pub), { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "Ed25519" }, key, b64u(sig), new TextEncoder().encode(canonicalize(m)));
  } catch { return false; }
}

/**
 * Decide whether a manifest may be applied. Pure except for crypto. Returns {ok, code, manifest_hash?}.
 * state: { product, installed_seq, floor_seq }. publicKey defaults to the pinned key (null -> refuse).
 */
export async function verifyManifest(manifest, signature, state, { publicKey = RELEASE_PUBLIC_KEY, recoverPredecessor = false } = {}) {
  if (!publicKey) return { ok: false, code: UPDATE_CODES.noKey };
  if (!manifestShapeOk(manifest)) return { ok: false, code: UPDATE_CODES.shape };
  if (!state || manifest.product !== state.product) return { ok: false, code: UPDATE_CODES.product };
  if (publicKey === RELEASE_PUBLIC_KEY && !RELEASE_KEY_PRODUCTS.includes(manifest.product)) return { ok: false, code: UPDATE_CODES.noKey };
  if (!ACCEPTED_CHANNELS.includes(manifest.channel)) return { ok: false, code: UPDATE_CODES.channel };
  if (typeof signature !== "string" || !(await sigOk(publicKey, manifest, signature))) return { ok: false, code: UPDATE_CODES.sig };
  const seqOk = (x) => x === undefined || x === null || (Number.isSafeInteger(x) && x >= 0);
  const has = (x) => x !== undefined && x !== null;
  if (!seqOk(state.installed_seq) || !seqOk(state.floor_seq) || (!has(state.installed_seq) && !has(state.floor_seq))) return { ok: false, code: UPDATE_CODES.state };
  const floor = Math.max(state.installed_seq ?? 0, state.floor_seq ?? 0);
  if (manifest.version_seq <= floor) return { ok: false, code: UPDATE_CODES.downgrade };
  if (floor > 0 && manifest.version_seq !== floor + 1) return { ok: false, code: UPDATE_CODES.predecessor };
  const pred = await predecessorContinuity(manifest, state, { recoverPredecessor: recoverPredecessor === true, publicKey });
  if (!pred.ok) return { ok: false, code: pred.code };
  return { ok: true, code: UPDATE_CODES.ok, manifest_hash: await manifestHash(manifest) };
}

/** Artifact bytes must match size and sha256 exactly. */
export async function verifyArtifact(manifest, bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== manifest.artifact.size) return { ok: false, code: UPDATE_CODES.hash };
  return (await sha256Hex(bytes)) === manifest.artifact.sha256 ? { ok: true, code: UPDATE_CODES.ok } : { ok: false, code: UPDATE_CODES.hash };
}
