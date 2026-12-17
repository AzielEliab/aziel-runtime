/**
 * Test-only scope hooks. The worker entry does not import this module, so
 * the setter names stay out of the production bundle.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { resolvePublicToolName } from "./fraggate/codes.js";

const MUTANT = Symbol.for("aziel.scopeMutant");
const COST = Symbol.for("aziel.testCostTool");

function armScopeProbes() {
  process.env.AZIEL_SCOPE_PROBES = "1";
}

export function setScopeMutant(id) {
  globalThis[MUTANT] = id || null;
  if (id) armScopeProbes();
}

export function setTestCostTool(name) {
  globalThis[COST] = name ? resolvePublicToolName(name) : null;
  if (name) armScopeProbes();
}
