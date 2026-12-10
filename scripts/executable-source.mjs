/**
 * Executable source list for AZRT-BUILD-ATTEST-1.0.
 * The four-file manifest stays a separate digest. This list is the artifact.
 * It includes executable modules under src/ and cli/, plus the bundled JSON
 * glama.json, package.json, server.json, and the dependency lock package-lock.json.
 * Installed node_modules bytes are not hashed. The lockfile is the dependency pin.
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
/** Shipped JSON and the dependency lock. node_modules itself is not an input. */
export const BUNDLED_JSON = Object.freeze(["glama.json", "package.json", "package-lock.json", "server.json"]);

export function executableSourceFiles(root) {
  const out = [];
  const walk = (rel) => {
    const abs = join(root, rel);
    const st = statSync(abs);
    if (st.isDirectory()) {
      for (const name of readdirSync(abs).sort()) {
        if (name === "node_modules") continue;
        walk(rel ? `${rel}/${name}` : name);
      }
      return;
    }
    if (!st.isFile()) return;
    if (!/\.(?:js|mjs)$/.test(rel)) return;
    if (SOURCE_EXCLUDE.has(rel)) return;
    out.push(rel);
  };
  for (const dir of SOURCE_ROOTS) walk(dir);
  for (const rel of BUNDLED_JSON) {
    if (!statSync(join(root, rel)).isFile()) throw new Error("bundled digest input missing: " + rel);
    out.push(rel);
  }
  out.sort();
  return out;
}

export function sha256File(root, rel) {
  return createHash("sha256").update(readFileSync(join(root, rel))).digest("hex");
}

export function fileEntries(root, files) {
  return files.map((path) => ({ path, sha256: sha256File(root, path) }));
}
