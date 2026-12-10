/**
 * AZRT-COMPAT-1.0. Compatibility matrix for aziel-runtime, AZInterface, and AZ-OS.
 * Pins are exact contract artifact hashes and schema descriptors. A drifted hash is refused.
 * trades-runtime is cite-only and has no lockstep hash. live:false. Not a signature.
 * Author: Aziel Eliab. Cap-7 is not ICANN. Paid satellite stays HELD.
 */
import { MANIFEST_KEYS, MANIFEST_SPEC } from "./auto-update/manifest.js";
import { BUILD_ATTEST_SPEC, MANIFEST_FILES } from "./build-attest.js";
import { DEPLOY_PROVENANCE_SPEC } from "./deploy-provenance.js";
import { LOCKSTEP_SPEC } from "./lockstep/consumer.js";
import { canonicalize, sha256Hex } from "./session-core.js";

export const COMPAT_SPEC = "AZRT-COMPAT-1.0";
const LEGS = Object.freeze(["aziel-runtime", "azinterface", "azos"]);

export function schemaDescriptors() {
  return {
    [MANIFEST_SPEC]: { id: MANIFEST_SPEC, keys: [...MANIFEST_KEYS] },
    [BUILD_ATTEST_SPEC]: { id: BUILD_ATTEST_SPEC, manifest_files: [...MANIFEST_FILES], artifact_kind: "executable-source" },
    [DEPLOY_PROVENANCE_SPEC]: {
      id: DEPLOY_PROVENANCE_SPEC,
      fields: ["deployed_git_sha", "deployed_bundle_digest", "ci_git_sha", "ci_bundle_digest"],
    },
  };
}

export function schemaPin(descriptor) {
  return sha256Hex(canonicalize(descriptor));
}

export async function buildCompatibilityMatrix(pins) {
  const schemas = {
    [LOCKSTEP_SPEC]: {
      id: LOCKSTEP_SPEC,
      artifact: "contract/lockstep.json",
      pin: pins.contract_sha256,
      tokens_sha256: pins.tokens_sha256,
      css_sha256: pins.css_sha256,
      hints_sha256: pins.hints_sha256,
    },
  };
  for (const [id, descriptor] of Object.entries(schemaDescriptors())) {
    schemas[id] = { ...descriptor, pin: await schemaPin(descriptor) };
  }
  const leg = {
    lockstep: true,
    contract_schema: LOCKSTEP_SPEC,
    contract_sha256: pins.contract_sha256,
    tokens_sha256: pins.tokens_sha256,
    css_sha256: pins.css_sha256,
    hints_sha256: pins.hints_sha256,
  };
  return {
    spec: COMPAT_SPEC,
    author: "Aziel Eliab",
    live: false,
    signed: false,
    cap7_is_icann: false,
    paid_sat: "HELD",
    products: {
      "aziel-runtime": { ...leg, role: "source" },
      azinterface: { ...leg, role: "leg" },
      azos: { ...leg, role: "leg" },
      "trades-runtime": {
        role: "cite-only",
        lockstep: false,
        contract_schema: null,
        contract_sha256: null,
        note: "Cite-only sister. No lockstep contract hash is claimed for it.",
      },
    },
    schemas,
    legs: [...LEGS],
  };
}

/** Exact artifact hashes only. A different hash or schema id is a refusal, not a partial match. */
export function checkCompatibility(matrix, observed) {
  const base = { spec: COMPAT_SPEC, live: false, signed: false };
  if (!matrix || !matrix.products || !observed || typeof observed.product !== "string") {
    return { ...base, ok: false, code: "COMPAT-SHAPE" };
  }
  const row = matrix.products[observed.product];
  if (!row) return { ...base, ok: false, code: "COMPAT-UNKNOWN" };
  if (row.lockstep !== true) return { ...base, ok: false, code: "COMPAT-NOT-LOCKSTEP", product: observed.product };
  const fields = ["contract_schema", "contract_sha256", "tokens_sha256", "css_sha256", "hints_sha256"];
  const diffs = fields.filter((field) => observed[field] !== row[field]);
  if (diffs.length) return { ...base, ok: false, code: "COMPAT-HASH", diffs };
  return { ...base, ok: true, code: "COMPAT-OK", product: observed.product };
}

export async function checkSchemaPin(entry, descriptor) {
  if (!entry || typeof entry.pin !== "string") return { ok: false, code: "COMPAT-SCHEMA", live: false, signed: false };
  const pin = await schemaPin(descriptor);
  if (pin !== entry.pin) return { ok: false, code: "COMPAT-SCHEMA", live: false, signed: false, pin, expected: entry.pin };
  return { ok: true, code: "COMPAT-OK", live: false, signed: false, pin };
}
