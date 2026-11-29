/** HERMES adapter for the existing WOLF/BrainCore deterministic plan evaluator.
 * Imports code, makes no HTTP request, changes no WOLF score or promotion rule.
 * This is NOT a Keycloak/Xi0 authorized dispatch or production NA0MI integration.
 */
import { buildPlans } from '../src/braincore.mjs';
import { comparePlans } from '../src/evaluator.mjs';
import { createWolfHermesAdapter } from './hermes-wolf-core.mjs';

export const evaluateWolfHermesTask = createWolfHermesAdapter({buildPlans, comparePlans});
