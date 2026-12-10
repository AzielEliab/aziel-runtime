/**
 * Executable source list for AZRT-BUILD-ATTEST-1.0.
 * The four-file manifest stays a separate digest. This list is the artifact.
 * It includes executable modules under src/ and cli/, the worker inputs
 * qnm-node/bearers/radio.js and photon.js, wrangler.toml, and public/.
 * Also glama.json, package.json, server.json, and package-lock.json.
 * Not covered: installed node_modules bytes (the lockfile is the dependency pin),
 * other qnm-node files the worker does not import, scripts/, docs, fixtures, and contract JSON.
 * src/build-bundle-digest.js is emitted and is not an input.
 * Author: Aziel Eliab.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { MANIFEST_FILES } from "../src/build-attest.js";

export { MANIFEST_FILES };

export const SOURCE_ROOTS = Object.freeze(["src", "cli"]);
export const SOURCE_EXCLUDE = new Set(["src/build-bundle-digest.js"]);
/** Shipped JSON, the dependency lock, the worker config, and the bundled bearer modules. */
export const BUNDLED_FILES = Object.freeze([
  "glama.json",
  "package.json",
  "package-lock.json",
  "server.json",
  "wrangler.toml",
  "qnm-node/bearers/photon.js",
  "qnm-node/bearers/radio.js",
]);
export const BUNDLED_DIRS = Object.freeze(["public"]);
/** @deprecated name kept for readers of older notes. Same list as BUNDLED_FILES's JSON rows. */
export const BUNDLED_JSON = Object.freeze(["glama.json", "package.json", "package-lock.json", "server.json"]);

export function executableSourceFiles(root) {
  const out = [];
  const walk = (rel, jsOnly) => {
    const abs = join(root, rel);
    const st = statSync(abs);
    if (st.isDirectory()) {
      for (const name of readdirSync(abs).sort()) {
        if (name === "node_modules") continue;
        walk(rel ? `${rel}/${name}` : name, jsOnly);
      }
      return;
    }
    if (!st.isFile()) return;
    if (jsOnly && !/\.(?:js|mjs)$/.test(rel)) return;
    if (SOURCE_EXCLUDE.has(rel)) return;
    out.push(rel);
  };
  for (const dir of SOURCE_ROOTS) walk(dir, true);
  for (const rel of BUNDLED_FILES) {
    if (!statSync(join(root, rel)).isFile()) throw new Error("bundled digest input missing: " + rel);
    out.push(rel);
  }
  for (const dir of BUNDLED_DIRS) walk(dir, false);
  out.sort();
  return out;
}

export function sha256File(root, rel) {
  return createHash("sha256").update(readFileSync(join(root, rel))).digest("hex");
}

export function fileEntries(root, files) {
  return files.map((path) => ({ path, sha256: sha256File(root, path) }));
}
