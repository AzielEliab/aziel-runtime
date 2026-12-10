#!/usr/bin/env node
/**
 * Refuse. No verifier is wired, so a provenance file cannot authorize a deploy.
 * The file's ok and code fields are not a decision. Does not deploy.
 * SEC-011 stays unbound.
 * Author: Aziel Eliab.
 */
import { readFileSync } from "node:fs";

const path = process.argv[2];
if (!path) {
  console.error("usage: node scripts/require-deploy-bind.mjs provenance/bundle.json");
  process.exit(1);
}
readFileSync(path);
console.error(JSON.stringify({
  ok: false,
  code: "DEPLOY-PROVENANCE-NO-VERIFIER",
  reason: "No verifier is wired. A file that claims ok is not a verification. SEC-011 stays unbound.",
}));
process.exit(1);
