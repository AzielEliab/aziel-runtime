/**
 * Test-only scope hooks. The worker entry does not import this module, so
 * the setter names stay out of the production bundle.
 * Author: Aziel Eliab. Identity is Aziel Eliab only.
 */
import { resolvePublicToolName } from "./fraggate/codes.js";

const MUTANT = Symbol.for("aziel.scopeMutant");
const COST = Symbol.for("aziel.testCostTool");

export function setScopeMutant(id) {
  globalThis[MUTANT] = id || null;
}

export function setTestCostTool(name) {
  globalThis[COST] = name ? resolvePublicToolName(name) : null;
}
