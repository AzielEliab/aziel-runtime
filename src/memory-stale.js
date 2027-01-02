/**
 * RIB-082 — content-hash staleness, append-only supersede tombstones, consolidation.
 *
 * Never auto-deletes or silently mutates history. stale_warning is advisory.
 * Receipts are hash-linked, sealed, and tamper-evident. Not LIVE.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */

export const MEMORY_STALE_SPEC = "AZRT-MEMORY-STALE-1.0";
export const MEMORY_STALE_BACKLOG = "RIB-082";
export const MEMORY_STALE_LIVE = false;

const SHA256 = /^[a-f0-9]{64}$/;
const GIT_BLOB = /^[a-f0-9]{40}$/;
const ALGS = new Set(["sha256", "git_blob_sha1"]);

export function normalizeArtifactRef(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const path_or_uri = String(raw.path_or_uri || raw.path || raw.uri || "").trim().slice(0, 240);
  const hash_alg = String(raw.hash_alg || raw.alg || "sha256").trim().toLowerCase();
  const digest = String(raw.digest || raw.hash || "").trim().toLowerCase();
  if (!path_or_uri || !ALGS.has(hash_alg)) return null;
  if (hash_alg === "sha256" && !SHA256.test(digest)) return null;
  if (hash_alg === "git_blob_sha1" && !GIT_BLOB.test(digest)) return null;
  return { path_or_uri, hash_alg, digest };
}

export function normalizeArtifactRefs(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const item of list.slice(0, 12)) {
    const ref = normalizeArtifactRef(item);
    if (ref) out.push(ref);
  }
  return out;
}

export function currentHashMap(raw) {
  const map = new Map();
  if (!raw) return map;
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const ref = normalizeArtifactRef(item);
      if (ref) map.set(ref.path_or_uri + "|" + ref.hash_alg, ref.digest);
    }
    return map;
  }
  if (typeof raw === "object") {
    for (const [key, value] of Object.entries(raw)) {
      if (value && typeof value === "object") {
        const ref = normalizeArtifactRef({ path_or_uri: key, ...value });
        if (ref) map.set(ref.path_or_uri + "|" + ref.hash_alg, ref.digest);
      } else if (typeof value === "string") {
        const digest = value.trim().toLowerCase();
        const alg = GIT_BLOB.test(digest) && digest.length === 40 ? "git_blob_sha1" : "sha256";
        map.set(String(key) + "|" + alg, digest);
        map.set(String(key), digest);
      }
    }
  }
  return map;
}

export function staleWarningFor(refs, current) {
  const stored = normalizeArtifactRefs(refs);
  if (!stored.length || !current || current.size === 0) return null;
  const drifted = [];
  for (const ref of stored) {
    const got = current.get(ref.path_or_uri + "|" + ref.hash_alg) || current.get(ref.path_or_uri);
    if (got && got !== ref.digest) {
      drifted.push({
        path_or_uri: ref.path_or_uri,
        hash_alg: ref.hash_alg,
        sealed_digest: ref.digest,
        current_digest: got,
      });
    }
  }
  if (!drifted.length) return null;
  return {
    spec: MEMORY_STALE_SPEC,
    advisory: true,
    auto_deleted: false,
    hidden: false,
    drifted,
    note: "Artifact content hash drifted. The sealed memory row is unchanged.",
  };
}
