/**
 * Build / deploy snapshot for GET /v1/software.
 * env.GIT_SHA (wrangler --var GIT_SHA:$(git rev-parse HEAD)) wins.
 * This fallback is the last stamped commit so Cursor/OAuth deploys
 * still expose a hex sha when --var is omitted.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
export const BUILD_GIT_SHA = "e2159d5b06916717f711e43a40b5c3b8de732365";
export const BUILD_STAMPED_AT = "2026-09-10";
/**
 * BUILD_BUNDLE_DIGEST is the four-file manifest digest.
 * BUILD_SOURCE_DIGEST is the executable source digest.
 * Both are emitted into src/build-bundle-digest.js, which is not an input.
 * Not a deploy var.
 */
export { BUILD_BUNDLE_DIGEST, BUILD_SOURCE_DIGEST } from "./build-bundle-digest.js";
