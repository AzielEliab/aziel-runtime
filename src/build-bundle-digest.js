/**
 * Digests emitted by scripts/build-attest.mjs --emit.
 * This file is not an input to either digest. Not a deploy var. Not a signature.
 * BUILD_BUNDLE_DIGEST is the four-file manifest. BUILD_SOURCE_DIGEST is executable source.
 * Author: Aziel Eliab.
 */
export const BUILD_MANIFEST_DIGEST = "048b23a9825ca486495808ae635428312d7c6cc62d7a7f93a0feff80de0a0212";
export const BUILD_SOURCE_DIGEST = "f774cb1357378f866ad3b14b48b4cf12a122cc6c51d295891dd02f3f3f7acfb5";
export const BUILD_BUNDLE_DIGEST = BUILD_MANIFEST_DIGEST;
